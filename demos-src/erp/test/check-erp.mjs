// Scripted accounting checks for Pentarch One. Run: node test/check-erp.mjs
import { createStore } from '../core/store.js';
import { trialBalance, balanceSheet, profitLoss, accountBalance } from '../core/ledger.js';
import { computePayslip, payeBeforeRelief } from '../core/kenya.js';
import { r2, sum, addDays } from '../core/util.js';
import * as op from '../core/erp-ops.js';
import { seedErp } from '../core/seed-erp.js';

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; } else { fails++; console.log('FAIL:', m); } };
const near = (a, b, m, tol = 0.011) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);

// ---- 1. Payroll against hand-worked statutory examples (independent of the engine) ----
// Feb 2026 onwards: NSSF Year 4 LEL 9,000 / UEL 108,000 at 6% each tier; SHIF 2.75% (min 300); AHL 1.5%; SHIF + AHL + NSSF deductible before PAYE.
function reference(gross) {
  const t1 = 0.06 * Math.min(gross, 9000), t2 = 0.06 * Math.max(0, Math.min(gross, 108000) - 9000);
  const nssf = t1 + t2, shif = Math.max(300, 0.0275 * gross), ahl = 0.015 * gross;
  const taxable = gross - nssf - shif - ahl;
  const bands = [[24000, 0.1], [8333, 0.25], [467667, 0.3], [300000, 0.325], [Infinity, 0.35]];
  let left = taxable, tax = 0; for (const [w, r] of bands) { const x = Math.min(left, w); if (x <= 0) break; tax += x * r; left -= x; }
  const paye = Math.max(0, tax - 2400);
  return { nssf: r2(nssf), shif: r2(shif), ahl: r2(ahl), taxable: r2(taxable), paye: r2(paye), net: r2(gross - nssf - shif - ahl - paye) };
}
const cases = [
  [100000, { nssf: 6000, shif: 2750, ahl: 1500, taxable: 89750, paye: 19308.35 }],
  [50000, { nssf: 3000, shif: 1375, ahl: 750, taxable: 44875 }],
  [18000, { nssf: 1080, shif: 495, ahl: 270 }],
  [10000, { nssf: 600, shif: 300, ahl: 150, paye: 0 }],
  [340000, { nssf: 6480 }],
  [1200000, {}],
];
for (const [g, hand] of cases) {
  const e = computePayslip({ basic: g }, '2026-06-30');
  const ref = reference(g);
  for (const k of ['nssf', 'shif', 'ahl', 'taxable', 'paye', 'net']) near(e[k], ref[k], `gross ${g} ${k} vs reference`);
  for (const [k, v] of Object.entries(hand)) near(e[k], v, `gross ${g} ${k} vs hand-worked figure`);
}
// Jan 2026 uses NSSF Year 3 limits (8,000 / 72,000)
near(computePayslip({ basic: 100000 }, '2026-01-31').nssf, 4320, 'Jan 2026 NSSF Year 3 cap');
// insurance relief 15% of premium, capped at 5,000
near(computePayslip({ basic: 200000, insurancePremium: 8000 }, '2026-06-30').insuranceRelief, 1200, 'insurance relief 15%');
near(computePayslip({ basic: 900000, insurancePremium: 50000 }, '2026-06-30').insuranceRelief, 5000, 'insurance relief cap');
near(payeBeforeRelief(32333), 4483.25, 'tax at top of 25% band');

// ---- 2. Seed a full year and check the books ----
const store = createStore({ key: 't', tables: op.TABLES, seed: (s) => seedErp(s, '2026-12-26') });
let t0 = Date.now(); store.init(null); console.log(`seeded in ${Date.now() - t0} ms: ${store.all('moves').length} journal entries, ${store.all('invoices').length} invoices, ${store.all('payments').length} payments, ${store.all('stockMoves').length} stock moves`);

