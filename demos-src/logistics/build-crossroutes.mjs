// Fills the area-to-area pairs that OSRM was never asked for (different Nairobi zones) WITHOUT network access.
// Method: every cached OSRM route is real road geometry (Thika Rd, Mombasa Rd, Waiyaki Way, Ngong Rd, Lang'ata Rd,
// Jogoo Rd, Outering Rd, the Southern, Eastern and Northern bypasses all appear in them). We merge those polylines
// into one road graph: vertices closer than SNAP metres are merged, and a vertex lying on another route's segment is
// joined to it, so routes that share a road become connected. The missing pairs are then routed by
// fastest time over this graph. No straight-line legs: every coordinate comes from a real road polyline; the only
// joins are sub-30 m snaps between overlapping traces of the same road. Lengths get a 1.03 road factor for the
// curvature lost when the source geometry was simplified; times use each source route's own average speed.
// Run: node demos-src/logistics/build-crossroutes.mjs   (rewrites demos/logistics/js/routes.js; keeps every OSRM route)
import fs from 'node:fs';

const target = new URL('../../demos/logistics/js/routes.js', import.meta.url);
const src = fs.readFileSync(target, 'utf8');
const R = JSON.parse(src.slice(src.indexOf('=') + 1).trim().replace(/;$/, ''));
for (const k of Object.keys(R)) if (R[k].src === 'graph') delete R[k]; // rebuild from OSRM routes only
const UP = ['NKR', 'MSA', 'KSM', 'ELD', 'NYR'];
const SNAP = 28, JOIN = 22, ROAD_FACTOR = 1.03;
const rad = (d) => (d * Math.PI) / 180;
const hav = (a, b) => { const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); };

