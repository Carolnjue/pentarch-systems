// Pentarch One business operations. Every function works on the store and posts balanced moves through the ledger.
import { r2, sum, addDays, monthStart, monthEnd, daysBetween } from './util.js';
import { postMove, acc, accByCode, LedgerError, accountBalance } from './ledger.js';
import { TAXES, WHT_RATES, computePayslip, workingDays, etimsSign, PAYE_BANDS } from './kenya.js';

export const TABLES = ['audit', 'boms', 'mos', 'posSessions', 'accounts', 'journals', 'moves', 'partners', 'products', 'warehouses', 'locations', 'stockMoves', 'layers', 'pickings',
  'leads', 'saleOrders', 'purchaseOrders', 'invoices', 'payments', 'statementLines', 'projects', 'tasks', 'timesheets', 'employees', 'leaves',
  'payruns', 'expenses', 'tickets', 'assets', 'users', 'activities', 'stages'];

export class OpError extends Error {}
const need = (c, m) => { if (!c) throw new OpError(m); };

// ---------- currency ----------
export function rateOn(store, cur, date) {
  if (!cur || cur === 'KES') return 1;
  const list = (store.setting('rates') || {})[cur] || [];
  let r = list[0]?.rate || 1;
  for (const x of list) if (x.date <= date) r = x.rate;
  return r;
}

// ---------- document lines ----------
export function lineCalc(l) {
  const sub = r2((+l.qty || 0) * (+l.price || 0) * (1 - (+l.discount || 0) / 100));
  const t = TAXES[l.taxCode] || { rate: 0 };
  const tax = r2(sub * t.rate);
  return { sub, tax, total: r2(sub + tax) };
}
export function docTotals(lines) {
  const calc = lines.map(lineCalc);
  const untaxed = sum(calc, (c) => c.sub), tax = sum(calc, (c) => c.tax);
  const byTax = {};
  lines.forEach((l, i) => { const k = l.taxCode || 'none'; byTax[k] = byTax[k] || { base: 0, tax: 0 }; byTax[k].base = r2(byTax[k].base + calc[i].sub); byTax[k].tax = r2(byTax[k].tax + calc[i].tax); });
  return { untaxed, tax, total: r2(untaxed + tax), byTax };
}

