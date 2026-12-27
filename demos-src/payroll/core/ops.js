// Pentarch Payroll & HR: operations on the store, and the fictional sample company.
import { r2, sum, iso } from './util.js';
import * as P from './payroll.js';

export const TABLES = ['employees', 'departments', 'loans', 'leaves', 'attendance', 'payruns', 'remittances', 'users', 'audit'];
export const ROLES = {
  owner: { label: 'Director (approves pay)', can: ['approve', 'pay', 'leave-all', 'people', 'remit', 'rules', 'view-pay'] },
  hr: { label: 'HR and payroll officer', can: ['prepare', 'people', 'leave-all', 'attendance', 'loans', 'remit', 'view-pay', 'pay'] },
  manager: { label: 'Line manager', can: ['leave-team'] },
  employee: { label: 'Employee (self-service)', can: [] },
};
export const today = (s) => s.setting('todayOverride') || iso(new Date());
export const user = (s) => s.get('users', s.setting('user')) || s.all('users')[0];
export const company = (s) => s.setting('company');
export const can = (s, p) => ROLES[user(s).role].can.includes(p);
export function need(s, p, what) { if (!can(s, p)) { const e = new Error(`${ROLES[user(s).role].label} cannot ${what}.`); e.permission = true; throw e; } }
const log = (s, msg) => s.insert('audit', { at: new Date().toISOString().slice(0, 19), by: user(s)?.name || 'System', msg });
export const active = (s, ym) => s.where('employees', (e) => e.start <= P.monthEnd(ym) && (!e.end || e.end >= P.monthStart(ym)));
export const empName = (s, id) => s.get('employees', id)?.name || '';

// company pay policy that the calculation needs
export const policy = (s) => { const c = company(s); return { levyBase: c.levyBase || 'regular', secondaryRate: c.secondaryRate != null ? +c.secondaryRate : 0.30, contractOut: c.contractOut || '', svcRegular: c.svcRegular !== false }; };
const payTo = (e) => (e.payMethod === 'mpesa' ? `M-Pesa ${e.mpesa}` : e.bank ? `${e.bank.name} ${e.bank.sortCode} ${e.bank.account}` : '');
// ---------- inputs for an employee's pay in a month ----------
export function inputsFor(s, emp, ym, run) {
  const week = company(s).week || 6;
  const ps = P.monthStart(ym), pe = P.monthEnd(ym);
  const lv = s.where('leaves', (l) => l.empId === emp.id && l.status === 'approved' && l.to >= ps && l.from <= pe);
  let unpaidDays = 0; let halfPayDays = 0;
  const yearSickBefore = sum(s.where('leaves', (l) => l.empId === emp.id && l.type === 'sick' && l.status === 'approved' && l.from.startsWith(ym.slice(0, 4)) && l.to < ps), (l) => l.days);
  let sickSoFar = yearSickBefore;
  for (const l of lv.sort((a, b) => (a.from < b.from ? -1 : 1))) {
    const d = P.workdaysBetween(l.from > ps ? l.from : ps, l.to < pe ? l.to : pe, week);
    if (l.type === 'unpaid') unpaidDays += d;
    if (l.type === 'sick') { const sp = P.sickSplit(sickSoFar, d); halfPayDays += sp.half; unpaidDays += sp.unpaid; sickSoFar += d; }
  }
  let ot15 = 0, ot20 = 0, absences = 0, daysWorked = 0;
  const att = s.where('attendance', (a) => a.empId === emp.id && a.date.startsWith(ym));
  if (att.length && (emp.tracksTime || emp.type === 'casual')) {
    const sm = P.attendanceSummary(att, ym, week, attendanceUpTo(s, ym), emp.nightWorker ? 60 : 52); ot15 = sm.ot15; ot20 = sm.ot20; daysWorked = sm.daysPresent;
    const onLeave = new Set(); for (const l of lv) for (let d = l.from; d <= l.to; d = P.addD(d, 1)) onLeave.add(d);
    absences = sm.absentDates.filter((d) => !onLeave.has(d) && d >= emp.start && (!emp.end || d <= emp.end)).length;
    if (company(s).deductAbsence && emp.type !== 'casual') unpaidDays += absences;
  }
  const line = run && run.lines ? run.lines.find((x) => x.empId === emp.id) : null;
  const loans = s.where('loans', (l) => l.empId === emp.id && l.approved && l.start <= ym).map((l) => { const st = loanStatus(s, l, ym); return st.balance > 0.005 ? { loanId: l.id, name: l.kind === 'advance' ? 'Salary advance recovery' : `Staff loan (${l.ref})`, amount: Math.min(l.instalment, st.balance), balance: st.balance, rate: l.rate } : null; }).filter(Boolean);
  const pr = company(s).prescribedRate;
  const fbt = r2(sum(loans, (l) => P.fbtFor(l.balance, l.rate || 0, pr === '' || pr == null ? null : +pr)));
  const svc = run && run.serviceCharge ? (run.serviceCharge.shares.find((x) => x.id === emp.id) || {}).amount || 0 : 0;
  return { period: ym, week, unpaidDays, halfPayDays, ot15, ot20, absences, daysWorked, serviceCharge: svc, oneOffEarnings: line?.oneOffEarnings || [], oneOffDeductions: line?.oneOffDeductions || [], loans: loans.map(({ loanId, name, amount }) => ({ loanId, name, amount })), fbt };
}
// absences are counted only up to the last day the clock records cover
export function attendanceUpTo(s, ym) { let m = ''; for (const a of s.all('attendance')) if (a.date.startsWith(ym) && a.date > m) m = a.date; return m || null; }
export function loanStatus(s, loan, beforeYm) {
  const paid = [];
  for (const run of s.where('payruns', (r) => r.status === 'paid' && (!beforeYm || r.period < beforeYm))) for (const ln of run.lines) for (const d of ln.slip.other) if (d.loanId === loan.id) paid.push({ period: run.period, amount: d.amount });
  return { ...P.loanState(loan, paid), paid };
}
function prevLine(s, empId, ym) { const r = s.where('payruns', (x) => x.period < ym && ['approved', 'paid'].includes(x.status)).sort((a, b) => (a.period < b.period ? 1 : -1))[0]; return r ? r.lines.find((l) => l.empId === empId) : null; }
export function computeLines(s, run) {
  const zone = company(s).zone; const co = policy(s); const urule = company(s).union;
  return active(s, run.period).map((e) => {
    const inp = inputsFor(s, e, run.period, run);
    const base = P.payslip(e, inp, s.setting('rules') || P.RULES, co);
    const u = P.unionDues(urule, e, base);
    const slip = u ? P.payslip(e, { ...inp, union: u }, s.setting('rules') || P.RULES, co) : base;
    const pl = prevLine(s, e.id, run.period); const prev = pl?.slip;
    const to = payTo(e); const changedPay = pl && pl.payTo && pl.payTo !== to ? `${pl.payTo} → ${to}` : '';
    const warns = P.warnings(e, slip, { zone, prev, isNew: !prev, changedPay });
    for (const c of P.carryStatus(e, s.all('leaves'), P.monthEnd(run.period), company(s).carryCutoff || '03-31')) {
      if (c.state === 'expired') warns.push({ level: 'warn', code: 'leaveexpired', msg: `${c.left} leave days from ${c.year} are past the 18 months allowed by s.28(4) (ended ${c.expires}): agree dates with the employee or record an approval on the Leave page` });
      else if (c.state === 'soon') warns.push({ level: 'warn', code: 'leavesoon', msg: `${c.left} leave days from ${c.year} must be taken by ${c.expires} (${c.daysLeft} days)` });
    }
    if (e.changedAfterCutoff && e.changedAfterCutoff.startsWith(run.period)) warns.push({ level: 'info', code: 'cutoff', msg: `Record changed on ${e.changedAfterCutoff}, after the cut-off on the ${company(s).cutoffDay || 20}th: check the change with the approver` });
    const old = run.lines?.find((l) => l.empId === e.id);
    return { empId: e.id, name: e.name, no: e.no, dept: e.dept, payMethod: e.payMethod, payTo: to, inp: { unpaidDays: inp.unpaidDays, halfPayDays: inp.halfPayDays, ot15: inp.ot15, ot20: inp.ot20, absences: inp.absences, daysWorked: inp.daysWorked }, oneOffEarnings: old?.oneOffEarnings || [], oneOffDeductions: old?.oneOffDeductions || [], slip, warns, payment: old?.payment || null };
  });
}

