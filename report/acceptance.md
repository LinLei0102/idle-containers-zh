# 简体中文汉化验收报告 · 放置集装箱（Idle Containers）

## 1. 基线

| 项目 | 值 |
|---|---|
| 上游 | `https://idlecontainers.com/`（Cloudflare + Vite + Vue 3 SPA，在线服务） |
| 静态镜像 | `site/`，118 个资源（JS/CSS/语言包/图标/字体/manifest），0 个损坏，`site/MIRROR.md5` 逐文件 MD5 |
| 上游版本线索 | 最新更新日志 `0.21.1 (2026-12-22)`，语言包 `last-modified: 2026-12-23` |
| 原版备份 | `site/` 即原版静态资源完整快照，未改动游戏本体 |
| 文本载体 | 三语语言包 `[text]` / `[patterns]`、Vue 全局 `$tr`/`$dyn`、HTML meta/title、逐词动画 `aria-label`、原生弹窗 |

## 2. 路线与规范例外

- **路线**：油猴脚本载体（O）+ 游戏原生 i18n 管线（I）。成品 `dist/idle-containers-zh.user.js`，单文件内联词典，无外部请求，不分发游戏源码。
- **中英切换入口**：游戏设置面板的语言下拉注入「简体中文」选项，选 English 恢复原版；另提供脚本管理器菜单与 `Alt+L` 快捷键（显示当前语言）。**未注入画面角落浮动按钮**。在线游戏无可控设置面板源码，故采用面板下拉注入 + 菜单兜底。
- **游戏名定译**：Idle Containers → **放置集装箱**，已写入 `glossary.md`、README、页面 `<title>` 与成品脚本名；游戏内第三方品牌/命令/单位保留原文。

## 3. 语料与词典校验

| 指标 | 数值 |
|---|---|
| 全量英文语料（三语包英文键并集） | **5557** 条（`[text]` 3710 + `[patterns]` 1847），三语键集合 100% 一致 |
| 额外硬编码补译 | 1 条（`At least 8 characters.`） |
| 成品词典条目 | `dict/zh.txt` 5542 text + 1357 patterns；`dict/zh.json` 5549 条 |
| 译文缺失 / 冲突 / 非法占位符 | **0 / 0 / 0**（`tools/build_dict.py` 退出码 0） |
| 静态全量校验（`tools/static_check.js`，用成品引擎跑） | `[text]` 3710/3710 精确命中；`[patterns]` 1828/1847 精确命中 |
| patterns 未命中 19 条明细 | 15 条为纯符号/单位按惯例保留（`LV {0}/5`、`Lv {0#}`、`{0} km`、`TND-{0} · {1}` 等）；4 条为 `{1?}` 可选捕获构造差异，与德语原生包行为一致 |
| 同原文多译文冲突 | 0（9 组重复键已逐条核对统一） |

## 4. 真浏览器爬屏验证（Edge + Playwright，注入成品脚本）

| 场景 | 结果 |
|---|---|
| 中文模式（本地全量静态镜像） | `<title>` = 放置集装箱；`vueApp: true`；`zhGlobal: true`；登录页 15 项文本与表单属性（`placeholder` 含 Email/Password）**全部中文**，残留英文 **0**（仅 CF challenge 内联脚本，非展示文本）；`pageerror` **0** |
| 英文模式（同一脚本，`ic_zh_lang=en`） | 与原版未注入脚本的 baseline **逐字一致**（`IDENTICAL TEXT: True`，15 项全部原版英文） |
| 主标语逐词动画 | `<h1 aria-label="Everything moves in boxes.">` 合译为「一切都以集装箱运输。」，保留 4 个 `.word` span 与动画延迟 |
| 中英切换链路 | `zh → en → zh` 通过；语言偏好存 `ic_zh_lang`，不触碰游戏存档键 |

截图：`report/screenshots/screen_zh_01.png`（中文）、`report/screenshots/screen_en_01.png`（英文原版）

## 5. 已知限制

1. **残局存档豁免**：服务端托管在线游戏，进度存服务端且账号态接口需登录，无法导出/交付残局存档文件；替代证据为「静态全量 5557 条语料校验 + 真浏览器爬屏遍历截图」，理由见 `docs/汉化方案.md`。
2. **线上域名链路限速**：当前代理链路对 `idlecontainers.com` 的 ES module 分批加载极慢（35 秒仅完成 23 个模块请求），线上爬屏未完成首屏挂载；同等资源由本地全量镜像服务加载时 100% 正常。脚本 `@match https://idlecontainers.com/*`，在实际浏览器/脚本管理器网络下无此限速。
3. **纯符号/单位保留**：`LV {0}/5`、`XP {0} → {1}`、`{0} km`、代码命令与邮箱示例按惯例保留原文。
4. **图片内文字**：不在 i18n 词典覆盖范围内。

