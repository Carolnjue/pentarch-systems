// Pentarch Books: simple double-entry operations for micro-businesses, NGOs and chamas.
import { r2, sum, addDays } from '../erp/core/util.js';
import { postMove, accountBalance } from '../erp/core/ledger.js';
import { TAXES } from '../erp/core/kenya.js';

export const TABLES = ['audit', 'users', 'recurring', 'accounts', 'journals', 'moves', 'contacts', 'invoices', 'money', 'funds', 'budgets', 'members', 'loans', 'bankLines', 'items', 'payments'];
export class BooksError extends Error {}
const need = (c, m) => { if (!c) throw new BooksError(m); };

export const lineCalc = (l) => { const sub = r2((+l.qty || 0) * (+l.price || 0)); const tax = r2(sub * (TAXES[l.taxCode]?.rate || 0)); return { sub, tax, total: r2(sub + tax) }; };
export const totals = (lines) => { const c = lines.map(lineCalc); return { sub: sum(c, (x) => x.sub), tax: sum(c, (x) => x.tax), total: r2(sum(c, (x) => x.sub) + sum(c, (x) => x.tax)) }; };
export const paidOf = (inv) => sum(inv.paid || [], (p) => p.amount);
export const dueOf = (inv) => (inv.state === 'posted' ? r2(totals(inv.lines).total - paidOf(inv)) : 0);
export const statusOf = (inv, today) => { if (inv.state !== 'posted') return inv.state; const d = dueOf(inv); if (d <= 0.004) return 'paid'; if (inv.dueDate < today) return 'overdue'; return paidOf(inv) > 0 ? 'partial' : 'open'; };
export const cashAccounts = (store) => store.where('accounts', (a) => a.type === 'bank');
const jr = (store, code) => store.find('journals', (j) => j.code === code);

// Sales invoice or supplier bill
export function postInvoice(store, id) {
  return store.tx(() => {
    const inv = store.get('invoices', id); need(inv && inv.state === 'draft', 'Only drafts can be posted'); need(inv.lines.length, 'Add a line'); need(inv.contactId, 'Choose a contact');
    const sale = inv.type === 'out'; const L = []; const vat = {};
    for (const l of inv.lines) {
      const c = lineCalc(l);
      L.push(sale ? { account: l.accountCode || '4000', credit: c.sub, label: l.desc, taxCode: l.taxCode || null, base: c.sub, fundId: l.fundId || null } : { account: l.accountCode || '5000', debit: c.sub, label: l.desc, taxCode: l.taxCode || null, base: c.sub, fundId: l.fundId || null });
      if (c.tax) { vat[l.taxCode] = vat[l.taxCode] || { tax: 0, base: 0 }; vat[l.taxCode].tax = r2(vat[l.taxCode].tax + c.tax); vat[l.taxCode].base = r2(vat[l.taxCode].base + c.sub); }
    }
    for (const [code, v] of Object.entries(vat)) L.push(sale ? { account: '2100', credit: v.tax, label: TAXES[code].name, taxCode: code, base: v.base, tax: true } : { account: '1200', debit: v.tax, label: TAXES[code].name, taxCode: code, base: v.base, tax: true });
    const t = totals(inv.lines).total;
    L.push(sale ? { account: '1100', debit: t, label: inv.number, partnerId: inv.contactId } : { account: '2000', credit: t, label: inv.number, partnerId: inv.contactId });
    if (!inv.number || inv.number === 'Draft') inv.number = store.seq(sale ? 'INV-' : 'BILL-', 4);
    const mv = postMove(store, { date: inv.date, journal: sale ? 'SALES' : 'BILLS', ref: inv.number, lines: L, sourceType: 'invoice', sourceId: inv.id, partnerId: inv.contactId });
    inv.state = 'posted'; inv.moveId = mv.id; inv.paid = inv.paid || [];
    if (sale && store.setting('org').vat) { const n = (store.setting('etimsN') || 0) + 1; store.setting('etimsN', n); inv.etims = `KRACU0${String(400000000 + n * 7).slice(0, 9)}/${n}`; }
    store.changed(); return inv;
  });
}
export function voidInvoice(store, id) { const inv = store.get('invoices', id); need(inv.state === 'draft' || !paidOf(inv), 'Remove the payments first'); if (inv.moveId) { const m = store.get('moves', inv.moveId); m.state = 'cancelled'; } inv.state = 'void'; store.changed(); }

