// Pentarch Rent — independent checks of the engine maths. Run: node test/unit.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../engine.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(Math.abs(a - b) < 0.005, `${m}: got ${a}, expected ${b}`);

const fixture = () => ({
  settings: { mriRate: 7.5, ahlRate: 1.5, mriFloor: 288000, mriCeiling: 15000000, mriAgent: false, agencyVatReg: false },
  landlords: [{ id: 'l1', name: 'L One', commission: 10, commissionCom: 7.5, mri: true, vatReg: true, opening: 0 }],
  properties: [{ id: 'p1', landlord: 'l1', waterRate: 150, waterMin: 0 }],
  units: [
    { id: 'u1', prop: 'p1', no: 'A1', code: 'RV-A1', acc: 'RVA1', rent: 15000, service: 1000, garbage: 300, vat: 'Exempt', status: 'occupied' },
    { id: 'u2', prop: 'p1', no: 'S1', code: 'RV-S1', acc: 'RVS1', rent: 20000, vat: 'Standard-rated', status: 'occupied' },
    { id: 'u3', prop: 'p1', no: 'A3', code: 'RV-A3', acc: 'RVA3', rent: 9000, vat: 'Exempt', status: 'vacant', vacantSince: Date.UTC(2026, 10, 27) },
  ],
  tenants: [
    { id: 't1', unit: 'u1', rent: 15000, dueDay: 5, graceDays: 5, penalty: { type: 'fixed', value: 500 }, leaseStart: new Date(2026, 0, 1).getTime(), status: 'active', depositHeld: 15000, waterDepositHeld: 2000, credit: 0 },
    { id: 't2', unit: 'u2', rent: 20000, dueDay: 5, graceDays: 0, penalty: { type: 'pct', value: 10 }, leaseStart: new Date(2026, 11, 16).getTime(), prorate: true, status: 'active', credit: 0 },
  ],
  readings: [{ id: 'r1', unit: 'u1', period: '2026-12', prev: 100, curr: 112 }],
  invoices: [], payments: [], expenses: [], remittances: [], creditUses: [],
});

// periods and M-Pesa codes
ok(E.pAdd('2026-12', 1) === '2027-01', 'pAdd rolls the year');
ok(E.pDays('2026-02') === 28 && E.pDays('2028-02') === 29, 'days in month');
ok(E.codePrefix(new Date(2026, 11, 27).getTime()) === 'ULR', 'code prefix 27 Dec 2026 = ULR');
ok(E.codePrefix(new Date(2025, 0, 5).getTime()) === 'TA5', 'code prefix 5 Jan 2025 = TA5');
const c = E.mpesaCode(new Date(2026, 11, 27).getTime()); ok(c.length === 10 && E.codeMatchesDate(c, new Date(2026, 11, 27).getTime()), 'generated code passes its own date check');
ok(!E.codeMatchesDate('ULQ1234567', new Date(2026, 11, 27).getTime()), 'code with wrong day fails the check');

// matching
let d = fixture();
ok(E.matchAccount(d, 'RVA1').unit.id === 'u1', 'exact account');
ok(E.matchAccount(d, 'rv a1').unit.id === 'u1', 'lower case and space');
ok(E.matchAccount(d, 'Hse RV-A1').unit.id === 'u1', 'word HSE removed');
ok(E.matchAccount(d, 'A3').unit.id === 'u3', 'bare unit code when unique');
const m = E.matchAccount(d, 'RVA7'); ok(m.unit === null && m.suggestions.length >= 1, 'one-off code goes unallocated with suggestions');
ok(E.matchAccount(d, '').unit === null, 'empty reference unmatched');

// invoices
const v1 = E.buildInvoice(d, d.tenants[0], '2026-12');
eq(v1.total, 15000 + 1000 + 300 + 12 * 150, 'residential invoice total with water');
const v2 = E.buildInvoice(d, d.tenants[1], '2026-12');
eq(v2.lines[0].amount, Math.round(20000 * 16 / 31 * 100) / 100, 'prorated rent 16 of 31 days');
eq(v2.lines[0].vat, Math.round(v2.lines[0].amount * 0.16 * 100) / 100, 'VAT 16% on commercial rent of VAT-registered landlord');
d.invoices.push(Object.assign(v1, { id: 'i1' }), Object.assign(v2, { id: 'i2' }));
ok(E.buildInvoice(d, d.tenants[0], '2026-12') === null, 'no double billing in a period');

// allocation: rent first, penalty last, overpayment to credit
const p = { id: 'p1', amount: 16000, t: new Date(2026, 11, 3).getTime(), ref: 'ULQ0000001' };
d.payments.push(p); E.applyPayment(d, p, d.tenants[0], 'test');
eq(d.invoices[0].lines[0].paid, 15000, 'rent paid first');
eq(d.invoices[0].lines[1].paid, 1000, 'service charge next');
eq(E.invOpen(d.invoices[0]), 300 + 1800, 'garbage and water left open');
const p2 = { id: 'p2', amount: 5000, t: new Date(2026, 11, 4).getTime(), ref: 'ULQ0000002' }; d.payments.push(p2); E.applyPayment(d, p2, d.tenants[0], 'test');
eq(d.tenants[0].credit, 5000 - 2100, 'excess becomes credit');
eq(E.tenantBalance(d, 't1'), -2900, 'balance negative = in credit');

