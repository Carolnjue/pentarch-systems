// Builds the solar demos: copies the shared kit and each demo's source into demos/<slug>/.
// Usage: node demos-src/solar-shared/build.mjs [slug ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const all = ['solar-design', 'solar-monitor', 'solar-field', 'solar-payg', 'solar-irrigation'];
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : all;

const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const cpDir = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) { const s = path.join(a, f); if (fs.statSync(s).isDirectory()) cpDir(s, path.join(b, f)); else cp(s, path.join(b, f)); } };

for (const slug of slugs) {
  const src = path.join(root, 'demos-src', slug);
  const out = path.join(root, 'demos', slug);
  if (!fs.existsSync(src)) { console.log('skip', slug); continue; }
  const A = path.join(out, 'assets');
  cpDir(path.join(here, 'fonts'), path.join(A, 'fonts'));
  cp(path.join(here, 'kit.css'), path.join(A, 'css', 'kit.css'));
  for (const f of ['core.js', 'icons.js', 'solar-data.js']) cp(path.join(here, f), path.join(A, 'js', f));
  const vend = ['chart.umd.min.js', 'exceljs.min.js', 'kenya.js', 'leaflet.js', 'leaflet.css'];
  for (const f of vend) cp(path.join(here, 'vendor', f), path.join(A, 'vendor', f));
  cpDir(path.join(here, 'vendor', 'images'), path.join(A, 'vendor', 'images'));
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f);
    if (fs.statSync(s).isDirectory()) continue;
    if (f === 'app.js' || f === 'app.css') cp(s, path.join(A, f.endsWith('.js') ? 'js' : 'css', f));
    else cp(s, path.join(out, f));
  }
  console.log('built', slug);
}
