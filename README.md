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
  <img alt="version" src="https://img.shields.io/badge/plugin-0.7.9-e3b341">
</p>

---

## 这是什么

`heart_in_fish` 是一套**纯 markdown 的长期记忆**，同时接在两端：

- **DSH Desktop**：一个插件（`memory-in-fish`），把记忆库解析成「库 → 四层 → 家族树」，在面板里可视化，并在对话里**按层、按需**注入。
- **Coopanion 桌宠**：一个 world 扩展（`cortico-world-fish-memory`），让她能检索、读摘要、翻对话时间线、记一笔。

两端看到的是**同一批文件**，不是同步出来的两份副本。

> 起因很朴素：记忆应该是能被人看见、能直接读、能 `git diff` 的东西。把一整柜子记忆藏进向量库和黑盒索引里，坏了没人修，换人也看不懂。

## 不只接 DSH：任何 agent 都能用

这库本体是**一个目录 + 一个 loopback HTTP 服务**，DSH 插件只是它的第一个客户端。所以「换一个 AI 软件」不等于「重建记忆」——按对方的能力挑一种接法：

| 接法 | 适合谁 | 从哪里开始 |
|---|---|---|
| 磁盘直读 | 能读写本地文件的 agent（Claude Code、Codex CLI、Cursor、自建脚本……） | 读 `memory/catalog.json` → 各库 `index.md` 路由 → 钻页；写回只进 `inbox/` |
| HTTP | 只会发请求的 agent / 别的语言写的程序 | `GET /api/status` 探活 → `/api/recall?q=` 检索 → `/api/page?path=` 读原文 → `POST /api/remember` 写候选（带 `x-fish-token`） |
| CLI | 要批量导入、校验、迁移 | `node packages/memory-in-fish/lib/cli.mjs libraries / graph / stats / recall` |

换客户端不改库结构：协议就是 [`docs/API.md`](docs/API.md) 里那几张表，页面格式就是 frontmatter + markdown。

关键在于**没有同步层**。DSH 插件、Coopanion 桌宠、你新接的那个 agent，读写的是同一批文件——不存在「A 记得、B 不记得」，也不存在两边合并冲突。多个 agent 同时写也不会打架：写入先进 `inbox/` 候选区，正式页仍由人（或指定的整理者）落定。


## 为什么不是又一个「套壳 RAG」

| 常见做法 | 这里的做法 |
|---|---|
| 向量库 + 黑盒索引 | 目录 + frontmatter + `[[wiki 链接]]`，`git diff` 就是记忆的变更史 |
| 每次对话把整库塞进 prompt | L0–L3 分层，按当前任务命中再取，不命中就不带 |
| 胶水层再存一份 | 没有第二份；DSH 写、桌宠读同一份文件 |
| 记忆「看起来记住了」 | 每页带权重（salience + 新鲜度 + 原文档），过期会降层而不是继续装作记得 |
| 写入不可控 | 跨端写入只进 `inbox/` 候选区，正式页的整理权在人手里 |

## 特性

- **四层语义**：L0 人格/偏好、L1 库路由、L2 条目摘要、L3 原始正文 —— 按「读取时机」分层，而不是按目录深度。
- **权重模型**：`weightOf()` 综合 `salience`、新鲜度、`retention`、所在层级，0–100；分层视图按权重降序排列。
- **五个视图**：图谱、家族树、分层、索引、设置 —— 面向不同问题（「它连到谁」「它属于谁」「它还重不重要」「它都在哪」）。
- **按需注入**：当前消息命中某页的 `triggers` 才注入该页的 L2；闲聊永远只带 L0。做 mod 的时候不会突然聊起单细胞分析。
- **零额外 token 成本**：不调模型、不做 embedding；扫描是本地纯文本解析，幂等可重跑。
- **可迁移**：整个库就是一个目录，拷贝即迁移；`docs/HANDOFF.md` 写了换人接手要看什么。

