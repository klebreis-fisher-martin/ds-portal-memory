# 客户端座位探针（P2 前置）

结论：**DSH 0.2.2-rc.5 允许插件往左侧边栏加一行入口**，不需要改 DSH 本体，兼容性风险主要在客户端模块格式和座位名是否随版本变动。

## 证据

从已安装的 `@linxin666/dsh-client-ui-skill-explorer@0.4.4` 反推（`node_modules/@linxin666/dsh-client-ui-skill-explorer/lib/client.js`）：

```js
ctx.slots.inject("sidebar.panellist", () => ctx.slots.register(
  { name: "sidebar.panellist", id: SKILL_EXPLORER_PANEL_ID, order: PANEL_ORDER, label: () => tt("entry.label") },
  SkillExplorerPanelIcon,
))
ctx.slots.inject("main", () => ctx.slots.register(
  { name: "main", key: SKILL_EXPLORER_PANEL_ID, inject: () => ({ controller, api }) },
  SkillExplorerPanelPage,
))
```

- `sidebar.panellist`：左侧边栏（插件 / 自动化任务 / 团队 那一列）的一行，图标是组件，`label` 是文字。
- `main`：点开后占据主区域的面板页，`key` 与边栏 `id` 对应。
- `inject` 包裹的原因写在源码注释里：座位由 shell 插件声明，未被声明时 `inject` 回调不跑，面板自然消失，而不是让启动失败——这正是我们要的"DSH 升级后最多是没入口，不会崩"。

## 客户端模块格式

纯浏览器模块，不需要构建工具（手写 JS 即可）：

```js
window.__ModuleLoader__.load({
  id: "<包名>",
  factory: (require) => {
    const React = require("react")
    // ... exports.apply / exports.inject
    return module.exports
  },
})
```

`package.json` 里声明：

```json
"dsh": {
  "bundle": { "patch": "./cordis.patch.yml" },
  "client": { "platform": "web", "inject": ["@deepseek-ai/dsh-client-locale", "@deepseek-ai/dsh-client-ui-renderer", "@deepseek-ai/dsh-client-ui-layout"] }
}
```

## 本次实测（memory-in-fish 探针）

- `plugin_manager install_bundle target=file:E:\projects\ds-portal-memory\plugin` → `stage=enable, application=applied`，无需重启。
- 宿主半边立即生效：`GET http://127.0.0.1:43129/heart_in_fish/api/status` → `{"ok":true,"plugin":"memory-in-fish","version":"0.1.0","libraries":6,"nodes":28,"edges":58,"crossEdges":9}`。
- 客户端半边（边栏那一行）需要网页重新加载后才会被模块加载器取到；未验证部分：边栏是否显示、样式是否跟随主题。

## 风险与回退

| 风险 | 表现 | 回退 |
|---|---|---|
| 座位名改版（`sidebar.panellist`/`main` 改名） | 边栏没有"鱼的百川记忆" | 降级到独立本地页 `127.0.0.1:43129/heart_in_fish/` |
| 客户端模块格式改版（`__ModuleLoader__` 变） | 控制台报错、页面白屏 | 同上，先 `disabled: true` 关掉 |
| 主题变量不同 | 颜色不对 | 用 `currentColor` + 中性 rgba，不写死主题色 |

## 兼容性策略

- 只依赖两个座位 + `require("react")`，不用私有 API、不读别人的 DOM。
- 所有注册都在 `inject` 里，失败只是面板消失。
- 面板内容全部来自 `graph.json` 的只读 HTTP 接口，换个前端（独立网页/桌面小窗）成本很低。