// ---------- pay runs ----------
export const runFor = (s, ym) => s.find('payruns', (r) => r.period === ym);
export function createRun(s, ym) {
  need(s, 'prepare', 'prepare a pay run');
  return s.tx(() => { if (runFor(s, ym)) throw new Error(`There is already a pay run for ${ym}.`); const r = s.insert('payruns', { period: ym, status: 'draft', created: today(s), createdBy: user(s).name, payDate: `${ym}-${String(Math.min(company(s).payDay || 27, P.monthDays(ym))).padStart(2, '0')}`, lines: [] }); s.update('payruns', r.id, { lines: computeLines(s, r) }); log(s, `Pay run ${ym} created`); return s.get('payruns', r.id); });
}
export function recompute(s, run) { if (run.status !== 'draft') throw new Error('Only a draft pay run can change. Send it back to draft first.'); return s.update('payruns', run.id, { lines: computeLines(s, s.get('payruns', run.id)) }); }
export function setOneOffs(s, run, empId, earnings, deductions) {
  need(s, 'prepare', 'change a pay run');
  return s.tx(() => { if (run.status !== 'draft') throw new Error('Only a draft pay run can change.'); const r = s.get('payruns', run.id); s.update('payruns', r.id, { lines: r.lines.map((l) => (l.empId === empId ? { ...l, oneOffEarnings: earnings, oneOffDeductions: deductions } : l)) }); recompute(s, s.get('payruns', r.id)); log(s, `One-off items changed for ${empName(s, empId)} in ${r.period}`); });
}
export const blocking = (run) => run.lines.flatMap((l) => l.warns.filter((w) => w.level === 'error').map((w) => ({ ...w, empId: l.empId, name: l.name })));
export function submitRun(s, run) {
  need(s, 'prepare', 'submit a pay run');
  return s.tx(() => { const r = recompute(s, run); const b = blocking(r); if (b.length) throw new Error(`${b.length} ${b.length === 1 ? 'issue stops' : 'issues stop'} this run: ${b[0].name}: ${b[0].msg}`); s.update('payruns', r.id, { status: 'submitted', submittedBy: user(s).name, submittedById: user(s).id, submittedAt: today(s) }); log(s, `Pay run ${r.period} submitted for approval`); return s.get('payruns', r.id); });
}
export function approveRun(s, run) {
  need(s, 'approve', 'approve a pay run');
  return s.tx(() => { if (run.status !== 'submitted') throw new Error('Only a submitted pay run can be approved.'); if (run.submittedById === user(s).id) throw new Error('The person who prepared a pay run cannot approve it.'); s.update('payruns', run.id, { status: 'approved', approvedBy: user(s).name, approvedAt: today(s) }); log(s, `Pay run ${run.period} approved`); return s.get('payruns', run.id); });
}
export function reopenRun(s, run, reason) {
  if (!(can(s, 'prepare') || can(s, 'approve'))) need(s, 'prepare', 'send a pay run back');
  return s.tx(() => { if (!['submitted', 'approved'].includes(run.status)) throw new Error('Only a submitted or approved run can go back to draft.'); if (run.lines.some((l) => l.payment && l.payment.status === 'paid')) throw new Error('Payments have gone out on this run; it cannot go back to draft.'); s.update('payruns', run.id, { status: 'draft', returned: reason || '', approvedBy: null, submittedBy: null }); log(s, `Pay run ${run.period} sent back to draft${reason ? `: ${reason}` : ''}`); return s.get('payruns', run.id); });
}
// simulated M-Pesa B2C: each line gets a receipt, except numbers flagged as not on M-Pesa
const code = (seed) => { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let out = 'S'; for (let i = 0; i < 9; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; out += A[h % A.length]; } return out; };
export function payMpesa(s, run) {
  need(s, 'pay', 'send payments');
  return s.tx(() => {
    if (run.status !== 'approved' && run.status !== 'paid') throw new Error('Approve the pay run before paying.');
    const r = s.get('payruns', run.id); let ok = 0, failed = 0;
    const lines = r.lines.map((l) => { if (l.payMethod !== 'mpesa' || (l.payment && l.payment.status === 'paid')) return l; const e = s.get('employees', l.empId); if (e.mpesaNotRegistered) { failed++; return { ...l, payment: { method: 'mpesa', status: 'failed', msg: 'The receiving number is not registered for M-Pesa', at: today(s) } }; } ok++; return { ...l, payment: { method: 'mpesa', status: 'paid', ref: code(`${r.period}${l.empId}${e.mpesa}`), to: e.mpesa, at: today(s) } }; });
    s.update('payruns', r.id, { lines }); log(s, `M-Pesa B2C batch for ${r.period}: ${ok} paid, ${failed} failed (demo)`); settle(s, s.get('payruns', r.id)); return { ok, failed };
  });
}
export function markBankPaid(s, run, ref) {
  need(s, 'pay', 'record bank payments');
  return s.tx(() => { const r = s.get('payruns', run.id); if (r.status !== 'approved' && r.status !== 'paid') throw new Error('Approve the pay run before paying.'); s.update('payruns', r.id, { lines: r.lines.map((l) => (l.payMethod === 'bank' && !(l.payment && l.payment.status === 'paid') ? { ...l, payment: { method: 'bank', status: 'paid', ref, at: today(s) } } : l)) }); log(s, `Bank file for ${r.period} recorded as paid, reference ${ref}`); settle(s, s.get('payruns', r.id)); });
}
export function retryLine(s, run, empId) { return s.tx(() => { const r = s.get('payruns', run.id); s.update('payruns', r.id, { lines: r.lines.map((l) => (l.empId === empId ? { ...l, payment: null } : l)) }); const e = s.get('employees', empId); if (e.payMethod === 'bank') { s.update('payruns', r.id, { lines: s.get('payruns', r.id).lines.map((l) => (l.empId === empId ? { ...l, payMethod: 'bank' } : l)) }); } return payMpesa(s, s.get('payruns', r.id)); }); }
function settle(s, run) {
  if (run.lines.every((l) => l.payment && l.payment.status === 'paid') && run.status !== 'paid') {
    s.update('payruns', run.id, { status: 'paid', paidAt: today(s) });
    const t = P.remittanceTotals(run.lines.map((l) => l.slip), policy(s));
    for (const [k, amt] of Object.entries(t)) if (amt > 0 && !s.find('remittances', (x) => x.period === run.period && x.kind === k)) s.insert('remittances', { period: run.period, kind: k, amount: amt, due: P.remitDue(k, run.period, run.payDate), paidAt: null, ref: '' });
    log(s, `Pay run ${run.period} fully paid; statutory remittances set up`);
  }
}
// record the P10 as filed on iTax, keeping what was filed for each employee (for the year-end P9 check)
export function fileP10(s, run, ack) {
  need(s, 'remit', 'record a filed return');
  if (!['approved', 'paid'].includes(run.status)) throw new Error('Approve the pay run first.');
  if (!/^[A-Z0-9-]{6,}$/i.test(String(ack || '').trim())) throw new Error('Enter the iTax acknowledgement number (at least 6 letters or digits).');
  return s.tx(() => { const rows = run.lines.filter((l) => P.onSheetB(l.slip)).map((l) => P.p10Snap(s.get('employees', l.empId), l.slip)); s.update('payruns', run.id, { p10: { status: 'filed', ack: String(ack).trim().toUpperCase(), on: today(s), by: user(s).name, rows } }); log(s, `P10 for ${run.period} recorded as filed, acknowledgement ${String(ack).trim().toUpperCase()}`); });
}
// P9 against filed P10s for one employee and year
export function p9Check(s, empId, y) {
  const runs = s.where('payruns', (r) => r.period.startsWith(y) && r.status === 'paid').sort((a, b) => (a.period < b.period ? -1 : 1));
  return P.p9vsP10(runs.map((r) => { const l = r.lines.find((x) => x.empId === empId && P.onSheetB(x.slip)); return { period: r.period, slip: l ? l.slip : null, filed: r.p10 ? { status: r.p10.status, row: r.p10.rows.find((x) => x.empId === empId) || null } : null }; })).filter((m) => m.state !== 'none');
}
export function markRemitted(s, rem, ref, date) { need(s, 'remit', 'record remittances'); return s.tx(() => { s.update('remittances', rem.id, { paidAt: date || today(s), ref }); log(s, `${P.REMIT[rem.kind].label} for ${rem.period} remitted, reference ${ref}`); }); }
export function overdue(rem, on) { if (rem.paidAt || rem.due >= on) return 0; const mi = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)); const months = Math.max(1, mi(on) - mi(rem.due) + (on.slice(8) > rem.due.slice(8) ? 1 : 0)); const rate = P.REMIT[rem.kind].rate; if (!rate) return 0; return rem.kind === 'PAYE' ? r2(rem.amount * 0.05 + rem.amount * 0.01 * months) : r2(rem.amount * rate * months); }

