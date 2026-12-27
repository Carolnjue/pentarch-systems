// Pentarch Payroll & HR: Kenyan payroll rules and calculations (pure; runs in Node and the browser).
// Rates checked Dec 2026 against the KRA PAYE Brochure 2026, KRA's simplified PAYE return guide, the NSSF Year 4 notice
// (reported by Kenyans.co.ke, PwC and KPMG), Regulation of Wages (General) Order and the Employment Act. See research/new-systems/payroll.md.
import { r2, sum } from './util.js';

// ---------- statutory rule versions (effective from a pay month) ----------
export const RULES = [
  { from: '2025-02', label: 'NSSF Year 3 (Feb 2025)', bands: [[24000, 0.10], [32333, 0.25], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]], personalRelief: 2400, insuranceRate: 0.15, insuranceCap: 5000, pensionCap: 30000, mortgageCap: 30000, prmfCap: 15000, shifRate: 0.0275, shifMin: 300, ahlRate: 0.015, nssfRate: 0.06, lel: 8000, uel: 72000, nita: 50 },
  { from: '2026-02', label: 'NSSF Year 4 (Feb 2026)', bands: [[24000, 0.10], [32333, 0.25], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]], personalRelief: 2400, insuranceRate: 0.15, insuranceCap: 5000, pensionCap: 30000, mortgageCap: 30000, prmfCap: 15000, shifRate: 0.0275, shifMin: 300, ahlRate: 0.015, nssfRate: 0.06, lel: 9000, uel: 108000, nita: 50 },
];
// Treasury's PAYE relief bill (sent to the Attorney General Nov 2026; Parliament from Feb 2027). NOT LAW: used only for "what if".
export const PROPOSED_2027 = { label: 'Proposed PAYE relief bill (not law)', bands: [[32333, 0], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]], personalRelief: 0 };
export function rulesFor(ym, versions = RULES) { let r = versions[0]; for (const v of versions) if (ym >= v.from) r = v; return r; }

export function taxOnBands(taxable, bands) { let tax = 0, lower = 0; for (const [upTo, rate] of bands) { if (taxable <= lower) break; tax += (Math.min(taxable, upTo) - lower) * rate; lower = upTo; } return r2(tax); }

// ---------- minimum wages: Regulation of Wages (General) (Amendment) Order, 2026 (LN 95/108 of 2026: sources differ on the number; Gazette Supplement 128), from 1 May 2026 ----------
// Figures from Grant Thornton's 2026 wages guide and Paybill; check the gazette. Monthly, excluding the 15% housing allowance.
// General labourer in "other areas": sources differ (9,268.07 / 9,628.07): unconfirmed.
export const WAGE_ZONES = { city: 'Nairobi, Mombasa, Kisumu, Nakuru, Eldoret', municipal: 'Former municipalities, Mavoko, Ruiru, Limuru', other: 'All other areas' };
export const MIN_WAGE = {
  labourer: { label: 'General labourer, cleaner, gardener, messenger', city: 18047.40, municipal: 16650.95, other: 9628.07 },
  watchman: { label: 'Night watchman', city: 20133.72, municipal: 18665.88, other: 11483.43 },
  cookWaiter: { label: 'Cook, waiter, house servant (group 2)', city: 19491.33, municipal: 17046.83, other: 11124.42 },
  machine: { label: 'Machine attendant, tailor\'s assistant, bakery worker', city: 20454.86, municipal: 19034.56, other: 15427.97 },
  laundryClerk: { label: 'Laundry operator, junior clerk (group 5)', city: 23350.21, municipal: 21844.12, other: 17859.17 },
  driverLight: { label: 'Driver (cars and light vans), shop assistant', city: 24358.73, municipal: 22481.83, other: 18582.41 },
  clerkReceptionist: { label: 'General clerk, receptionist, storekeeper (group 7)', city: 27796.51, municipal: 25412.61, other: 21668.18 },
  group8: { label: 'Tailor, driver (medium vehicle) (group 8)', city: 30634.69, municipal: 28155.87, other: 25105.72 },
  artisan3: { label: 'Artisan Grade III', city: 30634.74, municipal: 28155.87, other: 25058.23 },
  artisan2: { label: 'Artisan Grade II', city: 33087.44, municipal: 31555.31, other: 28479.38 },
  artisan1: { label: 'Artisan Grade I', city: 40724.23, municipal: 38323.71, other: 35932.86 },
  cashier: { label: 'Cashier, driver (heavy commercial vehicles)', city: 40724.23, municipal: 38323.71, other: 35932.75 },
};

