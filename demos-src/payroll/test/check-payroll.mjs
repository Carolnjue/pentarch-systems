// Unit checks for Pentarch Payroll & HR. Expected figures are worked out here by hand-written formulas, independently of the engine.
import assert from 'node:assert/strict';
import { createStore } from '../core/store.js';
import * as P from '../core/payroll.js';
import * as op from '../core/ops.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.ok(Math.abs(a - b) < 0.011, `${m}: got ${a}, expected ${b}`); n++; };
const R2 = (x) => Math.round(x * 100) / 100;
// independent PAYE for 2026 (bands 24,000 / 8,333 / to 500,000 / to 800,000; relief 2,400; NSSF Year 4 9,000/108,000)
function indep(gross, { lel = 9000, uel = 108000, pension = 0, ins = 0, mort = 0 } = {}) {
  const nssf = R2(0.06 * Math.min(gross, lel)) + R2(0.06 * Math.max(0, Math.min(gross, uel) - lel));
  const shif = Math.max(300, R2(gross * 0.0275)); const ahl = R2(gross * 0.015);
  const taxable = Math.max(0, gross - Math.min(nssf + pension, 30000) - shif - ahl - Math.min(mort, 30000));
  let t = 0; const b = [[24000, .1], [8333, .25], [467667, .3], [300000, .325], [1e12, .35]]; let left = taxable; for (const [w, r] of b) { const x = Math.min(left, w); t += x * r; left -= x; if (left <= 0) break; }
  const paye = Math.max(0, R2(t) - 2400 - Math.min(0.15 * ins, 5000));
  return { nssf: R2(nssf), shif, ahl, taxable: R2(taxable), paye: R2(paye) };
}
const E = (basic, extra = {}) => ({ basic, allowances: [], start: '2015-01-01', ...extra });
for (const g of [15000, 24000, 32333, 50000, 80000, 108000, 150000, 400000, 600000, 900000]) {
  const s = P.payslip(E(g), { period: '2026-12' }); const x = indep(g);
  eq(s.nssf, x.nssf, `NSSF at ${g}`); eq(s.shif, x.shif, `SHIF at ${g}`); eq(s.ahl, x.ahl, `Housing Levy at ${g}`); eq(s.paye, x.paye, `PAYE at ${g}`); eq(s.net, R2(g - x.nssf - x.shif - x.ahl - x.paye), `net at ${g}`);
}
eq(P.payslip(E(50000), { period: '2026-12' }).paye, 5845.85, 'PAYE on 50,000 matches the worked example');
eq(P.payslip(E(200000), { period: '2026-12' }).nssf, 6480, 'NSSF capped at 6,480 (540 + 5,940)');
eq(P.payslip(E(200000), { period: '2026-01' }).nssf, 4320, 'January 2026 uses Year 3 limits (480 + 3,840)');
eq(P.payslip(E(9000), { period: '2026-12' }).shif, 300, 'SHIF minimum 300');
const pen = P.payslip(E(400000, { pension: 40000 }), { period: '2026-12' }); eq(pen.pensionAllowable, 30000, 'pension + NSSF deduction capped at 30,000'); eq(pen.paye, indep(400000, { pension: 40000 }).paye, 'PAYE with capped pension');
eq(P.payslip(E(300000, { insurancePremium: 50000 }), { period: '2026-12' }).insuranceRelief, 5000, 'insurance relief capped at 5,000');
eq(P.payslip(E(120000, { insurancePremium: 10000, mortgageInterest: 45000 }), { period: '2026-12' }).paye, indep(120000, { ins: 10000, mort: 45000 }).paye, 'insurance relief and mortgage interest (capped 30,000)');
ok(P.payslip(E(20000), { period: '2026-12' }).paye === 0, 'no PAYE under the relief threshold');
// working days and proration
eq(P.workdaysInMonth('2026-12'), 24, 'December 2026: 27 Mon–Sat days less Jamhuri, Christmas and Boxing Day');
eq(P.workdaysInMonth('2026-12', 5), 22, 'December 2026: 23 weekdays less Christmas Day');
const pro = P.payslip({ basic: 38000, allowances: [], start: '2026-10-12' }, { period: '2026-10' });
eq(pro.basic, R2(38000 * P.workdaysBetween('2026-10-12', '2026-10-31') / P.workdaysInMonth('2026-10')), 'joiner pro-rated by working days');
// overtime: 6 days × 11 h (10 h net of an hour's break) = 60 h → 8 h at 1.5×; a Sunday 9 h shift → 8 h at 2×
const recs = []; for (const d of ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']) recs.push({ date: d, in: '07:00', out: '18:00' }); recs.push({ date: '2026-11-08', in: '07:00', out: '16:00' });
const sm = P.attendanceSummary(recs, '2026-11'); eq(sm.ot15, 8, 'hours over 52 in the week'); eq(sm.ot20, 8, 'Sunday hours at double time');
const otSlip = P.payslip(E(31000), { period: '2026-11', ot15: 8, ot20: 8 }); eq(otSlip.ot, R2(R2(31000 / 225) * 1.5 * 8) + R2(R2(31000 / 225) * 2 * 8), 'overtime at basic ÷ 225');
// sick leave split
ok(JSON.stringify(P.sickSplit(5, 9)) === JSON.stringify({ full: 2, half: 7, unpaid: 0 }), 'sick: 2 full then 7 half after 5 used');
ok(JSON.stringify(P.sickSplit(12, 5)) === JSON.stringify({ full: 0, half: 2, unpaid: 3 }), 'sick beyond 14 days is unpaid');
eq(P.leaveDays('annual', '2026-12-21', '2026-12-31'), 8, 'annual leave over Christmas counts working days only');
eq(P.leaveDays('maternity', '2026-06-01', '2026-08-29'), 90, 'maternity counts calendar days');
// warnings
const zone = 'municipal';
ok(P.warnings({ kraPin: 'A001234567B', idNo: '12345678', grade: 'labourer', allowances: [], payMethod: 'bank', bank: { account: '1' } }, P.payslip(E(15000), { period: '2026-12' }), { zone }).some((w) => w.code === 'minwage'), 'below minimum wage flagged');
ok(P.warnings({ kraPin: 'A001234567B', idNo: '12345678', allowances: [], payMethod: 'bank', bank: { account: '1' } }, P.payslip(E(30000), { period: '2026-12', loans: [{ name: 'loan', amount: 18000 }] }), { zone }).some((w) => w.code === 'third'), 'one-third rule flagged');
ok(P.warnings({ kraPin: 'A001234567B', idNo: '12345678', allowances: [], payMethod: 'mpesa', mpesa: '0700 000 111' }, P.payslip(E(400000), { period: '2026-12' }), { zone }).some((w) => w.code === 'mpesa'), 'M-Pesa net over 250,000 flagged');
ok(!P.warnings({ kraPin: 'A001234567B', idNo: '12345678', allowances: [], payMethod: 'mpesa', mpesa: '0700 000 111' }, P.payslip(E(260000), { period: '2026-12' }), { zone }).some((w) => w.code === 'mpesa'), 'net under 250,000 may go by M-Pesa (Safaricom B2C limit)');
ok(P.warnings({ kraPin: '', idNo: '12', allowances: [], payMethod: 'bank', bank: { account: '1' } }, P.payslip(E(30000), { period: '2026-12' }), { zone }).filter((w) => ['pin', 'id'].includes(w.code)).length === 2, 'missing PIN and bad ID flagged');
ok(P.taxOnBands(40000, P.PROPOSED_2027.bands) === R2((40000 - 32333) * 0.3), 'proposed bill: 0% to 32,333 (what-if only)');
eq(P.fbtFor(60000, 0, ''), 0, 'no FBT without a prescribed rate'); eq(P.fbtFor(60000, 0, 12), R2(0.3 * 60000 * 0.12 / 12), 'FBT is 30% of the monthly interest benefit');


// ---------- round-2 rules: disability exemption, secondary, non-resident, casuals, levy base, benefits ----------
const band = (t) => { let x = 0; const b = [[24000, .1], [8333, .25], [467667, .3], [300000, .325], [1e12, .35]]; let left = t; for (const [w, r] of b) { const y = Math.min(left, w); x += y * r; left -= y; if (left <= 0) break; } return R2(x); };
{ // PWD: taxable 220,000 → 150,000 exempt, 70,000 taxed on the bands, personal relief still given
  const pwd = { cert: 'PWD/2024/000123', issued: '2024-01-10', expires: '2029-01-09' };
  const sl = P.payslip(E(230000, { pwd }), { period: '2026-12' }); const x = indep(230000);
  eq(sl.pwdExempt, 150000, 'PWD: first 150,000 of taxable pay exempt'); eq(sl.paye, Math.max(0, R2(band(x.taxable - 150000) - 2400)), 'PWD: PAYE on the excess over 150,000');
  eq(sl.nssf, x.nssf, 'PWD: NSSF unchanged'); eq(sl.shif, x.shif, 'PWD: SHIF unchanged'); eq(sl.ahl, x.ahl, 'PWD: Housing Levy unchanged');
  ok(P.payslip(E(34000, { pwd }), { period: '2026-12' }).paye === 0, 'PWD: no PAYE under 150,000');
  const old = P.payslip(E(230000, { pwd: { ...pwd, expires: '2026-11-30' } }), { period: '2026-12' }); eq(old.paye, x.paye, 'expired certificate: full PAYE');
  ok(P.warnings({ kraPin: 'A001234567B', idNo: '12345678', allowances: [], payMethod: 'bank', bank: { account: '01234567890', sortCode: '01190' }, pwd: { ...pwd, expires: '2027-02-14' } }, P.payslip(E(34000), { period: '2026-12' }), { zone }).some((w) => w.code === 'pwdexpiry'), 'certificate expiring within 90 days warned');
}
{ // secondary: flat 30% of taxable pay, no personal or insurance relief; rate editable
  const x = indep(24000); const sl = P.payslip(E(24000, { type: 'secondary', insurancePremium: 5000 }), { period: '2026-12' });
  eq(sl.paye, R2(0.3 * x.taxable), 'secondary: 30% flat, no reliefs'); eq(sl.personalRelief, 0, 'secondary: no personal relief');
  eq(P.payslip(E(24000, { type: 'secondary' }), { period: '2026-12' }, P.RULES, { secondaryRate: 0.35 }).paye, R2(0.35 * x.taxable), 'secondary rate can be set to 35%');
  eq(P.payslip(E(80000, { nonResident: true }), { period: '2026-12' }).paye, R2(indep(80000).paye + 2400), 'non-resident: no personal relief');
}
{ // casuals: daily rate × days, no PAYE under a month; NSSF, SHIF and the levy still apply
  const c = { type: 'casual', dailyRate: 900, start: '2026-12-14', allowances: [] };
  const sl = P.payslip(c, { period: '2026-12', daysWorked: 10 }); eq(sl.gross, 9000, 'casual: 10 days at 900'); eq(sl.paye, 0, 'casual under a month: no PAYE');
  eq(sl.nssf, R2(0.06 * 9000), 'casual: NSSF on wages'); eq(sl.shif, 300, 'casual: SHIF minimum'); eq(sl.ahl, R2(0.015 * 9000), 'casual: Housing Levy 1.5%');
  const reg = P.payslip({ ...c, start: '2026-11-16', dailyRate: 2000 }, { period: '2026-12', daysWorked: 20 }); ok(reg.regularCasual && reg.paye > 0, 'casual engaged a month or more: taxed');
  ok(P.warnings({ ...c, start: '2026-11-16', kraPin: 'A001234567B', idNo: '12345678', payMethod: 'mpesa', mpesa: '0700 000 111' }, reg, { zone }).some((w) => w.code === 'casual'), 'regular casual warned (s.37)');
}
{ // levy base: basic and regular allowances; overtime and one-off bonus excluded unless the company counts all cash pay
  const base = P.payslip(E(40000), { period: '2026-12', ot15: 10, oneOffEarnings: [{ name: 'Bonus', amount: 10000 }] });
  eq(base.shif, R2(0.0275 * 40000), 'SHIF on basic and regular allowances only'); eq(base.ahl, R2(0.015 * 40000), 'levy on regular pay only');
  const all = P.payslip(E(40000), { period: '2026-12', ot15: 10, oneOffEarnings: [{ name: 'Bonus', amount: 10000 }] }, P.RULES, { levyBase: 'gross' }); eq(all.ahl, R2(0.015 * all.gross), 'company setting: levy on all cash pay');
  eq(P.payslip(E(40000, { benefits: { meals: 6000 } }), { period: '2026-12' }).benefitsTaxable, 1000, 'meals over 5,000: excess taxed');
  eq(P.payslip(E(40000, { benefits: { nonCash: 6000 } }), { period: '2026-12' }).benefitsTaxable, 6000, 'non-cash over 5,000: taxed in full');
  eq(P.payslip(E(40000, { benefits: { nonCash: 4000 } }), { period: '2026-12' }).benefitsTaxable, 0, 'non-cash up to 5,000: not taxed');
}
// due dates, night work, union, service charge, final dues, rails, contracting out, holidays
ok(P.remitDue('AHL', '2026-12') === '2027-01-14', 'Housing Levy due on the 9th working day (14 Jan 2027)'); ok(P.remitDue('UNION', '2026-12', '2026-12-27') === '2027-01-06', 'union dues due 10 days after pay day');
{ const r = []; for (const d of ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']) r.push({ date: d, in: '18:00', out: '06:00' }); eq(P.attendanceSummary(r, '2026-11', 6, null, 60).ot15, 6, 'night work: overtime over 60 hours'); }
eq(P.unionDues({ union: 'U', pct: 0.02, base: 'basic', min: 200 }, { union: 'member' }, { basic: 9000 }).amount, 200, 'union dues: 2% with a 200 minimum');
eq(P.unionDues({ union: 'U', pct: 0.02, base: 'basic', min: 200 }, { union: 'member' }, { basic: 31000 }).amount, 620, 'union dues: 2% of basic');
{ const sc = P.shareServiceCharge(100000, [{ id: 1, points: 1 }, { id: 2, points: 2 }, { id: 3, points: 1 }]); eq(sc.admin, 10000, 'service charge: 10% kept'); eq(sc.shares.reduce((a, x) => a + x.amount, 0), 90000, 'service charge: shares add up'); eq(sc.shares[1].amount, 45000, 'service charge by points'); }
{ const fd = P.finalDues({ basic: 26000, start: '2020-03-01' }, { leaveDays: 6, noticeInLieu: true, redundancy: true, lastDay: '2026-12-31' }); eq(fd.lines[0].amount, 6000, 'final dues: leave at basic ÷ 26'); eq(fd.lines[2].amount, R2(1000 * 15 * 6), 'severance: 15 days for each of 6 years');
  const sl = P.payslip(E(26000), { period: '2026-12', oneOffEarnings: fd.lines }); eq(sl.taxable, P.payslip(E(26000), { period: '2026-12', oneOffEarnings: fd.lines.filter((l) => l.code !== 'SEVER') }).taxable, 'severance kept out of the month\'s tax (Sheet C)'); }
ok(P.rail(1200000, '68020', '01190') === 'RTGS' && P.rail(50000, '68020', '01190') === 'EFT' && P.rail(50000, '01094', '01190') === 'Internal', 'bank rail: internal, EFT under 1m, RTGS from 1m');
{ const sl = P.payslip(E(100000), { period: '2026-12' }, P.RULES, { contractOut: 'Lodge pension scheme' }); const t = P.remittanceTotals([sl], { contractOut: 'Lodge pension scheme' }); eq(t.NSSF2, R2(sl.tier2 * 2), 'contracted out: Tier II to the scheme'); eq(t.NSSF, R2(sl.tier1 * 2), 'contracted out: Tier I to NSSF'); }
ok(P.HOLIDAYS['2027-08-10'] && P.HOLIDAYS['2027-03-09'] && !P.HOLIDAYS['2027-03-10'], '2027: election day; Idd ul-Fitr 9 March');
ok(P.mpesaRow({ mpesa: '0700 000 111', idNo: '1234', name: 'A' }, 100.4, 'X').length === P.MPESA_HEAD.length && P.kopoRow({ name: 'A', staffNo: 'n', bank: { account: '1', sortCode: '68020' } }, 1, 'X')[2] === '247247', 'M-Pesa and Kopo Kopo rows match their headers');

// ---------- the sample company end to end ----------
const s = createStore({ key: 't', tables: op.TABLES, seed: (x) => op.seed(x) }).init(null);
s.quiet(() => s.setting('todayOverride', '2026-12-27'));
for (const r of s.all('payruns')) for (const l of r.lines) { const x = l.slip; eq(x.gross - x.totalDeductions, x.net, `${r.period} ${l.name}: gross − deductions = net`); eq(x.employerCost, x.gross + x.nssfEr + x.ahlEr + x.nita + x.fbt, `${r.period} ${l.name}: employer cost`); }
// remittances equal the sums of the payslips
for (const r of s.all('payruns')) { const t = P.remittanceTotals(r.lines.map((l) => l.slip)); for (const rem of s.where('remittances', (x) => x.period === r.period)) eq(rem.amount, t[rem.kind], `${r.period} ${rem.kind} remittance equals payslips`); eq(t.NITA, 50 * r.lines.length, `${r.period}: NITA 50 a head`); }
// P10 PAYE column equals the PAYE remittance
const nov = op.runFor(s, '2026-11'); eq(nov.lines.reduce((a, l) => a + P.p10Row(s.get('employees', l.empId), l.slip)[18], 0), s.find('remittances', (x) => x.period === '2026-11' && x.kind === 'PAYE').amount, 'P10 total PAYE = PAYE remittance');
// the November sick leave shows as 7 days at half pay
const peter = nov.lines.find((l) => l.no === 'MRL-008'); eq(peter.inp.halfPayDays, 7, 'November sick leave: 7 half-pay days'); eq(peter.slip.earnings.find((e) => e.code === 'HALF').amount, -R2(R2(17200 / P.workdaysInMonth('2026-11')) * 0.5 * 7), 'half-pay deduction at half the daily rate');

// round-2 seed: disability exemption, casuals, secondary, grades
{ const novl = op.runFor(s, '2026-11').lines; const kev = novl.find((l) => l.no === 'MRL-013'); ok(kev.slip.pwd && kev.slip.paye === 0, 'Kevin: disability exemption applied');
  const col = novl.find((l) => l.no === 'MRL-030'); ok(col && col.slip.casual && col.slip.paye === 0, 'November: new casual not taxed');
  const lil = novl.find((l) => l.no === 'MRL-031'); eq(lil.slip.paye, R2(0.3 * lil.slip.taxable), 'secondary employee at 30%');
  const lucy = s.find('employees', (e) => e.no === 'MRL-009'); ok(lucy.basic >= P.MIN_WAGE.laundryClerk.municipal, 'laundry operator paid at least the group 5 minimum');
  ok(novl.every((l) => !l.warns.some((w) => w.code === 'minwage')), 'no one below the minimum wage'); }
// December run: create → blocked → fix → submit → maker cannot approve → approve → pay
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'hr').id));
let dec = op.createRun(s, '2026-12'); ok(dec.status === 'draft' && dec.lines.length === 30, 'December run created for 30 people (26 staff, 3 casuals, 1 secondary)');
ok(op.blocking(dec).some((b) => b.code === 'pin'), 'missing KRA PIN blocks the run');
assert.throws(() => op.submitRun(s, dec), /stops this run/); n++;
const victor = s.find('employees', (e) => e.no === 'MRL-026'); s.update('employees', victor.id, { kraPin: 'A009912345K' });
dec = op.submitRun(s, op.runFor(s, '2026-12')); ok(dec.status === 'submitted', 'fixed run submits');
assert.throws(() => op.approveRun(s, dec), /cannot approve/); n++;
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'owner').id));
assert.throws(() => op.submitRun(s, dec), /cannot/); n++;
dec = op.approveRun(s, dec); ok(dec.status === 'approved', 'director approves');
const beforeLoan = op.loanStatus(s, s.find('loans', (l) => l.ref === 'LN-001')).balance;
const r1 = op.payMpesa(s, dec); ok(r1.failed === 1 && r1.ok === 16, 'M-Pesa batch: 16 paid, 1 not registered');
const isaac = s.find('employees', (e) => e.no === 'MRL-019'); s.update('employees', isaac.id, { mpesaNotRegistered: false, mpesa: '0700 000 915' });
op.retryLine(s, op.runFor(s, '2026-12'), isaac.id); ok(op.runFor(s, '2026-12').lines.find((l) => l.empId === isaac.id).payment.status === 'paid', 'retry after fixing the number pays');
ok(op.runFor(s, '2026-12').status === 'approved', 'run not paid until the bank part is done');
op.markBankPaid(s, op.runFor(s, '2026-12'), 'KCB-EFT-202612-001'); dec = op.runFor(s, '2026-12');
ok(dec.status === 'paid', 'run paid once every line is paid');
const t = P.remittanceTotals(dec.lines.map((l) => l.slip)); for (const k of ['PAYE', 'NSSF', 'SHIF', 'AHL', 'NITA', 'HELB']) eq(s.find('remittances', (x) => x.period === '2026-12' && x.kind === k)?.amount ?? 0, t[k], `December ${k} remittance set up`);
ok(s.find('remittances', (x) => x.period === '2026-12' && x.kind === 'PAYE').due === '2027-01-09', 'PAYE due 9 January 2027');
eq(beforeLoan - op.loanStatus(s, s.find('loans', (l) => l.ref === 'LN-001')).balance, 5000, 'staff loan balance falls by the instalment');
assert.throws(() => op.reopenRun(s, dec), /Only a submitted|payments/); n++;
{ const d = op.runFor(s, '2026-12'); const col = d.lines.find((l) => l.no === 'MRL-030'); ok(col.slip.regularCasual && col.slip.paye >= 0 && col.warns.some((w) => w.code === 'casual'), 'December: casual past a month is taxed and warned');
  const w = d.lines.find((l) => l.no === 'MRL-028'); eq(w.slip.gross, 900 * w.inp.daysWorked, 'casual paid for days on the clock'); ok(w.slip.paye === 0, 'December casual under a month: no PAYE');
  ok(d.lines.find((l) => l.no === 'MRL-013').warns.some((x) => x.code === 'pwdexpiry'), 'Kevin\'s certificate expiry warned');
  ok(s.find('remittances', (x) => x.period === '2026-12' && x.kind === 'AHL').due === '2027-01-14', 'December levy due 14 January');
  ok(s.find('remittances', (x) => x.period === '2026-12' && x.kind === 'UNION')?.amount > 0, 'union dues remittance set up'); }

