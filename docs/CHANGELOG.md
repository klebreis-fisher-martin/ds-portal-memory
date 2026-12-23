# CHANGELOG

## [0.7.11 / world 0.2.2] — 2026-12-23 定时刷新图谱 + 准入接线补全

- **新增自动刷新可视化**：设置项 `autoRefreshMinutes`（面板「设置 → 可视化」，或 `var/settings.json`），
  范围 0–1440 分钟，默认 0（关闭）。大于 0 时插件每 60 秒检查一次，到点重建 `var/graph.json`；
  首次启用时在第一次检查（≤1 分钟）刷新一次，之后按设置间隔重复。只写派生的图缓存，不改 `memory/` 页面，
  也不导入外部来源；失败只记 warn，不影响其他路由。
- **新增测试** `test/refresh.test.mjs`（默认关闭、0..1440 收敛、首次/间隔判定），`npm test` 共 15 项。
- **准入接线补全**：exact 路由显式声明 `auth: 'anonymous'`，并把 `connection` 和
  `connection.authentication` 一并放进 `ctx.inject([...])`。此前 DSH 0.3 下只注入 `webServer` 时，
  `connection.authentication` 可能取不到（热重载后直接 401）；现在本机令牌与浏览器会话两条腿都稳定。
- 文档同步：README、`packages/memory-in-fish/README.md`、本 CHANGELOG。

## [0.7.10 / world 0.2.2] — 2026-12-11 HTTP 路由补 DSH 访问校验

- **安全修复：`/heart_in_fish/api/*` 的 16 条 exact 路由接入 DSH 准入检查。**
  这些路由比内核 `/api` 前缀更长，webServer 分发时先于 DSH 自己的准入检查执行；
  之前任何网页（无论 Host/Origin）发出的请求都能直接命中，等于绕过了 DSH 的
  「只有已登录的 DSH 页面能调本机 API」这道闸。现在每条请求先调
  `connection.requestRejection(request)`（宿主没有该方法时退回 `connection.admit`），
  与 `/api` 共用同一道 Host/Origin 信任栅栏与浏览器登录态：
  - 宿主的浏览器会话放行 → 通过；
  - 否则 `x-fish-token` 等于 `var/token.txt`（本机桌宠/脚本的兜底）→ 通过；
  - 都不满足 → `401`（无登录态）或 `403`（来源不受信 / 拿不到准入服务）。
  - 校验器抛错、宿主没有 `connection` 服务时一律关闭（fail-closed），
    不把宿主 bug 变成敞开的写接口。
- **Coopanion world 0.2.2**：每个请求都带 `X-Fish-Token`（读也带）——桌宠没有浏览器会话，
  令牌是它过准入检查的唯一凭证；`portal_remember` 仍单独带一次。
- **令牌生成提前**：插件加载时即调用 `ensureToken()`，读请求不用等第一次写入。
- **新增测试** `packages/memory-in-fish/test/gate.test.mjs`（`npm test`，12 项）：
  放行、401/403、错令牌、校验器抛错、`admit` 两种返回、无服务、拒绝不泄漏数据、
  16 条路由逐条验证已挂闸门。
- 文档同步：`README.md`、`docs/API.md`（第 0 节重写为「访问校验与令牌」）、
  `docs/ARCHITECTURE.md` 安全节、`coopanion-world/README.md`。
- 版本：插件与根 `0.7.10`，world `0.2.2`；`dsh.engines.dsh` 仍为 `>=0.2.2-rc.5`
  （`connection` 服务在 0.2.2 系列即可用，不需要 0.2.3）。

## [0.7.9] — 桌宠工具改名 portal_*

- 桌宠侧四个工具由 `fish_recall / fish_summary / fish_sessions / fish_remember` 改为
  **`portal_recall / portal_summary / portal_sessions / portal_remember`**，与品牌 `DS-Portal-memory` 对齐。
- world id 仍是 `fish-memory`（改它会作废已有的 world 配置），插件包名仍是 `memory-in-fish`（改它会动到已装实例）。
- 桌宠侧需要**完全退出 Coopanion（含托盘）再启动**才会重新注册工具；旧名字不再保留别名。
- README 新增「命名约定」表：品牌 / 界面 / 协议三层，说明哪些会变、哪些不变。

## [未发布] — 更名：ds-portal-memory · 鱼的百川记忆

- 仓库 / 品牌由 `ds-supermemory · 鱼忆` 更名为 **`ds-portal-memory` · 鱼的百川记忆**；GitHub 旧地址自动重定向。
- README 增加「不只接 DSH：任何 agent 都能用」：磁盘直读 / HTTP / CLI 三条接入路径，强调没有同步层。
- 包 id 仍是 `memory-in-fish`、HTTP 前缀仍是 `/heart_in_fish`（改这两个会动到已装实例与桌宠配置，留到单独一步）。

## [0.7.9 / world 0.2.1] — 2026-12-09 发布准备：修乱码、迁目录、补 README/许可证

- **修插件介绍乱码**：`package.json` 的 description 曾被 PowerShell 按 ANSI 读写两次，变成
  `Memory in Fish 路 楸煎繂…`。改为正常中文，并补齐 `repository` / `homepage` / `keywords` / `author` / `bugs`。
  根 `package.json`、`coopanion-world/package.json` 的同类乱码一并修掉，world 的 `cortico.displayName` 改为「鱼的百川记忆」。
- **目录结构迁移**：`plugin/` → `packages/memory-in-fish/`。原因是 DSH 插件市场 CI 只从根或
  `packages/` `plugins/` `apps/` 子包读取 `dsh.bundle`，单数 `plugin/` 会被跳过，收录会被拒。
  同步更新了 `package.json` 脚本、`scripts/*.mjs`、`tests/*.test.mjs` 里的路径；历史文档（CHANGELOG/WORKLOG）按原样保留。
- **新增 `README.md`（仓库根）**：卖点、为什么不走 RAG、五视图、DSH 安装、Coopanion 接入、数据布局、HTTP 接口、
  与 `dsh-prime-memory` 的分工、开发命令、状态与边界。
