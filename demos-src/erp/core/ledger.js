// Double-entry engine. Every business document posts a balanced move; every report reads posted move lines.
import { r2, sum, addDays } from './util.js';

export const SECTIONS = {
  bank: { group: 'asset', label: 'Bank and cash' },
  receivable: { group: 'asset', label: 'Receivables' },
  current_asset: { group: 'asset', label: 'Current assets' },
  inventory: { group: 'asset', label: 'Inventory' },
  fixed_asset: { group: 'asset', label: 'Non-current assets' },
  payable: { group: 'liability', label: 'Payables' },
  current_liability: { group: 'liability', label: 'Current liabilities' },
  long_liability: { group: 'liability', label: 'Non-current liabilities' },
  equity: { group: 'equity', label: 'Equity' },
  income: { group: 'income', label: 'Revenue' },
  other_income: { group: 'income', label: 'Other income' },
  cogs: { group: 'expense', label: 'Cost of sales' },
  expense: { group: 'expense', label: 'Operating expenses' },
  depreciation: { group: 'expense', label: 'Depreciation' },
  other_expense: { group: 'expense', label: 'Other expenses' },
};
export const groupOf = (acc) => SECTIONS[acc.type]?.group;
export const isBS = (acc) => ['asset', 'liability', 'equity'].includes(groupOf(acc));
// Natural sign: assets and expenses are debit-normal
export const debitNormal = (acc) => ['asset', 'expense'].includes(groupOf(acc));

export function acc(store, code) {
  const a = store.find('accounts', (x) => x.code === String(code));
  if (!a) throw new Error(`Account ${code} missing`);
  return a.id;
}
export const accByCode = (store, code) => store.find('accounts', (x) => x.code === String(code));

export class LedgerError extends Error {}

export function lockDate(store) { return store.setting('lockDate') || ''; }

// lines: [{account (code) | accountId, debit, credit, partnerId, label, currency, amountCurrency, projectId, fundId, taxCode, base}]
export function postMove(store, { date, journal, ref = '', lines, sourceType = '', sourceId = null, partnerId = null, narration = '', name = null }) {
  if (!date) throw new LedgerError('Entry needs a date');
  const lock = lockDate(store);
  if (lock && date <= lock) throw new LedgerError(`Entries on or before the lock date (${lock}) are not allowed`);
  const jr = typeof journal === 'object' ? journal : store.find('journals', (j) => j.code === journal || j.id === journal);
  if (!jr) throw new LedgerError(`Journal ${journal} not found`);
  const clean = lines
    .map((l) => ({
      accountId: l.accountId ?? acc(store, l.account),
      debit: r2(l.debit || 0), credit: r2(l.credit || 0),
      partnerId: l.partnerId ?? partnerId ?? null, label: l.label || ref || '',
      currency: l.currency || 'KES', amountCurrency: l.amountCurrency != null ? r2(l.amountCurrency) : r2((l.debit || 0) - (l.credit || 0)),
      projectId: l.projectId || null, fundId: l.fundId || null, taxCode: l.taxCode || null, base: l.base != null ? r2(l.base) : null,
      productId: l.productId || null, qty: l.qty ?? null, tax: !!l.tax, memberId: l.memberId || null,
    }))
    .filter((l) => l.debit || l.credit)
    .map((l) => { if (l.debit < 0) { l.credit = r2(l.credit - l.debit); l.debit = 0; } if (l.credit < 0) { l.debit = r2(l.debit - l.credit); l.credit = 0; } const net = r2(l.debit - l.credit); l.debit = net > 0 ? net : 0; l.credit = net < 0 ? -net : 0; return l; });
  const d = sum(clean, (l) => l.debit), c = sum(clean, (l) => l.credit);
  if (Math.abs(d - c) > 0.004) throw new LedgerError(`Entry does not balance: debits ${d} vs credits ${c}`);
  if (!clean.length) return null;
  const yr = date.slice(0, 4);
  const mv = store.insert('moves', {
    name: name || store.seq(`${jr.code}/${yr}/`, 4), date, journalId: jr.id, ref, narration, state: 'posted',
    lines: clean, sourceType, sourceId, partnerId, total: d, createdAt: new Date().toISOString(),
  });
  return mv;
}

