// Pipeline-to-invoice handoff between Pentarch CRM and Pentarch One.
// When a deal is won in CRM, the accepted quote is queued in the browser (both demos run on the same site, so they share
// localStorage). Pentarch One picks the queue up when it opens: each won deal becomes a quotation for accounts to confirm,
// with the customer, lines and salesperson from CRM. One writes the quotation's progress back (confirmed, invoiced, paid),
// and the CRM deal shows it. In production the same exchange runs over the Pentarch API; here it is labelled "demo sync".
import { r2, addDays } from './util.js';
import * as op from './erp-ops.js';

export const QUEUE_KEY = 'pentarch-suite-handoff';
export const STATUS_KEY = 'pentarch-suite-handoff-status';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

export const dealKey = (d) => `${d.id}:${d.title}`;
/** CRM side: what Pentarch One needs from a won deal and its accepted quote. */
export function wonDealPayload(crm, d) {
  const q = crm.where('quotes', (x) => x.dealId === d.id && x.status === 'accepted').slice(-1)[0] || crm.where('quotes', (x) => x.dealId === d.id).slice(-1)[0];
  const co = crm.get('companies', d.companyId); const c = crm.get('contacts', d.contactId);
  return { dealKey: dealKey(d), dealId: d.id, title: d.title, value: d.value, owner: crm.get('users', d.ownerId)?.name || '', contact: c?.name || '',
    company: co ? { name: co.name, pin: co.pin || '', phone: c?.phone || '', city: co.city || '' } : null, quote: q?.number || '',
    lines: (q?.lines || []).map((l) => ({ sku: crm.get('products', l.productId)?.sku || '', desc: l.desc, qty: l.qty, price: l.price, discount: l.discount || 0, taxCode: l.taxCode || 'VAT16' })) };
}
/** CRM side: queue a won deal for Pentarch One. */
export function queueWonDeal(payload) {
  const q = read(QUEUE_KEY, []).filter((x) => x.dealKey !== payload.dealKey);
  q.push({ ...payload, at: new Date().toISOString() });
  write(QUEUE_KEY, q);
}
export const handoffStatus = (dealKey) => read(STATUS_KEY, {})[dealKey] || null;
export const isQueued = (dealKey) => read(QUEUE_KEY, []).some((x) => x.dealKey === dealKey);

/** One side: turn queued won deals into quotations. Returns the quotations created. */
export function importWonDeals(store, today) {
  const done = new Set(store.setting('handoffDone') || []);
  const made = [];
  for (const h of read(QUEUE_KEY, [])) {
    if (done.has(h.dealKey)) continue;
    store.quiet(() => store.tx(() => {
      const nm = (h.company?.name || h.contact || 'CRM customer').trim();
      let p = store.find('partners', (x) => x.name.toLowerCase() === nm.toLowerCase());
      if (!p) p = store.insert('partners', { name: nm, pin: h.company?.pin || '', phone: h.company?.phone || '', city: h.company?.city || '', email: '', customer: true, supplier: false, currency: 'KES', paymentTermDays: 30, creditLimit: 0 });
      const lines = (h.lines || []).map((l) => {
        const pr = store.find('products', (x) => (l.sku && x.sku === l.sku) || x.name === l.desc);
        return { productId: pr?.id || null, desc: l.desc, qty: +l.qty || 1, price: +l.price || 0, discount: +l.discount || 0, taxCode: l.taxCode || pr?.saleTax || 'VAT16', accountCode: pr ? null : '4010' };
      });
      if (!lines.length) lines.push({ productId: null, desc: `As agreed: ${h.title}`, qty: 1, price: r2(+h.value || 0), discount: 0, taxCode: 'VAT16', accountCode: '4010' });
      const sp = store.find('users', (u) => u.name === h.owner);
      const wh = store.all('warehouses')[0];
      const so = store.insert('saleOrders', { name: store.seq('Q', 5), partnerId: p.id, date: today, validUntil: addDays(today, 30), state: 'draft', currency: 'KES', warehouseId: wh?.id || null, salespersonId: sp?.id || null, projectId: null, leadId: null, lines, pickingIds: [], invoiceIds: [],
        origin: `CRM deal: ${h.title}`, crm: { dealKey: h.dealKey, dealId: h.dealId, title: h.title, owner: h.owner, quote: h.quote || '' } });
      done.add(h.dealKey); made.push(so);
    }));
  }
  if (made.length) store.quiet(() => store.setting('handoffDone', [...done]));
  syncStatus(store);
  return made;
}

/** One side: write each handed-off order's progress back for CRM to show. */
export function syncStatus(store) {
  const st = read(STATUS_KEY, {}); let changed = false;
  for (const so of store.where('saleOrders', (o) => o.crm)) {
    const invs = store.where('invoices', (i) => i.saleOrderId === so.id && i.state === 'posted');
    const paid = invs.length > 0 && invs.every((i) => op.paymentState(i) === 'paid');
    const v = { order: so.name, soId: so.id, state: so.state, invoices: invs.map((i) => i.name), paid, total: r2(op.docTotals(so.lines).total) };
    if (JSON.stringify(st[so.crm.dealKey]) !== JSON.stringify(v)) { st[so.crm.dealKey] = v; changed = true; }
  }
  if (changed) write(STATUS_KEY, st);
}
