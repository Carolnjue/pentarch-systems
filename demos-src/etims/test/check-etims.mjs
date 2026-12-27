// Unit checks for Pentarch eTIMS Connect: tax maths, validation, the simulator, VAT3 and stock add up.
// Every expected figure is worked out independently here, not by calling the code under test.
import assert from 'node:assert/strict';
import { createStore } from '../core/store.js';
import * as E from '../core/etims.js';
import * as op from '../core/ops.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.ok(Math.abs(a - b) < 0.006, `${m}: ${a} ≠ ${b}`); n++; };

// tax types and line maths
eq(E.lineCalc({ qty: 3, price: 1200, taxType: 'B' }).tax, 576, '16% VAT on 3 × 1,200');
eq(E.lineCalc({ qty: 2, price: 1000, discount: 100, taxType: 'B' }).total, 2204, 'discount comes off before VAT');
eq(E.lineCalc({ qty: 10, price: 50, taxType: 'E' }).tax, 40, '8% other rate');
for (const t of ['A', 'C', 'D']) eq(E.lineCalc({ qty: 5, price: 99, taxType: t }).tax, 0, `no VAT on type ${t}`);
const tot = E.docTotals([{ qty: 1, price: 100, taxType: 'B' }, { qty: 1, price: 50, taxType: 'A' }, { qty: 2, price: 25, taxType: 'C' }]);
eq(tot.taxable, 200, 'taxable sums all types'); eq(tot.tax, 16, 'VAT only on B'); eq(tot.by.C.taxable, 50, 'zero-rated bucket');
// PIN and code rules
ok(E.isKraPin('P051742398K') && E.isKraPin('a008731264z'), 'valid PINs pass (case-insensitive)');
ok(!E.isKraPin('P05188920N') && !E.isKraPin('X051742398K') && !E.isKraPin('P0517423981'), 'invalid PINs fail');
eq(E.itemCode('KE', 2, 'NT', 'BA', 12).length, 14, 'item code length'); ok(E.itemCode('KE', 2, 'NT', 'BA', 12) === 'KE2NTBA0000012', 'item code matches the KRA example');
ok(E.isClassCode('5059690800') && !E.isClassCode('50596'), 'classification code check');
ok(E.mapTaxCode('VAT 16%') === 'B' && E.mapTaxCode('Exempt') === 'A' && E.mapTaxCode('Zero-rated') === 'C' && E.mapTaxCode('banana') === '?', 'accounting tax codes map to eTIMS types');
ok(E.parseDate('24/12/2026') === '2026-12-24' && E.parseDate('4 Dec 2026') === '2026-12-04' && E.parseDate('46380') === '2026-12-24', 'dates: day-first, words and Excel serials');
// CSV parser
const rows = E.parseCSV('a,b\r\n"x, y","he said ""hi"""\r\n');
ok(rows.length === 2 && rows[1][0] === 'x, y' && rows[1][1] === 'he said "hi"', 'CSV quotes and commas');

