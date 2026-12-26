# 术语表 · Idle Containers 简体中文汉化

## 一、游戏名定译

| 原文 | 中文定译 | 说明 |
|---|---|---|
| Idle Containers | 放置集装箱 | 放置类航运经营游戏；「集装箱」为航运标准译名，不用「货柜」；作品名定译，不归入绝对不译清单 |

## 二、绝对保留原文（不译）

- 占位符与模板标记：`{0}`、`{1}`、`{0#}`、`{0?}`、`{0|单数|复数}`、`${0}`、`$`（货币符号）
- 排版与强调标记：`*...*`（游戏内加粗语法）、` · `、`\n`、`×`、`%`、`+`、`-`
- 单位与缩写：`km`、`KG`、`hp`、`XP`、`Lv`、`HP`、`VS`、`Online`、`EN`、`WS`
- 代码标识符：JSON 键名、i18n key、URL、文件名、enum 值、HTML 标签、CSS 类名、存档字段
- 第三方品牌 / 梗 / 其它作品名：无（本项目未发现需保留的第三方专名）

## 三、必译统一表

| 英文 | 中文 | 备注 |
|---|---|---|
| Container / Box / boxes | 集装箱 | 全篇统一；`box` 在「+{0#} boxes」等处也译「集装箱」 |
| Ship / fleet | 船 / 船队 | `war ship` → 战船；`convoy` → 船队/护航队（按上下文） |
| Port | 港口 | |
| Depot | 仓库 | 联盟基地仓库统一「仓库」 |
| Contract | 合同 | 货运合同；不译「契约」 |
| Haul job / haul | 运输单 / 运输 | |
| Alliance | 联盟 | `alliance base` → 联盟基地 |
| Company | 公司 | 玩家公司；不译「企业」 |
| Market | 市场 | |
| Factory | 工厂 | `factory slot` → 工厂槽位 |
| Fuel | 燃料 | |
| Hull | 船体 | |
| Captain | 船长 | |
| Worker | 工人 | |
| Sail / sailing | 航行 / 出航 | `Pick & sail` → 取货出航；`Take & sail` → 装货出航 |
| Deliver / delivery | 交付 | |
| Pick up | 取货 | |
| Bring | 送达 | 联盟合同按钮 |
| Reserve | 预留 | |
| Base | 基地 | |
| Open sea base | 公海基地 | |
| Color / colour | 颜色 | 英式拼写统一译「颜色」 |
| Order | 订单 | 与市场/购买语境区分于「合同」 |
| Public storage | 公共仓储 | |
| Truck / Light truck / Semi-trailer | 卡车 / 轻型卡车 / 半挂车 | |
| Gold rush | 淘金热 | |
| War | 战争 | |
| Boss | 首领 | |
| Fight replay | 战斗回放 | |
| Inbox | 收件箱 | |
| Settings | 设置 | |
| Language | 语言 | |
| Handbook / Guide | 手册 / 指南 | `Game guide` → 游戏指南 |
| Tour | 新手引导 | |
| Guest | 游客 | `Guest {0}` → 游客 {0} |
| Upgrade | 升级 | |
| Skill | 技能 | |
| Level | 等级 | |
| Mission | 任务 | |
| Event | 活动 | |
| Bonus | 加成 / 奖励 | 数值加成译「加成」，结算奖励译「奖励」 |
| Offline / away | 离线 | |
| Account / Signup / Login | 账号 / 注册 / 登录 | |
| Selling / buying / price | 出售 / 购买 / 价格 | `Asking price` → 要价 |
| Convoy | 护航船队 | 被击沉的运输船队 |
| Alliance fund | 联盟资金 | |
| Service life | 使用寿命 | |
| Repair | 修理 | |
| Captain / Crew | 船长 / 船员 | |
| Leader | 首领 | 联盟首领，与 Boss 区分 |

## 四、标点与排版规范

- 译文使用中文全角标点（，。：；「」）；英文原句内的 `*...*` 加粗标记必须原样保留
- 按钮、标签、状态词保持简短，末尾不加句号；说明句、更新日志保留完整句号
- 占位符周围不额外加空格，按中文自然语序摆放，例如 `+{0#}% 合同报酬`
- `[patterns]` 段译文必须保留与原文相同顺序、相同编号的占位符，以及 `*...*` 强调标记
- 复数占位符 `{0|单数|复数}` 在中文里可用同形同值 `{0|小时|小时}` 保持结构一致
- 同一英文原文在全词典只对应一个中文译文（上下文确实需分译时登记例外）
