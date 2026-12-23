# memory-in-fish · 鱼的百川记忆

看得见、调得动、不打架的长期记忆（DSH 插件端）。

把 `heart_in_fish/memory/` 里的 markdown 记忆库解析成「库 → 四层（L0–L3）→ 家族树」，在 DSH 侧栏面板里可视化，
并在对话里按层、按需注入 —— 不调模型、不做 embedding、不产生第二份副本。

- **四层语义**：L0 人格/偏好 → L1 库路由 → L2 条目摘要 → L3 原始正文
- **权重模型**：`salience` + 新鲜度 + `retention` + 层级 → 0–100，分层视图按权重排序
- **五视图**：图谱 / 家族树 / 分层 / 索引 / 设置
- **跨端共享**：Coopanion 桌宠的 `cortico-world-fish-memory` 走同一批 HTTP 接口读写同一批文件
- **只读优先**：浏览不写盘；写入只进 `inbox/` 候选区
- **定时刷新**：设置 `autoRefreshMinutes`（1–1440）后定时重建 `var/graph.json`；默认 0 关闭，只刷新派生图缓存

完整说明、架构图与跨端接入见仓库根目录 [`README.md`](../../README.md)。

## 安装

```bash
dsh plugin --profile desktop add github:klebreis-fisher-martin/ds-portal-memory#path:/packages/memory-in-fish
```

装完完全退出 DSH Desktop 再启动。面板地址前缀 `/heart_in_fish`，跟随 DSH 实际监听端口。

## 许可

MIT
