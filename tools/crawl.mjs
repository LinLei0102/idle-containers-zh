import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOT = path.join(ROOT, 'report', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });
const LOG = path.join(ROOT, 'report', 'crawl.log');
fs.writeFileSync(LOG, '');
const log = (...a) => { const s = '[crawl] ' + a.join(' ') + '\n'; fs.appendFileSync(LOG, s); process.stderr.write(s); };
setTimeout(() => { log('HARD TIMEOUT'); process.exit(2); }, 90000);

const code = fs.readFileSync(path.join(ROOT, 'dist', 'idle-containers-zh.user.js'), 'utf8')
  .replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/, '');
const initScript = `window.GM_registerMenuCommand = () => 1; window.GM_unregisterMenuCommand = () => {};\n${code}`;
const PROXY = process.env.CRAWL_PROXY || 'http://127.0.0.1:7897';
const TARGET = process.env.CRAWL_URL || 'https://idlecontainers.com/';
const NO_PROXY = process.env.CRAWL_NOPROXY === '1';
const LANG = process.env.CRAWL_LANG || 'zh';
const OUT = process.env.CRAWL_OUT || 'crawl.json';

function residual(text) {
  if (!text || !/[A-Za-z]{2,}/.test(text)) return false;
  const words = text.match(/[A-Za-z][A-Za-z0-9\-]*/g) || [];
  const keep = /^(HP|XP|KG|km|kn|Lv|LV|VS|Online|AI|Discord|Logi|TND|Esc|fps|WebGL|NPC|BIG|HOLD|ADMIN_EMAILS|Deutsch|Español|Polski|JetBrains|npm|Lo-Fi|Steam|GitHub|x|h|k|v|n|yard|boss|Demo|DEMO|Mono|Variable|monospace|dev|run|com|example|you|ADMIN|EMAILS)$/i;
  return words.some(w => !keep.test(w));
}

log('launching', PROXY);
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true, ...(NO_PROXY ? {} : { proxy: { server: PROXY } }),
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-extensions', '--disable-blink-features=AutomationControlled'],
  timeout: 20000,
});
log('launched');
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
if (process.env.CRAWL_NO_SCRIPT !== '1') {
  await context.addInitScript({ content: `try { localStorage.setItem('ic_zh_lang', '${LANG}'); } catch {}` });
  await context.addInitScript({ content: initScript });
}
const page = await context.newPage();
const errors = [], responses = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text().slice(0, 240)); });
page.on('requestfailed', r => errors.push('requestfailed: ' + r.url().slice(0, 120) + ' ' + (r.failure()?.errorText || '')));
page.on('response', r => { responses.push(r.status() + ' ' + r.url().slice(0, 140)); if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + r.url().slice(0, 120)); });

try {
  await page.goto(TARGET, { waitUntil: 'commit', timeout: 20000 });
  log('committed');
  await page.waitForTimeout(Number(process.env.CRAWL_WAIT || 12000));
  log('waited');
} catch (e) { errors.push('goto: ' + e.message); log('goto err', e.message); }

let info = {}, texts = [], residualTexts = [];
try {
  info = await page.evaluate(() => ({
    title: document.title, lang: document.documentElement.lang, readyState: document.readyState,
    resources: performance.getEntriesByType('resource').map(r => r.name.slice(0, 120)),
    scripts: Array.from(document.querySelectorAll('script[src]')).map(s => s.src),
    headHtml: document.head.outerHTML.slice(0, 1200),
    zh: window.__icZH ? { version: window.__icZH.version, lang: window.__icZH.lang, stats: window.__icZH.stats } : null,
    vueApp: !!document.querySelector('#app')?.__vue_app__,
    zhGlobal: !!document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$tr,
    bodyLen: document.body?.innerText?.length || 0,
    bodySample: (document.body?.innerText || '').slice(0, 1500),
    selects: Array.from(document.querySelectorAll('select')).map(s => Array.from(s.options).map(o => `${o.value}:${o.textContent}`)),
    radioGroups: Array.from(document.querySelectorAll('button[role="radio"]'))
      .map(b => ({ text: b.textContent.trim(), checked: b.getAttribute('aria-checked') })),
    geoProbe: ['France', 'Hamburg', 'West Med base', 'Open ocean', 'Black terminal base', 'Istanbul']
      .map(s => [s, window.__icZH ? window.__icZH.dyn(s) : null]),
  }));
  texts = await page.evaluate(() => {
    const out = Array.from(document.querySelectorAll('body *'))
      .filter(e => e.children.length === 0 && e.textContent)
      .map(e => e.textContent.trim());
    for (const el of document.querySelectorAll('body [placeholder],body [title],body [alt]')) {
      for (const a of ['placeholder', 'title', 'alt']) {
        const v = el.getAttribute(a);
        if (v) out.push(v.trim());
      }
    }
    return out;
  });
  residualTexts = [...new Set(texts.filter(residual))];
  log('evaluated', 'bodyLen=' + info.bodyLen, 'nodes=' + texts.length, 'residual=' + residualTexts.length);
} catch (e) { errors.push('evaluate: ' + e.message); log('eval err', e.message); }

try { await page.screenshot({ path: path.join(SHOT, `screen_${LANG}_01.png`), timeout: 8000, animations: 'disabled' }); log('shot ok'); }
catch (e) { errors.push('screenshot: ' + e.message); log('shot err', e.message); }

const report = { lang: LANG, info, errors, responses, totalNodes: texts.length, residualCount: residualTexts.length, residualSamples: residualTexts.slice(0, 120) };
fs.writeFileSync(path.join(ROOT, 'report', OUT), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify({ title: info.title, zh: info.zh, resources: info.resources, scripts: info.scripts, vueApp: info.vueApp, zhGlobal: info.zhGlobal, bodyLen: info.bodyLen, totalNodes: texts.length, residual: residualTexts.length, errors: errors.slice(0, 12), sample: (info.bodySample || '').slice(0, 600), residualSamples: residualTexts.slice(0, 30) }, null, 2));
try { await Promise.race([browser.close(), new Promise(r => setTimeout(r, 3000))]); } catch {}
log('done');
process.exit(0);
