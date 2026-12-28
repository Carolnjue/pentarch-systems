// Pentarch SACCO — independent checks of the engine maths. Run: node test/unit.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../engine.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(Math.abs(a - b) < 0.011, `${m}: got ${a}, expected ${b}`);
const T = (y, mo, d) => new Date(y, mo - 1, d, 12).getTime();
const base = () => ({
  settings: { type: 'DT', sharePar: 500, minShares: 50, minDeposit: 1000, exciseRate: 20, whtRate: 5, reserveRate: 20, provision: { Performing: 1, Watch: 5, Substandard: 25, Doubtful: 50, Loss: 100 }, capitalDT: { core: 10000000, coreAssets: 10, coreDeposits: 8, inst: 8, liquidity: 15 }, capitalNWDT: { core: 5000000, coreAssets: 8, coreDeposits: 5, liquidity: 10 } },
  products: [{ id: 'dev', name: 'Development', multiple: 4, maxTerm: 48, rate: 12, method: 'reducing', feeFlat: 500, insurancePct: 1, guarantorsMin: 2, minMonths: 6, checkoff: true }, { id: 'ins', name: 'Instant', instant: true, maxAmount: 50000, multiple: 0, maxTerm: 3, rate: 15, method: 'flat', feePct: 0, insurancePct: 0, guarantorsMin: 0, minMonths: 3 }],
  members: [
    { id: 'a', name: 'A', joined: T(2024, 1, 1), basicPay: 60000, otherDeductions: 20000, monthlyDeposit: 3000, employer: 'e1', payrollNo: 'P1', status: 'active' },
    { id: 'b', name: 'B', joined: T(2024, 1, 1), employer: 'e1', payrollNo: 'P2', status: 'active' },
    { id: 'c', name: 'C', joined: T(2024, 1, 1), employer: 'e1', payrollNo: 'P3', status: 'active' },
  ],
  journal: [], loans: [],
});
const d = base();
E.post(d, { t: T(2025, 12, 31), ref: 'OPEN', desc: 'Opening', lines: [{ a: '1020', dr: 2000000 }, { a: '3000', cr: 25000, m: 'a' }, { a: '3000', cr: 25000, m: 'b' }, { a: '3000', cr: 25000, m: 'c' }, { a: '2000', cr: 100000, m: 'a' }, { a: '2000', cr: 400000, m: 'b' }, { a: '2000', cr: 300000, m: 'c' }, { a: '3200', cr: 1125000 }] });
eq(E.deposits(d, 'a'), 100000, 'deposits sub-ledger'); eq(E.shares(d, 'b'), 25000, 'share register');

// schedule
const s = E.schedule(100000, 12, 'reducing', 12, T(2026, 1, 15)); eq(s[0].interest, 1000, 'reducing: 12% a year = 1% a month'); eq(E.sum(s, (i) => i.principal), 100000, 'principal sums'); eq(s[0].principal + s[0].interest, 8884.88, 'annuity instalment');
const f = E.schedule(30000, 3, 'flat', 15, T(2026, 1, 15)); eq(E.sum(f, (i) => i.interest), 1125, 'flat 15% a year for 3 months');

// charges: processing fee + 20% excise on the fee (not on interest) + 1% insurance
const c = E.charges(d, d.products[0], 300000); eq(c.fee, 500, 'flat processing fee'); eq(c.excise, 100, 'excise 20% of fee'); eq(c.ins, 3000, '1% insurance'); eq(c.net, 296400, 'net disbursement');