// penalties: t2 has nothing paid; 10% of unpaid rent incl VAT, once only
const pen = E.runPenalties(d, new Date(2026, 11, 20).getTime());
ok(pen.length === 1 && pen[0].inv === 'i2', 'penalty only for the unpaid invoice past due + grace');
eq(pen[0].amount, Math.round((v2.lines[0].amount + v2.lines[0].vat) * 0.1 * 100) / 100, 'percentage penalty on unpaid rent');
ok(E.runPenalties(d, new Date(2026, 11, 28).getTime()).length === 0, 'penalty applied once per invoice');
const noPen = fixture(); noPen.tenants[0].penalty = null; const vv = E.buildInvoice(noPen, noPen.tenants[0], '2026-12'); vv.id = 'x'; noPen.invoices.push(vv); E.runPenalties(noPen, new Date(2027, 0, 30).getTime()); ok(!vv.lines.some((l) => l.k === 'penalty'), 'no penalty when the lease has none');

// ageing
const ag = E.ageing(d, 't2', new Date(2027, 0, 10).getTime()); ok(ag.b60 > 0 && ag.total === ag.b60, 'invoice due 5 Dec is 31–60 days on 10 Jan');

// landlord statement ties out
const s = E.landlordStatement(d, 'l1', '2026-12');
eq(s.rent, 15000, 'rent collected in December');
eq(s.commission, -1500, '10% management fee on residential rent collected');
eq(s.charges, 1000 + 300 + 1800, 'charges collected (excluding credit)');
d.remittances.push({ id: 'rm1', landlord: 'l1', amount: 10000, t: new Date(2026, 11, 10).getTime(), method: 'Bank', ref: 'EFT1' });
const s2 = E.landlordStatement(d, 'l1', '2026-12'); eq(s2.closing, s2.opening + s2.collected + s2.deductions + s2.remitted, 'closing = opening + collected − deductions − remitted');
eq(E.landlordBalance(d, 'l1'), s2.closing, 'running balance equals statement closing');
// January statement opens with December closing
eq(E.landlordStatement(d, 'l1', '2027-01').opening, s2.closing, 'next month opens with this month closing');
// credit applied to January invoice is counted as January collection
d.readings = []; E.runInvoices(d, '2027-01'); const jan = E.landlordStatement(d, 'l1', '2027-01'); eq(jan.rent, 2900, 'credit applied on next invoice counts as rent collected then');

// agent-withheld MRI and VAT on fee
d.settings.mriAgent = true; d.settings.agencyVatReg = true; const s3 = E.landlordStatement(d, 'l1', '2026-12');
eq(s3.mri, -1125, 'MRI 7.5% withheld on residential rent when the agency is an appointed agent');
eq(s3.commissionVat, -240, 'VAT 16% on management fee');

// MRI summary: annual residential rent roll 24,000 × 12 = 288,000 is NOT above the floor
let mr = E.mri(d, 'l1', '2026-12'); ok(mr.annual === 288000 && !mr.inBand && mr.tax === 0, 'rent roll at exactly KES 288,000 is outside the MRI band');
d.units[2].rent = 9500; mr = E.mri(d, 'l1', '2026-12'); ok(mr.inBand, 'above KES 288,000 the band applies'); eq(mr.tax, 1125, 'MRI 7.5% of residential rent received'); eq(mr.ahl, 225, 'AHL 1.5% of residential rent received');
ok(new Date(mr.due).getDate() === 20 && new Date(mr.due).getMonth() === 0, 'MRI due 20 January');

// deposit refund
const ds = E.depositStatement(d, d.tenants[0], 2500, 600);
eq(ds.held, 17000, 'deposit + water deposit held');
eq(ds.refund, Math.max(0, 17000 - Math.max(0, E.tenantBalance(d, 't1')) - 3100), 'refund = held − arrears − damages − final water');
const ds2 = E.depositStatement(d, d.tenants[1], 0, 0); ok(ds2.refund === 0 && ds2.owed > 0, 'tenant with no deposit and arrears owes a balance');

// vacancy
const vac = E.vacancy(d, Date.UTC(2026, 11, 27)); ok(vac.length === 1 && vac[0].days === 30, 'vacant 30 days'); eq(vac[0].lost, 9500, 'rent lost = rent × days / 30');

// client money (Estate Agents Accounts Rules): total = due to landlords + deposits + tenant credit + unassigned paybill money
{ const c = E.clientMoney(d); eq(c.total, c.due + c.deposits + c.credit + c.unallocated, 'client money total is the sum of its parts'); eq(c.deposits, 17000, 'deposits held for live tenants'); ok(c.landlords.every((l) => l.held >= 0), 'held per landlord never negative');
  const u = E.r2(d.payments.filter((p) => !p.tenant).reduce((a, p) => a + p.amount, 0)); eq(c.unallocated, u, 'unassigned payments counted'); }

console.log(`rent unit checks: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