// ---------- calendar ----------
// Public holidays (Public Holidays Act). A holiday on a Sunday moves to the Monday. Idd ul-Fitr dates follow the gazette notice each year.
export const HOLIDAYS = {
  '2026-01-01': "New Year's Day", '2026-03-20': 'Idd ul-Fitr', '2026-04-03': 'Good Friday', '2026-04-06': 'Easter Monday', '2026-05-01': 'Labour Day', '2026-06-01': 'Madaraka Day', '2026-10-10': 'Mazingira Day', '2026-10-20': 'Mashujaa Day', '2026-12-12': 'Jamhuri Day', '2026-12-25': 'Christmas Day', '2026-12-26': 'Boxing Day',
  '2027-01-01': "New Year's Day", '2027-03-09': 'Idd ul-Fitr (moon-dependent)', '2027-03-26': 'Good Friday', '2027-03-29': 'Easter Monday', '2027-05-01': 'Labour Day', '2027-06-01': 'Madaraka Day', '2027-08-10': 'General election (voting day)', '2027-10-11': 'Mazingira Day (observed)', '2027-10-20': 'Mashujaa Day', '2027-12-13': 'Jamhuri Day (observed)', '2027-12-25': 'Christmas Day', '2027-12-27': 'Boxing Day (observed)',
};
// Idd ul-Azha is a public holiday for Muslims only and is not moved from a Sunday: shown for staff marked as observing.
export const MUSLIM_HOLIDAYS = { '2026-05-27': 'Idd ul-Azha', '2027-05-16': 'Idd ul-Azha (moon-dependent)' };
const D = (s) => new Date(s + 'T12:00:00Z');
export const isoD = (d) => d.toISOString().slice(0, 10);
export const addD = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return isoD(d); };
export const dow = (s) => D(s).getUTCDay(); // 0 Sunday
export const monthDays = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const monthStart = (ym) => `${ym}-01`; export const monthEnd = (ym) => `${ym}-${String(monthDays(ym)).padStart(2, '0')}`;
export const isWorkday = (s, week = 6) => { const d = dow(s); if (d === 0) return false; if (week === 5 && d === 6) return false; return !HOLIDAYS[s]; };
export function workdaysBetween(a, b, week = 6) { let n = 0; for (let d = a; d <= b; d = addD(d, 1)) if (isWorkday(d, week)) n++; return n; }
export const workdaysInMonth = (ym, week = 6) => workdaysBetween(monthStart(ym), monthEnd(ym), week);
export const prevYm = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
export const nextYm = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
export const dueDate = (ym, day) => `${nextYm(ym)}-${String(day).padStart(2, '0')}`;
// the nth working day (Mon–Fri, not a public holiday) of the month after ym: the Housing Levy is due within 9 working days
export function nthWorkingDay(ym, n) { let d = monthStart(nextYm(ym)), k = 0; for (;;) { if (isWorkday(d, 5)) { k++; if (k === n) return d; } d = addD(d, 1); } }

// ---------- attendance: overtime under the Regulation of Wages (General) Order ----------
// records: [{date, in:'HH:MM', out:'HH:MM'}]. Normal week 52 hours over six days (60 for night work); hours over that in a week at 1.5×;
// every hour worked on a Sunday (rest day) or public holiday at 2×. Hourly rate at least basic ÷ 225.
const hrs = (a, b) => { const [h1, m1] = a.split(':').map(Number); const [h2, m2] = b.split(':').map(Number); let x = h2 * 60 + m2 - (h1 * 60 + m1); if (x < 0) x += 1440; return x / 60; };
const weekKey = (s) => { const d = D(s); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return isoD(d); }; // Monday of the week
export function attendanceSummary(records, ym, week = 6, upTo = null, threshold = 52) {
  const mine = records.filter((r) => r.date.startsWith(ym) && r.in && r.out);
  const byWeek = {}; let rest = 0; let worked = 0; const days = new Set();
  for (const r of mine) { const h = r2(hrs(r.in, r.out) - (hrs(r.in, r.out) > 6 ? 1 : 0)); worked += h; days.add(r.date); if (dow(r.date) === 0 || HOLIDAYS[r.date]) rest += h; else byWeek[weekKey(r.date)] = (byWeek[weekKey(r.date)] || 0) + h; }
  const ot15 = r2(sum(Object.values(byWeek), (h) => Math.max(0, h - threshold)));
  const last = upTo && upTo < monthEnd(ym) ? upTo : monthEnd(ym);
  const expected = []; for (let d = monthStart(ym); d <= last; d = addD(d, 1)) if (isWorkday(d, week)) expected.push(d);
  return { worked: r2(worked), daysPresent: days.size, absentDates: expected.filter((d) => !days.has(d)), ot15, ot20: r2(rest) };
}
export function parseAttendanceCSV(text) {
  const lines = String(text).replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0].toLowerCase().split(',').map((x) => x.trim());
  const idx = (names) => head.findIndex((h) => names.includes(h));
  const iNo = idx(['staff no', 'employee no', 'emp no', 'payroll no', 'user id', 'id']), iD = idx(['date']), iIn = idx(['in', 'clock in', 'time in', 'check in']), iOut = idx(['out', 'clock out', 'time out', 'check out']);
  if ([iNo, iD, iIn, iOut].some((i) => i < 0)) throw new Error('The file needs columns: Staff No, Date, In, Out.');
  return lines.slice(1).map((l, k) => { const c = l.split(',').map((x) => x.trim()); let d = c[iD]; const m = d.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); if (m) d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return { row: k + 2, staffNo: c[iNo], date: d, in: c[iIn], out: c[iOut] }; });
}

