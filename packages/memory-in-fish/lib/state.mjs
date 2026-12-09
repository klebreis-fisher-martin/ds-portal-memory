// 鱼的百川记忆 · 运行态：记忆开/关、当前库。
//
// 只读写 var/state.json 一个小文件；不碰 memory/ 下的页面内容。

import fs from 'node:fs'
import path from 'node:path'

const DEFAULT_STATE = {
  enabled: true,
  activeLibrary: 'work',
  updatedAt: null,
}

export function stateFile(root) {
  return path.join(root, 'var', 'state.json')
}

/**
 * 读运行态。文件不存在/损坏时回落到默认值——运行态永远不该把插件搞崩。
 * @param {string} root
 */
export function readState(root) {
  const file = stateFile(root)
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    return { ...DEFAULT_STATE, ...parsed }
  } catch {
    return { ...DEFAULT_STATE }
  }
}

/**
 * 合并写运行态，返回写入后的完整状态。
 * @param {string} root
 * @param {{enabled?: boolean, activeLibrary?: string}} patch
 */
export function writeState(root, patch) {
  const next = { ...readState(root), ...cleanPatch(patch), updatedAt: new Date().toISOString() }
  const file = stateFile(root)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  return next
}

function cleanPatch(patch) {
  const out = {}
  if (typeof patch?.enabled === 'boolean') out.enabled = patch.enabled
  if (typeof patch?.activeLibrary === 'string' && patch.activeLibrary.trim()) {
    out.activeLibrary = patch.activeLibrary.trim()
  }
  return out
}
