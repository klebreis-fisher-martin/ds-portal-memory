// DS-Portal-memory · 鱼的百川记忆 — host half.
//
// 提供：
//   GET  /heart_in_fish/api/status          健康检查
//   GET  /heart_in_fish/api/graph           家族树数据（只读）
//   GET  /heart_in_fish/api/catalog         库清单（含别名/颜色/保留策略）
//   POST /heart_in_fish/api/library         新建记忆库（唯一写目录的接口）
//   POST /heart_in_fish/api/classify        关键词分类试算（不落盘）
//   POST /heart_in_fish/api/graph/rebuild   重建 graph.json
//   GET  /heart_in_fish/api/inbox           今日待归类队列
//   GET  /heart_in_fish/api/state           记忆开/关 + 当前库
//   POST /heart_in_fish/api/state           切换开关 / 切库
//   GET  /heart_in_fish/api/context         按 query 装配上下文（调试用）
//   GET  /heart_in_fish/api/settings        面板设置（注入开关/追忆/语气）
//   POST /heart_in_fish/api/settings        改设置（白名单字段）
//   GET  /heart_in_fish/api/health          记忆健康统计（只读）
//   GET  /heart_in_fish/api/page?path=      读一页正文（给图谱双击/抽屉用）
//   GET  /heart_in_fish/api/recall?q=       跨端检索（Coopanion 桌宠用，只读）
//   POST /heart_in_fish/api/remember        跨端记一条（落 <lib>/inbox/，需 X-Fish-Token）
//
// 另外把「记忆路由」（目录，不是内容）注入 system prompt：order 880，长度有预算。
//
// 明确不做：不写已有页面内容、不碰 %USERPROFILE%\.memory、不注册任何工具。

import { readFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve as resolvePath } from 'node:path'
import { createLibrary, rebuildGraph, classifyText, movePage } from './lib/library-ops.mjs'
import { resolveLibraries } from './lib/cli.mjs'
import { installAutoClassify } from './lib/auto-classify.mjs'
import { buildContext } from './lib/context.mjs'
import { readState, writeState } from './lib/state.mjs'
import { readSettings, writeSettings } from './lib/settings.mjs'
import { recall, rememberEntry, ensureToken, appendLog } from './lib/shared.mjs'

export const name = 'memory-in-fish'

const ROOT = process.env.HEART_IN_FISH_ROOT || 'E:\\projects\\ds-portal-memory'
const GRAPH_FILE = join(ROOT, 'var', 'graph', 'graph.json')

function sendJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

async function readBody(req, limitBytes = 64 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limitBytes) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  return text ? JSON.parse(text) : {}
}

async function readGraph() {
  const raw = await readFile(GRAPH_FILE, 'utf8')
  return JSON.parse(raw)
}

function catalogPayload() {
  return {
    ok: true,
    libraries: resolveLibraries().map((l) => ({
      id: l.id,
      name: l.name,
      description: l.description,
      aliases: l.aliases,
      color: l.color,
      retention: l.retention,
      mode: l.mode,
    })),
  }
}