export function reverseMove(store, moveId, date, ref) {
  const m = store.get('moves', moveId);
  if (!m) return null;
  const jr = store.get('journals', m.journalId);
  return postMove(store, { date: date || m.date, journal: jr, ref: ref || `Reversal of ${m.name}`, sourceType: m.sourceType, sourceId: m.sourceId, partnerId: m.partnerId,
    lines: m.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit, amountCurrency: -l.amountCurrency })) });
}
export function cancelMove(store, moveId) {
  const m = store.get('moves', moveId); if (!m) return;
  const lock = lockDate(store);
  if (lock && m.date <= lock) throw new LedgerError('This entry is inside a locked period. Post a reversal instead.');
  m.state = 'cancelled'; store.changed();
}

export function postedLines(store, { from, to, accountIds, projectId, fundId, partnerId, journalId } = {}) {
  const out = [];
  for (const m of store.all('moves')) {
    if (m.state !== 'posted') continue;
    if (from && m.date < from) continue;
    if (to && m.date > to) continue;
    if (journalId && m.journalId !== journalId) continue;
    for (const l of m.lines) {
      if (accountIds && !accountIds.has(l.accountId)) continue;
      if (projectId && l.projectId !== projectId) continue;
      if (fundId && l.fundId !== fundId) continue;
      if (partnerId && l.partnerId !== partnerId) continue;
      out.push({ ...l, moveId: m.id, moveName: m.name, date: m.date, ref: m.ref, journalId: m.journalId, sourceType: m.sourceType, sourceId: m.sourceId });
    }
  }
  return out;
}

export function accountBalances(store, opts = {}) {
  const map = new Map();
  for (const a of store.all('accounts')) map.set(a.id, { account: a, debit: 0, credit: 0 });
  for (const l of postedLines(store, opts)) { const b = map.get(l.accountId); if (!b) continue; b.debit += l.debit; b.credit += l.credit; }
  for (const b of map.values()) { b.debit = r2(b.debit); b.credit = r2(b.credit); b.balance = r2(b.debit - b.credit); }
  return map;
}
export function accountBalance(store, code, opts = {}) {
  const a = accByCode(store, code); if (!a) return 0;
  return sum(postedLines(store, { ...opts, accountIds: new Set([a.id]) }), (l) => l.debit - l.credit);
}

export function fyStart(store, date) {
  const m = store.setting('fyStartMonth') || 1;
  const y = +date.slice(0, 4); const mm = +date.slice(5, 7);
  const sy = mm >= m ? y : y - 1;
  return `${sy}-${String(m).padStart(2, '0')}-01`;
}

export function trialBalance(store, from, to, opts = {}) {
  const opening = accountBalances(store, { ...opts, to: addDays(from, -1) });
  const period = accountBalances(store, { ...opts, from, to });
  const rows = [];
  for (const a of [...store.all('accounts')].sort((x, y) => (x.code < y.code ? -1 : 1))) {
    const o = opening.get(a.id), p = period.get(a.id);
    const ob = o.balance; const cb = r2(ob + p.debit - p.credit);
    if (!ob && !p.debit && !p.credit) continue;
    rows.push({ account: a, openDr: ob > 0 ? ob : 0, openCr: ob < 0 ? -ob : 0, debit: p.debit, credit: p.credit, closeDr: cb > 0 ? cb : 0, closeCr: cb < 0 ? -cb : 0 });
  }
  const tot = (k) => sum(rows, (r) => r[k]);
  const totals = { openDr: tot('openDr'), openCr: tot('openCr'), debit: tot('debit'), credit: tot('credit'), closeDr: tot('closeDr'), closeCr: tot('closeCr') };
  totals.balanced = Math.abs(totals.debit - totals.credit) < 0.01 && Math.abs(totals.closeDr - totals.closeCr) < 0.01 && Math.abs(totals.openDr - totals.openCr) < 0.01;
  return { rows, totals };
}