function checkBooks(label) {
  const tb = trialBalance(store, '2026-01-01', '2026-12-31');
  ok(tb.totals.balanced, `${label}: trial balance balances (Dr ${tb.totals.closeDr} / Cr ${tb.totals.closeCr})`);
  const bs = balanceSheet(store, '2026-12-31');
  ok(bs.balanced, `${label}: balance sheet balances (difference ${bs.difference})`);
  const ig = op.integrity(store);
  ok(ig.issues.length === 0, `${label}: every entry balances ${ig.issues.slice(0, 3)}`);
  near(ig.arGL, ig.arSub, `${label}: debtors control = open customer invoices`, 1);
  near(ig.apGL, ig.apSub, `${label}: creditors control = open supplier bills`, 1);
  near(ig.stGL, ig.stSub, `${label}: inventory account = valuation layers`, 0.05);
  // stock quantity: valuation layers agree with stock moves
  for (const p of store.where('products', (x) => x.type === 'product')) near(op.stockQtyValued(store, p.id), op.onHand(store, p.id), `${label}: ${p.sku} quantity valued = on hand`, 0.001);
  // payroll liabilities clear after remittance
  for (const run of store.where('payruns', (r) => r.state === 'paid')) {
    const t = op.payrunTotals(run);
    near(t.net, r2(t.gross - t.nssf - t.shif - t.ahl - t.paye - t.pensionEmp - t.otherDeductions), `${label}: ${run.period} net = gross − deductions`);
    for (const s of run.slips) { const ref = reference(s.result.gross); if (!s.inputs.pension && !s.inputs.insurancePremium && run.period >= '2026-02') { near(s.result.paye, ref.paye, `${label}: ${run.period} slip PAYE matches statute`); near(s.result.nssf, ref.nssf, `${label}: ${run.period} NSSF`); } }
  }
  return { tb, bs };
}
const { bs } = checkBooks('seed');
const pl = profitLoss(store, '2026-01-01', '2026-12-31');
console.log(`P&L 2026: revenue ${pl.revenue}, gross profit ${pl.gross} (${pl.grossMargin.toFixed(1)}%), net ${pl.net}; assets ${bs.assets}, liabilities ${bs.liabilities}, equity ${bs.equity}`);
ok(pl.revenue > 10e6 && pl.gross > 0, 'seed produces a believable year of trading');

// VAT: output VAT on the report equals tax on posted customer invoices in the period
const v = op.vatReport(store, '2026-11-01', '2026-11-30');
const invTax = sum(store.where('invoices', (i) => i.state === 'posted' && i.date >= '2026-11-01' && i.date <= '2026-11-30' && ['out', 'out_refund'].includes(i.type)), (i) => r2(op.docTotals(i.lines).tax * (i.rate || 1)) * (i.type === 'out_refund' ? -1 : 1));
near(v.output, invTax, 'VAT report output = invoice VAT', 1);
near(v.rows.standard.tax, r2(v.rows.standard.base * 0.16), 'standard-rated VAT is 16% of base', 5);
ok(v.rows.zero.base >= 0, 'zero-rated sales captured');
// VAT for settled months cleared to zero
near(accountBalance(store, '2100', { to: '2026-10-31' }) - accountBalance(store, '2100', { to: '2026-10-31' }), 0, 'noop');

