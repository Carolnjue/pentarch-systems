// Scripted checks for Pentarch Books. Run: node check-books.mjs
import { createStore } from '../erp/core/store.js';
import { trialBalance, balanceSheet, profitLoss, accountBalance } from '../erp/core/ledger.js';
import { vatReport } from '../erp/core/erp-ops.js';
import { r2, sum } from '../erp/core/util.js';
import * as op from './ops.js';
import { seedBooks } from './seed.js';
import { oneStore, storyFacts } from '../erp/core/story.js';
import { seedCrm, TABLES as CRM_TABLES } from '../crm/seed.js';
import * as eop from '../erp/core/erp-ops.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
for (const kind of ['business', 'ngo', 'chama']) {
  const st = createStore({ key: 'b', tables: op.TABLES, seed: (s) => seedBooks(s, kind, '2026-12-26') }).init(null);
  const tb = trialBalance(st, '2026-01-01', '2026-12-31'); const bs = balanceSheet(st, '2026-12-31'); const pl = profitLoss(st, '2026-01-01', '2026-12-31');
  ok(tb.totals.balanced, `${kind} trial balance`); ok(bs.balanced, `${kind} balance sheet ${bs.difference}`);
  ok(Math.abs(bs.currentYearEarnings - pl.net) < 0.01, `${kind}: the balance sheet's surplus for the year equals the ${kind === 'business' ? 'P&L' : 'income and expenditure'} result`);
  ok(Math.abs(bs.assets - (bs.liabilities + bs.equity)) < 0.01, `${kind}: assets = liabilities + equity`);
  { let run = 0; for (let m = 1; m <= 12; m++) { const a = `2026-${String(m).padStart(2, '0')}-01`; const b = new Date(Date.UTC(2026, m, 0)).toISOString().slice(0, 10); run += profitLoss(st, a, b).net; } ok(Math.abs(run - pl.net) < 0.05, `${kind}: monthly results add up to the year`); }
  { const cash = op.cashAccounts(st).reduce((a, x) => a + accountBalance(st, x.code, { to: '2026-12-31' }), 0); const moneyNet = st.all('money').reduce((a, m) => a, 0); ok(Math.abs(cash - (bs.groups.asset.bank || []).reduce((a, r) => a + r.amount, 0)) < 0.05, `${kind}: cash on the balance sheet = the cash, bank and M-Pesa ledgers`); }
  const ar = accountBalance(st, '1100'); const arSub = sum(st.where('invoices', (i) => i.type === 'out'), (i) => op.dueOf(i)); ok(Math.abs(ar - arSub) < 0.01, `${kind} debtors ${ar} vs ${arSub}`);
  const ap = -accountBalance(st, '2000'); const apSub = sum(st.where('invoices', (i) => i.type === 'in'), (i) => op.dueOf(i)); ok(Math.abs(ap - apSub) < 0.01, `${kind} creditors ${ap} vs ${apSub}`);
  for (const a of ['1000', '1010', '1020']) ok(accountBalance(st, a) >= 0, `${kind} ${a} not overdrawn (${accountBalance(st, a)})`);
  console.log(kind, 'revenue', pl.revenue, 'net', pl.net, 'cash', ['1000', '1010', '1020'].map((a) => accountBalance(st, a)).join(' / '), 'moves', st.all('moves').length);
  // recurring invoices: one per period up to today, none twice
  for (const r of st.all('recurring')) {
    const inv = st.where('invoices', (i) => i.recurringId === r.id);
    ok(inv.length === r.made && (inv.length > 0 || r.startDate > '2026-12-26'), `${kind} recurring "${r.name}" made ${inv.length} invoices`);
    ok(new Set(inv.map((i) => i.date)).size === inv.length, `${kind} recurring "${r.name}" has no duplicate dates`);
    ok(!inv.length || inv.every((i) => i.state === 'posted') === !!r.autoIssue, `${kind} recurring "${r.name}" issued automatically`);
    if (r.freq === 'monthly' && !r.count) ok(r.nextDate > '2026-12-26' && inv.length === 12, `${kind} monthly schedule is up to date (${inv.length})`);
    if (r.count) ok(r.made <= r.count, `${kind} schedule stops at its count`);
  }
  const before = st.all('invoices').length; op.runRecurring(st, '2026-12-26'); ok(st.all('invoices').length === before, `${kind} running again makes nothing new`);
  { const ahead = '2027-01-31'; const due = st.where('recurring', (x) => op.recurringActive(x) && x.nextDate <= ahead).length; const n1 = st.all('invoices').length; op.runRecurring(st, ahead); ok(st.all('invoices').length - n1 === due, `${kind} next month's run makes ${due} invoice(s)`); }
  ok(trialBalance(st, '2026-01-01', '2027-12-31').totals.balanced, `${kind} books balance after recurring runs`);
  // permissions: a viewer cannot record money
  st.setGuard(() => { const u = st.get('users', st.setting('currentUser')); if (u.role === 'viewer') { const e = new Error('View only'); e.permission = true; throw e; } });
  st.db.settings.currentUser = st.find('users', (u) => u.role === 'viewer').id;
  let refused = false; const n0 = st.all('money').length; try { op.recordMoney(st, { kind: 'expense', account: '1020', amount: 100, category: '6150', desc: 'x', date: '2026-12-26' }); } catch (e) { refused = e.permission; } ok(refused && st.all('money').length === n0, `${kind} viewer cannot record money`);
  st.setGuard(null);
  // statement import, matching and aged balances
  const csvM = '"MPESA FULL STATEMENT"\r\n"Customer Name:","KAMAU & DAUGHTERS"\r\n"Receipt No.","Completion Time","Details","Transaction Status","Paid In","Withdrawn","Balance"\r\n"TLW3KQ9P2Z","2026-12-24 10:12:01","Funds received from ACME, ""Kitengela"" Acc INV-0001","Completed","1,250.00","","9,000.00"\r\n"TLW3KR0A7M","2026-12-24 11:02:44","Pay Bill charge","Completed","","33.00","8,967.00"\r\n"TLW3KS1B8N","2026-12-24 11:05:00","Reversal","Failed","500.00","",""';
  const pm = op.parseStatementCsv(csvM); ok(pm.format === 'M-Pesa statement' && pm.rows.length === 2 && pm.rows[0].amount === 1250 && pm.rows[1].amount === -33 && pm.rows[0].label.includes('"Kitengela"'), `${kind} M-Pesa CSV parsed (quotes, commas, failed rows skipped)`);
  const pb = op.parseStatementCsv('Date,Description,Reference,Debit,Credit,Balance\r\n24/12/2026,"RTGS IN, ACME",FT2601,,12000.00,\r\n23/12/2026,Ledger fee,CHG01,350.00,,'); ok(pb.rows.length === 2 && pb.rows[0].date === '2026-12-24' && pb.rows[0].amount === 12000 && pb.rows[1].amount === -350, `${kind} bank CSV parsed (dd/mm/yyyy, debit and credit)`);
  const sample = op.sampleStatementCsv(st, '1010', '2026-12-26'); const ps = op.parseStatementCsv(sample);
  const r1 = op.importStatement(st, '1010', ps.rows); const r2x = op.importStatement(st, '1010', ps.rows); ok(r1.added > 0 && r2x.added === 0 && r2x.skipped === ps.rows.length, `${kind} import adds ${r1.added} lines and re-import adds none`);
  const nm = op.autoMatchBank(st, '1010'); ok(kind === 'chama' ? nm >= 0 : nm > 0, `${kind} auto-match reconciled ${nm} lines (only unique matches)`); ok(st.find('bankLines', (l) => l.account === '1010' && /charge/i.test(l.label) && l.imported).state === 'open', `${kind} an unknown charge stays open for review`);
  ok(trialBalance(st, '2026-01-01', '2027-12-31').totals.balanced, `${kind} books balance after reconciliation`);
  for (const k of ['ar', 'ap']) { const ag = op.agedBalances(st, k, '2027-12-31'); const ctl = k === 'ar' ? accountBalance(st, '1100') : -accountBalance(st, '2000'); ok(Math.abs(sum(ag.rows, (r) => r.total) - ctl) < 0.01, `${kind} aged ${k === 'ar' ? 'receivables' : 'payables'} total = control account (${ctl})`); for (const r of ag.rows) ok(Math.abs(r.current + r.d30 + r.d60 + r.d90 + r.older - r.total) < 0.01, `${kind} aged buckets add up for ${r.contactId}`); }
  if (kind === 'business') { const v = vatReport(st, '2026-11-01', '2026-11-30'); ok(Math.abs(v.rows.standard.tax - r2(v.rows.standard.base * 0.16)) < 2, 'vat 16%'); ok(v.rows.standard.base > 0 && v.output > 0, 'standard-rated sales on the VAT report'); console.log('VAT Nov', v.rows.standard, v.rows.exempt, v.output, v.input, v.net); }
  if (kind === 'ngo') { for (const f of st.all('funds')) { const b = op.budgetVsActual(st, f.id, '2026-01-01', '2026-12-31'); console.log(f.code, 'budget', b.budget, 'actual', b.actual, 'received', b.received); ok(b.actual > 0, `${f.code} has spending`); } }
  if (kind === 'chama') { const tot = sum(st.all('members'), (m) => op.memberSavings(st, m.id)); ok(Math.abs(tot - -accountBalance(st, '3000')) < 0.05, `member savings ${tot} = account 3000 ${-accountBalance(st, '3000')}`); for (const ln of st.all('loans')) { const s = op.loanState(st, ln, '2026-12-26'); console.log('loan', ln.principal, s.principalLeft, s.interestDue, s.status); } ok(Math.abs(accountBalance(st, '1150') - sum(st.all('loans'), (l) => op.loanState(st, l, '2026-12-26').principalLeft)) < 0.05, 'loan book = loans receivable'); }
}