// overdue penalty
const helb = s.find('remittances', (x) => x.period === '2026-11' && x.kind === 'HELB'); eq(op.overdue(helb, '2026-12-27'), R2(4200 * 0.05), 'HELB 12 days late: 5% for the month begun');
// leave: overlap, balance, manager decides team only
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'employee').id));
const agnes = s.get('employees', op.user(s).empId);
const lr = op.requestLeave(s, { empId: agnes.id, type: 'annual', from: '2027-02-01', to: '2027-02-05' }); ok(lr.days === 5 && lr.status === 'pending', 'employee requests 5 days');
assert.throws(() => op.requestLeave(s, { empId: agnes.id, type: 'annual', from: '2027-02-03', to: '2027-02-04' }), /overlap/); n++;
assert.throws(() => op.decideLeave(s, lr, true), /cannot decide/); n++;
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'manager').id));
op.decideLeave(s, lr, true); ok(s.get('leaves', lr.id).status === 'approved', 'line manager approves her team member');
const kitchenReq = s.find('leaves', (l) => l.status === 'pending' && s.get('employees', l.empId).dept !== 'Housekeeping');
if (kitchenReq) { assert.throws(() => op.decideLeave(s, kitchenReq, true), /cannot decide/); n++; }
assert.throws(() => op.requestLeave(s, { empId: agnes.id, type: 'annual', from: '2027-03-01', to: '2027-05-31' }), /available/); n++;
// attendance import: unknown and malformed rows are skipped, overtime reaches the run
s.quiet(() => s.setting('user', s.find('users', (u) => u.role === 'hr').id));
const csv = 'Staff No,Date,In,Out\nMRL-017,01/01/2027,07:00,19:00\nMRL-017,03/01/2027,07:00,16:00\nMRL-099,02/01/2027,07:00,16:00\nMRL-006,04/01/2027,7am,4pm\n';
const imp = op.importAttendance(s, P.parseAttendanceCSV(csv)); ok(imp.added === 2 && imp.unknown.length === 1 && imp.bad.length === 1, 'attendance import skips unknown staff and bad times');
// leaver's final dues on a fresh copy of the sample company
{ const s2 = createStore({ key: 't2', tables: op.TABLES, seed: (x) => op.seed(x) }).init(null); s2.quiet(() => s2.setting('todayOverride', '2026-12-27')); s2.quiet(() => s2.setting('user', s2.find('users', (u) => u.role === 'hr').id));
  const fe = s2.find('employees', (e) => e.no === 'MRL-021'); s2.update('employees', fe.id, { end: '2026-12-31', leaveReason: 'Redundancy' });
  const r = op.createRun(s2, '2026-12'); const fd = op.addFinalDues(s2, r, fe.id, { leaveDays: 5, noticeInLieu: true, redundancy: true });
  const ln = op.runFor(s2, '2026-12').lines.find((l) => l.empId === fe.id); ok(['LEAVEPAY', 'NOTICE', 'SEVER'].every((c) => ln.slip.earnings.some((e) => e.code === c)), 'final dues added to the leaver\'s pay');
  eq(ln.slip.sever, fd.lines.find((l) => l.code === 'SEVER').amount, 'severance held for Sheet C'); eq(ln.slip.gross - ln.slip.grossPay, ln.slip.sever, 'severance outside this month\'s taxable pay');
  op.declareRelief(s2, fe.id, 'insurancePremium', 1500, 'POL-1'); op.recompute(s2, op.runFor(s2, '2026-12')); ok(op.blocking(op.runFor(s2, '2026-12')).some((b) => b.code === 'declared'), 'a declared relief not yet decided blocks the run');
  op.decideRelief(s2, fe.id, s2.get('employees', fe.id).declared[0].id, true); op.recompute(s2, op.runFor(s2, '2026-12')); ok(!op.blocking(op.runFor(s2, '2026-12')).some((b) => b.code === 'declared') && s2.get('employees', fe.id).insurancePremium === 1500, 'applied relief clears the block'); }

