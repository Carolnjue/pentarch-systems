// Pentarch eTIMS Connect: operations on the store (transmission queue, credit notes, purchases, stock, outages).
import { r2, sum, addDays, iso } from './util.js';
import * as E from './etims.js';
import { seedEtims } from './seed.js';

export const TABLES = ['clients', 'devices', 'items', 'customers', 'suppliers', 'invoices', 'purchases', 'bills', 'moves', 'log', 'outages', 'users', 'imports', 'whtCredits', 'audit'];
export const ROLES = {
  accountant: { label: 'Accountant (all clients)', can: ['send', 'credit', 'purchases', 'stock', 'device', 'items', 'vat', 'clients', 'approve'] },
  finance: { label: 'Finance manager', can: ['send', 'credit', 'purchases', 'stock', 'device', 'items', 'vat', 'approve'] },
  clerk: { label: 'Invoicing clerk', can: ['send', 'items'] },
};
const nowIso = () => new Date().toISOString().slice(0, 19);

export const today = (s) => s.setting('todayOverride') || iso(new Date());
export const user = (s) => s.get('users', s.setting('user')) || s.all('users')[0];
export const client = (s) => s.get('clients', s.setting('client')) || s.all('clients')[0];
export const device = (s, cid = client(s).id) => s.find('devices', (d) => d.clientId === cid);
export function can(s, perm) { const u = user(s); return !!u && ROLES[u.role].can.includes(perm); }
export function need(s, perm, what) { if (!can(s, perm)) { const e = new Error(`${ROLES[user(s).role].label} cannot ${what}. Sign in as a finance manager or the accountant.`); e.permission = true; throw e; } }
export const mine = (s, t, f = () => true) => { const cid = client(s).id; return s.where(t, (r) => r.clientId === cid && f(r)); };

export function logCall(s, cid, endpoint, ref, res, ms) { s.insert('log', { clientId: cid, at: nowIso(), endpoint, ref, resultCd: res.resultCd, resultMsg: res.resultMsg, ms }); const all = s.all('log'); if (all.length > 1500) all.splice(0, all.length - 1500); }

// ---------- context for validation ----------
export function vctx(s, cid) {
  return {
    today: today(s),
    item: (id) => s.get('items', id),
    stockOf: (itemId) => stockOnHand(s, itemId),
    numberTaken: (inv) => !!s.find('invoices', (x) => x.clientId === cid && x.id !== inv.id && x.type === inv.type && x.number === inv.number && x.status === 'signed'),
    original: (inv) => s.get('invoices', inv.origId),
    isExport: (inv) => isExportSale(s, inv),
    creditsFor: (orig) => s.where('invoices', (x) => x.type === 'R' && x.origId === orig.id && x.status === 'signed'),
    deviceKind: (device(s, cid) || {}).kind,
  };
}
export const checks = (s, inv) => E.validateInvoice(inv, vctx(s, inv.clientId));
// a zero-rated sale to a foreign buyer. Goods need proof of export (customs entry) before iTax counts them; an exported service is
// evidenced by the transmitted eTIMS invoice itself (KRA export guidance), so it is never held
const exportTo = (s, inv) => { const c = inv.customerId ? s.get('customers', inv.customerId) : null; return inv.type === 'S' && !!(c && c.export) && (inv.lines || []).length > 0 && inv.lines.every((l) => l.taxType === 'C'); };
const hasGoods = (s, inv) => inv.lines.some((l) => { const it = l.itemId ? s.get('items', l.itemId) : null; return !it || it.productType !== 3; });
export const isExportSale = (s, inv) => exportTo(s, inv) && hasGoods(s, inv);
export const isServiceExport = (s, inv) => exportTo(s, inv) && !hasGoods(s, inv);
// input VAT from a supplier on the special table, or with a dormant VAT obligation, cannot be claimed from the date of that status
export function supplierBlock(s, p) { const sup = p.supplierId ? s.get('suppliers', p.supplierId) : null; if (!sup || !sup.statusFrom || p.date < sup.statusFrom) return ''; return sup.specialTable ? 'Supplier on the VAT special table' : sup.vat === 'Dormant' ? 'Supplier\'s VAT obligation is dormant' : ''; }

export function stockOnHand(s, itemId) {
  const it = s.get('items', itemId); if (!it || it.productType === 3) return Infinity;
  return r2((+it.opening || 0) + sum(s.where('moves', (m) => m.itemId === itemId), (m) => (E.isIn(m.code) ? +m.qty : -m.qty)));
}

