#!/usr/bin/env node
/* Static corpus validation against the exact engine shipped in the userscript. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const script = fs.readFileSync(path.join(ROOT, 'dist', 'idle-containers-zh.user.js'), 'utf8')
  .replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/, '');

const noop = () => {};
const el = {
  nodeType: 1, tagName: 'DIV', textContent: '', options: [], value: '',
  setAttribute: noop, getAttribute: () => null, appendChild: noop, addEventListener: noop, querySelector: () => null,
  querySelectorAll: () => [],
};
const doc = {
  readyState: 'loading', documentElement: el, body: el,
  querySelector: () => el, querySelectorAll: () => [],
  createElement: () => ({ ...el }), addEventListener: noop,
  createTreeWalker: () => ({ nextNode: () => null }),
};
const win = {
  document: doc, console,
  localStorage: { getItem: () => null, setItem: noop },
  NodeFilter: { SHOW_TEXT: 4 },
  MutationObserver: class { observe() {} },
  addEventListener: noop,
  setInterval: () => 0, clearInterval: noop,
  location: { reload: noop }, alert: noop, confirm: () => true,
};
win.window = win; win.unsafeWindow = win;
const ctx = vm.createContext(Object.assign(win, {
  GM_registerMenuCommand: noop, GM_unregisterMenuCommand: noop,
}));
vm.runInContext(script, ctx);
const api = ctx.__icZH;
if (!api) throw new Error('engine did not expose __icZH');

const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'dict', 'in', 'corpus.json'), 'utf8'));
const zh = JSON.parse(fs.readFileSync(path.join(ROOT, 'dict', 'zh.json'), 'utf8'));
const substitute = (tpl, values) => tpl.replace(/\{(\d+)(?:\|([^}]*))?\}/g, (_, n) => values[Number(n)] ?? '');

let textChecked = 0, textBad = 0;
let patChecked = 0, patMiss = 0, patWrong = 0;
const badExamples = [];
for (const it of corpus) {
  const key = it.en.replace(/\\\$/g, '$');
  const zhTem = zh[key];
  if (it.section === 'text') {
    textChecked++;
    const out = api.tr(key);
    if (out !== zhTem) {
      textBad++;
      if (badExamples.length < 20) badExamples.push({ type: 'text', en: it.en, expected: zhTem, out });
    }
  } else {
    const values = [];
    const sample = key.replace(/\{(\d+)([#?])?\}/g, (_, n, mod) => {
      const v = mod === '#' ? '12' : 'Harbor';
      values[Number(n)] = v;
      return v;
    });
    patChecked++;
    const out = api.dyn(sample);
    const expected = substitute(zhTem, values);
    if (out === sample) {
      patMiss++;
      if (badExamples.length < 20) badExamples.push({ type: 'pat-miss', en: it.en, sample, out });
    } else if (out !== expected) {
      patWrong++;
      if (badExamples.length < 20) badExamples.push({ type: 'pat-wrong', en: it.en, sample, expected, out });
    }
  }
}
const report = {
  version: api.version, lang: api.lang, stats: api.stats,
  text: { checked: textChecked, mismatch: textBad },
  patterns: { checked: patChecked, untranslated: patMiss, mismatchedTemplate: patWrong },
  badExamples,
};
fs.mkdirSync(path.join(ROOT, 'report'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'report', 'static_check.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify({ ...report, badExamples: report.badExamples.slice(0, 10) }, null, 2));
