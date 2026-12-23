# ds-portal-memory · 鱼的百川记忆

> 看得见、调得动、不打架的长期记忆。
> A human-readable long-term memory for DSH and Coopanion — and for **any other agent** that can read files or speak HTTP.
> 包名 `memory-in-fish`，仓库名 `ds-portal-memory`。

<p align="center">
  <img src="docs/images/architecture.png" alt="heart_in_fish 架构：DSH 插件与 Coopanion 桌宠共用同一份 markdown 记忆" width="900">
</p>

<p align="center">
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-3FB8A0"></a>
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D22-339933">
  <img alt="dsh plugin" src="https://img.shields.io/badge/DSH-plugin-43129?color=6aa9ff">
  <img alt="coopanion" src="https://img.shields.io/badge/Coopanion-world-FF7A6B">
  <img alt="version" src="https://img.shields.io/badge/plugin-0.7.11-e3b341">
</p>

---

## 这是什么

一套**纯 markdown 的长期记忆**，能被同一个人的多个 agent 共用：DSH 里的助手、Coopanion 桌宠、以及你以后接的任何 CLI agent，读写的都是同一批文件。

它不做「把对话压成向量再搜」那件事。它做的是：**把记忆写成你能打开、能改、能 diff 的文档，再在合适的时机把合适的那几段递给模型。**

## 架构：三层，一个真源

```
┌──────────────────────── 客户端层 ────────────────────────┐
│   DSH 插件（面板 + 按需注入）   Coopanion 桌宠   任意 agent │
└──────────┬──────────────────────┬───────────────┬────────┘
   磁盘直读 │            HTTP      │      CLI      │
┌──────────▼──────────────────────▼───────────────▼────────┐
│              本机服务层（loopback，跟随 DSH 端口）        │
│  /api/status   /api/recall   /api/page   /api/remember    │
│  var/graph.json ── 扫描产物，随时可重建，不是真源          │
└───────────────────────────┬──────────────────────────────┘
                            ▼
┌──────────────────────────────────────────────────────────┐
│  存储层：memory/（纯 markdown + git）                     │
│  catalog.json → libs/<库>/index.md → pages/*.md → log.md  │
│  inbox/ 候选写入        raw/ 只读原文                     │
└──────────────────────────────────────────────────────────┘
```

| 层 | 是什么 | 换了会不会丢记忆 |
|---|---|---|
| 存储层 | `memory/` 下的 markdown 文件，一张页面就是一篇文档 | **不会**。拷走整个目录就是迁移 |
| 服务层 | 本机 HTTP 接口 + `graph.json` 图索引，全是**可重建**的派生物 | 不会。删掉重扫即可 |
| 客户端层 | DSH 插件、桌宠 world、任何第三方 agent | 不会。换客户端只是换个读法 |

**真源只有一个：`memory/` 里的文件。** 其余两层都是它的投影——这是整套设计的地基，下面所有取舍都从这里推出来。

## 设计原理：为什么长这样

### 1. 不设同步层，因为同步是 bug 之源

多端共享记忆最常见的做法是「各自存一份 + 定时同步」。它的问题不在实现难度，在于**冲突无法在语义层解决**：A 端把「用户喜欢深色」改成「浅色」，B 端还是旧值，合并时没人知道哪个是真的。

这里干脆不给第二份：三个客户端读同一批文件。没有同步，就没有「同步失败」「同步延迟」「两边不一致」这三类 bug。

### 2. 按「读取时机」分层，而不是按目录深浅

同样的记忆，在不同时刻需要的粒度不同。所以页面被组织成四层，对应四种取用场景：

| 层 | 内容 | 什么时候进上下文 |
|---|---|---|
| **L0** | 人格、稳定偏好、当前在做什么 | 每一轮都在（很小，通常几百字） |
| **L1** | 库路由：`index.md` 一行一页 | 需要判断「这事该去哪找」时 |
| **L2** | 页面摘要 + `triggers` 关键词 | 当前消息命中某页的触发器时 |
| **L3** | 页面原文 | 明确要读那一页时（或人点开面板） |