// ---------- transmission ----------
// Sends one document. Returns the updated invoice. Never sends a document that fails the checks.
export function send(s, inv, opts = {}) {
  return s.tx(() => {
    inv = s.get('invoices', inv.id);
    if (inv.status === 'signed') return inv;
    const issues = checks(s, inv).filter((x) => x.level === 'error');
    if (issues.length) { s.update('invoices', inv.id, { status: 'blocked', issues, lastError: issues[0].msg }); return s.get('invoices', inv.id); }
    // optional maker-checker: where the client has switched approval on, a clerk's document waits for a finance manager or the accountant
    if (needsApproval(s, inv)) { const u = user(s); if (inv.status !== 'awaiting') { s.update('invoices', inv.id, { status: 'awaiting', preparedBy: u.name, preparedById: u.id, preparedAt: nowIso(), lastError: null }); audit(s, inv.clientId, `${inv.number} prepared by ${u.name}: waiting for approval`); } return s.get('invoices', inv.id); }
    const dev = device(s, inv.clientId);
    const attempt = (inv.attempts || []).length + 1;
    const state = dev.sim; state.online = dev.online !== false; state.now = nowIso().replace('T', ' ');
    const t0 = Date.now();
    // after a time-out, ask KRA first whether it already has the invoice, so it is never sent twice
    // VSCU keeps signing on the trader's server while KRA is unreachable, for up to 24 hours, then uploads
    if (dev.kind === 'VSCU' && !state.online) {
      const o = s.find('outages', (x) => x.clientId === inv.clientId && !x.end); const at = opts.at || nowIso();
      const hrs = o ? (Date.parse(at + 'Z') - Date.parse(o.start + 'Z')) / 3600000 : 0;
      if (hrs >= E.VSCU_OFFLINE_HOURS) { const a = { at, code: '894', msg: 'VSCU offline for 24 hours: it stops issuing receipt numbers until it uploads to KRA' }; s.update('invoices', inv.id, { status: 'retrying', attempts: [...(inv.attempts || []), a], nextAt: at, lastError: a.msg }); return s.get('invoices', inv.id); }
      const d = E.signLocal(inv, dev, state); logCall(s, inv.clientId, 'VSCU local sign', inv.number, { resultCd: '000', resultMsg: 'Signed by the VSCU; upload pending' }, 40); s.update('devices', dev.id, { sim: state });
      if (!o) openOutage(s, inv.clientId, at);
      return finishSigned(s, inv, dev, d, attempt, 'Signed by the VSCU while KRA was unreachable; waiting to upload');
    }
    const timedOut = (inv.attempts || []).some((a) => a.timeout);
    if (timedOut && state.online) {
      const q = E.queryStatus(inv, dev, state);
      logCall(s, inv.clientId, 'Status check (sandbox)', inv.number, q, 120 + (attempt * 37) % 200);
      if (q.resultCd === '000') { s.update('devices', dev.id, { sim: state }); return finishSigned(s, inv, dev, q.data, attempt, 'Found at KRA on status check: not sent again'); }
    }
    const res = E.transmit(inv, dev, state, attempt);
    const ms = res.timeout ? 30000 : 180 + ((attempt * 131 + inv.id * 17) % 640);
    logCall(s, inv.clientId, 'saveTrnsSalesOsdc', inv.number, res, ms);
    s.update('devices', dev.id, { sim: state });
    const at = opts.at || nowIso();
    const a = { at, code: res.resultCd, msg: res.resultMsg, timeout: !!res.timeout };
    if (res.resultCd === '000') return finishSigned(s, inv, dev, res.data, attempt, res.recovered ? 'Signed: KRA had received it during the outage' : 'Signed');
    const retryable = res.timeout || res.transient || res.resultCd === '999';
    const attempts = [...(inv.attempts || []), a];
    if (retryable && attempts.length < 6) {
      const next = new Date(Date.parse(at + 'Z') + E.retryDelayMin(attempts.length) * 60000).toISOString().slice(0, 19);
      s.update('invoices', inv.id, { status: 'retrying', attempts, nextAt: next, lastError: `${res.resultCd} ${res.resultMsg}` });
      if (res.timeout) openOutage(s, inv.clientId, at);
    } else s.update('invoices', inv.id, { status: 'failed', attempts, nextAt: null, lastError: `${res.resultCd} ${res.resultMsg}` });
    void t0;
    return s.get('invoices', inv.id);
  });
}
// ---------- approval before sending (client setting; off by default) ----------
export const approvalOn = (s, cid) => !!(s.get('clients', cid) || {}).approval;
export function needsApproval(s, inv) { return approvalOn(s, inv.clientId) && !inv.approvedBy && (inv.preparedById ? s.get('users', inv.preparedById)?.role === 'clerk' : user(s).role === 'clerk'); }
const audit = (s, cid, msg) => s.insert('audit', { clientId: cid, at: nowIso(), by: user(s)?.name || 'System', msg });
export function approveInvoice(s, inv) {
  need(s, 'approve', 'approve documents for sending');
  inv = s.get('invoices', inv.id); if (inv.status !== 'awaiting') throw new Error(`${inv.number} is not waiting for approval.`);
  const u = user(s); if (inv.preparedById === u.id) throw new Error('The person who prepared a document cannot approve it.');
  s.tx(() => { s.update('invoices', inv.id, { approvedBy: u.name, approvedById: u.id, approvedAt: nowIso(), status: 'queued' }); audit(s, inv.clientId, `${inv.number} approved by ${u.name}`); });
  return send(s, s.get('invoices', inv.id));
}
export function returnInvoice(s, inv, note) {
  need(s, 'approve', 'return documents to the clerk');
  if (!String(note || '').trim()) throw new Error('Say what needs changing.');
  inv = s.get('invoices', inv.id); if (inv.status !== 'awaiting') throw new Error(`${inv.number} is not waiting for approval.`);
  return s.tx(() => { s.update('invoices', inv.id, { status: 'draft', returnNote: String(note).trim(), returnedBy: user(s).name, preparedBy: null, preparedById: null }); audit(s, inv.clientId, `${inv.number} returned to the clerk by ${user(s).name}: ${note}`); return s.get('invoices', inv.id); });
}
export function setApproval(s, cid, on) { need(s, 'device', 'change the approval setting'); return s.tx(() => { s.update('clients', cid, { approval: !!on }); audit(s, cid, `Approval before sending switched ${on ? 'on' : 'off'}`); }); }
export const awaiting = (s, cid) => s.where('invoices', (x) => x.clientId === cid && x.status === 'awaiting');