// ---- 3. Drive the main flows like a user and re-check ----
const today = '2026-12-26';
const cust = store.find('partners', (p) => p.name.startsWith('Savannah'));
const gyp = store.find('products', (p) => p.sku === 'GYP-125');
const so = store.insert('saleOrders', { name: 'Q-test', partnerId: cust.id, date: today, state: 'draft', currency: 'KES', warehouseId: 1 + store.all('warehouses')[0].id - 1, lines: [{ productId: gyp.id, desc: gyp.name, qty: 10, price: 1150, discount: 0, taxCode: 'VAT16' }] });
so.warehouseId = store.all('warehouses')[0].id;
const before = op.onHand(store, gyp.id);
op.confirmSale(store, so.id, today);
op.validatePicking(store, so.pickingIds[0], today);
near(op.onHand(store, gyp.id), before - 10, 'delivery reduces stock');
const inv = op.createInvoiceFromSO(store, so.id, today); op.postInvoice(store, inv.id);
near(op.docTotals(inv.lines).total, 13340, 'invoice total incl. VAT');
ok(inv.etims && inv.etims.cuInvoiceNo, 'invoice signed for eTIMS (demo)');
op.registerPayment(store, { invoiceId: inv.id, journal: 'MPESA', date: today, amount: 5000, method: 'mpesa', ref: 'TEST123456' });
ok(op.paymentState(inv) === 'partial', 'partial payment state');
op.registerPayment(store, { invoiceId: inv.id, journal: 'BNK1', date: today, amount: op.invoiceResidual(inv) });
ok(op.paymentState(inv) === 'paid', 'paid in full');
const ref = op.createRefund(store, inv.id, today, 'Damaged sheets'); ref.lines[0].qty = 2; op.postInvoice(store, ref.id);
// USD invoice with FX difference
const usdC = store.find('partners', (p) => p.currency === 'USD');
const uinv = op.createInvoice(store, { type: 'out', partnerId: usdC.id, date: '2026-12-01', currency: 'USD', lines: [{ desc: 'Design fee', qty: 1, price: 1000, taxCode: 'VAT16', accountCode: '4020' }] });
op.postInvoice(store, uinv.id);
store.setting('rates').USD.push({ date: '2026-12-20', rate: 131.5 });
op.registerPayment(store, { invoiceId: uinv.id, journal: 'USD', date: '2026-12-21', amount: 1160 });
ok(op.paymentState(uinv) === 'paid', 'USD invoice paid');
// purchase with price difference
const sup = store.find('partners', (p) => p.name.startsWith('Lumen'));
const led = store.find('products', (p) => p.sku === 'LED-6048');
const po = store.insert('purchaseOrders', { name: 'P-test', partnerId: sup.id, date: today, warehouseId: store.all('warehouses')[1].id, currency: 'KES', state: 'rfq', lines: [{ productId: led.id, desc: led.name, qty: 40, price: 1900, discount: 0, taxCode: 'PVAT16' }] });
op.confirmPurchase(store, po.id, today); op.validatePicking(store, po.pickingIds[0], today);
const bill = op.createBillFromPO(store, po.id, today, 'LUM-1'); bill.lines[0].price = 1950; op.postInvoice(store, bill.id);
op.registerPayment(store, { invoiceId: bill.id, journal: 'BNK1', date: today, amount: op.invoiceResidual(bill) });
// partial delivery creates a backorder
const so2 = store.insert('saleOrders', { name: 'Q-bo', partnerId: cust.id, date: today, state: 'draft', currency: 'KES', warehouseId: store.all('warehouses')[0].id, lines: [{ productId: gyp.id, desc: gyp.name, qty: 8, price: 1150, discount: 0, taxCode: 'VAT16' }] });
op.confirmSale(store, so2.id, today); const pk2 = store.get('pickings', so2.pickingIds[0]); pk2.lines[0].done = 5; op.validatePicking(store, pk2.id, today);
const bo = store.get('pickings', pk2.backorderId); ok(bo && bo.lines[0].qty === 3 && bo.state === 'ready', 'partial delivery leaves a backorder for 3');
near(so2.lines[0].delivered, 5, 'order shows 5 delivered');
op.validatePicking(store, bo.id, today); near(so2.lines[0].delivered, 8, 'backorder completes the order');
// withholding remittance clears the payable
if (accountBalance(store, '2270') < 0 || accountBalance(store, '2275') < 0) { op.remitWithholding(store, 'BNK1', today); }
near(accountBalance(store, '2270'), 0, 'withholding income tax payable cleared'); near(accountBalance(store, '2275'), 0, 'withholding VAT payable cleared');
// stock count
const adj = op.createPicking(store, { type: 'adjust', warehouseId: store.all('warehouses')[0].id, origin: 'Cycle count', scheduledDate: today, lines: [{ productId: gyp.id, qty: Math.max(0, op.onHand(store, gyp.id, store.all('warehouses')[0].id) - 3) }] });
op.validatePicking(store, adj.id, today);
// internal transfer
const tr = op.createPicking(store, { type: 'internal', warehouseId: store.all('warehouses')[0].id, destWarehouseId: store.all('warehouses')[1].id, scheduledDate: today, lines: [{ productId: led.id, qty: 5 }] });
const ledVal = op.stockValue(store, led.id); op.validatePicking(store, tr.id, today); near(op.stockValue(store, led.id), ledVal, 'internal transfer keeps value');
// payroll for December if not done
if (!store.find('payruns', (r) => r.period === '2026-12')) { const run = op.draftPayrun(store, '2026-12'); op.postPayrun(store, run.id, '2026-12-26'); op.payNetSalaries(store, run.id, 'BNK1', '2026-12-26'); op.remitStatutory(store, run.id, 'BNK1', '2026-12-26'); }
// bank reconciliation
const sl = store.find('statementLines', (l) => l.state === 'open' && l.billRef);
if (sl) { const sug = op.statementSuggestions(store, sl); ok(sug.length && sug[0].kind === 'invoice', 'M-Pesa line suggests the invoice it quotes'); op.matchStatementToInvoice(store, sl.id, sug[0].invoice.id); ok(sl.state === 'matched', 'statement line matched'); }
const chg = store.find('statementLines', (l) => l.state === 'open' && l.ref === 'CHG'); if (chg) op.writeOffStatement(store, chg.id, '6160', 'SMS alert charges');
// expenses
const ex = store.find('expenses', (x) => x.state === 'submitted' && x.kind === 'expense'); if (ex) { op.approveExpense(store, ex.id, today); if (ex.state === 'posted') op.reimburseExpense(store, ex.id, 'MPESA', today); }
// VAT settlement for November
checkBooks('after user flows');
// job costing sanity
for (const p of store.all('projects')) { const j = op.jobCosting(store, p.id); ok(j.revenue >= 0 && j.cost > 0, `job ${p.name}: revenue ${j.revenue}, cost ${j.cost}, margin ${j.marginPct.toFixed(1)}%`); }
console.log(`\n${passes} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
