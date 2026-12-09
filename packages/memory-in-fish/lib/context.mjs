// 鱼的百川记忆 · 上下文装配（P4 调用层）
//
// 目标：把「记忆目录」而不是「记忆内容」塞进上下文——路由给模型，正文按需 read。
// 规则：
//   1. 全局层（global）永远在：人格、用户、偏好。
//   2. 默认只看当前库；提到别的库的名字/别名才展开那一支（点名即授权）。
//   3. 总长有预算，超了先砍当前库条目、再砍全局，绝不让记忆挤爆上下文。
//
// 全部同步读，且任何异常都降级为「少给一点」，不让会话挂掉。

import fs from 'node:fs'
import path from 'node:path'
import { posix } from 'node:path'
import { parseIndexRoutes } from './store.mjs'
import { resolveLibraries } from './cli.mjs'
import { readState } from './state.mjs'
import { readSettings } from './settings.mjs'

const DEFAULT_MAX_CHARS = 1800
const GLOBAL_LIMIT = 8
const ACTIVE_LIMIT = 14
const CROSS_LIMIT = 10

function baseRel(library) {
  return library === 'global' ? 'global' : `libs/${library}`
}

/**
 * 读某库 index.md 的路由行，并把 target 解析成相对工程根的路径（memory/...）。
 * @returns {{title:string, path:string, summary:string}[]}
 */
export function readLibraryRoutes(root, library) {
  const base = baseRel(library)
  const file = path.join(root, 'memory', ...base.split('/'), 'index.md')
  let body = ''
  try {
    body = fs.readFileSync(file, 'utf8')
  } catch {
    return []
  }
  const out = []
  for (const route of parseIndexRoutes(body)) {
    if (/^(https?:|mailto:)/.test(route.target)) continue
    // index 里既有「本库条目」，也有「相关库」和迁移分区；跨库链接与注释都不该进路由。
    if (route.title.includes('<!--') || route.summary.includes('<!--')) continue
    const rel = posix.normalize(posix.join(base, route.target))
    if (rel.startsWith('..')) continue
    if (!rel.startsWith(`${base}/`)) continue
    out.push({ title: route.title, path: `memory/${rel}`, summary: route.summary.replace(/<!--.*?-->/g, '').trim() })
  }
  return dedupe(out)
}

function dedupe(routes) {
  const seen = new Set()
  const out = []
  for (const route of routes) {
    if (seen.has(route.path)) continue
    seen.add(route.path)
    out.push(route)
  }
  return out
}

function formatRoute(route) {
  const summary = route.summary ? ` — ${route.summary.slice(0, 80)}` : ''
  return `- ${route.title}：\`${route.path}\`${summary}`
}

/**
 * 太泛的别名不单独触发跨库：「今天」「吃」「睡」「mod」这类词在闲聊里到处都是，
 * 一出现就展开对应库，等于把「不工作不谈工作」又破坏掉了。
 */
const WEAK_ALIASES = new Set(['今天', '吃', '睡', 'mod', '日常', '生活'])

/** 这段文本里有没有点名某个库（名字、别名、id） */
export function mentionsLibrary(text, lib) {
  if (!text) return false
  const haystack = String(text)
  if (lib.name && haystack.includes(lib.name)) return true
  if (lib.id && lib.id.length >= 3 && haystack.toLowerCase().includes(lib.id.toLowerCase())) return true
  for (const alias of lib.aliases ?? []) {
    if (!alias || alias.length < 2 || WEAK_ALIASES.has(alias)) continue
    if (haystack.includes(alias)) return true
  }
  return false
}

/**
 * 装配上下文块。
 * @param {string} root 工程根
 * @param {{query?: string, library?: string}} options
 * @returns {{text: string, enabled: boolean, library: string, libraries: string[], cross: string[], truncated: boolean}}
 */
export function buildContext(root, options = {}) {
  const state = readState(root)
  const settings = readSettings(root)
  const libraries = resolveLibraries()
  const requested = options.library || state.activeLibrary
  const active = libraries.find((l) => l.id === requested) ?? libraries.find((l) => l.id === 'work') ?? libraries[0]

  // 开关：settings 是主开关，state.enabled 仅作兼容（任一说关就关）
  const enabled = settings.enabled && state.enabled !== false
  if (!enabled || settings.bootInjection === false) {
    return { text: '', enabled, library: active?.id ?? '', libraries: [], cross: [], truncated: false }
  }
  if (!active) {
    return { text: '', enabled: true, library: '', libraries: [], cross: [], truncated: false }
  }

  const query = String(options.query ?? '')
  const cross =
    settings.retrievalInjection === false
      ? []
      : libraries.filter((l) => l.id !== active.id && mentionsLibrary(query, l))

  const maxChars = Number(settings.maxChars) || DEFAULT_MAX_CHARS
  const budget = { left: maxChars - 260 }
  const sections = []

  const push = (heading, routes, limit) => {
    const picked = []
    for (const route of routes.slice(0, limit)) {
      const line = formatRoute(route)
      if (line.length + 1 > budget.left) break
      budget.left -= line.length + 1
      picked.push(line)
    }
    if (!picked.length) return
    sections.push([heading, ...picked].join('\n'))
  }

  push('### 全局（所有库共享）', readLibraryRoutes(root, 'global'), GLOBAL_LIMIT)
  push(`### 当前库 · ${active.name}（${active.id}）`, readLibraryRoutes(root, active.id), ACTIVE_LIMIT)
  for (const lib of cross) {
    push(`### 点名跨库 · ${lib.name}（${lib.id}）`, readLibraryRoutes(root, lib.id), CROSS_LIMIT)
  }

  // 桌宠库是多层结构：总览 → 月 → 日 → 原文。只给层级入口，不塞内容
  if (active.id === 'pet') {
    const today = new Date().toISOString().slice(0, 10)
    sections.push(
      [
        '### 桌宠记忆分层（pet）',
        '- `memory/libs/pet/summary/overview.md` — 总览：最近七天 + 长期主题（先读这页）',
        `- \`memory/libs/pet/summary/day/${today}.md\` — 今天的时间线摘要`,
        '- `memory/libs/pet/summary/month/<YYYY-MM>.md` — 月摘要；`memory/libs/pet/sessions/<YYYY-MM-DD>.md` — 原文（只有要原话时才读）',
      ].join('\n'),
    )
  }

  const header = [
    '## 记忆路由（memory-in-fish · 鱼的百川记忆）',
    `状态：开启｜当前库：${active.name}（${active.id}）`,
    '这里是**目录不是内容**：要细节就用 read 打开上面的路径；没有点名的库不要展开。',
    `库清单：${libraries.map((l) => `${l.id}=${l.name}`).join('；')}`,
  ].join('\n')

  const text = [header, ...sections].join('\n\n')
  return {
    text,
    enabled: true,
    library: active.id,
    libraries: libraries.map((l) => l.id),
    cross: cross.map((l) => l.id),
    truncated: budget.left <= 0,
  }
}
