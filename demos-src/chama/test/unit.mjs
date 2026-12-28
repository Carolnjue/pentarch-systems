// Pentarch Chama — independent checks of the engine maths. Run: node test/unit.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../engine.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(Math.abs(a - b) < 0.005, `${m}: got ${a}, expected ${b}`);
const T = (y, mo, d) => new Date(y, mo - 1, d, 12).getTime();
const base = () => ({
  settings: { frequency: 'monthly', dueDay: 5, graceDays: 2, savingsAmt: 2000, mgrAmt: 3000, lateFine: 200, approvalsNeeded: 2, fyStart: 1, loan: { multiple: 3, method: 'flat-month', rate: 2, maxTerm: 12, lateFine: 500, banMonths: 3 } },
  members: [
    { id: 'a', name: 'Chair', role: 'Chairperson', status: 'active', joined: T(2025, 1, 1), mgrPos: 1 },
    { id: 'b', name: 'Treasurer', role: 'Treasurer', status: 'active', joined: T(2025, 1, 1), mgrPos: 2 },
    { id: 'c', name: 'Secretary', role: 'Secretary', status: 'active', joined: T(2025, 1, 1), mgrPos: 3 },
    { id: 'e', name: 'Member', role: 'Member', status: 'active', joined: T(2025, 1, 1), mgrPos: 4 },
  ],
  journal: [], dues: [], loans: [], fined: {},
});
let d = base();
// opening savings
E.post(d, { t: T(2025, 12, 31), ref: 'OPEN', desc: 'Opening', lines: [{ a: '1010', dr: 100000 }, { a: '2000', cr: 40000, m: 'a' }, { a: '2000', cr: 30000, m: 'b' }, { a: '2000', cr: 20000, m: 'c' }, { a: '2000', cr: 10000, m: 'e' }] });
let threw = false; try { E.post(d, { t: 1, lines: [{ a: '1010', dr: 5 }, { a: '2000', cr: 4 }] }); } catch (e) { threw = true; } ok(threw, 'unbalanced journal is refused');
eq(E.savings(d, 'a'), 40000, 'member savings sub-ledger');

// dues and allocation order
E.raiseDues(d, '2026-01'); ok(d.dues.length === 8, 'monthly dues: savings + merry-go-round for 4 members');
ok(E.raiseDues(d, '2026-01').length === 0, 'dues are not raised twice');
d.settings.frequency = 'weekly'; d.settings.savingsWeekly = 500; d.settings.mgrWeekly = 700; ok(E.dueDates('2026-01', d.settings).length === 5, 'January 2026 has five Saturdays'); d.settings.frequency = 'monthly';
E.fine(d, 'e', 200, 'late to meeting', T(2026, 1, 3));
const je = E.receive(d, 'e', 4000, T(2026, 1, 4), 'UA4TEST001');
eq(je.lines.find((l) => l.a === '1150').cr, 200, 'fine cleared first');
eq(je.lines.find((l) => l.a === '2100').cr, 3000, 'merry-go-round before savings');
eq(je.lines.find((l) => l.a === '2000').cr, 800, 'remainder to savings due');
eq(E.arrears(d, 'e', T(2026, 1, 10)), 1200, 'savings due still open');
['a', 'b', 'c'].forEach((m) => E.receive(d, m, 5000, T(2026, 1, 4), 'UA4' + m));
const lf = E.runLateFines(d, T(2026, 1, 10)); ok(lf.length === 1 && lf[0].member === 'e', 'late fine only for the member with unpaid dues after grace');
ok(E.runLateFines(d, T(2026, 1, 20)).length === 0, 'late fine once per period');

// merry-go-round
eq(E.mgrPot(d, '2026-01'), 12000, 'pot = 4 × 3,000');
eq(E.mgrExpected(d, '2026-01'), 12000, 'expected pot');
E.payMgr(d, { period: '2026-01', member: 'a' }, T(2026, 1, 6)); eq(E.mgrPot(d, '2026-01'), 0, 'pot paid out to recipient');

// approvals
const ap = { maker: 'b', approvals: [], status: 'pending' };
ok(E.approve(d, ap, 'b', 1).ok === false, 'maker cannot approve');
ok(E.approve(d, ap, 'e', 1).ok === false, 'ordinary member cannot approve');
ok(E.approve(d, ap, 'a', 1).approved === false, 'one approval is not enough');
ok(E.approve(d, ap, 'c', 1).approved === true, 'second official approves');