## 快速开始（DSH）

```bash
# 从本地目录安装（开发）
dsh plugin --profile desktop add link:E:\projects\ds-portal-memory\packages\memory-in-fish
```

装完**完全退出** DSH Desktop 再启动（bundle 行要重启才挂载），侧栏会出现 `memory-in-fish` 面板：
顶栏是你的库名 + 节点/边实时统计，右上角「重新扫描」会重建 `var/graph.json`。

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
| 设置 | 我想改什么 | 数据根目录、自动归类、标签 |

面板是只读优先的：浏览、搜索、读原文都不写盘；「建库 / 分类 / 搬家」这类写操作单独走 POST 接口。

## Coopanion 适配

桌宠那边是一个 `kind: world` 的扩展，**不直接读写文件**，全部走本机 HTTP，因此和 DSH 共用同一份 markdown：

| 工具 | 作用 | 走的接口 |
|---|---|---|
| `fish_recall` | 按关键词检索页面 | `GET /api/recall?q=&lib=&limit=` |
| `fish_summary` | 取当期摘要 | `GET /api/page?path=…` |
| `fish_sessions` | 翻对话时间线 | `GET /api/sessions[?day=]` |
| `fish_remember` | 记一笔到候选区 | `POST /api/remember`（要令牌） |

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

前缀 `/heart_in_fish/api`，只监听 loopback。读接口不需要令牌，写接口要 `x-fish-token`（首次写入自动生成到 `var/token.txt`）。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/status` | 版本、库数、页数（确认在线） |
| GET | `/catalog` | 库清单 |
| GET | `/graph` | 图数据（节点 + 边 + 层 + 权重） |
| GET | `/page?path=` | 读单页正文 |
| GET | `/recall?q=&lib=&limit=` | 关键词检索，返回 snippet |
| GET | `/sessions[?day=]` | 对话时间线目录 / 某天正文 |
| POST | `/remember` | 记一条到 `inbox/`（要令牌） |
| POST | `/classify` · `/move` · `/library` | 归类 / 搬家 / 建库 |

完整字段见 [`docs/API.md`](docs/API.md)。

## 相对同类

和 `dsh-prime-memory` 这类「常驻 + 自动衰减 + 后台压缩」的记忆插件比，这里走的是另一条路：
**分层 + 显式权重 + 原文可读**，代价是需要人（或 agent）偶尔整理，收益是任何时候都能打开面板指着某页问「这条你凭什么记着」。

两者可以并存：`dsh-prime-memory` 管 `.memory` 的常驻人格，`memory-in-fish` 管 `heart_in_fish/memory` 的可视化与跨端共享。本插件对旧库只读。

## 开发

```bash
npm test                 # node --test，语法/管线/链接检查
npm run graph            # 重建 var/graph.json
npm run graph:check      # 只校验不写
npm run stats            # 打印库/页/边统计
npm run import:sessions  # 增量同步 Coopanion 会话时间线
```

详细设计见 [`docs/`](docs)：`ARCHITECTURE.md`（架构）、`PLAN.md`（阶段与进度）、`CHANGELOG.md`（每次改了什么）、`WORKLOG.md`（踩过的坑）、`HANDOFF.md`（换人接手先看这里）、`PUBLISH.md`（发 GitHub / 进插件市场的步骤）。

## 状态与边界

- 当前 `0.7.9`：面板、分层/权重、自动归类、跨端只读 + 受控写入、会话时间线均已落地。
- **暂缓**（不删不做）：本地小模型改写语气（P5/P6）、受控写入的图形化审批（P8）。原因写在 `docs/PLAN.md` 附录。
- 端口被占用时 DSH 会退到系统端口，桌宠侧需重新读 `/status` 发现 —— 目前靠配置，后续可做文件发现。
- 仅限本机：没有 TLS，不要把 43129 暴露到局域网。

## License

[MIT](LICENSE)