关键在于 L3 **不是默认加载的**。一整柜子记忆不需要挤进上下文，只有在真要用的时候才展开到 L3——这让「记忆很长」和「上下文很短」不再矛盾。

### 3. 记忆会忘，而且忘得有理有据

每页带 `salience`（重要度）、`last_access`（上次读）、`retention`（`keep` 不衰减 / `decay` 按常理衰减）。`weightOf()` 把它们合成 0–100 的权重：

- 经常被检索、被引用 → 权重升，排前面；
- 很久没人碰 → 权重降，掉出 L1/L2 的优先列表；
- `retention: keep` 的页（身份、日历、日志）不参与衰减；
- 降到阈值先进归档，**不静默删除**。

这比「永久记住一切」更接近人：记得住是因为反复用到，忘掉是因为不再相关。而且每一次降级都有数值可查，不是黑盒里「可能被截断了」。

### 4. 该调取的时候调取，不该调取的时候闭嘴

记忆最烦人的失败不是「记不住」，是「乱提」。所以注入走**命中制**而不是**全量制**：

- 当前消息命中某页的 `triggers` 或库别名，才注入那页的 L2；
- 闲聊、报错、临时问答 → 只带 L0，不会突然讲起三周前的单细胞分析；
- 做 mod 的时候不会插播课程作业的进度。

命中判定是本地字符串/别名匹配，不调模型、不做 embedding —— 快、免费、结果可解释（能说出「因为你这句提到了 stellaris 才带了这页」）。

### 5. 写入受控，因为记忆被污染比被遗忘更糟

任何 agent 都能读，但**写**是分级的：

| 谁写 | 写到哪 | 谁能改正式页 |
|---|---|---|
| 人（面板 / 编辑器） | 直接改页面 | 人 |
| agent 的 `remember` | `inbox/` 候选区（写入需令牌/DSH 会话） | 人审核后落定 |
| 定时任务 / 导入脚本 | 走同一套 API 或 CLI | 人 |

模型没有「悄悄改掉你的记忆」的权限。这是刻意的：一个会自我改写且无人复核的记忆库，出问题时你连从哪一步开始错的都不知道。

## 三个不一样的地方

| 维度 | 常见记忆方案的现实 | 这里的做法 |
|---|---|---|
| **多端** | 每个软件一套记忆，靠导出/导入或「AI 同步」维持两份 | 同一批文件，零同步层；新接一个 agent 不改任何库结构 |
| **可视化** | 记忆是后台黑盒，用户只能感觉「它好像记得」 | 五个视图（图谱 / 家族树 / 分层 / 索引 / 设置），任意一页点开即读原文 |
| **可读 · 可迁移** | 依赖特定向量库或数据库，换机器要重新灌、换人看不懂 | 一个目录 + markdown，`cp -r` 即迁移，`git diff` 就是记忆的变更史 |

再加一条工程上的：**零额外 token 成本**——不调模型、不做 embedding，扫描是本地纯文本解析，幂等可重跑，重建索引不花钱。

## 不只接 DSH：任何 agent 都能用

这库本体是**一个目录 + 一个 loopback HTTP 服务**，DSH 插件只是它的第一个客户端。所以「换一个 AI 软件」不等于「重建记忆」——按对方的能力挑一种接法：

| 接法 | 适合谁 | 从哪里开始 |
|---|---|---|
| 磁盘直读 | 能读写本地文件的 agent（Claude Code、Codex CLI、Cursor、自建脚本……） | 读 `memory/catalog.json` → 各库 `index.md` 路由 → 钻页；写回只进 `inbox/` |
| HTTP | 只会发请求的 agent / 别的语言写的程序 | `GET /api/status` 探活 → `/api/recall?q=` 检索 → `/api/page?path=` 读原文 → `POST /api/remember` 写候选（没有 DSH 会话就全程带 `x-fish-token`） |
| CLI | 要批量导入、校验、迁移 | `node packages/memory-in-fish/lib/cli.mjs libraries / graph / stats / recall` |

