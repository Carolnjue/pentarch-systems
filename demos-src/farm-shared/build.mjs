// Builds demos/farm-* from demos-src. Run: node demos-src/farm-shared/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const src = (...p) => path.join(root, 'demos-src', ...p);
const out = (...p) => path.join(root, 'demos', ...p);
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.cpSync(a, b, { recursive: true }); };
const shared = src('farm-shared');
// Courier's road set, thinned for the farm demos: distances and times untouched, polylines simplified
// to about 12 m (Douglas-Peucker) at 4 decimals, which is invisible at city zoom. The shop only routes
// farm-to-hub legs, so it leaves out the area-to-area pairs that delivery rounds in FarmGate use.
function thinRoutes(txt, hubOnly) {
  const m = txt.match(/window\.PC_ROUTES\s*=\s*(\{[\s\S]*\})\s*;?\s*$/); if (!m) return txt;
  const R = JSON.parse(m[1]); const tol = 12 / 111320;
  const dp = (pts) => { if (pts.length < 3) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
    while (st.length) { const [i, j] = st.pop(); const [ax, ay] = pts[i], [bx, by] = pts[j]; let md = 0, mi = -1; const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-18;
      for (let k = i + 1; k < j; k++) { const [px, py] = pts[k]; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); const ex = ax + t * dx - px, ey = ay + t * dy - py; const d = Math.sqrt(ex * ex + ey * ey); if (d > md) { md = d; mi = k; } }
      if (md > tol) { keep[mi] = 1; st.push([i, mi], [mi, j]); } }
    return pts.filter((_, k) => keep[k]); };
  const SHOP = new Set(['H-IND', 'H-CBD', 'westlands', 'karen', 'syokimau', 'MSA', 'NKR', 'KSM', 'jkia', 'icd', 'utawala']);
  if (hubOnly) for (const k of Object.keys(R)) if (R[k].src === 'graph' && !k.split('>').some((n) => SHOP.has(n))) delete R[k];
  for (const k of Object.keys(R)) if (Array.isArray(R[k].c)) R[k].c = dp(R[k].c).map(([a, b]) => [Math.round(a * 1e4) / 1e4, Math.round(b * 1e4) / 1e4]);
  return '/* Road geometry from OpenStreetMap via OSRM (ODbL), from demos/logistics/js/routes.js; polylines thinned for the farm demos. */\nwindow.PC_ROUTES=' + JSON.stringify(R) + ';\n';
}
for (const slug of ['farm-shop', 'farm-ops', 'farm-grow']) {
  const o = out(slug); fs.mkdirSync(o, { recursive: true });
  for (const f of fs.readdirSync(o)) if (f !== 'shots') fs.rmSync(path.join(o, f), { recursive: true, force: true });
  const s = src(slug);
  for (const f of fs.readdirSync(s)) { if (['pages', 'engine', 'README.md'].includes(f)) continue; cp(path.join(s, f), path.join(o, f)); }
  cp(path.join(shared, 'fonts'), path.join(o, 'fonts'));
  cp(path.join(shared, 'js', 'data.js'), path.join(o, 'js', 'data.js'));
  cp(src('farm-ops', 'engine', 'logistics.js'), path.join(o, 'js', 'logistics.js'));
  cp(path.join(shared, 'vendor', 'qrcode.js'), path.join(o, 'vendor', 'qrcode.js'));
  cp(path.join(shared, 'js', 'site.js'), path.join(o, 'js', 'site.js'));
  if (slug !== 'farm-grow') {
    for (const f of ['roads.js', 'exportdocs.js']) cp(path.join(shared, 'js', f), path.join(o, 'js', f));
    for (const v of ['leaflet.js', 'leaflet.css', 'images', 'jspdf.umd.min.js', 'jspdf.plugin.autotable.min.js', 'onest-pdf.js']) cp(path.join(shared, 'vendor', v), path.join(o, 'vendor', v));
    // shared Pentarch Route Engine and Courier's OSM road set (live copies, so their fixes flow through)
    const eng = src('logistics', 'engine', 'pentarch-route-engine.js'); const rts = path.join(root, 'demos', 'logistics', 'js', 'routes.js');
    if (fs.existsSync(eng)) cp(eng, path.join(o, 'js', 'route-engine.js'));
    if (fs.existsSync(rts)) fs.writeFileSync(path.join(o, 'vendor', 'pc-routes.js'), thinRoutes(fs.readFileSync(rts, 'utf8'), slug === 'farm-shop')); else fs.writeFileSync(path.join(o, 'vendor', 'pc-routes.js'), 'window.PC_ROUTES = window.PC_ROUTES || {};\n');
  }
  if (slug !== 'farm-ops') cp(path.join(shared, 'css', 'site.css'), path.join(o, 'css', 'site.css'));
  else { for (const v of ['leaflet.js', 'leaflet.css', 'exceljs.min.js', 'images']) cp(path.join(shared, 'vendor', v), path.join(o, 'vendor', v)); }
  // Images: only those this demo's files reference (farm-ops shows none, apart from its share image).
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === 'vendor' || e.name === 'shots' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]);
  const used = new Set();
  if (slug !== 'farm-ops') for (const f of walk(o).filter((f) => /\.(html|js|css)$/.test(f))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/([a-z0-9-]+)\.(webp|jpg)\b/g)) used.add(m[0]);
  fs.mkdirSync(path.join(o, 'img'), { recursive: true });
  for (const f of fs.readdirSync(path.join(shared, 'img'))) if (used.has(f) || used.has(f.replace(/^t-/, '').replace(/-(400|960)\.webp$/, '.webp')) && slug !== 'farm-ops' || f === 'SOURCES.txt' || ({ 'farm-shop': ['og-shop.jpg', 'og-export.jpg'], 'farm-ops': ['og-ops.jpg'], 'farm-grow': ['og-grow.jpg'] })[slug].includes(f)) cp(path.join(shared, 'img', f), path.join(o, 'img', f));
  // Fonts: keep only the files this demo's CSS loads.
  const css = walk(o).filter((f) => /\.(css|html)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const f of fs.readdirSync(path.join(o, 'fonts'))) if (!css.includes(f)) fs.rmSync(path.join(o, 'fonts', f));
  console.log('built', slug, fs.readdirSync(path.join(o, 'img')).length, 'images');
}