// loans: schedules
const fm = E.schedule(30000, 6, 'flat-month', 2, T(2026, 2, 1)); eq(E.sum(fm, (i) => i.interest), 3600, 'flat 2% a month × 6 = 12% of principal'); eq(E.sum(fm, (i) => i.principal), 30000, 'principal sums');
const fl = E.schedule(30000, 3, 'flat-loan', 10, T(2026, 2, 1)); eq(E.sum(fl, (i) => i.interest), 3000, 'flat 10% for the loan');
const rd = E.schedule(100000, 12, 'reducing', 1, T(2026, 2, 1)); eq(E.sum(rd, (i) => i.principal), 100000, 'reducing principal sums'); eq(rd[0].interest, 1000, 'first month interest 1% of balance'); ok(Math.abs((rd[0].principal + rd[0].interest) - (rd[5].principal + rd[5].interest)) < 0.02, 'reducing balance gives level instalments');
eq(Math.round((rd[0].principal + rd[0].interest) * 100) / 100, 8884.88, 'annuity instalment 100,000 at 1% for 12 months');

// eligibility and guarantors
let ap1 = E.appraise(d, 'e', 40000, []); ok(!ap1.ok && ap1.limit === 3 * E.savings(d, 'e'), 'limit is 3× savings');
const se = E.savings(d, 'e'); ap1 = E.appraise(d, 'e', 30000, [{ m: 'a', amount: 30000 - se }]); ok(ap1.ok, 'guarantor covers amount above free savings');
ap1 = E.appraise(d, 'e', 30000, [{ m: 'a', amount: 1000 }]); ok(!ap1.ok, 'insufficient cover refused');
ap1 = E.appraise(d, 'e', 30000, [{ m: 'a', amount: 200000 }]); ok(!ap1.ok && ap1.gIssues.includes('a'), 'guarantor cannot pledge more than free savings');
const ln = { id: 'L1', no: 'LN-001', member: 'e', amount: 30000, months: 6, method: 'flat-month', rate: 2, guarantors: [{ m: 'a', amount: 30000 - se, accepted: true }], status: 'approved' };
d.loans.push(ln); const freeA = E.freeSavings(d, 'a'); eq(freeA, E.savings(d, 'a') - (30000 - se), 'pledge reduces guarantor free savings');
E.disburse(d, ln, T(2026, 2, 1), '1010'); eq(E.loanPrincipalOut(d, 'L1'), 30000, 'loan account debited at disbursement');
// repayments through contributions: February dues + instalment
E.raiseDues(d, '2026-02'); const rcv = E.receive(d, 'e', 5000 + 5000 + 6000 + 200, T(2026, 3, 1), 'UC1TEST');
ok(rcv.lines.some((l) => l.a === '4000') && rcv.lines.some((l) => l.a === '1100' && l.loan === 'L1'), 'instalment split into interest and principal');
eq(E.loanPrincipalOut(d, 'L1'), 30000 - 5000, 'one instalment of principal repaid');
// late instalment penalty and ban
const pens = E.runLoanPenalties(d, T(2026, 4, 10)); ok(pens.length === 1, 'late instalment penalised once');
ln.schedule.forEach((i) => { i.paidI = i.interest; i.paidP = i.principal; }); E.post(d, { t: T(2026, 5, 1), ref: 'X', desc: 'payoff', lines: [{ a: '1020', dr: 25000 }, { a: '1100', cr: 25000, m: 'e', loan: 'L1' }] }); E.checkCleared(d, ln, T(2026, 5, 1));
ok(ln.status === 'cleared' && ln.banUntil > T(2026, 7, 1), 'cleared after late repayment → ban period');
eq(E.pledgesGiven(d, 'a'), 0, 'guarantor released when loan clears');

// investments
const tb = { id: 'I1', no: 'INV-1', kind: 'T-bill', name: '364-day T-bill', cost: 46000, face: 50000, income: [], valuations: [] };
E.buyInvestment(d, tb, T(2026, 1, 15)); E.matureTbill(d, tb, T(2026, 12, 15));
eq(E.bal(d, '1200'), 0, 'T-bill derecognised at maturity'); eq(tb.income[0].wht, 600, '15% WHT on 4,000 discount'); eq(-E.bal(d, '4200'), 4000, 'gross interest recognised');
const land = { id: 'I2', no: 'INV-2', kind: 'Land', name: 'Plot', cost: 50000, income: [], valuations: [] }; E.buyInvestment(d, land, T(2026, 3, 1));
E.revalue(d, land, 65000, T(2026, 11, 1), 'valuer'); eq(E.carrying(d, land), 65000, 'land carried at valuation'); eq(-E.bal(d, '3100'), 15000, 'gain to revaluation reserve, not income');
E.revalue(d, land, 60000, T(2026, 12, 1), 'valuer'); eq(-E.bal(d, '3100'), 10000, 'fall reduces reserve');

