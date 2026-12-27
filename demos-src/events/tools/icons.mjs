// Adds Lucide icons (ISC licence) to a core/icons.js. Usage: node icons.mjs <icons.js> name name ...
import fs from 'fs';
const [file, ...names] = process.argv.slice(2);
const dir = '/home/claude/pentarch-systems/demos-src/erp/node_modules/lucide-static/icons/';
const w = {}; new Function('window', fs.readFileSync(file, 'utf8'))(w);
for (const n of names) { const svg = fs.readFileSync(dir + n + '.svg', 'utf8'); w.ICONS[n] = svg.replace(/[\s\S]*?>\s*/, '').replace(/<svg[\s\S]*?>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim(); }
fs.writeFileSync(file, '/* Icons: Lucide (ISC licence), stroke set */\nwindow.ICONS=' + JSON.stringify(w.ICONS) + ';\n');
console.log(Object.keys(w.ICONS).length, 'icons');