换客户端不改库结构：协议就是 [`docs/API.md`](docs/API.md) 里那几张表，页面格式就是 frontmatter + markdown。协议细节与各接口字段见 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)。

## 命名约定

这库有好几个名字，分清楚哪些是**品牌**、哪些是**接口**：

| 层 | 现在的名字 | 会不会变 |
|---|---|---|
| 品牌 | 鱼的百川记忆 · DS-Portal-memory | 会，随心情改 |
| 界面（DSH 侧栏 / 面板标题 / 桌宠 world 标签） | 鱼的百川记忆 | 跟着品牌走 |
| 协议（插件包、world id、工具名、HTTP 前缀） | `memory-in-fish` · `fish-memory` · `portal_recall` / `portal_summary` / `portal_sessions` / `portal_remember` · `/heart_in_fish` | **不轻易改**——改协议名等于改接口 |

一句话：**名字会换，接口不换**。所以品牌改过一次（鱼忆 → 鱼的百川记忆），但已经存下的令牌、配置里的 world id、桌宠记住的调用方式都还有效。旧工具名 `fish_*` 在 0.7.9 之后统一改成 `portal_*`，只改了一次，之后不再动。

## 快速开始（DSH）

```bash
# 从本地目录安装（开发）
dsh plugin --profile desktop add github:klebreis-fisher-martin/ds-portal-memory#path:/packages/memory-in-fish
```

装完**完全退出** DSH Desktop 再启动（bundle 行要重启才挂载），侧栏会出现 `memory-in-fish` 面板：
顶栏是你的库名 + 节点/边实时统计，右上角「重新扫描」会重建 `var/graph.json`。
设置 →「可视化」里把「自动刷新图谱（分钟）」设为大于 0（1–1440）后，插件会按该间隔定时重建 `var/graph.json`；
第一次启用会在下一次检查（≤1 分钟）刷新一次。它只重扫现有记忆文件，不会自动导入外部来源。

地址约定：插件挂在 DSH 自己的 Web 服务器上，路径前缀 `/heart_in_fish`，跟随实际端口（本机钉在 `43129`）。
自检：

```bash
curl http://127.0.0.1:43129/heart_in_fish/api/status
```

## 五视图怎么用

| 视图 | 回答的问题 | 看什么 |
|---|---|---|
| 图谱 | 它和谁有关系 | 有向边、权重、悬停高亮 |
| 家族树 | 它属于谁 | index 根 → 子页缩进树 |
| 分层 | 它还重不重要 | L0–L3 分组、权重徽标 |
| 索引 | 它都在哪 | 全库页面清单，点开即读 |
| 设置 | 我想改什么 | 数据根目录、自动归类、标签、自动刷新图谱 |

面板是只读优先的：浏览、搜索、读原文都不写盘；「建库 / 分类 / 搬家」这类写操作单独走 POST 接口。

## Coopanion 适配

桌宠那边是一个 `kind: world` 的扩展，**不直接读写文件**，全部走本机 HTTP，因此和 DSH 共用同一份 markdown：

| 工具 | 作用 | 走的接口 |
|---|---|---|
| `portal_recall` | 按关键词检索页面 | `GET /api/recall?q=&lib=&limit=` |
| `portal_summary` | 取当期摘要 | `GET /api/page?path=…` |
| `portal_sessions` | 翻对话时间线 | `GET /api/sessions[?day=]` |
| `portal_remember` | 记一笔到候选区 | `POST /api/remember`（另需令牌） |

安装：

```powershell
node scripts\install-coopanion-world.cjs          # 写依赖与 config.json
Copy-Item -Recurse -Force coopanion-world\* "$env:LOCALAPPDATA\..\Coopanion\data\extensions\node_modules\cortico-world-fish-memory\"
# 然后完全退出 Coopanion 再启动（ESM 不重启不生效）
```

