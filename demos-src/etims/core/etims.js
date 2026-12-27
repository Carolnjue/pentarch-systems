// Pentarch eTIMS Connect: rules and calculations (pure, runs in Node and the browser).
// Code tables follow KRA's OSCU/VSCU Specification v2.0 (sections 4.1, 4.3, 4.5, 4.6, 4.8–4.10, 4.16, 4.18).
import { r2, sum } from './util.js';

export const TAX_TYPES = {
  A: { code: 'A', name: 'Exempt', rate: 0, vat3: 'exempt' },
  B: { code: 'B', name: 'Standard-rated 16%', short: '16%', rate: 0.16, vat3: 'standard' },
  C: { code: 'C', name: 'Zero-rated 0%', short: '0%', rate: 0, vat3: 'zero' },
  D: { code: 'D', name: 'Non-VAT', rate: 0, vat3: 'nonvat' },
  E: { code: 'E', name: 'Other rate 8%', short: '8%', rate: 0.08, vat3: 'other' },
};
export const PRODUCT_TYPES = { 1: 'Raw material', 2: 'Finished product', 3: 'Service (no stock)' };
// quantity and packaging unit codes from the spec's code tables (4.6, 4.7); a subset of the full lists
export const QTY_UNITS = { U: 'Pieces / item', KG: 'Kilogram', GRM: 'Gram', LTR: 'Litre', MTR: 'Metre', M2: 'Square metre', TNE: 'Tonne', BG: 'Bag', BX: 'Box', CA: 'Can', DZ: 'Dozen', PR: 'Pair', SET: 'Set', PA: 'Packet' };
export const PKG_UNITS = { NT: 'Net (no packaging)', BG: 'Bag', CT: 'Carton', BQ: 'Bottle', BJ: 'Bucket', DR: 'Drum', RO: 'Roll', BA: 'Barrel', CR: 'Wooden box', BC: 'Bottle crate' };
// VAT Act schedule references for Exempt (A) and Zero-rated (C) items, as KRA's TIMS list codes them (July 2026 list; a selection)
export const VAT_REFS = {
  '0018.11.00': { label: 'Live animals', status: 'Exempt' }, '0151.11.00': { label: 'Fertilisers of Chapter 31', status: 'Exempt' }, '0152.11.00': { label: 'Inputs for fertiliser manufacture', status: 'Exempt' }, '0090.11.00': { label: 'Inputs for pesticide manufacture', status: 'Exempt' },
  '0111.11.00': { label: 'Maize seed', status: 'Exempt' }, '0059.11.00': { label: 'Wheat seed', status: 'Exempt' }, '0021.11.00': { label: 'Unprocessed milk', status: 'Exempt' }, '0019.11.00': { label: 'Meat', status: 'Exempt' }, '0025.11.00': { label: 'Cereals', status: 'Exempt' },
  '0032.11.00': { label: 'Syringes', status: 'Exempt' }, '0039.11.36': { label: 'Human vaccines', status: 'Exempt' }, '0002.21.00': { label: 'Insurance and reinsurance services', status: 'Exempt' }, '0001.21.01': { label: 'Current and savings accounts', status: 'Exempt' },
  '0003.21.01': { label: 'Pre-primary, primary and secondary education', status: 'Exempt' }, '0007.21.00': { label: 'Passenger transport (not international air or charter)', status: 'Exempt' },
  '0001.12.00': { label: 'Exportation of goods', status: 'Zero-rated' }, '0023.22.01': { label: 'Exportation of taxable services', status: 'Zero-rated' }, '0010.22.00': { label: 'Goods in transit', status: 'Zero-rated' }, '0020.22.00': { label: 'Transport of Kenyan goods abroad', status: 'Zero-rated' }, '0013.12.02': { label: 'Ordinary bread', status: 'Zero-rated' },
};
// OSCU specification v2.0 lists reasons 01 to 06 only; the VSCU specification lists 01 to 13
export const OSCU_REASONS = ['01', '02', '03', '04', '05', '06'];
export const reasonsFor = (kind) => Object.fromEntries(Object.entries(REFUND_REASONS).filter(([k]) => kind !== 'OSCU' || OSCU_REASONS.includes(k)));
export const REFUND_REASONS = { '01': 'Missing quantity', '02': 'Missing item', '03': 'Damaged', '04': 'Wasted', '05': 'Raw material shortage', '06': 'Refund', '07': 'Wrong customer PIN', '08': 'Wrong customer name', '09': 'Wrong amount or price', '10': 'Wrong quantity', '11': 'Wrong item(s)', '12': 'Wrong tax type', '13': 'Other reason' };
export const PAYMENT_TYPES = { '01': 'Cash', '02': 'Credit', '03': 'Cash/credit', '04': 'Bank cheque', '05': 'Debit or credit card', '06': 'Mobile money', '07': 'Other' };
export const STOCK_CODES = { '01': 'Import', '02': 'Purchase', '03': 'Return', '04': 'Stock movement in', '05': 'Processing in', '06': 'Adjustment in', '11': 'Sale', '12': 'Return out', '13': 'Stock movement out', '14': 'Processing out', '15': 'Discarding', '16': 'Adjustment out' };
export const RESULT_CODES = {
  '000': 'It is succeeded', '001': 'No search result', '894': 'Unable to connect to the server', '901': 'It is not a valid device', '902': 'This device is installed',
  '910': 'Request parameter error', '911': 'There is no request full text', '921': 'Sales data cannot be received', '922': 'Sales invoice data can be received after receiving the sales data',
  '990': 'Maximum view count exceeded', '994': 'Overlapped data', '999': 'An unknown error occurred',
};
// Purchase transaction progress (OSCU spec)
export const PURCHASE_STATUS = { '01': 'Waiting for approval', '02': 'Approved', '04': 'Cancelled' };
// Expenses KRA excludes from e-invoicing (Tax Procedures Act s.23A; Electronic Tax Invoice Regulations 2024)
export const EXCLUDED = ['Salaries and wages', 'Imports (customs entry)', 'Airline passenger tickets', 'Interest', 'Bank and insurer fees', 'Final withholding tax expenses', 'Non-resident services without a PE'];

