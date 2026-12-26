// The business sample in Pentarch Books is Mvule Interiors & Supplies Ltd, the same company as the Pentarch One and
// Pentarch CRM samples. Its customers, suppliers, invoices, bills, receipts and payments are copied from One's records
// (same numbers, dates, amounts and M-Pesa references), so a deal won in CRM, confirmed and invoiced in One, is the same
// invoice that is received and reconciled here. Postings go through Books' own ops, so the books balance on their own.
import { r2, addDays, monthEnd, addMonths, monthStart } from '../erp/core/util.js';
import { postMove, accountBalance } from '../erp/core/ledger.js';
import * as eop from '../erp/core/erp-ops.js';
import { oneStore, isCrmDeal } from '../erp/core/story.js';
import * as op from './ops.js';

// One's cash accounts and where they sit in Books
const CASH = { '1000': '1000', '1020': '1010', '1030': '1020', '1040': '1020', '1010': '1030' };
const BOOKS_CASH_NAME = { '1000': 'Equity Bank – current account', '1010': 'M-Pesa Paybill 522533', '1020': 'Petty cash and showroom till', '1030': 'KCB – USD account (KES value)' };
const PAYROLL_LIAB = /^22[0-6]\d$/;

export function seedMvule(store, today) {
  const S = oneStore(today);
  const code = (l) => l.account || S.get('accounts', l.accountId)?.code;
  const oneAcc = (c) => S.find('accounts', (a) => a.code === c);
  const ensure = (c) => {
    const ex = store.find('accounts', (a) => a.code === c); const o = oneAcc(c);
    if (ex) { if (o && !CASH[c] && !['1010', '1020', '1030'].includes(c)) ex.name = o.name; return c; }
    store.insert('accounts', { code: c, name: o ? o.name : c, type: o ? (o.type === 'inventory' ? 'current_asset' : o.type) : 'expense' }); return c;
  };
  // Books' own chart, renamed to Mvule's, plus every One account the copied records use
  for (const [c, n] of Object.entries(BOOKS_CASH_NAME)) { const a = store.find('accounts', (x) => x.code === c); if (a) a.name = n; else store.insert('accounts', { code: c, name: n, type: 'bank' }); }
  const map = (c) => (CASH[c] ? CASH[c] : c === '2120' ? '2100' : c === '2100' ? '2100' : c === '1200' ? '1200' : ensure(c));
  ['1100', '2000', '3000', '3100', '4000', '5000'].forEach((c) => { const a = store.find('accounts', (x) => x.code === c); const o = oneAcc(c); if (a && o) a.name = o.name; });

  // opening balances, account by account
  const open = S.find('moves', (m) => m.sourceType === 'opening');
  const openDate = open.date;
  postMove(store, { date: openDate, journal: 'OPEN', ref: 'Opening balances (from Pentarch One)', lines: open.lines.map((l) => ({ account: map(code(l)), debit: l.debit || 0, credit: l.credit || 0, label: l.label })), sourceType: 'opening' });

  // contacts, items and project codes
  const contact = new Map();
  for (const p of S.all('partners')) contact.set(p.id, store.insert('contacts', { name: p.name, phone: p.phone || '', email: p.email || '', pin: p.pin || '', type: p.customer ? 'customer' : 'supplier', onePartnerId: p.id }));
  for (const p of S.where('products', (x) => x.active !== false && x.salePrice > 0)) store.insert('items', { name: p.name, price: p.salePrice, taxCode: p.saleTax || 'VAT16', accountCode: p.type === 'service' ? ensure(p.incomeAccount || '4010') : '4000' });
  const fund = new Map();
  for (const pj of S.all('projects')) {
    const f = store.insert('funds', { code: `JOB-${String(pj.id).slice(-3)}`, name: pj.name, start: pj.startDate || openDate, end: today > (pj.deadline || '') ? today : pj.deadline, amount: pj.budget || 0, oneProjectId: pj.id });
    fund.set(pj.id, f.id);
  }

  // job budgets split the way the job is costed in One (materials, subcontract, transport...)
  const jobCost = (pid) => { const by = {}; for (const m of S.where('moves', (x) => x.state === 'posted')) for (const l of m.lines) if (l.projectId === pid) { const a = S.get('accounts', l.accountId); if (a && ['cogs', 'expense'].includes(a.type)) by[a.code] = r2((by[a.code] || 0) + (l.debit || 0) - (l.credit || 0)); } return by; };
  for (const pj of S.all('projects')) {
    if (!pj.budget) continue; const by = jobCost(pj.id); const tot = Object.values(by).reduce((a, v) => a + Math.max(v, 0), 0);
    const parts = tot > 0 ? Object.entries(by).filter(([, v]) => v > 0) : [['5000', 1]]; let left = pj.budget;
    parts.forEach(([c, v], k) => { const amt = k === parts.length - 1 ? r2(left) : Math.round((pj.budget * v) / (tot || 1) / 1000) * 1000; left = r2(left - amt); store.insert('budgets', { fundId: fund.get(pj.id), accountCode: ensure(c), amount: amt, line: ({ '5000': 'Materials', '5010': 'Subcontract works', '5020': 'Transport and haulage', '5030': 'Labour', '6130': 'Fuel and site travel' })[c] || oneAcc(c)?.name || 'Job costs' }); });
  }

  // invoices and bills, same numbers and dates as One (amounts in KES)
  const inv = new Map();
  const oneInvoices = S.where('invoices', (i) => i.state === 'posted' && ['out', 'in'].includes(i.type)).sort((a, b) => a.id - b.id);
  for (const i of oneInvoices) {
    const rate = i.currency === 'KES' ? 1 : i.rate || 1; const sale = i.type === 'out';
    const lines = i.lines.map((l) => {
      const sub = eop.lineCalc(l).sub; const net = r2(sub * rate); const unit = r2(net / (l.qty || 1));
      const exact = r2(unit * (l.qty || 1)) === net;
      const product = l.productId ? S.get('products', l.productId) : null;
      const acct = sale ? map(l.accountCode || (product?.type === 'service' ? product.incomeAccount || '4010' : '4000')) : map(l.accountCode || (product && product.type !== 'product' ? product.expenseAccount || '5000' : '5000'));
      return { desc: exact ? l.desc : `${l.desc} (${l.qty} × ${r2(l.price * rate)}${l.discount ? ` less ${l.discount}%` : ''})`, qty: exact ? l.qty : 1, price: exact ? unit : net, taxCode: l.taxCode || null, accountCode: acct, fundId: l.projectId ? fund.get(l.projectId) || null : (i.projectId ? fund.get(i.projectId) || null : null) };
    });
    const b = store.insert('invoices', { type: i.type, number: i.name, contactId: contact.get(i.partnerId).id, date: i.date, dueDate: i.dueDate, state: 'draft', paid: [], lines, supplierRef: i.supplierRef || '', etimsRef: i.etimsRef || '', oneId: i.id, currencyNote: i.currency === 'KES' ? '' : `Billed in ${i.currency} at ${rate} in Pentarch One` });
    op.postInvoice(store, b.id);
    if (sale && i.etims) b.etims = i.etims.cuInvoiceNo;
    inv.set(i.id, b);
  }
  const settle = (b, amount, date, account, label) => { // non-cash settlement: withholding certificates and rounding on foreign currency
    amount = r2(Math.min(amount, op.dueOf(b))); if (amount <= 0.004) return;
    const sale = b.type === 'out';
    const mv = postMove(store, { date, journal: 'GEN', ref: `${b.number} ${label}`, lines: sale ? [{ account, debit: amount, label }, { account: '1100', credit: amount, label: b.number, partnerId: b.contactId }] : [{ account: '2000', debit: amount, label: b.number, partnerId: b.contactId }, { account, credit: amount, label }], sourceType: 'settlement', partnerId: b.contactId });
    b.paid.push({ moveId: mv.id, amount, date, label });
  };

  // receipts and payments, with the same references, into the same bank, M-Pesa and cash accounts
  const jcode = (id) => S.get('journals', id)?.code;
  const JACC = { BNK1: '1000', MPESA: '1010', PETTY: '1020', TILL: '1020', USD: '1030' };
  for (const p of S.all('payments').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))) {
    const b = inv.get(p.invoiceId); if (!b) continue;
    const account = JACC[jcode(p.journalId)] || '1000'; const cash = r2(p.amountKES ?? p.amount * (p.rate || 1));
    const due = op.dueOf(b); const take = r2(Math.min(cash, due));
    if (take > 0) op.recordMoney(store, { kind: b.type === 'out' ? 'receipt' : 'payment', invoiceId: b.id, date: p.date, account, amount: take, ref: p.ref || p.name, method: p.method || '', contactId: b.contactId, onePaymentId: p.id });
    if (cash - take > 0.004) op.recordMoney(store, { kind: 'income', date: p.date, account, amount: r2(cash - take), category: ensure('7000'), desc: `Exchange difference on ${b.number}`, ref: p.ref || p.name });
    if (p.whvat) settle(b, p.whvat, p.date, ensure('1160'), `VAT withheld${p.certNo ? `, certificate ${p.certNo}` : ''}`);
    if (p.wht) settle(b, p.wht, p.date, ensure('2270'), 'Withholding tax deducted');
    const oneInv = S.get('invoices', p.invoiceId);
    if (oneInv && oneInv.currency !== 'KES' && eop.invoiceResidual(oneInv) < 0.01) settle(b, op.dueOf(b), p.date, ensure('7000'), 'Exchange difference');
  }

  // every other movement of money in One: wages and statutory remittances, VAT and withholding paid to KRA,
  // expense claims, petty cash, bank and M-Pesa charges, transfers and till over/short
  const KINDS = new Set(['expense', 'charge', 'payrun-pay', 'payrun-remit', 'tax', 'petty', 'transfer', 'pos', 'vat']);
  const months = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  for (const mv of S.where('moves', (m) => m.state === 'posted' && KINDS.has(m.sourceType)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))) {
    const cashL = mv.lines.filter((l) => CASH[code(l)]); if (!cashL.length) continue;
    const other = mv.lines.filter((l) => !CASH[code(l)]);
    if (!other.length) { // transfer between cash accounts
      const from = cashL.find((l) => l.credit > 0); const to = cashL.find((l) => l.debit > 0);
      if (from && to && CASH[code(from)] !== CASH[code(to)]) op.recordMoney(store, { kind: 'transfer', date: mv.date, account: CASH[code(from)], toAccount: CASH[code(to)], amount: from.credit, desc: mv.ref || 'Transfer' });
      continue;
    }
    for (const c of cashL) {
      const account = CASH[code(c)]; const out = c.credit > 0; const amount = out ? c.credit : c.debit;
      let category, desc = mv.ref || mv.narration || '', taxCode = null, jobFundMain = null, jobFund = null;
      if (mv.sourceType === 'payrun-pay') { category = ensure('6000'); desc = `Net salaries, ${months(mv.date)}`; }
      else if (mv.sourceType === 'payrun-remit') { category = ensure('6000'); desc = `PAYE, NSSF, SHIF, Housing Levy and NITA paid to KRA and the funds, ${months(mv.date)}`; }
      else if (mv.sourceType === 'charge') { category = ensure('6160'); desc = desc || 'Bank and M-Pesa charges'; }
      else if (mv.sourceType === 'pos') { category = ensure(code(other[0])); desc = 'Showroom till over or short'; }
      else if (mv.sourceType === 'expense' && other.some((l) => code(l) === '2280')) { const x = S.get('expenses', mv.sourceId); category = ensure(x?.accountCode || '6150'); taxCode = x?.taxCode === 'PVAT16' ? 'PVAT16' : null; desc = `Expense claim ${x?.name || ''}: ${x?.desc || ''}`.trim(); jobFund = mv.sourceType === 'expense' ? (S.get('expenses', mv.sourceId)?.projectId ? fund.get(S.get('expenses', mv.sourceId).projectId) || null : null) : null; }
      else {
        const main = other.filter((l) => !l.tax && code(l) !== '1200');
        if (main.length > 1 && !other.some((l) => PAYROLL_LIAB.test(code(l)))) { // several lines: one entry each
          for (const l of main) { const amt = r2(Math.abs((l.debit || 0) - (l.credit || 0)) * (other.some((x) => code(x) === '1200') ? 1.16 : 1)); if (amt > 0.004) op.recordMoney(store, { kind: (l.debit || 0) > 0 ? 'expense' : 'income', date: mv.date, account, amount: amt, category: map(code(l)), taxCode: other.some((x) => code(x) === '1200') ? 'PVAT16' : null, desc: l.label || desc }); }
          continue;
        }
        const l = main[0] || other[0]; if (l.projectId && fund.get(l.projectId)) jobFundMain = fund.get(l.projectId); category = code(l) === '1110' ? ensure('6000') : map(code(l)); // salary advances are part of pay taxCode = other.some((x) => code(x) === '1200') ? 'PVAT16' : null;
        if (code(l) === '2120') desc = `VAT paid to KRA, ${months(addMonths(monthStart(mv.date), -1))}`;
        if (code(l) === '2270') desc = 'Withholding tax paid to KRA';
      }
      op.recordMoney(store, { kind: out ? 'expense' : 'income', date: mv.date, account, amount, category, taxCode, desc, fundId: jobFund || jobFundMain });
    }
  }

  // materials issued to a job from stock: tag the cost to the job's code (moves the cost between codes, not between accounts)
  for (const mv of S.where('moves', (m) => m.state === 'posted' && m.sourceType === 'picking')) {
    for (const l of mv.lines) { if (!l.projectId || !fund.get(l.projectId)) continue; const c = code(l); if (!c || !c.startsWith('5')) continue; const amt = r2((l.debit || 0) - (l.credit || 0)); if (Math.abs(amt) < 0.005) continue;
      postMove(store, { date: mv.date, journal: 'GEN', ref: `${mv.ref || 'Delivery'} · materials to ${S.get('projects', l.projectId)?.name || 'job'}`, lines: [{ account: '5000', debit: Math.max(amt, 0), credit: Math.max(-amt, 0), fundId: fund.get(l.projectId), label: 'Materials issued to the job' }, { account: '5000', debit: Math.max(-amt, 0), credit: Math.max(amt, 0), label: 'Materials issued to the job' }], sourceType: 'job-materials' }); }
  }

  // depreciation, and stock counted at each month end, so profit agrees with Pentarch One
  for (const mv of S.where('moves', (m) => m.state === 'posted' && m.sourceType === 'depreciation')) postMove(store, { date: mv.date, journal: 'GEN', ref: mv.ref || 'Depreciation', lines: mv.lines.map((l) => ({ account: map(code(l)), debit: l.debit || 0, credit: l.credit || 0, label: l.label })), sourceType: 'depreciation' });
  const stock = ensure('1300');
  for (let m = monthStart(openDate); m <= today; m = addMonths(m, 1)) {
    const d = monthEnd(m) > today ? today : monthEnd(m);
    const diff = r2(accountBalance(S, '1300', { to: d }) - accountBalance(store, stock, { to: d }));
    const grni = r2(accountBalance(S, '2010', { to: d }) - accountBalance(store, ensure('2010'), { to: d }));
    if (Math.abs(grni) > 0.004) postMove(store, { date: d, journal: 'GEN', ref: 'Goods received, supplier bill not yet in (from Pentarch One)', lines: [{ account: '5000', debit: Math.max(-grni, 0), credit: Math.max(grni, 0), label: 'Goods received not invoiced' }, { account: '2010', debit: Math.max(grni, 0), credit: Math.max(-grni, 0), label: 'Goods received not invoiced' }], sourceType: 'stock' });
    if (Math.abs(diff) > 0.004) postMove(store, { date: d, journal: 'GEN', ref: `Stock at ${d.split('-').reverse().join('/')} (count from Pentarch One)`, lines: [{ account: stock, debit: Math.max(diff, 0), credit: Math.max(-diff, 0), label: 'Stock on hand' }, { account: '5000', debit: Math.max(-diff, 0), credit: Math.max(diff, 0), label: 'Change in stock' }], sourceType: 'stock' });
  }
  // which sales order each invoice came from (for the link to the deal in CRM)
  const soBy = {}; for (const i of oneInvoices) if (i.type === 'out' && i.saleOrderId) { const o = S.get('saleOrders', i.saleOrderId); if (o && isCrmDeal(o, today, S)) soBy[i.name] = o.name; }
  store.setting('soByInvoice', soBy);
  return { S, inv };
}