// ---------- leave (Employment Act) ----------
export const LEAVE_TYPES = {
  annual: { label: 'Annual leave', days: 21, unit: 'working', pay: 'full', note: '21 working days a year after 12 months; accrues 1.75 days a month; one block of at least two working weeks; days carried over must be taken within 18 months of the end of the leave year (s.28(4))' },
  sick: { label: 'Sick leave', days: 14, unit: 'working', pay: 'split', note: '7 days full pay then 7 days half pay a year after two months of service; medical certificate needed' },
  maternity: { label: 'Maternity leave', days: 90, unit: 'calendar', pay: 'full', note: 'Three months with full pay, on top of annual leave' },
  paternity: { label: 'Paternity leave', days: 14, unit: 'calendar', pay: 'full', note: 'Two weeks with full pay' },
  preadoptive: { label: 'Pre-adoptive leave', days: 30, unit: 'calendar', pay: 'full', note: 'One month with full pay (Employment (Amendment) Act, 2021)' },
  compassionate: { label: 'Compassionate leave', days: 5, unit: 'working', pay: 'full', note: 'Company policy' },
  unpaid: { label: 'Unpaid leave', days: 0, unit: 'working', pay: 'none', note: 'Deducted at the daily rate' },
};
export function leaveDays(type, from, to, week = 6) { return LEAVE_TYPES[type].unit === 'calendar' ? Math.round((D(to) - D(from)) / 86400000) + 1 : workdaysBetween(from, to, week); }
// days carried in from earlier leave years: emp.leaveCarry = [{ year, days, approval? }]; older records hold one number (leaveCarried) from last year
export const carryEntries = (emp, y) => (emp.leaveCarry && emp.leaveCarry.length ? emp.leaveCarry : emp.leaveCarried ? [{ year: Number(y) - 1, days: emp.leaveCarried }] : []).filter((c) => c.year < Number(y)).slice().sort((a, b) => a.year - b.year);
// annual balance at a date: carried in + 1.75 per completed month of the year + accrual from start date − approved days taken
export function annualBalance(emp, leaves, asOf) {
  const y = asOf.slice(0, 4); const start = emp.start > `${y}-01-01` ? emp.start : `${y}-01-01`;
  const mi = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  const months = Math.max(0, mi(asOf) - mi(start) + (Number(asOf.slice(8)) >= Number(start.slice(8)) ? 1 : 0));
  const accrued = r2(Math.min(21, 1.75 * Math.min(12, months)));
  const carried = r2(sum(carryEntries(emp, y), (c) => c.days));
  const taken = sum(leaves.filter((l) => l.empId === emp.id && l.type === 'annual' && l.status === 'approved' && l.from.startsWith(y)), (l) => l.days);
  return { carried, accrued, taken, balance: r2(carried + accrued - taken) };
}
// Employment Act s.28(4): days not taken in the leave year must be taken within 18 months after the end of that year.
// A company cut-off (31 March by default) is a reminder to plan the leave, not a forfeiture (Mburugu v Radio Africa [2022] KEELRC 3886).
// Days taken this year use up the oldest carried days first. Past 18 months the days are flagged until an employer approval is recorded.
export const CARRY_WARN_DAYS = 90;
export function carryStatus(emp, leaves, asOf, cutoff = '03-31') {
  const y = asOf.slice(0, 4);
  let taken = sum(leaves.filter((l) => l.empId === emp.id && l.type === 'annual' && l.status === 'approved' && l.from.startsWith(y)), (l) => l.days);
  return carryEntries(emp, y).map((c) => {
    const used = Math.min(c.days, taken); taken -= used; const left = r2(c.days - used);
    const expires = `${c.year + 2}-06-30`; const policyBy = `${c.year + 1}-${cutoff}`;
    const daysLeft = Math.round((D(expires) - D(asOf)) / 86400000);
    const state = left <= 0 ? 'used' : c.approval ? 'approved' : daysLeft < 0 ? 'expired' : daysLeft <= CARRY_WARN_DAYS ? 'soon' : asOf > policyBy ? 'policy' : 'ok';
    return { year: c.year, days: c.days, used, left, expires, policyBy, daysLeft, state, approval: c.approval || null };
  });
}
export const CARRY_STATE = { ok: ['In time', 'green'], policy: ['Past company date', 'grey'], soon: ['18 months ends soon', 'amber'], expired: ['Past 18 months', 'red'], approved: ['Approved to carry', 'blue'], used: ['Taken', 'grey'] };
// sick days in the year split into full, half and unpaid
export function sickSplit(daysBefore, daysNow) { const full = Math.max(0, Math.min(daysNow, 7 - daysBefore)); const half = Math.max(0, Math.min(daysNow - full, 14 - Math.max(daysBefore, 7))); return { full, half, unpaid: daysNow - full - half }; }