// appraisal
let ap = E.appraise(d, 'a', 'dev', 300000, 24, [{ m: 'b', amount: 100000 }, { m: 'c', amount: 100000 }], T(2026, 1, 15));
ok(ap.limit === 400000, '4× deposits'); eq(ap.cover, 200000, 'needs cover above free deposits');
ok(ap.checks.find((x) => /Two-thirds/.test(x[0]))[1] === true, 'two-thirds rule passes'); ok(ap.ok, 'appraisal passes');
ap = E.appraise(d, 'a', 'dev', 400000, 12, [{ m: 'b', amount: 150000 }, { m: 'c', amount: 150000 }], T(2026, 1, 15)); ok(!ap.checks.find((x) => /Two-thirds/.test(x[0]))[1], 'big instalment breaks the two-thirds rule');
ap = E.appraise(d, 'a', 'dev', 300000, 24, [{ m: 'b', amount: 500000 }], T(2026, 1, 15)); ok(!ap.ok, 'guarantor over-pledging refused');
ap = E.appraise(d, 'a', 'ins', 30000, 3, [], T(2026, 1, 15)); ok(ap.ok && ap.limit === 50000, 'instant loan within half of free deposits, capped');

// disbursement posts fees, excise, insurance and nets to FOSA
const ln = { id: 'L1', no: 'LN1', member: 'a', product: 'dev', amount: 300000, months: 24, guarantors: [{ m: 'b', amount: 100000 }, { m: 'c', amount: 100000 }], status: 'approved' }; d.loans.push(ln);
E.disburse(d, ln, T(2026, 1, 15), 'fosa'); eq(E.fosa(d, 'a'), 296400, 'net to FOSA'); eq(-E.bal(d, '2310'), 100, 'excise payable'); eq(-E.bal(d, '4010'), 500, 'fee income'); eq(E.loanPrincipal(d, 'L1'), 300000, 'gross loan booked');
ok(E.guaranteeExposure(d, 'b') === 100000, 'guarantor exposure'); eq(E.freeDeposits(d, 'b'), 300000, 'free deposits reduced by guarantee');

// accrual and classification
E.accrue(d, T(2026, 3, 1)); eq(E.loanInterestDue(d, 'L1'), ln.schedule[0].interest, 'first instalment interest accrued (check-off loans fall due on the 28th)'); eq(-E.bal(d, '4000'), 3000, 'interest income 1% of 300,000');
ok(E.classify(ln, T(2026, 3, 5)).cls === 'Watch', '5 days past due = Watch');
ok(E.classify(ln, T(2026, 4, 30)).cls === 'Substandard', '61 days = Substandard');
// accrue months 2..5 while unpaid: from Substandard onwards interest goes to suspense
E.accrue(d, T(2026, 7, 1)); ok(ln.schedule[3].suspended, 'interest suspended once non-performing'); ok(-E.bal(d, '2100') > 0, 'interest in suspense recorded');
const incomeBefore = -E.bal(d, '4000');
// provisioning on 300,000 principal Substandard = 25%
let pt = E.provisionTable(d, T(2026, 7, 1)); eq(pt.required, 75000, '25% of principal for Substandard'); E.provide(d, T(2026, 7, 1)); eq(-E.bal(d, '1210'), 75000, 'allowance booked'); eq(E.bal(d, '5100'), 75000, 'provision expense');
// repayment clears oldest interest then principal and releases suspense to income
const due5 = E.sum(ln.schedule.slice(0, 5), (i) => i.principal + i.interest);
E.repayLoan(d, ln, due5, T(2026, 7, 2), (a) => ({ a: '1030', dr: a }), 'UF1TEST');
ok(E.classify(ln, T(2026, 7, 2)).cls === 'Performing', 'paid up → Performing'); eq(E.suspense(d, 'L1'), 0, 'suspense released on payment'); ok(-E.bal(d, '4000') > incomeBefore, 'suspended interest recognised when paid');
E.provide(d, T(2026, 7, 2)); eq(-E.bal(d, '1210'), Math.round(E.loanPrincipal(d, 'L1') * 0.01 * 100) / 100, 'allowance released to 1% when performing');