// Money in or out. kind: 'receipt' (against an invoice), 'payment' (against a bill), 'income', 'expense', 'transfer', 'contribution', 'loan', 'repayment', 'grant'
export function recordMoney(store, d) {
  return store.tx(() => {
    const amount = r2(d.amount); need(amount > 0, 'Enter an amount'); need(d.account, 'Choose a bank, M-Pesa or cash account');
    const bank = d.account; const L = []; let dir = 'in'; let number;
    const tax = d.taxCode && TAXES[d.taxCode]?.rate ? r2(amount - amount / (1 + TAXES[d.taxCode].rate)) : 0;
    switch (d.kind) {
      case 'receipt': { const inv = store.get('invoices', d.invoiceId); need(inv && inv.type === 'out', 'Choose the invoice'); need(amount <= dueOf(inv) + 0.01, `Only ${dueOf(inv)} is due on ${inv.number}`); L.push({ account: bank, debit: amount, label: `${inv.number} ${d.ref || ''}`.trim() }, { account: '1100', credit: amount, label: inv.number, partnerId: inv.contactId }); d.contactId = inv.contactId; break; }
      case 'payment': { const inv = store.get('invoices', d.invoiceId); need(inv && inv.type === 'in', 'Choose the bill'); need(amount <= dueOf(inv) + 0.01, `Only ${dueOf(inv)} is due on ${inv.number}`); dir = 'out'; L.push({ account: '2000', debit: amount, label: inv.number, partnerId: inv.contactId }, { account: bank, credit: amount, label: `${inv.number} ${d.ref || ''}`.trim() }); d.contactId = inv.contactId; break; }
      case 'income': case 'grant': L.push({ account: bank, debit: amount, label: d.desc }, { account: d.category, credit: r2(amount - tax), label: d.desc, taxCode: d.taxCode || null, base: r2(amount - tax), fundId: d.fundId || null }); if (tax) L.push({ account: '2100', credit: tax, label: 'VAT 16%', taxCode: d.taxCode, base: r2(amount - tax), tax: true }); break;
      case 'expense': dir = 'out'; L.push({ account: d.category, debit: r2(amount - tax), label: d.desc, taxCode: d.taxCode || null, base: r2(amount - tax), fundId: d.fundId || null }); if (tax) L.push({ account: '1200', debit: tax, label: 'VAT 16% (purchases)', taxCode: d.taxCode, base: r2(amount - tax), tax: true }); L.push({ account: bank, credit: amount, label: d.desc }); break;
      case 'transfer': need(d.toAccount && d.toAccount !== bank, 'Choose a different account to move money to'); dir = 'out'; L.push({ account: d.toAccount, debit: amount, label: d.desc || 'Transfer' }, { account: bank, credit: amount, label: d.desc || 'Transfer' }); break;
      case 'contribution': need(d.memberId, 'Choose the member'); L.push({ account: bank, debit: amount, label: d.desc || 'Monthly contribution' }, { account: '3000', credit: amount, label: `Contribution ${store.get('members', d.memberId)?.name}`, memberId: d.memberId }); break;
      case 'fine': need(d.memberId, 'Choose the member'); L.push({ account: bank, debit: amount, label: d.desc || 'Fine' }, { account: '4400', credit: amount, label: `Fine ${store.get('members', d.memberId)?.name}` }); break;
      case 'loan': { need(d.loanId, 'Loan missing'); dir = 'out'; L.push({ account: '1150', debit: amount, label: d.desc }, { account: bank, credit: amount, label: d.desc }); break; }
      case 'repayment': { const ln = store.get('loans', d.loanId); need(ln, 'Choose the loan'); const s = loanState(store, ln, d.date); const interest = r2(Math.min(amount, s.interestDue)); const principal = r2(amount - interest); need(principal <= s.principalLeft + 0.01, `That is more than the ${r2(s.principalLeft + s.interestDue)} owed`);
        L.push({ account: bank, debit: amount, label: d.desc || 'Loan repayment' }); if (interest) L.push({ account: '4300', credit: interest, label: `Interest ${store.get('members', ln.memberId)?.name}` }); if (principal) L.push({ account: '1150', credit: principal, label: `Principal ${store.get('members', ln.memberId)?.name}` }); d.interest = interest; d.principal = principal; break; }
      default: throw new BooksError('Unknown transaction type');
    }
    number = store.seq(dir === 'in' ? 'RCT-' : 'PV-', 4);
    const mv = postMove(store, { date: d.date, journal: 'CASH', ref: `${number} ${d.desc || ''}`.trim(), lines: L, sourceType: 'money', partnerId: d.contactId || null });
    const rec = store.insert('money', { ...d, amount, dir, number, moveId: mv.id, tax });
    mv.sourceId = rec.id;
    if (d.invoiceId) { const inv = store.get('invoices', d.invoiceId); inv.paid.push({ moneyId: rec.id, amount, date: d.date }); }
    if (d.kind === 'repayment') { const ln = store.get('loans', d.loanId); ln.repayments = [...(ln.repayments || []), { moneyId: rec.id, date: d.date, amount, interest: d.interest, principal: d.principal }]; }
    if (d.bankLineId) { const bl = store.get('bankLines', d.bankLineId); if (bl) { bl.state = 'matched'; bl.moneyId = rec.id; } }
    store.changed(); return rec;
  });
}
export function deleteMoney(store, id) {
  return store.tx(() => {
    const m = store.get('money', id); const mv = store.get('moves', m.moveId); if (mv) mv.state = 'cancelled';
    if (m.invoiceId) { const inv = store.get('invoices', m.invoiceId); inv.paid = inv.paid.filter((p) => p.moneyId !== m.id); }
    if (m.kind === 'repayment') { const ln = store.get('loans', m.loanId); ln.repayments = ln.repayments.filter((p) => p.moneyId !== m.id); }
    for (const bl of store.where('bankLines', (b) => b.moneyId === m.id)) { bl.state = 'open'; bl.moneyId = null; }
    store.remove('money', id); store.changed();
  });
}

