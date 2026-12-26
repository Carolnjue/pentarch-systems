// Builds demos/farm-* from demos-src. Run: node demos-src/farm-shared/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const src = (...p) => path.join(root, 'demos-src', ...p);
const out = (...p) => path.join(root, 'demos', ...p);
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.cpSync(a, b, { recursive: true }); };
const shared = src('farm-shared');
for (const slug of ['farm-shop', 'farm-ops', 'farm-grow']) {
  const o = out(slug); fs.mkdirSync(o, { recursive: true });
  for (const f of fs.readdirSync(o)) if (f !== 'shots') fs.rmSync(path.join(o, f), { recursive: true, force: true });
  const s = src(slug);
  for (const f of fs.readdirSync(s)) { if (['pages', 'engine', 'README.md'].includes(f)) continue; cp(path.join(s, f), path.join(o, f)); }
  cp(path.join(shared, 'fonts'), path.join(o, 'fonts'));
  cp(path.join(shared, 'img'), path.join(o, 'img'));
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
    if (fs.existsSync(rts)) cp(rts, path.join(o, 'vendor', 'pc-routes.js')); else fs.writeFileSync(path.join(o, 'vendor', 'pc-routes.js'), 'window.PC_ROUTES = window.PC_ROUTES || {};\n');
  }
  if (slug !== 'farm-ops') cp(path.join(shared, 'css', 'site.css'), path.join(o, 'css', 'site.css'));
  else { for (const v of ['leaflet.js', 'leaflet.css', 'exceljs.min.js', 'images']) cp(path.join(shared, 'vendor', v), path.join(o, 'vendor', v)); }
  console.log('built', slug);
}