// ---------- service charge ----------
// the month's service charge collected is shared on the draft run: 10% kept for administration, the rest by points among eligible staff
export function setServiceCharge(s, run, pool) {
  need(s, 'prepare', 'share the service charge');
  return s.tx(() => { if (run.status !== 'draft') throw new Error('Only a draft pay run can change.'); const amt = +pool; if (!(amt >= 0)) throw new Error('Enter the service charge collected.');
    const staff = active(s, run.period).filter((e) => e.serviceCharge).map((e) => ({ id: e.id, points: e.serviceCharge }));
    const sc = amt ? P.shareServiceCharge(amt, staff) : null; s.update('payruns', run.id, { serviceCharge: sc }); recompute(s, s.get('payruns', run.id)); log(s, `Service charge for ${run.period}: ${amt.toFixed(2)} shared among ${staff.length} staff`); return sc; });
}
// ---------- reliefs declared by employees, applied by HR ----------
export function declareRelief(s, empId, kind, amount, ref) {
  const u = user(s); if (u.empId !== empId && !can(s, 'people')) { const e = new Error('Only the employee or HR can declare a relief.'); e.permission = true; throw e; }
  return s.tx(() => { if (!(+amount > 0)) throw new Error('Enter the monthly amount.'); if (!ref) throw new Error('Give the policy, loan or scheme reference.'); const e = s.get('employees', empId);
    s.update('employees', empId, { declared: [...(e.declared || []), { id: Date.now() % 1e9, kind, amount: +amount, ref, status: 'pending', on: today(s) }] }); log(s, `${e.name} declared ${kind} of ${amount}`); });
}
export function decideRelief(s, empId, declId, accept, note) {
  need(s, 'people', 'apply reliefs');
  return s.tx(() => { const e = s.get('employees', empId); const d = (e.declared || []).find((x) => x.id === declId); if (!d) throw new Error('Declaration not found.');
    const patch = { declared: e.declared.map((x) => (x.id === declId ? { ...x, status: accept ? 'applied' : 'rejected', note: note || '', by: user(s).name } : x)) };
    if (accept) { patch[d.kind] = d.amount; patch.docs = { ...(e.docs || {}), [d.kind]: d.ref }; }
    s.update('employees', empId, patch); log(s, `${d.kind} for ${e.name} ${accept ? 'applied' : 'rejected'}`); });
}
// simulated check of a disability exemption certificate (the real check is iTax's "TCC, exemption and excise licence checker")
export function verifyPwd(s, empId) { const e = s.get('employees', empId); if (!e.pwd || !e.pwd.cert) throw new Error('No certificate on file.'); const ok = /^PWD\/\d{4}\/\d{6}$/.test(e.pwd.cert) && e.pwd.expires >= today(s); s.update('employees', empId, { pwd: { ...e.pwd, checked: today(s), checkResult: ok ? 'Valid (demo check)' : 'Not valid or expired (demo check)' } }); log(s, `Exemption certificate checked for ${e.name}: ${ok ? 'valid' : 'not valid'}`); return ok; }
// ---------- leavers ----------
// final dues go onto the leaver's line in the draft run as one-off earnings (leave pay, notice in lieu; severance to Sheet C)
export function addFinalDues(s, run, empId, opts) {
  need(s, 'prepare', 'add final dues');
  const e = s.get('employees', empId); const fd = P.finalDues(e, { ...opts, lastDay: e.end || P.monthEnd(run.period) });
  const line = run.lines.find((l) => l.empId === empId); if (!line) throw new Error('This employee is not on the run.');
  setOneOffs(s, run, empId, [...line.oneOffEarnings.filter((x) => !['LEAVEPAY', 'NOTICE', 'SEVER'].includes(x.code)), ...fd.lines.map(({ code, name, amount }) => ({ code, name, amount }))], line.oneOffDeductions);
  return fd;
}