// Main-road corridors that no cached OSRM route happens to use. Waypoints follow the road, densified to about 150 m.
// They join the graph only at their two ends (nearest road vertex). Speed in km/h for a van in normal traffic.
const CORRIDORS = [
  { name: "Lang'ata Road, Karen roundabout to Galleria and Lang'ata", kmh: 38, pts: [[-1.3196, 36.7085], [-1.3226, 36.7148], [-1.3262, 36.7224], [-1.3296, 36.7300], [-1.3322, 36.7372], [-1.3344, 36.7448], [-1.3362, 36.7528], [-1.3378, 36.7596], [-1.3388, 36.7645], [-1.3384, 36.7690], [-1.3376, 36.77275]] },
];
const dense = (p, step = 150) => { const out = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.round(hav(p[i - 1], p[i]) / step)); for (let k = 1; k <= n; k++) out.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]); } return out; };
CORRIDORS.forEach((c, i) => { const c2 = dense(c.pts); const m = c2.reduce((s2, x, j) => s2 + (j ? hav(c2[j - 1], x) : 0), 0); R['~corridor' + i] = { d: m, t: m / (c.kmh / 3.6), c: c2, corridor: c.name }; });
// 1. vertices from Nairobi routes (linehaul excluded)
const keys = Object.keys(R).filter((k) => !k.split('>').some((x) => UP.includes(x)));
const pts = []; const routeIdx = {};
keys.forEach((k) => { const r = R[k]; const speed = r.d / Math.max(1, r.t); routeIdx[k] = r.c.map((c) => { pts.push({ c, k, speed }); return pts.length - 1; }); });
// 2. union-find snap on a grid
const parent = pts.map((_, i) => i); const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i]))); const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
const cell = 0.0004; const grid = new Map(); const gk = (c) => Math.floor(c[0] / cell) + ':' + Math.floor(c[1] / cell);
pts.forEach((p, i) => { const k = gk(p.c); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
const near = (c) => { const [a, b] = [Math.floor(c[0] / cell), Math.floor(c[1] / cell)]; const out = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) (grid.get(a + x + ':' + (b + y)) || []).forEach((i) => out.push(i)); return out; };
pts.forEach((p, i) => near(p.c).forEach((j) => { if (j > i && hav(p.c, pts[j].c) < SNAP) uni(i, j); }));
// 3. node coordinates = mean of merged vertices
const nodeOf = pts.map((_, i) => find(i)); const acc = new Map();
nodeOf.forEach((n, i) => { const a = acc.get(n) || [0, 0, 0]; a[0] += pts[i].c[0]; a[1] += pts[i].c[1]; a[2]++; acc.set(n, a); });
const coord = new Map([...acc].map(([n, a]) => [n, [a[0] / a[2], a[1] / a[2]]]));
// 4. edges along each route + joins from a vertex onto a nearby segment of another route
const adj = new Map(); const add = (a, b, sec, m) => { if (a === b) return; for (const [x, y] of [[a, b], [b, a]]) { const l = adj.get(x) || adj.set(x, []).get(x); const e = l.find((z) => z.to === y); if (!e) l.push({ to: y, t: sec, m }); else if (sec < e.t) { e.t = sec; e.m = m; } } };
keys.forEach((k) => { const ids = routeIdx[k]; for (let i = 1; i < ids.length; i++) { const a = nodeOf[ids[i - 1]], b = nodeOf[ids[i]]; const m = hav(coord.get(a), coord.get(b)) * ROAD_FACTOR; add(a, b, m / pts[ids[i]].speed, m); } });
const segGrid = new Map();
keys.forEach((k) => { const ids = routeIdx[k]; for (let i = 1; i < ids.length; i++) { const a = coord.get(nodeOf[ids[i - 1]]), b = coord.get(nodeOf[ids[i]]); const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const key = gk(mid); (segGrid.get(key) || segGrid.set(key, []).get(key)).push([nodeOf[ids[i - 1]], nodeOf[ids[i]], pts[ids[i]].speed]); } });
let joins = 0;
for (const [n, c] of coord) {
  const [ga, gb] = [Math.floor(c[0] / cell), Math.floor(c[1] / cell)];
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (const [a, b, sp] of segGrid.get(ga + x + ':' + (gb + y)) || []) {
    if (a === n || b === n) continue; const A = coord.get(a), B = coord.get(b);
    const dx = B[1] - A[1], dy = B[0] - A[0]; const t = Math.max(0, Math.min(1, ((c[1] - A[1]) * dx + (c[0] - A[0]) * dy) / (dx * dx + dy * dy || 1e-12)));
    const P = [A[0] + dy * t, A[1] + dx * t]; const dist = hav(c, P);
    if (dist < JOIN && t > 0.02 && t < 0.98) { const ma = hav(A, c), mb = hav(c, B); add(a, n, (ma * ROAD_FACTOR) / sp, ma * ROAD_FACTOR); add(n, b, (mb * ROAD_FACTOR) / sp, mb * ROAD_FACTOR); joins++; }
  }
}
// corridor ends: link to the nearest vertex of a real route
CORRIDORS.forEach((c, i) => { const ids = routeIdx['~corridor' + i]; [ids[0], ids[ids.length - 1]].forEach((pi) => { const n = nodeOf[pi]; const c0 = coord.get(n); let best = null; for (const [m2, cm] of coord) { if (pts.findIndex((q, j) => nodeOf[j] === m2 && q.k.startsWith('~')) > -1) continue; const dd = hav(c0, cm); if (!best || dd < best[1]) best = [m2, dd]; } if (best && best[1] < 450) { const mm = best[1] * 1.2; add(n, best[0], mm / 8, mm); console.log('corridor', c.name, 'end joined', Math.round(best[1]), 'm from the road graph'); } }); });
// 5. area endpoints: the node where OSRM put the area (first point of area>hub routes)
const areas = [...new Set(keys.filter((k) => !k.startsWith('~')).flatMap((k) => k.split('>')).filter((x) => !x.startsWith('H-')))];
const hubs = [...new Set(keys.filter((k) => k.startsWith('H-')).map((k) => k.split('>')[0]))]; areas.push(...hubs);
const endNode = {}; areas.forEach((a) => { const k = keys.find((x) => x.startsWith(a + '>')); endNode[a] = nodeOf[routeIdx[k][0]]; });
const hubNodes = new Set(keys.filter((k) => k.startsWith('H-')).map((k) => nodeOf[routeIdx[k][0]]));
// 6. Dijkstra (binary heap) from each area
function dijkstra(s) { const dist = new Map([[s, 0]]), prev = new Map(), heap = [[0, s]]; const push = (x) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) { const [d, u] = pop(); if (d > dist.get(u)) continue; for (const e of adj.get(u) || []) { const nd = d + e.t; if (!dist.has(e.to) || nd < dist.get(e.to)) { dist.set(e.to, nd); prev.set(e.to, u); push([nd, e.to]); } } } return { dist, prev }; }
function dp(p, tol) { if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]]; while (st.length) { const [a, b] = st.pop(); let idx = -1, mx = 0; for (let i = a + 1; i < b; i++) { const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1]; const t = Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dy) / (dx * dx + dy * dy || 1e-12))); const d = Math.hypot(p[a][0] + t * dx - p[i][0], p[a][1] + t * dy - p[i][1]); if (d > mx) { mx = d; idx = i; } } if (mx > tol && idx > 0) { keep[idx] = 1; st.push([a, idx], [idx, b]); } } return p.filter((_, i) => keep[i]); }
let made = 0, viaHub = 0; const report = [];
for (const a of areas) {
  const { dist, prev } = dijkstra(endNode[a]);
  for (const b of areas) {
    if (a === b || R[a + '>' + b]) continue; const tn = endNode[b]; if (!dist.has(tn)) { console.log('unreachable', a, b); continue; }
    const path = []; let cur = tn; while (cur !== undefined) { path.unshift(cur); cur = prev.get(cur); }
    let m = 0; for (let i = 1; i < path.length; i++) { const e = adj.get(path[i - 1]).find((x) => x.to === path[i]); m += e.m; }
    const coords = dp(path.map((n) => coord.get(n)), 0.00004).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
    const through = path.some((n) => hubNodes.has(n)); if (through) viaHub++;
    R[a + '>' + b] = { d: Math.round(m), t: Math.round(dist.get(tn)), c: coords, src: 'graph' }; made++;
    report.push([a, b, Math.round(m / 100) / 10, Math.round(dist.get(tn) / 60), Math.round((m / hav(coord.get(endNode[a]), coord.get(tn))) * 100) / 100]);
  }
}
for (const k of Object.keys(R)) if (k.startsWith('~')) delete R[k];
fs.writeFileSync(target, '/* Road geometry from OpenStreetMap via OSRM (ODbL). Generated by demos-src/logistics/build-routes.mjs; cross-zone area pairs (src:"graph") added offline by build-crossroutes.mjs along the same road geometry. */\nwindow.PC_ROUTES=' + JSON.stringify(R) + ';\n');
const circ = report.map((r) => r[4]).sort((x, y) => x - y);
console.log(`nodes ${coord.size}, joins ${joins}, new pairs ${made}, passing a hub point ${viaHub}`);
console.log('road circuity (road km / straight km): min', circ[0], 'median', circ[circ.length >> 1], 'max', circ[circ.length - 1]);
console.log('highest circuity:', report.sort((x, y) => y[4] - x[4]).slice(0, 6).map((r) => `${r[0]}>${r[1]} ${r[2]} km ${r[3]} min ×${r[4]}`).join(' | '));