function finishSigned(s, inv, dev, d, attempt, note) {
  const cl = s.get('clients', inv.clientId);
  const signed = { ...d, qr: E.qrUrl(cl.pin, dev.bhfId, d.rcptSign), mode: dev.mode };
  s.update('invoices', inv.id, { status: 'signed', synced: !d.pendingSync, signed, attempts: [...(inv.attempts || []), { at: nowIso(), code: '000', msg: note }], nextAt: null, lastError: null, issues: [] });
  // stock movements reported for goods
  for (const l of inv.lines) {
    const it = s.get('items', l.itemId); if (!it || it.productType === 3) continue;
    if (inv.type === 'S') s.insert('moves', { clientId: inv.clientId, itemId: it.id, date: inv.date, code: '11', qty: +l.qty, ref: inv.number });
    else if (inv.returnToStock) s.insert('moves', { clientId: inv.clientId, itemId: it.id, date: inv.date, code: '03', qty: +l.qty, ref: inv.number });
  }
  return s.get('invoices', inv.id);
}
export function sendMany(s, list) { const out = { signed: 0, retrying: 0, failed: 0, blocked: 0, awaiting: 0 }; for (const inv of list) { const r = send(s, inv); out[r.status] = (out[r.status] || 0) + 1; } return out; }
export const queue = (s, cid) => s.where('invoices', (x) => x.clientId === cid && ['queued', 'retrying', 'failed', 'blocked'].includes(x.status));
export function dueRetries(s, now = nowIso()) { return s.where('invoices', (x) => x.status === 'retrying' && x.nextAt && x.nextAt <= now && device(s, x.clientId)?.online !== false); }

// ---------- outages ----------
export function openOutage(s, cid, at) {
  if (s.find('outages', (o) => o.clientId === cid && !o.end)) return;
  s.insert('outages', { clientId: cid, start: at, end: null, cause: 'KRA eTIMS not reachable', noticeDue: new Date(Date.parse(at + 'Z') + 24 * 3600000).toISOString().slice(0, 19), noticeSent: null });
}
export function setOnline(s, cid, online) {
  return s.tx(() => {
    const dev = device(s, cid); s.update('devices', dev.id, { online });
    if (!online) openOutage(s, cid, nowIso());
    else { const o = s.find('outages', (x) => x.clientId === cid && !x.end); if (o) s.update('outages', o.id, { end: nowIso(), affected: s.where('invoices', (x) => x.clientId === cid && ((x.attempts || []).some((a) => a.timeout && a.at >= o.start) || x.synced === false)).length }); syncVscu(s, cid); }
  });
}

// upload VSCU-signed invoices once KRA is reachable again
export function syncVscu(s, cid) {
  const dev = device(s, cid); const st = dev.sim; let n = 0;
  for (const inv of s.where('invoices', (x) => x.clientId === cid && x.status === 'signed' && x.synced === false)) { const r = E.sync(inv, dev, st); logCall(s, cid, 'VSCU upload', inv.number, r, 150); s.update('invoices', inv.id, { synced: true, signed: { ...inv.signed, pendingSync: false }, attempts: [...inv.attempts, { at: nowIso(), code: '000', msg: 'Uploaded to KRA by the VSCU' }] }); n++; }
  s.update('devices', dev.id, { sim: st }); return n;
}
// outage evidence, as KRA asks: start and end, the error seen, and the invoices affected
export function outageEvidence(s, o) { return { client: s.get('clients', o.clientId).name, start: o.start, end: o.end, cause: o.cause, errors: s.where('log', (l) => l.clientId === o.clientId && l.at >= o.start && (!o.end || l.at <= o.end) && l.resultCd !== '000').slice(0, 40).map((l) => `${l.at} ${l.endpoint} ${l.resultCd} ${l.resultMsg}`), invoices: s.where('invoices', (x) => x.clientId === o.clientId && (x.attempts || []).some((a) => a.at >= o.start && (!o.end || a.at <= o.end))).map((x) => `${x.number} ${x.status}`) }; }
// 994 "already received": read the last number KRA holds for this series and move the failed invoice to the next free number
export function resyncSeries(s, inv) {
  need(s, 'send', 'renumber invoices');
  return s.tx(() => { const cl = s.get('clients', inv.clientId); const used = s.where('invoices', (x) => x.clientId === cl.id && x.type === 'S').map((x) => x.number);
    let n = cl.nextNo; let num; do { num = `${cl.prefix}-${String(n++).padStart(5, '0')}`; } while (used.includes(num));
    s.update('clients', cl.id, { nextNo: n }); logCall(s, cl.id, 'selectTrnsSalesList (last number)', cl.prefix, { resultCd: '000', resultMsg: `Last number used: ${cl.prefix}-${String(n - 2).padStart(5, '0')}` }, 210);
    s.update('invoices', inv.id, { number: num, status: 'queued', lastError: null, renumberedFrom: inv.number, attempts: [...(inv.attempts || []), { at: nowIso(), code: '—', msg: `Renumbered from ${inv.number} to ${num} after the series was read from KRA` }] });
    return s.get('invoices', inv.id); });
}

// ---------- device ----------
export function initialise(s, cid, { serial, bhfId, kind }) {
  return s.tx(() => {
    const cl = s.get('clients', cid); const res = E.initDevice(cl.pin, bhfId, serial);
    logCall(s, cid, 'selectInitOsdcInfo', serial || '—', res, 420);
    if (res.resultCd !== '000') throw new Error(`${res.resultCd} ${res.resultMsg}`);
    const dev = device(s, cid);
    s.update('devices', dev.id, { serial, bhfId: bhfId || '00', kind, sdcId: res.data.sdcId, mrcNo: res.data.mrcNo, initialised: nowIso(), online: true });
    return res.data;
  });
}