// ---------- validators ----------
export const normPin = (p) => String(p || '').trim().toUpperCase();
export const isKraPin = (p) => /^[AP]\d{9}[A-Z]$/.test(normPin(p));
export const pinKind = (p) => (normPin(p)[0] === 'P' ? 'Non-individual' : normPin(p)[0] === 'A' ? 'Individual' : '');
export const isClassCode = (c) => /^\d{8,10}$/.test(String(c || ''));
// KRA item code: country (2) + product type (1) + packaging unit (2) + quantity unit (2–3) + 7-digit sequence, e.g. KE2NTBA0000012
export function itemCode(origin, productType, pkg, qty, seq) { return `${origin}${productType}${pkg}${qty}${String(seq).padStart(7, '0')}`; }
export const isItemCode = (c) => /^[A-Z]{2}[123][A-Z]{2}[A-Z0-9]{1,3}\d{7}$/.test(String(c || ''));

// ---------- totals ----------
export function lineCalc(l) {
  const t = TAX_TYPES[l.taxType] || TAX_TYPES.B;
  const gross = r2((+l.qty || 0) * (+l.price || 0));
  const taxable = r2(gross - (+l.discount || 0));
  const tax = r2(taxable * t.rate);
  return { taxable, tax, total: r2(taxable + tax) };
}
export function docTotals(lines) {
  const by = {}; for (const k of Object.keys(TAX_TYPES)) by[k] = { taxable: 0, tax: 0 };
  for (const l of lines) { const c = lineCalc(l); const k = TAX_TYPES[l.taxType] ? l.taxType : 'B'; by[k].taxable = r2(by[k].taxable + c.taxable); by[k].tax = r2(by[k].tax + c.tax); }
  const taxable = sum(Object.values(by), (x) => x.taxable); const tax = sum(Object.values(by), (x) => x.tax);
  return { by, taxable, tax, total: r2(taxable + tax) };
}

