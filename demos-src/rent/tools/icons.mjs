// Builds core/icons.js from lucide-static (ISC) with only the icons the product uses.
// Usage: node tools/icons.mjs <product dir>
import fs from 'node:fs'; import path from 'node:path';
const dir = path.resolve(process.argv[2]); const lib = '/home/claude/pentarch-systems/demos-src/erp/node_modules/lucide-static/icons';
const names = new Set(['x','check','search','menu','moon','sun','circle-help','circle-check','circle-x','triangle-alert','info','chevron-left','chevron-right','chevron-down','navigation','hash','rotate-ccw','trash-2','message-circle','message-square','plus','printer','download']);
for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.js')) continue; const s = fs.readFileSync(path.join(dir, f), 'utf8'); for (const m of s.matchAll(/ic\(\s*'([a-z0-9-]+)'/g)) names.add(m[1]); for (const m of s.matchAll(/icon:\s*'([a-z0-9-]+)'/g)) names.add(m[1]); }
const out = {}; const miss = [];
for (const n of names) { const p = path.join(lib, n + '.svg'); if (!fs.existsSync(p)) { miss.push(n); continue; } out[n] = fs.readFileSync(p, 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim(); }
fs.writeFileSync(path.join(dir, 'core/icons.js'), '/* lucide-static icons (ISC licence), subset */\nwindow.ICONS=' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length + ' icons' + (miss.length ? '; missing: ' + miss.join(',') : ''));