// ---------- items ----------
export function registerItem(s, it) {
  return s.tx(() => {
    if (!E.isClassCode(it.classCode)) throw new Error('Choose an item classification code first.');
    const res = { resultCd: '000', resultMsg: RESULT_OK };
    logCall(s, it.clientId, 'saveItem', it.code, res, 260);
    return s.update('items', it.id, { registered: today(s) });
  });
}
const RESULT_OK = E.RESULT_CODES['000'];
export function nextItemSeq(s, cid) { return s.where('items', (i) => i.clientId === cid).length + 1; }

// ---------- credit notes ----------
export function makeCreditNote(s, orig, { reason, lines, returnToStock, note }) {
  return s.tx(() => {
    const cl = s.get('clients', orig.clientId);
    const number = `CN-${cl.prefix}-${String(cl.nextCn).padStart(4, '0')}`;
    s.update('clients', cl.id, { nextCn: cl.nextCn + 1 });
    return s.insert('invoices', { clientId: orig.clientId, type: 'R', number, date: today(s), buyerName: orig.buyerName, buyerPin: orig.buyerPin, customerId: orig.customerId, b2b: orig.b2b, payment: orig.payment, origId: orig.id, origNumber: orig.number, origCu: orig.signed?.cuInvoiceNo, reason, note, returnToStock: !!returnToStock, lines, status: 'queued', source: 'credit', attempts: [] });
  });
}

// a debit note raises the value of a signed invoice (undercharge); declared against the original in the VAT return
export function makeDebitNote(s, orig, { lines, note }) {
  need(s, 'credit', 'raise debit notes');
  return s.tx(() => { const cl = s.get('clients', orig.clientId); const n = cl.nextDn || 1; s.update('clients', cl.id, { nextDn: n + 1 });
    return s.insert('invoices', { clientId: orig.clientId, type: 'D', number: `DN-${cl.prefix}-${String(n).padStart(4, '0')}`, date: today(s), buyerName: orig.buyerName, buyerPin: orig.buyerPin, customerId: orig.customerId, b2b: orig.b2b, payment: orig.payment, origId: orig.id, origNumber: orig.number, origCu: orig.signed?.cuInvoiceNo, note, lines, status: 'queued', source: 'debit', attempts: [] }); });
}
// wrong or missing buyer PIN: a full credit note (reason 07 on a VSCU; 06 Refund on an OSCU, whose list stops at 06), then the same sale again with the right PIN
export function fixBuyerPin(s, orig, pin) {
  need(s, 'credit', 'correct a buyer PIN');
  const p = E.normPin(pin); if (!E.isKraPin(p)) throw new Error('Enter a valid KRA PIN: a letter A or P, nine digits and a letter.');
  return s.tx(() => { const lim = E.creditLimit(orig, s.where('invoices', (x) => x.type === 'R' && x.origId === orig.id && x.status !== 'failed'));
    if (lim.total < E.docTotals(orig.lines).total - 0.005) throw new Error('Part of this invoice is already credited: credit the rest first, then raise a new invoice.');
    const cn = makeCreditNote(s, orig, { reason: (device(s, orig.clientId) || {}).kind === 'OSCU' ? '06' : '07', lines: orig.lines.map((l, i) => ({ ...l, origLine: i })), returnToStock: false, note: `Wrong buyer PIN; reissued with ${p}` });
    const cl = s.get('clients', orig.clientId); const number = `${cl.prefix}-${String(cl.nextNo).padStart(5, '0')}`; s.update('clients', cl.id, { nextNo: cl.nextNo + 1 });
    const re = s.insert('invoices', { clientId: orig.clientId, type: 'S', number, date: today(s), buyerName: orig.buyerName, buyerPin: p, customerId: orig.customerId, b2b: true, payment: orig.payment, lines: orig.lines.map((l) => ({ ...l })), status: 'queued', source: 'reissue', reissueOf: orig.number, attempts: [] });
    return { cn, re }; });
}

