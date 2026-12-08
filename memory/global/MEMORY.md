# MEMORY —— 记忆库协议

> 自描述 schema：迁移后读一遍本文件即可学会使用这套记忆。

## 三层

- `global/` —— 元记忆：SOUL（人格）、MEMORY（本文件）、BOOTSTRAP（初始化）、index（总目录）
- `libs/<库>/` —— 分库内容页，按 `projects/ skills/ notes/ ...` 归类
- `raw/` —— 不可变源材料（可选）

## 页面格式

```yaml
---
title: 页面标题
date: 2026-08-18
type: fact | decision | skill | project | concept
salience: 2
tags: []
summary: 一句话摘要（index 行由它派生）
---
```

## 记忆分级（salience）

| 级别 | 含义 | 处理 |
|---|---|---|
| 1 | 热（身份、当前项目、关键偏好） | 常驻 |
| 2 | 温 | 需要时按 index 钻进去 |
| 3 | 冷（长期未访问） | 候选归档 |

## 工作流

- **remember**：读源 → 提取事实 → 新建/更新页 → 补 1–3 条互链 → 更新 `index.md` → 追加 `log.md`
- **recall**：先读 index 定位，再钻页；好答案回写成新页
- **consolidate**：查矛盾、孤儿页、缺互链、该归档的冷页
- **forget**：显式要求立即执行；自动按 salience + last_access 衰减

## 硬约束

1. `raw/` 只读
2. 删除前优先归档
3. 页间用相对链接互引
