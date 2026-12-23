// DS-Portal-memory · 鱼的百川记忆 — client half (read-only family tree probe).
//
// 注册两个座位：
//   sidebar.panellist → 左侧边栏的一行入口（“鱼的百川记忆”）
//   main              → 点开后显示的面板页面
//
// 数据来自宿主半边的 /heart_in_fish/api/graph（只读 JSON）。

window.__ModuleLoader__.load({
  id: 'memory-in-fish',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement

    const PANEL_ID = 'memory-in-fish'
    const API_GRAPH = 'heart_in_fish/api/graph'

    // ---------------------------------------------------------------- styles
    const CSS = `
.mif-root { position:relative; display:flex; flex-direction:column; height:100%; min-height:0; color:inherit; font-size:13px; }
.mif-bar { display:flex; align-items:center; gap:8px; padding:10px 14px; border-bottom:1px solid rgba(128,128,128,.18); flex-wrap:wrap; }
.mif-title { font-weight:600; letter-spacing:.5px; margin-right:4px; }
.mif-tab { padding:3px 10px; border-radius:999px; border:1px solid rgba(128,128,128,.22); background:transparent; color:inherit; cursor:pointer; font-size:12px; }
.mif-tab[data-on="1"] { background:rgba(47,107,255,.12); border-color:#2F6BFF; color:#2F6BFF; }
.mif-input { margin-left:auto; min-width:160px; padding:3px 10px; border-radius:8px; border:1px solid rgba(128,128,128,.22); background:transparent; color:inherit; font-size:12px; outline:none; }
.mif-toggle { display:flex; align-items:center; gap:4px; font-size:12px; opacity:.85; cursor:pointer; user-select:none; }
.mif-body { display:flex; flex:1; min-height:0; }
.mif-canvas { flex:1; overflow:auto; padding:14px 18px; }
.mif-side { width:280px; border-left:1px solid rgba(128,128,128,.18); overflow:auto; padding:14px; display:none; }
.mif-side[data-open="1"] { display:block; }
.mif-lib { margin-bottom:14px; border-radius:12px; padding:10px 12px 6px;
  background:linear-gradient(180deg, rgba(128,128,128,.09), rgba(128,128,128,.035));
  border:1px solid rgba(128,128,128,.12); box-shadow:0 8px 22px rgba(0,0,0,.14); }
.mif-libhead { display:flex; align-items:center; gap:8px; cursor:pointer; padding:2px 0 8px;
  border-bottom:1px solid rgba(128,128,128,.12); }
.mif-libhead:hover .mif-libname { color:#2F6BFF; }
.mif-dot { width:10px; height:10px; border-radius:50%; flex:none; box-shadow:0 0 8px currentColor; }
.mif-libname { font-weight:600; letter-spacing:.2px; transition:color .15s; }
.mif-badge { font-size:11px; opacity:.55; margin-left:auto; }
.mif-nodes { margin:6px 0 2px; padding-left:14px; border-left:1px solid rgba(47,107,255,.22); }
.mif-node { display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:8px; align-items:center;
  padding:6px 8px; border-radius:8px; cursor:pointer; position:relative; }
.mif-node::before { content:''; position:absolute; left:-14px; top:50%; width:10px; height:1px; background:rgba(47,107,255,.22); }
.mif-node:hover { background:rgba(47,107,255,.10); }
.mif-node:hover::before { background:rgba(47,107,255,.55); }
.mif-node[data-dim="1"] { opacity:.22; }
.mif-sal { width:7px; height:7px; border-radius:50%; flex:none; opacity:.9; }
.mif-title-t { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-meta { font-size:11px; opacity:.45; flex:none; font-variant-numeric:tabular-nums; }
.mif-empty { opacity:.5; padding:8px 6px; font-size:12px; }
.mif-cross { margin:8px 0 4px 14px; font-size:11px; opacity:.65; }
.mif-layerow { display:flex; align-items:center; gap:10px; padding:12px 6px 8px; margin-top:6px;
  border-bottom:1px solid rgba(128,128,128,.14); }
.mif-layertag { font-weight:600; padding:2px 8px; border-radius:6px; color:#FFFFFF; background:#2F6BFF;
  font-size:11px; letter-spacing:.06em; width:auto; }
.mif-side h4 { margin:0 0 6px; font-size:13px; }
.mif-side .mif-kv { display:flex; gap:8px; margin:3px 0; }
.mif-side .mif-k { opacity:.55; min-width:64px; }
.mif-side .mif-v { word-break:break-all; }
.mif-summary { margin:8px 0; line-height:1.5; opacity:.85; }
.mif-err { color:#FF7A6B; padding:10px 14px; }
.mif-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:12px; }
.mif-outline { padding-bottom:24px; }
.mif-olib { border-radius:12px; border:1px solid rgba(128,128,128,.20); margin:0 0 16px; background:rgba(255,255,255,.35); }
.mif-olihead { display:flex; align-items:center; gap:8px; padding:10px 14px; background:rgba(128,128,128,.06);
  border-radius:12px 12px 0 0; border-bottom:1px solid rgba(128,128,128,.14); }
.mif-olihead b { font-size:13px; }
.mif-olgroup { padding:6px 10px 10px; }
.mif-olgroup + .mif-olgroup { border-top:1px solid rgba(128,128,128,.10); }
.mif-olgtitle { font-size:11px; letter-spacing:.08em; text-transform:uppercase; opacity:.45; padding:8px 6px 4px; }
.mif-ol-empty { padding:14px; font-size:12px; opacity:.45; }
.mif-olrow { display:grid; grid-template-columns:minmax(180px,1.1fr) minmax(0,2fr) auto; gap:14px; align-items:baseline;
  width:100%; text-align:left; border:0; background:transparent; color:inherit; font:inherit;
  padding:7px 8px; border-radius:8px; cursor:pointer; }
.mif-olrow + .mif-olrow { box-shadow:inset 0 1px 0 rgba(128,128,128,.08); }
.mif-olrow:hover { background:rgba(47,107,255,.08); }
.mif-olt { display:flex; align-items:center; gap:7px; font-size:13px; font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-oldot { width:6px; height:6px; border-radius:3px; flex:0 0 auto; opacity:.75; }
.mif-ols { font-size:12px; opacity:.62; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-olm { font-size:11px; opacity:.45; font-family:ui-monospace,Consolas,monospace; white-space:nowrap; }
.mif-chevron { width:14px; font-size:10px; opacity:.5; flex:0 0 auto; }
.mif-olihead[data-drop="1"] { background:rgba(47,107,255,.14); box-shadow:inset 0 0 0 2px rgba(47,107,255,.55); }
.mif-olib[data-open="0"] .mif-olihead { border-bottom:0; border-radius:12px; }
.mif-olibody { padding:2px 0 4px; }
.mif-olrow[draggable="true"], .mif-node[draggable="true"] { cursor:grab; }
.mif-olrow:active, .mif-node:active { cursor:grabbing; }
.mif-olt { font-size:12.5px; flex:0 0 auto; max-width:46%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-ols { font-size:11.5px; opacity:.55; flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-olm { font-size:10.5px; opacity:.4; flex:0 0 auto; font-variant-numeric:tabular-nums; }
.mif-card { position:relative; border-radius:12px; padding:12px 14px 12px 17px; background:rgba(128,128,128,.06); border:1px solid rgba(128,128,128,.12); cursor:pointer; display:flex; flex-direction:column; gap:6px; transition:transform .15s, border-color .15s, box-shadow .15s; }
.mif-card::before { content:''; position:absolute; left:0; top:12px; bottom:12px; width:3px; border-radius:3px; background:var(--mif-card-accent,#2F6BFF); opacity:.85; }
.mif-card:hover { transform:translateY(-2px); border-color:rgba(47,107,255,.45); box-shadow:0 10px 26px rgba(0,0,0,.25); }
.mif-card[data-dim="1"] { opacity:.22; }
.mif-cardhead { display:flex; align-items:center; gap:6px; }
.mif-cardtitle { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mif-cardsum { font-size:12px; opacity:.66; line-height:1.5; max-height:4.5em; overflow:hidden; }
.mif-cardfoot { display:flex; gap:6px; font-size:11px; opacity:.45; margin-top:auto; font-variant-numeric:tabular-nums; }
.mif-dialog { position:absolute; inset:0; background:rgba(0,0,0,.35); display:flex; align-items:center; justify-content:center; z-index:20; }
.mif-dialogbox { width:min(420px,92%); background:var(--dsh-surface, #1a1f24); border:1px solid rgba(128,128,128,.25); border-radius:14px; padding:16px 18px; }
.mif-field { display:flex; flex-direction:column; gap:4px; margin-bottom:10px; font-size:12px; }
.mif-field input { padding:6px 9px; border-radius:8px; border:1px solid rgba(128,128,128,.25); background:transparent; color:inherit; font-size:12px; outline:none; }
.mif-field label { opacity:.7; }
.mif-actions { display:flex; gap:8px; justify-content:flex-end; margin-top:12px; }
.mif-primary { background:#2F6BFF; border-color:#2F6BFF; color:#FFFFFF; font-weight:600; }
.mif-hint { font-size:11px; opacity:.55; margin-top:6px; line-height:1.5; }

/* ---------- HUD / 图谱主题（科幻仪表盘） ---------- */
.mif-hud { --mif-cyan:#2F6BFF; --mif-amber:#FFB454; --mif-rose:#FF6B8A; --mif-grid:rgba(47,107,255,.10); }
.mif-hudstat { display:flex; gap:10px; align-items:center; flex-wrap:wrap; padding:8px 14px;
  font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:11px; letter-spacing:.04em;
  color:inherit; opacity:.68; border-bottom:1px solid rgba(128,128,128,.16); }
.mif-hudstat b { color:inherit; font-weight:600; opacity:1; }
.mif-hudstat .sep { opacity:.3; }
.mif-graphwrap { position:relative; flex:1; min-height:0; overflow:hidden; background:
    radial-gradient(1200px 700px at 50% 45%, rgba(47,107,255,.06), transparent 60%),
    repeating-linear-gradient(0deg, transparent 0 38px, var(--mif-grid) 38px 39px),
    repeating-linear-gradient(90deg, transparent 0 38px, var(--mif-grid) 38px 39px),
    #0B1014; }
.mif-graphwrap::after { content:''; position:absolute; inset:0; pointer-events:none;
  background:repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 1px, transparent 1px 3px); opacity:.5; }
.mif-graphcanvas { position:absolute; inset:0; width:100%; height:100%; cursor:grab; }
.mif-graphcanvas[data-drag="1"] { cursor:grabbing; }
.mif-graph-ctrl { position:absolute; right:12px; top:10px; display:flex; gap:6px; z-index:3; }
.mif-chip { padding:4px 10px; border-radius:6px; font-size:11px; cursor:pointer;
  border:1px solid rgba(47,107,255,.28); color:#8FAEFF; background:rgba(6,17,14,.72);
  font-family:ui-monospace,Consolas,monospace; letter-spacing:.03em; }
.mif-chip[data-on="1"] { background:rgba(47,107,255,.18); border-color:var(--mif-cyan); color:#DCE6FF; }
.mif-chip:hover { border-color:var(--mif-cyan); }
.mif-legend { position:absolute; left:12px; bottom:10px; display:flex; gap:12px; flex-wrap:wrap;
  font-size:11px; color:rgba(214,255,246,.72); z-index:3; font-family:ui-monospace,Consolas,monospace; }
.mif-legend i { width:8px; height:8px; border-radius:50%; display:inline-block; margin-right:5px; }
.mif-graphtip { position:absolute; left:12px; top:10px; z-index:3; max-width:340px;
  padding:8px 10px; border-radius:8px; border:1px solid rgba(47,107,255,.22);
  background:rgba(6,17,14,.82); font-family:ui-monospace,Consolas,monospace; font-size:11px; line-height:1.6; color:#CFF7EC; }
.mif-graphtip b { color:#fff; }

/* ---------- 设置面板 ---------- */
.mif-setwrap { flex:1; overflow:auto; padding:16px 20px 28px; }
.mif-setgroup { border:1px solid rgba(47,107,255,.14); border-radius:12px; margin-bottom:14px; overflow:hidden;
  background:linear-gradient(180deg, rgba(47,107,255,.045), rgba(0,0,0,0)); }
.mif-setgroup > header { padding:8px 14px; font-family:ui-monospace,Consolas,monospace; font-size:11px;
  letter-spacing:.12em; color:rgba(47,107,255,.7); border-bottom:1px solid rgba(47,107,255,.12); text-transform:uppercase; }
.mif-row { display:flex; gap:16px; align-items:flex-start; padding:12px 14px; border-bottom:1px solid rgba(128,128,128,.10); }
.mif-row:last-child { border-bottom:none; }
.mif-rowtext { flex:1; min-width:0; }
.mif-rowtitle { font-size:13px; font-weight:600; margin-bottom:2px; }
.mif-rowdesc { font-size:11.5px; opacity:.62; line-height:1.5; }
.mif-switch { flex:none; width:44px; height:24px; border-radius:999px; border:1px solid rgba(47,107,255,.3);
  background:rgba(0,0,0,.35); position:relative; cursor:pointer; transition:background .15s; }
.mif-switch::after { content:''; position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%;
  background:#8AA0A8; transition:transform .15s, background .15s; }
.mif-switch[data-on="1"] { background:rgba(47,107,255,.35); border-color:var(--mif-cyan); }
.mif-switch[data-on="1"]::after { transform:translateX(20px); background:#E8EEFF; }
.mif-row input[type="number"], .mif-row select { width:96px; padding:5px 8px; border-radius:7px; font-size:12px;
  border:1px solid rgba(47,107,255,.25); background:rgba(0,0,0,.25); color:inherit; outline:none; }
.mif-health { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; padding:14px; }
.mif-metric { border:1px solid rgba(47,107,255,.16); border-radius:10px; padding:10px 12px; background:rgba(6,17,14,.5); }
.mif-metric b { display:block; font-size:20px; font-family:ui-monospace,Consolas,monospace; color:#E8EEFF; }
.mif-metric span { font-size:11px; opacity:.6; }
.mif-check { padding:4px 14px; font-size:12px; display:flex; gap:8px; align-items:center; }
.mif-check i { font-style:normal; color:var(--mif-cyan); }
.mif-pre { white-space:pre-wrap; word-break:break-word; font-family:ui-monospace,Consolas,monospace;
  font-size:11.5px; line-height:1.65; padding:10px 12px; border-radius:8px; background:rgba(0,0,0,.35);
  border:1px solid rgba(47,107,255,.14); max-height:240px; overflow:auto; }

/* ---------- 科幻包装：扫描线 / 四角括号 / 呼吸光 ---------- */
@keyframes mif-scan { 0% { transform:translateY(-120%); } 100% { transform:translateY(120%); } }
@keyframes mif-pulse { 0%,100% { opacity:.35; transform:scale(1); } 50% { opacity:1; transform:scale(1.35); } }
@keyframes mif-drift { 0% { background-position:0 0, 0 0, 0 0; } 100% { background-position:0 152px, 152px 0, 0 0; } }
@keyframes mif-sweep { 0% { opacity:.12; } 50% { opacity:.3; } 100% { opacity:.12; } }

.mif-root { position:relative; }
.mif-root::before, .mif-root::after { content:''; position:absolute; width:14px; height:14px; pointer-events:none; z-index:6;
  border-color:rgba(47,107,255,.55); opacity:.75; }
.mif-root::before { left:6px; top:6px; border-left:2px solid; border-top:2px solid; }
.mif-root::after { right:6px; bottom:6px; border-right:2px solid; border-bottom:2px solid; }

/* 静态网格：不漂移（动态漂移在低帧率下会像抽搐） */
.mif-graphwrap::before { content:''; position:absolute; inset:0; pointer-events:none; z-index:2;
  background:linear-gradient(180deg, rgba(47,107,255,.08), transparent 20%, transparent 80%, rgba(47,107,255,.05));
  box-shadow:inset 0 0 90px rgba(0,0,0,.85), inset 0 0 26px rgba(47,107,255,.08); }
/* 扫描线：慢、淡，只作气氛，不抢注意力 */
.mif-graphwrap > .mif-scanline { position:absolute; left:0; right:0; height:34%; z-index:2; pointer-events:none; opacity:.5;
  background:linear-gradient(180deg, transparent, rgba(47,107,255,.04) 45%, rgba(47,107,255,.09) 50%, rgba(47,107,255,.03) 55%, transparent);
  animation:mif-scan 26s linear infinite; }

.mif-hudstat b { text-shadow:0 0 10px rgba(47,107,255,.55); }
.mif-hudstat .live { display:inline-flex; align-items:center; gap:6px; }
.mif-hudstat .live i { width:6px; height:6px; border-radius:50%; background:#2F6BFF; box-shadow:0 0 8px #2F6BFF;
  animation:mif-pulse 2.2s ease-in-out infinite; }

.mif-graphtip { backdrop-filter:blur(6px); box-shadow:0 6px 26px rgba(0,0,0,.55); }
.mif-chip { transition:box-shadow .18s, transform .18s; }
.mif-chip:hover { box-shadow:0 0 14px rgba(47,107,255,.35); }
.mif-legend { text-shadow:0 0 8px rgba(0,0,0,.9); }
.mif-legend i { box-shadow:0 0 8px currentColor; }

/* ---- 简洁图谱（SVG）：系统级留白、低对比、无霓虹 ---- */
.mif-simplegraph { position:relative; flex:1; min-height:0; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:14px 18px 6px; overflow:hidden; }
.mif-svg { width:100%; flex:1; min-height:0; }
.mif-svg text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; fill:currentColor; }
.mif-svg-libname { font-size:11.5px; font-weight:600; opacity:.85; }
.mif-svg-count { font-size:10px; opacity:.38; }
.mif-svg-edge { stroke:currentColor; stroke-width:1; opacity:.14; }
.mif-svg-cross { stroke:currentColor; stroke-width:1; opacity:.09; stroke-dasharray:3 4; fill:none; }
.mif-svg-node { cursor:pointer; }
.mif-svg-node[data-dim="1"] { opacity:.22; }
.mif-svg-label { font-size:11px; opacity:.92; }
.mif-svg-hub { pointer-events:none; }
.mif-svg-node[data-readonly="1"] circle { opacity:.55; }
.mif-kegg .mif-empty { position:absolute; left:0; right:0; bottom:42%; text-align:center; font-size:12px; opacity:.45; }

/* 通路图（KEGG 式） */
.mif-kegg { position:relative; flex:1; min-height:0; display:flex; flex-direction:column; align-items:stretch; padding:12px 16px 6px; overflow:hidden; }
.mif-keggsvg { width:100%; flex:1; min-height:0; cursor:grab; }
.mif-keggsvg:active { cursor:grabbing; }
.mif-zoombar { position:absolute; right:26px; top:20px; display:flex; flex-direction:column; gap:4px; z-index:2; }
.mif-zoombar button { width:28px; height:26px; border-radius:6px; border:1px solid rgba(128,128,128,.32);
  background:color-mix(in srgb, currentColor 5%, transparent); color:inherit; font-size:12px; cursor:pointer; line-height:1; }
.mif-zoombar button:hover { background:color-mix(in srgb, currentColor 11%, transparent); }
.mif-ksecbox { fill:color-mix(in srgb, var(--kcolor) 4%, transparent); stroke:color-mix(in srgb, var(--kcolor) 26%, transparent); stroke-width:1; }
.mif-ksecbox[style*="--kreadonly:1"] { fill:transparent; stroke-dasharray:5 4; }
.mif-ksectitle { font-size:12px; font-weight:600; fill:currentColor; opacity:.9; }
.mif-ksecmeta { font-size:10.5px; fill:currentColor; opacity:.42; }
.mif-kedge { fill:none; stroke:currentColor; stroke-width:1; opacity:.2; pointer-events:none; }
.mif-kedge[data-active="1"] { opacity:.6; }
.mif-kedge[data-dim="1"] { opacity:.05; }
.mif-arrowhead { fill:currentColor; opacity:.45; }
.mif-kcross { fill:none; stroke:#8A8F98; stroke-width:1; stroke-dasharray:3 4; opacity:.3; pointer-events:none; }
.mif-kcross[data-dim="1"] { opacity:.05; }
.mif-kcross[data-active="1"] { opacity:.65; stroke:#2F6BFF; }
.mif-kbox { fill:var(--kfill); stroke:color-mix(in srgb, var(--kcolor) 55%, transparent); stroke-width:1; }
.mif-knode { cursor:pointer; }
.mif-knode[data-dim="1"] { opacity:.25; }
.mif-knode[data-readonly="1"] { opacity:.6; }
.mif-ktext { font-size:10.5px; fill:currentColor; opacity:.92; font-family:inherit; }
.mif-libchips { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; padding:6px 18px 0; }
.mif-libchip { display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:999px;
  border:1px solid rgba(128,128,128,.3); background:transparent; color:inherit; font-size:12px; cursor:pointer;
  transition:transform .12s ease, border-color .12s ease, background .12s ease; }
.mif-libchip i { width:8px; height:8px; border-radius:50%; background:var(--chip); }
.mif-libchip[data-active="1"] { border-color:var(--chip); background:color-mix(in srgb, var(--chip) 14%, transparent); transform:scale(1.06); }
.mif-toast { align-self:center; margin-top:6px; padding:5px 12px; border-radius:999px; font-size:12px;
  background:rgba(128,128,128,.14); }

/* 去掉霓虹点缀，改中性排版 */
.mif-hudstat b { text-shadow:none; font-variant-numeric:tabular-nums; }
.mif-hudstat .live i { display:none; }
.mif-legend i { box-shadow:none; }
.mif-metric b { text-shadow:none; }
`

    function useStyle() {
      React.useEffect(() => {
        const el = document.createElement('style')
        el.setAttribute('data-plugin', PANEL_ID)
        el.textContent = CSS
        document.head.appendChild(el)
        return () => el.remove()
      }, [])
    }

    // ----------------------------------------------------------------- icons
    function FishIcon(props) {
      const size = props?.size || 18
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M3.5 12c4.2-5.2 11.3-5.2 15.5 0-4.2 5.2-11.3 5.2-15.5 0Z',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 15.4, cy: 11, r: 1, fill: 'currentColor' }),
        h('path', {
          d: 'M7.6 12h3.4c1.1 0 1.1-1.9 2.2-1.9M7.6 12h3.4c1.1 0 1.1 1.9 2.2 1.9',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
        }),
      )
    }

    // ------------------------------------------------------------- 错误兜底
    // 渲染炸了也要显示错误，而不是让整块面板变空白（排查全靠这个）。
    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error) {
          return h('div', { className: 'mif-err' },
            h('div', { style: { fontWeight: 600, marginBottom: 6 } }, '面板渲染出错（把下面这段发给我）'),
            h('pre', { className: 'mif-pre' }, String(this.state.error?.stack || this.state.error)),
          )
        }
        return this.props.children
      }
    }

    // ------------------------------------------------------------- 图谱视图
    // 纯手写：力导向布局 + 缓慢自转（3D 投影），不引第三方库。
    const TYPE_COLORS = {
      identity: '#FF8A5B',
      user: '#FF6B8A',
      skill: '#A78BFA',
      decision: '#FFB454',
      project: '#59A6FF',
      concept: '#2F6BFF',
      fact: '#7C8B93',
      library: '#2F6BFF',
    }
    const TYPE_LABELS = {
      identity: '自我',
      user: '关于你',
      skill: '程序性',
      decision: '决策',
      project: '项目',
      concept: '概念',
      fact: 'meta',
      library: '库首页',
    }

    function GraphView({ data, showCross, query, onOpen }) {
      const canvasRef = React.useRef(null)
      const simRef = React.useRef(null)
      const initedRef = React.useRef(false)
      const viewRef = React.useRef({ angle: 0, zoom: 1, panX: 0, panY: 0, drag: null, hover: null, neighbors: new Map(), animating: false })
      const [hover, setHover] = React.useState(null)
      const [auto, setAuto] = React.useState(false)
      const [, force] = React.useState(0)

      const build = React.useCallback(() => {
        const nodes = []
        const index = new Map()
        let seq = 0
        const edges = []
        for (const lib of data.libraries || []) {
          for (const node of lib.nodes || []) {
            const key = lib.id + '/' + node.id
            const item = {
              key,
              libId: lib.id,
              libName: lib.name,
              title: node.title || node.id,
              type: node.type || 'fact',
              salience: node.salience ?? 2,
              summary: node.summary || node.indexSummary || '',
              path: node.path || node.id,
              color: TYPE_COLORS[node.type] || lib.color || '#2F6BFF',
              // 初始位置用黄金角均摊，避免每次打开都是随机乱麻（也更容易稳定收敛）
              x: Math.cos(seq * 2.3999) * (70 + (seq % 9) * 13),
              y: Math.sin(seq * 2.3999) * (58 + (seq % 7) * 11),
              z: ((seq % 5) - 2) * 22,
              vx: 0,
              vy: 0,
              vz: 0,
              deg: 0,
            }
            nodes.push(item)
            index.set(key, item)
            seq += 1
          }
          for (const edge of lib.edges || []) {
            const from = index.get(lib.id + '/' + edge.from)
            const to = index.get(lib.id + '/' + edge.to)
            if (from && to) {
              edges.push({ a: from, b: to, kind: edge.kind || 'link' })
              from.deg += 1
              to.deg += 1
            }
          }
          for (const edge of lib.crossEdges || []) {
            const from = index.get((edge.fromLibrary || lib.id) + '/' + edge.from)
            const to = index.get((edge.toLibrary || lib.id) + '/' + edge.to)
            if (from && to) {
              edges.push({ a: from, b: to, kind: 'cross' })
              from.deg += 1
              to.deg += 1
            }
          }
        }
        const neighbors = new Map()
        for (const edge of edges) {
          if (!neighbors.has(edge.a.key)) neighbors.set(edge.a.key, new Set())
          if (!neighbors.has(edge.b.key)) neighbors.set(edge.b.key, new Set())
          neighbors.get(edge.a.key).add(edge.b.key)
          neighbors.get(edge.b.key).add(edge.a.key)
        }
        viewRef.current.neighbors = neighbors
        simRef.current = { nodes, edges }
      }, [data])

      React.useEffect(() => {
        build()
        force((n) => n + 1)
        // 数据换了就重新跑一次布局（首帧时 reset 还不存在，交给 canvas 那次初始化）
        viewRef.current.reset?.()
      }, [build])

      React.useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return undefined
        const ctx2d = canvas.getContext('2d')
        let raf = 0
        let last = performance.now()

        const resize = () => {
          const rect = canvas.getBoundingClientRect()
          const dpr = Math.min(2, window.devicePixelRatio || 1)
          canvas.width = Math.max(1, Math.round(rect.width * dpr))
          canvas.height = Math.max(1, Math.round(rect.height * dpr))
          ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)
        }
        resize()
        const ro = new ResizeObserver(resize)
        ro.observe(canvas)

        const q = String(query || '').trim().toLowerCase()
        const matches = (node) => !q || String(node.title).toLowerCase().includes(q) || String(node.summary).toLowerCase().includes(q)

        const step = (dt) => {
          const sim = simRef.current
          if (!sim) return
          const { nodes, edges } = sim
          const k = 0.0009
          for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i]
            for (let j = i + 1; j < nodes.length; j++) {
              const b = nodes[j]
              let dx = a.x - b.x
              let dy = a.y - b.y
              let dz = a.z - b.z
              let d2 = dx * dx + dy * dy + dz * dz
              if (d2 < 1) {
                dx = Math.random() - 0.5
                dy = Math.random() - 0.5
                dz = Math.random() - 0.5
                d2 = 1
              }
              const d = Math.sqrt(d2)
              const f = (2600 / d2) * k * dt
              a.vx += (dx / d) * f
              a.vy += (dy / d) * f
              a.vz += (dz / d) * f
              b.vx -= (dx / d) * f
              b.vy -= (dy / d) * f
              b.vz -= (dz / d) * f
            }
          }
          for (const edge of edges) {
            const rest = edge.kind === 'route' ? 90 : edge.kind === 'cross' ? 200 : 120
            const strength = edge.kind === 'cross' ? 0.0006 : 0.0022
            const dx = edge.b.x - edge.a.x
            const dy = edge.b.y - edge.a.y
            const dz = edge.b.z - edge.a.z
            const d = Math.max(1, Math.hypot(dx, dy, dz))
            const f = (d - rest) * strength * dt
            edge.a.vx += (dx / d) * f
            edge.a.vy += (dy / d) * f
            edge.a.vz += (dz / d) * f
            edge.b.vx -= (dx / d) * f
            edge.b.vy -= (dy / d) * f
            edge.b.vz -= (dz / d) * f
          }
          for (const node of nodes) {
            const drag = viewRef.current.drag
            if (!drag || drag.key !== node.key) {
              node.vx -= node.x * 0.0006 * dt
              node.vy -= node.y * 0.0006 * dt
              node.vz -= node.z * 0.0006 * dt
              node.x += node.vx * dt
              node.y += node.vy * dt
              node.z += node.vz * dt
            }
            node.vx *= 0.94
            node.vy *= 0.94
            node.vz *= 0.94
          }
        }

        // 一次性把布局「跑安静」：默认进入面板时是静止的，只有拖动时才会轻微回弹。
        const settle = (iterations = 700) => {
          const view = viewRef.current
          const keepAngle = view.angle
          view.angle = 0
          for (let i = 0; i < iterations; i += 1) step(16)
          view.angle = keepAngle
        }

        // 把整张图缩放到画布中央、留出边距，避免一进来就挤成一坨。
        const fitView = () => {
          const sim = simRef.current
          const rect = canvas.getBoundingClientRect()
          if (!sim || !sim.nodes.length || !rect.width) return
          const view = viewRef.current
          let minX = Infinity
          let maxX = -Infinity
          let minY = Infinity
          let maxY = -Infinity
          for (const node of sim.nodes) {
            if (node.x < minX) minX = node.x
            if (node.x > maxX) maxX = node.x
            if (node.y < minY) minY = node.y
            if (node.y > maxY) maxY = node.y
          }
          const cx = (minX + maxX) / 2
          const cy = (minY + maxY) / 2
          const spanX = Math.max(120, maxX - minX)
          const spanY = Math.max(120, maxY - minY)
          const zoom = Math.min(1.5, Math.max(0.45, Math.min((rect.width * 0.72) / spanX, (rect.height * 0.72) / spanY)))
          view.angle = 0
          view.zoom = zoom
          view.panX = -cx * zoom
          view.panY = -cy * zoom
        }

        const project = (node, w, h) => {
          const view = viewRef.current
          const cos = Math.cos(view.angle)
          const sin = Math.sin(view.angle)
          const x = node.x * cos - node.z * sin
          const z = node.x * sin + node.z * cos
          const focal = 900
          const depth = focal / (focal + z + 420)
          const scale = depth * view.zoom
          return { sx: w / 2 + view.panX + x * scale, sy: h / 2 + view.panY + node.y * scale, depth, scale }
        }

        const draw = () => {
          const rect = canvas.getBoundingClientRect()
          const w = rect.width
          const h = rect.height
          const sim = simRef.current
          if (!sim) return
          const view = viewRef.current
          ctx2d.clearRect(0, 0, w, h)
          const glow = ctx2d.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.62)
          glow.addColorStop(0, 'rgba(47,107,255,.07)')
          glow.addColorStop(1, 'rgba(0,0,0,0)')
          ctx2d.fillStyle = glow
          ctx2d.fillRect(0, 0, w, h)

          // HUD 同心环 + 刻度：慢速旋转，给"仪表盘"一点活气
          {
            const cx = w / 2
            const cy = h / 2
            const rBase = Math.min(w, h)
            ctx2d.save()
            ctx2d.lineWidth = 1
            ctx2d.setLineDash([2, 12])
            ctx2d.strokeStyle = 'rgba(47,107,255,.10)'
            for (const ratio of [0.30, 0.42]) {
              ctx2d.beginPath()
              ctx2d.arc(cx, cy, rBase * ratio, 0, Math.PI * 2)
              ctx2d.stroke()
            }
            ctx2d.setLineDash([])
            for (let i = 0; i < 36; i += 1) {
              const a = (i * Math.PI) / 18
              const r0 = rBase * 0.445
              const r1 = r0 + (i % 3 === 0 ? 9 : 4)
              ctx2d.strokeStyle = i % 3 === 0 ? 'rgba(47,107,255,.26)' : 'rgba(47,107,255,.12)'
              ctx2d.beginPath()
              ctx2d.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
              ctx2d.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
              ctx2d.stroke()
            }
            ctx2d.restore()
          }

          const positions = new Map()
          for (const node of sim.nodes) positions.set(node.key, project(node, w, h))
          const hoverKey = view.hover?.key

          for (const edge of sim.edges) {
            if (edge.kind === 'cross' && !showCross) continue
            const pa = positions.get(edge.a.key)
            const pb = positions.get(edge.b.key)
            if (!pa || !pb) continue
            const active = hoverKey && (edge.a.key === hoverKey || edge.b.key === hoverKey)
            const dimNode = hoverKey && !active
            ctx2d.beginPath()
            ctx2d.moveTo(pa.sx, pa.sy)
            ctx2d.lineTo(pb.sx, pb.sy)
            if (edge.kind === 'cross') {
              ctx2d.setLineDash([3, 4])
              ctx2d.strokeStyle = active ? 'rgba(255,180,84,.75)' : dimNode ? 'rgba(255,180,84,.06)' : 'rgba(255,180,84,.18)'
              ctx2d.lineWidth = active ? 1.3 : 0.8
            } else {
              ctx2d.setLineDash([])
              ctx2d.strokeStyle = active ? 'rgba(47,107,255,.65)' : dimNode ? 'rgba(47,107,255,.05)' : 'rgba(47,107,255,.16)'
              ctx2d.lineWidth = active ? 1.4 : 0.8
            }
            if (active) {
              ctx2d.shadowColor = edge.kind === 'cross' ? 'rgba(255,180,84,.85)' : 'rgba(47,107,255,.85)'
              ctx2d.shadowBlur = 9
            }
            ctx2d.stroke()
            ctx2d.shadowBlur = 0
          }
          ctx2d.setLineDash([])

          const sorted = [...sim.nodes].sort((a, b) => positions.get(a.key).depth - positions.get(b.key).depth)
          for (const node of sorted) {
            const p = positions.get(node.key)
            const isHover = hoverKey === node.key
            const isNeighbor = hoverKey ? view.neighbors.get(hoverKey)?.has(node.key) : false
            const dim = (hoverKey && !isHover && !isNeighbor) || (q && !matches(node))
            const base = node.salience === 1 ? 6.2 : node.salience === 2 ? 4.6 : 3.4
            const radius = base * p.scale * (isHover ? 1.9 : isNeighbor ? 1.35 : 1)
            ctx2d.globalAlpha = dim ? 0.18 : 1
            const g = ctx2d.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, radius * 2.6)
            g.addColorStop(0, node.color)
            g.addColorStop(0.22, node.color + '77')
            g.addColorStop(1, 'rgba(0,0,0,0)')
            ctx2d.fillStyle = g
            ctx2d.beginPath()
            ctx2d.arc(p.sx, p.sy, radius * 2.6, 0, Math.PI * 2)
            ctx2d.fill()
            ctx2d.fillStyle = isHover ? '#FFFFFF' : node.color
            ctx2d.beginPath()
            ctx2d.arc(p.sx, p.sy, radius, 0, Math.PI * 2)
            ctx2d.fill()
            if (isHover || isNeighbor) {
              ctx2d.strokeStyle = 'rgba(232,238,255,.85)'
              ctx2d.lineWidth = isHover ? 1.6 : 0.9
              ctx2d.beginPath()
              ctx2d.arc(p.sx, p.sy, radius + 3, 0, Math.PI * 2)
              ctx2d.stroke()
              ctx2d.font = '11px ui-monospace, Consolas, monospace'
              ctx2d.fillStyle = 'rgba(232,238,255,.92)'
              ctx2d.fillText(node.title.slice(0, 22), p.sx + radius + 7, p.sy + 4)
            }
          }
          ctx2d.globalAlpha = 1
        }

        const loop = (now) => {
          const dt = Math.min(48, now - last)
          last = now
          const view = viewRef.current
          if (view.animating) step(dt)
          if (auto) view.angle += dt * 0.00004
          draw()
          raf = requestAnimationFrame(loop)
        }
        // 只有首次挂载做一次「跑安静 + 自动取景」；搜索框输入时不重排，避免画面抽动
        if (!initedRef.current) {
          initedRef.current = true
          settle()
          fitView()
        }
        viewRef.current.reset = () => {
          settle()
          fitView()
          setHover(null)
          viewRef.current.hover = null
        }
        raf = requestAnimationFrame(loop)

        const pick = (event) => {
          const rect = canvas.getBoundingClientRect()
          const mx = event.clientX - rect.left
          const my = event.clientY - rect.top
          const sim = simRef.current
          if (!sim) return null
          let best = null
          let bestDist = 16
          for (const node of sim.nodes) {
            const p = project(node, rect.width, rect.height)
            const dist = Math.hypot(p.sx - mx, p.sy - my)
            const hitRadius = Math.max(14, 6 * p.scale * 2)
            if (dist < Math.min(bestDist, hitRadius)) {
              best = { node, sx: mx, sy: my }
              bestDist = dist
            }
          }
          return best
        }

        const onMove = (event) => {
          const view = viewRef.current
          if (view.drag) {
            const sim = simRef.current
            const node = sim?.nodes.find((n) => n.key === view.drag.key)
            if (node) {
              const rect = canvas.getBoundingClientRect()
              const p = project(node, rect.width, rect.height)
              node.x += (event.clientX - rect.left - p.sx) / Math.max(0.2, p.scale)
              node.y += (event.clientY - rect.top - p.sy) / Math.max(0.2, p.scale)
              node.vx = 0
              node.vy = 0
            }
            return
          }
          const hit = pick(event)
          view.hover = hit ? hit.node : null
          setHover(hit ? { title: hit.node.title, type: hit.node.type, lib: hit.node.libName, summary: hit.node.summary, path: hit.node.path, key: hit.node.key } : null)
        }

        const onDown = (event) => {
          const hit = pick(event)
          if (hit) {
            viewRef.current.drag = { key: hit.node.key }
            viewRef.current.animating = true
            canvas.dataset.drag = '1'
          }
        }
        const onUp = () => {
          viewRef.current.drag = null
          canvas.dataset.drag = '0'
          // 松手后再让邻居轻轻回弹 0.6s，然后彻底静止（不长期抖）
          const view = viewRef.current
          view.animating = true
          clearTimeout(view.settleTimer)
          view.settleTimer = setTimeout(() => {
            view.animating = false
          }, 600)
        }
        const onWheel = (event) => {
          event.preventDefault()
          const view = viewRef.current
          view.zoom = Math.min(2.6, Math.max(0.35, view.zoom * (event.deltaY > 0 ? 0.92 : 1.08)))
        }
        const onDouble = (event) => {
          const hit = pick(event)
          if (hit && onOpen) onOpen({ lib: { id: hit.node.libId, name: hit.node.libName }, node: { id: hit.node.path, title: hit.node.title } })
        }

        canvas.addEventListener('mousemove', onMove)
        canvas.addEventListener('mousedown', onDown)
        window.addEventListener('mouseup', onUp)
        canvas.addEventListener('wheel', onWheel, { passive: false })
        canvas.addEventListener('dblclick', onDouble)
        return () => {
          cancelAnimationFrame(raf)
          ro.disconnect()
          canvas.removeEventListener('mousemove', onMove)
          canvas.removeEventListener('mousedown', onDown)
          window.removeEventListener('mouseup', onUp)
          canvas.removeEventListener('wheel', onWheel)
          canvas.removeEventListener('dblclick', onDouble)
        }
      }, [auto, query, showCross, onOpen])

      const legendTypes = Array.from(new Set((data.libraries || []).flatMap((l) => (l.nodes || []).map((n) => n.type || 'fact'))))

      return h(
        'div',
        { className: 'mif-graphwrap' },
        h('canvas', { ref: canvasRef, className: 'mif-graphcanvas' }),
        h('div', { className: 'mif-scanline', 'aria-hidden': 'true' }),
        h('div', { className: 'mif-graph-ctrl' },
          h('button', { className: 'mif-chip', 'data-on': auto ? '1' : '0', onClick: () => setAuto((v) => !v) }, auto ? '自转 ON' : '自转 OFF'),
          h('button', { className: 'mif-chip', onClick: () => { viewRef.current.reset?.() } }, '重新布局'),
        ),
        hover
          ? h('div', { className: 'mif-graphtip' },
              h('div', null, h('b', null, hover.title)),
              h('div', { style: { opacity: 0.62 } }, `${hover.lib || hover.libName || ''} · ${TYPE_LABELS[hover.type] || hover.type}`),
              hover.summary ? h('div', { style: { marginTop: 4, opacity: 0.82 } }, hover.summary.slice(0, 120)) : null,
              h('div', { style: { marginTop: 4, opacity: 0.45 } }, '双击开页 · 拖拽重排'),
            )
          : null,
        h('div', { className: 'mif-legend' },
          legendTypes.map((type) => h('span', { key: type }, h('i', { style: { background: TYPE_COLORS[type] || '#888' } }), TYPE_LABELS[type] || type)),
        ),
      )
    }

    // ------------------------------------------------------- 图谱（力导向布局 + 静态 SVG）
    // 布局用 Fruchterman-Reingold 一次性算到收敛（420 次迭代），之后完全静态：
    // 既有网络图该有的连贯结构，又不会像实时模拟那样抖。
    // legacy 库是旧记忆的只读副本（23 页、与现有内容重复），默认不画进来，图才干净。
    // ---------------------------------------------------- 图谱（KEGG 通路式布局）
    //
    // 为什么不是力导向：记忆的边大多是"库首页 → 每个条目"的星形结构，
    // 力导向会把所有星臂压成一团毛线球（用户原话："结果不太好"）。
    // 这里改成通路图：每个库是一块"通路区"，库内按引用层级自上而下分层，
    // 条目画成方框、引用画成带箭头的连线，跨库连线用虚线（勾选才画）。
    function layoutLibrary(lib) {
      const nodes = (lib.nodes || []).filter((n) => n && n.id)
      if (!nodes.length) return null
      const byId = new Map(nodes.map((n) => [n.id, n]))
      const indexNode = nodes.find((n) => n.id === 'index') || nodes[0]

      const adj = new Map(nodes.map((n) => [n.id, new Set()]))
      const edges = []
      ;(lib.edges || []).forEach((e) => {
        if (!byId.has(e.from) || !byId.has(e.to) || e.from === e.to) return
        edges.push(e)
        adj.get(e.from).add(e.to)
        adj.get(e.to).add(e.from)
      })

      // 以库首页为根做 BFS 分层
      const depth = new Map([[indexNode.id, 0]])
      const queue = [indexNode.id]
      while (queue.length) {
        const cur = queue.shift()
        for (const nb of adj.get(cur) || []) {
          if (!depth.has(nb)) {
            depth.set(nb, depth.get(cur) + 1)
            queue.push(nb)
          }
        }
      }
      let maxDepth = 0
      depth.forEach((d) => {
        if (d > maxDepth) maxDepth = d
      })
      nodes.forEach((n) => {
        if (!depth.has(n.id)) depth.set(n.id, maxDepth + 1)
      })

      const layers = new Map()
      nodes.forEach((n) => {
        const d = depth.get(n.id)
        if (!layers.has(d)) layers.set(d, [])
        layers.get(d).push(n)
      })
      const order = Array.from(layers.keys()).sort((a, b) => a - b)

      // 层内排序：按上一层邻居的平均序号排（重心法），减少交叉
      const sortKey = new Map()
      order.forEach((d) => {
        const list = layers.get(d)
        if (d > order[0]) {
          list.forEach((n) => {
            const prev = []
            for (const nb of adj.get(n.id) || []) {
              const nd = depth.get(nb)
              if (nd === d - 1) prev.push(sortKey.get(nb) ?? 0)
            }
            sortKey.set(n.id, prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : 999)
          })
          list.sort((a, b) => (sortKey.get(a.id) - sortKey.get(b.id)) || String(a.id).localeCompare(String(b.id)))
        }
        list.forEach((n, i) => sortKey.set(n.id, i))
      })

      return { lib, nodes, byId, depth, layers, order, edges, indexId: indexNode.id }
    }

    function keggLayout(libraries) {
      const SEC_GAP = 46
      const SEC_PAD_Y = 34
      const ROW_H = 62
      const COL_W = 130
      const W = 1040
      const MAX_COLS = Math.max(1, Math.floor((W - 120) / COL_W))
      let y = 0
      const sections = []
      libraries.forEach((lib) => {
        const laid = layoutLibrary(lib)
        if (!laid) return
        // 一层放不下就折行，避免方框溢出分区
        const rows = []
        laid.order.forEach((d) => {
          const list = laid.layers.get(d)
          for (let i = 0; i < list.length; i += MAX_COLS) rows.push(list.slice(i, i + MAX_COLS))
        })
        const height = SEC_PAD_Y + rows.length * ROW_H + 16
        const pos = new Map()
        rows.forEach((rowNodes, rowIdx) => {
          const rowWidth = rowNodes.length * COL_W
          rowNodes.forEach((n, i) => {
            pos.set(n.id, {
              x: (W - rowWidth) / 2 + i * COL_W + COL_W / 2,
              y: y + SEC_PAD_Y + rowIdx * ROW_H + 16,
            })
          })
        })
        sections.push({ ...laid, y, height, pos })
        y += height + SEC_GAP
      })
      return { sections, width: W, height: Math.max(240, y) }
    }

    function SvgGraph({ data, showCross, query, onOpen, onMove, moving }) {
      const libraries = ((data && data.libraries) || []).filter((l) => l && l.id)
      const q = String(query || '').trim().toLowerCase()
      const [hover, setHover] = React.useState(null)
      const [drag, setDrag] = React.useState(null)
      const [overLib, setOverLib] = React.useState(null)
      const [view, setView] = React.useState({ k: 1, x: 0, y: 0 })
      const panRef = React.useRef(null)
      const svgRef = React.useRef(null)

      const layout = keggLayout(libraries)
      const { sections } = layout
      const totalHeight = layout.height

      const nodePos = new Map()
      sections.forEach((sec) => sec.pos.forEach((p, id) => nodePos.set(sec.lib.id + '/' + id, p)))

      const boxOf = (node) => {
        const raw = String(node.title || node.id)
        const w = Math.max(56, Math.min(120, 18 + raw.length * 7.2))
        return { w, h: 24, title: raw }
      }

      const hit = (node) => {
        if (!q) return true
        const t = String(node.title || node.id).toLowerCase()
        return t.includes(q) || String(node.summary || '').toLowerCase().includes(q)
      }

      // 跨库连线（勾选才画）
      const crossLines = []
      if (showCross) {
        sections.forEach((sec) => {
          ;(sec.lib.crossEdges || []).forEach((e) => {
            const fromLib = e.fromLibrary || sec.lib.id
            const toLib = e.toLibrary || sec.lib.id
            if (fromLib === toLib) return
            const a = nodePos.get(fromLib + '/' + e.from)
            const b = nodePos.get(toLib + '/' + e.to)
            if (!a || !b) return
            crossLines.push(
              h('path', {
                key: 'x-' + fromLib + '-' + e.from + '-' + toLib + '-' + e.to,
                className: 'mif-kcross',
                'data-dim': hover && !(e.from === hover || e.to === hover) ? '1' : '0',
                'data-active': hover && (e.from === hover || e.to === hover) ? '1' : '0',
                d: `M ${a.x} ${a.y} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y}`,
              }),
            )
          })
        })
      }

      // 所有连线单独一层，画在分区框之下；分区框与文字永远压在最上面
      const edgeEls = []
      const sectionsEl = sections.map((sec) => {
        const color = sec.lib.color || '#2F6BFF'
        const readonly = sec.lib.mode === 'readonly' || sec.lib.id === 'legacy'
        const secY = sec.y

        // 悬停节点的直接邻居也保留亮度，只压暗真正无关的盒子
        const nearSet = new Set()
        if (hover) {
          sec.edges.forEach((e) => {
            if (e.from === hover) nearSet.add(e.to)
            if (e.to === hover) nearSet.add(e.from)
          })
        }

        const edges = sec.edges.map((e, i) => {
          const a = sec.pos.get(e.from)
          const b = sec.pos.get(e.to)
          if (!a || !b) return null
          // 只有真正与悬停节点相连的边高亮，其余压暗（之前把 index 的所有出边也点亮了）
          const active = Boolean(hover) && (e.from === hover || e.to === hover)
          const dimEdge = Boolean(hover) && !active
          const fromBox = boxOf(sec.byId.get(e.from))
          const toBox = boxOf(sec.byId.get(e.to))
          const y1 = a.y + fromBox.h / 2
          const y2 = b.y - toBox.h / 2
          const dy = Math.max(18, Math.abs(y2 - y1) / 2)
          return h('path', {
            key: 'e' + i,
            className: 'mif-kedge',
            'data-active': active ? '1' : '0',
            'data-dim': dimEdge ? '1' : '0',
            d: `M ${a.x} ${y1} C ${a.x} ${y1 + dy}, ${b.x} ${y2 - dy}, ${b.x} ${y2}`,
            markerEnd: 'url(#mif-arrow)',
            stroke: active ? color : undefined,
          })
        })

        const boxes = sec.nodes.map((n) => {
          const p = sec.pos.get(n.id)
          const box = boxOf(n)
          const isHover = hover === n.id
          const dim = !hit(n) || (hover && !isHover && !nearSet.has(n.id))
          const t = p
          const dragP = drag && drag.secId === sec.lib.id && drag.id === n.id ? drag : null
          const cx = dragP ? dragP.x : t.x
          const cy = dragP ? dragP.y : t.y
          return h('g', {
            key: 'n-' + n.id,
            className: 'mif-knode',
            'data-dim': dim ? '1' : '0',
            'data-readonly': readonly ? '1' : '0',
            onMouseEnter: () => setHover(n.id),
            onMouseLeave: () => setHover((k) => (k === n.id ? null : k)),
            onPointerDown: (e) => {
              if (e.button != null && e.button !== 0) return
              e.preventDefault()
              e.stopPropagation()
              try {
                svgRef.current && svgRef.current.setPointerCapture(e.pointerId)
              } catch (err) {
                /* 忽略：捕获失败不影响主流程 */
              }
              setDrag({ secId: sec.lib.id, id: n.id, x: cx, y: cy })
            },
            onClick: () => {
              if (drag) return
              onOpen && onOpen({ lib: { id: sec.lib.id, name: sec.lib.name || sec.lib.id }, node: { id: n.id, title: box.title } })
            },
          },
            h('rect', {
              x: (cx - box.w / 2).toFixed(1),
              y: (cy - box.h / 2).toFixed(1),
              width: box.w.toFixed(1),
              height: box.h,
              rx: 4,
              className: 'mif-kbox',
              style: { '--kcolor': color, '--kfill': color + '14' },
            }),
            h('text', {
              x: cx.toFixed(1),
              y: (cy + 4).toFixed(1),
              textAnchor: 'middle',
              className: 'mif-ktext',
            }, box.title.length > 14 ? box.title.slice(0, 13) + '…' : box.title),
          )
        })

        edgeEls.push(...edges)

        return h('g', { key: 'sec-' + sec.lib.id, className: 'mif-ksec' },
          h('rect', {
            x: 6,
            y: secY,
            width: layout.width - 12,
            height: sec.height,
            rx: 10,
            className: 'mif-ksecbox',
            style: { '--kcolor': color, '--kreadonly': readonly ? '1' : '0' },
          }),
          h('text', { x: 20, y: secY + 22, className: 'mif-ksectitle' },
            `${sec.lib.name || sec.lib.id} · ${sec.nodes.length} 页`),
          h('text', { x: layout.width - 20, y: secY + 22, textAnchor: 'end', className: 'mif-ksecmeta' },
            readonly ? '只读备份' : '可编辑'),
          ...boxes,
        )
      })

      const vb = `0 0 ${layout.width} ${totalHeight}`

      const dropTargetAt = (e) => {
        const el = typeof document !== 'undefined' ? document.elementFromPoint(e.clientX, e.clientY) : null
        const chip = el && el.closest ? el.closest('[data-libdrop]') : null
        return chip ? chip.getAttribute('data-libdrop') : null
      }

      const toSvg = (e) => {
        const el = svgRef.current
        if (!el) return { x: 0, y: 0 }
        const r = el.getBoundingClientRect()
        const sx = ((e.clientX - r.left) / Math.max(1, r.width)) * layout.width
        const sy = ((e.clientY - r.top) / Math.max(1, r.height)) * totalHeight
        return { x: (sx - view.x) / view.k, y: (sy - view.y) / view.k }
      }

      // 缩放：以光标为锚点；容器绑非 passive 的 wheel，才能 preventDefault
      const zoomBy = (factor, cx, cy) => {
        setView((v) => {
          const k = Math.max(0.2, Math.min(14, v.k * factor))
          const fx = cx == null ? layout.width / 2 : cx
          const fy = cy == null ? totalHeight / 2 : cy
          return { k, x: fx - ((fx - v.x) * k) / v.k, y: fy - ((fy - v.y) * k) / v.k }
        })
      }

      React.useEffect(() => {
        const el = svgRef.current
        if (!el || typeof el.addEventListener !== 'function') return undefined
        const onWheel = (event) => {
          event.preventDefault()
          const r = el.getBoundingClientRect()
          const cx = ((event.clientX - r.left) / Math.max(1, r.width)) * layout.width
          const cy = ((event.clientY - r.top) / Math.max(1, r.height)) * totalHeight
          zoomBy(event.deltaY < 0 ? 1.16 : 1 / 1.16, cx, cy)
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => el.removeEventListener('wheel', onWheel)
      }, [layout.width, totalHeight])

      return h('div', { className: 'mif-kegg' },
        h('svg', {
          ref: svgRef,
          className: 'mif-keggsvg',
          viewBox: vb,
          preserveAspectRatio: 'xMidYMin meet',
          role: 'img',
          'aria-label': '记忆通路图',
          onPointerDown: (e) => {
            // 空白/分区框上按下 = 平移视野
            const t = e.target
            const cls = t && t.getAttribute ? String(t.getAttribute('class') || '') : ''
            if (cls.indexOf('mif-kbox') >= 0 || cls.indexOf('mif-ktext') >= 0) return
            panRef.current = { sx: e.clientX, sy: e.clientY, x: view.x, y: view.y }
            try {
              svgRef.current && svgRef.current.setPointerCapture(e.pointerId)
            } catch (err) {
              /* 忽略 */
            }
          },
          onPointerMove: (e) => {
            const pan = panRef.current
            if (pan) {
              const r = svgRef.current.getBoundingClientRect()
              const dx = ((e.clientX - pan.sx) / Math.max(1, r.width)) * layout.width
              const dy = ((e.clientY - pan.sy) / Math.max(1, r.height)) * totalHeight
              setView((v) => ({ ...v, x: pan.x + dx, y: pan.y + dy }))
              return
            }
            if (!drag) return
            const p = toSvg(e)
            setDrag({ ...drag, x: p.x, y: p.y })
            const target = dropTargetAt(e)
            setOverLib(target && target !== drag.secId ? target : null)
          },
          onPointerUp: (e) => {
            const wasPan = Boolean(panRef.current)
            panRef.current = null
            if (wasPan || !drag) return
            const target = dropTargetAt(e)
            const picked = drag
            setDrag(null)
            setOverLib(null)
            if (target && target !== picked.secId && onMove) {
              onMove({ fromLibrary: picked.secId, fromId: picked.id, toLibrary: target })
            }
          },
          onPointerCancel: () => {
            panRef.current = null
            setDrag(null)
            setOverLib(null)
          },
        },
          h('defs', null,
            h('marker', {
              id: 'mif-arrow',
              viewBox: '0 0 8 8',
              refX: 7,
              refY: 4,
              markerWidth: 5,
              markerHeight: 5,
              orient: 'auto-start-reverse',
            }, h('path', { d: 'M 0 0 L 8 4 L 0 8 z', className: 'mif-arrowhead' })),
          ),
          h('g', { key: 'stage', transform: `translate(${view.x} ${view.y}) scale(${view.k})` },
            h('g', { key: 'edges' }, ...crossLines, ...edgeEls),
            h('g', { key: 'sections' }, ...sectionsEl),
          ),
        ),
        h('div', { className: 'mif-zoombar' },
          h('button', { type: 'button', title: '放大', onClick: () => zoomBy(1.5) }, '+'),
          h('button', { type: 'button', title: '缩小', onClick: () => zoomBy(1 / 1.5) }, '−'),
          h('button', { type: 'button', title: '还原', onClick: () => setView({ k: 1, x: 0, y: 0 }) }, '1:1'),
        ),
        h('div', { className: 'mif-libchips' },
          libraries.map((lib) =>
            h('button', {
              key: lib.id,
              type: 'button',
              className: 'mif-libchip',
              'data-libdrop': lib.id,
              'data-active': overLib === lib.id ? '1' : '0',
              style: { '--chip': lib.color || '#2F6BFF' },
              title: '把节点拖到这里 = 转移到 ' + (lib.name || lib.id),
            },
              h('i', null),
              (lib.name || lib.id) + ' · ' + (lib.nodes || []).length,
            ),
          ),
        ),
        moving ? h('div', { className: 'mif-toast' }, moving) : null,
        h('div', { className: 'mif-hint', style: { padding: '4px 4px 0' } },
          '每块是一个库，库内自上而下是引用层级；箭头 = 页面之间的引用。拖节点到下面的库名 = 转移记忆；点方框看正文。旧库是只读备份，从它拖出来是复制。',
        ),
      )
    }

    // ------------------------------------------------------------- 设置视图
    const SETTING_GROUPS = [
      {
        title: '注入',
        rows: [
          { key: 'enabled', type: 'bool', title: '启用鱼的百川记忆', desc: '总开关：关闭后不注入任何记忆路由，面板仍可浏览' },
          { key: 'bootInjection', type: 'bool', title: '开机注入路由', desc: '每轮把「全局层 + 当前库」的目录注入上下文（不是正文）' },
          { key: 'retrievalInjection', type: 'bool', title: '点名跨库', desc: '只有消息里点到别的库的名字/别名，才展开那一支' },
          { key: 'maxChars', type: 'number', title: '注入预算（字符）', desc: '路由块的上限；超了先砍当前库条目' },
          { key: 'deferUntilUserSpeaks', type: 'bool', title: '提问后才注入', desc: '新会话在你发出第一条消息前不注入（预留给会话闸门）' },
          { key: 'activeSessionOnly', type: 'bool', title: '仅当前激活会话注入', desc: '后台会话不打扰（预留给会话闸门）' },
        ],
      },
      {
        title: '追忆',
        rows: [
          { key: 'proactiveRecall', type: 'bool', title: '主动追忆', desc: '对话空闲时主动提起一件往事（预留：尚未接线）' },
          { key: 'recallMinMinutes', type: 'number', title: '追忆间隔 · 最短（分钟）', desc: '实际间隔在最短~最长之间随机，避免固定节奏' },
          { key: 'recallMaxMinutes', type: 'number', title: '追忆间隔 · 最长（分钟）', desc: '' },
          { key: 'recallPerSession', type: 'number', title: '每会话追忆次数', desc: '避免打扰' },
        ],
      },
      {
        title: '语气与回顾',
        rows: [
          { key: 'toneGuide', type: 'bool', title: '语气引导', desc: '按语境微调说话方式，不改事实' },
          { key: 'toneIntensity', type: 'select', options: ['low', 'medium', 'off'], title: '语气强度', desc: 'low 仅调味 / medium 更明显 / off 纯工程口吻' },
          { key: 'weeklyReview', type: 'bool', title: '每周成长回顾', desc: '每周在追忆通道里说一次「这周记住了什么」（预留）' },
        ],
      },
      {
        title: '可视化',
        rows: [
          { key: 'autoRefreshMinutes', type: 'number', title: '自动刷新图谱（分钟）', desc: '0 = 关闭；大于 0 时按间隔重建 graph.json（只重扫现有文件，不导入外部来源）' },
        ],
      },
    ]

    function SettingsView({ settings, onPatch, health }) {
      if (!settings) return h('div', { className: 'mif-setwrap' }, h('div', { className: 'mif-empty' }, '读取设置…'))
      return h(
        'div',
        { className: 'mif-setwrap' },
        SETTING_GROUPS.map((group) =>
          h('div', { className: 'mif-setgroup', key: group.title },
            h('header', null, group.title),
            group.rows.map((row) => {
              const value = settings[row.key]
              return h('div', { className: 'mif-row', key: row.key },
                h('div', { className: 'mif-rowtext' },
                  h('div', { className: 'mif-rowtitle' }, row.title),
                  row.desc ? h('div', { className: 'mif-rowdesc' }, row.desc) : null,
                ),
                row.type === 'bool'
                  ? h('button', {
                      className: 'mif-switch',
                      'data-on': value ? '1' : '0',
                      onClick: () => onPatch({ [row.key]: !value }),
                      'aria-label': row.title,
                    })
                  : row.type === 'number'
                    ? h('input', { type: 'number', value: value ?? 0, onChange: (e) => onPatch({ [row.key]: Number(e.target.value) }) })
                    : h('select', { value: value, onChange: (e) => onPatch({ [row.key]: e.target.value }) },
                        row.options.map((opt) => h('option', { key: opt, value: opt }, opt)),
                      ),
              )
            }),
          ),
        ),
        health
          ? h('div', { className: 'mif-setgroup' },
              h('header', null, `记忆健康 · ${health.score ?? '—'}`),
              h('div', { className: 'mif-health' },
                h('div', { className: 'mif-metric' }, h('b', null, String(health.pages ?? 0)), h('span', null, '记忆页')),
                h('div', { className: 'mif-metric' }, h('b', null, String(health.routes ?? 0)), h('span', null, 'index 路由')),
                h('div', { className: 'mif-metric' }, h('b', null, '~' + String(health.words ?? 0)), h('span', null, '记忆字数')),
                h('div', { className: 'mif-metric' }, h('b', null, String(health.freshness?.today ?? 0)), h('span', null, '今日访问')),
              ),
              (health.checks || []).map((check) =>
                h('div', { className: 'mif-check', key: check.id },
                  h('i', null, check.ok ? '✓' : '✗'),
                  h('span', { style: { opacity: check.ok ? 0.85 : 0.9, color: check.ok ? 'inherit' : '#FF6B8A' } }, check.label),
                ),
              ),
            )
          : null,
        h('div', { className: 'mif-hint', style: { padding: '0 4px' } },
          '设置落在 var/settings.json，注入层每轮现读，改完下一轮生效。追忆类选项已存配置但尚未接线，标了「预留」。',
        ),
      )
    }

    // ------------------------------------------------------------------ page
    function FishPanel() {
      useStyle()
      const [graph, setGraph] = React.useState({ state: 'loading' })
      const [view, setView] = React.useState('graph')
      const [showCreate, setShowCreate] = React.useState(false)
      const [creating, setCreating] = React.useState({ id: '', name: '', aliases: '', description: '', color: '#2F6BFF' })
      const [createMsg, setCreateMsg] = React.useState('')
      const [query, setQuery] = React.useState('')
      const [showCross, setShowCross] = React.useState(false)
      const [collapsed, setCollapsed] = React.useState({})
      const [selected, setSelected] = React.useState(null)
      // 运行态：记忆开/关 + 当前库，以服务端 var/state.json 为准（注入那边读的是同一份）
      const [state, setState] = React.useState(null)
      const [settings, setSettings] = React.useState(null)
      const [health, setHealth] = React.useState(null)
      const [openPage, setOpenPage] = React.useState(null)
      const [moving, setMoving] = React.useState('')

      const reload = React.useCallback(() => {
        setGraph({ state: 'loading' })
        fetch(API_GRAPH, { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => setGraph({ state: 'ready', data }))
          .catch((error) => setGraph({ state: 'error', error: String(error) }))
      }, [])

      React.useEffect(() => {
        reload()
      }, [reload])

      React.useEffect(() => {
        fetch('heart_in_fish/api/state', { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) setState(data.state)
          })
          .catch(() => {
            // 读不到运行态就按默认（开启 + work）显示，不打扰
          })
        fetch('heart_in_fish/api/settings', { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) setSettings(data.settings)
          })
          .catch(() => {})
        fetch('heart_in_fish/api/health', { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) {
              const passed = (data.checks || []).filter((c) => c.ok).length
              setHealth({ ...data, score: `${Math.round((passed / Math.max(1, (data.checks || []).length)) * 100)} / 100` })
            }
          })
          .catch(() => {})
      }, [])

      const patchSettings = (patch) => {
        setSettings((prev) => ({ ...(prev || {}), ...patch }))
        fetch('heart_in_fish/api/settings', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) setSettings(data.settings)
          })
          .catch(() => {})
      }

      const openNode = React.useCallback(({ lib, node }) => {
        const rel = lib.id === 'global' ? `memory/global/${node.id}.md` : `memory/libs/${lib.id}/${node.id}.md`
        setOpenPage({ title: node.title || node.id, path: rel, text: '读取中…' })
        fetch(`heart_in_fish/api/page?path=${encodeURIComponent(rel)}`, { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => {
            if (!data.ok) throw new Error(data.error || '读取失败')
            setOpenPage({ title: node.title || node.id, path: rel, text: data.text })
          })
          .catch((error) => setOpenPage({ title: node.title || node.id, path: rel, text: String(error.message || error) }))
      }, [])

      // 拖拽转移：把节点从 A 库丢到 B 库（服务端落盘 + 重建 graph）
      const moveNode = React.useCallback(({ fromLibrary, fromId, toLibrary }) => {
        setMoving(`转移中：${fromLibrary} → ${toLibrary}`)
        fetch('heart_in_fish/api/move', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ fromLibrary, fromId, toLibrary }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!data.ok) throw new Error(data.error || '转移失败')
            setMoving(data.copied ? '已复制（旧库只读）' : '已转移')
            reload()
            setTimeout(() => setMoving(''), 1600)
          })
          .catch((error) => {
            setMoving('转移失败：' + String(error.message || error))
            setTimeout(() => setMoving(''), 5000)
          })
      }, [reload])

      const patchState = (patch) => {
        setState((prev) => ({ ...(prev || {}), ...patch }))
        fetch('heart_in_fish/api/state', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) setState(data.state)
          })
          .catch(() => {})
      }

      if (graph.state === 'loading') return h('div', { className: 'mif-root' }, h('div', { className: 'mif-err' }, '读取 graph.json …'))
      if (graph.state === 'error') return h('div', { className: 'mif-root' }, h('div', { className: 'mif-err' }, '打不开 graph.json：' + graph.error))

      const data = graph.data
      const libraries = data.libraries || []
      const q = query.trim().toLowerCase()
      const match = (text) => !q || String(text || '').toLowerCase().includes(q)

      // 只读库（旧库 = 总库托底）里的页禁止拖出，只能看
      const isFrozen = (lib) => Boolean(lib && (lib.mode === 'readonly' || lib.id === 'legacy'))

      const renderNode = (lib, node) => {
        const hit = match(node.title) || match(node.summary) || match(node.id)
        const sal = node.salience || 2
        // 圆点统一大小：一族里大小不一反而显得脏；salience 用文字标注
        const size = 7
        return h(
          'div',
          {
            key: lib.id + '/' + node.id,
            className: 'mif-node',
            draggable: !isFrozen(lib),
            onDragStart: isFrozen(lib) ? undefined : dragStart(lib, node),
            'data-dim': hit ? '0' : '1',
            onClick: () => setSelected({ lib, node }),
            title: node.summary || node.id,
          },
          h('span', { className: 'mif-sal', style: { width: size, height: size, background: lib.color || '#2F6BFF' } }),
          h('span', { className: 'mif-title-t' }, node.title || node.id),
          h('span', { className: 'mif-meta' }, [node.layer, 'S' + sal, node.size ? node.size + 'B' : ''].filter(Boolean).join(' · ')),
        )
      }

      // ── 折叠区块 + 拖拽转移 ─────────────────────────────────────────
      const isOpen = (lib) => !collapsed[lib.id]
      const toggleLib = (lib) => setCollapsed({ ...collapsed, [lib.id]: isOpen(lib) })
      const dragStart = (lib, node) => (event) => {
        event.dataTransfer.setData('text/x-fish-page', JSON.stringify({ fromLibrary: lib.id, fromId: node.id }))
        event.dataTransfer.effectAllowed = 'move'
      }
      const dropTo = (toLibrary) => (event) => {
        event.preventDefault()
        event.currentTarget.removeAttribute('data-drop')
        const raw = event.dataTransfer.getData('text/x-fish-page')
        if (!raw) return
        let payload
        try {
          payload = JSON.parse(raw)
        } catch {
          return
        }
        if (!payload || payload.fromLibrary === toLibrary) return
        if (payload.fromLibrary === 'legacy') {
          setMoving('旧库是总库托底，只读，不能搬出')
          window.setTimeout(() => setMoving(''), 2600)
          return
        }
        setMoving(`搬运中：${payload.fromId} → ${toLibrary}…`)
        fetch('heart_in_fish/api/move', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...payload, toLibrary }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!data.ok) throw new Error(data.error || '转移失败')
            setMoving(`已搬到 ${toLibrary}`)
            reload()
            window.setTimeout(() => setMoving(''), 2600)
          })
          .catch((error) => {
            setMoving(String(error.message || error))
            window.setTimeout(() => setMoving(''), 4200)
          })
      }
      const libSection = (lib, meta, body) =>
        h(
          'section',
          { key: lib.id, className: 'mif-olib', 'data-open': isOpen(lib) ? '1' : '0' },
          h(
            'header',
            {
              className: 'mif-olihead',
              style: { cursor: 'pointer' },
              onClick: () => toggleLib(lib),
              onDragOver: (event) => {
                event.preventDefault()
                event.currentTarget.setAttribute('data-drop', '1')
              },
              onDragLeave: (event) => event.currentTarget.removeAttribute('data-drop'),
              onDrop: dropTo(lib.id),
            },
            h('span', { className: 'mif-chevron' }, isOpen(lib) ? '▾' : '▸'),
            h('span', { className: 'mif-dot', style: { background: lib.color || '#2F6BFF' } }),
            h('b', null, lib.name || lib.id),
            h('span', { className: 'mif-meta' }, meta),
            lib.mode === 'readonly'
              ? h('span', { className: 'mif-badge' }, '只读')
              : h('span', { className: 'mif-badge' }, '可拖入'),
          ),
          isOpen(lib) ? h('div', { className: 'mif-olibody' }, body) : null,
        )

      // 家族树：唯一负责「拖动改库」的视图。库标题是投放区，页节点可拖。
      const treeView = h(
        'div',
        { className: 'mif-canvas mif-outline' },
        libraries.map((lib) => {
          const nodes = (lib.nodes || []).filter((n) => n.id !== 'index')
          const hitCount = nodes.filter((n) => match(n.title) || match(n.summary) || match(n.id)).length
          const badge = `${nodes.length} 条${lib.mode === 'readonly' ? ' · 只读' : ' · 可拖入'}`
          const body =
            nodes.length === 0
              ? h('div', { className: 'mif-empty' }, '这个库还是空的')
              : [
                  ...nodes.map((n) => renderNode(lib, n)),
                  q && hitCount === 0 ? h('div', { className: 'mif-empty' }, '没有命中') : null,
                  showCross && (lib.crossEdges || []).length > 0
                    ? h(
                        'div',
                        { className: 'mif-cross' },
                        lib.crossEdges.map((e, i) =>
                          h('div', { key: i }, `↔ ${e.toLibrary} · ${e.via}`),
                        ),
                      )
                    : null,
                ]
          return libSection(lib, badge, body)
        }),
      )

      // 分层视图：只看「权重/优先级」。按 L0→L3 四层横切所有库，行的顺序 = 记忆权重。
      // 这里不提供拖动（搬运属于家族树），行上标注所属库，点开可读原文。
      const LAYER_COLORS = { L0: '#1F2937', L1: '#2F6BFF', L2: '#3FB8A0', L3: '#9AA4B2' }
      const LAYER_META = {
        L0: { name: 'L0 · 常驻层', hint: '每轮都进上下文：身份、约定、库路由' },
        L1: { name: 'L1 · 路由层', hint: '库首页与分组索引，用于定位' },
        L2: { name: 'L2 · 条目层', hint: '具体记忆页，按需展开' },
        L3: { name: 'L3 · 原文层', hint: '长原文、归档素材，最后才读' },
      }
      const layerView = h(
        'div',
        { className: 'mif-canvas mif-outline' },
        ['L0', 'L1', 'L2', 'L3'].map((layer) => {
          const rows = []
          libraries.forEach((lib) => {
            ;(lib.nodes || []).forEach((n) => {
              if (n.id === 'index') return
              if ((n.layer || 'L2') !== layer) return
              if (q && !(match(n.title) || match(n.summary) || match(n.id))) return
              rows.push({ lib, n })
            })
          })
          rows.sort((a, b) => (b.n.weight ?? 0) - (a.n.weight ?? 0) || (a.n.title || '').localeCompare(b.n.title || ''))
          const open = !collapsed[layer]
          const meta = LAYER_META[layer]
          return h(
            'section',
            { key: layer, className: 'mif-olib', 'data-open': open ? '1' : '0' },
            h(
              'header',
              { className: 'mif-olihead', style: { cursor: 'pointer' }, onClick: () => setCollapsed({ ...collapsed, [layer]: open }) },
              h('span', { className: 'mif-chevron' }, open ? '▾' : '▸'),
              h('span', { className: 'mif-dot', style: { background: LAYER_COLORS[layer] } }),
              h('b', null, meta.name),
              h('span', { className: 'mif-meta' }, `${rows.length} 条 · ${meta.hint}`),
            ),
            open
              ? h(
                  'div',
                  { className: 'mif-olibody' },
                  rows.length === 0
                    ? h('div', { className: 'mif-ol-empty' }, '这一层没有内容')
                    : rows.map(({ lib, n }) =>
                        h(
                          'div',
                          {
                            key: lib.id + '/' + n.id,
                            className: 'mif-olrow',
                            role: 'button',
                            tabIndex: 0,
                            onClick: () => openNode({ lib, node: n }),
                            title: n.summary || n.id,
                          },
                          h(
                            'span',
                            { className: 'mif-olt' },
                            h('span', { className: 'mif-oldot', style: { background: lib.color || '#2F6BFF' } }),
                            n.title || n.id,
                          ),
                          h('span', { className: 'mif-ols' }, `${lib.name || lib.id} · ${String(n.summary || n.indexSummary || '').slice(0, 56) || '—'}`),
                          h('span', { className: 'mif-olm' }, `权重 ${n.weight ?? '—'} · S${n.salience ?? '—'} · ${n.type || '—'}`),
                        ),
                      ),
                )
              : null,
          )
        }),
      )

      const submitCreate = () => {
        setCreateMsg('创建中…')
        fetch('heart_in_fish/api/library', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            id: creating.id,
            name: creating.name || creating.id,
            aliases: creating.aliases.split(',').map((s) => s.trim()).filter(Boolean),
            description: creating.description,
            color: creating.color,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!data.ok) throw new Error(data.error || '创建失败')
            setShowCreate(false)
            setCreateMsg('')
            setCreating({ id: '', name: '', aliases: '', description: '', color: '#2F6BFF' })
            reload()
          })
          .catch((error) => setCreateMsg(String(error.message || error)))
      }

      // 索引视图：目录式。每库一块，块内按分组列页，一行一页，点开读原文。
      // 用普通块级流式布局（不套 flex 收缩），避免长列表把区块压扁、重叠。
      const indexView = h(
        'div',
        { className: 'mif-canvas mif-outline' },
        libraries.map((lib) => {
          const nodes = (lib.nodes || []).filter(
            (n) => !q || match(n.title) || match(n.summary) || match(n.indexSummary) || match(n.id),
          )
          const groups = new Map()
          for (const n of nodes) {
            const key = n.id.includes('/') ? n.id.split('/')[0] : '（根）'
            if (!groups.has(key)) groups.set(key, [])
            groups.get(key).push(n)
          }
          // 常用顺序：库首页（根）→ diary → summary → sessions → 其余按字母
          const rank = (k) => (k === '（根）' ? 0 : k === 'diary' ? 1 : k === 'summary' ? 2 : k === 'sessions' ? 3 : 4)
          const groupKeys = [...groups.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
          const body =
            groupKeys.length === 0
              ? h('div', { className: 'mif-ol-empty' }, q ? '没有匹配的页' : '（空库）')
              : groupKeys.map((g) =>
                  h(
                    'div',
                    { key: g, className: 'mif-olgroup' },
                    h('div', { className: 'mif-olgtitle' }, g === '（根）' ? '库首页' : g),
                    groups.get(g).map((n) =>
                      h(
                        'div',
                        {
                          key: n.id,
                          role: 'button',
                          tabIndex: 0,
                          className: 'mif-olrow',
                          draggable: !isFrozen(lib),
                          onDragStart: isFrozen(lib) ? undefined : dragStart(lib, n),
                          onClick: () => openNode({ lib, node: n }),
                          title: `${n.summary || n.id}\n拖动这一行到别的库标题上可以搬过去`,
                        },
                        h('span', { className: 'mif-olt' }, h('span', { className: 'mif-oldot', style: { background: lib.color || '#2F6BFF' } }), n.title || n.id),
                        h('span', { className: 'mif-ols' }, String(n.summary || n.indexSummary || '').slice(0, 70) || '—'),
                        h('span', { className: 'mif-olm' }, `${n.salience ?? '—'} · ${n.type || '—'}`),
                      ),
                    ),
                  ),
                )
          return libSection(lib, `${nodes.length} 页`, body)
        }),
      )

      const side = (() => {
        if (!selected) return null
        const { lib, node } = selected
        const outgoing = (lib.edges || []).filter((e) => e.from === node.id)
        const incoming = (lib.edges || []).filter((e) => e.to === node.id)
        const cross = (lib.crossEdges || []).filter((e) => e.from === node.id)
        return h(
          'div',
          { className: 'mif-side', 'data-open': '1' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('span', { className: 'mif-dot', style: { background: lib.color || '#2F6BFF' } }),
            h('h4', null, node.title || node.id),
            h('button', { className: 'mif-tab', style: { marginLeft: 'auto' }, onClick: () => setSelected(null) }, '×'),
          ),
          h('div', { className: 'mif-summary' }, node.summary || node.indexSummary || '（这页没有写摘要）'),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '库'), h('span', { className: 'mif-v' }, lib.name)),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '层'), h('span', { className: 'mif-v' }, node.layer)),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '热度'), h('span', { className: 'mif-v' }, String(node.salience ?? '—'))),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '最后访问'), h('span', { className: 'mif-v' }, node.lastAccess || '—')),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '大小'), h('span', { className: 'mif-v' }, `${node.size || 0} B`)),
          h('div', { className: 'mif-kv' }, h('span', { className: 'mif-k' }, '路径'), h('span', { className: 'mif-v' }, node.path || node.id)),
          outgoing.length + incoming.length + cross.length > 0 ? h('h4', { style: { marginTop: 14 } }, '关联') : null,
          outgoing.map((e, i) => h('div', { key: 'o' + i, className: 'mif-kv' }, h('span', { className: 'mif-k' }, '→'), h('span', { className: 'mif-v' }, `${e.to} (${e.kind})`))),
          incoming.map((e, i) => h('div', { key: 'i' + i, className: 'mif-kv' }, h('span', { className: 'mif-k' }, '←'), h('span', { className: 'mif-v' }, `${e.from} (${e.kind})`))),
          cross.map((e, i) => h('div', { key: 'c' + i, className: 'mif-kv' }, h('span', { className: 'mif-k' }, '↔'), h('span', { className: 'mif-v' }, `${e.toLibrary} · ${e.via}`))),
        )
      })()

      return h(
        'div',
        { className: 'mif-root mif-hud' },
        h(
          'div',
          { className: 'mif-bar' },
          h(FishIcon, { size: 18 }),
          h('span', { className: 'mif-title' }, 'DS-Portal-memory · 鱼的百川记忆'),
          h('label', { className: 'mif-toggle' },
            h('input', {
              type: 'checkbox',
              checked: settings ? settings.enabled !== false : state ? state.enabled !== false : true,
              onChange: (e) => {
                patchSettings({ enabled: e.target.checked })
                patchState({ enabled: e.target.checked })
              },
            }),
            '记忆开',
          ),
          h('select', {
            className: 'mif-input',
            style: { width: 140 },
            value: (state && state.activeLibrary) || '',
            onChange: (e) => patchState({ activeLibrary: e.target.value }),
            title: '当前记忆库：上下文默认只看这个库，点名别的库才展开',
          }, libraries.map((lib) => h('option', { key: lib.id, value: lib.id }, lib.name || lib.id))),
          h('button', { className: 'mif-tab', 'data-on': view === 'graph' ? '1' : '0', onClick: () => setView('graph') }, '图谱'),
          h('button', { className: 'mif-tab', 'data-on': view === 'tree' ? '1' : '0', onClick: () => setView('tree') }, '家族树'),
          h('button', { className: 'mif-tab', 'data-on': view === 'layer' ? '1' : '0', onClick: () => setView('layer') }, '分层'),

          h('button', { className: 'mif-tab', 'data-on': view === 'index' ? '1' : '0', onClick: () => setView('index') }, '索引'),
          h('button', { className: 'mif-tab', 'data-on': view === 'settings' ? '1' : '0', onClick: () => setView('settings') }, '设置'),
          h('button', { className: 'mif-tab', onClick: () => { setCreateMsg(''); setShowCreate(true) } }, '＋ 新建记忆库'),
          h('label', { className: 'mif-toggle' },
            h('input', { type: 'checkbox', checked: showCross, onChange: (e) => setShowCross(e.target.checked) }),
            '显示跨库关联',
          ),
          h('button', { className: 'mif-tab', onClick: reload }, '重新扫描'),
          h('input', { className: 'mif-input', placeholder: '搜索标题 / 摘要…', value: query, onChange: (e) => setQuery(e.target.value) }),
        ),
        h('div', { className: 'mif-hudstat' },
          h('span', { className: 'live' }, h('i'), 'LINK'),
          h('span', { className: 'sep' }, '·'),
          h('span', null, h('b', null, String(data.stats?.nodes ?? 0)), ' 节点'),
          h('span', { className: 'sep' }, '·'),
          h('span', null, h('b', null, String((data.stats?.edges ?? 0))), ' 关系边'),
          h('span', { className: 'sep' }, '·'),
          h('span', null, h('b', null, String(data.stats?.crossEdges ?? 0)), ' 跨库引用'),
          h('span', { className: 'sep' }, '·'),
          h('span', null, h('b', null, String(data.stats?.libraries ?? 0)), ' 记忆库'),
          moving ? h('span', { style: { marginLeft: 12, color: '#2F6BFF' } }, moving) : null,
          h('span', { className: 'sep' }, '·'),
          h('span', { style: { marginLeft: 'auto', opacity: 0.7 } }, `SYNC ${String(data.generatedAt || '—').replace('T', ' ').slice(0, 19)}`),
        ),
        h('div', { className: 'mif-body' },
          h(ErrorBoundary, null,
            view === 'graph'
              ? h(SvgGraph, { data, showCross, query, onOpen: openNode, onMove: moveNode, moving })
              : view === 'settings'
                ? h(SettingsView, { settings, health, onPatch: patchSettings })
              : view === 'index'
                ? indexView
                : h('div', { className: 'mif-canvas' }, view === 'tree' ? treeView : layerView),
          ),
          side,
          openPage
            ? h('div', { className: 'mif-side', 'data-open': '1' },
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                  h('h4', { style: { margin: 0 } }, openPage.title),
                  h('button', { className: 'mif-tab', style: { marginLeft: 'auto' }, onClick: () => setOpenPage(null) }, '×'),
                ),
                h('div', { className: 'mif-hint' }, openPage.path),
                h('pre', { className: 'mif-pre' }, openPage.text),
              )
            : null,
        ),
        h(
          'div',
          { style: { padding: '6px 14px', fontSize: 11, opacity: 0.5, borderTop: '1px solid rgba(128,128,128,.18)' } },
          `generatedAt ${data.generatedAt || '—'} · ${data.stats?.libraries ?? 0} 库 / ${data.stats?.nodes ?? 0} 页 / ${data.stats?.crossEdges ?? 0} 跨库边`,
        ),
        showCreate
          ? h('div', { className: 'mif-dialog', onClick: (e) => { if (e.target === e.currentTarget) setShowCreate(false) } },
              h('div', { className: 'mif-dialogbox' },
                h('div', { style: { fontWeight: 600, marginBottom: 12 } }, '新建记忆库'),
                h('div', { className: 'mif-field' },
                  h('label', null, '库 id（小写字母/数字/下划线）'),
                  h('input', { value: creating.id, placeholder: 'reading', onChange: (e) => setCreating({ ...creating, id: e.target.value }) }),
                ),
                h('div', { className: 'mif-field' },
                  h('label', null, '显示名'),
                  h('input', { value: creating.name, placeholder: 'Reading', onChange: (e) => setCreating({ ...creating, name: e.target.value }) }),
                ),
                h('div', { className: 'mif-field' },
                  h('label', null, '别名（逗号分隔，用于自动归类）'),
                  h('input', { value: creating.aliases, placeholder: '看书, 读书, reading', onChange: (e) => setCreating({ ...creating, aliases: e.target.value }) }),
                ),
                h('div', { className: 'mif-field' },
                  h('label', null, '一句话说明'),
                  h('input', { value: creating.description, placeholder: '读过的书与笔记', onChange: (e) => setCreating({ ...creating, description: e.target.value }) }),
                ),
                h('div', { className: 'mif-field' },
                  h('label', null, '颜色'),
                  h('input', { type: 'color', value: creating.color, style: { height: 32, padding: 2 }, onChange: (e) => setCreating({ ...creating, color: e.target.value }) }),
                ),
                h('div', { className: 'mif-hint' }, '只会创建目录、index.md 和 catalog 条目；不会动旧记忆。'),
                createMsg ? h('div', { className: 'mif-err', style: { padding: '6px 0' } }, createMsg) : null,
                h('div', { className: 'mif-actions' },
                  h('button', { className: 'mif-tab', onClick: () => setShowCreate(false) }, '取消'),
                  h('button', { className: 'mif-tab mif-primary', onClick: submitCreate, disabled: !creating.id }, '创建'),
                ),
              ),
            )
          : null,
      )
    }

    function mount(ctx) {
      const slots = ctx.slots
      const disposers = []
      disposers.push(
        slots.inject('sidebar.panellist', () =>
          slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 30, label: () => '鱼的百川记忆' },
            FishIcon,
          ),
        ),
      )
      disposers.push(
        slots.inject('main', () =>
          slots.register({ name: 'main', key: PANEL_ID }, FishPanel),
        ),
      )
      return () => {
        for (const dispose of disposers.splice(0)) dispose()
      }
    }

    const inject = ['slots']
    function apply(ctx) {
      ctx.effect(() => mount(ctx), 'memory-in-fish: slots')
    }

    exports.apply = apply
    exports.inject = inject
    // 只给本地冒烟测试用（var/render-smoke.mjs 拿假 React 跑渲染色），不影响宿主
    exports.__dev = { FishPanel, GraphView, SvgGraph, SettingsView, ErrorBoundary }
    return module.exports
  },
})
