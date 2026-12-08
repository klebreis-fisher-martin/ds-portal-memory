# 交接说明（HANDOFF）

写给下一位接手的人（或 AI）：

## 现在是什么状态

- 阶段 **P0 已完成**，`docs\PLAN.md` 的进度看板里 P0 已勾选。
- 正在做 / 下一步：**P1 只读读取器**（解析旧库 markdown → `var\graph\graph.json`）。
- 旧记忆库 `%USERPROFILE%\.memory` 已有完整快照与哈希清单，**至今未改过一个字节**。

## 三条不能碰的红线

1. 不改 `%USERPROFILE%\.memory`，也不改 `dsh-plugin-memory` 的代码与 schema。
2. 不擅自重启 DSH Desktop / Coopanion；要重启先说明后果。
3. 不把密钥写进任何记忆页或日志。

## 先读哪三个文件

1. `docs\PLAN.md` —— 要做什么、做到哪、验收标准。
2. `docs\ARCHITECTURE.md` —— 系统怎么拼起来的。
3. `docs\RUNBOOK.md` —— 怎么起停、坏了怎么修。

## 几个容易踩的坑

- DSH 的端口被 `cordis.patch.yml` 钉在 43129（原来是随机的）；改端口要同时改桌宠 `E:\deepseek\Coopanion\data\home\companion\config.json` 的 `worlds.fatfish.url`。
- profile 的 pnpm store 是 v11，而桌面内置 pnpm 10 想用 v10，装/卸插件会报 `ERR_PNPM_UNEXPECTED_STORE`。
- `coopanion-connector-dsh` 必须 ≥ 0.2.28，旧版 `apply()` 直接读 `root.webServer` 会被安全模式禁用。
- 记忆库是纯 markdown，最坏情况是“读不出来”，不是“数据没了”；`var\backups\` 里还有一份快照。

## 怎么续上今天的思路

`docs\CHANGELOG.md` 每条都写了“做了什么/为什么/验证证据”，按时间读一遍就知道上下文。PLAN 的看板是唯一进度真相，别另建进度表。
