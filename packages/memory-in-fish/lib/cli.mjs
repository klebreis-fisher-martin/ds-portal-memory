// cli.mjs — 只读命令行（create 是唯一会建目录的例外，见 library-ops.mjs）
// 用法：
//   node plugin/lib/cli.mjs libraries
//   node plugin/lib/cli.mjs stats
//   node plugin/lib/cli.mjs graph      --check | --write
//   node plugin/lib/cli.mjs classify   "<文本>" [--json]
//   node plugin/lib/cli.mjs create     <id> [--name 名字] [--aliases a,b] [--desc 说明]
//
// 安全约定（ADR-001）：读写全集中在 library-ops.mjs，便于审计。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadLibrary, toPosix } from './store.mjs';
import { buildGraph } from './graph.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 工程根解析：插件被复制/链接到 profile 的 node_modules 时，`lib/` 已不在工程内，
// 因此不能只靠相对路径。优先级：环境变量 > 相对路径（须含 memory/catalog.json）> 默认工程路径。
const DEFAULT_ROOT = path.join(os.homedir(), 'ds-portal-memory');
function resolveProjectRoot() {
  const envRoot = process.env.HEART_IN_FISH_ROOT;
  if (envRoot) return path.resolve(envRoot);
  // 仓库布局：<root>/packages/memory-in-fish/lib；安装后：<profile>/node_modules/memory-in-fish/lib
  for (const up of [3, 2]) {
    const candidate = path.resolve(__dirname, ...Array(up).fill('..'));
    if (fs.existsSync(path.join(candidate, 'memory', 'catalog.json'))) return candidate;
  }
  return DEFAULT_ROOT;
}

export const PROJECT_ROOT = resolveProjectRoot();
export const MEMORY_ROOT = path.join(PROJECT_ROOT, 'memory');
export const GRAPH_FILE = path.join(PROJECT_ROOT, 'var', 'graph', 'graph.json');
// 旧库（dsh-plugin-memory 的默认位置）：只读扫描；可用环境变量覆盖
const LEGACY_ROOT = process.env.DSH_LEGACY_MEMORY || path.join(os.homedir(), '.memory');

/** 库清单：优先 catalog.json；旧库永远以只读身份追加 */
export function resolveLibraries() {
  const libs = [];
  const catalogPath = path.join(MEMORY_ROOT, 'catalog.json');
  if (fs.existsSync(catalogPath)) {
    try {
      const cat = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      for (const l of cat.libraries || []) {
        if (l.archived) continue;
        libs.push({
          id: l.id,
          name: l.name || l.id,
          description: l.description || '',
          aliases: Array.isArray(l.aliases) ? l.aliases : [],
          retention: l.retention || 'decay',
          color: l.color || '',
          icon: l.icon || '',
          root: path.resolve(MEMORY_ROOT, l.path || path.join('libs', l.id)),
          mode: l.mode || 'editable',
        });
      }
    } catch (err) {
      console.error(`[warn] catalog.json 解析失败，回退到目录扫描：${err.message}`);
    }
  }
  if (!libs.length) {
    const libsDir = path.join(MEMORY_ROOT, 'libs');
    if (fs.existsSync(libsDir)) {
      for (const e of fs.readdirSync(libsDir, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name.startsWith('_')) continue;
        libs.push({ id: e.name, name: e.name, root: path.join(libsDir, e.name), mode: 'editable' });
      }
    }
  }
  if (fs.existsSync(LEGACY_ROOT)) {
    libs.push({
      id: 'legacy',
      name: '旧库 · 只读',
      description: 'dsh-plugin-memory 维护的历史记忆，只读挂载。',
      aliases: ['旧库', '历史记忆'],
      retention: 'decay',
      root: LEGACY_ROOT,
      mode: 'readonly',
    });
  }
  return libs.filter((l) => fs.existsSync(l.root));
}

function loadAll(libs) {
  return libs.map((l) => loadLibrary(l));
}

