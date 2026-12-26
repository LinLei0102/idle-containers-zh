(function () {
  'use strict';
  const VERSION = '1.3.2';
  const PACK = "__ZH_PACK__";
  const KEY = 'ic_zh_lang';
  const W = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
  const D = W.document;

  function storageGet(k, def) {
    try { return W.localStorage.getItem(k) ?? def; } catch { return def; }
  }
  function storageSet(k, v) {
    try { W.localStorage.setItem(k, v); } catch {}
  }
  let LANG = storageGet(KEY, 'zh') === 'en' ? 'en' : 'zh';

  // ---- Native i18n pack parser (compatible with game's q()) ----
  const TEXT = new Map();
  const TEXT_TPL = [];
  const PATTERNS = [];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let section = '';
  for (const line of PACK.split(/\r?\n/)) {
    if (line === '[text]' || line === '[patterns]') { section = line; continue; }
    if (line.startsWith('#')) continue;
    const at = line.indexOf(' => ');
    if (at < 0) continue;
    const key = line.slice(0, at).replace(/\\\$/g, '$');
    const val = line.slice(at + 4).replace(/\\\$/g, '$');
    TEXT.set(key.replace(/\{(\d+)[#?]\}/g, '{$1}'), val);
    if (section === '[text]' && /\{\d+\}/.test(key) && key.replace(/\{\d+\}/g, '').length >= 8) {
      TEXT_TPL.push([key, val]);
    }
    if (section === '[patterns]' && /\{\d+[#?]?\}/.test(key)) {
      const ids = [];
      const dot = key.includes('·') ? '.' : '(?:(?! · ).)';
      const parts = key.split(/(\{\d+[#?]?\})/).map(p => {
        const m = /^\{(\d+)([#?]?)\}$/.exec(p);
        if (!m) return esc(p);
        ids.push(Number(m[1]));
        return m[2] === '#' ? '(\\$?[\\d,.]+[kKM]?%?)' : m[2] === '?' ? `(${dot}*?)` : `(${dot}+?)`;
      });
      PATTERNS.push({
        rx: RegExp('^' + parts.join('') + '$'),
        ids, to: val, key, synth: false,
        weight: key.replace(/\{\d+[#?]?\}/g, '').length + (key.match(/#\}/g)?.length ?? 0)
      });
    }
  }
  // The game interpolates values into strings BEFORE passing them to $dyn(Q),
  // e.g. `The client offers ${E.premium} times ...` -> "The client offers 3 times ...".
  // Exact U.get can never match those, so synthesize regex patterns from [text]
  // keys that contain {N} placeholders (native W does not include them).
  const normKey = k => k.replace(/\{\d+[#?]?\}/g, '{}');
  const hasNativePat = new Set(PATTERNS.map(p => normKey(p.key)));
  for (const [key, val] of TEXT_TPL) {
    if (hasNativePat.has(normKey(key))) continue;
    const ids = [];
    const dot = key.includes('·') ? '.' : '(?:(?! · ).)';
    const parts = key.split(/(\{\d+\})/).map(p => {
      const m = /^\{(\d+)\}$/.exec(p);
      if (!m) return esc(p);
      ids.push(Number(m[1]));
      return `(${dot}+?)`;
    });
    PATTERNS.push({
      rx: RegExp('^' + parts.join('') + '$'),
      ids, to: val, synth: true,
      weight: key.replace(/\{\d+\}/g, '').length
    });
  }
  PATTERNS.sort((a, b) => (a.synth ? 1 : 0) - (b.synth ? 1 : 0) || b.weight - a.weight);

  // ---- Native U/W injection: covers module-internal $tr/$dyn calls ----
  // The game bundles call the imported Q()/ue() directly (tutorial, toasts,
  // rich-text bodies), bypassing app.config.globalProperties. By selecting a
  // non-English native language we activate the game's own U Map + W patterns
  // lookup tables, then swap their contents with our Chinese dictionary.
  let nativeInstalled = false;
  let dictReplaced = false;
  function installNativeDict() {
    if (LANG !== 'zh' || nativeInstalled) return;
    nativeInstalled = true;
    try { W.localStorage.setItem('ci-pref:lang', '"de"'); } catch {}
    const origSet = Map.prototype.set;
    const origPush = Array.prototype.push;
    let uMap = null, wArr = null, seen = 0, stopped = false;
    let tries = 0;
    let timer = 0;
    function commit() {
      if (dictReplaced || !uMap || !wArr || uMap.size <= 3000 || wArr.length <= 1000) return;
      dictReplaced = true;
      if (timer) W.clearInterval(timer);
      Map.prototype.set = origSet;
      Array.prototype.push = origPush;
      stopped = true;
      try {
        uMap.clear();
        for (const [k, v] of TEXT) uMap.set(k, v);
        wArr.length = 0;
        for (const p of PATTERNS) wArr.push(p);
        console.info('[Idle Containers ZH] native U/W replaced:', uMap.size, wArr.length);
      } catch (e) { console.warn('[Idle Containers ZH] native replace failed', e); }
    }
    Map.prototype.set = function (k, v) {
      if (!uMap && !stopped && typeof k === 'string' && typeof v === 'string'
          && k.length > 8 && v.length > 8 && k.includes(' ') && v.includes(' ')) {
        if (++seen > 20) uMap = this;
      }
      const r = origSet.call(this, k, v);
      commit();
      return r;
    };
    Array.prototype.push = function (...args) {
      if (!wArr && !stopped) {
        for (const a of args) {
          if (a && a.rx instanceof RegExp && Array.isArray(a.ids)
              && typeof a.to === 'string' && typeof a.weight === 'number') {
            wArr = this; break;
          }
        }
      }
      const r = origPush.apply(this, args);
      commit();
      return r;
    };
    timer = W.setInterval(() => {
      tries++;
      commit();
      if (tries > 120 && !dictReplaced) {
        W.clearInterval(timer);
        Map.prototype.set = origSet;
        Array.prototype.push = origPush;
        stopped = true;
        console.warn('[Idle Containers ZH] native U/W not detected', !!uMap, !!wArr);
      }
    }, 40);
  }

  // ---- Placeholder / plural helpers ----
  const fill = (tpl, args) => {
    if (typeof tpl !== 'string') return tpl;
    if (!args || !args.length) return tpl;
    return tpl.replace(/\{(\d+)(?:\|([^}]*))?\}/g, (_, n, plural) => {
      const v = args[Number(n)];
      if (plural) {
        const opts = plural.split('|');
        return opts[opts.length > 1 ? 1 : 0];
      }
      return v === undefined ? '' : String(dyn(String(v)));
    });
  };
  const CACHE = new Map();

  // Faithful port of game's $() dynamic-text translator
  function dyn(text) {
    if (typeof text !== 'string' || LANG === 'en') return text;
    if (!/[A-Za-z]/.test(text)) return text;
    const hit = CACHE.get(text);
    if (hit !== undefined) return hit;
    if (CACHE.size > 8000) CACHE.clear();
    const out = resolve(text);
    CACHE.set(text, out);
    return out;
  }
  function resolve(text) {
    const t = text.trim();
    if (t !== text) return text.slice(0, text.indexOf(t)) + resolve(t) + text.slice(text.indexOf(t) + t.length);
    const direct = TEXT.get(t);
    if (direct !== undefined && !direct.includes('{')) return direct;
    if (t.endsWith(' ·')) return resolve(t.slice(0, -2)) + ' ·';
    if (t.startsWith('· ') && direct === undefined) return '· ' + resolve(t.slice(2));
    if (t.includes('\n')) return t.split('\n').map(dyn).join('\n');
    for (const p of PATTERNS) {
      const m = p.rx.exec(t);
      if (m) return fill(p.to, p.ids.map(id => m[p.ids.indexOf(id) + 1]));
    }
    const parts = t.split(', ');
    if (parts.length > 1 && parts.every(x => resolve(x) !== x)) return parts.map(resolve).join(', ');
    if (t.includes(' · ')) return t.split(' · ').map(dyn).join(' · ');
    return t;
  }
  function tr(key, ...args) {
    if (LANG === 'en') return origTr ? origTr(key, ...args) : String(key).replace(/\{(\d+)\}/g, (_, n) => String(args[+n] ?? ''));
    const t = TEXT.get(String(key));
    if (t === undefined) return dyn(String(key).replace(/\{(\d+)\}/g, (_, n) => String(args[+n] ?? '')));
    return fill(t, args);
  }

  let origTr = null, origDyn = null;
  const APP_FLAG = '__ic_zh_v' + VERSION;

  // ---- DOM safety: only text node nodeValue, original saved for EN restore ----
  const ORIG = new WeakMap();
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'TITLE', 'OPTION']);
  function translatable(s) {
    return typeof s === 'string' && /[A-Za-z]{2,}/.test(s) && !/^\s*$/.test(s);
  }
  function patchNode(node) {
    if (!node || node.nodeType !== 3) return;
    const raw = ORIG.get(node) ?? node.nodeValue;
    if (raw === undefined || !translatable(raw)) return;
    ORIG.set(node, raw);
    const zh = dyn(raw);
    if (node.nodeValue !== zh) node.nodeValue = zh;
  }
  function restoreNode(node) {
    if (!node || node.nodeType !== 3) return;
    const raw = ORIG.get(node);
    if (raw !== undefined && node.nodeValue !== raw) node.nodeValue = raw;
  }
  function walk(root, fn) {
    if (!root || !root.nodeType) return;
    if (root.nodeType === 3) { fn(root); return; }
    if (root.nodeType === 1 && SKIP.has(root.tagName)) return;
    const tw = W.document.createTreeWalker(root, W.NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) fn(n);
  }
  // Whitelist-style whole-element merge for split animated text nodes (e.g. hero slogan)
  const ORIG_LABEL = new WeakMap();
  function distribute(str, n) {
    if (n <= 1) return [str];
    const parts = [];
    let rest = str, left = n;
    while (left > 1) {
      const take = Math.max(1, Math.min(rest.length - (left - 1), Math.round(rest.length / left)));
      parts.push(rest.slice(0, take));
      rest = rest.slice(take);
      left--;
    }
    parts.push(rest);
    return parts;
  }
  function mergeLabeled(root) {
    if (!root || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll('[aria-label]')) {
      const label = el.getAttribute('aria-label');
      const zh = TEXT.get(label);
      if (!zh) continue;
      const nodes = [];
      const tw = D.createTreeWalker(el, W.NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) nodes.push(n);
      if (!nodes.length) continue;
      const current = nodes.map(x => x.nodeValue).join('');
      if (current === zh) continue;
      if (!ORIG_LABEL.has(el)) ORIG_LABEL.set(el, nodes.map(x => x.nodeValue));
      const parts = distribute(zh, nodes.length);
      for (let i = 0; i < nodes.length; i++) {
        const val = parts[i] ?? '';
        if (nodes[i].nodeValue !== val) nodes[i].nodeValue = val;
      }
    }
  }
  function restoreLabeled(root) {
    if (!root || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll('[aria-label]')) {
      const orig = ORIG_LABEL.get(el);
      if (!orig) continue;
      const tw = D.createTreeWalker(el, W.NodeFilter.SHOW_TEXT);
      let i = 0, n;
      while ((n = tw.nextNode())) {
        const val = orig[i++] ?? '';
        if (n.nodeValue !== val) n.nodeValue = val;
      }
    }
  }
  // Element attributes: placeholder / title / alt (aria-label preserved as merge key)
  const ORIG_ATTR = new WeakMap();
  const ATTRS = ['placeholder', 'title', 'alt'];
  function patchAttrs(root) {
    if (!root || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll('[placeholder],[title],[alt]')) {
      let rec = ORIG_ATTR.get(el);
      if (!rec) ORIG_ATTR.set(el, rec = {});
      for (const attr of ATTRS) {
        if (!el.hasAttribute(attr)) continue;
        const cur = el.getAttribute(attr);
        if (!cur) continue;
        if (rec[attr] === undefined) rec[attr] = cur;
        const raw = rec[attr];
        const zh = TEXT.get(raw) ?? dyn(raw);
        if (zh !== raw && cur !== zh) el.setAttribute(attr, zh);
      }
    }
  }
  function restoreAttrs(root) {
    if (!root || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll('[placeholder],[title],[alt]')) {
      const rec = ORIG_ATTR.get(el);
      if (!rec) continue;
      for (const attr of ATTRS) {
        if (rec[attr] !== undefined && el.getAttribute(attr) !== rec[attr]) el.setAttribute(attr, rec[attr]);
      }
    }
  }
  // Whole-element merge for static legal/privacy paragraphs with interpolated variables
  const LEGAL_ORIG = new WeakMap();
  function mergeLegal(root) {
    if (!root || !root.querySelectorAll) return;
    for (const p of root.querySelectorAll('.legal p, .legal h3, .legal h4, .legal li')) {
      const nodes = [];
      const tw = D.createTreeWalker(p, W.NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) nodes.push(n);
      if (nodes.length < 2) continue;
      if (!LEGAL_ORIG.has(p)) LEGAL_ORIG.set(p, nodes.map(x => x.nodeValue));
      const orig = LEGAL_ORIG.get(p).join('');
      if (!/[A-Za-z]{3,}/.test(orig)) continue;
      let zh = TEXT.get(orig);
      if (zh === undefined) {
        for (const pt of PATTERNS) {
          const m = pt.rx.exec(orig);
          if (m) { zh = fill(pt.to, m.slice(1)); break; }
        }
      }
      if (zh === undefined) continue;
      if (nodes[0].nodeValue !== zh) nodes[0].nodeValue = zh;
      for (let i = 1; i < nodes.length; i++) if (nodes[i].nodeValue) nodes[i].nodeValue = '';
    }
  }
  function restoreLegal(root) {
    if (!root || !root.querySelectorAll) return;
    for (const p of root.querySelectorAll('.legal p, .legal h3, .legal h4, .legal li')) {
      const orig = LEGAL_ORIG.get(p);
      if (!orig) continue;
      const tw = D.createTreeWalker(p, W.NodeFilter.SHOW_TEXT);
      let i = 0, n;
      while ((n = tw.nextNode())) {
        const val = orig[i++] ?? '';
        if (n.nodeValue !== val) n.nodeValue = val;
      }
    }
  }
  function syncScan(root) {
    const target = root || D.body;
    if (LANG === 'zh') { mergeLegal(target); mergeLabeled(target); patchAttrs(target); }
    else { restoreLegal(target); restoreLabeled(target); restoreAttrs(target); }
    walk(target, LANG === 'zh' ? patchNode : restoreNode);
  }
  function setAttr(sel, attr, val) {
    const el = D.querySelector(sel);
    if (el && el.getAttribute(attr) !== val) el.setAttribute(attr, val);
  }
  function staticMeta() {
    const desc = LANG === 'zh'
      ? '放置集装箱 - 经营航运公司：生产、运输、交易、交付与战斗。'
      : 'Idle Containers - Run a shipping company. Produce, haul, trade, deliver and fight.';
    const name = LANG === 'zh' ? '放置集装箱' : 'Idle Containers';
    setAttr('meta[name="description"]', 'content', desc);
    setAttr('meta[property="og:description"]', 'content', desc);
    setAttr('meta[name="application-name"]', 'content', name);
    setAttr('meta[property="og:title"]', 'content', name);
    const title = D.querySelector('title');
    if (title && title.textContent !== name) title.textContent = name;
    if (LANG === 'zh' && D.documentElement.lang !== 'zh-CN') D.documentElement.lang = 'zh-CN';
  }
  function nativeDialogs() {
    const c = W.confirm, a = W.alert;
    W.confirm = function (msg, ...rest) { return c.call(W, LANG === 'zh' ? dyn(String(msg)) : msg, ...rest); };
    W.alert = function (msg, ...rest) { return a.call(W, LANG === 'zh' ? dyn(String(msg)) : msg, ...rest); };
  }

  // ---- Attach to Vue app globalProperties ----
  function attachVue() {
    const el = D.querySelector('#app');
    const app = el && el.__vue_app__;
    if (!app || app[APP_FLAG]) return false;
    origTr = app.config.globalProperties.$tr;
    origDyn = app.config.globalProperties.$dyn;
    app.config.globalProperties.$tr = tr;
    app.config.globalProperties.$dyn = dyn;
    app[APP_FLAG] = true;
    console.info('[Idle Containers ZH] i18n attached, entries=' + TEXT.size + ', patterns=' + PATTERNS.length);
    return true;
  }

  // ---- Language selector: native <select> + Vue Segmented button group ----
  let langSelectBound = false;
  const LANG_NAMES = ['English', 'Polski', 'Deutsch', 'Español'];
  function injectLangOption() {
    for (const sel of D.querySelectorAll('select')) {
      const opts = Array.from(sel.options || []);
      if (!opts.some(o => o.value === 'de' || o.value === 'es' || o.value === 'pl')) continue;
      if (!opts.some(o => o.value === 'zh')) {
        const zh = D.createElement('option');
        zh.value = 'zh';
        zh.textContent = '简体中文';
        sel.appendChild(zh);
      }
      if (LANG === 'zh' && sel.value !== 'zh') sel.value = 'zh';
      if (!langSelectBound) {
        sel.addEventListener('change', () => {
          if (sel.value === 'zh' && LANG !== 'zh') setLang('zh');
          else if (sel.value !== 'zh' && LANG === 'zh') setLang('en');
        });
        langSelectBound = true;
      }
    }
    // Vue Segmented component renders <button role="radio"> groups
    const groups = new Map();
    for (const btn of D.querySelectorAll('button[role="radio"]')) {
      const parent = btn.parentElement;
      if (!parent) continue;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push(btn);
    }
    for (const [group, btns] of groups) {
      const labels = btns.map(b => (b.textContent || '').trim());
      if (!LANG_NAMES.every(n => labels.includes(n))) continue;
      let zhBtn = btns.find(b => (b.textContent || '').trim() === '简体中文');
      if (!zhBtn) {
        zhBtn = D.createElement('button');
        zhBtn.type = 'button';
        zhBtn.setAttribute('role', 'radio');
        zhBtn.className = btns[0].className;
        zhBtn.textContent = '简体中文';
        zhBtn.title = '简体中文';
        zhBtn.addEventListener('click', () => { if (LANG !== 'zh') setLang('zh'); });
        group.appendChild(zhBtn);
      }
      for (const b of btns) {
        if (!LANG_NAMES.includes((b.textContent || '').trim())) continue;
        // Override native language button so switching to English exits our zh layer
        if (!b.dataset.icZhBound) {
          b.dataset.icZhBound = '1';
          b.addEventListener('click', () => { if (LANG === 'zh') setLang('en'); });
        }
      }
      if (LANG === 'zh') {
        for (const b of btns) {
          if (b === zhBtn) continue;
          if (b.getAttribute('aria-checked') === 'true' || !b.classList.contains('text-abyss-400')) {
            b.setAttribute('aria-checked', 'false');
            b.classList.remove('bg-abyss-700', 'text-abyss-100');
            b.classList.add('text-abyss-400');
          }
        }
        if (zhBtn.getAttribute('aria-checked') !== 'true') {
          zhBtn.setAttribute('aria-checked', 'true');
          zhBtn.classList.remove('text-abyss-400');
          zhBtn.classList.add('bg-abyss-700', 'text-abyss-100');
        }
      }
    }
  }

  function setLang(next) {
    storageSet(KEY, next);
    try { W.localStorage.setItem('ci-pref:lang', JSON.stringify(next === 'zh' ? 'de' : 'en')); } catch {}
    W.location.reload();
  }
  function toggleLang() { setLang(LANG === 'zh' ? 'en' : 'zh'); }

  // ---- Boot ----
  installNativeDict();
  nativeDialogs();
  const boot = () => {
    staticMeta();
    attachVue();
    injectLangOption();
    if (LANG === 'zh') syncScan(D.body);
    else {
      walk(D.body, restoreNode);
      syncScan(D.body);
    }
  };
  let inMo = false;
  const mo = new W.MutationObserver(() => {
    if (inMo) return;
    inMo = true;
    try {
      attachVue();
      injectLangOption();
      if (LANG === 'zh') syncScan(D.body);
      else walk(D.body, restoreNode);
    } finally { inMo = false; }
  });
  const start = () => {
    boot();
    mo.observe(D.documentElement, { childList: true, subtree: true, characterData: true });
    W.addEventListener('DOMContentLoaded', boot, { once: true });
    W.addEventListener('load', boot, { once: true });
    W.addEventListener('keydown', e => { if (e.altKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); toggleLang(); } });
    // A short fast rescan window for boot/animation races
    let ticks = 0;
    const iv = W.setInterval(() => { boot(); if (++ticks >= 20) W.clearInterval(iv); }, 100);
  };
  if (D.documentElement) start();
  else D.addEventListener('readystatechange', () => { if (D.documentElement) start(); }, { once: true });

  // ---- Script-manager menu (online-game exception; no corner floating button) ----
  let menuId = null;
  function registerMenu() {
    const label = (LANG === 'zh' ? '✓ 简体中文' : 'English') + ' · Alt+L 切换语言';
    try {
      if (typeof GM_unregisterMenuCommand === 'function' && menuId !== null) GM_unregisterMenuCommand(menuId);
      menuId = GM_registerMenuCommand(label, toggleLang);
    } catch {}
  }
  try {
    if (typeof GM_registerMenuCommand === 'function') {
      registerMenu();
      GM_registerMenuCommand('重新扫描页面中文', () => boot());
      GM_registerMenuCommand('自检信息', () => W.alert(
        '放置集装箱汉化 v' + VERSION + '\n当前语言：' + (LANG === 'zh' ? '简体中文' : 'English') +
        '\n词条：' + TEXT.size + '，动态模板：' + PATTERNS.length + '\n启动时刻：' + document.readyState
      ));
    }
  } catch {}

  W.__icZH = { version: VERSION, tr, dyn, setLang, toggleLang, get lang() { return LANG; }, stats: { text: TEXT.size, patterns: PATTERNS.length } };
})();
