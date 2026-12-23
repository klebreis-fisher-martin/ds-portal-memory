# RUNBOOK — 起停与排障

> 场景：你（或下一个接手的 AI）需要让这套东西跑起来，或者它坏了要修。
> 端口/路径都写死在这里；改了任何一项，同步改本文件并在 CHANGELOG 记一笔。

## 0. 先看现状（30 秒）

```powershell
# DSH 是否活着、端口是不是 43129
Get-NetTCPConnection -LocalPort 43129 -State Listen | Select-Object OwningProcess

# 桥接插件状态（应返回 ok:true / pet:true / pluginVersion）
Invoke-RestMethod http://127.0.0.1:43129/coopanion/status

# 记忆插件面板接口（P1 之后才有，未实现前会 404）
Invoke-RestMethod http://127.0.0.1:43129/heart_in_fish/libraries
```

## 1. 常用路径

| 东西 | 路径 |
|---|---|
| 工程根 | `E:\projects\ds-portal-memory` |
| 计划书 / 进度 | `docs\PLAN.md` |
| 新记忆库 | `memory\`（`catalog.json` + `libs\`） |
| 旧记忆库（只读） | `%USERPROFILE%\.memory` |
| 旧库快照 | `var\backups\memory-20261205\` |
| 图缓存 | `var\graph\graph.json` |
| 运行日志 | `var\logs\` |
| DSH profile | `%APPDATA%\dsh-desktop\harness\profiles\desktop` |
| DSH 端口配置 | 上面的 `cordis.patch.yml` 里 `- id: webserver` |

## 2. 重扫记忆（P1 之后）

```powershell
cd E:\projects\ds-portal-memory
node plugin\lib\cli.mjs graph --check     # 只统计，不落盘
node plugin\lib\cli.mjs graph --write     # 写 var\graph\graph.json
```
重扫是幂等的，随时可跑，不会碰源文件。

也可以在面板「设置 → 可视化 → 自动刷新图谱（分钟）」里填一个大于 0 的分钟数（1–1440，默认 0 关闭）：
插件会在 DSH 运行期间按间隔自动重建 `var/graph.json`，第一次启用时在下一次检查（≤1 分钟）刷新。
它只重扫现有文件；如果要定时同步外部来源（`.memory`、Cherry 等），仍需额外的导入脚本/计划任务。

## 3. 转译服务（P5/P6 之后）

```powershell
# 起模型服务（后台，占 43130）
Start-Process -FilePath E:\projects\ds-portal-memory\models\llama-server.exe `
  -ArgumentList '-m','E:\projects\ds-portal-memory\models\Qwen3-4B-Instruct-2507-Q4_K_M.gguf','--host','127.0.0.1','--port','43130','-ngl','99','--ctx-size','8192' `
  -WindowStyle Hidden

# 起转译服务（占 43131）
cd E:\projects\ds-portal-memory\runtime
node translate-server.mjs

# 自检
Invoke-RestMethod http://127.0.0.1:43131/health
```

关闭：找进程并 `Stop-Process`，或 `Get-NetTCPConnection -LocalPort 43130,43131` 看 PID。

## 4. 回退

| 层级 | 操作 |
|---|---|
| 只回退插件 | 在 profile `package.json` 的 `dsh.profile.bundles` 里删掉 `dsh-plugin-memory-in-fish` 行，重启 DSH |
| 回退到动手前 | 删 `E:\projects\ds-portal-memory\plugin`、`runtime`，保留 `docs` 和 `memory` |
| 回退一切 | 旧库在 `%USERPROFILE%\.memory` 或 `var\backups\memory-20261205`，与本工程无耦合 |
| 核对旧库未被改 | `Get-FileHash` 对比 `var\backups\memory-20261205-source.sha256` |

## 5. 常见故障

| 症状 | 判断 | 处理 |
|---|---|---|
| DSH GUI 打不开 | 43129 被别的程序占了 | 把 `cordis.patch.yml` 里 `port: 43129` 改成 43140，同步改桌宠 `config.json` 的 `worlds.fatfish.url`；或杀掉占用进程 |
| 桌宠显示未连接 | 桥接插件没挂 | 看 `%APPDATA%\@deepseek-ai\dsh-desktop\logs\coopanion-bridge.jsonl` 有无 `apply-started`；没有则检查 bundles 行与插件版本（应 0.2.28+） |
| 面板空白 | graph.json 缺失 | 按第 2 节重扫 |
| 转译全走 fallback | 43130 没起或模型文件缺 | 看 `var\logs\translate.log`，确认模型路径与显存 |
| pnpm 报 `ERR_PNPM_UNEXPECTED_STORE` | store 版本不一致（v10 vs v11） | 在 profile `.npmrc` 里把 `store-dir` 指到 `...\pnpm\store\v11`，或整目录重装 |

## 6. 日志在哪

- 插件：`var\logs\memory-in-fish.log`（P1 起）
- 转译：`var\logs\translate.log`（P6 起）
- DSH：`%APPDATA%\dsh-desktop\logs\harness.log`
- 桥接：`%APPDATA%\@deepseek-ai\dsh-desktop\logs\coopanion-bridge.jsonl`
