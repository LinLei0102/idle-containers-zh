# 放置集装箱（Idle Containers）简体中文汉化

为 [Idle Containers](https://idlecontainers.com/) 提供全量简体中文汉化，基于游戏自带的 i18n 语言包语料构建，**不修改游戏存档、不分发上游游戏源码**。

## 功能

- 全量语料 5557 条（静态文本 + 动态模板），另含地图地名、法律/隐私政策、运行时插值模板与硬编码补译；
- 通过原生 `U`/`W` 字典注入覆盖所有调用点，整句出中文、无半英半中、无闪帧；
- 地图国家/城市/港口/基地名称自动重绘中文；
- 左上角语言栏新增「简体中文」，与 English / Polski / Deutsch / Español 并列；脚本管理器菜单与 `Alt+L` 亦可中英切换；
- 英文模式逐字还原原版。

## 安装

1. 安装 ScriptCat（脚本猫）或 Tampermonkey（篡改猴）扩展；
2. 通过本脚本页或 GitHub raw 直链安装：<https://raw.githubusercontent.com/LinLei0102/idle-containers-zh/main/idle-containers-zh.user.js>
3. 打开 <https://idlecontainers.com/> 即默认简体中文。

## 升级与反馈

- 升级：脚本管理器更新到最新版，或覆盖脚本全文保存后 `Ctrl+Shift+R` 硬刷新；
- 自检：浏览器控制台执行 `__icZH.stats` 查看词条与模板数量；
- 反馈：<https://github.com/LinLei0102/idle-containers-zh/issues>

## 许可

MIT。上游游戏《Idle Containers》的源码、美术与商标归原作者所有。