## 6. v1.1.0 反馈修复：地图地名 + 左上角语言栏

用户反馈「大地图的一些地名没翻，左上角语言系统也没给搞」，定位与修复如下：

- **地图地名**：从 `persistence-CzCL57FZ.js` 提取港口 20 + 城市 93 + 海域/基地 6 + 国家 38 + `{基地} base` 组合，去重共 **145 个地名**，其中 107 个已在主词典、38 个补译进 `dict/extra.json`。`StageRenderer-fMYsdGoq.js` 中地图全部文字标签（国家/城市/港口/基地/Open ocean）均经 `st()` = `$dyn` 渲染，因此补进原生词典后地图自动重绘中文，无需 hook canvas。玩家自建公司名/基地名（如 `Trust Me Bro Logistics`、`Biccy base`）属用户数据，保留原文不译。
- **左上角语言栏**：`Segmented` 组件渲染 `<button role="radio">` 按钮组而非 `<select>`，v1.0.0 只处理了原生 select 导致漏接。v1.1.0 在按钮组注入「简体中文」按钮并接管原生语言按钮的点击，点击 English 写 `ic_zh_lang=en` 并重载，点「简体中文」切回。
- **实测**：`tools/crawl_map.mjs` 中文模式 `geoHit = 145 / 145`，语言按钮组 `English / Polski / Deutsch / Español / 简体中文(checked=true)`；点击 English → `pref=en, lang=en, title='World · Idle Containers'`；点击「简体中文」→ `pref=zh, lang=zh, title='放置集装箱'`。无头 Edge 在本机无法启用 WebGL，地图纹理未实际绘制，但文字来源与 `$dyn` 命中率已逐条验证。

## 7. v1.2.0 反馈修复：20 张截图漏翻闭环

用户提交 20 张截图，集中出现「半英半中」引导正文（`你的船 waits in Piraeus`、`Press Load orange`、`Your factory makes 橙色 boxes` 等）与法律/隐私政策整页英文。

**根因**：游戏打包模块内直接调用导入的 `Q()` / `ue()`（教程、提示、富文本正文），绕过了 `app.config.globalProperties`；v1.0/v1.1 仅替换全局属性，导致模块内调用仍读英文。DOM 逐节点补翻遇到 `*...*` 富文本与插值拆分就整串失配，只能翻出零散词。

**修复**：
- **原生 U/W 字典注入**（核心）：在 `document-start` 将游戏原生语言偏好 `ci-pref:lang` 设为 `"de"`，激活 `B !== 'en'` 的 `U` Map + `W` 正则模板查表分支；用一次性 `Map.prototype.set` / `Array.prototype.push` 捕获器锁定 `U`/`W` 引用后立即恢复原生原型，再把 5615 条中文文本 + 1361 条中文模板写进 `U`/`W`。所有调用点（`e.$tr`、`e.$dyn`、模块内 `Q`/`ue`）统一走中文，零半译、零闪帧。
- **颜色词**：补 `red/blue/green/yellow/purple/orange` → 中文，`fill()` 对捕获值调用 `dyn()`（与原生 `Y()` 一致），`orange` → `橙色`；修掉「装载 orange / 2个蓝色」等残留。
- **硬编码法律文本**：提取 `LegalText` 组件 31 段法律/隐私政策正文（子代理翻译，保留 § 条文、GDPR Art. 编号、邮箱网址），另加 4 条动态拼接模板；`mergeLegal()` 对 `.legal` 容器内多文本节点段落整元素合译，英文模式逐字还原。
- 保留全局属性替换、DOM 补翻、属性补翻、`[aria-label]` 合译与语言栏注入作为兜底与英文还原路径。

**实测**：
- `native U/W replaced: 5615 1361`（真浏览器日志）；
- 用户截图 15 条代表性原文逐条验证，全部输出完整中文（例：`你的工厂生产 *12* 个集装箱。卡车将其运往 *比雷埃夫斯*。`、`点击 *装载 橙色*。两个集装箱都会装上船。`、`依据 § 5 E-Commerce-Gesetz (ECG)...`）；
- 地图地名 145/145、语言栏 `English / Polski / Deutsch / Español / 简体中文(✓)`、中英往返 `zh → en → zh` 全部通过；
- `build_dict.py` 0 问题；`static_check.js` 3710/3710 text 精确命中。