// ---------- validation before transmission ----------
// returns [{level:'error'|'warn', field, msg}]
export function validateInvoice(inv, ctx) {
  const out = [];
  const err = (field, msg) => out.push({ level: 'error', field, msg });
  const warn = (field, msg) => out.push({ level: 'warn', field, msg });
  if (!inv.number) err('number', 'Invoice number is missing.');
  else if (String(inv.number).length > 20) err('number', 'Invoice number is longer than 20 characters.');
  else if (ctx.numberTaken && ctx.numberTaken(inv)) err('number', `Invoice number ${inv.number} is already used in eTIMS for this branch.`);
  if (!inv.date) err('date', 'Invoice date is missing.');
  else if (ctx.today && inv.date > ctx.today) err('date', 'Invoice date is in the future.');
  if (inv.buyerPin) { if (!isKraPin(inv.buyerPin)) err('buyerPin', `Buyer PIN ${inv.buyerPin} is not a valid KRA PIN (a letter A or P, nine digits, a letter).`); }
  else if (inv.b2b) err('buyerPin', 'Buyer PIN is required: the buyer is a business that will claim input VAT.');
  else if ((inv.lines || []).length && inv.lines.every((l) => l.taxType === 'C')) warn('buyerPin', 'Zero-rated sale with no Kenyan buyer PIN: keep the export documents (customs entry, proof of exit) with this invoice.');
  else warn('buyerPin', 'No buyer PIN: KRA records this as a sale to a final consumer. The buyer cannot claim input VAT on it.');
  if (!inv.lines || !inv.lines.length) err('lines', 'The invoice has no lines.');
  (inv.lines || []).forEach((l, i) => {
    const n = `Line ${i + 1}`;
    const item = l.itemId != null && ctx.item ? ctx.item(l.itemId) : null;
    if (!item) err('lines', `${n}: item "${l.desc || l.code || '?'}" is not registered in eTIMS.`);
    else {
      if (!item.registered) err('lines', `${n}: ${item.name} has not been sent to eTIMS yet. You must push the item to eTIMS before the invoice (register it first).`);
      if (!isClassCode(item.classCode)) err('lines', `${n}: ${item.name} has no valid item classification code.`);
      if (!item.qtyUnit || !QTY_UNITS[item.qtyUnit]) err('lines', `${n}: ${item.name} has no quantity unit code; KRA rejects the line as invalid.`);
      if (String(item.code || '').length > 20) err('lines', `${n}: item code ${item.code} is longer than 20 characters.`);
      if ((item.taxType === 'A' || item.taxType === 'C') && !item.vatRef) warn('lines', `${n}: ${item.name} is ${TAX_TYPES[item.taxType].name.toLowerCase()} but has no VAT Act schedule reference.`);
      if (l.taxType && item.taxType && l.taxType !== item.taxType) warn('lines', `${n}: tax type ${l.taxType} differs from the item's registered type ${item.taxType}.`);
      if (item.productType !== 3 && ctx.stockOf) { const s = ctx.stockOf(item.id); if (s - (+l.qty || 0) < 0) warn('lines', `${n}: stock of ${item.name} would go below zero (${s} on hand). KRA may reject the sale.`); }
    }
    if (!(+l.qty > 0)) err('lines', `${n}: quantity must be more than zero.`);
    if (!(+l.price >= 0)) err('lines', `${n}: unit price is not a number.`);
    if (!TAX_TYPES[l.taxType]) err('lines', `${n}: tax type "${l.taxType || ''}" is not A, B, C, D or E.`);
  });
  if ((inv.lines || []).some((l) => /^(goods|items?|services?|misc\w*|sundr\w*|various)$/i.test(String(l.desc || '').trim()))) warn('lines', 'A line description is too general ("goods", "items"): KRA flags poor descriptions during income and expense validation.');
  if (ctx.isExport && ctx.isExport(inv) && !inv.exportEntry) warn('exportEntry', 'Export without a customs entry linked: since May 2026 iTax takes export values from customs data, so this sale is held out of the VAT3 until the entry is linked.');
  if (inv.type === 'D') { const orig = ctx.original && ctx.original(inv); if (!orig) err('origId', 'A debit note must cite a signed original invoice.'); }
  if (inv.type === 'R') {
    const orig = ctx.original && ctx.original(inv);
    if (!orig) err('origId', 'A credit note must cite a signed original invoice.');
    else {
      if (!inv.reason || !REFUND_REASONS[inv.reason]) err('reason', 'Choose a credit note reason.');
      else if (ctx.deviceKind === 'OSCU' && !OSCU_REASONS.includes(inv.reason)) err('reason', `Reason ${inv.reason} (${REFUND_REASONS[inv.reason]}) is not in the OSCU code list, which has 01 to 06: use 06 Refund and say why in the note.`);
      const lim = creditLimit(orig, ctx.creditsFor ? ctx.creditsFor(orig) : []);
      const t = docTotals(inv.lines || []);
      if (t.total - lim.total > 0.005) err('lines', `Credit note total ${t.total.toFixed(2)} is more than what is left to credit on ${orig.number} (${lim.total.toFixed(2)}).`);
      if (ctx.today && plusMonths(orig.date, 6) < ctx.today) err('date', `The original invoice is more than six months old (${orig.date}). VAT Act s.16(1) allows a credit note only within six months, or within 30 days after a court decides a price dispute.`);
    }
  }
  return out;
}
export const plusMonths = (d, n) => { const [y, m, dd] = d.split('-').map(Number); const t = y * 12 + (m - 1) + n; const ny = Math.floor(t / 12), nm = (t % 12) + 1; const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate(); return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(dd, last)).padStart(2, '0')}`; };

// how much of an original invoice is still open to credit, by item line
export function creditLimit(orig, credits) {
  const lines = orig.lines.map((l, i) => { const used = credits.reduce((a, c) => a + (c.lines || []).filter((x) => x.origLine === i).reduce((s, x) => s + (+x.qty || 0), 0), 0); return { i, qty: r2(l.qty - used) }; });
  const credited = sum(credits, (c) => docTotals(c.lines).total);
  return { lines, total: r2(docTotals(orig.lines).total - credited) };
}

// ---------- simulated control unit and KRA sandbox ----------
// Deterministic: the same invoice and attempt number always gives the same answer, so tests can rely on it.
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const sig = (seed, n) => { let h = hash(seed); let s = ''; for (let i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; s += B32[h % 32]; } return s; };

export function initDevice(pin, branch, serial) {
  if (!isKraPin(pin)) return { resultCd: '910', resultMsg: 'Request parameter error: tin', data: null };
  if (!serial) return { resultCd: '910', resultMsg: 'Request parameter error: dvcSrlNo', data: null };
  return { resultCd: '000', resultMsg: RESULT_CODES['000'], data: { sdcId: 'KRACU' + String(hash(pin + serial) % 1e9).padStart(9, '0'), mrcNo: 'MRC' + String(hash(serial) % 1e8).padStart(8, '0'), bhfId: branch || '00', cmcKey: sig(pin + serial, 24) } };
}

// state: { online:boolean, seq:{rcpt,total}, receivedKeys:Set-like array }
// returns { resultCd, resultMsg, data, timeout?, transient? }
export function transmit(inv, device, state, attempt = 1) {
  if (!device || !device.sdcId) return { resultCd: '901', resultMsg: RESULT_CODES['901'] };
  const key = `${device.sdcId}|${inv.type}|${inv.number}`;
  if (!state.online) {
    // During an outage roughly one call in four reaches KRA before the line drops: the sale is signed there but the reply is lost.
    if (hash(key + attempt) % 4 === 0 && !state.received.includes(key)) { state.received.push(key); state.lost = state.lost || {}; state.lost[key] = sign(inv, device, state); }
    return { resultCd: '894', resultMsg: RESULT_CODES['894'], timeout: true };
  }
  if (state.received.includes(key) && !(state.lost && state.lost[key])) return { resultCd: '994', resultMsg: `${RESULT_CODES['994']}: invoice ${inv.number} was already received` };
  if (state.lost && state.lost[key]) { const d = state.lost[key]; delete state.lost[key]; return { resultCd: '000', resultMsg: RESULT_CODES['000'], data: d, recovered: true }; }
  // occasional transient sandbox error on a first attempt (about one in twelve), cleared by a retry
  if (attempt === 1 && hash(key) % 12 === 5) return { resultCd: '921', resultMsg: RESULT_CODES['921'], transient: true };
  state.received.push(key);
  return { resultCd: '000', resultMsg: RESULT_CODES['000'], data: sign(inv, device, state) };
}
function sign(inv, device, state) {
  state.seq.rcpt = (state.seq.rcpt || 0) + 1; state.seq.total = (state.seq.total || 0) + 1;
  const seed = `${device.sdcId}|${inv.number}|${state.seq.total}`;
  return { curRcptNo: state.seq.rcpt, totRcptNo: state.seq.total, intrlData: sig(seed + 'i', 26), rcptSign: sig(seed + 's', 16), sdcDateTime: state.now || '', sdcId: device.sdcId, mrcNo: device.mrcNo, cuInvoiceNo: `${device.sdcId}/${String(state.seq.total).padStart(6, '0')}` };
}
// VSCU: the virtual unit signs on the trader's own server while KRA is unreachable and uploads later.
// It stops issuing receipt numbers once it has been offline for 24 hours (KRA eTIMS FAQ).
export function signLocal(inv, device, state) { const d = sign(inv, device, state); return { ...d, pendingSync: true }; }
export function sync(inv, device, state) { const key = `${device.sdcId}|${inv.type}|${inv.number}`; if (!state.received.includes(key)) state.received.push(key); return { resultCd: '000', resultMsg: 'Uploaded from VSCU to KRA' }; }
export const VSCU_OFFLINE_HOURS = 24;
// the request body for saveTrnsSalesOsdc, with the spec's field names (for the request view)
export function payload(inv, client, device) {
  const t = docTotals(inv.lines || []); const tax = (k) => r2(t.by[k].tax); const tb = (k) => r2(t.by[k].taxable);
  return { tin: client.pin, bhfId: device.bhfId, trdInvcNo: inv.number, invcNo: inv.signed?.totRcptNo ?? null, orgInvcNo: inv.origCu ? Number(String(inv.origCu).split('/')[1]) : 0, custTin: inv.buyerPin || null, custNm: inv.buyerName || null,
    salesTyCd: device.mode === 'training' ? 'T' : 'N', rcptTyCd: inv.type === 'R' ? 'R' : 'S', pmtTyCd: inv.payment || '01', salesSttsCd: '02', cfmDt: (inv.date || '').replace(/-/g, '') + '120000', salesDt: (inv.date || '').replace(/-/g, ''), rfdRsnCd: inv.type === 'R' ? inv.reason : null,
    totItemCnt: (inv.lines || []).length, taxblAmtA: tb('A'), taxblAmtB: tb('B'), taxblAmtC: tb('C'), taxblAmtD: tb('D'), taxblAmtE: tb('E'), taxRtA: 0, taxRtB: 16, taxRtC: 0, taxRtD: 0, taxRtE: 8, taxAmtA: tax('A'), taxAmtB: tax('B'), taxAmtC: tax('C'), taxAmtD: tax('D'), taxAmtE: tax('E'),
    totTaxblAmt: r2(t.taxable), totTaxAmt: r2(t.tax), totAmt: r2(t.total),
    itemList: (inv.lines || []).map((l, i) => { const c = lineCalc(l); return { itemSeq: i + 1, itemCd: l.code || null, itemNm: l.desc, qty: +l.qty, prc: +l.price, splyAmt: r2((+l.qty || 0) * (+l.price || 0)), dcAmt: +l.discount || 0, taxTyCd: l.taxType, taxblAmt: c.taxable, taxAmt: c.tax, totAmt: c.total }; }) };
}
// simulated PIN checker answer (the real one is on iTax and *222#): registered name masked, tax office, VAT, eTIMS and compliance
export function pinCheck(pin, known) {
  const p = normPin(pin); if (!isKraPin(p)) return { ok: false, msg: 'Not a valid KRA PIN format.' };
  const k = known || {}; const h = hash(p);
  const offices = ['Nairobi West', 'Nakuru', 'Thika', 'Mombasa South', 'Eldoret', 'Kisumu'];
  return { ok: true, pin: p, name: k.name ? k.name.replace(/(\w)(\w+)/g, (m, a, b) => a + '•'.repeat(Math.min(4, b.length))) : 'Registered taxpayer', kind: pinKind(p), office: offices[h % offices.length],
    vat: k.vat || (p[0] === 'P' ? 'Active' : 'Not registered'), etims: k.etims !== false, compliance: k.compliance || 'Compliant', checked: true };
}

// a status query used before resending after a time-out, so the same invoice is never sent twice
export function queryStatus(inv, device, state) {
  const key = `${device.sdcId}|${inv.type}|${inv.number}`;
  if (state.lost && state.lost[key]) { const d = state.lost[key]; delete state.lost[key]; return { resultCd: '000', resultMsg: 'Found: received by KRA during the outage', data: d }; }
  return { resultCd: '001', resultMsg: RESULT_CODES['001'] };
}
export const retryDelayMin = (attempt) => Math.min(30, 2 ** Math.max(0, attempt - 1)); // 1, 2, 4, 8, 16, 30 minutes
export function qrUrl(pin, bhf, rcptSign) { return `https://etims-sbx.kra.go.ke/common/link/etims/receipt/indexEtimsReceiptData?Data=${pin}${bhf}${rcptSign}`; }
export function explain(code) {
  return ({
    '894': 'KRA could not be reached. The invoice stays in the queue and is retried automatically. Before any resend the system first asks KRA whether it already has the invoice.',
    '901': 'The device is not initialised. Connect the device under Device first.',
    '910': 'KRA refused a field in the request. Fix the field named and send again.',
    '921': 'The sandbox did not accept the sales data this time. A retry usually clears it.',
    '994': 'KRA already has an invoice with this number. Do not send it again; check the signed copy, or use the next number.',
    '999': 'Unknown error on the KRA side. The invoice is retried automatically.',
  })[code] || '';
}

