# 架构（初稿，P1 后补细节）

> 状态：P0 初稿。P1–P4 落地时按实际实现修订，并在 `CHANGELOG.md` 记改动。

## 一句话

DSH 侧一个只读为主的插件，把记忆库解析成“库 → 四层 → 家族树”，通过只读 HTTP 与工具把记忆喂给对话；E 盘一个独立转译服务，把 DSH 的输出改写成桌宠的口吻。

## 组件

```
┌────────────────────────────── DSH Desktop ──────────────────────────────┐
│                                                                         │
│  dsh-plugin-memory-in-fish                                              │
│   ├─ store.js     解析 markdown / frontmatter / 链接 / index / log       │
│   ├─ graph.js     生成 graph.json（节点 + 有向边 + 层号 + salience）     │
│   ├─ routes.js    只读 HTTP：/heart_in_fish/{libraries,graph,context,page}│
│   ├─ inject.js    注入策略（触发点闸门、库隔离）                          │
│   ├─ tools.js     memory_look / memory_trace                             │
│   └─ client/      面板：库卡片 / 家族树 / 分层 / 搜索 / 建库弹窗          │
│                                                                         │
│  dsh-plugin-memory（旧，原样保留，管 .memory，本插件只读它）              │
└─────────────────────────────────────────────────────────────────────────┘
              │ 只读扫描                            ▲ 只读接口
              ▼                                     │
   %USERPROFILE%\.memory                 E:\projects\ds-portal-memory\
   （旧库，只读）                            ├─ memory\       新库 + catalog.json
                                             ├─ var\graph\    graph.json 缓存
                                             └─ var\logs\     运行日志

┌──────────────────────── 独立进程（P5/P6） ───────────────────────────────┐
│  llama-server 127.0.0.1:43130   (Qwen3-4B-Instruct-2507 GGUF Q4_K_M)     │
│        ▲                                                                 │
│  translate-server.mjs 127.0.0.1:43131                                    │
│   ├─ 占位符保护（代码/路径/URL/数字/报错原文）                            │
│   ├─ 受约束改写 + 长度上限 + 超时回退                                     │
│   └─ 三档开关 off / chat-only / always                                    │
└─────────────────────────────────────────────────────────────────────────┘
```

## 数据流

1. **扫描**：P1 的 CLI 扫 `.memory` 与新库，产出 `graph.json`（只读，幂等）。
2. **展示**：面板读 graph.json + 按需读单页，渲染树/分层/搜索。
3. **调用**：用户点“调到对话”，或对话里出现关键词命中触发点 → 插件把对应页摘要注入 systemPrompt（带字符上限）。
4. **转译**（P6）：DSH 产出气泡前，若开关非 off，交给 translate-server 改写，失败回原文。

## 分层

| 层 | 内容 | 何时进上下文 |
|---|---|---|
| L0 全局 | 人格、用户、通用偏好 | 每次会话 |
| L1 库 | 库描述 + 该库路由摘要（≤ N 行） | 选中该库时 |
| L2 条目 | 单页摘要 + 路径 | 命中触发点或用户点选时 |
| L3 原文 | 单页全文 | 显式 `memory_look` 或抽屉打开 |

## 触发点闸门

- 当前库只有一个；跨库检索默认关闭。
- 工作页带 `triggers: [...]`；只有当前消息命中该工作页的 triggers，才注入它的 L2。
- 未成库的通用内容（闲聊）永远只带 L0。
- 目标语义：不工作不谈工作；做游戏 mod 不提别的项目；做单细胞不提游戏。

## 失败与降级

| 故障 | 行为 |
|---|---|
| graph.json 缺失/损坏 | 面板提示“未扫描”，提供按钮重扫；对话不受影响 |
| 单页解析失败 | 该页标记 `parse-error`，其余照常 |
| 43130 未起 | 转译自动跳过，气泡显示原文，日志记 `fallback` |
| 端口被占 | 起服务前探测，占用则换 43131/43132 并写 runtime 状态文件 |

## 安全

- 所有 HTTP 只监听 127.0.0.1。exact 路由比内核 `/api` 前缀长，分发时先于宿主准入检查执行，所以插件自己对每条请求补一次 `connection.requestRejection` / `connection.admit`（与 DSH `/api` 同一道 Host/Origin 栅栏 + 浏览器登录态）；没有会话的本机客户端（桌宠、脚本）用 `X-Fish-Token` 兜底。两者都不满足回 401/403。
- 不记录密钥；日志里路径也做归一化。
- 备份目录 `var\backups\` 每次写入前自动保留上一版。