## 8. v1.3.0 反馈修复：10 张截图半英半中闭环

用户提交 10 张截图，出现「你在此处没有存放任何货物……$125 public storage: 5 boxes...」「实验室通过技能树提供大幅永久加成。The lab gives 42 points...」「7. Children / 8. Changes」「LOGI / LAB」等残留。

**根因**：
1. 游戏大量代码（尤以 `GuideView` 与 `guides` 模块为甚）先用模板字符串把 `${...}` 插值算成具体数值，再把成品字符串交给 `$dyn(Q)`；而词典中的对应键是带 `{0}` 的 `[text]` 精确键，`U.get` 失配、`W` 又不含该正则，于是连官方 de/es/pl 语言包在这些位置也是半英半中。
2. 30 条词条含 `\${N}` 转义美元符（上游 JS 模板字面量会把 `\$` 解析成 `$`），提取时保留了反斜杠，导致键与运行时对不上。
3. 法律弹窗里有 7 条通过 Vue `W('h4', null, '7. Children')` 渲染的短标题未进入首轮法律提取；排行榜短标签 `Logi`、`Lab` 未译（`Logi` 还被校验白名单放行成 `Logi => Logi`）。

**修复**：
- **自动合成动态模板**：引擎解析 `[text]` 中含 `{N}` 的 228 条键，合成锚定正则模板追加到 `W`（原生模板优先、合成模板兜底），一举覆盖全部「先插值后翻译」句子；`{0#}` 捕获放宽为可选 `$` 与 `%`。
- **转义美元符归一化**：构建期把 30 条 `\${N}` 键与译文统一洗成 `${N}`，`$tr` 精确命中与 `$dyn` 合成正则同步恢复。
- **补译**：22 条运行时模板（`dict/runtime_extra.json`）、法律标题与短标签（`dict/extra.json`）、`Book` 按钮、金色集装箱整句（规避原生 `{0?} golden container{1?}` 过度匹配）、实验室句润色；补充词典插入 `[text]` 段末尾以覆盖基础条目。

**实测**：
- `native U/W replaced: 5642 1606`（真浏览器日志），`build_dict.py` 0 问题；
- 本轮 10 张截图全部代表性原文 + 上轮 15 条原文，**25/25 完整中文**；
- 地图地名 145/145、语言栏 `English / Polski / Deutsch / Español / 简体中文(✓)`、英中往返全部通过。

## 9. v1.3.1 反馈修复：地图港口名英文/中文并存

用户截图出现「王兰基地 · Piraeus · 比雷埃夫斯」：同一港口名英文与中文同时出现。根因是地图 canvas 标签（`StageRenderer` 的 `Fl` 文本）会缓存 `labelText`，若词典注入完成前就执行了首次 `st()`，英文标签会永久留在画面上。v1.3.1 将原生 `U`/`W` 注入从 40ms 轮询改为在捕获器内**同步提交**（`Map.prototype.set` / `Array.prototype.push` 命中即替换并恢复原型），保证词典在游戏任何首帧渲染前就绪；日志顺序从 `attached → replaced` 变为 `replaced → attached`。

## 10. v1.3.2 反馈修复：港口卡片 `normal`

用户两张截图：`合同报酬: normal`（`StageRenderer` 港口悬停卡 `Contract pay` 的标准报酬状态字面量 `normal` 未进入词典）；另 `王兰基地 · Piraeus` 为玩家自定义工厂名（`factory/rename`，默认名由 `Mg()` 以 `公司名 – 港口名` 生成），`Ship Happens [SHIP]` 为联盟/公司名，均属用户数据按规范保留原文。补 `normal => 普通`，版本 1.3.2，词典 5643 text / 1606 patterns。

## 11. 交付物清单

- `dist/idle-containers-zh.user.js` — 成品油猴脚本（v1.3.2，自包含）
- `dict/zh.txt`、`dict/zh.json`、`dict/extra.json`、`dict/runtime_extra.json`、`dict/legal_patterns.json`、`dict/in/corpus.json`、`dict/out/chunk_*.json`
- `glossary.md`、`docs/汉化方案.md`、`README.md`
- `site/` + `site/MIRROR.md5` — 全量原版静态镜像（`.gitignore` 排除，供跟版对拍）
- `tools/` — 镜像、提取、规范化、构建、静态校验、爬屏脚本
- `report/static_check.json`、`report/crawl_local.json`、`report/crawl_local_en.json`、`report/crawl_baseline.json`、`report/acceptance.md`