失败时她只会说「连不上 DSH 的记忆服务」，不会凭空编记忆 —— 这是刻意的降级。

## 数据长什么样

```
memory/
├── catalog.json                # 库清单：id / 名字 / 别名 / 颜色 / 只读
└── libs/
    ├── life/  work/  game/  calendar/  pet/  legacy/
    │   ├── index.md            # 该库的路由表
    │   ├── log.md              # 时间线（append-only）
    │   └── pages/*.md          # 记忆页：frontmatter + 正文 + [[链接]]
    └── pet/raw/                # 原样保留的原始材料（只读）
```

一页的最小形状：

```markdown
---
title: 日历的提醒为什么是浮窗
date: 2026-11-12
type: decision
salience: 2
summary: 提醒必须盖住全屏应用，所以做成置顶浮窗而不是系统通知。
tags: [calendar, ux]
---

正文……相关：[[projects/calendar-companion]] [[skills/cdp-ui-screenshot]]
```

## HTTP 接口

前缀 `/heart_in_fish/api`，只监听 loopback。**所有路由都先过 DSH 的准入检查**（与 DSH 自己的 `/api` 同一道：Host/Origin 信任栅栏 + 浏览器登录态）；没有会话的本机客户端（桌宠、脚本）用 `x-fish-token` 兜底（自动生成到 `var/token.txt`），两者都不满足返回 401/403。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/status` | 版本、库数、页数（确认在线） |
| GET | `/catalog` | 库清单 |
| GET | `/graph` | 图数据（节点 + 边 + 层 + 权重） |
| GET | `/page?path=` | 读单页正文 |
| GET | `/recall?q=&lib=&limit=` | 关键词检索，返回 snippet |
| GET | `/sessions[?day=]` | 对话时间线目录 / 某天正文 |
| POST | `/remember` | 记一条到 `inbox/`（另需令牌） |
| POST | `/classify` · `/move` · `/library` | 归类 / 搬家 / 建库 |

完整字段见 [`docs/API.md`](docs/API.md)。

## 相对同类

和 `dsh-prime-memory` 这类「常驻 + 自动衰减 + 后台压缩」的记忆插件比，这里走的是另一条路：
**分层 + 显式权重 + 原文可读**，代价是需要人（或 agent）偶尔整理，收益是任何时候都能打开面板指着某页问「这条你凭什么记着」。

两者可以并存：`dsh-prime-memory` 管 `.memory` 的常驻人格，`memory-in-fish` 管 `heart_in_fish/memory` 的可视化与跨端共享。本插件对旧库只读。

## 开发

```bash
npm test                 # node --test：HTTP 路由访问校验 + 自动刷新设置
npm run graph            # 重建 var/graph.json
npm run graph:check      # 只校验不写
npm run stats            # 打印库/页/边统计
npm run import:sessions  # 增量同步 Coopanion 会话时间线
```

详细设计见 [`docs/`](docs)：`ARCHITECTURE.md`（架构）、`PLAN.md`（阶段与进度）、`CHANGELOG.md`（每次改了什么）、`WORKLOG.md`（踩过的坑）、`HANDOFF.md`（换人接手先看这里）、`PUBLISH.md`（发 GitHub / 进插件市场的步骤）。

## 状态与边界

- 当前 `0.7.11`：面板、分层/权重、自动归类、跨端只读 + 受控写入、会话时间线均已落地；HTTP 路由与 DSH 共用一套准入检查；新增可配置的图谱定时刷新（`autoRefreshMinutes`）。
- **暂缓**（不删不做）：本地小模型改写语气（P5/P6）、受控写入的图形化审批（P8）。原因写在 `docs/PLAN.md` 附录。
- 端口被占用时 DSH 会退到系统端口，桌宠侧需重新读 `/status` 发现 —— 目前靠配置，后续可做文件发现。
- 仅限本机：没有 TLS，不要把 43129 暴露到局域网。

## License

[MIT](LICENSE)