// ---------- leave ----------
// record the employer's approval to carry days past 18 months (s.28(4) "unless with approval"), or clear it
export function approveCarry(s, empId, year, note) {
  need(s, 'leave-all', 'approve carried leave');
  if (!String(note || '').trim()) throw new Error('Say what was agreed and until when.');
  const e = s.get('employees', empId); const list = P.carryEntries(e, today(s).slice(0, 4));
  if (!list.some((c) => c.year === year)) throw new Error(`No days carried from ${year}.`);
  return s.tx(() => { s.update('employees', empId, { leaveCarry: list.map((c) => (c.year === year ? { ...c, approval: { by: user(s).name, on: today(s), note: String(note).trim() } } : c)) }); log(s, `Carried leave from ${year} approved for ${e.name}: ${note}`); });
}
export function requestLeave(s, { empId, type, from, to, reason }) {
  return s.tx(() => {
    const e = s.get('employees', empId); if (!e) throw new Error('Choose an employee.');
    if (!from || !to || to < from) throw new Error('Check the dates: the last day must be on or after the first.');
    const days = P.leaveDays(type, from, to, company(s).week || 6);
    if (!days) throw new Error('Those dates hold no working days.');
    if (type === 'annual') { const b = P.annualBalance(e, s.all('leaves'), from); if (days > b.balance + 0.001) throw new Error(`Only ${b.balance} annual leave days available; ${days} requested.`); }
    if (s.find('leaves', (l) => l.empId === empId && ['pending', 'approved'].includes(l.status) && l.from <= to && l.to >= from)) throw new Error('These dates overlap leave already booked.');
    const l = s.insert('leaves', { empId, type, from, to, days, reason: reason || '', status: 'pending', requested: today(s), requestedBy: user(s).name });
    log(s, `${P.LEAVE_TYPES[type].label} requested for ${e.name}: ${days} days from ${from}`); return l;
  });
}
export function canDecide(s, leave) { const u = user(s); const e = s.get('employees', leave.empId); if (u.empId === leave.empId) return false; if (can(s, 'leave-all')) return true; return can(s, 'leave-team') && e.managerId === u.empId; }
export function decideLeave(s, leave, approve, note) { if (!canDecide(s, leave)) { const e = new Error('You cannot decide this request: it goes to the employee\'s line manager or HR.'); e.permission = true; throw e; } return s.tx(() => { s.update('leaves', leave.id, { status: approve ? 'approved' : 'declined', decidedBy: user(s).name, decided: today(s), note: note || '' }); log(s, `Leave for ${empName(s, leave.empId)} ${approve ? 'approved' : 'declined'}`); }); }