// check-off with a missing line treated as deducted but not remitted
const adv = E.checkoffAdvice(d, 'e1', '2026-07'); ok(adv.length === 3, 'advice for every member of the employer'); const ra = adv.find((x) => x.m === 'a'); eq(ra.total, 3000 + E.instalment(ln), 'advice = deposit + instalment');
const rec = E.reconcile(d, 'e1', '2026-07', [{ payroll: 'P1', amount: ra.total }, { payroll: 'P2', amount: 500 }, { payroll: 'X9', amount: 100 }]);
ok(rec.rows.find((r) => r.m === 'a').status === 'matched' && rec.rows.find((r) => r.m === 'b').status === 'short' && rec.rows.find((r) => r.m === 'c').status === 'missing' && rec.unknown.length === 1, 'reconciliation statuses');
const depC = E.deposits(d, 'c'); E.postCheckoff(d, 'e1', '2026-07', rec, T(2026, 7, 28), 'CO-07', { c: 'employer' });
eq(E.deposits(d, 'c'), depC + 1000, 'member not penalised for employer non-remittance'); eq(E.employerArrears(d, 'e1'), 1000, 'employer owes the unremitted amount');

// statements
E.checks(d).forEach(([n, okk, det]) => ok(okk, n + ' ' + det));
const r = E.ratios(d, T(2026, 7, 30)); ok(r.find((x) => x.k === 'npl').v === 0, 'no NPLs after cure');

// year end: interest on deposits weighting and dividends
const di = E.depositInterest(d, 'c', 2026, 10); eq(di.rows[0].interest, 30000, 'opening 300,000 × 10% × 12/12'); eq(di.rows.find((x) => x.label.startsWith('July')).interest, Math.round(1000 * 10 * 5 / 1200 * 100) / 100, 'July deposit earns 5/12');
ok(!E.yearEnd(d, 2026, 8, 10).ok, 'no dividends when the year has no surplus');
E.post(d, { t: T(2026, 11, 30), ref: 'TB', desc: 'T-bill income', lines: [{ a: '1020', dr: 150000 }, { a: '4100', cr: 150000 }] });
const ye = E.yearEnd(d, 2026, 8, 10); eq(ye.reserve, Math.round(Math.max(0, ye.surplus) * 0.2 * 100) / 100, '20% of net surplus to statutory reserve'); eq(ye.totalDiv, 7500, '10% on 75,000 share capital');
if (ye.ok) { E.postYearEnd(d, ye, T(2026, 12, 31), 'fosa'); eq(-E.bal(d, '2300'), Math.round((ye.whtInterest + ye.whtDiv) * 100) / 100, '5% WHT on interest and dividends'); eq(E.bal(d, '2200') + E.bal(d, '2210'), 0, 'payables cleared'); E.checks(d).forEach(([n, okk, det]) => ok(okk, 'after year end: ' + n + ' ' + det)); } else ok(false, 'year end should be possible: ' + JSON.stringify([ye.surplus, ye.available, ye.totalDiv]));

// exit
const ex = E.exitStatement(d, 'b'); ok(!ex.canExit, 'cannot exit while guaranteeing a loan');
// --- research-driven checks ---
// published worked examples
{ const r = E.simpleReturn(200000, 11, 25000, 16, 5); eq(r.interest, 22000, 'Stima example: 11% on 200,000'); eq(r.dividend, 4000, 'Stima example: 16% on 25,000'); eq(r.net, 24700, 'Stima example: net after 5% WHT');
  const r2 = E.simpleReturn(0, 0, 20000, 20, 5); eq(r2.net, 3800, 'Sacco Review: 20,000 × 20% − 5% = 3,800');
  const dx = base(); E.post(dx, { t: T(2025, 12, 31), ref: 'O', desc: 'o', lines: [{ a: '1020', dr: 800000 }, { a: '2000', cr: 800000, m: 'a' }] });
  for (let k = 1; k <= 12; k++) E.post(dx, { t: T(2026, k, 25), ref: 'D', desc: 'd', lines: [{ a: '1020', dr: 5000 }, { a: '2000', cr: 5000, m: 'a' }] });
  const di = E.depositInterest(dx, 'a', 2026, 10); const tot = di.total != null ? di.total : E.sum(di.rows || di, (x) => x.interest); eq(tot, 82750, 'Education News Hub: 800,000 + 5,000 a month at 10% → 82,750');
  const g = E.r2(82750 + 3900); eq(E.r2(g * 0.05), 4332.5, 'WHT 5% on 86,650'); eq(E.r2(g - g * 0.05), 82317.5, 'net 82,317.50'); }