function printStats(loaded) {
  for (const { lib, pages } of loaded) {
    const byLayer = { L0: 0, L1: 0, L2: 0, L3: 0 };
    for (const rel of pages.keys()) {
      if (['SOUL.md', 'MEMORY.md', 'BOOTSTRAP.md', 'index.md'].includes(rel)) byLayer.L0++;
      else if (rel.startsWith('raw/')) byLayer.L3++;
      else byLayer.L2++;
    }
    const bytes = [...pages.values()].reduce((s, p) => s + p.size, 0);
    console.log(`[${lib.id}] ${lib.name}  mode=${lib.mode}`);
    console.log(`   root: ${lib.root}`);
    console.log(`   pages: ${pages.size}  bytes: ${bytes}  L0=${byLayer.L0} L1=${byLayer.L1} L2=${byLayer.L2} L3=${byLayer.L3}`);
  }
}

function argValue(argv, name) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const libs = resolveLibraries();
  const loaded = loadAll(libs);

  if (cmd === 'libraries') {
    for (const l of libs) {
      const meta = [
        `name=${l.name}`,
        `mode=${l.mode}`,
        `retention=${l.retention || 'decay'}`,
        l.aliases && l.aliases.length ? `aliases=${l.aliases.join('|')}` : '',
      ].filter(Boolean).join('  ');
      console.log(`${l.id}\t${meta}\n\t${l.root}`);
    }
    return;
  }
  if (cmd === 'stats') {
    printStats(loaded);
    return;
  }
  if (cmd === 'graph') {
    const libsById = new Map(loaded.map(({ lib, pages }) => [lib.id, new Set(pages.keys())]));
    const graph = buildGraph(loaded, libsById);
    if (flags.has('--write')) {
      fs.mkdirSync(path.dirname(GRAPH_FILE), { recursive: true });
      fs.writeFileSync(GRAPH_FILE, JSON.stringify(graph, null, 2), 'utf8');
      console.log(`[write] ${toPosix(path.relative(PROJECT_ROOT, GRAPH_FILE))}`);
    }
    console.log(`[graph] libs=${graph.stats.libraries} nodes=${graph.stats.nodes} edges=${graph.stats.edges} cross=${graph.stats.crossEdges} mode=${flags.has('--write') ? 'write' : 'check'}`);
    for (const l of graph.libraries) {
      const kinds = l.edges.reduce((m, e) => ((m[e.kind] = (m[e.kind] || 0) + 1), m), {});
      console.log(`   ${l.id}: nodes=${l.nodes.length} edges=${l.edges.length} cross=${l.crossEdges.length} kinds=${JSON.stringify(kinds)}`);
    }
    return;
  }
  if (cmd === 'classify') {
    const text = argv.slice(1).filter((a) => !a.startsWith('--')).join(' ');
    const { classifyText } = await import('./library-ops.mjs');
    const result = classifyText(text);
    if (flags.has('--json')) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`[classify] ${result.reason}`);
      console.log(`   best: ${result.best ? `${result.best.library} (${result.best.score})` : '—'}  confidence=${result.confidence}`);
      for (const alt of result.alternatives) console.log(`   alt: ${alt.library} (${alt.score})`);
      if (result.suggestNewLibrary) console.log('   → 建议新建库或手动指定');
    }
    return;
  }
  if (cmd === 'create') {
    const id = argv[1];
    const { createLibrary, rebuildGraph } = await import('./library-ops.mjs');
    const created = createLibrary({
      id,
      name: argValue(argv, 'name'),
      description: argValue(argv, 'desc'),
      aliases: (argValue(argv, 'aliases') || '').split(',').filter(Boolean),
      color: argValue(argv, 'color'),
    });
    const stats = rebuildGraph();
    console.log(`[create] ${created.id} → ${created.dir}`);
    console.log(`[graph] libs=${stats.libraries} nodes=${stats.nodes} edges=${stats.edges} cross=${stats.crossEdges}`);
    return;
  }
  console.log('用法: node plugin/lib/cli.mjs <libraries|stats|graph|classify|create> [...]');
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((err) => {
    console.error('[error]', err.message);
    process.exitCode = 1;
  });
}