const SECTION_ORDER_PL = [
  ['income', 'Revenue', 1], ['cogs', 'Cost of sales', -1], ['GP', 'Gross profit'], ['expense', 'Operating expenses', -1], ['depreciation', 'Depreciation', -1],
  ['OP', 'Operating profit'], ['other_income', 'Other income', 1], ['other_expense', 'Other expenses', -1], ['NP', 'Net profit'],
];
export function profitLoss(store, from, to, opts = {}) {
  const bal = accountBalances(store, { ...opts, from, to });
  const sections = {};
  for (const b of bal.values()) {
    const a = b.account; if (isBS(a)) continue;
    const amount = groupOf(a) === 'income' ? r2(b.credit - b.debit) : r2(b.debit - b.credit);
    if (!amount && !b.debit && !b.credit) continue;
    (sections[a.type] = sections[a.type] || []).push({ account: a, amount });
  }
  Object.values(sections).forEach((rows) => rows.sort((x, y) => (x.account.code < y.account.code ? -1 : 1)));
  const t = (k) => sum(sections[k] || [], (r) => r.amount);
  const revenue = t('income'), cogs = t('cogs'), opex = r2(t('expense') + t('depreciation')), otherInc = t('other_income'), otherExp = t('other_expense');
  const gross = r2(revenue - cogs), operating = r2(gross - opex), net = r2(operating + otherInc - otherExp);
  return { sections, revenue, cogs, gross, opex, operating, otherInc, otherExp, net, order: SECTION_ORDER_PL,
    grossMargin: revenue ? (gross / revenue) * 100 : 0, netMargin: revenue ? (net / revenue) * 100 : 0 };
}

export function balanceSheet(store, asAt, opts = {}) {
  const bal = accountBalances(store, { ...opts, to: asAt });
  const fy = fyStart(store, asAt);
  const cye = profitLoss(store, fy, asAt, opts).net;
  const prior = profitLoss(store, '0000-01-01', addDays(fy, -1), opts).net;
  const groups = { asset: {}, liability: {}, equity: {} };
  for (const b of bal.values()) {
    const a = b.account; if (!isBS(a)) continue;
    const g = groupOf(a); const amount = g === 'asset' ? b.balance : r2(-b.balance);
    if (!amount) continue;
    (groups[g][a.type] = groups[g][a.type] || []).push({ account: a, amount });
  }
  for (const g of Object.values(groups)) Object.values(g).forEach((rows) => rows.sort((x, y) => (x.account.code < y.account.code ? -1 : 1)));
  const tg = (g) => sum(Object.values(groups[g]).flat(), (r) => r.amount);
  const assets = tg('asset'), liabilities = tg('liability');
  const equityBooked = tg('equity');
  const equity = r2(equityBooked + cye + prior);
  return { groups, assets, liabilities, equityBooked, currentYearEarnings: cye, priorUnallocated: prior, equity, fyStart: fy,
    balanced: Math.abs(assets - liabilities - equity) < 0.01, difference: r2(assets - liabilities - equity) };
}

export function generalLedger(store, accountId, from, to, opts = {}) {
  const ids = new Set([accountId]);
  const opening = sum(postedLines(store, { ...opts, accountIds: ids, to: addDays(from, -1) }), (l) => l.debit - l.credit);
  const lines = postedLines(store, { ...opts, accountIds: ids, from, to }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.moveId - b.moveId));
  let run = opening;
  for (const l of lines) { run = r2(run + l.debit - l.credit); l.running = run; }
  return { opening, lines, closing: run, debit: sum(lines, (l) => l.debit), credit: sum(lines, (l) => l.credit) };
}
