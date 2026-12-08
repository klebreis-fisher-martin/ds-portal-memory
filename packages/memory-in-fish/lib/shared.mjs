// 跨端共享记忆：给 Coopanion（桌宠）用的只读检索 + 受控写入。
//
// 设计原则（见 docs/API.md）：
//   1. 只读优先：recall 只读 memory/ 下的 markdown，不写任何东西。
//   2. 写入受控：remember 只落 <lib>/inbox/，不碰已有页面、不改 index.md。
//   3. 一切都可审计：每次外部调用追加一行到 var/api-log.jsonl。

import { readFileSync, existsSync, mkdirSync, writeFileSync, appendFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'

const DAY = () => new Date().toISOString().slice(0, 10).replace(/-/g, '')
const STAMP = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/** 读取或生成跨端访问令牌（var/token.txt，0600 语义由目录权限保证）。 */
export function ensureToken(root) {
  const dir = join(root, 'var')
  const file = join(dir, 'token.txt')
  try {
    const t = readFileSync(file, 'utf8').trim()
    if (t.length >= 16) return t
  } catch {
    /* 没有就新建 */
  }
  mkdirSync(dir, { recursive: true })
  const token = randomBytes(16).toString('hex')
  writeFileSync(file, token + '\n', 'utf8')
  return token
}

function appendLog(root, entry) {
  try {
    mkdirSync(join(root, 'var'), { recursive: true })
    appendFileSync(join(root, 'var', 'api-log.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', 'utf8')
  } catch {
    /* 日志失败不影响主流程 */
  }
}

function readText(root, libRoot, rel) {
  const abs = join(libRoot, rel.endsWith('.md') ? rel : rel + '.md')
  try {
    const st = statSync(abs)
    if (st.size > 256 * 1024) return ''
    return readFileSync(abs, 'utf8')
  } catch {
    return ''
  }
}

/** 关键词打分检索。返回按分数降序的命中页（含可读的正文片段）。 */
export function recall(graph, { q = '', libs = [], limit = 5, withSnippet = true } = {}) {
  const terms = String(q).toLowerCase().split(/\s+/).filter((t) => t.length >= 2)
  if (!terms.length) return []
  const wanted = new Set(libs.length ? libs : graph.libraries.map((l) => l.id))

  const hits = []
  for (const lib of graph.libraries) {
    if (!wanted.has(lib.id)) continue
    for (const node of lib.nodes) {
      if (node.kind !== 'page' || node.id === 'index') continue
      const title = String(node.title || '').toLowerCase()
      const summary = String(node.summary || '').toLowerCase()
      let score = 0
      for (const t of terms) {
        if (title === t) score += 8
        else if (title.includes(t)) score += 5
        if (summary.includes(t)) score += 3
      }
      let snippet = ''
      if (score > 0 || withSnippet) {
        const text = readText(graph.root, lib.root, node.id)
        if (text) {
          const low = text.toLowerCase()
          let bodyHits = 0
          for (const t of terms) if (low.includes(t)) bodyHits += 1
          if (bodyHits) score += Math.min(4, bodyHits)
          if (score > 0) {
            const idx = low.indexOf(terms[0])
            const start = Math.max(0, idx - 60)
            snippet = text.slice(start, start + 220).replace(/\s+/g, ' ').trim()
          }
        }
      }
      if (score > 0) {
        hits.push({
          library: lib.id,
          libraryName: lib.name || lib.id,
          id: node.id,
          title: node.title,
          summary: node.summary || '',
          type: node.type,
          salience: node.salience,
          score,
          snippet,
        })
      }
    }
  }
  hits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  return hits.slice(0, Math.max(1, Math.min(50, limit)))
}

function slugify(title) {
  const base = String(title).trim().slice(0, 60)
  const safe = base.replace(/[\\/:*?"<>|\r\n\t]+/g, '-').replace(/\s+/g, '-').replace(/^-+|-+$/g, '')
  return safe || 'note'
}

/** 受控写入：只写 <lib>/inbox/，返回落盘相对路径。 */
export function rememberEntry(graph, root, { library, title, text, tags = [] } = {}) {
  const lib = graph.libraries.find((l) => l.id === library)
  if (!lib) throw new Error(`未知记忆库：${library}`)
  if (lib.mode === 'readonly' || lib.id === 'legacy') throw new Error(`记忆库只读：${library}`)
  const t = String(title || '').trim()
  if (!t) throw new Error('title 不能为空')
  if (t.length > 120) throw new Error('title 过长（<=120）')
  const body = String(text || '').trim()
  if (!body) throw new Error('text 不能为空')
  if (body.length > 40000) throw new Error('text 过长（<=40000）')

  const dir = join(lib.root, 'inbox')
  mkdirSync(dir, { recursive: true })
  const rel = `inbox/${STAMP()}-${slugify(t)}.md`
  const date = new Date().toISOString().slice(0, 10)
  const summary = body.replace(/\s+/g, ' ').slice(0, 90)
  const fm = [
    '---',
    `title: ${t}`,
    `date: ${date}`,
    'type: note',
    'salience: 2',
    `last_access: ${date}`,
    `tags: [${tags.map((x) => String(x)).join(', ')}]`,
    'sources: [external]',
    `summary: ${summary}`,
    '---',
    '',
    body,
    '',
  ].join('\n')
  writeFileSync(join(lib.root, rel), fm, 'utf8')
  appendLog(root, { kind: 'remember', library, rel, chars: body.length })
  return { library, rel, path: join(lib.root, rel), chars: body.length }
}

export { appendLog, DAY }
