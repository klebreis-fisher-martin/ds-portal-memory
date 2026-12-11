/**
 * cortico-world-fish-memory — 让 Coopanion 桌宠读写 DSH 的「鱼的百川记忆」记忆库。
 *
 * 设计：她**不直接碰文件**，只走 loopback HTTP。
 * DSH 侧的 memory-in-fish 插件把库暴露成 /heart_in_fish/api/*，
 * 所以两边读的是同一份 markdown，不存在"各存一份"。
 *
 * 工具：
 *   portal_recall    检索记忆（标题/摘要/正文打分）
 *   portal_summary   读分层摘要（总览 / 某天 / 某月）
 *   portal_sessions  翻对话时间线（先目录，再某天原文）
 *   portal_remember  记一笔（写进 inbox 等整理，需令牌）
 *
 * 任何失败都返回一句人话，不抛异常——桌宠不该因为记忆服务没开就崩。
 */

import { readFileSync } from 'node:fs'

const DEFAULT_BASE = 'http://127.0.0.1:43129/heart_in_fish/api'
const DEFAULT_TOKEN_PATH = 'E:\\projects\\ds-portal-memory\\var\\token.txt'
const TIMEOUT_MS = 5000
const MAX_CHARS = 4000

function readToken(file) {
  try {
    return readFileSync(file, 'utf8').trim()
  } catch {
    return ''
  }
}

/** 调一次接口；失败抛错，由上层转成人话 */
async function call(base, path, options = {}) {
  const { method = 'GET', body, token } = options
  const headers = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers['x-fish-token'] = token
  const res = await fetch(`${base.replace(/\/$/, '')}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const raw = await res.text()
  let data = null
  try {
    data = raw ? JSON.parse(raw) : null
  } catch {
    data = null
  }
  if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`)
  return data
}

function clip(text, max = MAX_CHARS) {
  const s = String(text ?? '').replace(/\r\n/g, '\n')
  return s.length > max ? `${s.slice(0, max)}\n…（后面还有，太长就不一次给完了）` : s
}

function offline(reason) {
  return `连不上 DSH 的记忆服务（${reason}）。这时候别编记忆内容，直接说"记忆那边没接上"就行。`
}

class FishMemoryWorld {
  constructor(opts = {}) {
    this.opts = opts
    // 框架会校验：实例的 id 必须与 WorldDefinition.id 一致，否则世界判为不可用
    this.id = 'fish-memory'
    this.label = '鱼的百川记忆'
  }

  get base() {
    return (this.opts.cfg && this.opts.cfg.baseUrl) || DEFAULT_BASE
  }

  get tokenPath() {
    return (this.opts.cfg && this.opts.cfg.tokenPath) || DEFAULT_TOKEN_PATH
  }

  /**
   * 调 DSH 侧接口。每条请求都带库令牌：DSH 的 exact 路由会做准入校验，
   * 桌宠没有浏览器会话，只认 x-fish-token——读接口也一样。
   */
  async api(path, options = {}) {
    return call(this.base, path, { ...options, token: options.token ?? readToken(this.tokenPath) })
  }

  // 框架会调 start/stop；这个世界没有常驻连接，留空实现
  async start() {}
  async stop() {}

  /**
   * 环境提示词变量。Coopanion 的装载器会对每个 world 调一次（报错原文
   * 「mod.envPromptVars is not a function」就是因为缺它）；这里只声明、
   * 不给内容——真正的记忆由工具按需取，不往系统提示里常驻塞。
   */
  envPromptVars() {
    return {}
  }

  /**
   * Coopanion 的设置页 / 记忆页。声明一个只读面板：
   * bundle 在 dist/webui.js，mount 之后通过 ctx.invoke('state') 拿数据。
   */
  webUi(language) {
    const zh = language !== 'en'
    const self = this
    return {
      label: zh ? '鱼的百川记忆' : 'DS-Portal-memory',
      lamps: {
        memory: zh ? '记忆库' : 'Library',
        online: zh ? '已连接' : 'connected',
        offline: zh ? '未连接' : 'offline',
      },
      panels: [
        {
          id: 'overview',
          title: zh ? '记忆库一览' : 'Library overview',
          getMethods: ['state'],
        },
      ],
      promptDocs: [],
      invoke: async (panel, method, args) => {
        if (panel !== 'overview' || method !== 'state') throw new Error(`unsupported: ${panel}/${method}`)
        return self.state()
      },
    }
  }

