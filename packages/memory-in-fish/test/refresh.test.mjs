import test from 'node:test'
import assert from 'node:assert/strict'
import { refreshIntervalMs, shouldRefresh } from '../lib/refresh.mjs'
import { DEFAULT_SETTINGS, sanitize } from '../lib/settings.mjs'

test('autoRefreshMinutes 默认关闭', () => {
  assert.equal(DEFAULT_SETTINGS.autoRefreshMinutes, 0)
  assert.equal(refreshIntervalMs(DEFAULT_SETTINGS), 0)
  assert.equal(shouldRefresh(10_000, 0, DEFAULT_SETTINGS), false)
})

test('autoRefreshMinutes 收敛到 0..1440', () => {
  assert.equal(sanitize({ autoRefreshMinutes: -5 }).autoRefreshMinutes, 0)
  assert.equal(sanitize({ autoRefreshMinutes: 1.4 }).autoRefreshMinutes, 1)
  assert.equal(sanitize({ autoRefreshMinutes: 99999 }).autoRefreshMinutes, 1440)
  assert.equal(sanitize({ autoRefreshMinutes: 'abc' }).autoRefreshMinutes, 0)
})

test('到点才刷新：首次立即、之后按间隔', () => {
  const settings = { autoRefreshMinutes: 30 }
  assert.equal(refreshIntervalMs(settings), 30 * 60_000)
  assert.equal(shouldRefresh(1_000, 0, settings), true)
  assert.equal(shouldRefresh(30 * 60_000 + 999, 1000, settings), false)
  assert.equal(shouldRefresh(30 * 60_000 + 1000, 1000, settings), true)
})