// ---------- VAT3 preparation ----------
// sales: signed S and R documents for the month; purchases: accepted supplier invoices for the month
export function vat3(sales, purchases, opts = {}) {
  const z = () => ({ taxable: 0, vat: 0 });
  const add = (bucket, d) => { const sign = d.type === 'R' ? -1 : 1; const t = docTotals(d.lines); for (const [k, v] of Object.entries(t.by)) { const b = bucket[TAX_TYPES[k].vat3]; b.taxable = r2(b.taxable + sign * v.taxable); b.vat = r2(b.vat + sign * v.tax); } };
  const s = { standard: z(), other: z(), zero: z(), exempt: z(), nonvat: z() };
  const held = sales.filter((d) => d.exportHeld); for (const d of sales.filter((x) => !x.exportHeld)) add(s, d);
  const p = { standard: z(), other: z(), zero: z(), exempt: z(), nonvat: z() };
  // input tax is blocked from suppliers on the VAT special table or with a dormant VAT obligation (KRA auto-populated return FAQ)
  const blocked = purchases.filter((d) => d.blocked); for (const d of purchases.filter((x) => !x.blocked)) add(p, d);
  const disallowed = r2(sum(blocked, (d) => (d.type === 'R' ? -1 : 1) * docTotals(d.lines).tax));
  const output = r2(s.standard.vat + s.other.vat);
  // optional apportionment of input VAT when a business makes both taxable and exempt supplies (rows 16 and 17 of the return)
  const inputFull = r2(p.standard.vat + p.other.vat);
  const taxableSales = r2(s.standard.taxable + s.other.taxable + s.zero.taxable); const allSales = r2(taxableSales + s.exempt.taxable);
  const ratio = opts.apportion && allSales > 0 ? Math.min(1, taxableSales / allSales) : 1;
  const input = r2(inputFull * ratio);
  const creditBf = r2(opts.creditBf || 0); const wht = r2(opts.whtCredits || 0);
  const due = r2(output - input);
  const net = r2(due - creditBf - wht);
  return {
    sales: s, purchases: p, output, input, inputFull, ratio, disallowed, creditBf, wht, due, net, held: held.map((d) => ({ number: d.number, total: docTotals(d.lines).total })),
    lines: [
      { n: 1, label: 'Taxable sales, general rate (16%)', amount: s.standard.taxable, vat: s.standard.vat },
      { n: 2, label: 'Taxable sales, other rate (8%)', amount: s.other.taxable, vat: s.other.vat },
      { n: 3, label: 'Zero-rated sales', amount: s.zero.taxable, vat: 0 },
      { n: 4, label: 'Exempt sales', amount: s.exempt.taxable, vat: 0 },
      { n: 7, label: 'Purchases, general rate (16%)', amount: p.standard.taxable, vat: p.standard.vat },
      { n: 8, label: 'Purchases, other rate (8%)', amount: p.other.taxable, vat: p.other.vat },
      { n: 9, label: 'Zero-rated purchases', amount: p.zero.taxable, vat: 0 },
      { n: 10, label: 'Exempt purchases', amount: p.exempt.taxable, vat: 0 },
    ],
  };
}
// manual and non-eTIMS expenses for the income tax return: KRA's CSV layout (VAT-exclusive for VAT-registered businesses, no thousand separators)
export const NON_ETIMS_HEAD = ['Supplier PIN', 'Supplier Name', 'Invoice Number', 'Invoice Date', 'Supply Description', 'Amount'];
export const nonEtimsRow = (b) => [isKraPin(b.supplierPin) ? normPin(b.supplierPin) : '', b.supplierName, b.number, b.date.split('-').reverse().join('/'), b.desc || b.category, (Math.round(+b.amount * 100) / 100).toFixed(2)];
// gaps and repeats in a trader number series, e.g. KAS-0001, KAS-0002 ... (signed sales only)
export function numberingCheck(numbers) {
  const parsed = numbers.map((n) => { const m = String(n).match(/^(.*?)(\d+)$/); return m ? { pre: m[1], n: +m[2], w: m[2].length, raw: n } : null; }).filter(Boolean);
  const seen = new Map(); const dup = []; for (const x of parsed) { if (seen.has(x.raw)) dup.push(x.raw); seen.set(x.raw, 1); }
  const byPre = {}; for (const x of parsed) (byPre[x.pre] = byPre[x.pre] || []).push(x);
  const gaps = []; for (const [pre, list] of Object.entries(byPre)) { const ns = [...new Set(list.map((x) => x.n))].sort((a, b) => a - b); const w = list[0].w; for (let i = 1; i < ns.length; i++) for (let k = ns[i - 1] + 1; k < ns[i] && gaps.length < 50; k++) gaps.push(`${pre}${String(k).padStart(w, '0')}`); }
  return { gaps, dup: [...new Set(dup)] };
}
export const vatDueDate = (ymStr) => { const [y, m] = ymStr.split('-').map(Number); const ny = m === 12 ? y + 1 : y; const nm = m === 12 ? 1 : m + 1; return `${ny}-${String(nm).padStart(2, '0')}-20`; };