// ---------- purchases ----------
// Supplier credit notes arrive like supplier invoices (purchase receipt type R) and cite the original purchase.
// Accepting one reduces input VAT in the month it is received (VAT Act s.16(3)); KRA makes declaring it mandatory.
export const isSupplierCn = (p) => p.type === 'R';
export function supplierCnLimit(s, cn) {
  const orig = s.get('purchases', cn.origId); if (!orig) return null;
  const others = s.where('purchases', (x) => isSupplierCn(x) && x.origId === orig.id && x.id !== cn.id && x.status === '02');
  const o = E.docTotals(orig.lines); const used = { total: 0, by: {} }; for (const c of others) { const t = E.docTotals(c.lines); used.total = r2(used.total + t.total); for (const [k, v] of Object.entries(t.by)) used.by[k] = r2((used.by[k] || 0) + v.tax); }
  const t = E.docTotals(cn.lines); const left = r2(o.total - used.total);
  const overTax = Object.entries(t.by).filter(([k, v]) => v.tax - ((o.by[k]?.tax || 0) - (used.by[k] || 0)) > 0.005).map(([k]) => k);
  const overLine = cn.lines.some((l) => { const ol = orig.lines[l.origLine]; return !ol || +l.qty > +ol.qty + 1e-9 || +l.price > +ol.price + 1e-9; });
  return { orig, left, total: t.total, tax: t.tax, over: t.total - left > 0.005 || overTax.length > 0 || overLine, overTax, overLine };
}
export function decidePurchase(s, p, accept, reason) {
  need(s, 'purchases', 'accept or reject supplier invoices');
  if (isSupplierCn(p) && accept) {
    const lim = supplierCnLimit(s, p);
    if (!lim) throw new Error(`${p.number} cites ${p.origNumber}, which is not among this client's supplier invoices. Reject it and ask the supplier which invoice it credits.`);
    if (lim.orig.status === '04') throw new Error(`The original ${lim.orig.number} was rejected, so there is no input VAT to reduce. Reject this credit note too.`);
    if (lim.over) throw new Error(`${p.number} is more than what is left on ${lim.orig.number} (${lim.left.toFixed(2)} left${lim.overLine ? '; a line exceeds the original quantity or price' : ''}${lim.overTax.length ? `; too much tax on type ${lim.overTax.join(', ')}` : ''}). Reject it and ask the supplier to correct it.`);
  }
  return s.tx(() => {
    const res = { resultCd: '000', resultMsg: RESULT_OK };
    logCall(s, p.clientId, 'insertTrnsPurchase', p.number, res, 310);
    s.update('purchases', p.id, { status: accept ? '02' : '04', decided: today(s), decidedBy: user(s).name, rejectReason: accept ? null : reason });
    if (accept && isSupplierCn(p)) { if (p.returnGoods) for (const l of p.lines) { const it = s.get('items', l.itemId); if (it && it.productType !== 3) { s.insert('moves', { clientId: p.clientId, itemId: it.id, date: p.received || p.date, code: '12', qty: +l.qty, ref: p.number }); logCall(s, p.clientId, 'insertStockIO', p.number, res, 190); } } return s.get('purchases', p.id); }
    if (accept) for (const l of p.lines) { const it = s.get('items', l.itemId); if (it && it.productType !== 3) { s.insert('moves', { clientId: p.clientId, itemId: it.id, date: p.date, code: '02', qty: +l.qty, ref: p.number }); logCall(s, p.clientId, 'insertStockIO', p.number, res, 190); } }
    return s.get('purchases', p.id);
  });
}
// simulated fetch of supplier invoices transmitted under the client's PIN since the last check
export function fetchPurchases(s, cid) {
  return s.tx(() => {
    const sups = s.where('suppliers', (x) => x.clientId === cid);
    const items = s.where('items', (x) => x.clientId === cid && x.productType !== 3 && x.registered);
    const n = (s.setting('fetchCount') || 0) + 1; s.setting('fetchCount', n);
    if (n % 3 === 0 || !sups.length) { logCall(s, cid, 'selectTrnsPurchaseSalesList', 'since last check', { resultCd: '001', resultMsg: E.RESULT_CODES['001'] }, 340); return []; }
    const sup = sups[n % sups.length]; const it = items[n % Math.max(1, items.length)];
    const lines = it ? [{ itemId: it.id, desc: it.name, qty: 10 + (n * 7) % 40, price: r2(it.price * 0.64), taxType: it.taxType }] : [{ itemId: null, desc: 'Office supplies', qty: 1, price: 8600, taxType: 'B' }];
    const p = s.insert('purchases', { clientId: cid, supplierId: sup.id, supplierName: sup.name, supplierPin: sup.pin, number: `${sup.name.split(' ')[0].toUpperCase().slice(0, 4)}-${70000 + n * 113}`, date: today(s), lines, status: '01', received: today(s), cuInvoiceNo: `KRACU${String(512000000 + n * 977)}/${String(1200 + n).padStart(6, '0')}` });
    logCall(s, cid, 'selectTrnsPurchaseSalesList', 'since last check', { resultCd: '000', resultMsg: RESULT_OK }, 410);
    return [p];
  });
}
// input VAT may be claimed in a later month, up to six months after the end of the period of supply
export function setClaimMonth(s, p, ym) {
  need(s, 'purchases', 'move a purchase to another VAT month');
  if (isSupplierCn(p)) throw new Error('A supplier credit note reduces input VAT in the month it is received (VAT Act s.16(3)): it cannot be moved.');
  const pm = p.date.slice(0, 7); const last = E.plusMonths(`${pm}-01`, 6).slice(0, 7);
  if (ym < pm) throw new Error('Input VAT cannot be claimed before the month of the invoice.'); if (ym > last) throw new Error(`Too late: input VAT on ${p.number} can be claimed up to ${last}.`);
  return s.update('purchases', p.id, { claimIn: ym === pm ? null : ym });
}
export const claimMonth = (p) => (isSupplierCn(p) ? (p.received || p.date).slice(0, 7) : p.claimIn || p.date.slice(0, 7));
// simulated PIN check, stored on the customer or supplier record
export function checkPin(s, table, id) { const r = s.get(table, id); const known = { name: r.name, vat: r.vat, compliance: r.specialTable ? 'Not compliant (VAT special table)' : r.notice ? 'Notice issued before special table' : 'Compliant', etims: r.etims }; const res = E.pinCheck(r.pin, known); logCall(s, r.clientId, 'PIN checker (iTax)', r.pin || '—', { resultCd: res.ok ? '000' : '910', resultMsg: res.ok ? 'Found' : res.msg }, 380); s.update(table, id, { pinChecked: today(s), pinResult: res }); return res; }
// Invoice Number Checker: look up a CU invoice number the way iTax's public checker does
export function invoiceChecker(s, cu) {
  const q = String(cu || '').trim().toUpperCase(); if (!q) return { found: false, msg: 'Enter a CU invoice number.' };
  const inv = s.find('invoices', (x) => String(x.signed?.cuInvoiceNo || '').toUpperCase() === q);
  if (inv) { const cl = s.get('clients', inv.clientId); return inv.synced === false ? { found: false, msg: 'This invoice has not reached KRA yet: it was signed by the VSCU and is waiting to upload.' } : { found: true, type: { S: 'Tax invoice', R: 'Credit note', D: 'Debit note' }[inv.type], seller: cl.name, sellerPin: cl.pin, buyer: inv.buyerName, buyerPin: inv.buyerPin || 'None (final consumer)', date: inv.date, total: E.docTotals(inv.lines).total, sent: inv.attempts?.find((a) => a.code === '000')?.at || '' }; }
  const p = s.find('purchases', (x) => String(x.cuInvoiceNo || '').toUpperCase() === q);
  if (p) return { found: true, type: 'Tax invoice', seller: p.supplierName, sellerPin: p.supplierPin, buyer: s.get('clients', p.clientId).name, buyerPin: s.get('clients', p.clientId).pin, date: p.date, total: E.docTotals(p.lines).total, sent: p.received };
  return { found: false, msg: 'No invoice with this number has reached KRA. If you were given this invoice, ask the seller to transmit it.' };
}

