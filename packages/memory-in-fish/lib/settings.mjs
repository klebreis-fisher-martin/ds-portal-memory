// 鱼的百川记忆 · 面板设置（P4.5）
//
// 一组"看得见、改得动、存得住"的选项：面板改完落 var/settings.json，
// 注入层（context.mjs）每次现读，所以改完下一轮就生效，不需要重启。
//
// 原则：字段白名单 + 类型校验，未知字段一律丢弃；文件坏了回落默认值。

import fs from 'node:fs'
import path from 'node:path'

export const DEFAULT_SETTINGS = {
  // 注入
  enabled: true,
  bootInjection: true,
  retrievalInjection: true,
  maxChars: 1800,
  deferUntilUserSpeaks: true,
  activeSessionOnly: true,
  // 追忆（预留：P4.5 之后接线，先存配置）
  proactiveRecall: false,
  recallMinMinutes: 30,
  recallMaxMinutes: 240,
  recallPerSession: 3,
  // 语气
  toneGuide: true,
  toneIntensity: 'low',
  // 回顾
  weeklyReview: true,
  // 可视化：0 = 关闭；大于 0 时每隔 N 分钟重建一次 graph.json
  autoRefreshMinutes: 0,
}

const BOOL_FIELDS = [
  'enabled',
  'bootInjection',
  'retrievalInjection',
  'deferUntilUserSpeaks',
  'activeSessionOnly',
  'proactiveRecall',
  'toneGuide',
  'weeklyReview',
]

const NUMBER_FIELDS = {
  maxChars: { min: 600, max: 6000 },
  recallMinMinutes: { min: 1, max: 1440 },
  recallMaxMinutes: { min: 2, max: 2880 },
  recallPerSession: { min: 0, max: 20 },
  autoRefreshMinutes: { min: 0, max: 1440 },
}

export function settingsFile(root) {
  return path.join(root, 'var', 'settings.json')
}

export function readSettings(root) {
  try {
    const parsed = JSON.parse(fs.readFileSync(settingsFile(root), 'utf8'))
    return sanitize({ ...DEFAULT_SETTINGS, ...parsed })
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function writeSettings(root, patch) {
  const next = sanitize({ ...readSettings(root), ...(patch ?? {}) })
  const file = settingsFile(root)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  return next
}

/** 只保留白名单字段并做类型/范围收敛 */
export function sanitize(input) {
  const out = { ...DEFAULT_SETTINGS }
  for (const key of BOOL_FIELDS) {
    if (typeof input?.[key] === 'boolean') out[key] = input[key]
  }
  for (const [key, rule] of Object.entries(NUMBER_FIELDS)) {
    const value = Number(input?.[key])
    if (Number.isFinite(value)) {
      out[key] = Math.min(rule.max, Math.max(rule.min, Math.round(value)))
    }
  }
  if (['low', 'medium', 'off'].includes(input?.toneIntensity)) out.toneIntensity = input.toneIntensity
  if (out.recallMaxMinutes < out.recallMinMinutes) out.recallMaxMinutes = out.recallMinMinutes
  return out
}