// ---------- stock ----------
export const internalLocs = (store, whId) => store.where('locations', (l) => l.type === 'internal' && (!whId || l.warehouseId === +whId)).map((l) => l.id);
export function locOf(store, type, whId) { return store.find('locations', (l) => l.type === type && (type !== 'internal' || l.warehouseId === +whId)); }
export function onHand(store, productId, whId) {
  const ids = new Set(internalLocs(store, whId));
  let q = 0;
  for (const m of store.all('stockMoves')) { if (m.productId !== productId) continue; if (ids.has(m.to)) q += m.qty; if (ids.has(m.from)) q -= m.qty; }
  return r2(q);
}
export function forecast(store, productId, whId) {
  let inc = 0, out = 0;
  for (const p of store.all('pickings')) {
    if (p.state === 'done' || p.state === 'cancel') continue;
    if (whId && p.warehouseId !== +whId) continue;
    for (const l of p.lines) if (l.productId === productId) { if (p.type === 'in') inc += l.qty; else if (p.type === 'out') out += l.qty; }
  }
  return { incoming: r2(inc), outgoing: r2(out), forecast: r2(onHand(store, productId, whId) + inc - out) };
}
export function stockValue(store, productId) {
  return sum(store.where('layers', (l) => l.productId === productId), (l) => l.remainingValue);
}
export function stockQtyValued(store, productId) { return sum(store.where('layers', (l) => l.productId === productId), (l) => l.remainingQty); }
export function unitCost(store, productId) {
  const q = stockQtyValued(store, productId); const v = stockValue(store, productId);
  if (q > 0) return r2(v / q);
  return store.get('products', productId)?.cost || 0;
}
function addLayer(store, productId, qty, unit, date, ref) {
  store.insert('layers', { productId, qty, unitCost: unit, value: r2(qty * unit), remainingQty: qty, remainingValue: r2(qty * unit), date, ref });
  const p = store.get('products', productId); if (p) p.cost = unitCost(store, productId);
}
// Takes stock out of valuation. FIFO consumes the oldest layers; average values the quantity at the running average.
function consume(store, productId, qty) {
  const p = store.get('products', productId);
  const layers = store.where('layers', (l) => l.productId === productId && l.remainingQty > 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
  const avail = sum(layers, (l) => l.remainingQty);
  if (avail + 1e-9 < qty) throw new OpError(`Not enough valued stock of ${p.name}: ${avail} available, ${qty} needed`);
  let value = 0;
  if (p.costMethod === 'average') {
    const totV = sum(layers, (l) => l.remainingValue);
    value = Math.abs(avail - qty) < 1e-9 ? totV : r2((totV / avail) * qty);
    let left = qty;
    for (const l of layers) { if (left <= 0) break; const take = Math.min(l.remainingQty, left); l.remainingQty = r2(l.remainingQty - take); left = r2(left - take); }
    // keep the remaining layers at the new running average, absorbing rounding in the last layer
    const rest = layers.filter((l) => l.remainingQty > 0); const restQty = sum(rest, (l) => l.remainingQty); const restV = r2(totV - value);
    let acc = 0; rest.forEach((l, i) => { l.remainingValue = i === rest.length - 1 ? r2(restV - acc) : r2((restV / restQty) * l.remainingQty); acc = r2(acc + l.remainingValue); });
    layers.filter((l) => l.remainingQty <= 0).forEach((l) => { l.remainingQty = 0; l.remainingValue = 0; });
  } else {
    let left = qty;
    for (const l of layers) {
      if (left <= 0) break;
      const take = Math.min(l.remainingQty, left);
      const tv = take === l.remainingQty ? l.remainingValue : r2(take * l.unitCost);
      value = r2(value + tv); l.remainingQty = r2(l.remainingQty - take); l.remainingValue = r2(l.remainingValue - tv); left = r2(left - take);
    }
  }
  p.cost = unitCost(store, productId);
  return value;
}

export function createPicking(store, { type, warehouseId, partnerId, origin, scheduledDate, lines, projectId = null, saleOrderId = null, purchaseOrderId = null, destWarehouseId = null }) {
  const wh = store.get('warehouses', warehouseId); need(wh, 'Choose a warehouse');
  const prefix = { in: 'IN', out: 'OUT', internal: 'INT', issue: 'ISS', adjust: 'ADJ' }[type];
  return store.insert('pickings', { name: store.seq(`${wh.code}/${prefix}/`, 5), type, warehouseId: wh.id, destWarehouseId, partnerId, origin, scheduledDate, projectId, saleOrderId, purchaseOrderId,
    state: 'ready', lines: lines.map((l) => ({ productId: +l.productId, qty: r2(l.qty), done: r2(l.qty), unitCost: l.unitCost ?? null, poLine: l.poLine ?? null, soLine: l.soLine ?? null })), doneDate: null });
}

export function validatePicking(store, pickingId, date) {
  return store.tx(() => {
    const pk = store.get('pickings', pickingId); need(pk && pk.state !== 'done' && pk.state !== 'cancel', 'This transfer is already done or cancelled');
    date = date || pk.scheduledDate;
    const wh = pk.warehouseId; const stockLoc = locOf(store, 'internal', wh).id;
    const glLines = [];
    // check availability for every line before anything moves
    if (['out', 'issue', 'internal'].includes(pk.type)) {
      const needQ = new Map();
      for (const l of pk.lines) { const p = store.get('products', l.productId); if (p.type === 'product') needQ.set(p.id, r2((needQ.get(p.id) || 0) + (l.done ?? l.qty))); }
      for (const [pid, q] of needQ) { const have = onHand(store, pid, wh); const p = store.get('products', pid); need(have + 1e-9 >= q, `Only ${have} ${p.uom || 'units'} of ${p.name} in ${store.get('warehouses', wh).name}; ${q} needed`); need(stockQtyValued(store, pid) + 1e-9 >= q || pk.type === 'internal', `Not enough valued stock of ${p.name}`); }
    }
    for (const l of pk.lines) {
      const p = store.get('products', l.productId); const q = r2(l.done ?? l.qty);
      if (!q) continue;
      if (p.type !== 'product') continue;
      if (pk.type === 'in') {
        const unit = r2(l.unitCost ?? p.cost);
        store.insert('stockMoves', { productId: p.id, qty: q, from: locOf(store, 'supplier').id, to: stockLoc, date, ref: pk.name, pickingId: pk.id, value: r2(q * unit) });
        addLayer(store, p.id, q, unit, date, pk.name);
        glLines.push({ account: '1300', debit: r2(q * unit), label: `${p.name} × ${q}`, productId: p.id, qty: q }, { account: '2010', credit: r2(q * unit), label: `${p.name} received not billed`, partnerId: pk.partnerId });
        if (pk.purchaseOrderId) { const po = store.get('purchaseOrders', pk.purchaseOrderId); const pl = po.lines[l.poLine]; if (pl) { pl.received = r2((pl.received || 0) + q); pl.receivedValue = r2((pl.receivedValue || 0) + q * unit); } }
      } else if (pk.type === 'out' || pk.type === 'issue') {
        const have = onHand(store, p.id, wh); need(have + 1e-9 >= q, `Only ${have} ${p.uom || 'units'} of ${p.name} in ${store.get('warehouses', wh).name}`);
        const v = consume(store, p.id, q);
        const to = pk.type === 'out' ? locOf(store, 'customer').id : locOf(store, 'job').id;
        store.insert('stockMoves', { productId: p.id, qty: q, from: stockLoc, to, date, ref: pk.name, pickingId: pk.id, value: v, projectId: pk.projectId });
        glLines.push({ account: '5000', debit: v, label: `${p.name} × ${q}`, projectId: pk.projectId, productId: p.id, qty: q }, { account: '1300', credit: v, label: `${p.name} out`, productId: p.id, qty: -q });
        if (pk.saleOrderId) { const so = store.get('saleOrders', pk.saleOrderId); const sl = so.lines[l.soLine]; if (sl) sl.delivered = r2((sl.delivered || 0) + q); }
      } else if (pk.type === 'internal') {
        const have = onHand(store, p.id, wh); need(have + 1e-9 >= q, `Only ${have} of ${p.name} at source`);
        store.insert('stockMoves', { productId: p.id, qty: q, from: stockLoc, to: locOf(store, 'internal', pk.destWarehouseId).id, date, ref: pk.name, pickingId: pk.id, value: 0 });
      } else if (pk.type === 'adjust') {
        // l.qty is the counted quantity; post the difference
        const have = onHand(store, p.id, wh); const diff = r2(q - have);
        l.diff = diff;
        if (diff > 0) { const unit = unitCost(store, p.id) || p.cost; store.insert('stockMoves', { productId: p.id, qty: diff, from: locOf(store, 'inventory').id, to: stockLoc, date, ref: pk.name, pickingId: pk.id, value: r2(diff * unit) }); addLayer(store, p.id, diff, unit, date, pk.name); glLines.push({ account: '1300', debit: r2(diff * unit), label: `Count gain ${p.name}` }, { account: '6900', credit: r2(diff * unit), label: `Count gain ${p.name}` }); }
        if (diff < 0) { const v = consume(store, p.id, -diff); store.insert('stockMoves', { productId: p.id, qty: -diff, from: stockLoc, to: locOf(store, 'inventory').id, date, ref: pk.name, pickingId: pk.id, value: v }); glLines.push({ account: '6900', debit: v, label: `Count loss ${p.name}` }, { account: '1300', credit: v, label: `Count loss ${p.name}` }); }
      }
    }
    // consumables/services on deliveries still update delivered quantities
    if (pk.saleOrderId) { const so = store.get('saleOrders', pk.saleOrderId); for (const l of pk.lines) { const p = store.get('products', l.productId); if (p.type !== 'product') { const sl = so.lines[l.soLine]; if (sl) sl.delivered = r2((sl.delivered || 0) + (l.done ?? l.qty)); } } }
    if (glLines.length) {
      const mv = postMove(store, { date, journal: 'STJ', ref: `${pk.name}${pk.origin ? ' · ' + pk.origin : ''}`, lines: glLines, sourceType: 'picking', sourceId: pk.id, partnerId: pk.partnerId });
      pk.moveId = mv && mv.id;
    }
    pk.state = 'done'; pk.doneDate = date;
    // partial receipt or delivery: the rest waits on a backorder, as in Odoo
    const rest = ['in', 'out'].includes(pk.type) ? pk.lines.map((l) => ({ ...l, qty: r2(l.qty - (l.done ?? l.qty)) })).filter((l) => l.qty > 0.0001) : [];
    if (rest.length) {
      const bo = createPicking(store, { type: pk.type, warehouseId: pk.warehouseId, partnerId: pk.partnerId, origin: pk.origin, scheduledDate: date, lines: rest.map((l) => ({ productId: l.productId, qty: l.qty, unitCost: l.unitCost, poLine: l.poLine, soLine: l.soLine })), projectId: pk.projectId, saleOrderId: pk.saleOrderId, purchaseOrderId: pk.purchaseOrderId });
      bo.backorderOf = pk.id; pk.backorderId = bo.id;
      const doc = pk.saleOrderId ? store.get('saleOrders', pk.saleOrderId) : pk.purchaseOrderId ? store.get('purchaseOrders', pk.purchaseOrderId) : null;
      if (doc) doc.pickingIds = [...(doc.pickingIds || []), bo.id];
    }
    pk.lines.forEach((l) => { l.qty = l.done ?? l.qty; });
    store.changed();
    return pk;
  });
}

// ---------- sales ----------
// Credit control for distributors: open balance plus this order against the customer's limit, and invoices more than 30 days overdue.
export function creditCheck(store, so, asAt) {
  const p = store.get('partners', so.partnerId); const limit = +p?.creditLimit || 0;
  const open = sum(store.where('invoices', (i) => i.partnerId === so.partnerId && i.state === 'posted' && i.type.startsWith('out')), (i) => r2(invoiceResidual(i) * (i.rate || 1)) * (i.type.endsWith('refund') ? -1 : 1));
  const overdue = sum(store.where('invoices', (i) => i.partnerId === so.partnerId && i.state === 'posted' && i.type === 'out' && invoiceResidual(i) > 0 && daysBetween(i.dueDate, asAt) > 30), (i) => r2(invoiceResidual(i) * (i.rate || 1)));
  const order = r2(docTotals(so.lines).total * rateOn(store, so.currency, asAt));
  const after = r2(open + order);
  const overLimit = limit > 0 && after > limit; const blocked = overLimit || overdue > 0;
  return { limit, open, overdue, order, after, overLimit, blocked, reason: overLimit ? `This order takes ${p.name} to KES ${after.toLocaleString('en-GB')} against a credit limit of KES ${limit.toLocaleString('en-GB')}` : overdue > 0 ? `${p.name} has KES ${overdue.toLocaleString('en-GB')} more than 30 days overdue` : '' };
}
export function confirmSale(store, soId, date, opts = {}) {
  return store.tx(() => {
    const so = store.get('saleOrders', soId); need(so && ['draft', 'sent'].includes(so.state), 'Only quotations can be confirmed');
    if (!opts.override && !store.system) { const cc = creditCheck(store, so, date || so.date); if (cc.blocked) { const e = new OpError(`${cc.reason}. An administrator or accountant can approve it.`); e.credit = cc; throw e; } }
    if (opts.override) { so.creditApproved = { by: opts.by || '', at: date }; so.creditRequest = null; }
    need(so.lines.length, 'Add at least one line');
    so.state = 'sale'; so.confirmDate = date || so.date;
    if (!so.name.startsWith('S')) so.name = store.seq('S', 5);
    const goods = so.lines.map((l, i) => ({ ...l, soLine: i })).filter((l) => store.get('products', l.productId)?.type === 'product');
    if (goods.length) { const pk = createPicking(store, { type: 'out', warehouseId: so.warehouseId, partnerId: so.partnerId, origin: so.name, scheduledDate: addDays(so.confirmDate, 2), lines: goods, projectId: so.projectId, saleOrderId: so.id }); so.pickingIds = [...(so.pickingIds || []), pk.id]; }
    if (so.leadId) { const ld = store.get('leads', so.leadId); if (ld) { ld.stage = 'won'; ld.closedDate = so.confirmDate; } }
    store.changed(); return so;
  });
}
// Credit approval queue: the sales rep asks, an accountant or administrator approves (confirming the order) or declines.
export function requestCreditApproval(store, soId, by, date) {
  return store.tx(() => {
    const so = store.get('saleOrders', soId); need(so && ['draft', 'sent'].includes(so.state), 'Only quotations can go for credit approval');
    const cc = creditCheck(store, so, date || so.date); need(cc.blocked, 'This order is within the credit limit, so it can be confirmed now');
    so.creditRequest = { by: by || '', at: date || so.date, reason: cc.reason, after: cc.after, limit: cc.limit, overdue: cc.overdue }; store.changed(); return so;
  });
}
export function creditRequests(store) { return store.where('saleOrders', (o) => o.creditRequest && ['draft', 'sent'].includes(o.state)); }
export function declineCredit(store, soId, by, note = '') {
  return store.tx(() => {
    const so = store.get('saleOrders', soId); need(so && so.creditRequest, 'There is no request on this quotation');
    so.creditRequest = null; so.creditDeclined = { by: by || '', note }; store.changed(); return so;
  });
}
export function invoiceableLines(store, so) {
  return so.lines.map((l, i) => {
    const p = store.get('products', l.productId);
    const basis = p && p.type === 'product' ? l.delivered || 0 : l.qty;
    return { ...l, soLine: i, qty: r2(basis - (l.invoiced || 0)) };
  }).filter((l) => l.qty > 0.0001);
}
export function createInvoiceFromSO(store, soId, date) {
  return store.tx(() => {
    const so = store.get('saleOrders', soId); need(so.state === 'sale', 'Confirm the order first');
    const lines = invoiceableLines(store, so); need(lines.length, 'Nothing to invoice yet. Deliver the goods first, or the order is fully invoiced.');
    const inv = createInvoice(store, { type: 'out', partnerId: so.partnerId, date: date || so.confirmDate, currency: so.currency, origin: so.name, saleOrderId: so.id, projectId: so.projectId,
      lines: lines.map((l) => ({ productId: l.productId, desc: l.desc, qty: l.qty, price: l.price, discount: l.discount, taxCode: l.taxCode, projectId: so.projectId, soLine: l.soLine })) });
    so.invoiceIds = [...(so.invoiceIds || []), inv.id];
    return inv;
  });
}

// ---------- purchase ----------
export function confirmPurchase(store, poId, date) {
  return store.tx(() => {
    const po = store.get('purchaseOrders', poId); need(po && ['rfq', 'sent'].includes(po.state), 'Only RFQs can be confirmed'); need(po.lines.length, 'Add at least one line');
    po.state = 'purchase'; po.confirmDate = date || po.date;
    const rate = rateOn(store, po.currency, po.confirmDate);
    const goods = po.lines.map((l, i) => ({ productId: l.productId, qty: l.qty, unitCost: r2(l.price * (1 - (l.discount || 0) / 100) * rate), poLine: i })).filter((l) => store.get('products', l.productId)?.type === 'product');
    if (goods.length) { const pk = createPicking(store, { type: 'in', warehouseId: po.warehouseId, partnerId: po.partnerId, origin: po.name, scheduledDate: po.expectedDate || addDays(po.confirmDate, 5), lines: goods, purchaseOrderId: po.id }); po.pickingIds = [...(po.pickingIds || []), pk.id]; }
    store.changed(); return po;
  });
}
export function billableLines(store, po) {
  return po.lines.map((l, i) => {
    const p = store.get('products', l.productId);
    const basis = p && p.type === 'product' ? l.received || 0 : l.qty;
    return { ...l, poLine: i, qty: r2(basis - (l.billed || 0)) };
  }).filter((l) => l.qty > 0.0001);
}
export function createBillFromPO(store, poId, date, supplierRef = '') {
  return store.tx(() => {
    const po = store.get('purchaseOrders', poId); need(po.state === 'purchase', 'Confirm the order first');
    const lines = billableLines(store, po); need(lines.length, 'Nothing to bill. Receive the goods first, or the order is fully billed.');
    const bill = createInvoice(store, { type: 'in', partnerId: po.partnerId, date: date || po.confirmDate, currency: po.currency, origin: po.name, purchaseOrderId: po.id, supplierRef,
      lines: lines.map((l) => ({ productId: l.productId, desc: l.desc, qty: l.qty, price: l.price, discount: l.discount, taxCode: l.taxCode, projectId: l.projectId || null, poLine: l.poLine })) });
    po.billIds = [...(po.billIds || []), bill.id];
    return bill;
  });
}

// ---------- invoices and bills ----------
const INV_PREFIX = { out: 'INV', in: 'BILL', out_refund: 'RINV', in_refund: 'RBILL' };
export function createInvoice(store, d) {
  const partner = store.get('partners', d.partnerId); need(partner, 'Choose a customer or supplier');
  const date = d.date;
  const terms = d.paymentTermDays ?? partner.paymentTermDays ?? 30;
  return store.insert('invoices', { type: d.type, name: 'Draft', partnerId: partner.id, date, dueDate: d.dueDate || addDays(date, terms), currency: d.currency || partner.currency || 'KES',
    origin: d.origin || '', saleOrderId: d.saleOrderId || null, purchaseOrderId: d.purchaseOrderId || null, projectId: d.projectId || null, supplierRef: d.supplierRef || '', etimsRef: d.etimsRef || '',
    lines: d.lines.map((l) => ({ productId: l.productId ? +l.productId : null, desc: l.desc || store.get('products', l.productId)?.name || '', qty: r2(l.qty), price: r2(l.price), discount: +l.discount || 0, taxCode: l.taxCode, accountCode: l.accountCode || null, projectId: l.projectId || null, soLine: l.soLine ?? null, poLine: l.poLine ?? null })),
    state: 'draft', payments: [], reversedId: d.reversedId || null, notes: d.notes || '' });
}
export function invoiceTotals(inv) { return docTotals(inv.lines); }
export function invoicePaid(inv) { return sum(inv.payments || [], (p) => p.amount); }
export function invoiceResidual(inv) { return inv.state === 'posted' ? r2(invoiceTotals(inv).total - invoicePaid(inv)) : 0; }
export function paymentState(inv) {
  if (inv.state !== 'posted') return inv.state;
  const res = invoiceResidual(inv), tot = invoiceTotals(inv).total;
  if (res <= 0.004) return 'paid'; if (res < tot - 0.004) return 'partial'; return 'not_paid';
}
function lineAccount(store, inv, l) {
  const p = l.productId ? store.get('products', l.productId) : null;
  const sale = inv.type === 'out' || inv.type === 'out_refund';
  if (l.accountCode) return l.accountCode;
  if (sale) return p?.incomeAccount || '4000';
  if (p && p.type === 'product' && l.poLine != null && inv.type === 'in') return '2010';
  if (p && p.type === 'product') return '5000'; // stock is only valued through receipts
  return p?.expenseAccount || '6150';
}
export function postInvoice(store, invId, opts = {}) {
  return store.tx(() => {
    const inv = store.get('invoices', invId); need(inv && inv.state === 'draft', 'Only draft invoices can be posted');
    need(inv.lines.length, 'Add at least one line');
    const sale = inv.type === 'out' || inv.type === 'out_refund';
    const refund = inv.type.endsWith('refund');
    const rate = rateOn(store, inv.currency, inv.date); inv.rate = rate;
    const sign = (sale ? -1 : 1) * (refund ? -1 : 1); // +1 means the line amount is a debit
    const lines = []; let totalKES = 0; let totalCur = 0;
    const taxAgg = {};
    for (const l of inv.lines) {
      const c = lineCalc(l); const kes = r2(c.sub * rate); const tkes = r2(c.tax * rate);
      const code = lineAccount(store, inv, l);
      const p = l.productId ? store.get('products', l.productId) : null;
      if (code === '2010' && !refund) {
        // clear goods received not invoiced at the receipt value; any price difference goes to cost of sales
        const po = store.get('purchaseOrders', inv.purchaseOrderId); const pl = po?.lines[l.poLine];
        const unitRec = pl && pl.received ? (pl.receivedValue || 0) / pl.received : kes / (l.qty || 1);
        const grni = r2(unitRec * l.qty);
        lines.push({ account: '2010', debit: grni, label: l.desc, taxCode: l.taxCode, base: kes, productId: l.productId, projectId: l.projectId });
        if (Math.abs(kes - grni) > 0.004) lines.push({ account: '5000', debit: r2(kes - grni), label: `Price difference ${l.desc}`, projectId: l.projectId });
      } else {
        const amt = r2(kes * sign);
        lines.push({ account: code, debit: amt > 0 ? amt : 0, credit: amt < 0 ? -amt : 0, label: l.desc, taxCode: l.taxCode, base: r2(kes * (refund ? -1 : 1)), productId: l.productId, projectId: l.projectId || inv.projectId, qty: l.qty });
      }
      if (l.taxCode) { taxAgg[l.taxCode] = taxAgg[l.taxCode] || { kes: 0, base: 0 }; taxAgg[l.taxCode].kes = r2(taxAgg[l.taxCode].kes + tkes); taxAgg[l.taxCode].base = r2(taxAgg[l.taxCode].base + kes); }
      totalKES = r2(totalKES + kes + tkes); totalCur = r2(totalCur + c.total);
      if (l.soLine != null && inv.saleOrderId) { const sl = store.get('saleOrders', inv.saleOrderId).lines[l.soLine]; if (sl) sl.invoiced = r2((sl.invoiced || 0) + (refund ? -l.qty : l.qty)); }
      if (l.poLine != null && inv.purchaseOrderId) { const pl = store.get('purchaseOrders', inv.purchaseOrderId).lines[l.poLine]; if (pl) pl.billed = r2((pl.billed || 0) + (refund ? -l.qty : l.qty)); }
    }
    for (const [code, t] of Object.entries(taxAgg)) {
      if (!t.kes) continue;
      const amt = r2(t.kes * sign);
      lines.push({ account: sale ? '2100' : '1200', debit: amt > 0 ? amt : 0, credit: amt < 0 ? -amt : 0, label: TAXES[code].name, taxCode: code, base: r2(t.base * (refund ? -1 : 1)), tax: true });
    }
    const ctl = sale ? '1100' : '2000';
    const camt = r2(totalKES * -sign);
    lines.push({ account: ctl, debit: camt > 0 ? camt : 0, credit: camt < 0 ? -camt : 0, label: inv.origin || INV_PREFIX[inv.type], partnerId: inv.partnerId, currency: inv.currency, amountCurrency: r2(totalCur * -sign) });
    const yr = inv.date.slice(0, 4);
    inv.name = store.seq(`${INV_PREFIX[inv.type]}/${yr}/`, 5);
    const mv = postMove(store, { date: inv.date, journal: sale ? 'INV' : 'BILL', ref: inv.name, name: inv.name, lines, sourceType: 'invoice', sourceId: inv.id, partnerId: inv.partnerId });
    inv.moveId = mv.id; inv.state = 'posted'; inv.totalKES = totalKES;
    if (sale && store.setting('etims') !== false) { const n = (store.setting('etimsCounter') || 0) + 1; store.setting('etimsCounter', n); const orig = refund && inv.reversedId ? store.get('invoices', inv.reversedId) : null; inv.etims = etimsSign({ ...inv, total: totalCur, invoiceDate: inv.date, kind: refund ? 'credit note' : 'invoice', originalCu: orig?.etims?.cuInvoiceNo || null }, store.setting('company').pin, n); }
    if (refund && inv.reversedId) { const orig = store.get('invoices', inv.reversedId); const apply = Math.min(invoiceResidual(orig), totalCur); if (apply > 0) { orig.payments.push({ refundId: inv.id, amount: r2(apply), date: inv.date }); inv.payments.push({ invoiceId: orig.id, amount: r2(apply), date: inv.date }); } }
    store.changed(); return inv;
  });
}
export function createRefund(store, invId, date, reason = '') {
  const inv = store.get('invoices', invId); need(inv && inv.state === 'posted' && !inv.type.endsWith('refund'), 'Credit notes are made from posted invoices');
  return createInvoice(store, { type: inv.type + '_refund', partnerId: inv.partnerId, date, currency: inv.currency, origin: `Reversal of ${inv.name}${reason ? ': ' + reason : ''}`, reversedId: inv.id, lines: inv.lines.map((l) => ({ ...l, soLine: null, poLine: null })), paymentTermDays: 0, supplierRef: inv.supplierRef });
}
export function cancelDraftInvoice(store, invId) { const inv = store.get('invoices', invId); need(inv.state === 'draft', 'Posted invoices are reversed with a credit note'); inv.state = 'cancelled'; store.changed(); }

// Register a payment against one invoice/bill. amount is cash in the invoice currency; wht/whvat are amounts the other side withheld (or we withheld).
export function registerPayment(store, { invoiceId, journal, date, amount, method = 'bank', ref = '', wht = 0, whvat = 0, statementLineId = null, phone = '', certNo = '' }) {
  return store.tx(() => {
    const inv = store.get('invoices', invoiceId); need(inv && inv.state === 'posted', 'Post the invoice first');
    const jr = store.find('journals', (j) => j.code === journal || j.id === +journal); need(jr && jr.type === 'bank', 'Choose a bank, M-Pesa or cash account');
    amount = r2(amount); wht = r2(wht || 0); whvat = r2(whvat || 0);
    const settled = r2(amount + wht + whvat);
    need(settled > 0, 'Enter an amount');
    const residual = invoiceResidual(inv); need(settled <= residual + 0.01, `That is more than the ${r2(residual)} ${inv.currency} still open`);
    const sale = inv.type === 'out'; const refund = inv.type.endsWith('refund');
    const invRate = inv.rate || 1; const payRate = rateOn(store, inv.currency, date);
    const bankAcc = store.get('accounts', jr.accountId);
    // payment in the bank's currency: a USD account takes USD, a KES account takes KES at today's rate
    const cashKES = r2(amount * payRate);
    const ctlKES = r2(settled * invRate);
    const inbound = (sale && !refund) || (inv.type === 'in_refund');
    const L = [];
    const bankCur = jr.currency || 'KES';
    const bankAmtCur = bankCur === inv.currency ? amount : bankCur === 'KES' ? cashKES : r2(cashKES / rateOn(store, bankCur, date));
    if (inbound) {
      L.push({ accountId: bankAcc.id, debit: cashKES, label: `${inv.name} ${ref}`.trim(), currency: bankCur, amountCurrency: bankAmtCur });
      if (wht) L.push({ account: '1150', debit: r2(wht * payRate), label: `Income tax withheld by customer on ${inv.name}` });
      if (whvat) L.push({ account: '1160', debit: r2(whvat * payRate), label: `VAT withheld by customer on ${inv.name}` });
      L.push({ account: sale ? '1100' : '2000', credit: ctlKES, label: inv.name, partnerId: inv.partnerId, currency: inv.currency, amountCurrency: -settled });
    } else {
      L.push({ account: inv.type === 'in' ? '2000' : '1100', debit: ctlKES, label: inv.name, partnerId: inv.partnerId, currency: inv.currency, amountCurrency: settled });
      if (wht) L.push({ account: '2270', credit: r2(wht * payRate), label: `Withholding tax on ${inv.name}` });
      if (whvat) L.push({ account: '2275', credit: r2(whvat * payRate), label: `Withholding VAT on ${inv.name}` });
      L.push({ accountId: bankAcc.id, credit: cashKES, label: `${inv.name} ${ref}`.trim(), currency: bankCur, amountCurrency: -bankAmtCur });
    }
    const dr = sum(L, (l) => l.debit || 0), cr = sum(L, (l) => l.credit || 0); const diff = r2(dr - cr);
    if (Math.abs(diff) > 0.004) L.push(diff > 0 ? { account: '4900', credit: diff, label: 'Exchange difference' } : { account: '7000', debit: -diff, label: 'Exchange difference' });
    const pay = store.insert('payments', { name: store.seq(`${jr.code}/${date.slice(0, 4)}/`, 5), type: inbound ? 'inbound' : 'outbound', partnerId: inv.partnerId, journalId: jr.id, date, amount, currency: inv.currency, rate: payRate, method, ref, wht, whvat, certNo, invoiceId: inv.id, statementLineId, phone, amountKES: cashKES });
    const mv = postMove(store, { date, journal: jr, ref: `${pay.name} · ${inv.name}`, lines: L, sourceType: 'payment', sourceId: pay.id, partnerId: inv.partnerId, name: pay.name });
    pay.moveId = mv.id;
    inv.payments.push({ paymentId: pay.id, amount: settled, date });
    if (statementLineId) { const sl = store.get('statementLines', statementLineId); if (sl) { sl.state = 'matched'; sl.paymentId = pay.id; } }
    store.changed(); return pay;
  });
}

// ---------- bank and M-Pesa reconciliation ----------
export function statementSuggestions(store, line) {
  const out = [];
  const jr = store.get('journals', line.journalId);
  // 1. existing unreconciled payments on this account with the same amount
  for (const p of store.where('payments', (p) => p.journalId === jr.id && !p.statementLineId)) {
    const signed = p.type === 'inbound' ? p.amountKES : -p.amountKES;
    if (Math.abs(signed - line.amount) < 0.01) out.push({ kind: 'payment', payment: p, score: 3 + (Math.abs(daysBetween(p.date, line.date)) < 4 ? 1 : 0) });
  }
  // 2. open invoices whose number appears in the reference, or whose open amount matches
  const ref = `${line.ref || ''} ${line.label || ''}`.toUpperCase();
  for (const inv of store.where('invoices', (i) => i.state === 'posted' && invoiceResidual(i) > 0.004 && i.currency === 'KES')) {
    const isIn = inv.type === 'out'; if ((line.amount > 0) !== isIn) continue;
    const res = invoiceResidual(inv);
    const tail = inv.name.split('/').pop();
    const byRef = line.billRef === inv.name || ref.includes('ACC ' + tail) || ref.includes(inv.name.toUpperCase());
    const byAmt = Math.abs(res - Math.abs(line.amount)) < 0.01;
    if (byRef || byAmt) out.push({ kind: 'invoice', invoice: inv, score: (byRef ? 3 : 0) + (byAmt ? 2 : 0) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}
export function matchStatementToPayment(store, lineId, paymentId) {
  const l = store.get('statementLines', lineId); const p = store.get('payments', paymentId);
  l.state = 'matched'; l.paymentId = p.id; p.statementLineId = l.id; store.changed();
}
export function matchStatementToInvoice(store, lineId, invoiceId) {
  const l = store.get('statementLines', lineId); const inv = store.get('invoices', invoiceId);
  const jr = store.get('journals', l.journalId);
  const res = invoiceResidual(inv);
  const amt = Math.min(res, Math.abs(l.amount));
  const pay = registerPayment(store, { invoiceId: inv.id, journal: jr.code, date: l.date, amount: amt, method: jr.subtype === 'mpesa' ? 'mpesa' : 'bank', ref: l.ref, statementLineId: l.id });
  pay.statementLineId = l.id; store.changed(); return pay;
}
export function writeOffStatement(store, lineId, accountCode, label, taxCode = null) {
  return store.tx(() => {
    const l = store.get('statementLines', lineId); const jr = store.get('journals', l.journalId);
    const amt = Math.abs(l.amount); const inflow = l.amount > 0;
    let base = amt, vat = 0;
    if (taxCode === 'PVAT16') { base = r2(amt / 1.16); vat = r2(amt - base); }
    const L = inflow ? [{ accountId: jr.accountId, debit: amt, label }, { account: accountCode, credit: amt, label }]
      : [{ account: accountCode, debit: base, label, taxCode, base }, ...(vat ? [{ account: '1200', debit: vat, label: 'VAT 16% (purchases)', taxCode: 'PVAT16', base, tax: true }] : []), { accountId: jr.accountId, credit: amt, label }];
    const mv = postMove(store, { date: l.date, journal: jr, ref: l.ref || label, lines: L, sourceType: 'statement', sourceId: l.id });
    l.state = 'matched'; l.moveId = mv.id; store.changed(); return mv;
  });
}
export function bankBalances(store, journalId) {
  const jr = store.get('journals', journalId);
  const book = accountBalance(store, store.get('accounts', jr.accountId).code);
  const lines = store.where('statementLines', (l) => l.journalId === jr.id);
  const stmt = r2((jr.statementOpening || 0) + sum(lines, (l) => l.amount));
  const open = lines.filter((l) => l.state !== 'matched');
  const unpresented = store.where('payments', (p) => jr.statementFrom && p.journalId === jr.id && !p.statementLineId && p.date >= jr.statementFrom);
  return { book, stmt, toReconcile: open.length, openLines: open, unpresented };
}

// ---------- VAT ----------
export function vatReport(store, from, to) {
  const rows = { standard: { base: 0, tax: 0 }, zero: { base: 0, tax: 0 }, exempt: { base: 0, tax: 0 }, pstandard: { base: 0, tax: 0 }, pzero: { base: 0, tax: 0 }, pexempt: { base: 0, tax: 0 }, pnonvat: { base: 0, tax: 0 } };
  const detail = [];
  for (const m of store.all('moves')) {
    if (m.state !== 'posted' || m.date < from || m.date > to) continue;
    for (const l of m.lines) {
      if (!l.taxCode) continue; const t = TAXES[l.taxCode]; if (!t) continue;
      const key = (t.use === 'purchase' ? 'p' : '') + t.box;
      if (l.tax) rows[key].tax = r2(rows[key].tax + (t.use === 'sale' ? l.credit - l.debit : l.debit - l.credit));
      else { rows[key].base = r2(rows[key].base + l.base); detail.push({ date: m.date, move: m.name, partnerId: m.partnerId, taxCode: l.taxCode, base: l.base, label: l.label, sourceType: m.sourceType, sourceId: m.sourceId }); }
    }
  }
  const whvat = sum(store.where('payments', (p) => p.date >= from && p.date <= to && p.type === 'inbound' && p.whvat), (p) => r2(p.whvat * (p.rate || 1)));
  const output = rows.standard.tax, input = rows.pstandard.tax;
  const bills = store.where('invoices', (i) => i.type === 'in' && i.state === 'posted' && i.date >= from && i.date <= to && docTotals(i.lines).tax > 0);
  const missingEtims = bills.filter((b) => !b.etimsRef);
  return { rows, output, input, whvat, net: r2(output - input - whvat), detail, missingEtims, bills };
}
export function remitWithholding(store, journal, date) {
  const jr = store.find('journals', (j) => j.code === journal);
  const L = []; for (const [a, l] of [['2270', 'Withholding income tax remitted'], ['2275', 'Withholding VAT remitted']]) { const b = accountBalance(store, a, { to: date }); if (b < -0.004) L.push({ account: a, debit: r2(-b), label: l }); }
  need(L.length, 'There is no withholding tax to remit');
  L.push({ accountId: jr.accountId, credit: sum(L, (x) => x.debit), label: 'Withholding tax to KRA' });
  return postMove(store, { date, journal: jr, ref: `Withholding tax remittance ${date.slice(0, 7)}`, lines: L, sourceType: 'tax' });
}
export function settleVat(store, from, to, date) {
  const v = vatReport(store, from, to);
  const out = accountBalance(store, '2100', { to }), inp = accountBalance(store, '1200', { to }), wh = accountBalance(store, '1160', { to });
  const L = [{ account: '2100', debit: r2(-out), label: 'Clear output VAT' }, { account: '1200', credit: r2(inp), label: 'Clear input VAT' }];
  if (wh) L.push({ account: '1160', credit: r2(wh), label: 'Apply VAT withheld' });
  const net = r2(-out - inp - wh);
  L.push(net >= 0 ? { account: '2120', credit: net, label: `VAT payable ${from.slice(0, 7)}` } : { account: '1210', debit: -net, label: `VAT credit carried forward ${from.slice(0, 7)}` });
  postMove(store, { date, journal: 'MISC', ref: `VAT return ${from.slice(0, 7)}`, lines: L, sourceType: 'vat', narration: `VAT3 for ${from} to ${to}` });
  return { ...v, settled: net };
}

// ---------- payroll ----------
export function payrollRules(store) { return { bands: store.setting('payeBands') || PAYE_BANDS }; }
export function unpaidLeaveDays(store, empId, from, to) {
  let d = 0;
  for (const l of store.where('leaves', (x) => x.employeeId === empId && x.type === 'UNP' && x.state === 'approved')) {
    const a = l.from > from ? l.from : from, b = l.to < to ? l.to : to; if (a <= b) d += workingDays(a, b);
  }
  return d;
}
export function draftPayrun(store, period) {
  const from = period + '-01', to = monthEnd(from);
  need(!store.find('payruns', (p) => p.period === period && p.state !== 'cancelled'), `There is already a payroll for ${period}`);
  const wd = workingDays(from, to);
  const slips = store.where('employees', (e) => e.active !== false && e.hireDate <= to).map((e) => {
    const unpaid = unpaidLeaveDays(store, e.id, from, to);
    const c = e.contract;
    const deductUnpaid = r2((c.basic / wd) * unpaid);
    const inputs = { basic: r2(c.basic - deductUnpaid), house: c.house || 0, transport: c.transport || 0, otherAllowance: c.otherAllowance || 0, overtime: 0, bonus: 0, pension: c.pension || 0, insurancePremium: c.insurancePremium || 0, sacco: c.sacco || 0, loan: c.loan || 0, advance: 0, helb: c.helb || 0, unpaidDays: unpaid };
    // staff advances recovered this month
    const adv = store.where('expenses', (x) => x.kind === 'advance' && x.employeeId === e.id && x.state === 'paid' && !x.recovered && x.date <= to);
    inputs.advance = sum(adv, (a) => a.amount); inputs.advanceIds = adv.map((a) => a.id);
    return { employeeId: e.id, inputs, result: computePayslip(inputs, to, payrollRules(store)) };
  });
  return store.insert('payruns', { name: `Payroll ${period}`, period, from, to, state: 'draft', slips, workingDays: wd });
}
export function recomputeSlip(store, run, idx) { const s = run.slips[idx]; s.result = computePayslip(s.inputs, run.to, payrollRules(store)); store.changed(); }
export function payrunTotals(run) {
  const k = ['gross', 'basic', 'allowances', 'overtime', 'bonus', 'nssf', 'shif', 'ahl', 'paye', 'pensionEmp', 'otherDeductions', 'sacco', 'loan', 'helb', 'advance', 'net', 'nssfEr', 'ahlEr', 'nita', 'employerCost', 'taxable', 'relief'];
  return Object.fromEntries(k.map((x) => [x, sum(run.slips, (s) => s.result[x])]));
}
export function postPayrun(store, runId, date) {
  return store.tx(() => {
    const run = store.get('payruns', runId); need(run.state === 'draft', 'Only a draft payroll can be posted');
    const t = payrunTotals(run);
    const deps = new Map();
    for (const s of run.slips) { const e = store.get('employees', s.employeeId); const pj = e.defaultProjectId || null; deps.set(pj, r2((deps.get(pj) || 0) + s.result.gross)); }
    const L = [{ account: '6000', debit: t.gross, label: `Gross pay ${run.period}` },
      { account: '6010', debit: t.nssfEr, label: 'Employer NSSF' }, { account: '6020', debit: t.ahlEr, label: 'Employer Housing Levy' }, { account: '6030', debit: t.nita, label: 'NITA levy' },
      { account: '2250', credit: t.net, label: 'Net salaries payable' }, { account: '2200', credit: t.paye, label: 'PAYE' }, { account: '2210', credit: r2(t.nssf + t.nssfEr), label: 'NSSF (employee + employer)' },
      { account: '2220', credit: t.shif, label: 'SHIF' }, { account: '2230', credit: r2(t.ahl + t.ahlEr), label: 'Affordable Housing Levy (1.5% + 1.5%)' }, { account: '2240', credit: t.nita, label: 'NITA' },
      { account: '2260', credit: r2(t.pensionEmp + t.sacco + t.loan + t.helb), label: 'Pension, SACCO, loan and HELB deductions' }, { account: '1110', credit: t.advance, label: 'Salary advances recovered' }];
    const mv = postMove(store, { date: date || run.to, journal: 'PAY', ref: run.name, lines: L, sourceType: 'payrun', sourceId: run.id });
    run.moveId = mv.id; run.state = 'posted'; run.postedDate = date || run.to;
    for (const s of run.slips) for (const id of s.inputs.advanceIds || []) { const x = store.get('expenses', id); if (x) x.recovered = run.id; }
    store.changed(); return run;
  });
}
export function payNetSalaries(store, runId, journal, date) {
  return store.tx(() => {
    const run = store.get('payruns', runId); need(run.state === 'posted', 'Post the payroll first');
    const jr = store.find('journals', (j) => j.code === journal); const t = payrunTotals(run);
    const mv = postMove(store, { date, journal: jr, ref: `Net pay ${run.period}`, lines: [{ account: '2250', debit: t.net, label: `Net pay ${run.period}` }, { accountId: jr.accountId, credit: t.net, label: `Salaries ${run.period}` }], sourceType: 'payrun-pay', sourceId: run.id });
    run.state = 'paid'; run.paidDate = date; run.payMoveId = mv.id; store.changed(); return run;
  });
}
export function remitStatutory(store, runId, journal, date) {
  return store.tx(() => {
    const run = store.get('payruns', runId); need(['posted', 'paid'].includes(run.state), 'Post the payroll first'); need(!run.remitted, 'Already remitted');
    const jr = store.find('journals', (j) => j.code === journal); const t = payrunTotals(run);
    const items = [['2200', t.paye, 'PAYE to KRA'], ['2210', r2(t.nssf + t.nssfEr), 'NSSF'], ['2220', t.shif, 'SHIF to SHA'], ['2230', r2(t.ahl + t.ahlEr), 'Housing Levy to KRA'], ['2240', t.nita, 'NITA'], ['2260', r2(t.pensionEmp + t.sacco + t.loan + t.helb), 'Pension, SACCO, loans and HELB']];
    const L = items.filter((x) => x[1]).map(([a, v, l]) => ({ account: a, debit: v, label: `${l} ${run.period}` }));
    L.push({ accountId: jr.accountId, credit: sum(L, (l) => l.debit), label: `Statutory remittances ${run.period}` });
    postMove(store, { date, journal: jr, ref: `Statutory ${run.period}`, lines: L, sourceType: 'payrun-remit', sourceId: run.id });
    run.remitted = date; store.changed(); return run;
  });
}

// ---------- expenses, petty cash, advances ----------
export function approveExpense(store, id, date) {
  return store.tx(() => {
    const x = store.get('expenses', id); need(['draft', 'submitted'].includes(x.state), 'Already processed');
    const base = x.taxCode === 'PVAT16' ? r2(x.amount / 1.16) : x.amount; const vat = r2(x.amount - base);
    const e = store.get('employees', x.employeeId);
    if (x.kind === 'advance') { x.state = 'approved'; store.changed(); return x; }
    const cr = x.paidBy === 'petty' ? { account: '1030', credit: x.amount, label: `Petty cash: ${x.desc}` } : x.paidBy === 'company' ? { account: '1020', credit: x.amount, label: x.desc } : { account: '2280', credit: x.amount, label: `Owed to ${e?.name || 'employee'}`, partnerId: null };
    const L = [{ account: x.accountCode, debit: base, label: x.desc, projectId: x.projectId || null, taxCode: x.taxCode || null, base }, ...(vat ? [{ account: '1200', debit: vat, label: 'VAT 16% (purchases)', taxCode: 'PVAT16', base, tax: true }] : []), cr];
    const mv = postMove(store, { date: date || x.date, journal: x.paidBy === 'petty' ? 'PETTY' : 'MISC', ref: `${x.name} · ${x.desc}`, lines: L, sourceType: 'expense', sourceId: x.id });
    x.moveId = mv.id; x.state = x.paidBy === 'employee' ? 'posted' : 'paid'; store.changed(); return x;
  });
}
export function reimburseExpense(store, id, journal, date) {
  return store.tx(() => {
    const x = store.get('expenses', id); const jr = store.find('journals', (j) => j.code === journal);
    if (x.kind === 'advance') { need(x.state === 'approved', 'Approve the advance first'); postMove(store, { date, journal: jr, ref: `${x.name} salary advance`, lines: [{ account: '1110', debit: x.amount, label: x.desc }, { accountId: jr.accountId, credit: x.amount, label: x.desc }], sourceType: 'expense', sourceId: x.id }); x.state = 'paid'; store.changed(); return x; }
    need(x.state === 'posted', 'Approve the claim first');
    postMove(store, { date, journal: jr, ref: `${x.name} reimbursement`, lines: [{ account: '2280', debit: x.amount, label: x.desc }, { accountId: jr.accountId, credit: x.amount, label: `Reimburse ${x.desc}` }], sourceType: 'expense', sourceId: x.id });
    x.state = 'paid'; x.paidDate = date; store.changed(); return x;
  });
}
export function topUpPetty(store, amount, journal, date) {
  const jr = store.find('journals', (j) => j.code === journal);
  return postMove(store, { date, journal: 'PETTY', ref: 'Petty cash top-up', lines: [{ account: '1030', debit: amount, label: 'Petty cash top-up' }, { accountId: jr.accountId, credit: amount, label: 'Petty cash top-up' }], sourceType: 'petty' });
}

// ---------- projects / job costing ----------
export function costRate(store, emp) { const r = computePayslip(emp.contract, '2026-12-31', payrollRules(store)); return r2(r.employerCost / 173.33); }
export function jobCosting(store, projectId) {
  const lines = [];
  for (const m of store.all('moves')) { if (m.state !== 'posted') continue; for (const l of m.lines) if (l.projectId === projectId) lines.push({ ...l, date: m.date, move: m.name, journalId: m.journalId, sourceType: m.sourceType }); }
  const accType = (id) => store.get('accounts', id);
  let revenue = 0, materials = 0, subcontract = 0, expenses = 0;
  for (const l of lines) {
    const a = accType(l.accountId); if (!a) continue;
    if (a.type === 'income') revenue += l.credit - l.debit;
    else if (a.code === '5000') materials += l.debit - l.credit;
    else if (a.code === '5010') subcontract += l.debit - l.credit;
    else if (['expense', 'cogs', 'other_expense'].includes(a.type)) expenses += l.debit - l.credit;
  }
  const ts = store.where('timesheets', (t) => t.projectId === projectId);
  const labour = sum(ts, (t) => t.hours * (t.rate || 0));
  const hours = sum(ts, (t) => t.hours);
  const cost = r2(materials + subcontract + expenses + labour);
  const p = store.get('projects', projectId);
  const so = p?.saleOrderId ? store.get('saleOrders', p.saleOrderId) : null;
  const contract = so ? docTotals(so.lines).untaxed : p?.contractValue || 0;
  return { revenue: r2(revenue), materials: r2(materials), subcontract: r2(subcontract), expenses: r2(expenses), labour, hours, cost, margin: r2(revenue - cost), marginPct: revenue ? ((revenue - cost) / revenue) * 100 : 0, contract, budget: p?.budget || 0, lines, timesheets: ts };
}

// ---------- assets ----------
export function depreciateMonth(store, period) {
  const date = monthEnd(period + '-01');
  const L = [];
  for (const a of store.where('assets', (x) => x.state === 'running' && x.startDate <= date)) {
    if ((a.posted || []).includes(period)) continue;
    const monthly = r2((a.cost - (a.salvage || 0)) / a.lifeMonths);
    const done = (a.posted || []).length; if (done >= a.lifeMonths) continue;
    L.push({ account: a.expenseAccount || '6800', debit: monthly, label: `Depreciation ${a.name}` }, { account: a.depAccount || '1590', credit: monthly, label: `Depreciation ${a.name}` });
    a.posted = [...(a.posted || []), period];
  }
  if (!L.length) return null;
  return postMove(store, { date, journal: 'MISC', ref: `Depreciation ${period}`, lines: L, sourceType: 'depreciation' });
}
export function assetBook(a) { const monthly = r2((a.cost - (a.salvage || 0)) / a.lifeMonths); const acc = r2(monthly * (a.posted || []).length + (a.openingDep || 0)); return { monthly, accumulated: acc, nbv: r2(a.cost - acc) }; }

// ---------- aged balances ----------
export function aged(store, kind, asAt) {
  const types = kind === 'ar' ? ['out', 'out_refund'] : ['in', 'in_refund'];
  const rows = new Map();
  for (const inv of store.where('invoices', (i) => types.includes(i.type) && i.state === 'posted' && i.date <= asAt)) {
    const res = invoiceResidual(inv); if (Math.abs(res) < 0.005) continue;
    const kes = r2(res * (inv.rate || 1)) * (inv.type.endsWith('refund') ? -1 : 1);
    const late = daysBetween(inv.dueDate, asAt);
    const b = late <= 0 ? 'current' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'older';
    const r = rows.get(inv.partnerId) || { partnerId: inv.partnerId, current: 0, d30: 0, d60: 0, d90: 0, older: 0, total: 0, invoices: [] };
    r[b] = r2(r[b] + kes); r.total = r2(r.total + kes); r.invoices.push({ inv, kes, late, bucket: b });
    rows.set(inv.partnerId, r);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}

// ---------- reorder ----------
export function replenishment(store) {
  const out = [];
  for (const p of store.where('products', (x) => x.type === 'product' && x.reorderMin != null && x.active !== false)) {
    for (const wh of store.all('warehouses')) {
      if (p.reorderWarehouseId && p.reorderWarehouseId !== wh.id) continue;
      const f = forecast(store, p.id, wh.id); const k = wh.reorderFactor ?? 1;
      const min = Math.round(p.reorderMin * k), max = Math.round(p.reorderMax * k);
      if (f.forecast < min) out.push({ product: p, warehouse: wh, onHand: onHand(store, p.id, wh.id), ...f, min, max, orderQty: r2(Math.max(max - f.forecast, min)), vendorId: p.vendorId });
    }
  }
  return out;
}
export function createRfqFromReorder(store, items, date) {
  const byVendor = new Map();
  for (const it of items) { const k = `${it.vendorId}|${it.warehouse.id}`; byVendor.set(k, [...(byVendor.get(k) || []), it]); }
  const made = [];
  for (const [k, list] of byVendor) {
    const [vendorId, whId] = k.split('|').map(Number);
    made.push(store.insert('purchaseOrders', { name: store.seq('P', 5), partnerId: vendorId, date, expectedDate: addDays(date, 5), warehouseId: whId, currency: store.get('partners', vendorId)?.currency || 'KES', state: 'rfq', origin: 'Reorder rules',
      lines: list.map((it) => ({ productId: it.product.id, desc: it.product.name, qty: it.orderQty, price: it.product.purchasePrice, discount: 0, taxCode: it.product.purchaseTax || 'PVAT16' })) }));
  }
  return made;
}

// ---------- helpdesk ----------
export const SLA_HOURS = { urgent: 4, high: 8, normal: 24, low: 72 };
export function slaDue(t) { return new Date(new Date(t.createdAt).getTime() + SLA_HOURS[t.priority || 'normal'] * 3600000).toISOString(); }

// ---------- checks ----------
export function integrity(store) {
  const issues = [];
  for (const m of store.all('moves')) { if (m.state !== 'posted') continue; const d = sum(m.lines, (l) => l.debit), c = sum(m.lines, (l) => l.credit); if (Math.abs(d - c) > 0.004) issues.push(`${m.name} out of balance by ${r2(d - c)}`); }
  // control accounts agree with subledgers
  const arGL = accountBalance(store, '1100');
  const arSub = sum(store.where('invoices', (i) => ['out', 'out_refund'].includes(i.type) && i.state === 'posted'), (i) => r2(invoiceResidual(i) * (i.rate || 1)) * (i.type === 'out_refund' ? -1 : 1));
  const apGL = -accountBalance(store, '2000');
  const apSub = sum(store.where('invoices', (i) => ['in', 'in_refund'].includes(i.type) && i.state === 'posted'), (i) => r2(invoiceResidual(i) * (i.rate || 1)) * (i.type === 'in_refund' ? -1 : 1));
  const stGL = accountBalance(store, '1300');
  const stSub = sum(store.all('layers'), (l) => l.remainingValue);
  return { issues, arGL, arSub, apGL, apSub, stGL, stSub };
}

// ---------- month-end foreign currency revaluation (unrealised gains and losses, reversed the next day) ----------
const paidAsAt = (inv, asAt) => sum((inv.payments || []).filter((p) => (p.date || '0000') <= asAt), (p) => p.amount);
export function fxRevaluationItems(store, asAt) {
  const items = [];
  for (const inv of store.where('invoices', (i) => i.state === 'posted' && i.currency && i.currency !== 'KES' && i.date <= asAt)) {
    const open = r2(docTotals(inv.lines).total - paidAsAt(inv, asAt)); if (open <= 0.004) continue;
    const sale = inv.type.startsWith('out'); const sg = inv.type.endsWith('refund') ? -1 : 1;
    const rate = rateOn(store, inv.currency, asAt); const booked = r2(open * (inv.rate || 1) * sg); const revalued = r2(open * rate * sg);
    const diff = r2(revalued - booked); if (Math.abs(diff) < 0.01) continue;
    // receivables: a higher value is a gain; payables: a higher value is a loss
    items.push({ kind: sale ? 'Receivable' : 'Payable', account: sale ? '1100' : '2000', ref: inv.name, partnerId: inv.partnerId, currency: inv.currency, amountCur: r2(open * sg), bookedRate: inv.rate, rate, booked, revalued, diff, gain: sale ? diff : -diff, invoiceId: inv.id });
  }
  for (const jr of store.where('journals', (j) => j.type === 'bank' && j.currency && j.currency !== 'KES')) {
    let cur = 0, kes = 0;
    for (const m of store.all('moves')) { if (m.state !== 'posted' || m.date > asAt) continue; for (const l of m.lines) if (l.accountId === jr.accountId) { kes += l.debit - l.credit; if (l.currency === jr.currency) cur += l.amountCurrency; } }
    cur = r2(cur); kes = r2(kes); const rate = rateOn(store, jr.currency, asAt); const revalued = r2(cur * rate); const diff = r2(revalued - kes);
    if (Math.abs(diff) >= 0.01) items.push({ kind: 'Bank', account: store.get('accounts', jr.accountId).code, ref: jr.name, currency: jr.currency, amountCur: cur, bookedRate: cur ? r2(kes / cur) : 0, rate, booked: kes, revalued, diff, gain: diff });
  }
  return items;
}
export function postFxRevaluation(store, asAt) {
  return store.tx(() => {
    need(!store.find('moves', (m) => m.sourceType === 'fxreval' && m.date === asAt && m.state === 'posted'), `A revaluation is already posted for ${asAt}`);
    const items = fxRevaluationItems(store, asAt); need(items.length, 'Nothing to revalue: no open foreign-currency balances have moved');
    const L = [];
    for (const it of items) {
      const adj = it.diff; // change in the KES carrying value of the asset (+) or of the liability (−)
      const line = it.account === '2000' ? (adj > 0 ? { credit: adj } : { debit: -adj }) : (adj > 0 ? { debit: adj } : { credit: -adj });
      L.push({ account: it.account, ...line, label: `Revaluation ${it.ref} at ${it.rate}`, partnerId: it.partnerId || null, currency: it.currency, amountCurrency: 0 });
    }
    const net = r2(sum(items, (i) => i.gain));
    if (net > 0) L.push({ account: '4910', credit: net, label: `Unrealised exchange gain ${asAt}` }); else if (net < 0) L.push({ account: '7010', debit: -net, label: `Unrealised exchange loss ${asAt}` });
    // gross up when both gains and losses exist so the gain and loss accounts each show their own side
    const mv = postMove(store, { date: asAt, journal: 'MISC', ref: `FX revaluation ${asAt}`, lines: L, sourceType: 'fxreval', narration: 'Open foreign-currency balances restated at the closing rate' });
    const rev = postMove(store, { date: addDays(asAt, 1), journal: 'MISC', ref: `Reversal of FX revaluation ${asAt}`, lines: mv.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit, amountCurrency: 0 })), sourceType: 'fxreval-rev' });
    mv.reversalId = rev.id;
    return { move: mv, reversal: rev, items, net };
  });
}

// ---------- manufacturing (bill of materials and manufacturing orders) ----------
export function bomCost(store, bom) { return r2(sum(bom.lines, (l) => l.qty * unitCost(store, l.productId)) / (bom.qty || 1) + (bom.labour || 0)); }
export function createMO(store, { bomId, qty, warehouseId, date }) {
  const bom = store.get('boms', bomId); need(bom, 'Choose a bill of materials'); need(+qty > 0, 'Enter a quantity');
  return store.insert('mos', { name: store.seq('MO/', 5), bomId: bom.id, productId: bom.productId, qty: +qty, warehouseId: +warehouseId, date, state: 'confirmed' });
}
export function moAvailability(store, mo) {
  const bom = store.get('boms', mo.bomId);
  return bom.lines.map((l) => { const needQ = r2((l.qty * mo.qty) / bom.qty); const have = onHand(store, l.productId, mo.warehouseId); return { ...l, need: needQ, have, ok: have + 1e-9 >= needQ }; });
}
export function produceMO(store, moId, date) {
  return store.tx(() => {
    const mo = store.get('mos', moId); need(mo && mo.state === 'confirmed', 'Only confirmed orders can be produced');
    const bom = store.get('boms', mo.bomId); const av = moAvailability(store, mo);
    const short = av.filter((a) => !a.ok); need(!short.length, `Not enough ${short.map((s) => store.get('products', s.productId).name).join(', ')} in stock`);
    const stockLoc = locOf(store, 'internal', mo.warehouseId).id; const prodLoc = locOf(store, 'production').id;
    let compValue = 0; const L = [];
    for (const a of av) {
      const v = consume(store, a.productId, a.need); compValue = r2(compValue + v);
      store.insert('stockMoves', { productId: a.productId, qty: a.need, from: stockLoc, to: prodLoc, date, ref: mo.name, value: v });
      L.push({ account: '1300', credit: v, label: `${store.get('products', a.productId).name} consumed`, productId: a.productId, qty: -a.need });
    }
    const labour = r2((bom.labour || 0) * mo.qty); const total = r2(compValue + labour); const unit = r2(total / mo.qty);
    store.insert('stockMoves', { productId: mo.productId, qty: mo.qty, from: prodLoc, to: stockLoc, date, ref: mo.name, value: total });
    // the finished layer carries the exact total so the inventory account and valuation agree to the cent
    store.insert('layers', { productId: mo.productId, qty: mo.qty, unitCost: unit, value: total, remainingQty: mo.qty, remainingValue: total, date, ref: mo.name });
    const p = store.get('products', mo.productId); p.cost = unitCost(store, p.id);
    L.unshift({ account: '1300', debit: total, label: `${p.name} produced × ${mo.qty}`, productId: p.id, qty: mo.qty });
    if (labour) L.push({ account: '5030', credit: labour, label: `Labour and overhead absorbed ${mo.name}` });
    const mv = postMove(store, { date, journal: 'STJ', ref: mo.name, lines: L, sourceType: 'mo', sourceId: mo.id });
    Object.assign(mo, { state: 'done', doneDate: date, cost: total, unitCost: unit, componentValue: compValue, labour, moveId: mv.id });
    store.changed(); return mo;
  });
}

// ---------- point of sale (counter sales from the showroom) ----------
export function openPosSession(store, { userId, warehouseId, openingCash = 0, date }) {
  need(!store.find('posSessions', (s) => s.state === 'open'), 'A till session is already open. Close it first.');
  return store.insert('posSessions', { name: store.seq(`POS/${date.slice(0, 4)}/`, 4), openedAt: date, userId, warehouseId: +warehouseId, openingCash: +openingCash, state: 'open', orders: [] });
}
export function posSale(store, { sessionId, lines, payments, partnerId, date }) {
  return store.tx(() => {
    const ses = store.get('posSessions', sessionId); need(ses && ses.state === 'open', 'Open a till session first');
    need(lines.length, 'The basket is empty');
    const partner = partnerId ? store.get('partners', partnerId) : store.find('partners', (p) => p.cash);
    const total = docTotals(lines).total; const paid = r2(sum(payments, (p) => p.amount));
    need(paid + 0.004 >= total, `KES ${r2(total - paid)} still to pay`);
    const goods = lines.map((l, i) => ({ ...l, soLine: i })).filter((l) => store.get('products', l.productId)?.type === 'product');
    let pk = null;
    if (goods.length) { pk = createPicking(store, { type: 'out', warehouseId: ses.warehouseId, partnerId: partner.id, origin: ses.name, scheduledDate: date, lines: goods }); validatePicking(store, pk.id, date); }
    const inv = createInvoice(store, { type: 'out', partnerId: partner.id, date, origin: ses.name, paymentTermDays: 0, lines: lines.map((l) => ({ productId: l.productId, desc: store.get('products', l.productId).name, qty: l.qty, price: l.price, discount: l.discount || 0, taxCode: l.taxCode })) });
    postInvoice(store, inv.id);
    // cash pays last so change comes out of the cash tendered
    let left = total; const pays = [];
    for (const p of [...payments].sort((a, b) => (a.method === 'cash') - (b.method === 'cash'))) {
      const amt = r2(Math.min(left, p.amount)); if (amt <= 0) continue;
      pays.push(registerPayment(store, { invoiceId: inv.id, journal: p.method === 'mpesa' ? 'MPESA' : p.method === 'card' ? 'BNK1' : 'TILL', date, amount: amt, method: p.method, ref: p.ref || '' }));
      left = r2(left - amt);
    }
    const order = { invoiceId: inv.id, pickingId: pk?.id || null, total, paid, change: r2(paid - total), methods: payments.map((p) => p.method), at: new Date().toISOString(), date };
    ses.orders.push(order); store.changed();
    return { invoice: inv, order };
  });
}
export function posSessionTotals(store, ses) {
  const by = { cash: 0, mpesa: 0, card: 0 };
  for (const o of ses.orders) { const inv = store.get('invoices', o.invoiceId); for (const p of inv?.payments || []) { const pay = p.paymentId && store.get('payments', p.paymentId); if (pay) by[pay.method] = r2((by[pay.method] || 0) + pay.amount); } }
  return { ...by, sales: sum(ses.orders, (o) => o.total), count: ses.orders.length, expectedCash: r2(ses.openingCash + by.cash) };
}
export function closePosSession(store, sessionId, countedCash, date) {
  return store.tx(() => {
    const ses = store.get('posSessions', sessionId); need(ses.state === 'open', 'Session already closed');
    const t = posSessionTotals(store, ses); const diff = r2(+countedCash - t.expectedCash);
    if (Math.abs(diff) >= 0.01) postMove(store, { date, journal: 'TILL', ref: `${ses.name} cash count`, lines: diff > 0 ? [{ account: '1040', debit: diff, label: 'Cash over' }, { account: '6900', credit: diff, label: 'Till cash over' }] : [{ account: '6900', debit: -diff, label: 'Till cash short' }, { account: '1040', credit: -diff, label: 'Cash short' }], sourceType: 'pos' });
    Object.assign(ses, { state: 'closed', closedAt: date, countedCash: +countedCash, difference: diff, totals: t });
    store.changed(); return ses;
  });
}

// ---------- upgrade a saved company to the current version ----------
export function migrateErp(store) {
  store.quiet(() => {
    const addAcc = (code, name, type) => { if (!store.find('accounts', (a) => a.code === code)) store.insert('accounts', { code, name, type }); };
    addAcc('1040', 'Showroom till (cash)', 'bank'); addAcc('4910', 'Unrealised exchange gains', 'other_income'); addAcc('7010', 'Unrealised exchange losses', 'other_expense'); addAcc('5030', 'Production labour and overhead absorbed', 'cogs');
    if (!store.find('journals', (j) => j.code === 'TILL')) store.insert('journals', { code: 'TILL', name: 'Showroom till', type: 'bank', accountId: store.find('accounts', (a) => a.code === '1040').id, subtype: 'cash' });
    if (!store.find('locations', (l) => l.type === 'production')) store.insert('locations', { name: 'Virtual/Production', type: 'production' });
    const roles = { 'Sales manager': 'sales', 'Sales executive': 'sales', 'Projects lead': 'projects' };
    for (const u of store.all('users')) if (!u.access) u.access = roles[u.role] || 'sales';
    const ensureUser = (name, role, access) => { if (!store.find('users', (u) => u.name === name)) store.insert('users', { name, role, access }); };
    ensureUser('Peter Njoroge Kariuki', 'Managing Director', 'admin'); ensureUser('Grace Atieno Ouma', 'Accountant', 'accountant'); ensureUser('Mercy Wambui', 'Storekeeper', 'stores'); ensureUser('Lucy Nyambura', 'HR and payroll', 'hr'); ensureUser('Ndungu & Achieng (auditors)', 'External auditor', 'auditor');
    if (!store.setting('currentUser')) store.db.settings.currentUser = store.find('users', (u) => u.access === 'admin').id;
  });
}

// Every operation that changes data runs as one transaction: the permission check happens first and a refusal or error rolls everything back.
const txw = (fn) => (store, ...a) => store.tx(() => fn(store, ...a));
cancelDraftInvoice = txw(cancelDraftInvoice); matchStatementToInvoice = txw(matchStatementToInvoice); matchStatementToPayment = txw(matchStatementToPayment);
recomputeSlip = txw(recomputeSlip); createInvoice = txw(createInvoice); createRefund = txw(createRefund); depreciateMonth = txw(depreciateMonth); topUpPetty = txw(topUpPetty);
createRfqFromReorder = txw(createRfqFromReorder); createMO = txw(createMO); createPicking = txw(createPicking); draftPayrun = txw(draftPayrun); settleVat = txw(settleVat);
remitWithholding = txw(remitWithholding); openPosSession = txw(openPosSession); createInvoiceFromSO = txw(createInvoiceFromSO); createBillFromPO = txw(createBillFromPO);
