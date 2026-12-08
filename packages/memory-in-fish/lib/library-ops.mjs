// library-ops.mjs — 受控写操作 + 分类器
//
// 目前只允许三类动作：
//   1. 新建记忆库（目录 + index.md + catalog.json 追加）
//   2. 重建 var/graph/graph.json
//   3. 分类器只读，不写
//
// 安全约定：不触碰 %USERPROFILE%\.memory（旧库只读），不修改已有页面的内容。

import fs from 'node:fs';
import path from 'node:path';
import { PROJECT_ROOT, resolveLibraries } from './cli.mjs';
import { buildGraph } from './graph.mjs';
import { loadLibrary, toPosix } from './store.mjs';

export const MEMORY_ROOT = path.join(PROJECT_ROOT, 'memory');
export const CATALOG_FILE = path.join(MEMORY_ROOT, 'catalog.json');
export const GRAPH_FILE = path.join(PROJECT_ROOT, 'var', 'graph', 'graph.json');

const ID_RE = /^[a-z][a-z0-9_-]{1,24}$/;

function readCatalog() {
  return JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
}

function writeCatalog(catalog) {
  fs.writeFileSync(CATALOG_FILE, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
}

function indexTemplate({ id, name, description, aliases }) {
  const today = new Date().toISOString().slice(0, 10);
  return `---
title: ${name} · 库首页
date: ${today}
type: library
library: ${id}
salience: 1
last_access: ${today}
triggers: [${aliases.map((a) => `"${a}"`).join(', ')}]
retention: decay
summary: ${description || `${name} 分区。`}
---

# ${name}

${description || '（这个库还没写说明）'}

## 收录什么

- （待补：这里放什么样的记忆）

## 不收什么

- （待补：容易混进来、但其实属于别的库的东西）

## 相关库

- （待补：@其他库/index）
`;
}

/** 新建空记忆库。只创建目录、index.md 与 catalog 条目。 */
export function createLibrary(input = {}) {
  const id = String(input.id ?? '').trim().toLowerCase();
  if (!ID_RE.test(id)) {
    throw new Error('库 id 只能用：小写字母开头，字母/数字/下划线/连字符，2–25 个字符');
  }
  const catalog = readCatalog();
  const libraries = Array.isArray(catalog.libraries) ? catalog.libraries : [];
  if (libraries.some((l) => l.id === id)) throw new Error(`库 ${id} 已存在`);

  const dirRel = path.join('libs', id);
  const dir = path.join(MEMORY_ROOT, dirRel);
  if (fs.existsSync(dir)) throw new Error(`目录已存在：${dir}`);

  const name = String(input.name ?? id).trim() || id;
  const description = String(input.description ?? '').trim();
  const aliases = (input.aliases ?? [])
    .map((a) => String(a).trim())
    .filter(Boolean)
    .slice(0, 12);

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.md'), indexTemplate({ id, name, description, aliases }), 'utf8');

  libraries.push({
    id,
    name,
    description,
    path: toPosix(dirRel),
    aliases,
    retention: input.retention === 'keep' ? 'keep' : 'decay',
    color: input.color || '#3FB8A0',
    icon: input.icon || 'fish',
    mode: 'editable',
  });
  catalog.libraries = libraries;
  writeCatalog(catalog);

  return { id, name, dir: toPosix(dir), indexPath: toPosix(path.join(dir, 'index.md')) };
}

/** 重建 graph.json（唯一会写的另一个文件）。 */
export function rebuildGraph() {
  const libs = resolveLibraries();
  const loaded = libs.map((l) => loadLibrary(l));
  const libsById = new Map(loaded.map(({ lib, pages }) => [lib.id, new Set(pages.keys())]));
  const graph = buildGraph(loaded, libsById);
  fs.mkdirSync(path.dirname(GRAPH_FILE), { recursive: true });
  fs.writeFileSync(GRAPH_FILE, JSON.stringify(graph, null, 2), 'utf8');
  return graph.stats;
}

/**
 * 把一页记忆从一个库移动到另一个库（拖拽用）。
 * - 源库可编辑：移动（删源文件 + 从源 index 删行）
 * - 源库是旧库（readonly）：复制一份出来，旧库保持不动
 * 目标库必须是可编辑库；文件名冲突时自动加 -2/-3 后缀。
 */
export function movePage({ fromLibrary, fromId, toLibrary } = {}) {
  const libs = resolveLibraries();
  const src = libs.find((l) => l.id === fromLibrary);
  const dst = libs.find((l) => l.id === toLibrary);
  if (!src) throw new Error(`找不到源库：${fromLibrary}`);
  if (!dst) throw new Error(`找不到目标库：${toLibrary}`);
  if (dst.mode === 'readonly') throw new Error('旧库是只读备份，不能作为转移目标');
  if (src.id === dst.id) throw new Error('源库与目标库相同');

  const rel = String(fromId || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!rel || rel.includes('..')) throw new Error('页面 id 不合法');
  const srcFile = path.join(src.root, `${rel}.md`);
  if (!fs.existsSync(srcFile)) throw new Error(`源页面不存在：${toPosix(srcFile)}`);

  const text = fs.readFileSync(srcFile, 'utf8');
  // 保留库内相对子路径（如 skills/xxx.md），否则页面里的相对链接会集体失效
  const base = path.basename(rel);
  const relDir = path.dirname(rel);
  const dstDir = path.join(MEMORY_ROOT, 'libs', dst.id, relDir === '.' ? '' : relDir);
  fs.mkdirSync(dstDir, { recursive: true });

  let name = base;
  let dstFile = path.join(dstDir, `${name}.md`);
  let n = 2;
  while (fs.existsSync(dstFile)) {
    name = `${base}-${n}`;
    dstFile = path.join(dstDir, `${name}.md`);
    n += 1;
  }

  const patched = setFrontmatterField(text, 'library', dst.id);
  fs.writeFileSync(dstFile, patched, 'utf8');
  const copied = src.mode === 'readonly';
  const indexRel = `${relDir === '.' ? '' : relDir + '/'}${name}.md`;
  if (!copied) {
    fs.unlinkSync(srcFile);
    removeIndexLine(path.join(src.root, 'index.md'), rel);
  }

  const title = readTitle(patched) || name;
  const summary = readSummary(patched);
  appendIndexLine(path.join(MEMORY_ROOT, 'libs', dst.id, 'index.md'), title, indexRel, summary);

  const stats = rebuildGraph();
  return {
    from: toPosix(srcFile),
    to: toPosix(dstFile),
    copied,
    fromLibrary: src.id,
    toLibrary: dst.id,
    stats,
  };
}

function setFrontmatterField(text, key, value) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return `---\n${key}: ${value}\n---\n\n${text}`;
  let head = m[1];
  const line = new RegExp(`^${key}:.*$`, 'm');
  if (line.test(head)) head = head.replace(line, `${key}: ${value}`);
  else head += `\n${key}: ${value}`;
  return text.replace(m[0], `---\n${head}\n---`);
}