// ---------- round 5: bank codes, carried leave, P10 against P9, penalties and notice ----------
{ const want = { '01': ['KCB', 'KCBLKENX'], '02': ['Standard Chartered', 'SCBLKENX'], '03': ['Absa', 'BARCKENX'], '07': ['NCBA', 'CBAFKENX'], '11': ['Co-operative', 'KCOOKENA'], '12': ['National', 'NBKEKENX'], '31': ['Stanbic', 'SBICKENX'], '57': ['I&M', 'IMBLKENA'], '63': ['Diamond Trust', 'DTKEKENA'], '68': ['Equity', 'EQBLKENA'], '70': ['Family', 'FABLKENA'] };
  for (const [code, [name, bic]] of Object.entries(want)) { ok(P.BANKS[code] && P.BANKS[code].name.includes(name), `bank code ${code} is ${name}`); ok(P.BANKS[code].bic === bic && /^[A-Z]{4}KE[A-Z0-9]{2}$/.test(bic), `${name} BIC ${bic}`); }
  ok(P.bankOf('68020').bic === 'EQBLKENA' && P.bankOf('99001').bic === '', 'BIC from the sort code; unknown bank gives none');
  const be = { name: 'T', bank: { account: '1', sortCode: '11015' } }; const row = P.bankRow(be, 5000, 'REF', '01190', 'EFT');
  ok(row.length === P.BANK_HEAD.length && P.BANK_HEAD.at(-1) === 'SWIFT/BIC' && row.at(-1) === 'KCOOKENA' && row[8] === 'EFT', 'bank file carries the BIC in its own column and keeps the rail column'); }
{ // carried leave: s.28(4) 18 months after the end of the leave year; company date is only a reminder
  const e = { id: 900, start: '2018-01-01', leaveCarry: [{ year: 2024, days: 5 }, { year: 2025, days: 6 }] };
  const lv = [{ empId: 900, type: 'annual', status: 'approved', from: '2026-02-02', days: 3 }];
  const st = P.carryStatus(e, lv, '2026-12-27');
  ok(st.length === 2 && st[0].year === 2024 && st[0].expires === '2026-06-30' && st[1].expires === '2027-06-30', '18 months after 31 December of the earning year');
  eq(st[0].left, 2, 'days taken use up the oldest carried days first'); ok(st[0].state === 'expired', '2024 days are past 18 months at December 2026');
  ok(st[1].left === 6 && st[1].state === 'policy', '2025 days are past the company date (31 March 2026) but inside the 18 months: a reminder, not forfeited');
  ok(P.carryStatus(e, lv, '2027-04-15').find((c) => c.year === 2025).state === 'soon', 'within 90 days of the 18-month end: warned');
  ok(P.carryStatus(e, lv, '2026-03-01').find((c) => c.year === 2025).state === 'ok', 'before the company date: in time');
  ok(P.carryStatus({ ...e, leaveCarry: [{ year: 2024, days: 5, approval: { by: 'X', on: '2026-06-01', note: 'agreed' } }] }, [], '2026-12-27')[0].state === 'approved', 'approval clears the 18-month flag');
  ok(P.carryStatus(e, [{ empId: 900, type: 'annual', status: 'approved', from: '2026-02-02', days: 20 }], '2026-12-27').every((c) => c.state === 'used'), 'all carried days taken: nothing flagged');
  eq(P.annualBalance(e, lv, '2026-12-27').carried, 11, 'carried days are not cut to 10: a cap would forfeit days inside the 18 months');
  eq(P.annualBalance({ id: 901, start: '2018-01-01', leaveCarried: 4 }, [], '2026-06-01').carried, 4, 'older one-number records still count as last year\'s carry');
  const tom = s.find('employees', (x) => x.no === 'MRL-024'); const chef = s.find('employees', (x) => x.no === 'MRL-015');
  ok(P.carryStatus(tom, s.all('leaves'), '2026-12-27').some((c) => c.year === 2024 && c.state === 'expired' && c.left === 5), 'sample: the driver has 5 days past 18 months');
  ok(P.carryStatus(chef, s.all('leaves'), '2026-12-27').some((c) => c.year === 2024 && c.state === 'approved'), 'sample: the chef\'s 2024 days were approved in writing');
  const s3 = createStore({ key: 't3', tables: op.TABLES, seed: (x) => op.seed(x) }).init(null); s3.quiet(() => s3.setting('todayOverride', '2026-12-27'));
  const tom3 = s3.find('employees', (x) => x.no === 'MRL-024');
  s3.quiet(() => s3.setting('user', s3.find('users', (u) => u.role === 'manager').id)); assert.throws(() => op.approveCarry(s3, tom3.id, 2024, 'ok'), /cannot/); n++;
  s3.quiet(() => s3.setting('user', s3.find('users', (u) => u.role === 'hr').id)); assert.throws(() => op.approveCarry(s3, tom3.id, 2024, ' '), /agreed/); n++;
  assert.throws(() => op.approveCarry(s3, tom3.id, 2019, 'x'), /No days/); n++;
  const r3 = op.createRun(s3, '2026-12'); ok(r3.lines.find((l) => l.empId === tom3.id).warns.some((w) => w.code === 'leaveexpired' && w.level === 'warn'), 'pay run warns (does not block) about days past 18 months');
  ok(!op.blocking(r3).some((b) => b.code === 'leaveexpired'), 'carried leave never stops pay');
  op.approveCarry(s3, tom3.id, 2024, 'To be taken 4 to 8 January 2027'); ok(P.carryStatus(s3.get('employees', tom3.id), s3.all('leaves'), '2026-12-27').find((c) => c.year === 2024).state === 'approved', 'approval recorded with who and when');
  op.recompute(s3, op.runFor(s3, '2026-12')); ok(!op.runFor(s3, '2026-12').lines.find((l) => l.empId === tom3.id).warns.some((w) => w.code === 'leaveexpired'), 'approved days no longer warned in the run');
  ok(s3.all('audit').some((a) => /Carried leave from 2024 approved/.test(a.msg)), 'approval in the audit log');
  // P10 against P9
  const ruth = s3.find('employees', (x) => x.no === 'MRL-016'); const chk = op.p9Check(s3, ruth.id, '2026');
  ok(chk.length === 11, 'eleven paid months compared for 2026'); const aug = chk.find((m) => m.period === '2026-08');
  ok(aug.state === 'differs' && aug.diff.paye === 1260 && aug.diff.gross === 4200, 'August P10 was filed 4,200 gross and 1,260 PAYE short');
  ok(chk.filter((m) => m.state !== 'ok').length === 1, 'every other month matches');
  const others = s3.all('employees').filter((x) => x.id !== ruth.id).flatMap((x) => op.p9Check(s3, x.id, '2026')); ok(others.length > 200 && others.every((m) => m.state === 'ok'), 'all other employee-months match the filed P10s');
  const pm = P.p9vsP10([{ period: '2026-01', slip: { gross: 1000, taxable: 800, paye: 100 }, filed: { status: 'filed', row: { gross: 1000, taxable: 800.6, paye: 99.4 } } }, { period: '2026-02', slip: { gross: 1000, taxable: 800, paye: 100 }, filed: { status: 'filed', row: null } }, { period: '2026-03', slip: { gross: 1000, taxable: 800, paye: 100 }, filed: null }, { period: '2026-04', slip: null, filed: { status: 'filed', row: { gross: 5, taxable: 5, paye: 1 } } }]);
  ok(pm.map((m) => m.state).join() === 'ok,missing,notfiled,extra', 'rounding within 1 shilling, missing from the P10, P10 not recorded, filed without a pay run');
  const dec = op.runFor(s3, '2026-12'); assert.throws(() => op.fileP10(s3, dec, 'ACK123'), /Approve/); n++;
  const nov = op.runFor(s3, '2026-11'); assert.throws(() => op.fileP10(s3, nov, '12'), /acknowledgement/); n++;
  op.fileP10(s3, nov, 'kra2026110099'); ok(op.runFor(s3, '2026-11').p10.ack === 'KRA2026110099' && op.runFor(s3, '2026-11').p10.rows.length === nov.lines.filter((l) => P.onSheetB(l.slip)).length, 're-filing keeps one row per Sheet B employee');
  ok(op.p9Check(s3, ruth.id, '2026').find((m) => m.period === '2026-11').state === 'ok', 'a re-recorded P10 still matches');
  // SHIF penalty: 2% for each month or part of a month; due on the banking day before a weekend or holiday 9th
  const shifRem = { kind: 'SHIF', amount: 100000, due: '2026-10-09', paidAt: null };
  eq(op.overdue(shifRem, '2026-10-20'), 2000, 'SHIF 11 days late: 2%'); eq(op.overdue(shifRem, '2026-11-20'), 4000, 'SHIF a month and a bit late: 4%'); eq(op.overdue(shifRem, '2026-12-27'), 6000, 'SHIF into a third month: 6%');
  ok(P.remitDue('SHIF', '2027-04') === '2027-05-07', 'SHIF for April 2027: 9 May is a Sunday, so pay by Friday 7 May');
  ok(P.remitDue('SHIF', '2026-11') === '2026-12-09', 'SHIF for November: Wednesday 9 December');
  ok(P.remitDue('PAYE', '2027-04') === '2027-05-09', 'PAYE keeps the 9th');
  ok(/e-slip/.test(P.REMIT.SHIF.to) && /200222/.test(P.REMIT.SHIF.to), 'SHIF instructions: e-slip number as the reference');
  // notice pay includes regular allowances; loan repayments over half of pay left block the run
  const nd = P.finalDues({ basic: 30000, allowances: [{ name: 'House', amount: 6000 }], start: '2020-01-01' }, { noticeInLieu: true, lastDay: '2026-12-31' });
  eq(nd.lines.find((l) => l.code === 'NOTICE').amount, R2(36000 * 28 / 30), 'notice pay on basic plus regular allowances');
  const lw = P.warnings({ start: '2020-01-01', kraPin: 'A000000000B' }, { period: '2026-12', other: [{ code: 'LOAN', amount: 9000 }], net: 6000, earnings: [], gross: 20000, grossPay: 20000, basic: 20000 }, {}).find((w) => w.code === 'loancap');
  ok(lw && lw.level === 'error' && /19\(1\)\(h\)/.test(lw.msg), 'loan over half of pay left is an error citing s.19(1)(h)');
}
console.log(`check-payroll: ${n} checks passed`);
