// One story across the suite. Pentarch One holds the company's records; Pentarch CRM and Pentarch Books are seeded
// from the same records, so a deal won in CRM is a sales order in One, and its invoice is received and reconciled in Books.
// Every app seeds from the same deterministic One seed for the same day, so names, numbers and amounts agree.
import { createStore } from './store.js';
import * as op from './erp-ops.js';
import { seedErp, COMPANY } from './seed-erp.js';
import { r2, iso, addMonths } from './util.js';

export { COMPANY };
const cache = new Map();

/** A private, in-memory copy of Pentarch One's sample company as seeded on `today`. */
export function oneStore(today = iso(new Date())) {
  if (!cache.has(today)) {
    const s = createStore({ key: 'story', tables: op.TABLES, seed: (x) => seedErp(x, today) }).init(null);
    op.migrateErp(s);
    cache.set(today, s);
  }
  return cache.get(today);
}

// Orders big enough to be worked as a deal in CRM; smaller repeat orders go straight into One.
export const CRM_MIN_DEAL = 250000;
export const CRM_MONTHS = 6;
export function isCrmDeal(so, today, store = null) {
  if (store && store.get('partners', so.partnerId)?.cash) return false; // walk-in counter sales are not worked as deals
  return so.state === 'sale' && so.currency === 'KES' && (so.confirmDate || so.date) >= addMonths(today, -CRM_MONTHS) && op.docTotals(so.lines).untaxed >= CRM_MIN_DEAL;
}

/** Plain facts for the other apps: people, customers, products and the order-to-cash chains. */
export function storyFacts(today = iso(new Date())) {
  const s = oneStore(today);
  const partner = (id) => s.get('partners', id);
  const user = (id) => s.get('users', id);
  const chains = s.where('saleOrders', (o) => isCrmDeal(o, today, s)).sort((a, b) => ((a.confirmDate || a.date) < (b.confirmDate || b.date) ? -1 : 1)).map((o) => {
    const t = op.docTotals(o.lines);
    const invs = s.where('invoices', (i) => i.saleOrderId === o.id && i.state === 'posted' && i.type === 'out');
    return { soId: o.id, so: o.name, date: o.date, confirmDate: o.confirmDate || o.date, partner: partner(o.partnerId), salesperson: user(o.salespersonId)?.name || '', lines: o.lines, untaxed: t.untaxed, total: t.total,
      invoices: invs.map((i) => ({ id: i.id, number: i.name, date: i.date, total: r2(op.invoiceTotals(i).total), due: op.invoiceResidual(i), state: op.paymentState(i) })) };
  });
  const quotes = s.where('saleOrders', (o) => ['draft', 'sent'].includes(o.state) && o.currency === 'KES' && !partner(o.partnerId)?.cash).map((o) => ({ soId: o.id, name: o.name, date: o.date, partner: partner(o.partnerId), salesperson: user(o.salespersonId)?.name || '', lines: o.lines, untaxed: op.docTotals(o.lines).untaxed, state: o.state }));
  return { company: COMPANY, store: s, chains, quotes,
    salesTeam: s.where('users', (u) => ['sales', 'projects'].includes(u.access)).map((u) => ({ id: u.id, name: u.name, role: u.role })),
    customers: s.where('partners', (p) => p.customer && !p.cash), suppliers: s.where('partners', (p) => p.supplier && !p.customer),
    products: s.where('products', (p) => p.active !== false && p.salePrice > 0) };
}

// Links between the apps (relative, so they work on the live site and locally).
export const LINK = {
  oneOrder: (soId) => `../erp/index.html#/sales/orders/${soId}`,
  oneInvoice: (id) => `../erp/index.html#/accounting/invoices/${id}`,
  crmDealForOrder: (soName) => `../crm/index.html#/deals/order/${encodeURIComponent(soName)}`,
  booksInvoice: (number) => `../books/index.html#/invoices/number/${encodeURIComponent(number)}`,
};
