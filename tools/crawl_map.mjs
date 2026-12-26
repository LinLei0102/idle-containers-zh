import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOT = path.join(ROOT, 'report', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });
const code = fs.readFileSync(path.join(ROOT, 'dist', 'idle-containers-zh.user.js'), 'utf8')
  .replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/, '');
const spy = `
  window.__canvasTexts = [];
  const _fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(t, ...a) {
    if (typeof t === 'string' && t.length > 1) window.__canvasTexts.push(t);
    return _fill.call(this, t, ...a);
  };
`;
const initScript = `window.GM_registerMenuCommand = () => 1; window.GM_unregisterMenuCommand = () => {};\n${spy}\n${code}`;
const log = (...a) => process.stderr.write('[map] ' + a.join(' ') + '\n');
setTimeout(() => { log('HARD TIMEOUT'); process.exit(2); }, 90000);

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  timeout: 20000,
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
await ctx.addInitScript({ content: `try { if (!localStorage.getItem('ic_zh_lang')) localStorage.setItem('ic_zh_lang', 'zh'); } catch {}` });
await ctx.addInitScript({ content: initScript });
const page = await ctx.newPage();
await page.route('**/api/me', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
  id: 'u1', companyId: 'c1', email: 'demo@example.com', name: 'Demo', guest: true, role: 'user', verified: true
}) }));
await page.route('**/api/guest', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }));
await page.route('**/ws*', r => r.abort());
const errors = [], logs = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text().slice(0, 200));
  if (m.type() === 'info') logs.push(m.text().slice(0, 200));
});

await page.goto('http://127.0.0.1:8765/', { waitUntil: 'commit', timeout: 20000 });
log('committed');
await page.waitForTimeout(10000);
const geoAll = JSON.parse(fs.readFileSync(path.join(ROOT, 'dict', 'in', 'geo_all.json'), 'utf8'));
const info = await page.evaluate((geoAll) => ({
  title: document.title,
  vueApp: !!document.querySelector('#app')?.__vue_app__,
  radioGroups: Array.from(document.querySelectorAll('button[role="radio"]')).map(b => ({ text: b.textContent.trim(), checked: b.getAttribute('aria-checked') })),
  canvasUnique: [...new Set(window.__canvasTexts || [])].slice(0, 400),
  geoHit: geoAll.filter(s => window.__icZH && window.__icZH.dyn(s) !== s).length,
  geoTotal: geoAll.length,
  geoMiss: geoAll.filter(s => !window.__icZH || window.__icZH.dyn(s) === s),
  bodyLen: document.body?.innerText?.length || 0,
  bodySample: (document.body?.innerText || '').slice(0, 1200),
}), geoAll);

// Click English in the top-left language bar to verify round-trip switching
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button[role="radio"]')).find(x => x.textContent.trim() === 'English');
  if (b) b.click();
});
await page.waitForTimeout(9000);
const afterEn = await page.evaluate(() => ({
  pref: localStorage.getItem('ic_zh_lang'), lang: window.__icZH?.lang, title: document.title,
  ready: document.readyState, bodyLen: document.body?.innerText?.length || 0,
  radios: Array.from(document.querySelectorAll('button[role="radio"]')).map(b => b.textContent.trim()),
  bodySample: (document.body?.innerText || '').slice(0, 200),
}));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button[role="radio"]')).find(x => x.textContent.trim() === '简体中文');
  if (b) b.click();
});
await page.waitForTimeout(2500);
const afterZh = await page.evaluate(() => ({
  pref: localStorage.getItem('ic_zh_lang'), lang: window.__icZH?.lang, title: document.title,
  zhBtn: Array.from(document.querySelectorAll('button[role="radio"]')).some(x => x.textContent.trim() === '简体中文'),
}));
try { await page.screenshot({ path: path.join(SHOT, 'screen_map_zh.png'), timeout: 8000 }); log('shot ok'); }
catch (e) { errors.push('shot: ' + e.message); }
fs.writeFileSync(path.join(ROOT, 'report', 'crawl_map.json'), JSON.stringify({ info, afterEn, afterZh, errors, logs }, null, 2), 'utf8');
console.log(JSON.stringify({
  vueApp: info.vueApp, geoHit: info.geoHit, geoTotal: info.geoTotal, geoMiss: info.geoMiss,
  logs, afterEn, afterZh, radioGroups: info.radioGroups, bodyLen: info.bodyLen,
  canvasCount: info.canvasUnique.length,
  canvasChinese: info.canvasUnique.filter(x => /[\u4e00-\u9fff]/.test(x)).slice(0, 60),
  canvasEnglish: info.canvasUnique.filter(x => /[A-Za-z]{3,}/.test(x)).slice(0, 40),
  errors: errors.slice(0, 8),
  bodySample: info.bodySample.slice(0, 300),
}, null, 2));
try { await Promise.race([browser.close(), new Promise(r => setTimeout(r, 3000))]); } catch {}
process.exit(0);
