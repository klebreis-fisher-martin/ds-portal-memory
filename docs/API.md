# 跨端记忆接口（Coopanion ↔ DSH）

> 给"桌宠那一侧"看的契约。DSH 侧由 `memory-in-fish` 插件提供，地址跟随 DSH 实际监听端口（当前 `http://127.0.0.1:43129`）。
> 数据本体是 `E:\projects\ds-portal-memory\memory\` 下的 markdown —— 接口只是读写它的一个薄层，双方看到的是**同一份文件**，不存在"两边各存一份"。

## 0. 访问校验与令牌

所有路由（读和写）都先过 DSH 的准入检查，规则与 DSH 自己的 `/api` 相同：

1. `connection.requestRejection(request)` 放行 → 请求继续（浏览器带着 DSH 登录态、Host/Origin 在信任范围内）；
2. 否则看 `x-fish-token`：必须等于 `var/token.txt` 的内容——这条给**没有浏览器会话的本机客户端**（Coopanion 桌宠、脚本）用；
3. 两者都不满足 → `401`（没有登录态）或 `403`（来源不受信 / 插件拿不到准入服务）。

令牌是本插件自己的兜底，和 DSH 的会话互不替代：

```text
E:\projects\ds-portal-memory\var\token.txt     # 插件加载/首次写入时自动生成，32 位十六进制
```

请求头：`x-fish-token: <token>`。它是自定义头，跨站页面要带得先过 preflight，而宿主不答 CORS，所以拿不到令牌的网页进不来。令牌等同本机访问权限，别放进日志或截图。

## 1. 检索（只读）

```http
GET /heart_in_fish/api/recall?q=单细胞%20seurat&lib=work&limit=5
```

| 参数 | 说明 |
|---|---|
| `q` | 关键词，空格分隔；**每个词长度 ≥ 2** 才参与打分，空查询直接返回空数组（不扫全库） |
| `lib` | 逗号分隔的库 id，缺省=所有库 |
| `limit` | 1–50，默认 5 |

返回：

```json
{
  "ok": true,
  "q": "单细胞 seurat",
  "hits": [
    {
      "library": "work",
      "libraryName": "Work",
      "id": "projects/coopanion-dsh-qq",
      "title": "Coopanion ↔ DSH ↔ QQ 接入",
      "summary": "桌宠经插件桥接 DSH；小号经 SnowLuma OneBot 收发。",
      "type": "project",
      "salience": 1,
      "score": 11,
      "snippet": "…命中位置前后约 220 字的片段…"
    }
  ]
}
```

打分：标题完全匹配 +8、包含 +5、摘要包含 +3、正文每命中一个词 +1（最多 +4）。`snippet` 可以直接念给用户听，也可以当上下文喂给桌宠的模型。

## 2. 记一条（受控写入）

```http
POST /heart_in_fish/api/remember
x-fish-token: <token>
content-type: application/json

{"library":"life","title":"今天走了 8000 步","text":"傍晚绕操场走了四圈，风挺大。","tags":["日常"]}
```

> 浏览器（有 DSH 登录态）调这个接口可以不带令牌；脚本/桌宠这类没有会话的客户端必须带，否则被准入检查拦下。

返回：

```json
{ "ok": true, "library": "life", "rel": "inbox/20261205-180530-今天走了-8000-步.md",
  "path": "E:\\projects\\ds-portal-memory\\memory\\libs\\life\\inbox\\…md", "chars": 22 }
```

约束（都是硬校验，失败返回 400）：

- `library` 必须存在且可写；`legacy` 只读，拒绝。
- `title` 1–120 字；`text` 1–40000 字。
- 只写 `<lib>/inbox/`，**不碰已有页面、不改 index.md**。inbox 是候选区，等人工（或自动归类）整理进正式页。
- 每次成功写入追加一行到 `var/api-log.jsonl`（审计用）。

## 3. 健康与元信息（只读）

| 接口 | 用途 |
|---|---|
| `GET /heart_in_fish/api/status` | 版本/库数/页数，用来确认 DSH 侧在线 |
| `GET /heart_in_fish/api/catalog` | 库清单（id、名字、别名、颜色、只读标记） |
| `GET /heart_in_fish/api/page?path=memory/libs/work/index.md` | 读某一页正文 |

## 4. 桌宠侧接入建议

第一版不要动 Coopanion 内核，先做"轮询 + 手动触发"：

1. 桌宠启动时 `GET /api/status`，失败就静默（DSH 没开不应该刷屏报错）。
2. 用户说话后，若主题词命中库别名（可本地用 `/api/catalog` 的 aliases 判断），再 `GET /api/recall`，把 `title + snippet` 塞进桌宠的提示词。
3. 桌宠想记东西时走 `POST /api/remember`，落 inbox；**不要让桌宠直接改正式页**。
4. 所有失败都降级为"这轮不带记忆"，不阻塞对话。

Node 侧最小实现（Coopanion 的扩展里也能直接用）：

```js
const base = 'http://127.0.0.1:43129'
const token = require('node:fs').readFileSync('E:/projects/ds-portal-memory/var/token.txt', 'utf8').trim()