- **新增 `LICENSE`（MIT）**、`packages/memory-in-fish/README.md`（npm/市场页用的短版）。
- **新增 `docs/images/`**：`icon.png`（256×256，由 `packages/memory-in-fish/icon.svg` 栅格化）、
  `architecture.png`（1280×570@2x，源文件 `_arch.html`，可用 Edge headless 重渲染）。
- **新增 `docs/market/klebreis-fisher-martin__heart_in_fish.yml`**：awesome-dsh-plugin 的收录条目
  （`category: memory`，icon 指向仓库内位图）。
- **新增 `docs/PUBLISH.md`**：建仓、topics、Release 预构建包、市场 PR、自检、踩过的坑。
- `npm test` 44 项全绿；HTTP `/heart_in_fish/api/status` 正常。

## [0.7.8] — 2026-12-05 记忆分层语义修正 + 权重模型

- 四层重新定义为「读取时机」而不是目录深度：L0 常驻（SOUL/MEMORY/BOOTSTRAP）、L1 路由（任意 index.md，含 diary/log/partner/persona/sessions 的分节索引）、L2 条目、L3 原文（aw/、PET 的 sessions/ diary/ log/）。此前 L1/L3 恒为 0 是判据太窄。
- 新增页面权重 weightOf()（0–100）：salience 基础分（60/40/25）+ 新鲜度（≤3 天 +25 / ≤7 天 +20 / ≤30 天 +12 / ≤90 天 +5）+ retention=keep +5 − 原文层 10。graph.json 的每节点带 weight。
- 分层视图按权重降序排列，行尾显示「权重 78 · S1 · project」。
- 修复：layerOf 之前先命中 META 里的 index.md，导致库首页全部落进 L0、L1 判断成为死代码。

## [0.7.7 / world 0.2.0] — 2026-12-05 旧库托底、Coopanion 面板

- 旧库（legacy）升级为「总库」：只读 + 禁止拖出（renderNode/索引行 draggable=false，dropTo 拦截并提示）。
- 删除重复页 game/projects/stellaris-firefly-leader-mod-2.md 与其失效索引行（拖动只读页产生的第二份）。
- Coopanion 世界新增 webUi()：只读总览面板（库/页数/健康/只读标记），bundle 在 dist/webui.js。
- 冒烟脚本重写：断言 id 一致、5 个必需方法、4 个工具、面板 state。

## [0.7.5] — 2026-12-05 记忆面板：折叠区块、拖拽转移、去掉网格

- 分层/索引改为「按记忆库折叠」的区块，块头显示页数与体积。
- 支持拖动转移：索引行、家族树节点拖到库标题上即搬过去（后端 POST /api/move）。
- 删除「网格」视图与卡片 CSS，视图收敛为 图谱/家族树/分层/索引/设置。
- HUD 增加转移状态文字。

## [0.1.2] — 2026-12-05 coopanion-world 补 envPromptVars

- 修 Coopanion 报 mod.envPromptVars is not a function：世界补 envPromptVars(){return {}}。
- 冒烟脚本加入必需方法断言。

## [日期] 阶段 — 标题`，下面写「做了什么 / 为什么 / 验证证据 / 已知问题」。

---

## [2026-12-05] P7.4 — 桌宠接入记忆库（Coopanion world 扩展 0.1.1）

用户：「目前桌宠似乎还没有被接入这个记忆库。」「可以，现在就写。确保能够读取同一份记忆。」

**0.1.1 修**：首次装进 Coopanion 后面板显示「不可用：create() 返回的实例 id [undefined] 与定义 id [fish-memory] 不一致」。
原因是世界装载器会用 `instance.id === definition.id` 判定可用性，而我的类没暴露 `id`。
已加 `this.id = 'fish-memory'`、`this.label`，并补了空的 `start()/stop()`；`var/smoke-world.mjs` 现在**先断言 `inst.id === world.id`**，不一致直接 exit 1，防复发。

- 新增 `coopanion-world/`：Coopanion 世界扩展 `cortico-world-fish-memory`（`cortico.kind = "world"`，`api: 6`），导出 `id/label/defaults/create/describe`，给她四个工具：
  - `fish_recall`（`GET /api/recall`）、`fish_summary`（`GET /api/page`，总览/日/月）、`fish_sessions`（`GET /api/sessions`）、`fish_remember`（`POST /api/remember`，读 `var/token.txt` 作 `X-Fish-Token`）。
- 关键取舍：**不直接读写文件**，只走 loopback HTTP → 与 DSH 共用同一份 markdown，不出现第二份记忆；任何失败只返回一句「连不上 DSH 的记忆服务（原因）」，不抛异常、不编造。
- 安装脚本 `scripts/install-coopanion-world.cjs`（幂等）：把依赖 `cortico-world-fish-memory` 写进 `Coopanion\data\extensions\package.json`，把 `worlds.fish-memory` 写进 `companion\config.json`；改动前已备份到 `var/config-backup-before-fish-memory.json`。
- 文档 `docs/API.md` 增第 6 节（工具↔接口对照、安装/升级、生效条件、降级行为）。

验证：`node var/smoke-world.mjs`（真实调 43129）四个工具全部返回内容——`fish_summary` 拿到总览全文、`fish_recall("桌宠")` 命中 3 条并给出 `memory/libs/pet/...` 路径、`fish_sessions` 目录 31 天 596 条、指定日返回 8 条原文、非法日期返回「day 要给 YYYY-MM-DD」。**需要完全退出并重启 Coopanion 才加载**（本机当前 16 个 Coopanion 进程仍在运行，尚未重启）。

---

## [2026-12-05] P7.3 — 桌宠记忆分层摘要（0.7.3）

用户：「这个桌宠的记忆量确实是很大的…我这边倾向于把这些内容进行分层后总结记录，而不是全部塞进上下文…在桌宠选项卡下多有几个层，用于分类管理桌宠记忆。」