// match bills in the client's books against supplier invoices received on eTIMS
export function matchBills(s, cid) {
  const pur = s.where('purchases', (p) => p.clientId === cid && p.status !== '04');
  return s.where('bills', (b) => b.clientId === cid).map((b) => {
    if (E.EXCLUDED.includes(b.category)) return { bill: b, state: 'excluded' };
    const p = pur.find((x) => x.number === b.number && x.supplierPin === b.supplierPin);
    if (p) return { bill: b, state: p.status === '02' ? 'matched' : 'waiting', purchase: p };
    return { bill: b, state: 'missing' };
  });
}

// ---------- stock adjustments ----------
export function adjustStock(s, { itemId, date, code, qty, note }) {
  need(s, 'stock', 'adjust stock');
  return s.tx(() => { const it = s.get('items', itemId); const m = s.insert('moves', { clientId: it.clientId, itemId, date, code, qty: +qty, ref: note || 'Adjustment' }); logCall(s, it.clientId, 'insertStockIO', note || 'Adjustment', { resultCd: '000', resultMsg: RESULT_OK }, 220); return m; });
}

// ---------- VAT3 ----------
export function vatFor(s, cid, ym) {
  // the period is set by the invoice date, not the date it reached KRA (KRA auto-populated return FAQ)
  const sales = s.where('invoices', (x) => x.clientId === cid && x.status === 'signed' && x.date.slice(0, 7) === ym).map((x) => (isExportSale(s, x) && !x.exportEntry ? { ...x, exportHeld: true } : x));
  const purchases = s.where('purchases', (x) => x.clientId === cid && x.status === '02' && claimMonth(x) === ym).map((x) => { const b = supplierBlock(s, x); return b ? { ...x, blocked: b } : x; });
  const cl = s.get('clients', cid);
  const wht = sum(s.where('whtCredits', (w) => w.clientId === cid && w.month === ym), (w) => w.amount);
  const res = E.vat3(sales, purchases, { creditBf: (cl.creditBf || {})[ym] || 0, whtCredits: wht, apportion: !!cl.apportion });
  const pending = s.where('invoices', (x) => x.clientId === cid && x.status !== 'signed' && x.date.slice(0, 7) === ym);
  const waiting = s.where('purchases', (x) => x.clientId === cid && x.status === '01' && x.date.slice(0, 7) === ym);
  const later = s.where('purchases', (x) => x.clientId === cid && x.status === '02' && x.date.slice(0, 7) === ym && x.claimIn && x.claimIn !== ym);
  return { ...res, salesDocs: sales, purchaseDocs: purchases, pending, waiting, later, dueDate: E.vatDueDate(ym) };
}
// link a zero-rated export to its customs entry so iTax counts it
export function linkExport(s, inv, entry) { need(s, 'vat', 'link export entries'); const e = String(entry || '').trim().toUpperCase(); if (!/^[0-9]{4}[A-Z]{3}[A-Z0-9]{6,14}$/.test(e.replace(/[\s-]/g, ''))) throw new Error('Enter the customs entry number as on the iCMS export declaration, e.g. 2026MSA4471820.'); return s.update('invoices', inv.id, { exportEntry: e.replace(/[\s-]/g, '') }); }
// exception report for the month: what is in the books but not cleanly at KRA, with the likely cause and the fix
export function exceptions(s, cid, ym) {
  const out = []; const inv = s.where('invoices', (x) => x.clientId === cid && x.date.slice(0, 7) <= ym);
  for (const x of inv) {
    if (x.status === 'blocked') out.push({ inv: x, kind: 'Not sent: failed checks', cause: x.lastError, fix: 'Correct the field and send' });
    else if (x.status === 'failed' && /^994/.test(x.lastError || '')) out.push({ inv: x, kind: 'Number already used', cause: x.lastError, fix: 'Resync the number series' });
    else if (x.status === 'failed') out.push({ inv: x, kind: 'Refused by KRA', cause: x.lastError, fix: 'Read the error, fix and resend' });
    else if (x.status === 'retrying') out.push({ inv: x, kind: 'Waiting for KRA', cause: x.lastError, fix: 'Retried automatically; nothing to resend by hand' });
    else if (x.status === 'queued' && x.date < addDays(today(s), -1)) out.push({ inv: x, kind: 'In the books, not yet at KRA', cause: `Dated ${x.date}, still queued`, fix: 'Send before the next business day' });
    else if (x.status === 'signed' && x.synced === false) out.push({ inv: x, kind: 'Signed offline (VSCU)', cause: 'Waiting to upload', fix: 'Uploads when KRA is reachable' });
    if (x.status === 'signed' && x.date.slice(0, 7) === ym && isExportSale(s, x) && !x.exportEntry) out.push({ inv: x, kind: 'Export not linked', cause: 'No customs entry', fix: 'Link the iCMS entry' });
  }
  const nums = s.where('invoices', (x) => x.clientId === cid && x.type === 'S' && x.status === 'signed').map((x) => x.number);
  const rank = ['Number already used', 'Refused by KRA', 'Not sent: failed checks', 'Export not linked', 'In the books, not yet at KRA', 'Waiting for KRA', 'Signed offline (VSCU)'];
  out.sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || (a.inv.date < b.inv.date ? -1 : 1));
  return { list: out, numbering: E.numberingCheck(nums) };
}