// ---------- payslip ----------
// emp: { basic, allowances:[{name,amount}], deductions:[{name,amount}], pension, insurancePremium, mortgageInterest, prmf, studentLoan, start, end,
//        type: 'primary'|'secondary'|'casual', dailyRate (casual), nonResident, pwd:{cert,issued,expires}, benefits:{meals, nonCash} }
// inp: { period, week, unpaidDays, halfPayDays, ot15, ot20, daysWorked (casual), oneOffEarnings:[{name,amount}], oneOffDeductions, loans, fbt, serviceCharge, union }
// co (company policy): { levyBase: 'regular'|'gross', secondaryRate, contractOut }
export const PWD_EXEMPT = 150000; // a month, with a valid KRA exemption certificate (KRA PAYE guide; KRA notice 2095)
export const empType = (e) => e.type || (e.secondary ? 'secondary' : 'primary');
// a casual (engaged for under a month with one employer) pays no PAYE; a casual engaged a month or more is a regular casual and is taxed
export function casualMonths(emp, onDate) { const mi = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)); return Math.max(0, mi(onDate) - mi(emp.start) + (Number(onDate.slice(8)) >= Number(emp.start.slice(8)) ? 0 : -1)); }
export const pwdValid = (emp, onDate) => !!(emp.pwd && emp.pwd.cert && emp.pwd.issued <= onDate && emp.pwd.expires >= onDate);
export function payslip(emp, inp, versions = RULES, co = {}) {
  const R = rulesFor(inp.period, versions);
  const W = workdaysInMonth(inp.period, inp.week || 6);
  const ps = monthStart(inp.period), pe = monthEnd(inp.period);
  const type = empType(emp);
  const casual = type === 'casual';
  const regularCasual = casual && casualMonths(emp, pe) >= 1;
  const from = emp.start > ps ? emp.start : ps; const to = emp.end && emp.end < pe ? emp.end : pe;
  const daysEmployed = from > to ? 0 : workdaysBetween(from, to, inp.week || 6);
  const proRata = !casual && daysEmployed < W;
  const basicFull = casual ? r2((emp.dailyRate || 0) * W) : r2(emp.basic || 0);
  const basic = casual ? r2((emp.dailyRate || 0) * (inp.daysWorked || 0)) : proRata ? r2(basicFull * daysEmployed / W) : basicFull;
  const daily = casual ? r2(emp.dailyRate || 0) : r2(basicFull / W);
  const unpaid = casual ? 0 : r2(daily * (inp.unpaidDays || 0) + daily * 0.5 * (inp.halfPayDays || 0));
  const hourly = casual ? r2((emp.dailyRate || 0) / 8) : r2(basicFull / 225);
  const ot = r2(hourly * 1.5 * (inp.ot15 || 0) + hourly * 2 * (inp.ot20 || 0));
  const allowances = casual ? [] : (emp.allowances || []).filter((a) => +a.amount).map((a) => ({ code: 'ALW', name: a.name, amount: r2(proRata ? a.amount * daysEmployed / W : a.amount) }));
  const earnings = [
    { code: 'BASIC', name: casual ? `Daily wage (${inp.daysWorked || 0} days at ${daily.toFixed(2)})` : proRata ? `Basic salary (${daysEmployed} of ${W} days)` : 'Basic salary', amount: basic },
    ...allowances,
    ...(inp.ot15 ? [{ code: 'OT15', name: `Overtime ${inp.ot15} h at 1.5×`, amount: r2(hourly * 1.5 * inp.ot15) }] : []),
    ...(inp.ot20 ? [{ code: 'OT20', name: `Rest day and holiday ${inp.ot20} h at 2×`, amount: r2(hourly * 2 * inp.ot20) }] : []),
    ...(inp.serviceCharge ? [{ code: 'SVC', name: 'Service charge share', amount: r2(inp.serviceCharge) }] : []),
    ...(inp.oneOffEarnings || []).filter((a) => +a.amount).map((a) => ({ code: a.code || 'ONE', name: a.name, amount: r2(a.amount) })),
    ...(!casual && inp.unpaidDays ? [{ code: 'UNPAID', name: `Unpaid days (${inp.unpaidDays})`, amount: -r2(daily * inp.unpaidDays) }] : []),
    ...(!casual && inp.halfPayDays ? [{ code: 'HALF', name: `Sick leave at half pay (${inp.halfPayDays} days)`, amount: -r2(daily * 0.5 * inp.halfPayDays) }] : []),
  ];
  const gross = r2(sum(earnings, (e) => e.amount));
  // SHIF and Housing Levy base: basic plus regular allowances (SHA notice; Affordable Housing Act), unless the company counts all cash pay.
  // Service charge is paid monthly, so it follows the company's setting for regular pay (svcRegular, default true).
  // severance is a lump sum declared on Sheet C and taxed by spreading: kept out of this month's tax and contributions
  const sever = r2(sum(earnings.filter((e) => e.code === 'SEVER'), (e) => e.amount));
  const grossPay = r2(gross - sever);
  const irregular = sum(earnings.filter((e) => ['OT15', 'OT20', 'ONE', 'NOTICE', 'LEAVEPAY'].includes(e.code) || (e.code === 'SVC' && co.svcRegular === false)), (e) => e.amount);
  const levyBase = co.levyBase === 'gross' ? grossPay : r2(grossPay - irregular);
  const tier1 = r2(R.nssfRate * Math.min(grossPay, R.lel));
  const tier2 = r2(R.nssfRate * Math.max(0, Math.min(grossPay, R.uel) - R.lel));
  const nssf = r2(tier1 + tier2);
  const shif = grossPay > 0 ? r2(Math.max(R.shifMin, R.shifRate * levyBase)) : 0;
  const ahl = r2(R.ahlRate * levyBase);
  const pension = r2(emp.pension || 0);
  const pensionAllowable = r2(Math.min(nssf + pension, R.pensionCap));
  const mortgage = r2(Math.min(emp.mortgageInterest || 0, R.mortgageCap));
  const prmf = r2(Math.min(emp.prmf || 0, R.prmfCap));
  // benefits in kind: meals over 5,000 taxed on the excess; other non-cash benefits taxed in full once over 5,000 (KRA simplified return guide)
  const meals = r2(emp.benefits && emp.benefits.meals || 0); const nonCash = r2(emp.benefits && emp.benefits.nonCash || 0);
  const benefitsTaxable = r2(Math.max(0, meals - 5000) + (nonCash > 5000 ? nonCash : 0));
  const taxable = r2(Math.max(0, grossPay + benefitsTaxable - pensionAllowable - shif - ahl - mortgage - prmf));
  const pwd = !casual && pwdValid(emp, pe);
  const pwdExempt = pwd ? r2(Math.min(taxable, PWD_EXEMPT)) : 0;
  const noPaye = casual && !regularCasual;
  const secondaryRate = co.secondaryRate != null ? co.secondaryRate : 0.30;
  let taxCharged, personalRelief, insuranceRelief, taxBasis;
  if (noPaye) { taxCharged = 0; personalRelief = 0; insuranceRelief = 0; taxBasis = 'Casual under one month: no PAYE'; }
  else if (type === 'secondary') { taxCharged = r2(secondaryRate * taxable); personalRelief = 0; insuranceRelief = 0; taxBasis = `Secondary employment: flat ${(secondaryRate * 100).toFixed(0)}%, no reliefs`; }
  else {
    taxCharged = taxOnBands(r2(taxable - pwdExempt), R.bands);
    // Personal relief: residents only. KRA's guidance does not address relief alongside the disability exemption; applied here, as most payroll tools do.
    personalRelief = emp.nonResident ? 0 : R.personalRelief;
    insuranceRelief = emp.nonResident ? 0 : r2(Math.min(R.insuranceRate * (emp.insurancePremium || 0), R.insuranceCap));
    taxBasis = pwd ? `Disability exemption on the first ${PWD_EXEMPT.toLocaleString('en-GB')} (certificate ${emp.pwd.cert})` : emp.nonResident ? 'Non-resident: bands, no personal relief' : regularCasual ? 'Regular casual (a month or more): taxed as an employee' : 'Resident primary employee';
  }
  const paye = r2(Math.max(0, taxCharged - personalRelief - insuranceRelief));
  const other = [
    ...(emp.deductions || []).filter((d) => +d.amount).map((d) => ({ code: d.code || 'DED', name: d.name, amount: r2(d.amount), payee: d.payee })),
    ...(inp.union ? [{ code: 'UNION', name: inp.union.name, amount: r2(inp.union.amount), payee: inp.union.payee }] : []),
    ...(emp.studentLoan ? [{ code: 'HELB', name: 'Student loan (HELB)', amount: r2(emp.studentLoan) }] : []),
    ...(inp.loans || []).filter((l) => +l.amount).map((l) => ({ code: 'LOAN', name: l.name, amount: r2(l.amount), loanId: l.loanId })),
    ...(inp.oneOffDeductions || []).filter((d) => +d.amount).map((d) => ({ code: 'ONED', name: d.name, amount: r2(d.amount) })),
  ];
  const statutory = [{ code: 'PAYE', name: 'PAYE', amount: paye }, { code: 'NSSF', name: co.contractOut ? `NSSF Tier I (Tier II to ${co.contractOut})` : 'NSSF (Tier I and II)', amount: nssf }, { code: 'SHIF', name: 'SHIF', amount: shif }, { code: 'AHL', name: 'Affordable Housing Levy', amount: ahl }, ...(pension ? [{ code: 'PEN', name: 'Pension scheme', amount: pension }] : [])];
  const totalDeductions = r2(sum(statutory, (d) => d.amount) + sum(other, (d) => d.amount));
  const net = r2(gross - totalDeductions);
  const nssfEr = nssf; const ahlEr = ahl; const nita = grossPay > 0 ? R.nita : 0; const fbt = r2(inp.fbt || 0);
  return { period: inp.period, rules: R.label, type, casual, regularCasual, W, daysEmployed, basicFull, basic, daily, hourly, earnings, gross, grossPay, sever, levyBase, tier1, tier2, nssf, shif, ahl, pension, pensionAllowable, mortgage, prmf, meals, nonCash, benefitsTaxable, taxable, pwd, pwdExempt, taxCharged, taxBasis, personalRelief, insuranceRelief, paye, statutory, other, totalDeductions, net,
    nssfEr, ahlEr, nita, fbt, employerCost: r2(gross + nssfEr + ahlEr + nita + fbt), studentLoan: r2(emp.studentLoan || 0), ot, unpaid, contractOut: co.contractOut || '' };
}