- 新增 `scripts/build-summaries.mjs`：从 `pet/sessions/<日期>.md` 抽出日摘要 → 月摘要 → 总览三层，写入 `memory/libs/pet/summary/{day,month}/` 与 `summary/overview.md`；**抽取式，不调模型、不改写**（每天取开场/她最长的句子/交代句/中间取样/收尾，主题词按词频去停用词）。幂等：内容不变不写盘。
- `pet/index.md` 加「分层摘要」入口与「阅读顺序（省上下文）」四层说明。
- `buildContext`：当前库是 `pet` 时，注入 3 行层级入口（总览 / 今天日摘要 / 月摘要与原文），不再把整库塞上下文。
- 版本 0.7.3；同步 profile 安装副本。

验证：`node scripts/build-summaries.mjs --write` → 日摘要 31 · 月摘要 3 · 总览 1（35 页）；`linkcheck` files=152 links=263 broken=0；`graph --write` libs=7 nodes=166 edges=251；`npm test` 44 pass。

---

## [2026-12-05] P7.2 — 对话时间线：把她的 31 天原话读进来（0.7.1）

用户：「coopanion 也是有记忆的，有日记…」「我希望能有一个能一眼看到全部记忆，像你这边一样，有一个可以阅读的功能…不筛选，按照时间顺序原样读。」

- 新增 `scripts/import-sessions.mjs`：从 `Coopanion/data/home/companion/data/runs/<run>/` 的 `transcript.jsonl`（用户消息）+ `toolcalls.jsonl`（`pet_say` / `sovits_speak` 台词）重建对话时间线，按天分页到 `memory/libs/pet/sessions/<日期>.md`，并生成 `sessions/index.md` 与 `var/session-index.json`。
- 31 天、596 条（去重后）、68 个 run；内容不变则不重写（重跑输出「0 页需要更新」）。
- 新增 `GET /heart_in_fish/api/sessions`（目录 / `?day=` 取正文），供 Coopanion 侧读取。
- 面板新增「索引」视图（按库 → 分组 → 页 的目录式列表，点一行读原文）。
- `pet/index.md` 增加「对话时间线」入口；`npm run import:sessions`。
- 文档 `docs/SESSIONS.md`（数据来源、去重规则、幂等说明、已知取舍）。

验证：`npm test` 44 pass（新增 `tests/p8-sessions.test.mjs` 4 条）；`linkcheck` files=116 links=180 broken=0；`graph --write` libs=7 nodes=130 edges=177。

---

## [2026-12-05] P7.1 — 跨端接口 + 桌宠记忆并入（0.7.0）

用户：「coopanion也是有记忆的，有日记，你可以把这个加入我们的记忆系统当中。」

- 新增跨端只读检索 `GET /heart_in_fish/api/recall`（标题/摘要/正文打分，返回 snippet；空查询不扫库）与受控写入 `POST /heart_in_fish/api/remember`（落 `<lib>/inbox/`，需 `X-Fish-Token`，令牌在 `var/token.txt` 自动生成）；每次调用追加 `var/api-log.jsonl`。
- 新增 `scripts/import-coopanion.mjs`：把桌宠工作区的日记/相处笔记/人设/月志镜像进新库 `memory/libs/pet/`，保留 `sources: ["coopanion:..."]`，按 mtime+size 增量、可反复跑。
- 新库 `pet`（桌宠 · 桌宠记忆）：55 页（日记 40 / 相处笔记 7 / 月志 3 / 人设 4 / 索引 5），`retention: keep`。
- 文档：跨端契约 `docs/API.md`、导入说明 `docs/IMPORT-COOPANION.md`；脚本入口 `npm run import:coopanion`。

验证：`npm test` 40 pass；`linkcheck` files=84 links=148 broken=0；`graph --write` libs=7 nodes=98 edges=145 cross=20；重跑导入只写 5 个索引（幂等）。

---

## [2026-12-05] P6.9 — 连线不再压住节点、不再抢点击（0.6.3）

用户反馈：「路径太多就会覆盖掉原有标签，导致没法点击项目，总是点到路径上。」

- 连线全部抽到单独一层 `g#edges`，画在所有分区框与节点**之下**（之前每个库的边跟自己的框混在一起，后画的库还会盖住前面的框）。
- `.mif-kedge` / `.mif-kcross` 加 `pointer-events:none`，鼠标永远命中方框与文字，不会命中线。
- 结构：`g#stage > (g#edges, g#sections)`，缩放/平移仍只作用于 `#stage`。

验证：`node --check`；`render-smoke` 49 rect / 112 path；`npm test` 34 pass；已同步（0.6.3）。

---

用户反馈：「我把鼠标放到一个项目上，所有的路径都会被高亮，但应该只高亮跟这个项目相关的路径。」

- 根因：边的 `active` 判断里有一句 `|| e.from === sec.indexId`，只要你悬停任何节点，库首页的全部出边都被点亮。
- 修法：`active` 只认 `e.from === hover || e.to === hover`；其余边加 `data-dim="1"` 压到 5% 透明度。
- 顺带：悬停节点的**直接邻居**不再被压暗（之前一起灰掉，看不出"关联到谁"）；跨库虚线也按同样规则高亮/压暗。

验证：`node --check`；`render-smoke` 49 rect / 112 path；`npm test` 34 pass；已同步（0.6.2）。

---

用户反馈：「现在挺好的了。但是应该具备有放大缩小和调整视野位置的能力，不然现在完全看不清楚。」

- 滚轮缩放：以光标位置为锚点（1/1.12 ~ 1.12 每格），范围 0.45×–3.2×；用 `addEventListener('wheel', {passive:false})` 绑定，避免页面跟着滚。
- 拖动平移：在空白处或分区框上按住拖，整体 `translate`；节点/方框上按下仍是"拖拽转移"，两者用 `stopPropagation` 区分。
- 右上角三个按钮：`+` / `−` / `1:1`（还原视野）。
- 变换只作用在 `<g transform>` 上，节点坐标与 `/api/move` 的落点判定不受缩放影响（`toSvg()` 做了逆变换）。

