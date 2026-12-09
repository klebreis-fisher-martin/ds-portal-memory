/**
 * cortico-world-fish-memory 的 WebUI 面板（无构建依赖的纯 ESM）。
 *
 * 契约（照 cortico-world-fatfish 的 dist/webui.js 反推）：
 *   - 默认导出 { panels: { <panelId>: { mount(ctx) } } }
 *   - ctx: { ui, root, language, interval, invoke }
 *   - ctx.invoke(method, args) → world.webUi().invoke(panelId, method, args)
 *   - ui.sheet({title, desc}) → { el, body }；ui.rowbar()；ui.h(tag)；ui.button(text, {size,variant})
 *
 * 设计：只读总览。不做增删改——写记忆是 DSH 那边的事，这边只负责让她/他一眼看到
 * 「有几个库、各多少页、健康不健康、哪几个库是只读托底」。
 */

const TEXT = {
  zh: {
    title: '鱼的百川记忆',
    desc: 'DSH 与桌宠共用的一份记忆。这里只读：看得到库、页数和体检结果。',
    loading: '读取中…',
    offline: '连不上 DSH 的记忆服务。先确认 DSH 开着、端口 43129 通。',
    refresh: '刷新',
    libs: '记忆库',
    pages: '页',
    total: (pages, libs) => `${pages} 页 · ${libs} 个库`,
    readonly: '只读托底',
    empty: '还没有读到任何库。',
    health: '记忆健康',
    healthOk: '体检通过',
    healthWarn: '有待检查项',
    updated: '更新于',
  },
  en: {
    title: 'Memory in Fish',
    desc: 'One shared memory between DSH and the pet. Read-only here: libraries, page counts, health.',
    loading: 'Loading…',
    offline: 'Cannot reach the DSH memory service. Check DSH is running and port 43129 is open.',
    refresh: 'Refresh',
    libs: 'Libraries',
    pages: 'pages',
    total: (pages, libs) => `${pages} pages · ${libs} libraries`,
    readonly: 'read-only',
    empty: 'No libraries yet.',
    health: 'Health',
    healthOk: 'all checks pass',
    healthWarn: 'needs attention',
    updated: 'updated',
  },
}

function pickUi(ui) {
  // ui 的具体实现由宿主提供，这里全部走兜底，避免宿主换版本时整个面板炸掉
  const doc = (typeof document !== 'undefined' ? document : null)
  const fallbackSheet = () => {
    const wrap = doc.createElement('section')
    wrap.style.cssText = 'margin:14px 0 18px;'
    const head = doc.createElement('div')
    head.style.cssText = 'font-weight:600;font-size:14px;margin-bottom:6px;'
    const body = doc.createElement('div')
    wrap.append(head, body)
    return { el: wrap, body, head }
  }
  const sheet = typeof ui.sheet === 'function' ? ui.sheet.bind(ui) : fallbackSheet
  const rowbar = typeof ui.rowbar === 'function' ? ui.rowbar.bind(ui) : () => doc.createElement('div')
  const h = typeof ui.h === 'function' ? ui.h.bind(ui) : (tag) => doc.createElement(tag)
  const button =
    typeof ui.button === 'function'
      ? ui.button.bind(ui)
      : (text) => {
          const b = doc.createElement('button')
          b.textContent = text
          return b
        }
  return { sheet, rowbar, h, button, doc }
}

const PANEL = {
  async mount(ctx) {
    const { ui, root, language, interval, invoke } = ctx || {}
    const t = TEXT[language === 'en' ? 'en' : 'zh']
    const { sheet, rowbar, h, button, doc } = pickUi(ui || {})

    const card = sheet({ title: t.title, desc: t.desc })
    if (card && card.el && root && root.appendChild) root.appendChild(card.el)
    const body = (card && card.body) || root

    const head = rowbar()
    const summary = h('div')
    summary.style.cssText = 'font-size:12px;opacity:.72;'
    const stamp = h('div')
    stamp.style.cssText = 'font-size:11px;opacity:.55;margin-left:auto;'
    const reload = button(t.refresh, { size: 'sm', variant: 'ghost' })
    head.append(summary, stamp, reload)
    body.append(head)

    const list = h('div')
    list.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:10px;'
    body.append(list)

    const render = (state) => {
      list.textContent = ''
      if (!state || !state.ok) {
        summary.textContent = t.offline
        stamp.textContent = ''
        return
      }
      summary.textContent = t.total(state.totals.pages, state.totals.libraries)
      stamp.textContent = state.fetchedAt ? `${t.updated} ${new Date(state.fetchedAt).toLocaleTimeString()}` : ''
      const libs = Array.isArray(state.libraries) ? state.libraries : []
      if (!libs.length) {
        const empty = h('div')
        empty.style.cssText = 'font-size:12px;opacity:.6;'
        empty.textContent = t.empty
        list.append(empty)
        return
      }
      libs
        .slice()
        .sort((a, b) => b.pages - a.pages)
        .forEach((lib) => {
          const row = h('div')
          row.style.cssText =
            'display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(127,127,127,.07);font-size:13px;'
          const dot = h('span')
          dot.style.cssText = `width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:${lib.color || '#2F6BFF'};`
          const name = h('span')
          name.textContent = lib.name || lib.id
          name.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
          const count = h('span')
          count.textContent = `${lib.pages} ${t.pages}`
          count.style.cssText = 'font-size:11px;opacity:.65;font-variant-numeric:tabular-nums;'
          row.append(dot, name)
          if (lib.frozen) {
            const tag = h('span')
            tag.textContent = t.readonly
            tag.style.cssText = 'font-size:10px;opacity:.6;border:1px solid currentColor;border-radius:6px;padding:0 4px;'
            row.append(tag)
          }
          row.append(count)
          list.append(row)
        })
      if (state.health) {
        const line = h('div')
        const checks = Array.isArray(state.health.checks) ? state.health.checks : []
        const bad = checks.filter((c) => c && c.ok === false)
        line.textContent = `${t.health}：${bad.length ? `${t.healthWarn}（${bad.length}）` : t.healthOk}`
        line.style.cssText = 'font-size:11px;opacity:.6;margin-top:8px;'
        list.append(line)
      }
    }

    const load = async () => {
      try {
        const state = await invoke('state')
        render(state)
      } catch {
        render({ ok: false })
      }
    }

    reload.addEventListener('click', () => {
      summary.textContent = t.loading
      load()
    })
    await load()
    // 10s 轮询，宿主提供 interval 就交给它，否则退回 setInterval
    if (typeof interval === 'function') interval(load, 10000)
    else if (doc && doc.defaultView) doc.defaultView.setInterval(load, 10000)
  },
}

export const FISH_MEMORY_WEBUI = { panels: { overview: PANEL } }
export default FISH_MEMORY_WEBUI
