// Memory in Fish · 自动归类
//
// 用户在对话里说的话，按关键词分类到记忆库：
//   1. 每条用户消息都记一笔到 var/inbox/<日期>.jsonl（原始队列，谁都不覆盖）
//   2. 命中且分数够（>=4）→ 追加到 memory/libs/<库>/inbox.md 的「自动归类（待整理）」区
//   3. 没命中/分数低 → 只进队列，标记 suggestNewLibrary，等人在面板里决定
//
// 设计原则（与 P8 受控写入一致）：
//   - 只追加新文件/新区块，绝不改写已有记忆页正文
//   - 分类失败、写盘失败都吞掉异常，绝不干扰会话主流程

import { appendFileSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { classifyText } from './library-ops.mjs'

const AUTO_SECTION = '## 自动归类（待整理）'
const AUTO_THRESHOLD = 4

function pad(n) {
  return String(n).padStart(2, '0')
}

function stamp(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 从宿主消息对象里取出可读文本；尽量宽松，取不到就返回空串。 */
export function messageText(message) {
  if (!message) return ''
  const content = message.content ?? message.text ?? message.body
  if (typeof content === 'string') return content.trim()
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part.text === 'string') return part.text
        return ''
      })
      .join(' ')
      .trim()
  }
  if (content && typeof content === 'object' && typeof content.text === 'string') return content.text.trim()
  return ''
}

function truncate(text, max = 160) {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max)}…` : clean
}

/** 追加到记忆库的「自动归类」区；文件不存在就新建一个带 frontmatter 的队列页。 */
function appendToLibrary(root, libraryId, line) {
  const dir = join(root, 'memory', 'libs', libraryId)
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'inbox.md')
  if (!existsSync(file)) {
    writeFileSync(
      file,
      [
        '---',
        `title: ${libraryId} · 自动归类待整理`,
        `date: ${dayKey()}`,
        'type: fact',
        'salience: 3',
        `last_access: ${dayKey()}`,
        'tags: [auto-classified, inbox]',
        'sources: []',
        'summary: 自动归类进来的候选条目，等人确认后整理进正式页面。',
        '---',
        '',
        `# ${libraryId} · 自动归类待整理`,
        '',
        '> 由 memory-in-fish 自动追加。确认有价值的条目请手工提炼进本库正文页面，然后从这里删掉。',
        '',
        AUTO_SECTION,
        '',
      ].join('\n'),
      'utf8',
    )
  }
  let body = readFileSync(file, 'utf8')
  if (!body.includes(AUTO_SECTION)) {
    body += `\n${AUTO_SECTION}\n\n`
  }
  writeFileSync(file, `${body.trimEnd()}\n- [${stamp()}] ${line}\n`, 'utf8')
}

/**
 * 处理一条用户消息：记队列 + 命中则追加到库。
 * 返回分类结果，方便单测直接断言。
 */
export function ingestUserText(root, text, options = {}) {
  const raw = String(text ?? '').trim()
  if (raw.length < 4) return { skipped: true, reason: 'too-short' }
  const result = classifyText(raw, options)
  const inboxDir = join(root, 'var', 'inbox')
  mkdirSync(inboxDir, { recursive: true })
  const record = {
    at: new Date().toISOString(),
    text: truncate(raw, 240),
    best: result.best ? { library: result.best.library, score: result.best.score } : null,
    confidence: result.confidence,
    suggestNewLibrary: result.suggestNewLibrary,
    filed: false,
  }
  if (result.best && result.best.score >= (options.threshold ?? AUTO_THRESHOLD)) {
    try {
      appendToLibrary(root, result.best.library, `**${truncate(raw)}** — 命中 ${result.best.library}（score ${result.best.score}）`)
      record.filed = true
    } catch {
      record.filed = false
    }
  }
  appendFileSync(join(inboxDir, `${dayKey()}.jsonl`), `${JSON.stringify(record)}\n`, 'utf8')
  return { skipped: false, result, record }
}

/** 挂到宿主事件上：每条用户消息进一次分类。 */
export function installAutoClassify(ctx, root, logger) {
  if (typeof ctx?.on !== 'function') return () => {}
  const stop = ctx.on('agent/inbox/inserted', ({ message }) => {
    try {
      if (message?.source?.kind !== 'user') return
      const text = messageText(message)
      const outcome = ingestUserText(root, text)
      if (!outcome.skipped && outcome.record?.filed) {
        logger?.info?.(`memory-in-fish: auto-filed to ${outcome.record.best.library}`)
      }
    } catch (error) {
      logger?.warn?.(`memory-in-fish: auto-classify failed: ${error?.message ?? error}`)
    }
  })
  try {
    if (typeof ctx.effect === 'function') ctx.effect(() => stop, 'memory-in-fish: auto-classify')
  } catch {
    // effect 不可用就保持常驻，不影响主流程
  }
  return stop
}