验证：`node --check` 通过；`render-smoke` → 49 rect / 112 path，`viewBox` 不变；`npm test` 34 pass；已同步（0.6.1）。

---

**为什么换**：用户看完力导向版给了一句「算了，结果不太好。直接生成类似 KEGG 的通路图谱吧。因为独立的大的文件夹下面，记忆之间也是存在相互关系的。」

判断：记忆图的边大量是「库首页 → 每个条目」的星形（`route` 边），力导向对这种拓扑只有一种结局——把星臂压成毛线球。原插件那种力导向之所以能看，是因为它的库小、页少；我们的旧库 23 页一进来就散架。

**新布局（分层通路图）**

- 每个库 = 一张"通路区"（圆角框 + 库名 + 页数 + 可编辑/只读标记）。
- 库内以 `index` 为根做 BFS 分层，同层节点按上一层邻居的重心排序（barycenter），减少交叉；一层超过 8 个就折行。
- 节点画成方框（宽度随标题长度 56–120px，超 14 字截断），引用关系画成带箭头的三次贝塞尔曲线，颜色取自库色；跨库引用是灰色虚线（勾选「显示跨库关联」才画）。
- 拖拽转移保留：把方框拖到下方库 chip 上即移动/复制（旧库为复制）。

**验证**：`node --check` 通过；`render-smoke` → `{"svg":1,"defs":1,"marker":1,"path":112,"g":49,"rect":49,"text":55}`，`viewBox 0 0 1040 1506`；`npm test` 34 pass；已同步 profile（0.6.0）。

**取舍**：分层图牺牲了"自然聚团"的观感，换的是可读性——每一页属于哪个库、在引用链的第几层、彼此怎么连，一眼可见。真正需要"看整体密度"的场景可以再补一个"概览缩略图"，暂不做。

---

**问题一：图谱只显示几个白点**

力导向迭代里只限制了单步位移（`temp`），没限制坐标范围。几个被斥力甩出去的节点把包围盒撑到几千像素，`viewBox` 自适应取景后整张图被缩成针尖。

修法：每次迭代把坐标夹进画布（`clamp(x, 40, W-40)` / `clamp(y, 40, H-40)`），斥力/弹簧力各加上限，弹簧系数降到 0.35、向心 0.02。现在 `viewBox ≈ 972×672`，`render-smoke` 增加断言防回归。

**问题二：旧库不画，拖不出去**

去掉 `id !== 'legacy'` 过滤。旧库节点用 `--readonly` 半透明显示，图仍按 6 个库 43 个节点布局。

**问题三：需要手动转移能力（用户："万一没有自动归位，还有手动改的能力"）**

- 服务端 `POST /heart_in_fish/api/move` → `library-ops.movePage({fromLibrary, fromId, toLibrary})`
  - 可编辑库 → 可编辑库：移动文件 + 从源 index 删行 + 目标 index 追加行
  - 旧库只读 → 复制一份到目标库，旧库原样不动（`copied: true`）
  - 保留库内相对子路径（`skills/xxx.md` 仍落 `skills/`），否则页内相对链接会集体失效
  - 同名冲突自动 `-2/-3`；完成后 `rebuildGraph()`
- 客户端：图谱下方多了一排库 chip，**把节点拖到 chip 上**即转移，hover 高亮落点，完成后自动刷新；失败在面板里显示原因（不会静默）。
- 验证：`movePage` 实跑 life↔learn 往返，`linkcheck` 回到 `broken=0`；`npm test` 34 pass；`render-smoke` → 43 节点、viewBox 正常。

**注意**：页面若被其他页用硬链接指向（如 `global/legacy-index.md` 指向 `libs/life/skills/xxx.md`），移动后那条链接会被 `linkcheck` 报出来，需要手动改指——这是软隔离库的已知代价，暂不做全局链接重写。

---

**做了什么**

1. `SvgGraph` 的布局从"圆周均布"换成 **Fruchterman-Reingold 力导向**：斥力 `k²/d`、边弹簧 `d²/k`、轻微向心力、线性降温 `×0.972`，一次性迭代 **420 次**收敛后**完全静态**渲染。
   - 结果：网络图有该有的连贯结构（页面聚成团、跨页连线自然成桥），但不会像实时模拟那样抖或抽。
   - 初始位置按序号撒在圆上并加确定性扰动 → 每次刷新图都一样，不会"今天这个样明天那个样"。
2. 图谱默认**不画 `legacy` 库**（旧 `.memory` 的 23 页只读副本，与现有内容重复），节点从 43 降到 20，图明显干净。
3. 视图自适应：按节点包围盒 + 46px 边距生成 `viewBox`，整张图自动铺满可用区域。
4. 交互：悬停节点高亮与它相邻的边/邻居并显示标题、点击打开页、搜索命中亮/未命中淡、跨库边仍为虚线（勾选才画，布局权重 0.35 让它只做弱牵引）。
5. **家族树圆点统一为 7px**（原来是 salience 1/2/3 → 8/6/4.5）。salience 改用 meta 文字 `S1/S2/S3` 标注——一族里点大小不一显得脏。

**为什么**：用户反馈「图谱缺乏连贯性、看着诡异，能不能直接移植原插件那个力导向图再做微调」；并追问「家族树里点大小不统一是根据什么来的」。原插件的观感来自力导向的自然抱团，移植其布局算法即可，无需引入 d3。

**验证证据**：`node --check` 通过；`render-smoke` → `{"svg":1,"line":53,"g":20,"circle":20}`（20 个节点 = 6 库去 legacy 后全部页面）；`npm test` 34 pass；已同步 profile（0.5.1）。

**已知问题**：`GraphView`（旧 canvas 版）代码保留未删，等新图在真机验收后再清理；420 次迭代在 20 节点下 < 5ms，节点涨到 200+ 时需要改成 worker 或降迭代。