// union dues by the gazetted order for the union: percent of basic (or basic + house allowance), with a minimum and a cap, or a flat amount
export function unionDues(rule, emp, slip) {
  if (!rule || !emp.union) return null;
  const house = sum((emp.allowances || []).filter((a) => /hous/i.test(a.name)), (a) => +a.amount || 0);
  const base = rule.base === 'consolidated' ? slip.basic + house : slip.basic;
  let amt = rule.flat ? rule.flat : base * rule.pct; if (rule.min) amt = Math.max(rule.min, amt); if (rule.cap) amt = Math.min(rule.cap, amt);
  return { name: emp.union === 'agency' ? `Agency fee (${rule.union})` : `Union dues (${rule.union})`, amount: r2(amt), payee: rule.union };
}
// service charge pool: 10% kept for administration (common CBA term), the rest shared among eligible staff, equally or by points
export function shareServiceCharge(pool, staff, adminPct = 0.10) {
  const toShare = r2(pool * (1 - adminPct)); const pts = sum(staff, (s) => s.points || 1);
  const shares = staff.map((s) => ({ id: s.id, amount: r2(toShare * (s.points || 1) / pts) }));
  const diff = r2(toShare - sum(shares, (x) => x.amount)); if (shares.length && diff) shares[0].amount = r2(shares[0].amount + diff);
  return { pool: r2(pool), admin: r2(pool - toShare), toShare, shares };
}
// final dues when someone leaves (Employment Act s.28, 35, 40): leave days at the daily rate, optional pay in lieu of 28 days' notice,
// redundancy severance of 15 days' pay per completed year. No service pay where the employee is in NSSF (s.35(6)).
export function finalDues(emp, { leaveDays = 0, noticeInLieu = false, redundancy = false, lastDay }) {
  const daily = r2((emp.basic || 0) / 26); const years = Math.floor((new Date(lastDay) - new Date(emp.start)) / (365.25 * 86400000));
  const lines = [];
  if (leaveDays > 0) lines.push({ code: 'LEAVEPAY', name: `Leave not taken (${leaveDays} days)`, amount: r2(daily * leaveDays), sheet: 'B' });
  if (noticeInLieu) lines.push({ code: 'NOTICE', name: 'Pay in lieu of 28 days\' notice (basic and regular allowances)', amount: r2(((emp.basic || 0) + sum(emp.allowances || [], (a) => a.amount)) * 28 / 30), sheet: 'B' });
  if (redundancy && years > 0) lines.push({ code: 'SEVER', name: `Severance: 15 days for each of ${years} completed years`, amount: r2(daily * 15 * years), sheet: 'C' });
  return { daily, years, lines, total: r2(sum(lines, (l) => l.amount)), note: 'Severance is a lump sum on Sheet C, taxed by spreading under KRA\'s lump-sum rules: the tax is not worked out here.' };
}