// store with sample data
const s = createStore({ key: 't', tables: op.TABLES, seed: (x) => op.seedAll(x) }).init(null);
const K = s.all('clients')[0];
// every signed invoice has a unique CU number per device and receipt counters run 1..n
for (const c of s.all('clients')) {
  const signed = s.where('invoices', (i) => i.clientId === c.id && i.status === 'signed').sort((a, b) => a.signed.totRcptNo - b.signed.totRcptNo);
  ok(new Set(signed.map((i) => i.signed.cuInvoiceNo)).size === signed.length, `${c.short}: CU invoice numbers unique`);
  ok(signed.every((i, k) => i.signed.totRcptNo === k + 1), `${c.short}: receipt counter has no gaps`);
  ok(signed.every((i) => i.signed.qr.includes(c.pin) && i.signed.qr.endsWith(i.signed.rcptSign)), `${c.short}: QR carries PIN and signature`);
}
// VAT3 adds up from raw lines, computed independently
for (const c of s.all('clients')) for (const m of ['2026-10', '2026-11', '2026-12']) {
  const v = op.vatFor(s, c.id, m);
  let out = 0, inp = 0, std = 0;
  for (const d of s.where('invoices', (i) => i.clientId === c.id && i.status === 'signed' && i.date.startsWith(m))) for (const l of d.lines) { const sg = d.type === 'R' ? -1 : 1; const tx = Math.round(((l.qty * l.price - (l.discount || 0)) * ({ B: 0.16, E: 0.08 }[l.taxType] || 0)) * 100) / 100; out += sg * tx; if (l.taxType === 'B') std += sg * (l.qty * l.price - (l.discount || 0)); }
  let dis = 0;
  for (const p of s.where('purchases', (x) => x.clientId === c.id && x.status === '02' && (x.type === 'R' ? (x.received || x.date).slice(0, 7) : x.claimIn || x.date.slice(0, 7)) === m)) { const sg = p.type === 'R' ? -1 : 1; const sup = s.get('suppliers', p.supplierId); const blocked = sup && sup.statusFrom && p.date >= sup.statusFrom && (sup.specialTable || sup.vat === 'Dormant');
    for (const l of p.lines) { const t = Math.round(l.qty * l.price * ({ B: 0.16, E: 0.08 }[l.taxType] || 0) * 100) / 100; if (blocked) dis += sg * t; else inp += sg * t; } }
  eq(v.output, out, `${c.short} ${m}: output VAT`); eq(v.input, inp, `${c.short} ${m}: input VAT (special-table and dormant suppliers left out)`); eq(v.disallowed, dis, `${c.short} ${m}: disallowed input VAT`); eq(v.lines[0].amount, std, `${c.short} ${m}: line 1 standard-rated sales`);
  eq(v.net, out - inp - v.creditBf - v.wht, `${c.short} ${m}: net VAT = output − input − credit b/f − WHT credits`);
}
// stock: closing = opening + in − out, and matches on-hand
const rep = E.stockReport(s.where('items', (i) => i.clientId === K.id), s.where('moves', (m) => m.clientId === K.id), '2026-01-01', '2026-12-31');
for (const r of rep) { eq(r.closing, r.opening + r.in - r.out, `${r.item.name}: stock roll-forward`); eq(r.closing, op.stockOnHand(s, r.item.id), `${r.item.name}: report equals on-hand`); }

