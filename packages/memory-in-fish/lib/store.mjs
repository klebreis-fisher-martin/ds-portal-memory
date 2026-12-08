// store.mjs — 只读读取器
// 设计约束（ADR-001）：本模块**只读**。任何函数都不接受"写入源目录"的路径，
// 也不做 fs.writeFile。写盘只发生在 cli.mjs 里，且只写 var/graph/。
// why: 把"读"与"写"分成两个模块，是为了在 review 时一眼看出哪里会碰源文件。

import fs from 'node:fs';
import path from 'node:path';

export function toPosix(p) {
  return p.split(path.sep).join('/');
}

/** 极简 YAML 解析：只支持 frontmatter 用得到的子集
 *  - key: scalar
 *  - key: [a, b, c]
 *  - key:\n  - a\n  - b
 *  - 引号、注释
 * why: 不引第三方 yaml 依赖，避免插件体积与供应链风险。
 */
export function parseYamlLite(text) {
  const out = {};
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    if (!raw.trim() || raw.trim().startsWith('#')) { i++; continue; }
    const m = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) { i++; continue; }
    const key = m[1];
    let val = m[2].trim();
    if (val === '') {
      // 可能是块数组
      const arr = [];
      let j = i + 1;
      while (j < lines.length) {
        const lm = lines[j].match(/^\s*-\s+(.*)$/);
        if (!lm) break;
        arr.push(unquote(lm[1].trim()));
        j++;
      }
      if (arr.length) { out[key] = arr; i = j; continue; }
      out[key] = '';
      i++;
      continue;
    }
    if (val.startsWith('[') && val.endsWith(']')) {
      const inner = val.slice(1, -1).trim();
      out[key] = inner ? inner.split(',').map((s) => unquote(s.trim())).filter(Boolean) : [];
    } else {
      out[key] = unquote(val);
    }
    i++;
  }
  return out;
}

function unquote(s) {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

export function parseFrontmatter(text) {
  const src = text.replace(/^\uFEFF/, '');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: src };
  return { data: parseYamlLite(m[1]), body: src.slice(m[0].length) };
}

/** 抽取页内链接：markdown 链接 + wiki 链接 */
export function extractLinks(body) {
  const links = [];
  const md = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let m;
  while ((m = md.exec(body))) {
    const target = m[1];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    links.push(target.split('#')[0]);
  }
  const wiki = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
  while ((m = wiki.exec(body))) {
    links.push(m[1].trim());
  }
  return links.filter(Boolean);
}

/** 把链接解析成库内相对路径；解析不了返回 null */
export function resolveLink(fromRel, target, pageSet) {
  const fromDir = path.posix.dirname(fromRel);
  let p = target.startsWith('/') ? target.slice(1) : path.posix.normalize(path.posix.join(fromDir, target));
  p = p.replace(/\\/g, '/');
  const candidates = [p, `${p}.md`, `${p}/index.md`, `${p.replace(/\.md$/, '')}.md`];
  for (const c of candidates) {
    if (pageSet.has(c)) return c;
  }
  return null;
}

/**
 * 跨库链接解析（P2 的"软隔离"基础）
 * 支持两种写法：
 *   - `@learn/index`（推荐，显式点名库）
 *   - `../learn/index.md`（相对路径跳出本库）
 * 返回 { lib, rel } 或 null。
 * why: 库只是分区，不是数据库边界；显式点名就该能跨过去。
 */
export function resolveCrossLink(fromLib, fromRel, target, libsById) {
  if (!libsById) return null;
  const t = target.replace(/\\/g, '/');
  const at = t.match(/^@([A-Za-z0-9_-]+)\/(.+)$/);
  if (at) {
    const [, lib, rest] = at;
    const pages = libsById.get(lib);
    if (!pages) return null;
    const rel = matchRel(rest, pages);
    return rel ? { lib, rel } : null;
  }
  if (!t.startsWith('../')) return null;
  const fromDir = path.posix.dirname(fromRel);
  const norm = path.posix.normalize(path.posix.join(fromDir, t));
  if (!norm.startsWith('../')) return null; // 没跳出本库，说明是普通相对链接
  const rest = norm.replace(/^\.\.\//, '');
  const [lib, ...tail] = rest.split('/');
  if (lib === fromLib) return null;
  const pages = libsById.get(lib);
  if (!pages) return null;
  const rel = matchRel(tail.join('/'), pages);
  return rel ? { lib, rel } : null;
}

function matchRel(p, pageSet) {
  const clean = p.replace(/^\.\//, '');
  const candidates = [clean, `${clean}.md`, `${clean}/index.md`, `${clean.replace(/\.md$/, '')}.md`];
  for (const c of candidates) if (pageSet.has(c)) return c;
  return null;
}

export function listMarkdownFiles(rootDir) {
  const files = [];
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) files.push(abs);
    }
  };
  walk(rootDir);
  return files.sort();
}

/** 解析 index.md 的路由行：`- [Title](path) — summary` */
export function parseIndexRoutes(indexBody) {
  const routes = [];
  const re = /^\s*[-*]\s*\[([^\]]+)\]\(([^)\s]+)\)\s*(?:[—-]\s*)?(.*)$/gm;
  let m;
  while ((m = re.exec(indexBody))) {
    routes.push({ title: m[1].trim(), target: m[2].split('#')[0], summary: m[3].trim() });
  }
  return routes;
}

/**
 * 读一个库（只读）
 * @param {{id:string,name:string,root:string,mode:string}} lib
 */
export function loadLibrary(lib) {
  const pages = new Map();
  const files = listMarkdownFiles(lib.root);
  for (const abs of files) {
    const rel = toPosix(path.relative(lib.root, abs));
    let text = '';
    try {
      text = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    const { data, body } = parseFrontmatter(text);
    const stat = fs.statSync(abs);
    pages.set(rel, { rel, abs, data, body, size: stat.size, mtime: stat.mtime });
  }
  return { lib, pages };
}