// Member loans: flat monthly interest on the reducing balance, charged monthly from the issue date.
export function loanState(store, ln, asAt) {
  const months = Math.max(0, Math.floor((new Date(asAt) - new Date(ln.date)) / (30.44 * 86400000)));
  let principal = ln.principal, interestCharged = 0, interestPaid = 0;
  const reps = (ln.repayments || []).filter((r) => r.date <= asAt).sort((a, b) => (a.date < b.date ? -1 : 1));
  // interest accrues each month on the principal outstanding at the start of that month
  for (let m = 1; m <= months; m++) {
    const cut = addDays(ln.date, Math.round(m * 30.44));
    const paidBefore = sum(reps.filter((r) => r.date < cut), (r) => r.principal);
    interestCharged = r2(interestCharged + (ln.principal - paidBefore) * (ln.rate / 100));
  }
  interestPaid = sum(reps, (r) => r.interest); principal = r2(ln.principal - sum(reps, (r) => r.principal));
  const interestDue = r2(Math.max(0, interestCharged - interestPaid));
  return { principalLeft: principal, interestDue, interestCharged, interestPaid, months, total: r2(principal + interestDue), status: principal <= 0.01 ? 'cleared' : months > ln.months ? 'overdue' : 'active' };
}
export function memberSavings(store, memberId) {
  let s = 0; for (const m of store.all('moves')) { if (m.state !== 'posted') continue; for (const l of m.lines) if (l.memberId === memberId) s += l.credit - l.debit; } return r2(s);
}