// ---------- warnings before approval ----------
export const isKraPin = (p) => /^[AP]\d{9}[A-Z]$/.test(String(p || '').toUpperCase());
export function warnings(emp, slip, ctx = {}) {
  const w = [];
  if (!isKraPin(emp.kraPin)) w.push({ level: 'error', code: 'pin', msg: emp.kraPin ? `KRA PIN ${emp.kraPin} is not valid` : 'No KRA PIN: PAYE for this employee goes on the return without a PIN until one is added' });
  if (!/^\d{7,9}$/.test(String(emp.idNo || ''))) w.push({ level: 'error', code: 'id', msg: 'National ID number missing or invalid: SHIF contributions will not reach the employee\'s record' });
  const earned = slip.casual ? slip.basic : slip.basicFull;
  if (slip.net < earned / 3) w.push({ level: 'error', code: 'third', msg: `Take-home ${slip.net.toFixed(2)} is below one third of ${slip.casual ? 'wages earned' : 'basic pay'} (${(earned / 3).toFixed(2)}): deductions exceed the Employment Act limit` });
  const mw = emp.grade && MIN_WAGE[emp.grade] && ctx.zone ? MIN_WAGE[emp.grade][ctx.zone] : 0;
  if (mw && slip.basicFull < mw - 0.005) w.push({ level: 'error', code: 'minwage', msg: `Basic ${slip.basicFull.toFixed(2)} is below the minimum wage for ${MIN_WAGE[emp.grade].label.toLowerCase()} (${mw.toFixed(2)})` });
  if (mw && !emp.housed && !(emp.allowances || []).some((a) => /hous/i.test(a.name) && +a.amount >= 0.15 * mw - 0.005)) w.push({ level: 'warn', code: 'housing', msg: 'Not housed by the employer and no housing allowance of at least 15% of the minimum wage' });
  if (slip.studentLoan && slip.studentLoan > 0.15 * slip.gross) w.push({ level: 'warn', code: 'helb', msg: `Student loan deduction is more than 15% of earnings (cap under the Tertiary Education, Placement and Funding Act 2026; confirm when it commences)` });
  if (emp.payMethod === 'mpesa' && slip.net > MPESA_MAX) w.push({ level: 'error', code: 'mpesa', msg: `Net pay is over the M-Pesa B2C limit of KES ${MPESA_MAX.toLocaleString('en-GB')} a payment: pay by bank` });
  if (emp.payMethod === 'mpesa' && !/^07\d{2} ?\d{3} ?\d{3}$|^0700 000 \d{3}$/.test(String(emp.mpesa || ''))) w.push({ level: 'error', code: 'phone', msg: 'M-Pesa number missing or not a Kenyan mobile number' });
  if (emp.payMethod === 'bank' && !(emp.bank && emp.bank.account)) w.push({ level: 'error', code: 'bank', msg: 'Bank account details missing' });
  else if (emp.payMethod === 'bank' && !/^\d{8,20}$/.test(String(emp.bank.account).replace(/\s/g, ''))) w.push({ level: 'error', code: 'bankacct', msg: 'Bank account number should be 8 to 20 digits' });
  if (emp.payMethod === 'bank' && emp.bank && emp.bank.account && !/^\d{5}$/.test(String(emp.bank.sortCode || ''))) w.push({ level: 'error', code: 'sort', msg: 'Bank sort code missing: five digits (bank and branch)' });
  const pe = monthEnd(slip.period);
  if (emp.pwd && emp.pwd.cert) {
    const days = Math.round((D(emp.pwd.expires) - D(pe)) / 86400000);
    if (days < 0) w.push({ level: 'error', code: 'pwdexpired', msg: `Disability exemption certificate ${emp.pwd.cert} expired on ${emp.pwd.expires}: full PAYE applies until a renewed certificate is entered` });
    else if (days <= 90) w.push({ level: 'warn', code: 'pwdexpiry', msg: `Disability exemption certificate expires on ${emp.pwd.expires} (${days} days). KRA accepts renewal from 90 days before expiry` });
  }
  if (slip.casual && slip.regularCasual) w.push({ level: 'warn', code: 'casual', msg: 'Casual engaged for a month or more: under s.37 of the Employment Act this is now a monthly contract and PAYE applies. Taxed as an employee from this month; move to a contract' });
  else if (slip.casual && casualMonths(emp, addD(pe, 14)) >= 1) w.push({ level: 'warn', code: 'casualsoon', msg: 'Casual will reach one month\'s continuous engagement within two weeks' });
  for (const [k, label] of [['insurancePremium', 'Insurance relief'], ['mortgageInterest', 'Mortgage interest'], ['prmf', 'Post-retirement medical fund'], ['pension', 'Pension contribution']]) if (+emp[k] && !(emp.docs && emp.docs[k])) w.push({ level: 'warn', code: 'reliefdoc', msg: `${label} applied without a supporting document on file (KRA notice 2307)` });
  if ((emp.declared || []).some((d) => d.status === 'pending')) w.push({ level: 'error', code: 'declared', msg: 'Employee has declared a relief that HR has not applied or rejected (employers must apply all reliefs due, Finance Act 2025)' });
  const loans = sum(slip.other.filter((d) => d.code === 'LOAN'), (d) => d.amount); const beforeLoans = slip.net + loans;
  if (loans > 0 && loans > 0.5 * beforeLoans) w.push({ level: 'error', code: 'loancap', msg: `Loan repayments ${loans.toFixed(2)} take more than half of pay left after other deductions: the Employment Act s.19(1)(h) limit. Lower this month's instalment` });
  if (ctx.changedPay) w.push({ level: 'warn', code: 'paychange', msg: `Payment details changed since the last run (${ctx.changedPay}): confirm with the employee before paying` });
  if (ctx.prev && ctx.prev.net > 0) { const ch = (slip.net - ctx.prev.net) / ctx.prev.net; if (Math.abs(ch) > 0.1) w.push({ level: 'info', code: 'variance', msg: `Net pay ${ch > 0 ? 'up' : 'down'} ${Math.abs(ch * 100).toFixed(0)}% on last month (${ctx.prev.net.toFixed(2)} → ${slip.net.toFixed(2)})` }); }
  else if (ctx.isNew) w.push({ level: 'info', code: 'new', msg: 'First pay for this employee' });
  return w;
}

// ---------- loans and fringe benefit tax ----------
// instalment schedule: balance after each paid instalment; interest simple on the reducing balance, monthly
export function loanState(loan, paid) { // paid: [{period, amount}]
  const principalPaid = sum(paid, (p) => p.amount); const balance = r2(Math.max(0, loan.principal - principalPaid));
  return { balance, paidCount: paid.length, done: balance <= 0.005 };
}
// FBT: employer pays 30% of the benefit where the staff loan rate is below the prescribed rate (Income Tax Act s.12B)
export function fbtFor(balance, loanRate, prescribedRate) { if (prescribedRate == null || prescribedRate === '' || !(prescribedRate > loanRate)) return 0; return r2(0.30 * balance * ((prescribedRate - loanRate) / 100) / 12); }

