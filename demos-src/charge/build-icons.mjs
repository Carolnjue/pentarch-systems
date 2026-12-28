// Builds an inline SVG symbol sprite (js/icons.js) from lucide-static (ISC licence).
// Usage: node build-icons.mjs <lucide-icons-dir> <out-file> name1 name2 ...
import fs from 'node:fs';
import path from 'node:path';
const [dir, out, ...names] = process.argv.slice(2);
let syms = '';
const missing = [];
for (const n of names) {
  const f = path.join(dir, n + '.svg');
  if (!fs.existsSync(f)) { missing.push(n); continue; }
  const svg = fs.readFileSync(f, 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
  syms += `<symbol id="i-${n}" viewBox="0 0 24 24">${inner}</symbol>`;
}
fs.writeFileSync(out, `/* Icons: Lucide (ISC licence) */\n(function(){var d=document.createElement('div');d.style.display='none';d.innerHTML='<svg xmlns="http://www.w3.org/2000/svg">${syms.replace(/'/g, "\\'")}</svg>';document.addEventListener('DOMContentLoaded',function(){document.body.prepend(d)});})();\n`);
if (missing.length) console.log('missing:', missing.join(' '));
console.log('icons', names.length - missing.length);
