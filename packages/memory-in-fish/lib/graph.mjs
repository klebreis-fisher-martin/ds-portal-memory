// graph.mjs — 把库解析成节点与有向边（只读、幂等）
// why: 图是派生数据，不是事实来源。删掉 graph.json 能 1:1 重建，这是 P1 的验收标准。
//
// 软隔离（ADR-003）：所有库共享一张图。库内的 route/link 边是"强连接"；
// 跨库引用（@lib/path 或 ../lib/path）产生 kind: 'cross' 的边，带 toLibrary 字段。
// 默认注入只看当前库；只有"显式点名"（用户消息命中库的 aliases/triggers）才沿 cross 边走。
import path from 'node:path';
import { toPosix, extractLinks, resolveLink, resolveCrossLink, parseIndexRoutes } from './store.mjs';

const META = new Set(['SOUL.md', 'MEMORY.md', 'BOOTSTRAP.md', 'index.md']);
const RAW_PREFIX = 'raw/';

// 四层不是一个"层级深度"，而是四种读取时机：
//   L0 常驻层 —— 每轮都会进上下文（人格、协议、库路由入口）
//   L1 路由层 —— 目录/索引页，用来定位，不承载内容
//   L2 条目层 —— 一条记忆一页，按需展开
//   L3 原文层 —— 原始素材（对话记录、日记、月志），最后才读，读了就是大量 token
export function layerOf(rel, lib) {
  if (META.has(rel)) return 'L0';
  if (/(^|\/)index\.md$/.test(rel)) return 'L1';
  if (rel.startsWith(RAW_PREFIX)) return 'L3';
  if (lib && lib.id === 'pet' && /^(sessions|diary|log)\//.test(rel)) return 'L3';
  return 'L2';
}

// 权重 = 该记忆"现在有多该被想起来"，0–100。三个因子：
//   salience（人写的热度 1/2/3）→ 基础分 60/40/25
//   last_access / mtime 的新鲜度 → 3 天内 +25、7 天 +20、30 天 +12、90 天 +5
//   retention=keep（日报、日程这类不该遗忘的）→ +5；原文层 −10（量大、只做证据）
export function weightOf({ salience, lastAccess, mtime, retention, layer } = {}) {
  const s = Number(salience) || 2;
  let w = s === 1 ? 60 : s === 2 ? 40 : 25;
  const ts = Date.parse(lastAccess || '') || (mtime ? new Date(mtime).getTime() : 0);
  const days = ts ? (Date.now() - ts) / 86400000 : 999;
  if (days <= 3) w += 25;
  else if (days <= 7) w += 20;
  else if (days <= 30) w += 12;
  else if (days <= 90) w += 5;
  if (retention === 'keep') w += 5;
  if (layer === 'L3') w -= 10;
  return Math.max(0, Math.min(100, Math.round(w)));
}

export function nodeId(rel) {
  return rel.replace(/\.md$/i, '');
}

export function buildLibraryGraph(loaded, libsById) {
  const { lib, pages } = loaded;
  const pageSet = new Set(pages.keys());
  const nodes = [];
  const edges = [];
  const crossEdges = [];
  const seenNode = new Set();
  const seenEdge = new Set();

  const pushEdge = (list, e) => {
    const k = `${e.from}|${e.to}|${e.kind}`;
    if (seenEdge.has(k)) return;
    seenEdge.add(k);
    list.push(e);
  };

  // index 作为路由根：只有真有页面时才补虚拟根，空库保持 0 节点
  // why: 空库在树里应该是"空"，而不是一个孤零零的假节点，否则 P3 建库后看着像有内容。
  if (pages.size > 0 && !pageSet.has('index.md')) {
    nodes.push({ id: 'index', kind: 'virtual', layer: 'L1', title: lib.name, salience: 1 });
    seenNode.add('index');
  }

  for (const [rel, page] of pages) {
    const id = nodeId(rel);
    if (seenNode.has(id)) continue;
    seenNode.add(id);
    const d = page.data || {};
    const layer = layerOf(rel, lib);
    const salience = Number.isFinite(Number(d.salience)) && Number(d.salience) > 0 ? Number(d.salience) : 2;
    const retention = typeof d.retention === 'string' ? d.retention : lib.retention || 'decay';
    const lastAccess = typeof d.last_access === 'string' ? d.last_access : '';
    nodes.push({
      id,
      kind: 'page',
      layer,
      weight: weightOf({ salience, lastAccess, mtime: page.mtime, retention, layer }),
      title: typeof d.title === 'string' && d.title ? d.title : path.posix.basename(rel, '.md'),
      type: typeof d.type === 'string' && d.type ? d.type : 'fact',
      salience,
      summary: typeof d.summary === 'string' ? d.summary : '',
      triggers: Array.isArray(d.triggers) ? d.triggers : [],
      retention,
      library: lib.id,
      lastAccess,
      size: page.size,
      bytes: page.size,
    });
  }

  // index 路由边
  const indexPage = pages.get('index.md');
  if (indexPage) {
    for (const r of parseIndexRoutes(indexPage.body)) {
      const resolved = resolveLink('index.md', r.target, pageSet);
      if (!resolved) continue;
      pushEdge(edges, { from: 'index', to: nodeId(resolved), kind: 'route' });
      const targetNode = nodes.find((n) => n.id === nodeId(resolved));
      if (targetNode && !targetNode.summary && r.summary) targetNode.indexSummary = r.summary;
    }
  }

  // 正文显式链接：先库内，再跨库
  // index.md 也要扫：库内链接已由 route 边覆盖，但 index 里指向别的库的链接是重要的跨库入口
  for (const [rel, page] of pages) {
    for (const target of extractLinks(page.body)) {
      const resolved = resolveLink(rel, target, pageSet);
      if (resolved) {
        if (rel !== 'index.md' && resolved !== rel) {
          pushEdge(edges, { from: nodeId(rel), to: nodeId(resolved), kind: 'link' });
        }
        continue;
      }
      const cross = resolveCrossLink(lib.id, rel, target, libsById);
      if (!cross) continue;
      crossEdges.push({
        from: nodeId(rel),
        fromLibrary: lib.id,
        to: nodeId(cross.rel),
        toLibrary: cross.lib,
        kind: 'cross',
        via: target,
      });
    }
  }

  nodes.sort((a, b) => (a.layer === b.layer ? a.id.localeCompare(b.id) : a.layer.localeCompare(b.layer)));

  // L1 路由摘要：从 index.md 里取库的 description/summary，供注入用
  const indexNode = nodes.find((n) => n.id === 'index');
  const libraryMeta = {
    id: lib.id,
    name: lib.name,
    description: lib.description || '',
    aliases: lib.aliases || [],
    retention: lib.retention || 'decay',
    color: lib.color || '',
    icon: lib.icon || '',
    mode: lib.mode,
    summary: indexNode ? indexNode.summary || '' : '',
  };

  return {
    ...libraryMeta,
    root: lib.root,
    nodes,
    edges,
    crossEdges,
    stats: { nodes: nodes.length, edges: edges.length, cross: crossEdges.length },
  };
}

export function buildGraph(libs, libsById) {
  const out = {
    generatedAt: new Date().toISOString(),
    generator: 'heart_in_fish/p2',
    root: { id: 'memory', name: 'Memory' },
    libraries: libs.map((l) => buildLibraryGraph(l, libsById)),
  };
  out.stats = {
    libraries: out.libraries.length,
    nodes: out.libraries.reduce((s, l) => s + l.nodes.length, 0),
    edges: out.libraries.reduce((s, l) => s + l.edges.length, 0),
    crossEdges: out.libraries.reduce((s, l) => s + l.crossEdges.length, 0),
  };
  return out;
}