// ---------- files and returns ----------
// P10 Sheet B (simplified PAYE return) columns
export const P10_HEAD = ['PIN of Employee', 'Name of Employee', 'Residential Status', 'Type of Employee', 'Person with Disability', 'Total Cash Pay', 'Value of Car Benefit', 'Value of Meals', 'Non-Cash Benefits', 'Value of Housing', 'Other Benefits', 'SHIF Contribution', 'NSSF and Pension Contribution', 'Post Retirement Medical Fund', 'Mortgage Interest', 'Affordable Housing Levy', 'Personal Relief', 'Insurance Relief', 'PAYE Tax'];
export const p10Row = (e, s) => [e.kraPin || '', e.name, e.nonResident ? 'Non-Resident' : 'Resident', s.type === 'secondary' ? 'Secondary Employee' : 'Primary Employee', s.pwd ? 'Yes' : 'No', s.grossPay ?? s.gross, 0, s.meals, s.nonCash, 0, 0, s.shif, s.pensionAllowable, s.prmf, s.mortgage, s.ahl, s.personalRelief, s.insuranceRelief, s.paye];
// casuals under a month are not liable to PAYE, so they are not on Sheet B; their levy and contributions go on their own schedule
export const onSheetB = (s) => !(s.casual && !s.regularCasual);
// persons with disability: schedule kept with the return (certificate details for each month the exemption was applied)
// Sheet C (lump sums): severance and similar payments, with the tax left to KRA's spreading rules
export const SHEETC_HEAD = ['PIN of Employee', 'Name of Employee', 'Payment type', 'Contract type', 'Amount', 'Date of payment'];
export const PWD_HEAD = ['PIN of Employee', 'Name of Employee', 'Exemption certificate', 'Valid from', 'Valid to', 'Taxable pay', 'Amount exempt', 'PAYE'];
export const P9_HEAD = ['Month', 'Basic salary', 'Benefits, non-cash', 'Value of quarters', 'Total gross pay', 'Affordable Housing Levy', 'SHIF', 'Post retirement medical fund', 'Owner-occupied interest', 'Retirement contribution', 'Chargeable pay', 'Tax charged', 'Personal relief', 'Insurance relief', 'PAYE'];
export const p9Row = (label, s) => [label, s.basic, s.benefitsTaxable || 0, 0, s.grossPay ?? s.gross, s.ahl, s.shif, s.prmf, s.mortgage, s.pensionAllowable, s.taxable, s.taxCharged, s.personalRelief, s.insuranceRelief, s.paye];

// What a filed P10 holds per employee, kept when the return is recorded as filed on iTax
export const p10Snap = (e, sl) => ({ empId: e.id, pin: e.kraPin || '', gross: sl.grossPay ?? sl.gross, taxable: sl.taxable, paye: sl.paye });
// P9 against the P10s actually filed: KRA pre-fills each employee's return from the P10s, so the P9 (from pay runs) must agree.
// months: [{ period, slip | null, filed: { status: 'filed'|'none', row | null } }]. A difference of 1 shilling or less is rounding.
export const P10_TOL = 1;
export function p9vsP10(months) {
  return months.map(({ period, slip, filed }) => {
    const p9 = slip ? { gross: slip.grossPay ?? slip.gross, taxable: slip.taxable, paye: slip.paye } : null;
    if (!p9) return { period, p9: null, p10: filed && filed.row || null, state: filed && filed.row ? 'extra' : 'none', diff: null };
    if (!filed || filed.status !== 'filed') return { period, p9, p10: null, state: 'notfiled', diff: null };
    if (!filed.row) return { period, p9, p10: null, state: 'missing', diff: null };
    const diff = { gross: r2(p9.gross - filed.row.gross), taxable: r2(p9.taxable - filed.row.taxable), paye: r2(p9.paye - filed.row.paye) };
    const off = Object.values(diff).some((v) => Math.abs(v) > P10_TOL);
    return { period, p9, p10: filed.row, state: off ? 'differs' : 'ok', diff };
  });
}
export const P10_STATE = { ok: ['Matches', 'green'], differs: ['Differs', 'red'], missing: ['Not on the filed P10', 'red'], extra: ['Filed, no pay run', 'red'], notfiled: ['P10 not recorded as filed', 'amber'], none: ['', ''] };
export const REMIT = {
  PAYE: { label: 'PAYE', to: 'KRA iTax: file the P10, then pay with the PRN (bank or M-Pesa paybill 222222, account = PRN)', day: 9, penalty: 'Late payment: 5% of the tax plus 1% interest a month', rate: 0.05 },
  NSSF: { label: 'NSSF', to: 'NSSF self-service: Payroll Converter → SF24 → payment order; M-Pesa paybill 333300, account = UPN', day: 9, penalty: '5% a month on the amount unpaid (NSSF Act 2013 s.27(1))', rate: 0.05 },
  NSSF2: { label: 'Tier II to contracted-out scheme', to: 'The approved pension scheme named in settings', day: 9, penalty: 'As the scheme rules', rate: 0 },
  SHIF: { label: 'SHIF', to: 'SHA employer portal: upload the file, generate the e-slip, then pay at the bank or paybill 200222 with the e-slip number as the reference', day: 9, prevBankDay: true, penalty: '2% of the amount unpaid for each month or part of a month (Social Health Insurance Act s.27(6)); estimate, SHA\'s statement decides', rate: 0.02 },
  AHL: { label: 'Housing Levy', to: 'KRA iTax agency revenue: due within nine working days after the month', day: 9, workingDays: true, penalty: '3% a month on the amount unpaid', rate: 0.03 },
  NITA: { label: 'NITA levy', to: 'KRA iTax agency revenue, with the P10', day: 9, penalty: '', rate: 0 },
  HELB: { label: 'Student loans (HELB)', to: 'HELB employer portal', day: 15, penalty: '5% a month on deductions unpaid, plus KES 5,000 a month', rate: 0.05 },
  UNION: { label: 'Union dues and agency fees', to: 'The union\'s account, with written notice to the union', afterPay: 10, penalty: 'Fine up to KES 40,000 (Labour Relations Act s.50)', rate: 0 },
  CHECKOFF: { label: 'SACCO and welfare check-off', to: 'Each SACCO or welfare group, with its schedule', afterPay: 10, penalty: 'As the check-off agreement', rate: 0 },
};
export function remitDue(kind, ym, payDate) { const r = REMIT[kind]; if (r.workingDays) return nthWorkingDay(ym, 9); if (r.afterPay) return addD(payDate, r.afterPay); let d = dueDate(ym, r.day); if (r.prevBankDay) while (!isWorkday(d, 5)) d = addD(d, -1); return d; }
export function remittanceTotals(slips, co = {}) {
  const t2 = co.contractOut ? r2(sum(slips, (s) => s.tier2 * 2)) : 0;
  return {
    PAYE: r2(sum(slips, (s) => s.paye)), NSSF: r2(sum(slips, (s) => s.nssf + s.nssfEr) - t2), ...(co.contractOut ? { NSSF2: t2 } : {}), SHIF: r2(sum(slips, (s) => s.shif)), AHL: r2(sum(slips, (s) => s.ahl + s.ahlEr)), NITA: r2(sum(slips, (s) => s.nita)), HELB: r2(sum(slips, (s) => s.studentLoan)),
    UNION: r2(sum(slips, (s) => sum(s.other.filter((d) => d.code === 'UNION'), (d) => d.amount))), CHECKOFF: r2(sum(slips, (s) => sum(s.other.filter((d) => d.code === 'SACCO' || d.code === 'WELFARE'), (d) => d.amount))),
  };
}
// M-Pesa B2C: KES 10 to 250,000 a payment; bulk files up to 20,000 lines (Safaricom bulk payment guide)
export const MPESA_MAX = 250000;