// Budget vs actual for a fund over a period. Actual = posted lines tagged with the fund.
export function budgetVsActual(store, fundId, from, to) {
  const fund = store.get('funds', fundId);
  const lines = []; for (const m of store.all('moves')) { if (m.state !== 'posted' || m.date < from || m.date > to) continue; for (const l of m.lines) if (l.fundId === fundId) lines.push(l); }
  const acc = (id) => store.get('accounts', id);
  const byAcc = new Map();
  for (const l of lines) { const a = acc(l.accountId); const k = a.code; const v = ['income', 'other_income'].includes(a.type) ? l.credit - l.debit : l.debit - l.credit; byAcc.set(k, r2((byAcc.get(k) || 0) + v)); }
  const rows = store.where('budgets', (b) => b.fundId === fundId).map((b) => { const a = store.find('accounts', (x) => x.code === b.accountCode); const actual = byAcc.get(b.accountCode) || 0; byAcc.delete(b.accountCode); return { id: b.id, code: b.accountCode, name: a?.name, type: a?.type, budget: b.amount, actual, variance: r2(b.amount - actual), pct: b.amount ? (actual / b.amount) * 100 : 0, line: b.line }; });
  for (const [code, actual] of byAcc) { const a = store.find('accounts', (x) => x.code === code); rows.push({ id: 'x' + code, code, name: a?.name, type: a?.type, budget: 0, actual, variance: -actual, pct: 0, unbudgeted: true }); }
  const exp = rows.filter((r) => !['income', 'other_income'].includes(r.type)); const inc = rows.filter((r) => ['income', 'other_income'].includes(r.type));
  return { fund, exp, inc, budget: sum(exp, (r) => r.budget), actual: sum(exp, (r) => r.actual), received: sum(inc, (r) => r.actual) };
}
export function bankMatchSuggestions(store, bl) {
  const out = [];
  for (const m of store.where('money', (m) => m.account === bl.account && !store.find('bankLines', (b) => b.moneyId === m.id))) { const signed = m.dir === 'in' ? m.amount : -m.amount; if (Math.abs(signed - bl.amount) < 0.01) out.push({ kind: 'money', money: m, score: Math.abs(new Date(m.date) - new Date(bl.date)) < 4 * 86400000 ? 3 : 2 }); }
  if (bl.amount > 0) for (const inv of store.where('invoices', (i) => i.type === 'out' && i.state === 'posted' && dueOf(i) > 0)) { const byRef = (bl.ref || '').toUpperCase().includes(inv.number.toUpperCase()); if (byRef || Math.abs(dueOf(inv) - bl.amount) < 0.01) out.push({ kind: 'invoice', invoice: inv, score: byRef ? 3 : 2 }); }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
export const bookBalance = (store, code, to) => accountBalance(store, code, to ? { to } : {});

// ---------- recurring invoices ----------
export function addMonthsKeep(d, n) { const [y, m, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(dd, last)).padStart(2, '0')}`; }
export const FREQ = { weekly: 'Every week', monthly: 'Every month', quarterly: 'Every three months', yearly: 'Every year' };
export const nextOf = (d, f, startDay) => { if (f === 'weekly') return addDays(d, 7); const n = { monthly: 1, quarterly: 3, yearly: 12 }[f]; const x = addMonthsKeep(d.slice(0, 8) + '01', n); return addMonthsKeep(x.slice(0, 8) + String(startDay || +d.slice(8)).padStart(2, '0'), 0); };
export function recurringActive(r) { return r.status === 'active' && (!r.endDate || r.nextDate <= r.endDate) && (!r.count || (r.made || 0) < r.count); }
// Creates every invoice that has fallen due up to asAt. Safe to run repeatedly: each schedule only moves forward.
export function runRecurring(store, asAt) {
  return store.tx(() => {
    const made = [];
    for (const r of store.where('recurring', (x) => x.status === 'active')) {
      let guard = 0;
      while (recurringActive(r) && r.nextDate <= asAt && guard++ < 120) {
        const inv = store.insert('invoices', { type: 'out', number: 'Draft', contactId: r.contactId, date: r.nextDate, dueDate: addDays(r.nextDate, r.terms ?? 14), state: 'draft', paid: [], recurringId: r.id, lines: JSON.parse(JSON.stringify(r.lines)), notes: r.notes || '' });
        if (r.autoIssue) postInvoice(store, inv.id);
        made.push(inv); r.made = (r.made || 0) + 1; r.lastDate = r.nextDate; r.nextDate = nextOf(r.nextDate, r.freq, r.day);
      }
      if (!recurringActive(r) && r.status === 'active' && ((r.endDate && r.nextDate > r.endDate) || (r.count && r.made >= r.count))) r.status = 'ended';
    }
    store.changed(); return made;
  });
}
export function voidInvoiceTx(store, id) { return store.tx(() => voidInvoice(store, id)); }
