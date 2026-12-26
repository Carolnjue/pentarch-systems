// Scripted checks for Pentarch Books. Run: node check-books.mjs
import { createStore } from '../erp/core/store.js';
import { trialBalance, balanceSheet, profitLoss, accountBalance } from '../erp/core/ledger.js';
import { vatReport } from '../erp/core/erp-ops.js';
import { r2, sum } from '../erp/core/util.js';
import * as op from './ops.js';
import { seedBooks } from './seed.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
for (const kind of ['business', 'ngo', 'chama']) {
  const st = createStore({ key: 'b', tables: op.TABLES, seed: (s) => seedBooks(s, kind, '2026-12-26') }).init(null);
  const tb = trialBalance(st, '2026-01-01', '2026-12-31'); const bs = balanceSheet(st, '2026-12-31'); const pl = profitLoss(st, '2026-01-01', '2026-12-31');
  ok(tb.totals.balanced, `${kind} trial balance`); ok(bs.balanced, `${kind} balance sheet ${bs.difference}`);
  const ar = accountBalance(st, '1100'); const arSub = sum(st.where('invoices', (i) => i.type === 'out'), (i) => op.dueOf(i)); ok(Math.abs(ar - arSub) < 0.01, `${kind} debtors ${ar} vs ${arSub}`);
  const ap = -accountBalance(st, '2000'); const apSub = sum(st.where('invoices', (i) => i.type === 'in'), (i) => op.dueOf(i)); ok(Math.abs(ap - apSub) < 0.01, `${kind} creditors ${ap} vs ${apSub}`);
  for (const a of ['1000', '1010', '1020']) ok(accountBalance(st, a) >= 0, `${kind} ${a} not overdrawn (${accountBalance(st, a)})`);
  console.log(kind, 'revenue', pl.revenue, 'net', pl.net, 'cash', ['1000', '1010', '1020'].map((a) => accountBalance(st, a)).join(' / '), 'moves', st.all('moves').length);
  if (kind === 'business') { const v = vatReport(st, '2026-11-01', '2026-11-30'); ok(Math.abs(v.rows.standard.tax - r2(v.rows.standard.base * 0.16)) < 2, 'vat 16%'); ok(v.rows.exempt.base > 0, 'exempt sales on VAT report'); console.log('VAT Nov', v.rows.standard, v.rows.exempt, v.output, v.input, v.net); }
  if (kind === 'ngo') { for (const f of st.all('funds')) { const b = op.budgetVsActual(st, f.id, '2026-01-01', '2026-12-31'); console.log(f.code, 'budget', b.budget, 'actual', b.actual, 'received', b.received); ok(b.actual > 0, `${f.code} has spending`); } }
  if (kind === 'chama') { const tot = sum(st.all('members'), (m) => op.memberSavings(st, m.id)); ok(Math.abs(tot - -accountBalance(st, '3000')) < 0.05, `member savings ${tot} = account 3000 ${-accountBalance(st, '3000')}`); for (const ln of st.all('loans')) { const s = op.loanState(st, ln, '2026-12-26'); console.log('loan', ln.principal, s.principalLeft, s.interestDue, s.status); } ok(Math.abs(accountBalance(st, '1150') - sum(st.all('loans'), (l) => op.loanState(st, l, '2026-12-26').principalLeft)) < 0.05, 'loan book = loans receivable'); }
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
