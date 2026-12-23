// 定时刷新 graph.json：只重建派生的图缓存，不改 memory/ 下的任何页面。

import { rebuildGraph } from './library-ops.mjs'
import { readSettings } from './settings.mjs'

export const MIN_REFRESH_MINUTES = 1
export const MAX_REFRESH_MINUTES = 1440

/** 0 / 无效值 / 负数 = 关闭；其余收敛到 1–1440 分钟，返回毫秒间隔。 */
export function refreshIntervalMs(settings = {}) {
  const minutes = Number(settings?.autoRefreshMinutes)
  if (!Number.isFinite(minutes) || minutes <= 0) return 0
  return Math.min(MAX_REFRESH_MINUTES, Math.max(MIN_REFRESH_MINUTES, Math.round(minutes))) * 60_000
}

export function shouldRefresh(now, last, settings = {}) {
  const interval = refreshIntervalMs(settings)
  return interval > 0 && (last <= 0 || now - last >= interval)
}

/**
 * 每 60 秒检查一次设置；到点就重建 graph.json。
 * 首次启用时（last=0）在第一次检查时刷新一次，之后按设置的分钟数重复。
 * 只读设置、只写派生图缓存；失败只记 warn，不影响插件其他路由。
 */
export function installAutoRefresh(ctx, root, logger, options = {}) {
  const refresh = options.refresh ?? rebuildGraph
  const read = options.readSettings ?? (() => readSettings(root))
  let last = 0
  const timer = setInterval(() => {
    try {
      const settings = read()
      const now = Date.now()
      if (!shouldRefresh(now, last, settings)) return
      last = now
      refresh()
      logger?.info?.('memory-in-fish: auto-refreshed graph')
    } catch (error) {
      logger?.warn?.(`memory-in-fish: auto-refresh failed: ${error?.message ?? error}`)
    }
  }, 60_000)
  timer.unref?.()
  const stop = () => clearInterval(timer)
  try {
    if (typeof ctx?.effect === 'function') ctx.effect(() => stop, 'memory-in-fish: auto-refresh')
  } catch {
    // effect 不可用就保持常驻，不影响主流程
  }
  return stop
}
