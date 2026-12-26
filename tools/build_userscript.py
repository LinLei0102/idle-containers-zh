#!/usr/bin/env python3
"""Build self-contained Tampermonkey userscript with inlined zh language pack."""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "src", "engine.js")
PACK = os.path.join(ROOT, "dict", "zh.txt")
DIST = os.path.join(ROOT, "dist")
os.makedirs(DIST, exist_ok=True)

version = "1.3.2"
REPO = "https://github.com/LinLei0102/idle-containers-zh"
RAW = "https://raw.githubusercontent.com/LinLei0102/idle-containers-zh/main/idle-containers-zh.user.js"
pack = open(PACK, encoding="utf-8").read()
# json.dumps produces a valid JS double-quoted string; keep CRLF as \r\n escapes
pack_js = json.dumps(pack, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
engine = open(SRC, encoding="utf-8").read().replace('"__ZH_PACK__"', pack_js)
engine = re.sub(r"const VERSION = '[^']+';", f"const VERSION = '{version}';", engine, count=1)

header = f"""// ==UserScript==
// @name         放置集装箱（Idle Containers）简体中文汉化
// @namespace    https://idlecontainers.com/
// @version      {version}
// @description  基于游戏原生 i18n 语料的全量简体中文汉化层：全量词条 + 动态模板 + 地图地名 + 设置面板/左上角语言栏中英切换
// @author       LinLei0102
// @match        https://idlecontainers.com/*
// @icon         https://idlecontainers.com/favicon.svg
// @homepageURL  {REPO}
// @supportURL   {REPO}/issues
// @updateURL    {RAW}
// @downloadURL  {RAW}
// @license      MIT
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// ==/UserScript==

"""
content = header + engine
outs = [os.path.join(DIST, "idle-containers-zh.user.js"), os.path.join(ROOT, "idle-containers-zh.user.js")]
for out in outs:
    open(out, "w", encoding="utf-8", newline="\n").write(content)
    print("wrote", out, os.path.getsize(out), "bytes")
# syntax check via node
import subprocess
r = subprocess.run(["node", "--check", outs[0]], capture_output=True, text=True)
if r.returncode:
    print("SYNTAX ERROR:", r.stderr)
    raise SystemExit(1)
print("node --check OK")