// r.40: classification uses the worse of days and instalments outstanding
{ const mk = (n, dueAgo) => ({ schedule: Array.from({ length: 20 }, (_, i) => ({ n: i + 1, due: T(2026, 12, 1) - (n - i) * 30.5 * 864e5 + (i >= n ? 400 * 864e5 : 0) - dueAgo, principal: 100, interest: 10, paidP: 0, paidI: 0 })) });
  const now = T(2026, 12, 1); ok(E.classify(mk(2, 0), now).cls !== 'Watch' && E.classify(mk(2, 0), now).inst === 2, 'two instalments overdue is at least Substandard');
  ok(E.classify(mk(13, 0), now).cls === 'Loss', 'more than twelve instalments overdue is Loss'); ok(E.classify({ schedule: [] }, now).cls === 'Performing', 'nothing overdue is Performing'); }
// write-off against the allowance; recovery back to the allowance, not income
{ const dx = base(); E.post(dx, { t: T(2024, 1, 1), ref: 'O', desc: 'o', lines: [{ a: '1020', dr: 500000 }, { a: '3000', cr: 500000, m: 'b' }] });
  const l = { id: 'W', no: 'LNW', member: 'a', product: 'dev', amount: 60000, months: 12, guarantors: [], status: 'approved' }; dx.loans.push(l); E.disburse(dx, l, T(2024, 6, 1), 'fosa');
  E.accrue(dx, T(2026, 12, 1)); E.provide(dx, T(2026, 12, 1)); ok(E.classify(l, T(2026, 12, 1)).cls === 'Loss', 'unpaid loan becomes Loss');
  const inc0 = -E.bal(dx, '4000'); const r = E.writeOff(dx, l, T(2026, 12, 2), 'minute 1'); ok(r.ok, 'Loss loan written off'); eq(E.loanPrincipal(dx, 'W'), 0, 'loan off the book'); eq(E.loanInterestDue(dx, 'W'), 0, 'interest receivable cleared'); eq(E.suspense(dx, 'W'), 0, 'suspense reversed');
  E.provide(dx, T(2026, 12, 2)); eq(-E.bal(dx, '1210'), 0, 'allowance used up by the write-off');
  E.recoverWrittenOff(dx, l, 10000, T(2026, 12, 3), (a) => ({ a: '1020', dr: a }), 'R1'); eq(-E.bal(dx, '4000'), inc0, 'recovery not booked as interest income'); eq(l.writtenOff.recovered, 10000, 'recovery recorded');
  const tb = E.trialBalance(dx); eq(tb.dr, tb.cr, 'trial balance after write-off and recovery');
  dx.members[0].insider = true; const l2 = { ...l, id: 'W2', status: 'active' }; ok(!E.writeOff(dx, l2, T(2026, 12, 4)).ok, 'insider write-off blocked without SASRA approval'); }
// guarantor rules from the by-laws
{ const dx = base(); dx.members.push({ id: 'o', name: 'O', official: 'Board member', status: 'active', joined: T(2020, 1, 1) }); ok(/Board/.test(E.guarantorIssue(dx, 'o')), 'board member cannot guarantee');
  for (let k = 0; k < 3; k++) dx.loans.push({ id: 'g' + k, status: 'active', guarantors: [{ m: 'c', amount: 1, status: 'accepted' }] }); ok(/three/.test(E.guarantorIssue(dx, 'c')), 'fourth guarantee refused'); ok(E.guarantorIssue(dx, 'b') === '', 'ordinary member may guarantee'); }
// dormant after twelve months without a transaction
{ const dx = base(); E.post(dx, { t: T(2025, 1, 10), ref: 'X', desc: 'x', lines: [{ a: '1020', dr: 100 }, { a: '2000', cr: 100, m: 'b' }] }); ok(E.isDormant(dx, dx.members[1], T(2026, 2, 1)), 'no transaction for 12 months is dormant'); ok(!E.isDormant(dx, dx.members[1], T(2025, 6, 1)), 'recent transaction is not dormant'); }

console.log(`sacco unit checks: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
