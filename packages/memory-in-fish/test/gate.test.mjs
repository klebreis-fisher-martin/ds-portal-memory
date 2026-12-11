// exact 路由的访问校验：宿主 connection 优先，库令牌兜底，失败一律关闭。
//
// 跑法：npm test（根目录的 `node --test packages/memory-in-fish/test/`）。
// 这里用假 ctx 把插件挂起来，直接打每条路由的 handler，不启端口、不碰真库。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const ROOT = mkdtempSync(join(tmpdir(), 'memory-in-fish-gate-'))
mkdirSync(join(ROOT, 'var', 'graph'), { recursive: true })
mkdirSync(join(ROOT, 'memory', 'libs'), { recursive: true })
writeFileSync(
  join(ROOT, 'var', 'graph', 'graph.json'),
  JSON.stringify({
    generatedAt: '2026-12-11T00:00:00.000Z',
    stats: { libraries: 1, nodes: 2, edges: 1, crossEdges: 0 },
    libraries: [],
  }),
)
process.env.HEART_IN_FISH_ROOT = ROOT

const { apply } = await import(new URL('../index.js', import.meta.url).href)

/** 把插件挂到一个假 ctx 上，返回 path → handler。
 * `scopedConnection` 模拟 inject 作用域里能拿到 connection 的宿主。 */
function mount(connection, { scopedConnection } = {}) {
  const routes = new Map()
  apply({
    logger: { warn() {}, info() {} },
    get: (name) => (name === 'connection' ? connection : undefined),
    effect: (fn) => fn(),
    inject: (_names, callback) =>
      callback({
        ...(scopedConnection === undefined
          ? {}
          : { get: (name) => (name === 'connection' ? scopedConnection : undefined) }),
        webServer: {
          register: (definition) => {
            routes.set(definition.path, definition.handler)
            return () => {}
          },
        },
        effect: (fn) => fn(),
      }),
  })
  return routes
}

const fakeReq = (headers = {}) => ({
  method: 'GET',
  url: '/heart_in_fish/api/status',
  headers,
})

async function hit(routes, path, headers) {
  let status = 0
  let body = ''
  const res = {
    writeHead(value) {
      status = value
    },
    end(value) {
      body = String(value)
    },
  }
  await routes.get(path)(fakeReq(headers), res)
  return { status, body }
}

const TOKEN = () => readFileSync(join(ROOT, 'var', 'token.txt'), 'utf8').trim()

test('宿主放行的浏览器请求直接通过', async () => {
  const routes = mount({ requestRejection: () => undefined })
  assert.equal((await hit(routes, '/heart_in_fish/api/status')).status, 200)
})

test('宿主拒绝且没有令牌 → 401', async () => {
  const routes = mount({ requestRejection: () => 401 })
  assert.equal((await hit(routes, '/heart_in_fish/api/status')).status, 401)
})

test('宿主拒绝 + 错令牌 → 401', async () => {
  const routes = mount({ requestRejection: () => 401 })
  assert.equal((await hit(routes, '/heart_in_fish/api/status', { 'x-fish-token': 'nope' })).status, 401)
})

test('宿主拒绝 + 对令牌（桌宠 / 脚本）→ 放行', async () => {
  const routes = mount({ requestRejection: () => 401 })
  assert.equal((await hit(routes, '/heart_in_fish/api/status', { 'x-fish-token': TOKEN() })).status, 200)
})

test('宿主 403（不受信来源）+ 对令牌 → 放行', async () => {
  const routes = mount({ requestRejection: () => 403 })
  assert.equal((await hit(routes, '/heart_in_fish/api/status', { 'x-fish-token': TOKEN() })).status, 200)
})

test('校验器抛错时关闭（403），不把宿主 bug 变成敞开的接口', async () => {
  const routes = mount({
    requestRejection: () => {
      throw new Error('boom')
    },
  })
  assert.equal((await hit(routes, '/heart_in_fish/api/status')).status, 403)
})

test('只有 admit：{peer} 放行、{rejection} 拒绝', async () => {
  const allowed = mount({ admit: () => ({ peer: {} }) })
  assert.equal((await hit(allowed, '/heart_in_fish/api/status')).status, 200)

  const denied = mount({ admit: () => ({ rejection: 401 }) })
  assert.equal((await hit(denied, '/heart_in_fish/api/status')).status, 401)
})

test('宿主没有 connection 服务（老版本）→ 403，但有令牌仍可用', async () => {
  const routes = mount(undefined)
  assert.equal((await hit(routes, '/heart_in_fish/api/status')).status, 403)
  assert.equal((await hit(routes, '/heart_in_fish/api/status', { 'x-fish-token': TOKEN() })).status, 200)
})

test('拒绝响应不泄漏库内容', async () => {
  const routes = mount({ requestRejection: () => 401 })
  const denied = await hit(routes, '/heart_in_fish/api/graph')
  assert.equal(JSON.parse(denied.body).libraries, undefined)
})

test('放行时路由照常返回数据', async () => {
  const routes = mount({ requestRejection: () => undefined })
  const graph = await hit(routes, '/heart_in_fish/api/graph')
  assert.equal(JSON.parse(graph.body).stats.libraries, 1)
})

test('inject 作用域里能拿到 connection 也行', async () => {
  // 宿主把 connection 只暴露在 webServer 的 inject 作用域（dsh-ppt 就是这么取的）。
  const routes = mount(undefined, { scopedConnection: { requestRejection: () => undefined } })
  assert.equal((await hit(routes, '/heart_in_fish/api/status')).status, 200)
})

test('16 条 exact 路由全部挂了闸门', async () => {
  const routes = mount({ requestRejection: () => 401 })
  assert.equal(routes.size, 16)
  for (const [path, handler] of routes) {
    let status = 0
    const res = {
      writeHead(value) {
        status = value
      },
      end() {},
    }
    await handler(fakeReq(), res)
    assert.equal(status, 401, `${path} 没有被拦截`)
  }
})
