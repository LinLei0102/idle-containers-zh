#!/usr/bin/env node
// 脚本猫（ScriptCat）发布工具 —— 放置集装箱（Idle Containers）简体中文汉化
//
// 用法：
//   node tools/scriptcat_publish.js info                  # 只读查看已发布脚本
//   node tools/scriptcat_publish.js create                # 首次创建脚本
//   SCRIPT_CAT_CHANGELOG="..." node tools/scriptcat_publish.js update   # 更新版本
//   node tools/scriptcat_publish.js webhook               # 打印 Webhook 配置参数
//
// 凭据读取顺序：环境变量 SCRIPT_CAT_KEY > game-localization 技能文档的固定 Key。
// Key 只在本进程内存中使用，绝不写进 .user.js 或入库文件。

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const API = 'https://scriptcat.org/api/v2';
const SCRIPT_PATH = path.join(ROOT, 'idle-containers-zh.user.js');
const CONTENT_PATH = path.join(ROOT, 'docs', 'scriptcat-content.md');
const NAME = '放置集装箱（Idle Containers）简体中文汉化';
const FALLBACK_CONTENT = '为在线网页游戏 Idle Containers 提供简体中文界面，支持设置面板/左上角语言栏中英切换。';
const WEBHOOK_URL = 'https://scriptcat.org/api/v2/webhook/177553';
const WEBHOOK_SECRET = 'v3jmjrl86gje2g9t5pzazqymd91736zu0h4m9ecuje8cgaognmj9kdwl7r76v3c6';

function readKey() {
  if (process.env.SCRIPT_CAT_KEY) return process.env.SCRIPT_CAT_KEY;
  const candidates = [
    path.join(os.homedir(), '.workbuddy', 'skills', 'game-localization', 'references', 'scriptcat-publish.md'),
    'C:/Users/Administrator/.workbuddy/skills/game-localization/references/scriptcat-publish.md',
  ];
  for (const p of candidates) {
    try {
      const raw = fs.readFileSync(p, 'utf8');
      const m = /上传用 Key（API Key \/ PAT）：\s*(sc_pat_[A-Za-z0-9_-]+)/.exec(raw);
      if (m) return m[1];
    } catch (e) {}
  }
  return '';
}
const redact = s => String(s).replace(/sc_pat_[A-Za-z0-9_-]+/g, '[REDACTED]');
const key = readKey();
const ID = process.env.SCRIPT_CAT_ID || '9870';
const action = process.argv[2] || 'update';

function readScript() {
  const code = fs.readFileSync(SCRIPT_PATH, 'utf8');
  const version = (code.match(/^\/\/ @version\s+([0-9.]+)/m) || [])[1];
  if (!version) throw new Error('找不到 @version');
  const content = fs.existsSync(CONTENT_PATH) ? fs.readFileSync(CONTENT_PATH, 'utf8') : FALLBACK_CONTENT;
  return { code, version, content };
}

async function main() {
  if (action === 'webhook') {
    console.log('供 GitHub 仓库 Settings → Webhooks → Add webhook 填写：');
    console.log('  Payload URL  :', WEBHOOK_URL);
    console.log('  Content type : application/json');
    console.log('  Secret       :', WEBHOOK_SECRET);
    console.log('  Events       : Just the push event');
    console.log('提醒：脚本猫侧「同步地址」必须填 raw 直链，不能填仓库首页。');
    return;
  }
  if (!key) throw new Error('缺少 SCRIPT_CAT_KEY（环境变量或技能文档）');
  const headers = { Authorization: 'Bearer ' + key, accept: 'application/json' };

  if (action === 'info') {
    if (ID) {
      const r = await fetch(API + '/scripts/' + ID, { headers });
      const j = await r.json();
      const d = j.data || {};
      console.log(JSON.stringify({ id: d.id, name: d.name, version: d.script && d.script.version }, null, 2));
    } else {
      const r = await fetch(API + '/scripts?user_id=177553', { headers });
      const j = await r.json();
      for (const s of (j.data && j.data.list) || []) {
        if (/集装箱|Idle Containers/i.test(s.name)) console.log(s.id, '|', s.name, '|', s.script && s.script.version);
      }
    }
    return;
  }

  const { code, version, content } = readScript();
  const fd = new FormData();
  fd.set('code', code);   // 必须普通表单字段，不能是文件块
  fd.set('content', content);

  if (action === 'create') {
    fd.set('name', NAME);
    fd.set('type', '1');
    fd.set('public', '1');
    fd.set('unwell', '2');
    const r = await fetch(API + '/scripts', { method: 'POST', headers, body: fd });
    const text = await r.text();
    console.log('create v' + version + ' ->', redact(text));
    if (!r.ok) process.exitCode = 1;
  } else if (action === 'update') {
    if (!ID) throw new Error('更新需要 SCRIPT_CAT_ID');
    fd.set('version', version);
    fd.set('changelog', process.env.SCRIPT_CAT_CHANGELOG || ('v' + version + '：自动同步自 GitHub main'));
    const r = await fetch(API + '/scripts/' + ID + '/code', { method: 'PUT', headers, body: fd });
    const text = await r.text();
    console.log('publish v' + version + ' ->', redact(text));
    if (!r.ok) process.exitCode = 1;
  } else {
    console.error('未知操作：' + action + '（可用：info / create / update / webhook）');
    process.exitCode = 2;
  }
}

main().catch(e => { console.error(redact(e && e.message ? e.message : e)); process.exitCode = 1; });