async function recall(q, lib) {
  const u = new URL(base + '/heart_in_fish/api/recall')
  u.searchParams.set('q', q)
  if (lib) u.searchParams.set('lib', lib)
  const r = await fetch(u, { signal: AbortSignal.timeout(1500) })
  if (!r.ok) return []
  return (await r.json()).hits
}

async function remember(library, title, text) {
  const r = await fetch(base + '/heart_in_fish/api/remember', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-fish-token': token },
    body: JSON.stringify({ library, title, text }),
    signal: AbortSignal.timeout(3000),
  })
  return r.json()
}
```

## 6. 桌宠侧接入（cortico-world-fish-memory）

Coopanion 的扩展体系里，这个库是一个 `kind: world` 的包：`E:\projects\ds-portal-memory\coopanion-world`，
安装副本在 `E:\deepseek\Coopanion\data\extensions\node_modules\cortico-world-fish-memory`。

她拿到的四个工具，全部通过 HTTP 打本机接口（**不直接读写文件**，因此与 DSH 共用同一份 markdown）：

| 工具 | 调用的接口 |
|---|---|
| `portal_recall` | `GET /api/recall?q=&lib=&limit=` |
| `portal_summary` | `GET /api/page?path=memory/libs/pet/summary/...` |
| `portal_sessions` | `GET /api/sessions`（目录）/ `?day=`（正文） |
| `portal_remember` | `POST /api/remember`（另需 `X-Fish-Token`，令牌读自 `var/token.txt`） |

- 安装/升级：改完源码后 `node scripts/install-coopanion-world.cjs` 只会写依赖与配置，**文件要手动同步**：
  `Copy-Item -Recurse -Force coopanion-world\* <extensions>\node_modules\cortico-world-fish-memory\`
- 生效条件：**Coopanion 完全退出再启动**（ESM 模块不重启不生效）。
- 失败降级：任何调用失败只返回「连不上 DSH 的记忆服务（原因）」，不抛异常、不影响她说话；她不会因此编造记忆。
- 配置在 `config.json` 的 `worlds.fish-memory`：`baseUrl`（默认 `http://127.0.0.1:43129/heart_in_fish/api`）、`tokenPath`。
- 桌宠对**每个**请求都带 `X-Fish-Token`（读也带）：它没有 DSH 的浏览器会话，靠令牌过准入检查。

## 7. 已知边界

- 端口：DSH 的端口是启动参数 `--port 0` 分配的，已在 profile `cordis.patch.yml` 里钉死为 43129；若哪天被占用，DSH 会退到系统分配的端口，桌宠侧要能读 `/api/status` 重新发现（后续可加 mDNS/文件发现）。
- 鉴权两条腿：DSH 准入检查（Host/Origin 信任 + 浏览器登录态）与 `x-fish-token` 兜底；没有 TLS：仅限本机 loopback，别把 43129 暴露到局域网。
- 跨端写入永远是"附录"：正式记忆的整理权在 DSH 侧的人（你）手里。

## 5. 对话时间线（只读）

```http
GET /heart_in_fish/api/sessions                       # 目录：每天多少条、多少字
GET /heart_in_fish/api/sessions?day=2026-12-05        # 某天的对话正文（markdown）
```

- 数据来自 `scripts/import-sessions.mjs` 对 Coopanion `runs/*` 的镜像，一天一页，见 `docs/SESSIONS.md`。
- 没有索引文件时返回 `{ok:true, available:false, days:0}`，不会 404 打扰调用方。
- 这是"读过去"的入口：整段给模型不划算，建议先 `/api/sessions` 看目录，需要时再按 `day` 取正文。