// ---------- stock ----------
// moves: [{itemId, date, code, qty}] in = positive codes 01–06, out = 11–16
export const isIn = (code) => +code < 10;
export function stockReport(items, moves, from, to) {
  return items.filter((i) => i.productType !== 3).map((i) => {
    const mine = moves.filter((m) => m.itemId === i.id);
    const signed = (m) => (isIn(m.code) ? +m.qty : -m.qty);
    const opening = r2((+i.opening || 0) + sum(mine.filter((m) => m.date < from), signed));
    const period = mine.filter((m) => m.date >= from && m.date <= to);
    const inQ = sum(period.filter((m) => isIn(m.code)), (m) => +m.qty); const outQ = sum(period.filter((m) => !isIn(m.code)), (m) => +m.qty);
    return { item: i, opening, in: inQ, out: outQ, closing: r2(opening + inQ - outQ), moves: period };
  });
}

// ---------- CSV parsing and import mapping ----------
export function parseCSV(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  text = String(text).replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
}
export const FIELDS = [
  { k: 'number', label: 'Invoice number', req: true }, { k: 'date', label: 'Invoice date', req: true }, { k: 'buyerName', label: 'Customer name' }, { k: 'buyerPin', label: 'Customer KRA PIN' },
  { k: 'item', label: 'Item code or name', req: true }, { k: 'qty', label: 'Quantity', req: true }, { k: 'price', label: 'Unit price' }, { k: 'amount', label: 'Line amount (if no unit price)' }, { k: 'discount', label: 'Discount' }, { k: 'taxType', label: 'Tax code' }, { k: 'payment', label: 'Payment method' },
];
// header synonyms seen in QuickBooks, Sage and plain Excel exports
const SYN = {
  number: ['invoice no', 'invoice number', 'invoice #', 'invoice/cm #', 'num', 'no.', 'document no', 'doc no', 'reference', 'inv no', 'invoiceno'],
  date: ['invoice date', 'invoicedate', 'date', 'txn date', 'transaction date', 'document date'],
  buyerName: ['customer', 'customer name', 'customer id', 'name', 'account', 'account name', 'client', 'bill to'],
  buyerPin: ['customer pin', 'kra pin', 'pin', 'customer tax id', 'tax ref', 'tax reference', 'buyer pin', 'vat no'],
  item: ['product/service', 'item', 'item id', 'item code', 'product', 'item name', 'code', 'stock code', 'description', 'item description'],
  qty: ['qty', 'quantity', 'units', 'item quantity', 'itemquantity'], price: ['rate', 'unit price', 'price', 'sales price', 'unit price excl', 'excl price', 'item rate', 'unit price incl', 'price incl vat', 'gross price'], amount: ['amount', 'item amount', 'itemamount', 'line amount', 'line total'], discount: ['discount', 'discount amount'],
  taxType: ['tax code', 'tax type', 'vat code', 'tax', 'vat type', 'tax rate', 'item tax code', 'itemtaxcode'], payment: ['payment method', 'payment', 'terms'],
};
export function guessMap(headers) {
  const h = headers.map((x) => String(x).trim().toLowerCase()); const map = {};
  for (const f of FIELDS) { let i = h.findIndex((x) => (SYN[f.k] || []).includes(x)); if (i < 0) i = h.findIndex((x) => (SYN[f.k] || []).some((s) => x.startsWith(s))); if (i >= 0 && !Object.values(map).includes(i)) map[f.k] = i; }
  return map;
}
export function detectSource(headers) {
  const h = headers.map((x) => String(x).trim().toLowerCase());
  if (h.includes('product/service') || h.includes('num')) return 'QuickBooks';
  if (h.includes('invoiceno') || h.includes('itemtaxcode') || h.includes('itemamount')) return 'QuickBooks Online';
  if (h.includes('invoice/cm #') || h.includes('item id')) return 'Sage 50';
  if (h.includes('document no') || h.includes('tax ref') || h.includes('stock code')) return 'Sage';
  return 'Excel / own system';
}
// tax code text from accounting packages to eTIMS tax type
export function mapTaxCode(v) {
  const s = String(v ?? '').trim().toUpperCase();
  if (['A', 'B', 'C', 'D', 'E'].includes(s)) return s;
  if (/EXEMPT|^EX$|^E\s?X/.test(s)) return 'A';
  if (/ZERO|^Z$|^ZR|0%|^0$/.test(s)) return 'C';
  if (/16|STANDARD|^S$|^SR$|VAT$/.test(s)) return 'B';
  if (/8%|^8$/.test(s)) return 'E';
  if (/NON|OUT OF SCOPE|NO VAT/.test(s)) return 'D';
  return s ? '?' : '';
}
// dates like 2026-12-04, 04/12/2026 (day first, as Kenyan exports), 4 Dec 2026, or an Excel serial number
const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function parseDate(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s-](\d{4})$/))) { const i = MON3.indexOf(m[2].toLowerCase()); if (i >= 0) return `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); return d.toISOString().slice(0, 10); }
  return '';
}
const numv = (v) => { if (typeof v === 'number') return v; const s = String(v ?? '').replace(/[,\s]|KES|KSH/gi, ''); return s === '' ? NaN : Number(s); };
// Turns raw rows into invoices. findItem(text) returns an item or null. Returns {invoices, rows:[{row, issues}]}
// prices may be VAT-inclusive (KRA's own portal takes inclusive prices); headers saying "incl" or "gross" mark them so
export const priceInclusive = (headers, map) => map.price != null && /incl|gross/i.test(String(headers[map.price] || ''));
export function buildImport(rows, map, findItem, opts = {}) {
  const get = (r, k) => (map[k] != null ? r[map[k]] : '');
  const groups = new Map(); const report = [];
  rows.forEach((r, idx) => {
    const issues = [];
    const number = String(get(r, 'number') ?? '').trim();
    const date = parseDate(get(r, 'date'));
    const itemText = String(get(r, 'item') ?? '').trim();
    const item = itemText ? findItem(itemText) : null;
    const qty = numv(get(r, 'qty')); let price = map.price != null ? numv(get(r, 'price')) : NaN; const discount = map.discount != null ? numv(get(r, 'discount')) || 0 : 0;
    if (!(price >= 0) && map.amount != null && qty > 0) { const amt = numv(get(r, 'amount')); if (amt >= 0) { price = r2(amt / qty); issues.push({ level: 'info', msg: `Unit price worked out from the line amount (${amt} ÷ ${qty})` }); } }
    const rawTax = get(r, 'taxType'); let taxType = map.taxType != null ? mapTaxCode(rawTax) : '';
    if (!taxType && item) taxType = item.taxType;
    if (opts.inclusive && price >= 0 && taxType && TAX_TYPES[taxType]) price = r2(price / (1 + TAX_TYPES[taxType].rate));
    const rawPin = String(get(r, 'buyerPin') ?? '').trim(); const pin = normPin(rawPin);
    if (rawPin && rawPin !== pin && isKraPin(pin)) issues.push({ level: 'info', msg: `PIN ${rawPin} changed to capitals (${pin}); lower-case PINs once stopped buyers claiming input VAT` });
    if (!number) issues.push({ level: 'error', msg: 'No invoice number' });
    if (!date) issues.push({ level: 'error', msg: `Date "${get(r, 'date') ?? ''}" not recognised` });
    if (!itemText) issues.push({ level: 'error', msg: 'No item' }); else if (!item) issues.push({ level: 'error', msg: `Item "${itemText}" is not in the item register` });
    if (!(qty > 0)) issues.push({ level: 'error', msg: 'Quantity is not a positive number' });
    if (!(price >= 0)) issues.push({ level: 'error', msg: 'Unit price is not a number' });
    if (taxType === '?') issues.push({ level: 'error', msg: `Tax code "${rawTax}" not recognised` });
    if (pin && !isKraPin(pin)) issues.push({ level: 'error', msg: `Customer PIN ${pin} is not a valid KRA PIN` });
    if (item && taxType && taxType !== '?' && taxType !== item.taxType) issues.push({ level: 'warn', msg: `Tax code ${taxType} differs from the item's registered type ${item.taxType}` });
    report.push({ row: idx + 2, number, issues });
    if (!number) return;
    if (!groups.has(number)) groups.set(number, { number, date, buyerName: String(get(r, 'buyerName') ?? '').trim(), buyerPin: pin, payment: String(get(r, 'payment') ?? '').trim(), lines: [], rows: [] });
    const g = groups.get(number); g.rows.push(idx + 2);
    if (date && g.date && date !== g.date) issues.push({ level: 'warn', msg: `Date differs from the first line of ${number}; the first date is used` });
    g.lines.push({ itemId: item ? item.id : null, code: item ? item.code : '', desc: item ? item.name : itemText, qty: qty > 0 ? qty : 0, price: price >= 0 ? price : 0, discount, taxType: taxType === '?' ? '' : taxType });
  });
  const invoices = [...groups.values()].map((g) => ({ ...g, ok: !g.rows.some((rn) => report.find((x) => x.row === rn).issues.some((i) => i.level === 'error')) }));
  return { invoices, report };
}