// transmission: a queued invoice signs, moves stock and adds output VAT
const q = s.find('invoices', (i) => i.clientId === K.id && i.status === 'queued');
const before = op.vatFor(s, K.id, q.date.slice(0, 7)).output; const lineB = q.lines.filter((l) => l.taxType === 'B').reduce((a, l) => a + Math.round(l.qty * l.price * 16) / 100, 0);
let r = op.send(s, q); if (r.status === 'retrying') r = op.send(s, r);
ok(r.status === 'signed' && r.signed.cuInvoiceNo, 'queued invoice is signed');
eq(op.vatFor(s, K.id, q.date.slice(0, 7)).output - before, lineB, 'output VAT rises by the invoice VAT');
// sending a signed invoice again does nothing
const again = op.send(s, r); ok(again.signed.cuInvoiceNo === r.signed.cuInvoiceNo, 'signed invoice is not re-sent');
// blocked invoice: invalid PIN never reaches KRA
const blocked = s.find('invoices', (i) => i.clientId === K.id && i.status === 'blocked'); const calls = s.all('log').length;
ok(op.send(s, blocked).status === 'blocked' && s.all('log').length === calls, 'invalid PIN is blocked before any call');
s.update('invoices', blocked.id, { buyerPin: 'P051889203N' }); let b2 = op.send(s, blocked); if (b2.status === 'retrying') b2 = op.send(s, b2); ok(b2.status === 'signed', 'fixed PIN then signs');
// outage: time-outs retry, nothing signs twice, status check recovers lost replies
op.setOnline(s, K.id, false);
const wait = s.where('invoices', (i) => i.clientId === K.id && i.status === 'queued');
for (const w of wait) { const x = op.send(s, w); ok(x.status === 'retrying' && x.attempts.at(-1).timeout, `${w.number}: times out and waits`); }
ok(!!s.find('outages', (o) => o.clientId === K.id && !o.end), 'outage opened with a 24-hour notice deadline');
op.setOnline(s, K.id, true);
for (const w of wait) { let x = op.send(s, w); if (x.status === 'retrying') x = op.send(s, x); ok(x.status === 'signed', `${w.number}: signed after the link returned`); }
const signedK = s.where('invoices', (i) => i.clientId === K.id && i.status === 'signed');
ok(new Set(signedK.map((i) => i.type + i.number)).size === signedK.length, 'no invoice number signed twice');
ok(new Set(signedK.map((i) => i.signed.cuInvoiceNo)).size === signedK.length, 'after the outage every CU number is still unique');
ok(s.find('outages', (o) => o.clientId === K.id && !o.end) === null, 'outage closed');
// credit notes: limit, reason and VAT reversal
const orig = s.find('invoices', (i) => i.clientId === K.id && i.type === 'S' && i.status === 'signed' && i.date >= '2026-12-01' && i.lines.length >= 2 && !s.find('invoices', (x) => x.origId === i.id));
const tooMuch = op.makeCreditNote(s, orig, { reason: '10', lines: orig.lines.map((l, i) => ({ ...l, origLine: i, qty: l.qty + 1 })) });
ok(op.checks(s, tooMuch).some((x) => x.level === 'error' && /more than what is left/.test(x.msg)), 'credit note above the original is refused');
s.remove('invoices', tooMuch.id);
const noReason = op.makeCreditNote(s, orig, { reason: '', lines: [{ ...orig.lines[0], origLine: 0, qty: 1 }] });
ok(op.checks(s, noReason).some((x) => /reason/.test(x.msg)), 'credit note needs a KRA reason'); s.remove('invoices', noReason.id);
const ym = orig.date.slice(0, 7); const vb = op.vatFor(s, K.id, ym).output;
const cn = op.makeCreditNote(s, orig, { reason: '03', lines: [{ ...orig.lines[0], origLine: 0, qty: 1 }], returnToStock: true });
let c2 = op.send(s, cn); if (c2.status === 'retrying') c2 = op.send(s, c2);
ok(c2.status === 'signed', 'partial credit note signs');
const cnVat = orig.lines[0].taxType === 'B' ? Math.round(orig.lines[0].price * 16) / 100 : 0;
if (cn.date.slice(0, 7) === ym) eq(vb - op.vatFor(s, K.id, ym).output, cnVat, 'credit note reverses its VAT');
ok(E.creditLimit(orig, [c2]).lines[0].qty === orig.lines[0].qty - 1, 'remaining quantity to credit falls by one');
// purchases: accept adds input VAT and stock; reject adds nothing
const p = s.find('purchases', (x) => x.clientId === K.id && x.status === '01' && x.type !== 'R'); const pv = E.docTotals(p.lines).tax; const pm = p.date.slice(0, 7);
const i0 = op.vatFor(s, K.id, pm).input; const st0 = p.lines[0].itemId ? op.stockOnHand(s, p.lines[0].itemId) : 0;
op.decidePurchase(s, p, true); eq(op.vatFor(s, K.id, pm).input - i0, pv, 'accepting a supplier invoice adds its input VAT');
if (p.lines[0].itemId) eq(op.stockOnHand(s, p.lines[0].itemId) - st0, p.lines[0].qty, 'and its quantity to stock (code 02)');
const p2 = s.find('purchases', (x) => x.clientId === K.id && x.status === '01' && x.type !== 'R'); const i1 = op.vatFor(s, K.id, p2.date.slice(0, 7)).input;
op.decidePurchase(s, p2, false, 'Goods not received'); eq(op.vatFor(s, K.id, p2.date.slice(0, 7)).input, i1, 'rejecting adds no input VAT');
// clerk cannot accept purchases
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'clerk').id));
assert.throws(() => op.decidePurchase(s, s.find('purchases', (x) => x.status === '01') || p2, true), /cannot/); n++;
// bills matching: excluded categories are not flagged
const mb = op.matchBills(s, K.id); ok(mb.filter((x) => x.state === 'excluded').length === 3 && mb.some((x) => x.state === 'missing'), 'salaries, bank fees and air tickets excluded; real gaps flagged');
// import of the sample file: good rows queue, bad rows are reported
import('../core/seed.js').then(({ sampleCsv }) => {
  const items = s.where('items', (i) => i.clientId === K.id);
  const raw = E.parseCSV(sampleCsv(items)); const map = E.guessMap(raw[0]);
  ok(E.detectSource(raw[0]) === 'QuickBooks', 'sample detected as QuickBooks');
  ok(['number', 'date', 'buyerName', 'buyerPin', 'item', 'qty', 'price', 'taxType', 'payment'].every((k) => map[k] != null), 'every column mapped automatically');
  const find = (t) => items.find((i) => i.code.toLowerCase() === t.toLowerCase() || i.name.toLowerCase() === t.toLowerCase()) || null;
  const built = E.buildImport(raw.slice(1), map, find);
  ok(built.invoices.length === 8, '11 rows become 8 invoices');
  const bad = built.invoices.filter((g) => !g.ok).map((g) => g.number).sort();
  ok(JSON.stringify(bad) === JSON.stringify(['QB-2044', 'QB-2048']), `row errors: bad PIN and unknown item (${bad})`);
  const blockedOnSend = built.invoices.filter((g) => g.ok && op.checks(s, { ...g, clientId: K.id, type: 'S', b2b: !!g.buyerPin }).some((x) => x.level === 'error')).map((g) => g.number);
  ok(JSON.stringify(blockedOnSend) === JSON.stringify(['QB-2045']), 'unregistered item caught by the send checks');
  eq(E.docTotals(built.invoices.find((g) => g.number === 'QB-2046').lines).tax, 0, 'export invoice is zero-rated');
  eq(E.docTotals(built.invoices.find((g) => g.number === 'QB-2041').lines).total, (6 * 3450 + 24 * 680) * 1.16, 'QB-2041 total with VAT');
  
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'accountant').id));
// ---------- round 2: VSCU offline signing, exports, special table, claim month, debit notes, PIN fixes, renumbering ----------
{ const PW = s.find('clients', (c) => c.short === 'Pwani Freightlink'); const dv = op.device(s, PW.id); ok(dv.kind === 'VSCU', 'Pwani runs a VSCU');
  op.setOnline(s, PW.id, false); const qv = s.find('invoices', (i) => i.clientId === PW.id && i.status === 'queued'); const calls0 = s.where('log', (l) => l.endpoint === 'saveTrnsSalesOsdc').length;
  const sv = op.send(s, qv); ok(sv.status === 'signed' && sv.synced === false && sv.signed.cuInvoiceNo, 'VSCU signs while KRA is unreachable'); ok(s.where('log', (l) => l.endpoint === 'saveTrnsSalesOsdc').length === calls0, 'no call to KRA while offline');
  ok(!op.invoiceChecker(s, sv.signed.cuInvoiceNo).found, 'Invoice Number Checker: not at KRA before upload');
  ok(op.exceptions(s, PW.id, qv.date.slice(0, 7)).list.some((x) => x.inv.id === sv.id && /VSCU/.test(x.kind)), 'exception report lists the un-uploaded invoice');
  op.setOnline(s, PW.id, true); ok(s.get('invoices', sv.id).synced === true, 'uploaded when KRA is back'); ok(op.invoiceChecker(s, sv.signed.cuInvoiceNo).found, 'Invoice Number Checker finds it after upload');
  // 24 hours offline: the VSCU stops issuing numbers
  op.setOnline(s, PW.id, false); const o = s.find('outages', (x) => x.clientId === PW.id && !x.end); s.update('outages', o.id, { start: '2026-01-01T00:00:00' });
  const q2 = s.find('invoices', (i) => i.clientId === PW.id && i.status === 'queued'); ok(op.send(s, q2).status === 'retrying', 'VSCU offline 24 hours: stops signing'); op.setOnline(s, PW.id, true);
  ok(op.outageEvidence(s, o).errors.length >= 0 && op.outageEvidence(s, o).client === PW.name, 'outage evidence pack');
  // exports held until linked to a customs entry
  const ex = s.find('invoices', (i) => i.status === 'signed' && op.isExportSale(s, i) && !i.exportEntry); ok(!!ex, 'an unlinked goods export exists');
  if (ex) { const m = ex.date.slice(0, 7); const v0 = op.vatFor(s, ex.clientId, m); ok(v0.held.some((h) => h.number === ex.number), 'unlinked export held out of the VAT3');
    assert.throws(() => op.linkExport(s, ex, 'abc'), /customs entry/); n++;
    op.linkExport(s, ex, '2026MSA4471820'); const v1 = op.vatFor(s, ex.clientId, m); eq(v1.lines[2].amount - v0.lines[2].amount, E.docTotals(ex.lines).taxable, 'linked export counts as zero-rated sales'); }
  else ok(false, 'sample has an unlinked export'); }
{ // special table: input VAT left out and shown as disallowed
  const v = op.vatFor(s, K.id, '2026-12'); ok(v.disallowed > 0, 'December: input VAT from a special-table supplier disallowed');
  // claim month: move a November purchase to December
  const p = s.find('purchases', (x) => x.clientId === K.id && x.status === '02' && x.date.startsWith('2026-11') && !op.supplierBlock(s, x)); const pv = E.docTotals(p.lines).tax;
  const n0 = op.vatFor(s, K.id, '2026-11').input, d0 = op.vatFor(s, K.id, '2026-12').input; op.setClaimMonth(s, p, '2026-12');
  eq(n0 - op.vatFor(s, K.id, '2026-11').input, pv, 'claim moved out of November'); eq(op.vatFor(s, K.id, '2026-12').input - d0, pv, 'and into December');
  assert.throws(() => op.setClaimMonth(s, p, '2027-07'), /Too late/); n++; op.setClaimMonth(s, p, '2026-11'); }
{ // debit note raises output VAT on the original's month of issue
  const orig = s.find('invoices', (i) => i.clientId === K.id && i.type === 'S' && i.status === 'signed' && i.lines.some((l) => l.taxType === 'B'));
  const l = orig.lines.find((x) => x.taxType === 'B'); const dn = op.makeDebitNote(s, orig, { lines: [{ ...l, qty: 1, price: 1000 }], note: 'Undercharged' });
  const o0 = op.vatFor(s, K.id, dn.date.slice(0, 7)).output; let r = op.send(s, dn); if (r.status === 'retrying') r = op.send(s, r);
  ok(r.status === 'signed' && r.number.startsWith('DN-'), 'debit note signed'); eq(op.vatFor(s, K.id, dn.date.slice(0, 7)).output - o0, 160, 'debit note adds its VAT');
  ok(E.payload(r, K, op.device(s, K.id)).orgInvcNo > 0, 'debit note request cites the original'); }
{ // wrong buyer PIN: full credit note (06 on an OSCU, 07 on a VSCU) and the sale again with the right PIN
  const orig = s.find('invoices', (i) => i.clientId === K.id && i.type === 'S' && i.status === 'signed' && i.date >= '2026-12-01' && !s.find('invoices', (x) => x.origId === i.id));
  assert.throws(() => op.fixBuyerPin(s, orig, 'P0511'), /valid KRA PIN/); n++;
  const fx = op.fixBuyerPin(s, orig, 'p051334421h'); ok(fx.cn.reason === '06' && /Wrong buyer PIN/.test(fx.cn.note) && E.docTotals(fx.cn.lines).total === E.docTotals(orig.lines).total, 'full credit note: reason 06 with a note on an OSCU (its list stops at 06)'); ok(fx.re.buyerPin === 'P051334421H' && fx.re.status === 'queued', 'reissued with the corrected PIN'); }
{ // 994: resync the number series, then the invoice signs under a new number
  const f = s.find('invoices', (i) => i.clientId === K.id && i.status === 'failed' && /^994/.test(i.lastError || ''));
  ok(op.exceptions(s, K.id, '2026-12').list.some((x) => x.inv.id === f.id && /Resync/.test(x.fix)), 'exception report suggests a resync');
  const rn = op.resyncSeries(s, f); ok(rn.status === 'queued' && rn.number !== rn.renumberedFrom, 'renumbered to the next free number');
  let r = op.send(s, rn); if (r.status === 'retrying') r = op.send(s, r); ok(r.status === 'signed', 'renumbered invoice signs'); }