---

**做了什么**

1. **放弃 canvas 物理模拟**：新增 `SvgGraph`，库按圆周均布、库内节点绕库心小环均布，位置在渲染时一次算好。
   - 没有任何每帧循环、没有自转、没有阻尼回弹 → 不会抖、不会抽。
   - viewBox `760×540` + `preserveAspectRatio="xMidYMid meet"`，浏览器自动缩放居中，不需要 `fitView()`。
2. 视觉改成系统级：背景透明、关系线 `stroke-width:1 / opacity:.14`、节点低饱和圆点（salience 决定半径 5.4/3.9/3），只有 **悬停节点才显示标题**。
3. 交互保留最小集：悬停放大 + 外环、点击打开页、搜索命中高亮 / 未命中淡出 `opacity:.22`、跨库边开关（过中心的二次贝塞尔虚线）。
4. **配色**：`#4FE3C1` / `#3FB8A0` 等霓虹青统一换成深蓝 `#2F6BFF`；`.mif-hudstat` 统计条改中性（去掉发光、渐变、青色边框与等宽高亮），`--mif-cyan` 变量改名为 `--mif-accent`。
5. 版本 0.4.2 → **0.5.0**；`index.js` 的 `/api/status` 版本号同步（此前一直报 0.4.0，属于漏改）。

**为什么**：用户两次否定视觉——先嫌"动态太鬼屎、有抽搐、看不懂"，再明确要求「直接弄一个简单版本的 UI，简洁明了干净整洁，苹果/华为系统那种美感」，并指出「图谱并没有工作」。物理模拟在低帧率/大数据量下不可控，改声明式布局可保证"一定画得出来、一定不抖"。

**验证证据**：`node --check plugin/client.js` 通过；`node scripts/render-smoke.cjs` → `svg content: {"svg":1,"line":54,"path":11,"g":43,"circle":49,"text":12}`（49 个节点圆、11 条跨库弧）；`npm test` → 34 pass；已同步 profile（安装版本 0.5.0）。

**已知问题**：布局是静态的，节点多时同一库的圆环会挤（当前最大 work 11 个，可接受）；真机观感待用户刷新确认。

---

**做了什么**

1. 图谱不再持续物理模拟：进入面板时一次性 `settle(700)` 把布局跑到静止，之后**只有拖动时**才动（松手 0.6s 内回弹完就停）。
2. 自动取景 `fitView()`：按节点包围盒算缩放，居中留 28% 边距，一进来就能看清全图。
3. 自转默认关闭，开启后速度为原来的 1/4（`0.00004 rad/ms`）；「重置视图」改名「重新布局」，重跑 settle + 取景。
4. 去掉持续漂移的网格动画与常显标题；扫描线从 7.5s 放慢到 26s、透明度减半；HUD 刻度盘从旋转改为静止。
5. 节点光晕从 3.4 倍半径收到 2.6 倍、透明度降低；关系边更细更淡；悬停高亮保留。
6. 三视图 UI 重做：
   - **家族树**：库卡片带渐变底与投影，节点改为三列网格，左侧有连接线（hover 高亮），元信息右对齐等宽数字；
   - **分层**：L0–L3 标签改成实心色块徽章，行距加大；
   - **网格**：卡片左侧按节点 type 着色（`--mif-card-accent`），hover 上浮 + 抬升阴影，摘要行高放宽。
7. 修一个自扰 bug：搜索框输入会重跑整个 canvas effect（含重排），导致画面抽动；现在挂载只初始化一次（`initedRef`），数据变更才重排。

**为什么**：用户反馈"动态效果有点太鬼屎了，有抖动和抽搐，不停止自转什么都看不清；要缓慢柔和、符合人类操作逻辑"。

**验证证据**：`node --check plugin/client.js` 通过；`node scripts/render-smoke.cjs` → 四个组件全 `ok`；`npm test` → 34 pass；已同步到 profile（安装版本 0.4.2）。

**已知问题**：真机观感未验证（要用户刷新看）；`auto` 打开时是绕画布中心转，取景偏移会让旋转中心略偏，可接受。

---

## [2026-12-05] P6.1 — 修复面板空白 + 科幻视觉加固（0.4.1）

**做了什么**

1. **修 bug**：`GraphView` / `SettingsView` 原先是当普通函数在 `FishPanel` 里调用（`GraphView({...})`），它们的 hooks 就直接算进了 FishPanel 的 hook 链；而 FishPanel 在 `graph.state === 'loading'` 时提前 return，导致两次渲染的 hooks 数量从 0 变 6，React 抛 *Rendered more hooks than during the previous render*，整块面板被打死（表现为「点进去全空白」）。改为 `h(GraphView, {...})` / `h(SettingsView, {...})` 真正按组件渲染。
2. 新增 `ErrorBoundary`（class 组件）：渲染异常在面板里直接打印堆栈，不再静默空白。
3. 视觉：HUD `LINK` 呼吸灯与数字辉光；图谱网格缓慢漂移、自上而下扫描线、canvas 同心环 + 36 格旋转刻度、悬停关系边辉光、`salience=1` 节点常显标题；全局四角取景框、卡片浮起阴影、开关发光。
4. 测试辅助：`exports.__dev`（只给本地冒烟用）+ `var/render-smoke.cjs`（假 React + 假 window，直接跑三个视图的渲染色）。

**为什么**：用户反馈点进「鱼的百川记忆」全空白；同时要求「做不到全动态，至少看起来很炫酷」。

**验证证据**：`node --check plugin/client.js` 通过；`node var/render-smoke.cjs` → `GraphView / SettingsView / FishPanel / ErrorBoundary` 全部 `ok`；`npm test` → 34 pass；`/api/status` 仍报 0.4.0（宿主进程未重启，属预期）。

**已知问题**：真实渲染进程的 console 拿不到（本机 Electron 未开远程调试），所以 hook 顺序这一条是**依据 React 规则推断**的高置信结论，仍需用户在面板里刷新确认；若仍空白，ErrorBoundary 会把错误显示出来。