export function apply(ctx) {
  // 自动归类：只追加，不改写已有页面；失败不打扰会话。
  installAutoClassify(ctx, ROOT, ctx.logger)

  // 记忆路由注入：给「目录」不给「内容」，正文由模型按需 read。
  // 回调抛错会让整个 prompt 构建失败，所以全部吞掉，最差就是不注入。
  try {
    if (ctx.systemPrompt?.context) {
      ctx.effect(
        () =>
          ctx.systemPrompt.context({
            name: 'memory-in-fish-routes',
            order: 880,
            text: () => {
              try {
                return buildContext(ROOT).text
              } catch (error) {
                ctx.logger?.warn?.(`memory-in-fish: 注入失败（已忽略）：${error instanceof Error ? error.message : String(error)}`)
                return ''
              }
            },
          }),
        'memory-in-fish: prompt-routes',
      )
    }
  } catch (error) {
    ctx.logger?.warn?.(`memory-in-fish: 注册注入失败：${error instanceof Error ? error.message : String(error)}`)
  }

  ctx.inject(['webServer'], (webCtx) => {
    const disposers = []

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/status',
        handler: async (_req, res) => {
          try {
            const graph = await readGraph()
            sendJson(res, 200, {
              ok: true,
              plugin: name,
              version: '0.7.3',
              root: ROOT,
              generatedAt: graph.generatedAt,
              libraries: graph.stats?.libraries ?? 0,
              nodes: graph.stats?.nodes ?? 0,
              edges: graph.stats?.edges ?? 0,
              crossEdges: graph.stats?.crossEdges ?? 0,
            })
          } catch (error) {
            sendJson(res, 200, { ok: false, plugin: name, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/graph',
        handler: async (_req, res) => {
          try {
            sendJson(res, 200, await readGraph())
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/catalog',
        handler: async (_req, res) => {
          try {
            sendJson(res, 200, catalogPayload())
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/library',
        handler: async (req, res) => {
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 POST' })
          try {
            const body = await readBody(req)
            const created = createLibrary(body)
            const stats = rebuildGraph()
            sendJson(res, 200, { ok: true, created, stats })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/classify',
        handler: async (req, res) => {
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 POST' })
          try {
            const body = await readBody(req)
            sendJson(res, 200, { ok: true, result: classifyText(body.text ?? '') })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/graph/rebuild',
        handler: async (req, res) => {
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 POST' })
          try {
            sendJson(res, 200, { ok: true, stats: rebuildGraph() })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/move',
        handler: async (req, res) => {
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 POST' })
          try {
            const body = await readBody(req)
            const result = movePage({
              fromLibrary: body.fromLibrary,
              fromId: body.fromId,
              toLibrary: body.toLibrary,
            })
            sendJson(res, 200, { ok: true, ...result })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/inbox',
        handler: async (req, res) => {
          if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: '只接受 GET' })
          try {
            const dir = join(ROOT, 'var', 'inbox')
            const today = new Date()
            const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
            const file = join(dir, `${key}.jsonl`)
            let lines = []
            try {
              const raw = await readFile(file, 'utf8')
              lines = raw.split('\n').filter(Boolean).map((l) => JSON.parse(l))
            } catch {
              lines = []
            }
            sendJson(res, 200, { ok: true, date: key, count: lines.length, items: lines.slice(-100) })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )
    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/state',
        handler: async (req, res) => {
          if (req.method === 'GET') {
            return sendJson(res, 200, { ok: true, state: readState(ROOT) })
          }
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 GET / POST' })
          try {
            const body = await readBody(req)
            const state = writeState(ROOT, body)
            sendJson(res, 200, { ok: true, state })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/context',
        handler: async (req, res) => {
          if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: '只接受 GET' })
          try {
            const url = new URL(req.url ?? '/', 'http://127.0.0.1')
            const query = url.searchParams.get('query') ?? ''
            const library = url.searchParams.get('library') ?? undefined
            const built = buildContext(ROOT, { query, library })
            sendJson(res, 200, {
              ok: true,
              enabled: built.enabled,
              library: built.library,
              cross: built.cross,
              truncated: built.truncated,
              chars: built.text.length,
              text: built.text,
            })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/settings',
        handler: async (req, res) => {
          if (req.method === 'GET') return sendJson(res, 200, { ok: true, settings: readSettings(ROOT) })
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 GET / POST' })
          try {
            const body = await readBody(req)
            sendJson(res, 200, { ok: true, settings: writeSettings(ROOT, body) })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/health',
        handler: async (_req, res) => {
          try {
            const graph = await readGraph()
            const pages = (graph.libraries ?? []).flatMap((lib) => lib.nodes ?? [])
            const freshness = { today: 0, d7: 0, d30: 0, d90: 0, older: 0 }
            const now = Date.now()
            for (const node of pages) {
              const last = node.lastAccess ? new Date(node.lastAccess).getTime() : NaN
              if (Number.isNaN(last)) {
                freshness.older += 1
                continue
              }
              const days = Math.floor((now - last) / 86400000)
              if (days <= 0) freshness.today += 1
              else if (days <= 7) freshness.d7 += 1
              else if (days <= 30) freshness.d30 += 1
              else if (days <= 90) freshness.d90 += 1
              else freshness.older += 1
            }
            const words = pages.reduce((sum, n) => sum + Math.round((n.size || 0) / 3), 0)
            const routes = (graph.libraries ?? []).reduce(
              (sum, lib) => sum + (lib.edges ?? []).filter((e) => e.kind === 'route').length,
              0,
            )
            const libIndex = new Map((graph.libraries ?? []).map((lib) => [lib.id, new Set((lib.nodes ?? []).map((n) => n.id))]))
            let dangling = 0
            let orphans = 0
            let missingFrontmatter = 0
            for (const lib of graph.libraries ?? []) {
              const ids = libIndex.get(lib.id) ?? new Set()
              const incoming = new Set()
              for (const edge of lib.edges ?? []) {
                if (!ids.has(edge.to)) dangling += 1
                incoming.add(edge.to)
              }
              for (const edge of lib.crossEdges ?? []) {
                const target = libIndex.get(edge.toLibrary ?? lib.id)
                if (!target || !target.has(edge.to)) dangling += 1
                incoming.add(edge.to)
              }
              for (const node of lib.nodes ?? []) {
                if (node.id !== 'index' && !incoming.has(node.id)) orphans += 1
                if (!node.title || !node.type || node.salience == null) missingFrontmatter += 1
              }
            }
            sendJson(res, 200, {
              ok: true,
              pages: pages.length,
              routes,
              words,
              freshness,
              checks: [
                { id: 'dangling', label: '链接完整 · 没有指向不存在的页面', ok: dangling === 0 },
                { id: 'orphans', label: '无孤儿页 · 每页都能从库首页到达', ok: orphans === 0 },
                { id: 'frontmatter', label: 'frontmatter 完整 · title/type/salience 齐全', ok: missingFrontmatter === 0 },
                { id: 'stale', label: '访问新鲜度 · 没有超过 90 天未访问的页', ok: freshness.older === 0 },
              ],
              generatedAt: graph.generatedAt,
            })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/page',
        handler: async (req, res) => {
          if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: '只接受 GET' })
          try {
            const url = new URL(req.url ?? '/', 'http://127.0.0.1')
            const rel = String(url.searchParams.get('path') ?? '')
            const memoryRoot = join(ROOT, 'memory')
            const abs = resolvePath(memoryRoot, rel.replace(/^memory[\\/]/, ''))
            if (!abs.startsWith(memoryRoot)) return sendJson(res, 400, { ok: false, error: '路径越界' })
            sendJson(res, 200, { ok: true, path: rel, text: readFileSync(abs, 'utf8') })
          } catch (error) {
            sendJson(res, 404, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/recall',
        handler: async (req, res) => {
          if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: '只接受 GET' })
          try {
            const url = new URL(req.url ?? '/', 'http://127.0.0.1')
            const q = String(url.searchParams.get('q') ?? url.searchParams.get('query') ?? '')
            const libs = String(url.searchParams.get('lib') ?? '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
            const limit = Number(url.searchParams.get('limit') ?? 5)
            const graph = await readGraph()
            const hits = recall(graph, { q, libs, limit })
            appendLog(ROOT, { kind: 'recall', q, libs, hits: hits.length })
            sendJson(res, 200, { ok: true, q, libs, hits })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/remember',
        handler: async (req, res) => {
          if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只接受 POST' })
          try {
            // 跨端写入口要令牌：X-Fish-Token 必须等于 var/token.txt（面板走同源，不用带）
            const token = String(req.headers['x-fish-token'] ?? '')
            if (token !== ensureToken(ROOT)) return sendJson(res, 403, { ok: false, error: '令牌无效' })
            const body = await readBody(req)
            const graph = await readGraph()
            const saved = rememberEntry(graph, ROOT, body)
            sendJson(res, 200, { ok: true, ...saved })
          } catch (error) {
            sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    disposers.push(
      webCtx.webServer.register({
        kind: 'exact',
        path: '/heart_in_fish/api/sessions',
        handler: async (req, res) => {
          if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: '只接受 GET' })
          try {
            const url = new URL(req.url ?? '/', 'http://127.0.0.1')
            const day = String(url.searchParams.get('day') ?? '')
            const indexPath = join(ROOT, 'var', 'session-index.json')
            if (!existsSync(indexPath)) {
              return sendJson(res, 200, { ok: true, available: false, days: 0, events: 0, pages: [] })
            }
            const index = JSON.parse(readFileSync(indexPath, 'utf8'))
            if (!day) {
              return sendJson(res, 200, {
                ok: true,
                available: true,
                generatedAt: index.generatedAt,
                days: index.days,
                events: index.events,
                pages: index.pages ?? [],
              })
            }
            const rel = `memory/libs/pet/sessions/${day}.md`
            const abs = resolvePath(join(ROOT, 'memory'), `libs/pet/sessions/${day}.md`)
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !abs.startsWith(join(ROOT, 'memory'))) {
              return sendJson(res, 400, { ok: false, error: '日期格式不对' })
            }
            if (!existsSync(abs)) return sendJson(res, 404, { ok: false, error: '这天没有对话' })
            appendLog(ROOT, { kind: 'sessions', day })
            sendJson(res, 200, { ok: true, available: true, day, path: rel, text: readFileSync(abs, 'utf8') })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      }),
    )

    webCtx.effect(() => () => {
      for (const dispose of disposers.splice(0)) dispose()
    }, 'memory-in-fish: routes')
  })
}
