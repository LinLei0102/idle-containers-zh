# 放置集装箱（Idle Containers）简体中文汉化

> 上游游戏：[Idle Containers](https://idlecontainers.com/) — Run a shipping company. Produce, haul, trade, deliver and fight.
> 本仓库仅包含**汉化层、词典、构建与校验工具**，不包含也不分发上游游戏源码或素材。

## 成品与安装

- `idle-containers-zh.user.js`（根目录，与 `dist/idle-containers-zh.user.js` 内容一致）：**v1.3.2**，单文件自包含油猴脚本，词典内联，无外部请求。含 5557 条全量语料 + 145 个地图地名 + 法律/隐私政策全文 + 运行时插值动态模板自动合成（5643 条文本 / 1606 条动态模板）。
- **脚本猫（ScriptCat）**：<https://scriptcat.org/zh-CN/script-show-page/9870>（脚本 ID `9870`），或直接用 raw 直链安装：<https://raw.githubusercontent.com/LinLei0102/idle-containers-zh/main/idle-containers-zh.user.js>
- **Tampermonkey / 脚本猫本地安装**：新建脚本 → 粘贴 `idle-containers-zh.user.js` 全文保存 → 打开 `https://idlecontainers.com/` 即默认简体中文。
- 版本升级后请**覆盖脚本全文后保存 + 硬刷新 `Ctrl+Shift+R`**，否则浏览器可能继续跑旧版本；控制台执行 `__icZH.stats` 可自检版本与词条数。

## 中英切换

- **设置面板内 / 左上角语言栏**：语言按钮组（`English / Polski / Deutsch / Español`）新增「简体中文」选项，默认选中；点 English 等即恢复原版英文，点「简体中文」切回。
- **脚本管理器菜单 + 快捷键**：菜单项显示当前语言（`Alt+L` 切换，另有「重新扫描页面中文」「自检信息」）。为在线游戏/油猴路线规范，不往画面角落注入浮动按钮。
- 语言偏好存于 `localStorage` 的 `ic_zh_lang`，不修改游戏存档键；中英模式存档兼容。

## 翻译范围与路线

- 路线：**油猴脚本载体（O）+ 游戏原生 i18n 管线（I）**。脚本在启动期将中文词典与动态模板写进游戏原生 `U` Map / `W` 正则表（覆盖模板与模块内直接调用），并从含 `{N}` 的 `[text]` 键自动合成正则模板，解决游戏「先插值再调 `$dyn`」导致的半英半中；辅以 Vue 全局属性替换、MutationObserver 微任务同步补翻、属性补翻、整元素合译与原生弹窗翻译。
- 词库：5557 条全量英文语料（3710 条静态文本 + 1847 条动态模板），来自上游三语语言包（de / es / pl）的英文键并集；术语表见 `glossary.md`，游戏名定译 **《放置集装箱》**。
- 玩家自建公司名/角色名属用户数据，不翻译；单位、占位符、代码标识符、第三方品牌保留原文。

## 构建与校验

```bash
python tools/extract_corpus.py   # 从镜像语言包提取全量语料
python tools/split_corpus.py     # 切分待译分片
python tools/fix_dict.py         # 占位符规范化与术语统一
python tools/build_dict.py       # 校验译文并编译 dict/zh.txt / zh.json
python tools/build_userscript.py # 内联词典生成 idle-containers-zh.user.js 与 dist/ 副本
node tools/static_check.js       # 用成品引擎跑 5557 条全量静态校验
node tools/crawl.mjs             # 真浏览器爬屏与残留英文扫描
```

## 跟版

1. `python tools/mirror.py` 与 `python tools/mirror_extra.py` 重抓静态镜像，对比 `site/MIRROR.md5` 找出变动 chunk。
2. `python tools/extract_corpus.py` 重出语料，与 `dict/in/corpus.json` 做键集合 diff；只补新增/变更词条。
3. `python tools/build_dict.py` → `python tools/build_userscript.py` → `node tools/static_check.js`，递增 `@version` 与引擎 `VERSION` 两处一致。

## 已知限制

- 服务端托管在线游戏，进度存服务端，**不存在可交付的残局存档文件**；验收替代为静态全量语料校验 + 真浏览器爬屏截图。
- 极少量纯符号/单位条目（如 `LV {0}/5`、`XP {0} → {1}`、`{0} km`）按惯例保留原文。
- 图片内嵌文字不在 i18n 词典覆盖范围内。

## 发布与脚本猫同步

- GitHub 仓库：<https://github.com/LinLei0102/idle-containers-zh>（公开，`main` 分支），脚本猫条目 ID `9870`（<https://scriptcat.org/zh-CN/script-show-page/9870>），同步地址指向根目录 raw 直链。
- Webhook 已在仓库 Settings 配置（push 事件 → 脚本猫同步端点），push 到 `main` 即触发商店版本同步；若脚本猫商店侧尚未绑定同步地址，请在脚本猫「代码仓库 / 同步」里把同步地址设为上述 raw 直链并开启自动同步。
- 手动发布：`node tools/scriptcat_publish.js info|create|update|webhook`。凭据读取顺序为环境变量 `SCRIPT_CAT_KEY` > 本机 game-localization 技能文档中的固定 Key；**密钥不入库、不写进 `.user.js`**。
- 自动同步（推荐）：脚本猫侧「代码仓库 / 同步」绑定上述 raw 直链并开启自动同步；GitHub 仓库可添加 Webhook（`node tools/scriptcat_publish.js webhook` 打印参数），push 到 `main` 即自动更新商店版本。
- 发版前确认 `@version` 与 `src/engine.js` 的 `VERSION` 一致、`node tools/static_check.js` 通过。

## 许可与致谢

- 汉化词典与脚本：随本仓库提供，供玩家免费使用；游戏本体与字体版权归上游作者所有。
- 界面字体沿用游戏原版（含 JetBrains Mono Variable），不随本仓库分发。