---

## [2026-12-05] P6 — 记忆图谱（力导向 HUD）+ 设置面板迁移

**做了什么**

1. 新增 `plugin/lib/settings.mjs`：13 个白名单字段 + `sanitize()` 收敛 + `var/settings.json` 持久化。
2. `context.mjs` 接 settings：`enabled` / `bootInjection` / `retrievalInjection` / `maxChars` 生效。
3. 新增路由：`GET/POST /api/settings`、`GET /api/health`、`GET /api/page?path=`（限 `memory/` 内）。
4. 面板新增「图谱」视图（默认）：canvas 力导向 + 3D 自转 + 悬停邻居高亮 + 拖拽 + 滚轮缩放 + 双击开页 + 按 type 图例；新增「设置」视图（分组开关/数字/下拉）+ 记忆健康卡；顶部加 HUD 统计条。
5. `graph.mjs`：缺 `type` 的节点回落 `fact`。

**为什么**：要"一眼看懂记住了什么、怎么连"，并让开关集中一处；参考 dsh-plugin-memory 的图谱与设置项迁移。

**验证证据**：`npm test` → 34 pass；健康指标 `dangling 0 / orphans 0 / missing 0`；`nodes=43 edges=91 cross=20`。

**已知问题**：宿主运行时仍是 0.3.0，`/api/settings` 与 `/api/health` 要重启 DSH 后才有；追忆类选项（`proactiveRecall`/`recallPerSession`/`weeklyReview`）目前只存配置，未接线，面板里标了「预留」。

---

## [2026-12-05] P4 — 调用层：路由注入、记忆开、点名跨库

**做了什么**

1. 新增 `plugin/lib/state.mjs`：运行态 `var/state.json`（`enabled` 记忆开关、`activeLibrary` 当前库、`updatedAt`），只读写这一个小文件。
2. 新增 `plugin/lib/context.mjs`：`buildContext(root,{query,library})` 装配「记忆路由」——全局层 + 当前库 + 点名跨库；只给页面路径和一句话摘要，**不给正文**，正文由模型按需 `read`。总预算 1800 字符，超了先砍当前库条目。
3. 注入：`ctx.systemPrompt.context({name:'memory-in-fish-routes', order:880, text})`，异常全部吞掉（注入失败不拖垮会话）。
4. 新增接口：`GET/POST /api/state`（开关与切库）、`GET /api/context?query=&library=`（调试用，可看实际注入文本）。
5. 面板新增「记忆开」勾选框与库选择器，状态落服务端，和注入读的是同一份。
6. 新增 `tests/p4-context.test.mjs` 7 条（开启/关闭、点名跨库、泛别名不触发、路由过滤、状态读写）。

**为什么**

用户要「该调取时调取、不该调取时不占上下文」，并且「记忆开下面可以选择哪个记忆库」。做法是只注入目录、不注入内容，跨库必须点名。

**验证证据**

- `npm test` → 30 pass / 0 fail（P1 12 + P2 6 + P4 5 + 本次 7）。
- `buildContext` 手测：`继续做游戏 mod → cross=[game]`；`今天的日程 → cross=[calendar]`；`我昨天没睡好 → cross=[]`；`植物单细胞 seurat 报错 → cross=[]`。
- 上下文长度 1691 字符（预算 1800），不含页面正文（断言 `## 拓扑` 不出现）。

**已知问题**

- 宿主侧改动需重启 DSH 才生效；重启前 `/api/state`、`/api/context` 与注入都不存在。

---

## [2026-12-05] P1.5 — 旧库全量迁移

**做了什么**

1. 新增 `scripts/migrate-legacy.mjs`（默认 dry-run，`--write` 才落盘）：23 条显式映射，复制页面、补 `library/migrated_from/migrated_at`、按新位置重算内部链接、在各库 `index.md` 写入可重复运行的 `<!-- migrated:begin -->` 分区。
2. 新增 `memory/global/index.md`（L0 全局层首页）。
3. 迁移落位：global 8 页、work 10 页、calendar 2 页、game 2 页、life 1 页。
4. 新增 `docs/MIGRATION-2026-12-05.md` 迁移报告。

**为什么**

用户要求「把旧库里面的记忆全部归类到已有的内容当中去」，旧库继续只读留档，新库承担日常读写。

**验证证据**

- `node var\linkcheck.mjs` → `files=29 links=94 broken=0`
- `node plugin/lib/cli.mjs graph --write` → `libs=6 nodes=43 edges=91 cross=20`
- `npm test` → 23 pass / 0 fail
- 旧库与 `var\backups\memory-20261205` 逐文件 SHA256 比对：25/25 完全一致

**已知问题**

- 旧 `log.md` 整篇留档为 `global/legacy-log.md`，尚未拆成时间线条目。
- `raw/` 未迁（保持"raw 只读、按需引用原路径"）。

---

## [2026-12-05] P0 — 地基与留档

**做了什么**