  /** 面板数据：只用 DSH 侧只读接口拼出来，失败时给可读的降级形状 */
  async state() {
    const out = {
      ok: false,
      base: this.base,
      fetchedAt: new Date().toISOString(),
      libraries: [],
      totals: { libraries: 0, pages: 0, edges: 0, cross: 0 },
      health: null,
      error: '',
    }
    try {
      const graph = await this.api('/graph')
      const libs = Array.isArray(graph && graph.libraries) ? graph.libraries : []
      out.libraries = libs.map((lib) => ({
        id: lib.id,
        name: lib.name || lib.id,
        pages: (lib.nodes || []).length,
        color: lib.color || '',
        mode: lib.mode || 'editable',
        frozen: lib.mode === 'readonly' || lib.id === 'legacy',
      }))
      out.totals.libraries = out.libraries.length
      out.totals.pages = out.libraries.reduce((n, l) => n + l.pages, 0)
      out.totals.edges = Array.isArray(graph && graph.edges) ? graph.edges.length : 0
      out.totals.cross = Array.isArray(graph && graph.crossEdges) ? graph.crossEdges.length : 0
      try {
        out.health = await this.api('/health')
      } catch {
        out.health = null
      }
      out.ok = true
    } catch (error) {
      out.error = offline(error.message)
    }
    return out
  }