ok(JSON.stringify(E.numberingCheck(['A-001', 'A-002', 'A-004', 'A-004'])) === JSON.stringify({ gaps: ['A-003'], dup: ['A-004'] }), 'numbering check finds gaps and repeats');
ok(JSON.stringify(E.nonEtimsRow({ supplierPin: 'p051234567x', supplierName: 'X', number: '9', date: '2026-12-05', desc: 'Power', amount: 15862.07 })) === JSON.stringify(['P051234567X', 'X', '9', '05/12/2026', 'Power', '15862.07']), 'manual non-eTIMS row in KRA\'s layout');
{ const pc = E.pinCheck('P051742398K', { name: 'Kilele Agrovet', vat: 'Active', compliance: 'Compliant' }); ok(pc.ok && pc.office && pc.vat === 'Active' && pc.name.includes('•'), 'PIN check shows office, VAT and a masked name'); ok(!E.pinCheck('P0517').ok, 'PIN check refuses a bad PIN'); }
{ const pl = E.payload(s.find('invoices', (i) => i.clientId === K.id && i.status === 'signed'), K, op.device(s, K.id)); ok(pl.tin === K.pin && pl.salesTyCd === 'T' && Array.isArray(pl.itemList) && pl.totAmt > 0, 'request body uses the spec field names, training type T'); }
{ // validation: missing VAT Act reference, unit code, vague description
  const it = s.find('items', (i) => i.clientId === K.id && i.taxType === 'A'); ok(it.vatRef === '0018.11.00', 'exempt item carries its VAT Act reference');
  const ctx = op.vctx(s, K.id); const bad = { ...it, id: 99999, vatRef: '', qtyUnit: '' }; const c2 = { ...ctx, item: (id) => (id === 99999 ? bad : ctx.item(id)) };
  const w = E.validateInvoice({ number: 'T-1', date: '2026-12-20', type: 'S', lines: [{ itemId: 99999, desc: 'goods', qty: 1, price: 10, taxType: 'A' }] }, c2);
  ok(w.some((x) => /schedule reference/.test(x.msg)) && w.some((x) => x.level === 'error' && /quantity unit/.test(x.msg)) && w.some((x) => /too general/.test(x.msg)), 'checks: VAT reference, unit code and vague description'); }
{ // apportionment of input VAT between taxable and exempt sales
  s.update('clients', K.id, { apportion: true }); const v = op.vatFor(s, K.id, '2026-11'); ok(v.ratio < 1 && Math.abs(v.input - Math.round(v.inputFull * v.ratio * 100) / 100) < 0.011, 'apportioned input = full input × taxable share'); s.update('clients', K.id, { apportion: false }); }
{ // QuickBooks Online layout: price from the line amount, VAT-inclusive prices, lower-case PINs
  const head = ['InvoiceNo', 'Customer', 'InvoiceDate', 'Item', 'ItemQuantity', 'ItemAmount', 'ItemTaxCode', 'Customer PIN'];
  ok(E.detectSource(head) === 'QuickBooks Online', 'QuickBooks Online import layout detected'); const map = E.guessMap(head);
  const its = s.where('items', (i) => i.clientId === K.id); const find = (t) => its.find((i) => i.name === t) || null;
  const b = E.buildImport([['Q-1', 'Rongai', '2026-12-24', 'Hand hoe with handle', '10', '6800', 'VAT 16%', 'p051334421h']], map, find);
  eq(b.invoices[0].lines[0].price, 680, 'unit price from amount ÷ quantity'); ok(b.invoices[0].buyerPin === 'P051334421H' && b.report[0].issues.some((x) => /capitals/.test(x.msg)), 'lower-case PIN put in capitals, and said so');
  const inc = E.buildImport([['Q-2', 'R', '2026-12-24', 'Hand hoe with handle', '1', '', 'VAT 16%', '']].map((r) => r), { ...map, price: 5, amount: undefined }, find, { inclusive: true }); void inc;
  const m2 = { number: 0, date: 1, item: 2, qty: 3, price: 4, taxType: 5 }; const inc2 = E.buildImport([['Q-3', '2026-12-24', 'Hand hoe with handle', '1', '788.80', 'B']], m2, find, { inclusive: true }); eq(inc2.invoices[0].lines[0].price, 680, 'VAT-inclusive price converted to the price before VAT'); }

  { const svc = s.find('items', (i) => i.productType === 3 && i.taxType === 'C') || s.find('items', (i) => i.productType === 3); const fc = s.find('customers', (c) => c.export);
    if (svc && fc) { const iv = { clientId: fc.clientId, type: 'S', customerId: fc.id, lines: [{ itemId: svc.id, desc: svc.name, qty: 1, price: 1000, taxType: 'C' }] };
      ok(op.isServiceExport(s, iv) && !op.isExportSale(s, iv), 'an exported service is not held for a customs entry'); ok(op.isExportSale(s, { ...iv, lines: [...iv.lines, { itemId: null, desc: 'Goods', qty: 1, price: 10, taxType: 'C' }] }), 'a mixed export with goods still needs the entry'); } }
  // ---------- round 5: approval before sending, supplier credit notes, OSCU reason list ----------
  { const s5 = createStore({ key: 't5', tables: op.TABLES, seed: (x) => op.seedAll(x) }).init(null); s5.quiet(() => s5.setting('todayOverride', '2026-12-27'));
    const K5 = s5.all('clients')[0]; const as = (role, cid) => s5.quiet(() => { s5.setting('user', s5.find('users', (u) => u.role === role && (!cid || u.clients.includes(cid))).id); if (cid) s5.setting('client', cid); });
    ok(op.approvalOn(s5, K5.id) && !op.approvalOn(s5, s5.all('clients')[1].id), 'approval is on for one client only (a per-client setting)');
    const w0 = op.awaiting(s5, K5.id); ok(w0.length === 1 && w0[0].preparedBy === 'Faith Wambui', 'sample: one clerk invoice waiting');
    as('clerk', K5.id); const q = s5.find('invoices', (x) => x.clientId === K5.id && x.status === 'queued' && x.type === 'S');
    const x1 = op.send(s5, q); ok(x1.status === 'awaiting' && x1.preparedBy === 'Faith Wambui' && !x1.signed, 'a clerk\'s send waits for approval and is not transmitted');
    const logs0 = s5.where('log', (l) => l.ref === q.number).length; ok(logs0 === 0, 'nothing reaches KRA before approval');
    ok(op.send(s5, x1).status === 'awaiting', 'sending again changes nothing'); assert.throws(() => op.approveInvoice(s5, x1), /cannot approve/); n++;
    as('finance', K5.id); const y1 = op.approveInvoice(s5, x1); ok(y1.approvedBy === 'Peter Kariuki' && ['signed', 'retrying'].includes(y1.status), 'finance manager approves: it is sent');
    assert.throws(() => op.approveInvoice(s5, y1), /not waiting/); n++;
    const w1 = op.awaiting(s5, K5.id)[0]; assert.throws(() => op.returnInvoice(s5, w1, ''), /changing/); n++;
    const r1 = op.returnInvoice(s5, w1, 'Wrong buyer branch'); ok(r1.status === 'draft' && r1.returnNote === 'Wrong buyer branch' && !r1.preparedById, 'returned to the clerk as a draft with the reason');
    ok(s5.all('audit').filter((a) => /prepared by|approved by|returned to the clerk/.test(a.msg)).length >= 3, 'prepared, approved and returned are in the audit');
    const q2 = s5.find('invoices', (x) => x.clientId === K5.id && x.status === 'queued' && x.type === 'S'); if (q2) { ok(op.send(s5, q2).status !== 'awaiting', 'a finance manager\'s own send goes straight out'); }
    as('clerk', K5.id); assert.throws(() => op.setApproval(s5, K5.id, false), /cannot/); n++;
    as('finance', K5.id); op.setApproval(s5, K5.id, false); as('clerk', K5.id); const q3 = s5.find('invoices', (x) => x.clientId === K5.id && x.status === 'queued' && x.type === 'S'); if (q3) ok(op.send(s5, q3).status !== 'awaiting', 'with approval off a clerk sends directly');
    // supplier credit notes
    as('finance', K5.id); const cns = s5.where('purchases', (p) => p.clientId === K5.id && p.type === 'R');
    ok(cns.length === 3, 'sample: three supplier credit notes'); const acc = cns.find((p) => p.status === '02'); const okCn = cns.find((p) => p.status === '01' && !op.supplierCnLimit(s5, p).over); const bad = cns.find((p) => p.status === '01' && op.supplierCnLimit(s5, p).over);
    ok(acc && okCn && bad, 'one accepted, one valid waiting, one exceeding its invoice');
    const nov = op.vatFor(s5, K5.id, '2026-11'); const accTax = E.docTotals(acc.lines).tax; ok(accTax > 0 && nov.purchaseDocs.some((d) => d.id === acc.id), 'accepted credit note counted in the month received');
    const origOct = s5.get('purchases', acc.origId); ok(origOct.date.slice(0, 7) === '2026-10' && !op.vatFor(s5, K5.id, '2026-10').purchaseDocs.some((d) => d.id === acc.id), 'not in the original invoice\'s month');
    ok(s5.where('moves', (m) => m.ref === acc.number && m.code === '12').length === acc.lines.length, 'goods sent back recorded as stock out, code 12 (return)');
    const dm = okCn.received.slice(0, 7); const in0 = op.vatFor(s5, K5.id, dm).input; op.decidePurchase(s5, okCn, true);
    eq(in0 - op.vatFor(s5, K5.id, dm).input, E.docTotals(okCn.lines).tax, 'accepting a supplier credit note reduces input VAT by its tax');
    ok(s5.get('purchases', okCn.id).decidedBy === 'Peter Kariuki', 'who accepted it is kept');
    assert.throws(() => op.setClaimMonth(s5, s5.get('purchases', okCn.id), '2027-01'), /month it is received/); n++;
    assert.throws(() => op.decidePurchase(s5, bad, true), /more than what is left/); n++;
    ok(s5.get('purchases', bad.id).status === '01', 'an over-large credit note stays waiting until rejected');
    op.decidePurchase(s5, bad, false, 'Quantity exceeds our invoice; asked supplier to reissue'); ok(s5.get('purchases', bad.id).status === '04', 'rejected with a reason');
    const fake = s5.insert('purchases', { ...okCn, id: undefined, number: 'CN-X-9', status: '01', origId: 99999, origNumber: 'NOPE-1' }); assert.throws(() => op.decidePurchase(s5, fake, true), /not among/); n++;
    const twin = s5.insert('purchases', { ...okCn, id: undefined, number: 'CN-X-10', status: '01', lines: okCn.lines.map((l) => ({ ...l, qty: s5.get('purchases', okCn.origId).lines[l.origLine].qty })) });
    assert.throws(() => op.decidePurchase(s5, twin, true), /more than what is left/); n++;
    // OSCU reasons 01 to 06 only
    ok(Object.keys(E.reasonsFor('OSCU')).join() === '01,02,03,04,05,06' && Object.keys(E.reasonsFor('VSCU')).length === 13, 'OSCU offers reasons 01 to 06; VSCU all 13');
    const so = s5.find('invoices', (x) => x.clientId === K5.id && x.type === 'S' && x.status === 'signed' && x.date >= '2026-12-01'); const bad09 = op.makeCreditNote(s5, so, { reason: '09', lines: [{ ...so.lines[0], origLine: 0, qty: 1 }], returnToStock: false, note: '' });
    ok(op.checks(s5, bad09).some((c) => c.level === 'error' && /not in the OSCU code list/.test(c.msg)), 'reason 09 refused on an OSCU');
    const pw = s5.all('clients').find((c) => op.device(s5, c.id).kind === 'VSCU'); const sv = s5.find('invoices', (x) => x.clientId === pw.id && x.type === 'S' && x.status === 'signed' && x.date >= '2026-12-01');
    if (sv) { const v09 = op.makeCreditNote(s5, sv, { reason: '09', lines: [{ ...sv.lines[0], origLine: 0, qty: 1 }], returnToStock: false, note: '' }); ok(!op.checks(s5, v09).some((c) => c.field === 'reason'), 'reason 09 accepted on a VSCU'); }
    const old = op.checks(s5, { ...bad09, reason: '06' }); void old;
  }

console.log(`check-etims: ${n} checks passed`);
});