function readTitle(text) {
  const m = /^title:\s*(.+)$/m.exec(text);
  return m ? m[1].trim() : '';
}

function readSummary(text) {
  const m = /^summary:\s*(.+)$/m.exec(text);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

function removeIndexLine(indexFile, base) {
  if (!fs.existsSync(indexFile)) return;
  const lines = fs.readFileSync(indexFile, 'utf8').split(/\r?\n/);
  const kept = lines.filter((line) => !(line.includes('](') && line.includes(`${base}.md)`)));
  if (kept.length !== lines.length) fs.writeFileSync(indexFile, kept.join('\n'), 'utf8');
}

function appendIndexLine(indexFile, title, fileName, summary) {
  const line = `- [${title}](${fileName})${summary ? ` — ${summary}` : ''}`;
  if (fs.existsSync(indexFile)) {
    const body = fs.readFileSync(indexFile, 'utf8');
    if (body.includes(`](${fileName})`)) return;
    fs.writeFileSync(indexFile, `${body.replace(/\s*$/, '')}\n${line}\n`, 'utf8');
    return;
  }
  fs.writeFileSync(indexFile, `# ${title}\n\n${line}\n`, 'utf8');
}

/**
 * 关键词分类器 v0：命中的别名越多、越靠前，得分越高。
 * 纯本地确定性，无 LLM 调用，便于测试与解释。
 */
export function classifyText(text, options = {}) {
  const raw = String(text ?? '');
  const lower = raw.toLowerCase();
  const libs = options.libraries ?? resolveLibraries();
  const scored = [];

  for (const lib of libs) {
    if (lib.mode === 'readonly') continue; // 旧库不参与新内容归类
    const aliases = [lib.id, lib.name, ...(lib.aliases ?? [])].filter(Boolean);
    const matches = [];
    let score = 0;
    for (const alias of aliases) {
      const a = String(alias).toLowerCase();
      if (!a) continue;
      const idx = lower.indexOf(a);
      if (idx < 0) continue;
      let weight = 2;
      if (idx === 0) weight += 1; // 开头就点到，权重更高
      score += weight;
      matches.push({ alias, weight });
    }
    if (score > 0) scored.push({ library: lib.id, name: lib.name, score, matches });
  }

  scored.sort((a, b) => b.score - a.score);
  const total = scored.reduce((s, x) => s + x.score, 0);
  const best = scored[0] ?? null;
  const threshold = Number(options.threshold ?? 2);

  return {
    text: raw.slice(0, 200),
    best,
    alternatives: scored.slice(1, 4),
    confidence: best && total ? Number((best.score / total).toFixed(2)) : 0,
    suggestNewLibrary: !best || best.score < threshold,
    reason: !best
      ? '没有命中任何库的别名，建议新建库或手动指定'
      : best.score < threshold
        ? `最高分只有 ${best.score}，低于阈值 ${threshold}，建议确认或新建库`
        : `命中 ${best.library} 的 ${best.matches.map((m) => m.alias).join('、')}`,
  };
}