// ---------- import ----------
export function commitImport(s, cid, built, meta) {
  return s.tx(() => {
    const created = [];
    for (const g of built.invoices) {
      if (s.find('invoices', (x) => x.clientId === cid && x.type === 'S' && x.number === g.number)) continue;
      const cust = s.find('customers', (c) => c.clientId === cid && ((g.buyerPin && c.pin === g.buyerPin) || c.name.toLowerCase() === (g.buyerName || '').toLowerCase()));
      const pay = Object.entries(E.PAYMENT_TYPES).find(([, v]) => v.toLowerCase() === (g.payment || '').toLowerCase())?.[0] || '02';
      created.push(s.insert('invoices', { clientId: cid, type: 'S', number: g.number, date: g.date, buyerName: g.buyerName, buyerPin: g.buyerPin, customerId: cust?.id || null, b2b: cust ? cust.b2b : !!g.buyerPin, payment: pay, lines: g.lines, status: 'queued', source: 'import', importId: null, attempts: [] }));
    }
    const imp = s.insert('imports', { clientId: cid, at: nowIso(), file: meta.file, source: meta.source, rows: built.report.length, invoices: created.length, errors: built.report.filter((r) => r.issues.some((i) => i.level === 'error')).length, by: user(s).name });
    created.forEach((c) => s.update('invoices', c.id, { importId: imp.id }));
    return { imp, created };
  });
}

