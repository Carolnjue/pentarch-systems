// Runs the sample data generator in Node and checks that the books balance.
import fs from 'node:fs'; import vm from 'node:vm';
const ctx = { window: {}, console, Date, Math };
ctx.window.window = ctx.window; vm.createContext(ctx);
const kit = `var K = window.K = {}; K.rng = (seed = 7) => { let s = seed >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = (arr) => arr[Math.floor(r() * arr.length)]; r.chance = (p) => r() < p; return r; }; K.masker = () => { let n = 100; return () => '07\u2022\u2022 \u2022\u2022\u2022 ' + (n++); }; K.num = (n) => String(n); K.fill = (t) => t; K.date = (t) => String(t);`;
vm.runInContext(kit, ctx); vm.runInContext(fs.readFileSync(new URL('../engine.js', import.meta.url), 'utf8'), ctx); vm.runInContext('var SaccoEngine = window.SaccoEngine;', ctx);
vm.runInContext(fs.readFileSync(new URL('../seed.js', import.meta.url), 'utf8'), ctx);
const d = vm.runInContext('window.SACCO_SEED()', ctx); const E = ctx.window.SaccoEngine;
let bad = 0; E.checks(d).forEach(([n, ok, det]) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, det); });
console.log('journal', d.journal.length, 'loans', d.loans.length, 'cash', ['1010','1020','1030'].map((c) => E.bal(d, c)), 'deposits', -E.bal(d, '2000'));
['1010','1020','1030'].forEach((c) => { if (E.bal(d, c) < 0) { bad++; console.log('FAIL negative cash', c); } });
const pt = E.provisionTable(d, Date.now()); console.log('classes', pt.by.map((b) => b.cls + ':' + b.count).join(' '), 'provision', pt.required, pt.held);
E.ratios(d).forEach((x) => { console.log(x.ok ? 'ok  ' : 'FAIL', x.l, x.v); if (!x.ok) bad++; });
const ye = E.yearEnd(d, new Date().getFullYear(), d.settings.depRate, d.settings.divRate); console.log('year end', ye.surplusBefore, ye.totalInterest, ye.surplus, ye.reserve, ye.totalDiv, ye.ok); if (!ye.ok) bad++;
console.log('loans by status', JSON.stringify(d.loans.reduce((a, l) => (a[l.status] = (a[l.status] || 0) + 1, a), {})), 'checkoff rows', d.checkoffs.length);
process.exit(bad ? 1 : 0);