// ---------- payment files ----------
// Bank codes: two-digit bank code; the five-digit sort code is bank + branch. Paybills for bank-account payouts from M-Pesa (Kopo Kopo list).
// Two-digit bank codes from the Kenya Bankers Association clearing list; SWIFT BICs from CBK's RTGS participant schedule
// (Absa keeps Barclays' BARCKENX, NCBA keeps CBA's CBAFKENX). Branch sort code = bank code + three-digit branch.
export const BANKS = {
  '01': { name: 'KCB Bank', paybill: '522522', bic: 'KCBLKENX' }, '68': { name: 'Equity Bank', paybill: '247247', bic: 'EQBLKENA' }, '11': { name: 'Co-operative Bank', paybill: '400200', bic: 'KCOOKENA' },
  '07': { name: 'NCBA Bank', paybill: '880100', bic: 'CBAFKENX' }, '03': { name: 'Absa Bank Kenya', paybill: '303030', bic: 'BARCKENX' }, '31': { name: 'Stanbic Bank', paybill: '600100', bic: 'SBICKENX' },
  '02': { name: 'Standard Chartered', paybill: '329329', bic: 'SCBLKENX' }, '70': { name: 'Family Bank', paybill: '222111', bic: 'FABLKENA' }, '57': { name: 'I&M Bank', paybill: '542542', bic: 'IMBLKENA' },
  '63': { name: 'Diamond Trust Bank', paybill: '516600', bic: 'DTKEKENA' }, '12': { name: 'National Bank', paybill: '547700', bic: 'NBKEKENX' },
};
export const bankOf = (sort) => BANKS[String(sort || '').slice(0, 2)] || { name: 'Unknown bank', paybill: '', bic: '' };
// payment rail: same bank as the employer → internal transfer; under KES 1m → EFT or PesaLink (CBK cap on clearing is 1m); 1m or more → RTGS
export function rail(amount, sort, employerSort, other = 'EFT') { if (String(sort).slice(0, 2) === String(employerSort).slice(0, 2)) return 'Internal'; return amount >= 1000000 ? 'RTGS' : other; }
// generic bank bulk file. Each bank agrees its own upload template with the client, so map these columns to that template before upload
export const BANK_HEAD = ['Beneficiary name', 'Account number', 'Bank code', 'Branch code', 'Sort code', 'Bank', 'Amount', 'Currency', 'Payment type', 'Purpose', 'Reference', 'SWIFT/BIC'];
export const bankRow = (e, net, ref, employerSort, other) => [e.name, e.bank.account, String(e.bank.sortCode).slice(0, 2), String(e.bank.sortCode).slice(2), e.bank.sortCode, bankOf(e.bank.sortCode).name, net.toFixed(2), 'KES', rail(net, e.bank.sortCode, employerSort, other), 'SALA', ref, bankOf(e.bank.sortCode).bic];
// Safaricom M-PESA bulk payment (B2C) Excel template columns, in Safaricom's order
export const MPESA_HEAD = ['Mobile number', 'ID type', 'ID number', 'Amount', 'Purpose of payment', 'Name of recipient'];
export const mpesaRow = (e, net, ref) => [String(e.mpesa).replace(/\s/g, ''), 'National ID', e.idNo, Math.round(net), `Salary ${ref}`, e.name];
// Kopo Kopo bulk "send to bank" file: pays bank accounts through each bank's paybill
export const KOPO_HEAD = ['Account Name', 'Account Number', 'Bank Paybill Number', 'Amount', 'Nickname', 'Reason'];
export const kopoRow = (e, net, ref) => [e.name, e.bank.account, bankOf(e.bank.sortCode).paybill, Math.round(net), e.staffNo, `Salary ${ref}`];
