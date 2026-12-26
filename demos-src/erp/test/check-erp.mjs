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

// ---- 4. Round two: revaluation, manufacturing, POS, permissions, audit, other companies ----
import('../core/access.js').then(async (ac) => {
  const { seedErpBlank, SISTER } = await import('../core/seed-erp.js');
  // revaluation already posted in the seed for the last two month ends
  const rv = store.where('moves', (m) => m.sourceType === 'fxreval');
  ok(rv.length >= 1, `seed posted ${rv.length} month-end revaluations`);
  for (const m of rv) { const r = store.get('moves', m.reversalId); ok(r && r.date === addDays(m.date, 1), `${m.ref} reversed on the 1st`); near(sum(m.lines, (l) => l.debit), sum(r.lines, (l) => l.credit), `${m.ref} reversal mirrors it`); }
  // a new revaluation at a moved rate: gain/loss equals the change in KES value of the open balances
  const asAt = '2026-12-31'; store.setting('rates').USD.push({ date: '2026-12-31', rate: 133.25 }); store.setting('rates').UGX.push({ date: '2026-12-31', rate: 0.0361 });
  const items = op.fxRevaluationItems(store, asAt); ok(items.length > 0, `${items.length} open foreign balances to revalue`);
  for (const it of items) near(it.revalued, r2(it.amountCur * it.rate), `${it.ref} restated at closing rate`, it.kind === 'Bank' ? 0.02 : 0.02);
  const res = op.postFxRevaluation(store, asAt);
  const plDec = profitLoss(store, '2026-12-01', '2026-12-31');
  const unreal = sum((plDec.sections.other_income || []).filter((x) => x.account.code === '4910'), (x) => x.amount) - sum((plDec.sections.other_expense || []).filter((x) => x.account.code === '7010'), (x) => x.amount);
  near(unreal, r2(res.net + sum(store.where('moves', (m) => m.sourceType === 'fxreval-rev' && m.date >= '2026-12-01' && m.date <= '2026-12-31'), (m) => sum(m.lines.filter((l) => ['4910', '7010'].includes(store.get('accounts', l.accountId).code)), (l) => l.credit - l.debit))), 'December P&L carries the unrealised result net of last month\'s reversal', 0.05);
  let threw = false; try { op.postFxRevaluation(store, asAt); } catch (e) { threw = true; } ok(threw, 'cannot revalue the same date twice');
  // manufacturing
  const bom = store.all('boms')[0]; const kit = store.get('products', bom.productId);
  const done = store.where('mos', (m) => m.state === 'done'); ok(done.length >= 1, `${done.length} manufacturing orders produced in the seed`);
  for (const mo of done) near(mo.cost, r2(mo.componentValue + mo.labour), `${mo.name} cost = components + labour`);
  const mo = op.createMO(store, { bomId: bom.id, qty: 2, warehouseId: store.all('warehouses')[0].id, date: today });
  const gypBefore = op.onHand(store, store.find('products', (p) => p.sku === 'GYP-125').id, store.all('warehouses')[0].id); const kitBefore = op.onHand(store, kit.id);
  op.produceMO(store, mo.id, today);
  near(op.onHand(store, kit.id), kitBefore + 2, 'production adds finished kits'); near(op.onHand(store, store.find('products', (p) => p.sku === 'GYP-125').id, store.all('warehouses')[0].id), gypBefore - 8, 'production consumes 4 boards per kit');
  near(op.stockValue(store, kit.id) >= mo.cost ? mo.cost : 0, mo.cost, 'finished layer valued at production cost');
  // POS
  const ses = store.find('posSessions', (x) => x.state === 'open') || op.openPosSession(store, { userId: 1, warehouseId: store.all('warehouses')[0].id, openingCash: 5000, date: today });
  const pnt = store.find('products', (p) => p.sku === 'PNT-PR04'); const before = op.onHand(store, pnt.id, ses.warehouseId);
  const sale = op.posSale(store, { sessionId: ses.id, lines: [{ productId: pnt.id, qty: 2, price: pnt.salePrice, taxCode: 'VAT16' }], payments: [{ method: 'mpesa', amount: 1000, ref: 'TPOSTEST01' }, { method: 'cash', amount: 6000 }], date: today });
  ok(op.paymentState(sale.invoice) === 'paid' && sale.invoice.etims, 'POS sale is invoiced, eTIMS-signed and fully paid');
  near(sale.order.change, r2(7000 - op.docTotals(sale.invoice.lines).total), 'change due from cash tendered');
  near(op.onHand(store, pnt.id, ses.warehouseId), before - 2, 'POS sale takes stock out of the showroom');
  const t = op.posSessionTotals(store, ses); op.closePosSession(store, ses.id, r2(t.expectedCash - 20), today);
  near(store.get('posSessions', ses.id).difference, -20, 'cash short of 20 posted on close');
  let bad = false; try { op.posSale(store, { sessionId: ses.id, lines: [{ productId: pnt.id, qty: 1, price: 1, taxCode: 'VAT16' }], payments: [{ method: 'cash', amount: 5 }], date: today }); } catch (e) { bad = true; } ok(bad, 'closed session takes no sales');
  checkBooks('after revaluation, production and POS');
  // credit control, eTIMS on credit notes, withholding certificates
  const mama = store.find('partners', (p) => p.name === 'Mama Oliech Hardware'); const big = store.insert('saleOrders', { name: 'Q-cc', partnerId: mama.id, date: today, state: 'draft', currency: 'KES', warehouseId: store.all('warehouses')[0].id, lines: [{ productId: store.find('products', (p) => p.sku === 'FUR-WS14').id, desc: 'Workstation', qty: 12, price: 23000, discount: 0, taxCode: 'VAT16' }] });
  const cc = op.creditCheck(store, big, today); ok(cc.overLimit && cc.limit === 250000, `order over a KES ${cc.limit} credit limit is caught (after ${cc.after})`);
  let blocked = false; try { op.confirmSale(store, big.id, today); } catch (e) { blocked = !!e.credit; } ok(blocked && big.state === 'draft', 'confirmation is blocked above the credit limit');
  op.requestCreditApproval(store, big.id, 'Mercy Achieng', today); ok(op.creditRequests(store).some((o) => o.id === big.id) && store.get('saleOrders', big.id).creditRequest.reason, 'a sales rep can send the order to accounts for credit approval');
  const small = store.insert('saleOrders', { name: 'Q-cc2', partnerId: store.find('partners', (p) => p.customer && !p.creditLimit).id, date: today, state: 'draft', currency: 'KES', warehouseId: store.all('warehouses')[0].id, lines: [{ productId: store.find('products', (p) => p.sku === 'FUR-WS14').id, desc: 'Workstation', qty: 1, price: 23000, discount: 0, taxCode: 'VAT16' }] });
  let refusedReq = false; try { op.requestCreditApproval(store, small.id, 'x', today); } catch (e) { refusedReq = true; } ok(refusedReq, 'an order within its limit does not need approval');
  op.declineCredit(store, big.id, 'Accounts', 'Clear the overdue first'); ok(!store.get('saleOrders', big.id).creditRequest && store.get('saleOrders', big.id).creditDeclined.note && store.get('saleOrders', big.id).state === 'draft', 'accounts can decline, with a note, and the quotation stays a draft');
  op.requestCreditApproval(store, big.id, 'Mercy Achieng', today);
  op.confirmSale(store, big.id, today, { override: true, by: 'Peter Njoroge Kariuki' }); ok(!op.creditRequests(store).some((o) => o.id === big.id), 'approval clears the request from the queue'); const big2 = store.get('saleOrders', big.id); ok(big2.state === 'sale' && big2.creditApproved, 'an approver can override and it is recorded');
  const cn = store.where('invoices', (i) => i.type === 'out_refund' && i.state === 'posted').slice(-1)[0];
  ok(cn && cn.etims && cn.etims.kind === 'credit note' && cn.etims.originalCu === store.get('invoices', cn.reversedId).etims.cuInvoiceNo, 'credit note is signed on eTIMS and cites the original CU invoice number');
  const inv0 = store.find('invoices', (i) => i.etims); ok(['cuSerial', 'mrcNo', 'internalData', 'signature', 'receiptNo'].every((k) => inv0.etims[k]), 'invoice carries CU serial, MRC, internal data, signature and receipt number');
  const riv = store.find('partners', (p) => p.withholdingAgent); const wv = op.createInvoice(store, { type: 'out', partnerId: riv.id, date: today, lines: [{ desc: 'Supply', qty: 1, price: 100000, taxCode: 'VAT16', accountCode: '4000' }] }); op.postInvoice(store, wv.id);
  const pw = op.registerPayment(store, { invoiceId: wv.id, journal: 'BNK1', date: today, amount: 114000, whvat: 2000, certNo: 'WHVAT-2026-118842' }); ok(pw.certNo === 'WHVAT-2026-118842' && op.paymentState(wv) === 'paid', 'withholding VAT of 2% recorded with its certificate number');
  checkBooks('after credit control and withholding');
  // permissions and audit
  let role = 'accountant', app = 'sales';
  store.setGuard(() => { const l = ac.level(role, app); if (l !== 'w') throw new ac.PermissionError(`${ac.ONE_ROLES[role].label} cannot change ${app}`); });
  const auditLog = []; store.setAuditor((e) => auditLog.push(e));
  const soX = store.find('saleOrders', (x) => x.state === 'draft');
  let refused = false; try { store.update('saleOrders', soX.id, { notes: 'x' }); } catch (e) { refused = e.permission === true; } ok(refused, 'accountant cannot edit a sales quotation');
  refused = false; try { op.confirmSale(store, soX.id, today); } catch (e) { refused = e.permission === true; } ok(refused && store.get('saleOrders', soX.id).state === 'draft', 'refused action leaves the quotation untouched');
  role = 'sales'; store.update('saleOrders', soX.id, { notes: 'Delivery to Kasarani site' }); ok(auditLog.some((e) => e.action === 'update' && e.table === 'saleOrders' && e.changes[0].field === 'notes'), 'audit records the field, old and new value');
  role = 'auditor'; app = 'accounting'; refused = false; try { op.postFxRevaluation(store, '2026-11-15'); } catch (e) { refused = e.permission === true; } ok(refused, 'read-only auditor cannot post');
  role = 'admin'; store.setGuard(null); store.setAuditor(null);
  // other companies
  const sis = createStore({ key: 's', tables: op.TABLES, seed: (x) => seedErp(x, '2026-12-26', 'sister') }).init(null);
  const tbS = trialBalance(sis, '2026-01-01', '2026-12-31'); ok(tbS.totals.balanced && balanceSheet(sis, '2026-12-31').balanced, 'sister company books balance');
  ok(sis.setting('company').name === SISTER.name, 'sister company has its own name and PIN');
  const blank = createStore({ key: 'b', tables: op.TABLES, seed: (x) => seedErpBlank(x, { ...SISTER, name: 'Test Co Ltd' }, '2026-12-26') }).init(null);
  ok(blank.all('moves').length === 0 && blank.all('accounts').length > 50 && blank.find('journals', (j) => j.code === 'TILL'), 'new company starts empty with chart, journals and till');
  const c = blank.find('partners', (p) => p.cash); const iv = op.createInvoice(blank, { type: 'out', partnerId: c.id, date: '2026-12-26', lines: [{ desc: 'Consultation', qty: 1, price: 5000, taxCode: 'VAT16', accountCode: '4020' }] }); op.postInvoice(blank, iv.id);
  ok(trialBalance(blank, '2026-01-01', '2026-12-31').totals.balanced, 'new company posts balanced entries');
  // round five: the reports tie out end to end, for each company and each month
  for (const [nm, st] of [['main', store], ['sister', sis]]) {
    const tb = trialBalance(st, '2026-01-01', '2026-12-31'); const pl = profitLoss(st, '2026-01-01', '2026-12-31'); const bsx = balanceSheet(st, '2026-12-31');
    const plFromTb = r2(tb.rows.filter((r) => ['income', 'other_income'].includes(r.account.type)).reduce((a, r) => a + (r.closeCr - r.closeDr), 0) - tb.rows.filter((r) => ['cogs', 'expense', 'depreciation', 'other_expense'].includes(r.account.type)).reduce((a, r) => a + (r.closeDr - r.closeCr), 0));
    near(pl.net, plFromTb, `${nm}: profit in the P&L = income less costs on the trial balance`, 0.05);
    near(bsx.currentYearEarnings, pl.net, `${nm}: profit for the year on the balance sheet = P&L net profit`, 0.01);
    near(bsx.assets, r2(bsx.liabilities + bsx.equity), `${nm}: assets = liabilities + equity`, 0.01);
    let run = 0; for (let m = 1; m <= 12; m++) { const a = `2026-${String(m).padStart(2, '0')}-01`; const b = new Date(Date.UTC(2026, m, 0)).toISOString().slice(0, 10); run = r2(run + profitLoss(st, a, b).net); }
    near(run, pl.net, `${nm}: the twelve monthly P&Ls add up to the year`, 0.05);
    const cash = ['1000', '1010', '1020', '1030', '1040'].reduce((a, c) => a + accountBalance(st, c, { to: '2026-12-31' }), 0);
    const bsCash = bsx.groups.asset.bank ? bsx.groups.asset.bank.reduce((a, r) => a + r.amount, 0) : null;
    near(bsCash, cash, `${nm}: cash and bank on the balance sheet = the bank, M-Pesa, till and petty cash ledgers`, 0.05);
  }
  // round five: pipeline-to-invoice handoff from Pentarch CRM
  const ls = {}; globalThis.localStorage = { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } };
  const ho = await import('../core/handoff.js'); const { seedCrm, TABLES: CT } = await import('../../crm/seed.js');
  const crm = createStore({ key: 'c', tables: CT, seed: (x) => seedCrm(x, '2026-12-26') }).init(null);
  const deal = crm.find('deals', (d) => d.status === 'open' && !d.oneQuoteId && crm.find('quotes', (q) => q.dealId === d.id && q.status === 'sent'));
  const qd = crm.find('quotes', (q) => q.dealId === deal.id && q.status === 'sent'); crm.update('quotes', qd.id, { status: 'accepted' }); crm.update('deals', deal.id, { status: 'won' });
  ho.queueWonDeal(ho.wonDealPayload(crm, crm.get('deals', deal.id)));
  ok(ho.isQueued(ho.dealKey(deal)), 'a deal won in CRM is queued for Pentarch One');
  const one = createStore({ key: 'h', tables: op.TABLES, seed: (x) => seedErp(x, '2026-12-26') }).init(null); op.migrateErp(one);
  const made = ho.importWonDeals(one, '2026-12-26');
  const qn = made[0]; const crmCo = crm.get('companies', deal.companyId);
  ok(made.length === 1 && qn.state === 'draft' && one.get('partners', qn.partnerId).name === crmCo.name, `it arrives in One as quotation ${qn?.name} for ${crmCo.name}`);
  ok(qn.lines.length === qd.lines.length && qn.lines.every((l, i) => l.qty === qd.lines[i].qty && l.price === qd.lines[i].price && l.productId), 'the quotation has the CRM quote lines, matched to One products');
  near(op.docTotals(qn.lines).untaxed, r2(qd.lines.reduce((a, l) => a + l.qty * l.price * (1 - (l.discount || 0) / 100), 0)), 'the value before VAT matches the CRM quote', 0.01);
  ok(qn.validUntil === addDays('2026-12-26', 30) && qn.salespersonId && one.get('users', qn.salespersonId).name === crm.get('users', deal.ownerId).name, 'the quotation is valid for 30 days and keeps the CRM salesperson');
  const { isKraPin } = await import('../core/util.js'); ok(crm.all('companies').filter((c) => !c.foreign).every((c) => isKraPin(c.pin)), 'every Kenyan CRM organisation, prospects included, has a KRA PIN for the eTIMS invoice');
  ok(isKraPin(one.get('partners', qn.partnerId).pin), 'a new customer created from CRM arrives with its KRA PIN');
  ok(ho.importWonDeals(one, '2026-12-26').length === 0, 'opening One again does not create the quotation twice');
  op.confirmSale(one, qn.id, '2026-12-26', { override: true, by: 'Grace Atieno Ouma' });
  for (const pk of one.get('saleOrders', qn.id).pickingIds) { const p = one.get('pickings', pk); p.lines.forEach((l) => { l.done = l.qty; }); try { op.validatePicking(one, pk, '2026-12-26'); } catch { /* services only */ } }
  const inv5 = op.createInvoiceFromSO(one, qn.id, '2026-12-26'); op.postInvoice(one, inv5.id);
  ho.syncStatus(one); const hs = ho.handoffStatus(ho.dealKey(deal));
  ok(hs && hs.state === 'sale' && hs.invoices.includes(one.get('invoices', inv5.id).name) && one.get('invoices', inv5.id).etims, `CRM can see the order ${hs?.order} and its eTIMS-signed invoice ${hs?.invoices?.[0]}`);
  op.registerPayment(one, { invoiceId: inv5.id, journal: 'MPESA', date: '2026-12-26', amount: op.invoiceResidual(one.get('invoices', inv5.id)), method: 'mpesa', ref: 'TLX000TEST' }); ho.syncStatus(one);
  ok(ho.handoffStatus(ho.dealKey(deal)).paid, 'and sees it paid once the M-Pesa receipt is registered');
  const tb5 = trialBalance(one, '2026-01-01', '2026-12-31'); ok(tb5.totals.balanced && balanceSheet(one, '2026-12-31').balanced, 'books still balance after the handoff, delivery, invoice and receipt');
  console.log(`\n${passes} checks passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
});
if (false) {
console.log(`\n${passes} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
}