// statements tie out
let ck = E.checks(d); ck.forEach(([name, okk, det]) => ok(okk, name + ' ' + det));
const bs = E.balanceSheet(d); ok(bs.balanced, 'balance sheet balances');
const cb = E.cashBook(d, T(2026, 1, 1), T(2026, 12, 31)); cb.forEach((c) => eq(c.closing, E.bal(d, c.code), 'cash book closing = ledger ' + c.code));

// dividends: pool distributed exactly, pro rata
const dv = E.dividends(d, 2026, 20, 'closing'); ok(dv.total === dv.pool, 'dividends sum exactly to the pool');
eq(dv.retained, Math.round(dv.surplus * 0.2 * 100) / 100, '20% retained');
const big = dv.rows.find((x) => x.m === 'a'), small = dv.rows.find((x) => x.m === 'e'); ok(big.amount > small.amount, 'larger saver gets more');
E.declareDividends(d, dv, T(2026, 12, 31), 'savings'); eq(E.bal(d, '2200'), 0, 'dividends payable cleared when credited to savings');
ck = E.checks(d); ck.forEach(([name, okk, det]) => ok(okk, 'after dividends: ' + name + ' ' + det));

// --- research-driven checks ---
// Money254 worked example: KES 200,000 at 12% a year over 24 months
{ const red = E.schedule(200000, 24, 'reducing', 1, T(2026, 1, 1)); eq(E.r2(red[0].principal + red[0].interest), 9414.69, 'reducing balance 1%/month over 24 months: 9,414.69 a month');
  const flat = E.schedule(200000, 24, 'flat-month', 1, T(2026, 1, 1)); eq(E.r2(flat[0].principal + flat[0].interest), 10333.33, 'flat 1%/month: 10,333.33 a month'); }
// Business Radar share-out example: savings 24k/24k/18k/24k (90,000), profit 6,150 → 1,640/1,640/1,230/1,640; keep 20% → 1,312/1,312/984/1,312
{ const dx = { settings: { fyStart: 1 }, members: ['a', 'b', 'c', 'e'].map((id) => ({ id, name: id, joined: T(2025, 0, 1), status: 'active', role: 'Member' })), journal: [], loans: [], dues: [] };
  [['a', 24000], ['b', 24000], ['c', 18000], ['e', 24000]].forEach(([m, v]) => E.post(dx, { t: T(2026, 1, 2), ref: 'S', desc: 's', lines: [{ a: '1010', dr: v }, { a: '2000', cr: v, m }] }));
  E.post(dx, { t: T(2026, 5, 1), ref: 'I', desc: 'interest', lines: [{ a: '1010', dr: 6150 }, { a: '4000', cr: 6150 }] });
  const dv = E.dividends(dx, 2026, 0, 'closing'); ok(dv.rows.map((x) => x.amount).join('/') === '1640/1640/1230/1640', 'share-out pro rata to savings: ' + dv.rows.map((x) => x.amount).join('/'));
  const dv2 = E.dividends(dx, 2026, 20, 'closing'); ok(dv2.rows.map((x) => x.amount).join('/') === '1312/1312/984/1312', '20% retained: ' + dv2.rows.map((x) => x.amount).join('/'));
  // exit: savings less fines and 10% charge; journal balances; deceased pays no charge
  E.fine(dx, 'c', 500, 'late', T(2026, 6, 1)); const q = E.exitQuote(dx, 'c', 10, 'Resigned'); eq(q.fines, 500, 'exit picks up fines owed'); eq(q.charge, 1750, 'exit charge 10% of savings after fines'); eq(q.refund, 15750, 'refund = 18,000 − 500 − 1,750');
  const qd = E.exitQuote(dx, 'c', 10, 'Deceased'); eq(qd.charge, 0, 'no exit charge on death');
  E.exitMember(dx, dx.members[2], q, T(2026, 7, 1), 'Resigned'); eq(E.savings(dx, 'c'), 0, 'savings cleared on exit'); eq(E.finesOwed(dx, 'c'), 0, 'fines cleared on exit'); ok(dx.members[2].status === 'left', 'member kept in register as left');
  // guarantor blocks exit
  dx.loans.push({ id: 'L9', no: 'LN-9', member: 'a', status: 'active', guarantors: [{ m: 'b', amount: 5000 }], schedule: [] }); ok(E.exitQuote(dx, 'b', 10, 'Resigned').blockers.length === 1, 'a member guaranteeing a live loan cannot exit');
  // official cannot approve a payment to themselves
  dx.members[0].role = 'Treasurer'; dx.members[1].role = 'Chairperson'; const ap = { kind: 'Loan', ref: 'L9', maker: 'b', approvals: [], status: 'pending' }; ok(/yourself/.test(E.canApprove(dx, ap, 'a')), 'beneficiary official blocked from approving own loan'); }

console.log(`chama unit checks: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