// ---------- attendance ----------
export function importAttendance(s, rows) {
  need(s, 'attendance', 'import attendance');
  return s.tx(() => {
    const out = { added: 0, unknown: [], bad: [], months: new Set(), staff: new Set() };
    const clean = [];
    for (const r of rows) { const e = s.find('employees', (x) => x.no.toLowerCase() === String(r.staffNo).toLowerCase()); if (!e) { out.unknown.push(r); continue; } if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !/^\d{1,2}:\d{2}$/.test(r.in) || !/^\d{1,2}:\d{2}$/.test(r.out)) { out.bad.push(r); continue; } clean.push({ ...r, empId: e.id }); out.months.add(r.date.slice(0, 7)); out.staff.add(e.id); }
    for (const m of out.months) for (const id of out.staff) for (const a of s.where('attendance', (x) => x.empId === id && x.date.startsWith(m))) s.remove('attendance', a.id);
    for (const r of clean) { s.insert('attendance', { empId: r.empId, date: r.date, in: r.in.padStart(5, '0'), out: r.out.padStart(5, '0') }); out.added++; }
    log(s, `Attendance imported: ${out.added} records`);
    return { ...out, months: [...out.months], staff: [...out.staff] };
  });
}

// ---------- loans ----------
export function addLoan(s, v) { need(s, 'loans', 'add loans'); return s.tx(() => { const n = s.all('loans').length + 1; const l = s.insert('loans', { ...v, ref: `${v.kind === 'advance' ? 'ADV' : 'LN'}-${String(n).padStart(3, '0')}`, approved: true, created: today(s) }); log(s, `${v.kind === 'advance' ? 'Salary advance' : 'Staff loan'} of ${v.principal} for ${empName(s, v.empId)}`); return l; }); }