// VAT wording: the purchase codes use KRA's terms
{ const { TAXES } = await import('../erp/core/kenya.js');
  ok(TAXES.ZR.name.startsWith('Zero-rated') && TAXES.EX.name === 'Exempt' && TAXES.PEX.name.startsWith('Exempt') && TAXES.PNV && TAXES.PNV.rate === 0 && TAXES.PNV.box === 'nonvat', 'VAT codes read Zero-rated, Exempt and No VAT (supplier not VAT-registered) as separate classes');
  const vr = eop.vatReport(createStore({ key: 'v', tables: op.TABLES, seed: (s) => seedBooks(s, 'business', '2026-12-26') }).init(null), '2026-12-01', '2026-12-31'); ok('pnonvat' in vr.rows, 'the VAT report keeps purchases from non-registered suppliers apart'); }
// one story: Pentarch One, Pentarch CRM and Pentarch Books share the same company, customers, orders and invoices
{
  const T = '2026-12-26'; const S = oneStore(T); const F = storyFacts(T);
  const b = createStore({ key: 'sb', tables: op.TABLES, seed: (x) => seedBooks(x, 'business', T) }).init(null);
  const c = createStore({ key: 'sc', tables: CRM_TABLES, seed: (x) => seedCrm(x, T) }).init(null);
  ok(b.setting('org').name === S.setting('company').name && c.setting('company').name === S.setting('company').name, 'one company across One, CRM and Books');
  ok(S.where('partners', (p) => p.customer).every((p) => b.find('contacts', (x) => x.name === p.name && x.type === 'customer') && (p.cash || c.find('companies', (x) => x.name === p.name))), 'every One customer is in Books, and every account customer in CRM');
  ok(c.all('users').every((u) => S.find('users', (x) => x.name === u.name)), 'the CRM sales team are One users');
  const won = c.where('deals', (d) => d.status === 'won');
  ok(won.length === F.chains.length && won.every((d) => { const so = S.find('saleOrders', (o) => o.name === d.soRef); return so && so.state === 'sale' && Math.abs(eop.docTotals(so.lines).untaxed - d.value) < 0.01 && c.get('companies', d.companyId).name === S.get('partners', so.partnerId).name; }), `each won CRM deal (${won.length}) is a confirmed One sales order with the same customer and value`);
  ok(c.where('deals', (d) => d.oneQuoteId).every((d) => S.get('saleOrders', d.oneQuoteId)?.name === d.soRef && c.find('quotes', (q) => q.dealId === d.id && q.number === d.soRef)), 'open One quotations are open CRM deals with the same quotation number');
  const oneInv = S.where('invoices', (i) => i.state === 'posted' && ['out', 'in'].includes(i.type));
  ok(oneInv.every((i) => { const x = b.find('invoices', (y) => y.number === i.name); return x && x.date === i.date && (i.currency !== 'KES' || Math.abs(op.totals(x.lines).total - i.totalKES) < 0.01); }), `all ${oneInv.length} One invoices and bills are in Books with the same number, date and total`);
  ok(oneInv.filter((i) => i.currency === 'KES').every((i) => { const x = b.find('invoices', (y) => y.number === i.name); return Math.abs(op.dueOf(x) - eop.invoiceResidual(i)) < 0.01; }), 'what is still owed on each invoice agrees between One and Books');
  ok(won.flatMap((d) => d.invoiceRefs).every((n) => b.find('invoices', (x) => x.number === n)), 'invoices from won CRM deals are in Books');
  for (const [o, k, n] of [['1000', '1000', 'Equity Bank'], ['1020', '1010', 'M-Pesa Paybill'], ['1100', '1100', 'trade debtors'], ['2000', '2000', 'trade creditors']]) ok(Math.abs(accountBalance(S, o, { to: T }) - accountBalance(b, k, { to: T })) < 0.01, `${n} balance agrees between One and Books`);
  const p1 = profitLoss(S, '2026-01-01', T), p2 = profitLoss(b, '2026-01-01', T);
  ok(Math.abs(p1.revenue - p2.revenue) < 0.01 && Math.abs(p1.gross - p2.gross) < 0.01 && Math.abs(p1.net - p2.net) < 5, `revenue, gross profit and net profit agree (One ${p1.net}, Books ${p2.net})`);
  const pr = b.find('invoices', (x) => x.type === 'out' && op.dueOf(x) > 0 && b.setting('soByInvoice')[x.number]) || b.find('invoices', (x) => x.type === 'out' && op.dueOf(x) > 0);
  const csv = op.sampleStatementCsv(b, '1010', T); const parsed = op.parseStatementCsv(csv); const r = op.importStatement(b, '1010', parsed.rows); const m = op.autoMatchBank(b, '1010');
  ok(r.added > 0 && b.where('bankLines', (l) => l.state === 'matched' && /Acc INV\//.test(l.label || '')).length > 0, 'an M-Pesa receipt quoting the One invoice number reconciles in Books');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