// ---------- seeding: sign history through the simulator so numbers, stock and VAT agree ----------
export function seedAll(s) {
  seedEtims(s);
  const at0 = (d) => `${d}T${String(8 + (d.charCodeAt(9) % 9)).padStart(2, '0')}:${String(d.charCodeAt(8) * 7 % 60).padStart(2, '0')}:00`;
  for (const inv of [...s.all('invoices')].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (inv.date <= '2026-12-19') { sendSeed(s, inv, at0(inv.date)); }
    else s.update('invoices', inv.id, { status: 'queued' });
  }
  // November credit notes
  for (const cl of s.all('clients')) {
    const nov = s.where('invoices', (x) => x.clientId === cl.id && x.status === 'signed' && x.date.slice(0, 7) === '2026-11' && x.lines.length > 1);
    [nov[2], nov[9]].filter(Boolean).forEach((orig, k) => {
      const l = orig.lines[0];
      const cn = makeCreditNote(s, orig, { reason: k ? ((device(s, cl.id) || {}).kind === 'OSCU' ? '06' : '09') : '03', lines: [{ ...l, origLine: 0, qty: k ? l.qty : Math.max(1, Math.floor(l.qty / 2)), price: k ? r2(l.price * 0.1) : l.price }], returnToStock: !k, note: k ? 'Price agreed after delivery' : 'Damaged in transit' });
      s.update('invoices', cn.id, { date: addDays(orig.date, 3) });
      sendSeed(s, s.get('invoices', cn.id), at0(addDays(orig.date, 3)));
    });
    // stock from accepted purchases
    for (const p of s.where('purchases', (x) => x.clientId === cl.id && x.status === '02')) for (const l of p.lines) { const it = s.get('items', l.itemId); if (it && it.productType !== 3) s.insert('moves', { clientId: cl.id, itemId: it.id, date: p.date, code: '02', qty: +l.qty, ref: p.number }); }
    // a past outage, resolved, with notice sent
    s.insert('outages', { clientId: cl.id, start: '2026-12-10T18:00:00', end: '2026-12-12T09:40:00', cause: 'KRA planned maintenance ran over', noticeDue: '2026-12-11T18:00:00', noticeSent: '2026-12-11T10:15:00', affected: cl.id === 1 ? 4 : 2 });
  }
  // supplier credit notes on the first client: one accepted in November (goods sent back), one waiting in December,
  // and one the supplier got wrong (more than the original invoice), which must be rejected
  { const k0 = s.all('clients')[0]; const acc = s.where('purchases', (x) => x.clientId === k0.id && x.status === '02' && x.lines.some((l) => l.itemId && l.taxType === 'B')).sort((a, b) => (a.date < b.date ? -1 : 1));
    const pick = (from, to) => acc.find((x) => x.date >= from && x.date <= to);
    const scn = (orig, { n, date, status, frac, returnGoods, reason, over }) => { const li = Math.max(0, orig.lines.findIndex((l) => l.itemId && l.taxType === 'B')); const l = orig.lines[li];
      const lines = [{ ...l, origLine: li, qty: over ? +l.qty + 5 : Math.max(1, Math.round(+l.qty * frac)) }];
      return s.insert('purchases', { clientId: k0.id, type: 'R', supplierId: orig.supplierId, supplierName: orig.supplierName, supplierPin: orig.supplierPin, number: `CN-${orig.number}-${n}`, date, received: date, lines, status, decided: status === '02' ? date : null, decidedBy: status === '02' ? 'Peter Kariuki' : null, origId: orig.id, origNumber: orig.number, origDate: orig.date, origCu: orig.cuInvoiceNo, reason, returnGoods: !!returnGoods, cuInvoiceNo: `KRACU${String(611000000 + orig.id * 131)}/${String(300 + n).padStart(6, '0')}` }); };
    const oct = pick('2026-10-01', '2026-10-31'); const nov = pick('2026-11-01', '2026-11-30'); const nov2 = acc.filter((x) => x.date >= '2026-11-01' && x.date <= '2026-11-30' && x.id !== nov?.id)[0];
    if (oct) { const c = scn(oct, { n: 1, date: '2026-11-06', status: '02', frac: 0.25, returnGoods: true, reason: '03' }); for (const l of c.lines) s.insert('moves', { clientId: k0.id, itemId: l.itemId, date: c.received, code: '12', qty: +l.qty, ref: c.number }); }
    if (nov) scn(nov, { n: 2, date: '2026-12-15', status: '01', frac: 0.5, returnGoods: false, reason: '09' });
    if (nov2) scn(nov2, { n: 3, date: '2026-12-18', status: '01', over: true, returnGoods: false, reason: '10' }); }
  // opening stock (at 1 October) set so that every item stays in stock through the sample period, as a real shop's would
  for (const it of s.all('items').filter((i) => i.productType !== 3)) {
    const mv = s.where('moves', (m) => m.itemId === it.id); let run = +it.opening || 0; let low = run; const sold = sum(mv.filter((m) => m.code === '11'), (m) => +m.qty);
    for (const m of mv.slice().sort((a, b) => (a.date < b.date ? -1 : 1))) { run += E.isIn(m.code) ? +m.qty : -m.qty; low = Math.min(low, run); }
    const buffer = Math.ceil(sold * 0.12) + 4; if (low < buffer) s.update('items', it.id, { opening: Math.ceil((+it.opening || 0) + buffer - low) });
  }
  // exports up to November are linked to their customs entries; December's are still waiting for the entry
  for (const inv of s.where('invoices', (x) => x.status === 'signed' && isExportSale(s, x) && x.date < '2026-12-01')) s.update('invoices', inv.id, { exportEntry: `2026${inv.clientId === s.all('clients')[0].id ? 'MLB' : 'MSA'}${String(4400000 + inv.id * 37).slice(0, 7)}` });
  // December: a duplicate-number failure and a blocked invoice on the first client, the rest queued
  const k = s.all('clients')[0];
  const dec = s.where('invoices', (x) => x.clientId === k.id && x.status === 'queued').sort((a, b) => (a.date < b.date ? -1 : 1));
  if (dec[0]) s.update('invoices', dec[0].id, { buyerPin: 'P05133442H', b2b: true, status: 'blocked', lastError: 'Buyer PIN P05133442H is not a valid KRA PIN (a letter A or P, nine digits, a letter).', issues: [{ level: 'error', field: 'buyerPin', msg: 'Buyer PIN P05133442H is not a valid KRA PIN (a letter A or P, nine digits, a letter).' }] });
  if (dec[1]) { const signedOne = s.find('invoices', (x) => x.clientId === k.id && x.status === 'signed' && x.date >= '2026-12-01'); if (signedOne) { s.update('invoices', dec[1].id, { number: signedOne.number, status: 'failed', lastError: `994 ${E.RESULT_CODES['994']}: invoice ${signedOne.number} was already received`, attempts: [{ at: '2026-12-21T09:12:00', code: '994', msg: `${E.RESULT_CODES['994']}: invoice ${signedOne.number} was already received` }] }); logCall(s, k.id, 'saveTrnsSalesOsdc', signedOne.number, { resultCd: '994', resultMsg: E.RESULT_CODES['994'] }, 233); } }
  // Kilele has approval before sending switched on: one invoice prepared by the clerk is waiting for the finance manager
  s.update('clients', k.id, { approval: true });
  const clerk = s.find('users', (u) => u.role === 'clerk');
  if (dec[2] && clerk) s.update('invoices', dec[2].id, { status: 'awaiting', preparedBy: clerk.name, preparedById: clerk.id, preparedAt: '2026-12-23T10:42:00' });
}
function sendSeed(s, inv, at) {
  const dev = device(s, inv.clientId); const st = dev.sim; st.online = true; st.now = at.replace('T', ' ');
  const res = E.transmit(inv, dev, st, 1); let r = res; let attempts = [];
  if (res.resultCd !== '000') { attempts.push({ at, code: res.resultCd, msg: res.resultMsg }); r = E.transmit(inv, dev, st, 2); }
  s.update('devices', dev.id, { sim: st });
  if (r.resultCd === '000') { const cl = s.get('clients', inv.clientId); s.update('invoices', inv.id, { status: 'signed', signed: { ...r.data, qr: E.qrUrl(cl.pin, dev.bhfId, r.data.rcptSign), mode: dev.mode }, attempts: [...attempts, { at, code: '000', msg: 'Signed' }] });
    for (const l of inv.lines) { const it = s.get('items', l.itemId); if (!it || it.productType === 3) continue; if (inv.type === 'S') s.insert('moves', { clientId: inv.clientId, itemId: it.id, date: inv.date, code: '11', qty: +l.qty, ref: inv.number }); else if (inv.returnToStock) s.insert('moves', { clientId: inv.clientId, itemId: it.id, date: inv.date, code: '03', qty: +l.qty, ref: inv.number }); }
  }
}

// ---------- accountant board ----------
export function clientSummary(s, cl, ym) {
  const inv = s.where('invoices', (x) => x.clientId === cl.id);
  const v = vatFor(s, cl.id, ym);
  const dev = device(s, cl.id);
  return {
    client: cl, device: dev,
    queued: inv.filter((x) => x.status === 'queued').length,
    retrying: inv.filter((x) => x.status === 'retrying').length,
    failed: inv.filter((x) => x.status === 'failed' || x.status === 'blocked').length,
    waiting: s.where('purchases', (p) => p.clientId === cl.id && p.status === '01').length,
    missing: matchBills(s, cl.id).filter((m) => m.state === 'missing').length,
    vatNet: v.net, output: v.output, input: v.input, dueDate: v.dueDate,
    openOutage: !!s.find('outages', (o) => o.clientId === cl.id && !o.end),
  };
}