1. 建立工程根 `E:\projects\ds-portal-memory\`，目录：`docs\`、`plugin\{lib,client,skills}`、`runtime\{prompts,scorer}`、`models\`、`memory\{global,libs\{life,singlecell,game,calendar,_archive}}`、`var\{graph,logs,backups}`、`tests\`。
2. 旧记忆库快照：`%USERPROFILE%\.memory` → `var\backups\memory-20261205\`。
3. 写两份决策记录：`ADR-001-readonly-first.md`、`ADR-002-naming-and-layout.md`；`ARCHITECTURE.md` 初稿；`RUNBOOK.md`、`HANDOFF.md`。
4. `.gitignore` 排除 `models/`、`var/graph/`、`var/logs/`、`var/backups/`、`node_modules/`。
5. 本地 git 仓库初始化并首次提交。

**为什么**

用户批准计划书，要求先做地基、把旧库现状留档，避免后续改动无法回溯。

**验证证据**

- `var\backups\memory-20261205-source.sha256` 与 `-copy.sha256`：源 25 个文件 / 备份 25 个文件，`Compare-Object` 结果为空（哈希清单完全一致）。
- 源目录 mtime 清单 `memory-20261205-mtime.txt` 已记录，后续任何阶段可用它证明 `.memory` 未被改动。
- 备份体积 0.11 MB。

**已知问题**

- `models\` 为空，P5 才下载；`plugin\` 目前只有空目录，P1 开始填代码。
- 旧库扫描尚未开始（P1）。

## [2026-12-05] P1 — 只读读取器与图构建

**做了什么**

1. `plugin/lib/store.mjs`：frontmatter 极简 YAML 解析、BOM 处理、markdown/wiki 链接抽取、相对链接解析（含 `.md` 补全与目录 index）、index.md 路由行解析、库文件枚举。
2. `plugin/lib/graph.mjs`：库 → 节点/有向边（`route` 来自 index 路由、`link` 来自正文链接）；四层 L0–L3 判定；空库不产生虚拟根。
3. `plugin/lib/cli.mjs`：`libraries` / `stats` / `graph --check|--write`；唯一写盘点是 `var/graph/graph.json`。
4. `tests/p1-store-graph.test.mjs`：9 个单测（YAML、BOM、链接、解析、层号、图构建、空库）。
5. 根 `package.json`：`npm test` 走 `node --test "tests/**/*.test.mjs"`。

**为什么**

P1 的目标是"只读地把旧库读成一张图"，为 P2 的家族树提供数据；所有派生数据必须可删可重建。

**验证证据**

- `node --test "tests/**/*.test.mjs"` → 9 pass / 0 fail。
- `node plugin/lib/cli.mjs stats` → legacy 库 23 页 / 106,135 字节。
- `node plugin/lib/cli.mjs graph --write` → `libs=5 nodes=23 edges=58`；legacy 边构成 `{"route":22,"link":36}`；四个新库节点 0（空库正确）。
- 旧库哈希复核：25 个文件与 `memory-20261205-source.sha256` **完全一致**。

**已知问题**

- 目前只识别 `route` 与 `link` 两类边；`temporal`（同项目相邻时间）与 `replaced`（被取代）留到 P2 视需要再加。
- 四层里的 L1（库级路由摘要）尚未生成，等 P3 多库落地后再补。

## [2026-12-05] P2 准备 — 库重划分与软隔离

**做了什么**

1. 库重划分（catalog.json v2）：`singlecell`（植物）+ `singlecell`（登革热）合并为 **work**；新增 **learn**（Learn & Homework）；`life` 改为 **Life & Others**；`game`、`calendar` 保留。`calendar` 标记 `retention: keep`（不衰减）。
2. 每个库落一个 `index.md`（L1 路由页），写清"收录什么/不收什么/相关库"，并用 `@lib/` 形式互相链接。
3. 软隔离实现（ADR-003）：
   - `store.mjs` 新增 `resolveCrossLink`，支持 `@learn/index` 与 `../learn/index.md` 两种写法。
   - `graph.mjs` 输出 `crossEdges`（`kind: 'cross'`，带 `fromLibrary/toLibrary`），与库内 `route/link` 分开统计；库元信息（aliases/retention/color/icon/description）随图输出。
   - `cli.mjs` 的 `libraries` 打印别名与保留策略。
4. 测试补 3 条跨库用例，共 12 条。

**为什么**

用户澄清"库并非完全隔离，而是大 memory 下的几个主要分区，直接点名时应可调用"。因此从"硬隔离"改为"软隔离 + 显式点名穿透"。

**验证证据**

- `node --test "tests/**/*.test.mjs"` → 12 pass / 0 fail。
- `node plugin/lib/cli.mjs graph --write` → `libs=6 nodes=28 edges=58 cross=9`；跨库边分布 work 2 / learn 2 / life 2 / game 1 / calendar 2。
- 旧库哈希复核：仍与快照一致。

**已知问题**

- 点名检索（aliases 命中 → 跨库召回）只定义在 ADR 里，P4 才实现。
- 库 `index.md` 目前是手工写的模板，P3 要把它做成建库时自动生成。

## [2026-12-05] P2 — 家族树设计稿

**做了什么**

- 新增 `docs/DESIGN-TREE.md`：根 → 库 → 条目 → 子页的四层树；三种视图（树/分层/搜索）；三种边（route/link/cross）的画法；详情抽屉；顶部控件（记忆开关、库选择器、重新扫描、显示跨库关联）；性能与降级；与"点名调用"的联动。
- 更新 `PLAN.md` 的库名（singlecell → work，新增 learn）与 P2/P3 状态。

**为什么**

用户确认"可以进行整个家族树的记忆库设计"，先把界面与交互定下来，再写客户端探针，避免画错。

**下一步**

P2 的实质工作：在当前 DSH 0.2.2-rc.5 上做最小客户端插件探针，确认能否挂到侧栏/设置页；能则按设计稿铺树，不能则退到独立本地页（127.0.0.1:43129/heart_in_fish/）。

## [2026-12-05] P2 探针 — 边栏入口 + 客户端面板雏形

**做了什么**

1. 反推 `@linxin666/dsh-client-ui-skill-explorer@0.4.4` 的客户端注册方式，确认两个座位：`sidebar.panellist`（左边栏一行）+ `main`（主区域页面），都用 `ctx.slots.inject` 包裹（座位不存在时静默跳过，不会让启动失败）。记录于 `docs/RECON-CLIENT-SLOTS.md`。
2. 新建插件包 `plugin/`（包名 `memory-in-fish`，版本 0.1.0）：
   - `index.js`：宿主半边，只暴露两个只读路由 `/heart_in_fish/api/status` 与 `/heart_in_fish/api/graph`，读 `var/graph/graph.json`，不写任何文件。
   - `client.js`：客户端半边，手写 `window.__ModuleLoader__.load` 模块（无需构建），注册边栏"鱼的百川记忆"+ 面板。
   - 面板具备：家族树视图（库卡片 → 条目，圆点大小=salience，颜色=库色）、分层视图（L0–L3 各自页数与 KB）、搜索过滤、显示跨库关联开关、重新扫描、右侧详情抽屉（摘要/层/热度/最后访问/大小/出入边/跨库引用）。
3. 安装：`plugin_manager install_bundle file:E:\projects\ds-portal-memory\plugin` → `application: applied`，**无需重启**。

**验证证据**

- `GET /heart_in_fish/api/status` → `{"ok":true,"plugin":"memory-in-fish","version":"0.1.0","generatedAt":"2026-12-04T16:11:36.611Z","libraries":6,"nodes":28,"edges":58,"crossEdges":9}`。
- `node --check` 两个入口文件均通过。

**未验证**

- 边栏是否出现"鱼的百川记忆"、面板样式是否符合深色主题——需要网页重新加载后人工确认（客户端模块在页面加载时装配，宿主半边可热生效但客户端不会自动插入运行中的页面）。

**回退**

- `disabled: true` 或 `plugin_manager` 卸载；面板消失不影响任何记忆数据。

## [2026-12-05] P2 — 网格视图、可视化建库、关键词分类器

**做了什么**

1. 面板新增两个视图与一个动作：
   - **网格**：所有页面平铺成卡片（库色点 + 标题 + 摘要 + 层/大小），点击进详情抽屉。
   - **＋ 新建记忆库**：弹窗填 id / 名 / 别名 / 说明 / 颜色，直接落盘。
   - 家族树视图保持原样（库卡片 + 条目 + 跨库虚线）。
2. 宿主路由扩到 6 个：`status`、`graph`、`catalog`、`library`(POST)、`classify`(POST)、`graph/rebuild`(POST)。
3. 新增 `plugin/lib/library-ops.mjs`（受控写 + 分类器）：
   - `createLibrary()`：校验 id、建目录、写 `index.md`（带 frontmatter 与 triggers）、追加 catalog。
   - `rebuildGraph()`：重建 `var/graph/graph.json`。
   - `classifyText()`：本地关键词分类，别名命中计分、句首加权、旧库不参与、低分建议新建库。
4. CLI 加 `classify` 与 `create` 子命令。

**为什么**

用户要求：面板里能手动新建记忆库；把原插件的"记忆网格"并进来；现有对话先分类，后续对话自动分类。

**验证证据**

- `npm test` → 18 pass / 0 fail（新增 `tests/p2-classify.test.mjs` 6 条：单细胞→work、作业→learn、stellaris→game 不串 work、旧库不参与、无命中建议新库、句首加权）。
- 分类实测：
  - "继续做单细胞的分析，seurat 流程卡在整合那一步" → work(4)
  - "今天想聊点别的，晚上吃啥" → life(5)
  - "帮我看看 stellaris 的 mod 为什么进不了游戏" → game(6)
  - "作业还没写完，明天要交" → learn(3)
- 会话内容分类报告：`docs/CLASSIFY-2026-12-05.md`（8 段内容 + 建议新建 pet / model 两个库）。

**已知问题**

- 运行中的 DSH 仍加载着 0.1.0 的模块（路由只到 status/graph），新路由要重启 DSH 后才生效——升级插件时 remove 被 staged 到重启，热替换不干净。
- 自动归类还没接入会话流，只提供 API/CLI 供后续调用（P4）。

## [2026-12-05] 0.2.1 — 修复启动失败（files 白名单漏了 lib/）

**事故**：0.2.0 的 `package.json` `files` 只写了 index.js / client.js / cordis.patch.yml / icon.svg，
`lib/` 没被打包。`file:` 安装后安装目录里只有 5 个文件，启动时 `index.js` import `./lib/library-ops.mjs`
直接 `ERR_MODULE_NOT_FOUND`，DSH 判定启动失败并建议停用插件。

**修复**

- `files` 增加 `"lib"`；版本 0.2.0 → 0.2.1。
- 安装后复查：安装目录有 `lib/{cli,graph,library-ops,store}.mjs`；`node --input-type=module -e "import('./index.js')"`
  smoke test 返回 `import-ok memory-in-fish`；`npm test` 18 pass。
- profile `package.json` 改为 `link:E:/projects/ds-portal-memory/plugin`（依赖 + pnpm override + bundles 行），
  这样以后改源码不用重装，重启即生效。
- 安装/移除过程中的 `already-installed`、`remove_bundle` 只 staged 到重启，都记录在案。

**教训**：DSH 插件包如果有子目录代码，`files` 必须显式列出；否则本地 `file:` 安装会静默丢文件，
只在下次启动时才以"启动失败"的形式暴露。
## [2026-12-05] P6.10 — 索引视图重排（0.7.3）

用户：「我发现这个索引截面似乎是乱的。」截图里索引页出现几条无文字的空条，库与库之间互相压着。

**原因**：索引视图用 `display:flex; flex-direction:column; gap:18px` 装库区块，配合 `.mif-olib{overflow:hidden}`——在高度受限的滚动容器里，flex 子项会被压缩，区块被压成一条条细栏、内容被 `overflow:hidden` 裁掉，看起来就是"乱"。

**改法**：索引视图改为普通块级流式布局（`section` 依次排开、`margin-bottom` 分隔），去掉 `overflow:hidden`；行改成三列网格（标题 / 摘要 / 元信息），行间用 1px 内阴影分隔；空库显示「（空库）」一行；分组排序固定为 库首页 → diary → summary → sessions → 其余按字母。
## [2026-12-05] P6.11 — 图谱放大上限提到 14×（0.7.4）

用户：「记忆库就算放大到最大也有点小了，能不能具备更放大的功能。」

- 缩放上下限 0.45–3.2 → **0.2–14**；按钮每格 1.25 → **1.5**；滚轮每格 1.12 → 1.16。
- 双击空白仍是"重新布局"（回到 1:1 适配），点 `−` 或滚轮退到 0.2 就能看全图。