  tools() {
    const self = this
    return [
      {
        name: 'portal_recall',
        description: [
          '在「鱼的百川记忆」记忆库里检索与当前话题相关的旧记忆（他过去的项目、偏好、决定、你说过的话）。',
          '当他说"你还记得…""之前那个…"、或者你要接上一件很久以前的事时用；不要用它在闲聊里硬找话题。',
          '返回标题 + 摘要 + 文件路径；要细节就用 portal_summary 或让他自己在面板里翻。',
        ].join(''),
        tags: ['memory'],
        parameters: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 120, description: '要查的关键词，尽量具体（项目名、人名、术语）。' },
            library: {
              type: 'string',
              maxLength: 40,
              description: '限定某个库：work / learn / life / game / calendar / pet。不填就查全部。',
            },
            limit: { type: 'integer', minimum: 1, maximum: 10, description: '最多几条，默认 5。' },
          },
          required: ['q'],
        },
        handler: async (args) => {
          const q = String(args.q ?? '').trim()
          if (!q) return '要查什么？给我个关键词。'
          const lib = String(args.library ?? '').trim()
          const limit = Math.min(10, Math.max(1, Number(args.limit) || 5))
          try {
            const data = await self.api(`/recall?q=${encodeURIComponent(q)}${lib ? `&lib=${encodeURIComponent(lib)}` : ''}&limit=${limit}`)
            const hits = (data && data.hits) || []
            if (!hits.length) return `没找到和「${q}」相关的记忆。换个说法，或者用 portal_sessions 翻时间线。`
            const lines = hits.map((h, i) => {
              const where = `[${h.libraryName || h.library}]`
              const summary = h.summary || h.snippet || ''
              return `${i + 1}. ${where} ${h.title}${summary ? ` — ${summary}` : ''}\n   路径 memory/libs/${h.library}/${h.id}.md`
            })
            return `查到 ${hits.length} 条：\n${lines.join('\n')}`
          } catch (error) {
            return offline(error.message)
          }
        },
      },
      {
        name: 'portal_summary',
        description: [
          '读「鱼的百川记忆」的分层摘要：总览 / 某一天的摘要 / 某个月的摘要。',
          '想知道"最近聊过什么""上个月都干了嘛"时用，比读原文省得多。原文用 portal_sessions 取。',
        ].join(''),
        tags: ['memory'],
        parameters: {
          type: 'object',
          properties: {
            scope: {
              type: 'string',
              enum: ['overview', 'day', 'month'],
              description: 'overview=总览；day=某天；month=某月。',
            },
            date: { type: 'string', maxLength: 10, description: 'day 用 YYYY-MM-DD，month 用 YYYY-MM；overview 不用填。' },
          },
          required: ['scope'],
        },
        handler: async (args) => {
          const scope = String(args.scope ?? 'overview')
          let rel = 'memory/libs/pet/summary/overview.md'
          if (scope === 'day') {
            const day = String(args.date ?? '').trim()
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return 'day 要给 YYYY-MM-DD。'
            rel = `memory/libs/pet/summary/day/${day}.md`
          } else if (scope === 'month') {
            const month = String(args.date ?? '').trim()
            if (!/^\d{4}-\d{2}$/.test(month)) return 'month 要给 YYYY-MM。'
            rel = `memory/libs/pet/summary/month/${month}.md`
          }
          try {
            const data = await self.api(`/page?path=${encodeURIComponent(rel)}`)
            return clip((data && data.text) || '（这页是空的）')
          } catch (error) {
            return offline(error.message)
          }
        },
      },
      {
        name: 'portal_sessions',
        description: [
          '翻你和他过去的原话时间线（按天归档）。不填 day 返回有哪些天；填 day 返回那天的原文。',
          '只有摘要不够、需要原话（他当时的语气、具体说法）时才用原文。',
        ].join(''),
        tags: ['memory'],
        parameters: {
          type: 'object',
          properties: {
            day: { type: 'string', maxLength: 10, description: '想看哪天，YYYY-MM-DD。不填就只给目录。' },
          },
        },
        handler: async (args) => {
          const day = String(args.day ?? '').trim()
          try {
            if (!day) {
              const data = await self.api('/sessions')
              if (!data || data.available === false) return '时间线还没建立。'
              const pages = Array.isArray(data.pages) ? data.pages : []
              const recent = pages.slice(-10).map((p) => (typeof p === 'string' ? p : p.day || p.date))
              return `共 ${data.days ?? pages.length} 天、${data.events ?? '?'} 条。最近的：${recent.filter(Boolean).join('、') || '（没有）'}`
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return 'day 要给 YYYY-MM-DD。'
            const data = await self.api(`/sessions?day=${day}`)
            return clip((data && data.text) || '（这天没有对话）')
          } catch (error) {
            return offline(error.message)
          }
        },
      },
      {
        name: 'portal_remember',
        description: [
          '把一件值得记住的事写进「鱼的百川记忆」的待整理区（不会直接改已有记忆页，DSH 那边整理后才算正式记忆）。',
          '适合：他明确说"记住这个"、一件长期有用的事实、一次决定的原因。不适合：闲聊、重复、模板话。',
        ].join(''),
        tags: ['memory'],
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', maxLength: 120, description: '一句话标题。' },
            text: { type: 'string', maxLength: 4000, description: '要记的内容，写清楚事实与来历。' },
            library: { type: 'string', maxLength: 40, description: '放哪个库：work / learn / life / game / calendar / pet，默认 life。' },
          },
          required: ['title', 'text'],
        },
        handler: async (args) => {
          const title = String(args.title ?? '').trim()
          const text = String(args.text ?? '').trim()
          if (!title || !text) return '标题和内容都要有。'
          const token = readToken(self.tokenPath)
          if (!token) return '本机没找到记忆库的令牌（var/token.txt），先让 DSH 那边生成一次。'
          try {
            const data = await self.api('/remember', {
              method: 'POST',
              token,
              body: {
                library: String(args.library ?? 'life').trim() || 'life',
                title,
                text,
                tags: ['coopanion', 'pet-said'],
              },
            })
            const where = (data && data.path) || 'inbox'
            return `记下了，放进待整理区：${where}`
          } catch (error) {
            return offline(error.message)
          }
        },
      },
    ]
  }
}

export const FISH_MEMORY_WORLD = {
  id: 'fish-memory',
  label: '鱼的百川记忆',
  defaults: () => ({
    enabled: true,
    baseUrl: DEFAULT_BASE,
    tokenPath: DEFAULT_TOKEN_PATH,
  }),
  create: (ctx = {}) => new FishMemoryWorld({ cfg: ctx.cfg || {} }),
  describe: {
    tools: [
      { name: 'portal_recall', description: { zh: '检索鱼的百川记忆里的旧记忆。', en: 'Search the DS-Portal-memory library.' } },
      { name: 'portal_summary', description: { zh: '读分层摘要（总览/日/月）。', en: 'Read layered summaries.' } },
      { name: 'portal_sessions', description: { zh: '翻过去的对话时间线。', en: 'Browse past conversation timeline.' } },
      { name: 'portal_remember', description: { zh: '把一件事写进待整理记忆。', en: 'Write a note into the memory inbox.' } },
    ],
    events: [],
  },
}

export default FISH_MEMORY_WORLD