// ---------- sample company (fictional) ----------
const STAFF = [
  // no, name, gender, dept, title, grade, basic, house, transport, pay, tracksTime, extra
  ['MRL-001', 'Joseph Ndegwa', 'M', 'Management', 'General manager', null, 285000, 0, 0, 'bank', false, { housed: true, insurancePremium: 12000, pension: 15000, docs: { insurancePremium: 'Policy LA-2209-1187', pension: 'Scheme member 40417' }, benefits: {} }],
  ['MRL-002', 'Mercy Akinyi', 'F', 'Finance and admin', 'HR and payroll officer', null, 78000, 0, 6000, 'bank', false, { insurancePremium: 3500, docs: { insurancePremium: 'Policy ED-5531-0042' } }],
  ['MRL-003', 'Daniel Kiprotich', 'M', 'Finance and admin', 'Accountant', null, 92000, 0, 6000, 'bank', false, { studentLoan: 4200, mortgageInterest: 18000, docs: { mortgageInterest: 'Mortgage certificate HF-77120' } }],
  ['MRL-004', 'Faith Chebet', 'F', 'Finance and admin', 'Cashier', 'cashier', 41000, 6200, 3000, 'bank', false, {}],
  ['MRL-005', 'Esther Wairimu', 'F', 'Housekeeping', 'Head of housekeeping', null, 58000, 0, 4000, 'bank', false, {}],
  ['MRL-006', 'Brian Otieno', 'M', 'Food and beverage', 'Waiter', 'cookWaiter', 19800, 2600, 2000, 'mpesa', true, { mpesa: '0700 000 214' }],
  ['MRL-007', 'Agnes Nyambura', 'F', 'Housekeeping', 'Room attendant', 'labourer', 17200, 2600, 1500, 'mpesa', true, { mpesa: '0700 000 337' }],
  ['MRL-008', 'Peter Mwangi', 'M', 'Housekeeping', 'Room attendant', 'labourer', 17200, 2600, 1500, 'mpesa', true, { mpesa: '0700 000 452' }],
  ['MRL-009', 'Lucy Njeri', 'F', 'Housekeeping', 'Laundry operator', 'laundryClerk', 22000, 3300, 1500, 'mpesa', true, { mpesa: '0700 000 518' }],
  ['MRL-010', 'Samuel Kibet', 'M', 'Security', 'Night guard', 'watchman', 20500, 3100, 0, 'mpesa', true, { mpesa: '0700 000 609', nightWorker: true }],
  ['MRL-011', 'Hassan Abdi', 'M', 'Security', 'Night guard', 'watchman', 20500, 3100, 0, 'mpesa', true, { mpesa: '0700 000 671', nightWorker: true }],
  ['MRL-012', 'Grace Atieno', 'F', 'Front office', 'Front office manager', null, 72000, 0, 5000, 'bank', false, {}],
  ['MRL-013', 'Kevin Omondi', 'M', 'Front office', 'Receptionist', 'clerkReceptionist', 34000, 5100, 3000, 'bank', false, { pwd: { cert: 'PWD/2022/004417', issued: '2022-02-15', expires: '2027-02-14' } }],
  ['MRL-014', 'Purity Wanjiku', 'F', 'Front office', 'Receptionist', 'clerkReceptionist', 34000, 5100, 3000, 'mpesa', false, { mpesa: '0700 000 745' }],
  ['MRL-015', 'Charles Mutua', 'M', 'Kitchen', 'Head chef', null, 115000, 0, 6000, 'bank', false, { insurancePremium: 4000 }],
  ['MRL-016', 'Ruth Moraa', 'F', 'Kitchen', 'Sous chef', null, 62000, 0, 4000, 'bank', true, {}],
  ['MRL-017', 'John Kamau', 'M', 'Kitchen', 'Cook', 'cookWaiter', 31000, 4700, 2000, 'mpesa', true, { mpesa: '0700 000 803' }],
  ['MRL-018', 'Mary Achieng', 'F', 'Kitchen', 'Cook', 'cookWaiter', 31000, 4700, 2000, 'mpesa', true, { mpesa: '0700 000 866' }],
  ['MRL-019', 'Isaac Langat', 'M', 'Kitchen', 'Kitchen steward', 'labourer', 17000, 2600, 1500, 'mpesa', true, { mpesa: '0700 000 912', mpesaNotRegistered: true }],
  ['MRL-020', 'Dorcas Mueni', 'F', 'Food and beverage', 'Restaurant supervisor', null, 46000, 6900, 3000, 'bank', false, {}],
  ['MRL-021', 'Felix Ouma', 'M', 'Food and beverage', 'Barman', 'cookWaiter', 23500, 3500, 2000, 'mpesa', true, { mpesa: '0700 000 958' }],
  ['MRL-022', 'Naomi Jepkosgei', 'F', 'Food and beverage', 'Waitress', 'cookWaiter', 19800, 2600, 2000, 'mpesa', true, { mpesa: '0700 000 263' }],
  ['MRL-023', 'Michael Njoroge', 'M', 'Maintenance', 'Maintenance technician', 'artisan3', 36500, 5500, 3000, 'bank', true, {}],
  ['MRL-024', 'Tom Wekesa', 'M', 'Maintenance', 'Driver', 'driverLight', 27500, 4100, 0, 'mpesa', true, { mpesa: '0700 000 384' }],
  ['MRL-025', 'Zawadi Hamisi', 'F', 'Maintenance', 'Gardener', 'labourer', 17000, 2600, 1000, 'mpesa', true, { mpesa: '0700 000 427' }],
  ['MRL-026', 'Victor Simiyu', 'M', 'Front office', 'Guest relations officer', 'clerkReceptionist', 38000, 5700, 3000, 'bank', false, { kraPinPending: true }],
];
// sort code = two-digit bank code + three-digit branch code
const BANKS = [['KCB Bank', '01', '190', 'Naivasha'], ['Equity Bank', '68', '020', 'Naivasha'], ['Co-operative Bank', '11', '015', 'Naivasha']];
// casual and secondary staff added in late 2026: daily-paid casuals for the festive season, and a part-time spa therapist whose main job is elsewhere
const EXTRA = [
  { no: 'MRL-028', name: 'Wycliffe Barasa', gender: 'M', dept: 'Kitchen', title: 'Kitchen hand (casual)', type: 'casual', dailyRate: 900, start: '2026-12-14', mpesa: '0700 000 531' },
  { no: 'MRL-029', name: 'Rehema Wanza', gender: 'F', dept: 'Food and beverage', title: 'Events waitress (casual)', type: 'casual', dailyRate: 950, start: '2026-12-18', mpesa: '0700 000 642' },
  { no: 'MRL-030', name: 'Collins Okoth', gender: 'M', dept: 'Maintenance', title: 'Casual labourer', type: 'casual', dailyRate: 850, start: '2026-11-16', mpesa: '0700 000 753' },
];
export function seed(s) {
  s.setting('company', { name: 'Mvule Ridge Lodge Ltd', short: 'Mvule Ridge Lodge', pin: 'P052317764R', nssfNo: '2048813', shifCode: 'SHA-EMP-0091827', town: 'Naivasha', zone: 'municipal', week: 6, payDay: 27, cutoffDay: 20, deductAbsence: true, prescribedRate: '', bank: 'KCB Bank, Naivasha branch', bankSort: '01190', otherRail: 'EFT',
    levyBase: 'regular', secondaryRate: 0.30, contractOut: '', svcRegular: true, union: { union: 'Hotel workers\' union', pct: 0.02, base: 'basic', min: 200, demo: true } });
  s.setting('rules', P.RULES);
  const depts = [...new Set(STAFF.map((x) => x[3]))];
  for (const d of depts) s.insert('departments', { name: d });
  const ids = {};
  STAFF.forEach(([no, name, g, dept, title, grade, basic, house, transport, pay, tracks, extra], i) => {
    const b = BANKS[i % BANKS.length];
    const start = ['2019-03-01', '2021-06-14', '2022-01-10', '2023-08-01', '2020-11-02'][i % 5];
    const e = s.insert('employees', {
      no, name, gender: g, dept, title, grade, basic, allowances: [{ name: 'House allowance', amount: house }, { name: 'Transport allowance', amount: transport }].filter((a) => a.amount),
      deductions: i % 3 === 0 ? [{ code: 'SACCO', name: 'Ridgeview Staff SACCO', payee: 'Ridgeview Staff SACCO', amount: 2000 + (i % 4) * 500 }] : i % 4 === 1 ? [{ code: 'WELFARE', name: 'Staff welfare', payee: 'Staff welfare committee', amount: 300 }] : [],
      pension: 0, insurancePremium: 0, mortgageInterest: 0, prmf: 0, studentLoan: 0, type: 'primary', secondary: false, housed: false, nonResident: false,
      benefits: { meals: 4500 }, union: grade ? (no === 'MRL-019' ? 'agency' : 'member') : '', serviceCharge: tracks || grade ? (/(supervisor|chef)/i.test(title) ? 2 : 1) : 0,
      idNo: String(23000000 + i * 381763 % 9000000), kraPin: `A00${String(4100000 + i * 73319).slice(0, 7)}${'BCDFGHJKLMNPQRSTVWXYZ'[i % 21]}`, nssfNo: String(2009000000 + i * 31751), shifNo: `CR${String(5550000 + i * 8123)}`,
      phone: `07•• ••• ${String(110 + i * 37).slice(-3)}`, email: `${name.split(' ')[0].toLowerCase()}@mvuleridge.example`,
      contract: i === 25 ? 'fixed' : 'permanent', start: i === 25 ? '2026-10-12' : start, end: i === 25 ? '2027-04-11' : null,
      payMethod: pay, mpesa: extra.mpesa || '', bank: pay === 'bank' ? { name: b[0], code: b[1], branch: b[2], branchName: b[3], sortCode: b[1] + b[2], account: `0${String(1102000000 + i * 7919).slice(0, 10)}` } : null,
      tracksTime: tracks, leaveCarry: [[{ year: 2025, days: 4 }], [{ year: 2025, days: 7 }], [{ year: 2025, days: 10 }], [{ year: 2025, days: 2 }], [], [{ year: 2025, days: 6 }]][i % 6], managerId: null, status: 'active', ...extra,
    });
    ids[no] = e.id;
  });
  EXTRA.forEach((x, k) => { const e = s.insert('employees', { ...x, grade: null, basic: 0, allowances: [], deductions: [], pension: 0, insurancePremium: 0, mortgageInterest: 0, prmf: 0, studentLoan: 0, secondary: false, housed: false, nonResident: false, benefits: {}, union: '', serviceCharge: 0,
    idNo: String(31200000 + k * 517771), kraPin: `A01${String(5200000 + k * 91283).slice(0, 7)}${'KMPRT'[k]}`, nssfNo: String(2010500000 + k * 4411), shifNo: `CR${String(6120000 + k * 7717)}`, phone: `07•• ••• ${String(512 + k * 41).slice(-3)}`, email: '',
    contract: 'casual', end: null, payMethod: 'mpesa', bank: null, tracksTime: true, leaveCarried: 0, managerId: null, status: 'active' }); ids[x.no] = e.id; });
  { const e = s.insert('employees', { no: 'MRL-031', name: 'Lilian Wangari', gender: 'F', dept: 'Spa and wellness', title: 'Spa therapist (part-time)', grade: null, basic: 24000, allowances: [], deductions: [], pension: 0, insurancePremium: 0, mortgageInterest: 0, prmf: 0, studentLoan: 0,
    type: 'secondary', secondary: true, housed: false, nonResident: false, benefits: {}, union: '', serviceCharge: 0, idNo: '27740551', kraPin: 'A007731904Q', nssfNo: '2009440183', shifNo: 'CR5904417', phone: '07•• ••• 748', email: 'lilian@mvuleridge.example',
    contract: 'part-time', start: '2026-07-01', end: null, payMethod: 'bank', mpesa: '', bank: { name: 'Equity Bank', code: '68', branch: '020', branchName: 'Naivasha', sortCode: '68020', account: '0680274419031' }, tracksTime: false, leaveCarried: 0, managerId: null, status: 'active' });
    ids['MRL-031'] = e.id; s.insert('departments', { name: 'Spa and wellness' }); }
  // line managers
  const mgr = { Housekeeping: 'MRL-005', Kitchen: 'MRL-015', 'Front office': 'MRL-012', 'Food and beverage': 'MRL-020', 'Finance and admin': 'MRL-001', Security: 'MRL-012', Maintenance: 'MRL-001', Management: null };
  for (const e of s.all('employees')) { const m = mgr[e.dept]; if (m && ids[m] !== e.id) s.update('employees', e.id, { managerId: ids[m] }); else if (e.no !== 'MRL-001') s.update('employees', e.id, { managerId: ids['MRL-001'] }); }
  // a leaver in September
  s.insert('employees', { ...s.get('employees', ids['MRL-022']), id: undefined, no: 'MRL-027', name: 'Moses Kiplagat', gender: 'M', title: 'Waiter', start: '2024-02-05', end: '2026-09-15', status: 'left', mpesa: '0700 000 190', kraPin: 'A004922713K', idNo: '29811347', nssfNo: '2009871240', shifNo: 'CR5719904' });
  // users
  const U = (name, role, empNo, title) => s.insert('users', { name, role, empId: empNo ? ids[empNo] : null, title });
  U('Mercy Akinyi', 'hr', 'MRL-002', 'HR and payroll officer'); U('Joseph Ndegwa', 'owner', 'MRL-001', 'General manager and director'); U('Esther Wairimu', 'manager', 'MRL-005', 'Head of housekeeping'); U('Agnes Nyambura', 'employee', 'MRL-007', 'Room attendant');
  s.setting('user', 1);
  // leave history
  const L = (no, type, from, to, status = 'approved') => { const e = s.get('employees', ids[no]); s.insert('leaves', { empId: e.id, type, from, to, days: P.leaveDays(type, from, to, 6), reason: '', status, requested: P.addD(from, -10), requestedBy: e.name, decidedBy: status === 'pending' ? null : 'Joseph Ndegwa', decided: status === 'pending' ? null : P.addD(from, -8) }); };
  L('MRL-007', 'annual', '2026-04-13', '2026-04-24'); L('MRL-013', 'annual', '2026-08-03', '2026-08-14'); L('MRL-018', 'maternity', '2026-06-01', '2026-08-29'); L('MRL-017', 'paternity', '2026-07-06', '2026-07-19');
  L('MRL-008', 'sick', '2026-03-09', '2026-03-13'); L('MRL-008', 'sick', '2026-11-16', '2026-11-25'); L('MRL-021', 'unpaid', '2026-10-05', '2026-10-07'); L('MRL-016', 'annual', '2026-09-21', '2026-09-30'); L('MRL-012', 'annual', '2026-12-14', '2026-12-18');
  L('MRL-009', 'annual', '2027-01-05', '2027-01-09', 'pending'); L('MRL-022', 'annual', '2027-01-11', '2027-01-16', 'pending'); L('MRL-025', 'compassionate', '2026-12-29', '2026-12-31', 'pending');
  // loans
  s.insert('loans', { empId: ids['MRL-017'], kind: 'loan', principal: 60000, rate: 0, instalment: 5000, start: '2026-06', ref: 'LN-001', approved: true, created: '2026-05-20', purpose: 'School fees' });
  s.insert('loans', { empId: ids['MRL-023'], kind: 'loan', principal: 90000, rate: 5, instalment: 7500, start: '2026-09', ref: 'LN-002', approved: true, created: '2026-08-25', purpose: 'Motorcycle' });
  s.insert('loans', { empId: ids['MRL-010'], kind: 'advance', principal: 8000, rate: 0, instalment: 8000, start: '2026-11', ref: 'ADV-003', approved: true, created: '2026-11-12', purpose: 'Medical bill' });
  // November attendance for time-tracked staff (kitchen and security work Sundays and long weeks)
  const tracked = s.where('employees', (e) => e.tracksTime && e.status === 'active');
  for (const e of tracked) {
    for (let d = '2026-11-01'; d <= '2026-11-30'; d = P.addD(d, 1)) {
      const k = (Number(d.slice(8)) + e.id) % 9; const sunday = P.dow(d) === 0;
      if (sunday && !(e.dept === 'Kitchen' || e.dept === 'Security') ) continue;
      if (sunday && (Math.floor(Number(d.slice(8)) / 7) + e.id) % 2) continue;
      if (!sunday && k === 4 && e.no === 'MRL-025') continue; // one absence a week or so
      if (d < e.start) continue;
      if (s.find('leaves', (l) => l.empId === e.id && l.status === 'approved' && l.from <= d && l.to >= d)) continue;
      const night = e.dept === 'Security'; const long = e.dept === 'Kitchen' && k < 3;
      s.insert('attendance', { empId: e.id, date: d, in: night ? '18:00' : '07:00', out: night ? '06:00' : long ? '18:30' : '16:00' });
    }
  }
  // December clock records for the casuals (up to Christmas Eve)
  for (const no of ['MRL-028', 'MRL-029', 'MRL-030']) { const e = s.get('employees', ids[no]); for (let d = '2026-12-01'; d <= '2026-12-24'; d = P.addD(d, 1)) if (d >= e.start && P.dow(d) !== 0) s.insert('attendance', { empId: e.id, date: d, in: '07:00', out: '16:00' }); }
  // paid runs January to November, each approved, paid and remitted
  for (let m = 1; m <= 11; m++) {
    const ym = `2026-${String(m).padStart(2, '0')}`;
    s.quiet(() => s.setting('user', 1));
    const r = s.insert('payruns', { period: ym, status: 'draft', created: `${ym}-22`, createdBy: 'Mercy Akinyi', payDate: `${ym}-${m === 2 ? 27 : 27}`, lines: [] });
    s.update('payruns', r.id, { lines: computeLines(s, s.get('payruns', r.id)) });
    const lines = s.get('payruns', r.id).lines.map((l) => { const e = s.get('employees', l.empId); return { ...l, payment: { method: l.payMethod, status: 'paid', ref: l.payMethod === 'mpesa' ? code(`${ym}${l.empId}`) : `KCB-EFT-${ym.replace('-', '')}-${String(r.id).padStart(3, '0')}`, to: l.payMethod === 'mpesa' ? e.mpesa : e.bank?.account, at: `${ym}-27` } }; });
    s.update('payruns', r.id, { lines, status: 'paid', submittedBy: 'Mercy Akinyi', submittedById: 1, submittedAt: `${ym}-23`, approvedBy: 'Joseph Ndegwa', approvedAt: `${ym}-24`, paidAt: `${ym}-27` });
    const t = P.remittanceTotals(lines.map((l) => l.slip), policy(s));
    for (const [k, amt] of Object.entries(t)) if (amt > 0) { const due = P.remitDue(k, ym, `${ym}-27`); const late = ym === '2026-11' && k === 'HELB'; s.insert('remittances', { period: ym, kind: k, amount: amt, due, paidAt: late ? null : P.addD(due, -2 - (m % 3)), ref: late ? '' : `${k}-${ym.replace('-', '')}-${String(1000 + m * 17 + k.length)}` }); }
  }
  // carried leave from 2024: the driver has 5 days past the 18 months (ended 30 June 2026); a chef's 3 days were approved in writing
  { const g = s.get('employees', ids['MRL-024']); s.update('employees', g.id, { leaveCarry: [{ year: 2024, days: 5 }, ...(g.leaveCarry || [])] }); }
  { const c = s.get('employees', ids['MRL-015']); s.update('employees', c.id, { leaveCarry: [{ year: 2024, days: 3, approval: { by: 'Joseph Ndegwa', on: '2026-06-12', note: 'Kitchen refit: to be taken by 31 January 2027, agreed with the chef' } }, ...(c.leaveCarry || [])] }); }
  // P10s filed for January to November. August's was keyed in by hand before an overtime correction and never amended, so one employee differs.
  for (const r of s.where('payruns', (x) => x.status === 'paid')) {
    const rows = r.lines.filter((l) => P.onSheetB(l.slip)).map((l) => P.p10Snap(s.get('employees', l.empId), l.slip));
    if (r.period === '2026-08') { const k = rows.findIndex((x) => x.empId === ids['MRL-016']); if (k >= 0) rows[k] = { ...rows[k], gross: r2(rows[k].gross - 4200), taxable: r2(rows[k].taxable - 4200), paye: r2(rows[k].paye - 1260) }; }
    s.update('payruns', r.id, { p10: { status: 'filed', ack: `KRA${r.period.replace('-', '')}${String(70311 + r.id * 37).slice(-5)}`, on: P.addD(P.remitDue('PAYE', r.period), -3), by: 'Mercy Akinyi', rows } });
  }
  // December story: the new guest relations officer's KRA PIN has not been captured yet, and the kitchen steward changed his M-Pesa line
  s.update('employees', ids['MRL-026'], { kraPin: '' });
  s.setting('user', 1);
}
