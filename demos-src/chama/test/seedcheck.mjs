// Runs the sample data generator in Node and checks that the books balance.
import fs from 'node:fs'; import vm from 'node:vm';
const ctx = { window: {}, console, Date, Math };
ctx.window.window = ctx.window; vm.createContext(ctx);
const kit = `var K = window.K = {}; K.rng = (seed = 7) => { let s = seed >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = (arr) => arr[Math.floor(r() * arr.length)]; r.chance = (p) => r() < p; return r; }; K.masker = () => { let n = 100; return () => '07\u2022\u2022 \u2022\u2022\u2022 ' + (n++); }; K.num = (n) => String(n); K.fill = (t) => t; K.date = (t) => String(t);`;
vm.runInContext(kit, ctx); vm.runInContext(fs.readFileSync(new URL('../engine.js', import.meta.url), 'utf8'), ctx); vm.runInContext('var ChamaEngine = window.ChamaEngine;', ctx);
vm.runInContext(fs.readFileSync(new URL('../seed.js', import.meta.url), 'utf8'), ctx);
const d = vm.runInContext('window.CHAMA_SEED()', ctx); const E = ctx.window.ChamaEngine;
let bad = 0; E.checks(d).forEach(([n, ok, det]) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, det); });
console.log('journal', d.journal.length, 'loans', d.loans.length, 'cash', E.CASH.map((c) => E.bal(d, c)), 'savings', -E.bal(d, '2000'));
E.CASH.forEach((c) => { if (E.bal(d, c) < 0) { bad++; console.log('FAIL negative cash', c); } });
process.exit(bad ? 1 : 0);
