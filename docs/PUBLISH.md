# 发布手册：把 heart_in_fish 传上 GitHub 并进 DSH 插件市场

> 写给下一个执行者（人或 AI）。照顺序做即可；每一步都写了「怎么确认成功」，别跳过确认。
> 最后更新：2026-12-23（0.7.11：定时刷新图谱 + 准入接线补全；公开仓 `klebreis-fisher-martin/ds-portal-memory`，本地导出目录 `E:\deepseek\_pub\ds-supermemory`）

## 0. 仓库结构（先认清哪部分是"插件"）

```
heart_in_fish/
├── packages/memory-in-fish/   ← DSH 插件包（package.json 里有 dsh.bundle，才有资格被市场收录）
├── coopanion-world/           ← Coopanion 桌宠的 world 扩展（另一个包，另发版）
├── memory/                    ← 记忆库本体（私有内容，见 §5）
├── docs/                      ← 设计/日志/接口
└── var/                       ← 运行时产物（图缓存、审计日志、令牌）
```

市场 CI 只从 **仓库根** 或 `packages/` `plugins/` `apps/` 子包里找 `dsh.bundle`。
所以插件必须在 `packages/memory-in-fish/`，不能留在根目录旁边随便一个目录名。

## 1. 更新公开仓库

仓库已建好（`https://github.com/klebreis-fisher-martin/ds-portal-memory`），日常发布只改 `main` 后提交推送：

```powershell
cd E:\deepseek\_pub\ds-supermemory
git status
git diff
npm test --prefix packages/memory-in-fish
git add -A
git commit -m "feat: scheduled graph refresh (0.7.11)"
git push origin main
```

确认：`git remote -v` 指向 `klebreis-fisher-martin/ds-portal-memory`；`git ls-remote origin main` 的 HEAD 与本地一致；网页上能看到 `packages/memory-in-fish/package.json`。

> 账号名如果不是 `klebreis-fisher-martin`，全文替换（README、docs/market/*.yml、插件 package.json 的 repository/homepage/author 都要改）。

## 2. 仓库设置（市场 CI 的硬性检查）

1. **About → Topics** 加 `dsh-plugin`（少了它 PR 直接红叉）。
2. About 里填 Description：`Very-long-term memory as layered markdown, shared between DSH and Coopanion.`
3. 仓库至少存在 **1 天** 才能提市场 PR（CI 自动查）。

## 3. 打 Release + 预构建包（推荐，但不是必须）

不发 npm 时，用 Release 附件提供预构建 tarball，市场会展示"下载安装"而不是"从源码构建"：

```powershell
cd E:\deepseek\_pub\ds-supermemory\packages\memory-in-fish
npm pack                       # 产出 memory-in-fish-0.7.11.tgz
# 把 tgz 挪出仓库再上传，别提交进 Git
Move-Item memory-in-fish-0.7.11.tgz E:\deepseek\_pub\release-assets\
```

到 GitHub → Releases → Draft a new release：
- tag: `v0.7.11`，标题 `memory-in-fish 0.7.11`
- 附件上传刚生成的 `.tgz`（**文件名带版本号**，配合钉死 tag 的 URL 不会腐烂）
- 说明写 CHANGELOG 里 0.7.11 那段

条目里的 tarball 字段（可选，加了更稳）：

```
tarball: https://github.com/klebreis-fisher-martin/ds-portal-memory/releases/download/v0.7.11/memory-in-fish-0.7.11.tgz
```

## 4. 提交市场收录（awesome-dsh-plugin）

仓库：<https://github.com/awesome-dsh-plugin/awesome-dsh-plugin>，规则见其 `contributing.md`。

一个 PR 只加一个文件，文件名由 url 的 slug 决定：

```powershell
git clone https://github.com/klebreis-fisher-martin/awesome-dsh-plugin.git
cd awesome-dsh-plugin
Copy-Item E:\deepseek\_pub\ds-supermemory\docs\market\klebreis-fisher-martin__ds-portal-memory--packages-memory-in-fish.yml data\plugins\
git checkout -b add-ds-portal-memory
git add data/plugins/klebreis-fisher-martin__ds-portal-memory--packages-memory-in-fish.yml
git commit -m "Add klebreis-fisher-martin/ds-portal-memory"
git push -u origin add-ds-portal-memory
```

然后开 PR。**不要手改 README**（它们由 `data/plugins/*.yml` 生成）。

提交前自查（对着 contributing.md 逐条看）：
- [ ] `data/plugins/<owner>__<repo>.yml` 文件名与 url 的 slug 完全一致
- [ ] `url` 是 `https://github.com/<owner>/<repo>`，且与真实仓库一致
- [ ] `category` 在允许列表内（本插件用 `memory`）
- [ ] `description.en` 单行、句号结尾、**描述属实**（维护者会对着代码核）
- [ ] `icon` 是 GitHub 托管的位图（本仓库用 `docs/images/icon.png`，已栅格化 256×256）

被打了 `held: author` 就：改完推到同一分支 + 留一条评论说明改了什么，**不要反复推空提交**。

## 5. 要不要把记忆库一起公开？

`memory/` 是你的真实记忆（人名、项目、聊天记录）。默认**不该**进公开仓库。两种做法：

- **A（推荐）**：仓库里只放结构示例 `memory/` 的骨架 + 一两页 demo；真实库留在本机 `E:\projects\ds-portal-memory\memory`。
  插件通过 `dsh` 设置里的"数据根目录"指向任意路径，不依赖仓库位置。
- **B**：仓库私有，`dsh plugin add` 只解析包里被 `files` 列出的文件，记忆库不会被安装。

现在 `memory/` 是**已跟踪**的（历史上就提交了）。要转成 A 方案就先 `git rm -r --cached memory/libs/<私有库>` 再补 `.gitignore`，
但注意这会改变插件的默认根目录假设，改完跑一遍 `npm test`。

## 6. Coopanion 扩展单独发版

`coopanion-world/` 是 `cortico-world-fish-memory`，和 DSH 插件不同生态：

```powershell
cd E:\projects\ds-portal-memory\coopanion-world
npm publish --dry-run      # 确认 files 里带 src/ dist/ README.md
```

发布后更新 Coopanion 里 `data/extensions/package.json` 的依赖版本，再重启 Coopanion。

## 7. 发布后自检

```powershell
curl http://127.0.0.1:43129/heart_in_fish/api/status -H "x-fish-token: <token>"
# 期望：{"ok":true,"plugin":"memory-in-fish","version":"0.7.11",...}
```

- 面板五视图能开、能点、能搜
- 插件详情页的简介是中文而不是乱码
- 桌宠 `portal_recall` 能返回结果，`portal_remember` 能落 `inbox/`
- `npm test` 全绿

## 8. 踩过的坑（别再来一次）

- **package.json 的 description 被双重编码成乱码**：用 PowerShell `Get-Content`/`Set-Content` 改 UTF-8 文件最容易出这事。
  改 manifest 一律用 `edit` 工具或 Node 脚本，改完 `node -e "console.log(require('./package.json').description)"` 验一眼。
- **插件目录必须在 `packages/` 下**：市场 CI 不认根目录旁边任意命名的子目录，`plugin/` 这种单数名字也会被跳过。
- **`dsh.client` 不等于可安装**：必须有 `dsh.bundle.patch` 指向 `cordis.patch.yml`。
- **WordPress 式手改 README**：市场 README 是生成的，手改必冲突。
