# cortico-world-fish-memory · 鱼的百川记忆（桌宠侧）

给 Coopanion 桌宠（桌宠）用的小世界：她可以通过工具查 DSH 那边的「鱼的百川记忆」记忆库，
记东西也写回同一份库，不再各存一份。

## 它做什么

| 工具 | 作用 | 落到哪 |
|---|---|---|
| `portal_recall` | 按关键词检索旧记忆 | `GET /heart_in_fish/api/recall` |
| `portal_summary` | 读分层摘要（总览 / 某天 / 某月） | `GET /api/page` |
| `portal_sessions` | 翻对话时间线（目录 / 某天原文） | `GET /api/sessions` |
| `portal_remember` | 记一笔到待整理区 | `POST /api/remember`（另需 `X-Fish-Token`） |

她**不直接读写文件**：全部走 DSH 侧 memory-in-fish 插件暴露的本机接口，
所以两边看到的是同一份 markdown（`E:\projects\ds-portal-memory\memory`）。

## 配置

`config.json` 里 `worlds.fish-memory`：

```json
{
  "enabled": true,
  "baseUrl": "http://127.0.0.1:43129/heart_in_fish/api",
  "tokenPath": "E:\\projects\\ds-portal-memory\\var\\token.txt"
}
```

- `baseUrl` 必须指向**当前** DSH 的端口（端口被钉在 43129；如果以后改了，这里跟着改）。
- `tokenPath` 指向 DSH 侧生成的令牌文件；**每个请求都带 `X-Fish-Token`**（读也带），因为桌宠没有 DSH 的浏览器会话，要靠令牌过路由的准入检查。`portal_remember` 另外还会带一次。

## 装法

1. 把整个目录放进 `E:\deepseek\Coopanion\data\extensions\node_modules\cortico-world-fish-memory`。
2. 在 `extensions/package.json` 的 `dependencies` 加一行 `"cortico-world-fish-memory": "link:E:/projects/ds-portal-memory/coopanion-world"`（或直接 `file:`）。
3. 在 `data/home/companion/config.json` 的 `worlds` 里加 `fish-memory` 段（见上）。
4. **完全退出 Coopanion 再启动**——扩展是 ESM 模块，不重启不生效。

## 失败时的行为

任何调用失败都返回一句「连不上 DSH 的记忆服务（原因）」，
不抛异常、不影响她的对话；DSH 那边没开时她就直说没接上，不会编记忆。

## 边界

- 只读为主；唯一的写入口是 inbox（待整理），整理成正式记忆仍由 DSH 侧完成。
- 只连 `127.0.0.1`，不出本机。
