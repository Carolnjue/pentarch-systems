/* Pentarch SACCO — engine: general ledger (SASRA Form 2F/2G layout), loan products and appraisal (deposit multiple,
   guarantors, two-thirds pay rule), schedules, check-off reconciliation, interest accrual with interest in suspense,
   SASRA classification and provisioning, interest on deposits and dividends with WHT and statutory reserve,
   prudential ratios, member exit. by Pentarch Systems */
(function (root) {
  'use strict';
  const E = {};
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f = (x) => x) => r2(a.reduce((s, x) => s + (Number(f(x)) || 0), 0));
  E.r2 = r2; E.sum = sum; const DAY = 864e5;
  E.period = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  E.pStart = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m - 1, 1).getTime(); };
  E.pEnd = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m, 1).getTime() - 1; };
  E.pAdd = (p, n) => { const [y, m] = p.split('-').map(Number); return E.period(new Date(y, m - 1 + n, 1).getTime()); };
  E.pLabel = (p) => { const [y, m] = p.split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y; };
  const DAYC = '123456789ABCDEFGHIJKLMNOPQRSTUV';
  E.mpesaCode = (t, rnd = Math.random) => { const d = new Date(t); const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = String.fromCharCode(84 + (d.getFullYear() - 2025)) + 'ABCDEFGHIJKL'[d.getMonth()] + DAYC[d.getDate() - 1]; for (let i = 0; i < 7; i++) s += A[Math.floor(rnd() * A.length)]; return s; };

  /* ---------- chart of accounts: codes map to SASRA Form 2G (financial position) and 2F (comprehensive income) lines ---------- */
  E.COA = [
    ['1010', 'Cash in hand', 'A', '1.1'], ['1020', 'Cash at bank', 'A', '1.2'], ['1030', 'M-Pesa paybill', 'A', '1.2'],
    ['1100', 'Government securities (Treasury bills)', 'A', '3.1'], ['1110', 'Placements with banks', 'A', '3.2'],
    ['1200', 'Gross loan portfolio', 'A', '4.1'], ['1210', 'Allowance for loan loss', 'A', '4.2'], ['1220', 'Interest receivable on loans', 'A', '2'],
    ['1300', 'Check-off receivable from employers', 'A', '5'], ['1400', 'Property and equipment', 'A', '6.2'],
    ['2000', 'Non-withdrawable deposits (BOSA)', 'L', '7'], ['2010', 'FOSA savings accounts', 'L', '8.5'], ['2100', 'Interest in suspense', 'L', '8.5'],
    ['2200', 'Interest on deposits payable', 'L', '8.5'], ['2210', 'Dividends payable', 'L', '8.2'], ['2300', 'Withholding tax payable', 'L', '8.1'], ['2310', 'Excise duty payable', 'L', '8.1'], ['2400', 'Loan insurance premiums payable', 'L', '8.5'],
    ['3000', 'Share capital', 'Q', '9'], ['3100', 'Statutory reserve', 'Q', '12.1'], ['3200', 'Retained earnings', 'Q', '11.1'],
    ['4000', 'Interest on loan portfolio', 'I', '2.1'], ['4010', 'Fees and commission on loan portfolio', 'I', '2.2'], ['4100', 'Income from government securities and placements', 'I', '3.1'], ['4200', 'Entrance fees and other income', 'I', '9.1'],
    ['5000', 'Interest expense on deposits', 'X', '4.2'], ['5100', 'Provision for loan losses', 'X', '6.1'], ['5200', 'Personnel expenses', 'X', '7.1'], ['5300', 'Governance expenses', 'X', '7.2'], ['5400', 'Administrative expenses', 'X', '7.5'], ['5500', 'Depreciation', 'X', '7.4'],
  ];
  E.accName = (c) => (E.COA.find((a) => a[0] === c) || [c, c])[1];
  E.post = (d, je) => { je.lines.forEach((l) => { if ((l.cr || 0) < 0) { l.dr = (l.dr || 0) - l.cr; l.cr = 0; } if ((l.dr || 0) < 0) { l.cr = (l.cr || 0) - l.dr; l.dr = 0; } }); const dr = sum(je.lines, (l) => l.dr || 0), cr = sum(je.lines, (l) => l.cr || 0); if (Math.abs(dr - cr) > 0.004) throw new Error(`Journal ${je.ref || ''} does not balance (${dr} vs ${cr})`); je.lines = je.lines.filter((l) => (l.dr || 0) + (l.cr || 0) > 0.0001); je.id = je.id || 'j' + d.journal.length.toString(36) + Math.random().toString(36).slice(2, 5); d.journal.push(je); return je; };
  E.bal = (d, code, f = () => true, upTo = Infinity, from = -Infinity) => { let s = 0; for (const j of d.journal) { if (j.t > upTo || j.t < from) continue; for (const l of j.lines) if (l.a === code && f(l, j)) s += (l.dr || 0) - (l.cr || 0); } return r2(s); };
  E.trialBalance = (d, upTo = Infinity) => { const rows = E.COA.map(([code, name, type]) => { const b = E.bal(d, code, undefined, upTo); return { code, name, type, dr: b > 0 ? b : 0, cr: b < 0 ? -b : 0 }; }).filter((r) => r.dr || r.cr); return { rows, dr: sum(rows, (r) => r.dr), cr: sum(rows, (r) => r.cr) }; };

  /* ---------- member balances ---------- */
  E.shares = (d, m, upTo) => -E.bal(d, '3000', (l) => l.m === m, upTo);
  E.deposits = (d, m, upTo) => -E.bal(d, '2000', (l) => l.m === m, upTo);
  E.fosa = (d, m, upTo) => -E.bal(d, '2010', (l) => l.m === m, upTo);
  E.loanPrincipal = (d, id, upTo) => E.bal(d, '1200', (l) => l.loan === id, upTo);
  E.loanInterestDue = (d, id, upTo) => E.bal(d, '1220', (l) => l.loan === id, upTo);
  E.suspense = (d, id, upTo) => -E.bal(d, '2100', (l) => l.loan === id, upTo);
  E.activeLoans = (d, m) => d.loans.filter((l) => l.member === m && l.status === 'active');
  E.guaranteeExposure = (d, m, excl) => sum(d.loans.filter((l) => l.id !== excl && ['applied', 'appraised', 'approved', 'active'].includes(l.status)).flatMap((l) => l.guarantors.filter((g) => g.m === m && g.status !== 'declined').map((g) => (l.status === 'active' ? r2((g.amount * E.loanPrincipal(d, l.id)) / l.amount) : g.amount))));
  E.freeDeposits = (d, m, excl) => { const dep = E.deposits(d, m); const own = sum(E.activeLoans(d, m), (l) => E.loanPrincipal(d, l.id)); return r2(Math.max(0, dep - E.guaranteeExposure(d, m, excl) - Math.min(dep, own))); };

  /* ---------- schedules (annual rates) ---------- */
  E.schedule = (P, months, method, ratePA, start) => {
    const out = []; const r = ratePA / 100 / 12; let bal = P; const due = (n) => { const d = new Date(start); return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28), 12).getTime(); };
    if (method === 'reducing') { const pmt = r ? (P * r) / (1 - Math.pow(1 + r, -months)) : P / months; for (let n = 1; n <= months; n++) { const i = r2(bal * r); let p = r2(pmt - i); if (n === months) p = r2(bal); bal = r2(bal - p); out.push({ n, due: due(n), principal: p, interest: i, paidP: 0, paidI: 0, accrued: false }); } }
    else { const totalI = r2(P * (ratePA / 100) * (months / 12)); const pp = r2(P / months), ii = r2(totalI / months); for (let n = 1; n <= months; n++) out.push({ n, due: due(n), principal: n === months ? r2(P - pp * (months - 1)) : pp, interest: n === months ? r2(totalI - ii * (months - 1)) : ii, paidP: 0, paidI: 0, accrued: false }); }
    return out;
  };
  E.instalment = (ln) => (ln.schedule && ln.schedule[0] ? r2(ln.schedule[0].principal + ln.schedule[0].interest) : 0);

  /* ---------- appraisal ---------- */
  E.charges = (d, prod, amount) => { const fee = prod.feeFlat ? prod.feeFlat : r2((amount * (prod.feePct || 0)) / 100); const excise = r2((fee * d.settings.exciseRate) / 100); const ins = r2((amount * (prod.insurancePct || 0)) / 100); return { fee, excise, ins, total: r2(fee + excise + ins), net: r2(amount - fee - excise - ins) }; };
  E.appraise = (d, m, prodId, amount, months, guarantors = [], now = Date.now(), excl) => {
    const mb = d.members.find((x) => x.id === m); const prod = d.products.find((p) => p.id === prodId); const s = d.settings;
    const dep = E.deposits(d, m); const outstanding = sum(E.activeLoans(d, m), (l) => E.loanPrincipal(d, l.id)); const limit = prod.instant ? Math.min(prod.maxAmount, r2(E.freeDeposits(d, m) * 0.5)) : r2(Math.max(0, dep * prod.multiple - outstanding));
    const free = E.freeDeposits(d, m); const cover = prod.instant ? 0 : r2(Math.max(0, amount - free)); const pledged = sum(guarantors, (g) => g.amount);
    const gBad = guarantors.filter((g) => g.m === m || g.amount > E.freeDeposits(d, g.m, excl) + 0.01).map((g) => g.m); const gRule = guarantors.map((g) => [g.m, E.guarantorIssue(d, g.m, excl)]).filter((x) => x[1]);
    const sch = E.schedule(amount, months, prod.method, prod.rate, now); const inst = sch.length ? r2(sch[0].principal + sch[0].interest) : 0;
    const existingInst = sum(E.activeLoans(d, m), (l) => E.instalment(l));
    const months2 = Math.floor((now - mb.joined) / (30.4 * DAY));
    const pay = mb.basicPay ? { basic: mb.basicPay, deductions: mb.otherDeductions || 0, sacco: r2((mb.monthlyDeposit || s.minDeposit) + existingInst), newInst: inst } : null;
    if (pay) { pay.total = r2(pay.deductions + pay.sacco + pay.newInst); pay.cap = r2((pay.basic * 2) / 3); pay.takeHome = r2(pay.basic - pay.total); pay.ok = pay.total <= pay.cap; }
    const chg = E.charges(d, prod, amount);
    const checks = [
      ['Membership at least ' + prod.minMonths + ' months', months2 >= prod.minMonths, months2 + ' months'],
      [prod.instant ? 'Within instant limit (half of free deposits, max ' + prod.maxAmount.toLocaleString('en-GB') + ')' : `Within ${prod.multiple}× deposits less existing loans`, amount > 0 && amount <= limit, 'limit ' + limit.toLocaleString('en-GB')],
      ['Term within product maximum', months >= 1 && months <= prod.maxTerm, months + ' of ' + prod.maxTerm],
      ['Guarantors cover the amount above free deposits', pledged >= cover, `cover needed ${cover.toLocaleString('en-GB')}, pledged ${pledged.toLocaleString('en-GB')}`],
      ['Guarantors pledge within their free deposits', !gBad.length, gBad.length ? 'over-pledged' : 'ok'],
      ['Guarantors eligible (max three live guarantees; no board or supervisory members)', !gRule.length, gRule.length ? gRule.map((x) => ((d.members.find((y) => y.id === x[0]) || {}).name || '') + ': ' + x[1]).join('; ') : 'ok'],
      ['Minimum guarantors when guaranteed', !cover || guarantors.length >= prod.guarantorsMin, guarantors.length + ' of ' + (cover ? prod.guarantorsMin : 0)],
      ['Share capital at minimum', E.shares(d, m) >= s.sharePar * s.minShares, E.shares(d, m).toLocaleString('en-GB')],
    ];
    if (prod.checkoff && pay) checks.push(['Two-thirds rule: deductions within ⅔ of basic pay (Employment Act s.19(3))', pay.ok, `take-home ${pay.takeHome.toLocaleString('en-GB')}`]);
    if (mb.insider) checks.push(['Insider loan: goes to the board, terms not better than members’', true, 'board approval']);
    return { mb, prod, dep, outstanding, limit, free, cover, pledged, gBad, sch, inst, pay, chg, checks, ok: checks.every((c) => c[1]) };
  };

  /* ---------- disbursement ---------- */
  E.disburse = (d, ln, t, to = 'fosa', ref = '') => {
    const prod = d.products.find((p) => p.id === ln.product); const c = E.charges(d, prod, ln.amount);
    const mb = d.members.find((x) => x.id === ln.member) || {}; const dt = new Date(t); const start = prod.checkoff && mb.employer ? new Date(dt.getFullYear(), dt.getMonth(), 28, 12).getTime() : t; ln.status = 'active'; ln.disbursed = t; ln.schedule = E.schedule(ln.amount, ln.months, prod.method, prod.rate, start); ln.charges = c;
    const lines = [{ a: '1200', dr: ln.amount, loan: ln.id, m: ln.member }, { a: '4010', cr: c.fee, loan: ln.id }, { a: '2310', cr: c.excise }, { a: '2400', cr: c.ins }];
    if (to === 'fosa') lines.push({ a: '2010', cr: c.net, m: ln.member }); else lines.push({ a: to === 'mpesa' ? '1030' : '1020', cr: c.net });
    return E.post(d, { t, ref: ref || ln.no, desc: `Loan ${ln.no} disbursed (${prod.name})`, member: ln.member, kind: 'disburse', lines });
  };

  /* ---------- days past due and SASRA classification ---------- */
  E.daysPastDue = (ln, now) => { if (!ln.schedule) return 0; const first = ln.schedule.find((i) => i.due <= now && i.principal + i.interest - i.paidP - i.paidI > 0.5); return first ? Math.floor((now - first.due) / DAY) : 0; };
  E.CLASSES = [['Performing', 0, 0], ['Watch', 1, 30], ['Substandard', 31, 180], ['Doubtful', 181, 360], ['Loss', 361, Infinity]];
  // r.40: classify on the worse of days past due and instalments outstanding (1 → Watch, 2–6 → Substandard, 7–12 → Doubtful, >12 → Loss)
  E.instalmentsOverdue = (ln, now) => (ln.schedule || []).filter((i) => i.due <= now && i.principal + i.interest - i.paidP - i.paidI > 0.5).length;
  E.classify = (ln, now) => { const dpd = E.daysPastDue(ln, now); const byDays = E.CLASSES.findIndex(([, a, b]) => dpd >= a && dpd <= b); const n = E.instalmentsOverdue(ln, now); const byInst = n === 0 ? 0 : n === 1 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4; const k = Math.max(byDays, byInst); return { dpd, inst: n, cls: E.CLASSES[k][0] }; };
  E.provRate = (d, cls) => d.settings.provision[cls];
  E.nonPerforming = (cls) => ['Substandard', 'Doubtful', 'Loss'].includes(cls);

  /* ---------- month end: accrue instalment interest (suspended when non-performing), then provisioning ---------- */
  E.accrue = (d, upTo) => {
    const out = [];
    d.loans.filter((ln) => ln.status === 'active').forEach((ln) => ln.schedule.filter((i) => !i.accrued && i.due <= upTo).forEach((i) => {
      const { cls } = E.classify(ln, i.due); const np = E.nonPerforming(cls); i.accrued = true; i.suspended = np;
      out.push(E.post(d, { t: i.due, ref: ln.no, desc: `Interest ${np ? 'accrued to suspense' : 'accrued'} · ${ln.no} #${i.n}`, member: ln.member, kind: 'accrual', lines: [{ a: '1220', dr: i.interest, loan: ln.id, m: ln.member }, { a: np ? '2100' : '4000', cr: i.interest, loan: ln.id }] }));
    }));
    return out;
  };
  E.provisionTable = (d, now) => {
    const rows = d.loans.filter((ln) => ln.status === 'active').map((ln) => { const { dpd, cls } = E.classify(ln, now); const p = E.loanPrincipal(d, ln.id, now); return { ln, dpd, cls, principal: p, rate: E.provRate(d, cls), required: r2((p * E.provRate(d, cls)) / 100) }; });
    const by = E.CLASSES.map(([c]) => ({ cls: c, rate: E.provRate(d, c), count: rows.filter((r) => r.cls === c).length, principal: sum(rows.filter((r) => r.cls === c), (r) => r.principal), required: sum(rows.filter((r) => r.cls === c), (r) => r.required) }));
    return { rows, by, required: sum(rows, (r) => r.required), held: -E.bal(d, '1210', undefined, now) };
  };
  E.provide = (d, t) => { const pt = E.provisionTable(d, t); const diff = r2(pt.required - pt.held); if (Math.abs(diff) < 0.01) return null; return E.post(d, { t, ref: 'PROV', desc: diff > 0 ? 'Increase in allowance for loan loss' : 'Release of allowance for loan loss', kind: 'provision', lines: diff > 0 ? [{ a: '5100', dr: diff }, { a: '1210', cr: diff }] : [{ a: '1210', dr: -diff }, { a: '5100', cr: -diff }] }); };

  /* ---------- repayments: interest receivable first (releasing suspense to income), then principal; excess to deposits ---------- */
  E.repayLoan = (d, ln, amount, t, cashLine, ref, kind = 'repayment') => {
    let left = r2(amount); const lines = [cashLine(amount)];
    for (const i of ln.schedule) { if (left <= 0) break; if (i.due > t + 31 * DAY) break;
      const oi = r2(i.interest - i.paidI); const ti = r2(Math.min(left, oi));
      if (ti > 0) { i.paidI = r2(i.paidI + ti); left = r2(left - ti); if (i.accrued) { lines.push({ a: '1220', cr: ti, loan: ln.id, m: ln.member }); if (i.suspended) lines.push({ a: '2100', dr: ti, loan: ln.id }, { a: '4000', cr: ti, loan: ln.id }); } else lines.push({ a: '4000', cr: ti, loan: ln.id }); }
      const op = r2(i.principal - i.paidP); const tp = r2(Math.min(left, op)); if (tp > 0) { i.paidP = r2(i.paidP + tp); left = r2(left - tp); lines.push({ a: '1200', cr: tp, loan: ln.id, m: ln.member }); }
    }
    if (left > 0) lines.push({ a: '2000', cr: left, m: ln.member });
    const je = E.post(d, { t, ref, desc: `Repayment ${ln.no}`, member: ln.member, kind, lines });
    if (E.loanPrincipal(d, ln.id) <= 0.004 && sum(ln.schedule, (i) => i.interest - i.paidI) <= 0.004) { ln.status = 'closed'; ln.closed = t; }
    return je;
  };
  // full payoff: remaining principal plus interest accrued to date (unearned future interest is not charged)
  E.payoffAmount = (d, ln) => r2(E.loanPrincipal(d, ln.id) + E.loanInterestDue(d, ln.id));

  /* ---------- check-off ---------- */
  E.checkoffAdvice = (d, empId, p) => d.members.filter((m) => m.employer === empId && m.status === 'active').map((m) => {
    const loans = E.activeLoans(d, m.id).filter((l) => d.products.find((x) => x.id === l.product).checkoff).map((l) => ({ loan: l.id, no: l.no, amount: E.instalment(l) }));
    return { m: m.id, payroll: m.payrollNo, name: m.name, deposit: m.monthlyDeposit || d.settings.minDeposit, loans, total: r2((m.monthlyDeposit || d.settings.minDeposit) + sum(loans, (x) => x.amount)) };
  });
  // lines: [{payroll, amount}] as received from the employer; returns matched rows with variances
  E.reconcile = (d, empId, p, lines) => {
    const adv = E.checkoffAdvice(d, empId, p); const rows = adv.map((a) => { const got = lines.filter((x) => String(x.payroll).toUpperCase() === String(a.payroll).toUpperCase()); const amt = sum(got, (x) => x.amount); return { ...a, received: amt, variance: r2(amt - a.total), status: !got.length ? 'missing' : Math.abs(amt - a.total) < 0.01 ? 'matched' : amt < a.total ? 'short' : 'over' }; });
    const unknown = lines.filter((x) => !adv.some((a) => String(a.payroll).toUpperCase() === String(x.payroll).toUpperCase()));
    return { rows, unknown, expected: sum(adv, (a) => a.total), received: sum(lines, (x) => x.amount) };
  };
  // post a reconciled remittance. treat: {memberId: 'arrears' | 'employer'} for missing/short lines (employer = deducted but not remitted → receivable from employer)
  E.postCheckoff = (d, empId, p, rec, t, ref, treat = {}) => {
    const out = []; const s = d.settings;
    rec.rows.forEach((row) => {
      let cash = row.received; const fromEmployer = row.status !== 'matched' && row.status !== 'over' && treat[row.m] === 'employer' ? r2(row.total - row.received) : 0;
      const pool = r2(cash + fromEmployer); if (pool <= 0) return; let left = pool;
      const cashLine = (amt) => ({ a: '1020', dr: amt });
      const lines = []; if (cash > 0) lines.push({ a: '1020', dr: cash }); if (fromEmployer > 0) lines.push({ a: '1300', dr: fromEmployer, emp: empId, m: row.m });
      // loans first, then deposits, then any excess to deposits
      row.loans.forEach((x) => { const ln = d.loans.find((l) => l.id === x.loan); const take = r2(Math.min(left, x.amount)); if (take <= 0) return; left = r2(left - take); const je = E.repayLoan(d, ln, take, t, (amt) => ({ a: '9999', dr: amt }), ref, 'checkoff'); je.lines = je.lines.filter((l) => l.a !== '9999'); lines.push(...je.lines); d.journal.splice(d.journal.indexOf(je), 1); });
      if (left > 0) lines.push({ a: '2000', cr: left, m: row.m });
      out.push(E.post(d, { t, ref, desc: `Check-off ${E.pLabel(p)}`, member: row.m, kind: 'checkoff', emp: empId, lines }));
    });
    return out;
  };
  E.employerArrears = (d, empId) => E.bal(d, '1300', (l) => l.emp === empId);

  /* ---------- year end ---------- */
  E.fyRange = (fy) => [new Date(fy, 0, 1).getTime(), new Date(fy + 1, 0, 1).getTime() - 1];
  // interest on deposits: opening balance × 12/12 + each month's new deposits × (months remaining)/12; January deposit 11/12 … December 0
  E.depositInterest = (d, m, fy, ratePct) => {
    const [from] = E.fyRange(fy); const open = E.deposits(d, m, from - 1); const rows = [{ label: 'Opening balance', amount: open, weight: 12, interest: r2((open * ratePct) / 100) }];
    for (let k = 0; k < 12; k++) { const s = new Date(fy, k, 1).getTime(), e = new Date(fy, k + 1, 1).getTime() - 1; const net = r2(-E.bal(d, '2000', (l, j) => l.m === m && j.kind !== 'exit', e, s)); rows.push({ label: E.pLabel(E.period(s)), amount: net, weight: 11 - k, interest: r2((net * ratePct * (11 - k)) / 1200) }); }
    return { rows, total: sum(rows, (x) => x.interest) };
  };
  E.incomeStatement = (d, from, to) => { const rows = E.COA.filter((a) => a[2] === 'I' || a[2] === 'X').map(([code, name, type, form]) => ({ code, name, type, form, amount: type === 'I' ? -E.bal(d, code, undefined, to, from) : E.bal(d, code, undefined, to, from) })); const income = sum(rows.filter((r) => r.type === 'I'), (r) => r.amount), expenses = sum(rows.filter((r) => r.type === 'X'), (r) => r.amount); return { rows, income, expenses, surplus: r2(income - expenses) }; };
  E.yearEnd = (d, fy, depRate, divRate) => {
    const s = d.settings; const [from, to] = E.fyRange(fy);
    const members = d.members.filter((m) => m.joined <= to);
    const interest = members.map((m) => ({ m: m.id, ...E.depositInterest(d, m.id, fy, depRate) })).filter((x) => x.total > 0);
    const totalInterest = sum(interest, (x) => x.total);
    const before = E.incomeStatement(d, from, to); const surplus = r2(before.surplus - totalInterest);
    const reserve = r2(Math.max(0, surplus) * s.reserveRate / 100);
    const dividends = members.map((m) => ({ m: m.id, shares: E.shares(d, m.id, to), amount: r2((E.shares(d, m.id, to) * divRate) / 100) })).filter((x) => x.amount > 0);
    const totalDiv = sum(dividends, (x) => x.amount); const available = r2(surplus - reserve);
    return { fy, from, to, depRate, divRate, interest, totalInterest, surplusBefore: before.surplus, surplus, reserve, dividends, totalDiv, available, whtInterest: r2((totalInterest * s.whtRate) / 100), whtDiv: r2((totalDiv * s.whtRate) / 100), ok: surplus > 0 && totalDiv <= available };
  };
  E.postYearEnd = (d, ye, t, creditTo = 'fosa') => {
    const s = d.settings; const out = []; const acc = creditTo === 'fosa' ? '2010' : '1030';
    out.push(E.post(d, { t, ref: 'YE' + ye.fy, desc: `Interest on deposits ${ye.fy} at ${ye.depRate}%`, kind: 'yearend', lines: [{ a: '5000', dr: ye.totalInterest }, ...ye.interest.map((x) => ({ a: '2200', cr: x.total, m: x.m }))] }));
    out.push(E.post(d, { t: t + 1, ref: 'YE' + ye.fy, desc: `Transfer ${s.reserveRate}% of net surplus to statutory reserve`, kind: 'yearend', lines: [{ a: '3200', dr: ye.reserve }, { a: '3100', cr: ye.reserve }] }));
    out.push(E.post(d, { t: t + 2, ref: 'YE' + ye.fy, desc: `Dividends ${ye.fy} at ${ye.divRate}% on share capital`, kind: 'yearend', lines: [{ a: '3200', dr: ye.totalDiv }, ...ye.dividends.map((x) => ({ a: '2210', cr: x.amount, m: x.m }))] }));
    const pay = (payable, rows, label) => E.post(d, { t: t + 3, ref: 'YE' + ye.fy, desc: `${label} credited net of ${s.whtRate}% WHT`, kind: 'yearend', lines: [...rows.map((x) => ({ a: payable, dr: x.amt, m: x.m })), { a: '2300', cr: sum(rows, (x) => r2((x.amt * s.whtRate) / 100)) }, ...rows.map((x) => (acc === '2010' ? { a: '2010', cr: r2(x.amt - r2((x.amt * s.whtRate) / 100)), m: x.m } : { a: '1030', cr: r2(x.amt - r2((x.amt * s.whtRate) / 100)) }))] });
    out.push(pay('2200', ye.interest.map((x) => ({ m: x.m, amt: x.total })), 'Interest on deposits'));
    out.push(pay('2210', ye.dividends.map((x) => ({ m: x.m, amt: x.amount })), 'Dividends'));
    return out;
  };

  /* ---------- statements ---------- */
  E.financialPosition = (d, upTo = Infinity) => {
    const g = (c) => E.bal(d, c, undefined, upTo);
    const cum = -sum(E.COA.filter((a) => a[2] === 'I' || a[2] === 'X'), (a) => g(a[0]));
    const A = [['Cash and cash equivalents', g('1010') + g('1020') + g('1030')], ['Prepayments and sundry receivables (interest receivable)', g('1220')], ['Government securities', g('1100')], ['Placements with banks', g('1110')], ['Gross loan portfolio', g('1200')], ['Less allowance for loan loss', g('1210')], ['Check-off receivable from employers', g('1300')], ['Property and equipment', g('1400')]].map(([n, v]) => ({ n, v: r2(v) }));
    const L = [['Non-withdrawable deposits (BOSA)', -g('2000')], ['FOSA savings', -g('2010')], ['Interest in suspense', -g('2100')], ['Interest on deposits payable', -g('2200')], ['Dividends payable', -g('2210')], ['Tax payable (WHT, excise)', -g('2300') - g('2310')], ['Other liabilities (insurance premiums)', -g('2400')]].map(([n, v]) => ({ n, v: r2(v) }));
    const Q = [['Share capital', -g('3000')], ['Statutory reserve', -g('3100')], ['Retained earnings', r2(-g('3200') + cum)]].map(([n, v]) => ({ n, v: r2(v) }));
    const tA = sum(A, (x) => x.v), tL = sum(L, (x) => x.v), tQ = sum(Q, (x) => x.v);
    return { A, L, Q, tA, tL, tQ, balanced: Math.abs(tA - tL - tQ) < 0.01 };
  };
  E.ratios = (d, now = Date.now()) => {
    const s = d.settings; const g = (c) => E.bal(d, c, undefined, now); const fp = E.financialPosition(d, now);
    const shareCap = -g('3000'), reserve = -g('3100'), retained = fp.Q[2].v; const core = r2(shareCap + reserve + retained); const inst = r2(reserve + retained);
    const deposits = r2(-g('2000') - g('2010')); const assets = fp.tA; const liquid = r2(g('1010') + g('1020') + g('1030') + g('1100') + g('1110'));
    const shortLiab = r2(-g('2010') - g('2200') - g('2210') - g('2300') - g('2310') - g('2400')); const liqBase = s.type === 'DT' ? shortLiab : r2(-g('2000') + shortLiab);
    const pt = E.provisionTable(d, now); const npl = sum(pt.rows.filter((r) => E.nonPerforming(r.cls)), (r) => r.principal); const gross = g('1200');
    const insider = sum(d.loans.filter((l) => l.status === 'active' && (d.members.find((m) => m.id === l.member) || {}).insider), (l) => E.loanPrincipal(d, l.id, now));
    const big = Math.max(0, ...d.members.map((m) => sum(E.activeLoans(d, m.id), (l) => E.loanPrincipal(d, l.id, now))));
    const R = s.type === 'DT' ? s.capitalDT : s.capitalNWDT;
    return [
      { k: 'core', l: 'Core capital', v: core, min: R.core, fmt: 'kes', ok: core >= R.core },
      { k: 'coreAssets', l: 'Core capital / total assets', v: assets ? core / assets : 0, min: R.coreAssets / 100, fmt: 'pct', ok: assets && core / assets >= R.coreAssets / 100 },
      { k: 'coreDeposits', l: 'Core capital / total deposits', v: deposits ? core / deposits : 0, min: R.coreDeposits / 100, fmt: 'pct', ok: deposits && core / deposits >= R.coreDeposits / 100 },
      ...(s.type === 'DT' ? [{ k: 'inst', l: 'Institutional capital / total assets', v: assets ? inst / assets : 0, min: R.inst / 100, fmt: 'pct', ok: assets && inst / assets >= R.inst / 100 }] : []),
      ...(s.type !== 'DT' ? [{ k: 'instCore', l: 'Retained earnings and reserves / core capital', v: core ? inst / core : 0, min: 0.5, fmt: 'pct', ok: core ? inst / core >= 0.5 : true }] : []),
      { k: 'liq', l: s.type === 'DT' ? 'Liquid assets / savings and short-term liabilities' : 'Liquid assets / deposits and short-term liabilities', v: liqBase ? liquid / liqBase : 0, min: R.liquidity / 100, fmt: 'pct', ok: liqBase ? liquid / liqBase >= R.liquidity / 100 : true },
      { k: 'npl', l: 'Non-performing loans / gross loans', v: gross ? npl / gross : 0, max: 0.05, fmt: 'pct', ok: gross ? npl / gross <= 0.05 : true },
      { k: 'insider', l: 'Insider loans / gross loans', v: gross ? insider / gross : 0, max: 0.1, fmt: 'pct', ok: gross ? insider / gross <= 0.1 : true },
      { k: 'single', l: 'Largest borrower / core capital', v: core ? big / core : 0, max: 0.1, fmt: 'pct', ok: core ? big / core <= 0.1 : true },
    ];
  };
  E.checks = (d, upTo = Infinity) => {
    const f = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
    const tb = E.trialBalance(d, upTo); const fp = E.financialPosition(d, upTo);
    const sub = (code, fn) => sum(d.members, (m) => fn(d, m.id, upTo)); const ctl = (code) => -E.bal(d, code, undefined, upTo);
    const loanSub = sum(d.loans, (l) => E.loanPrincipal(d, l.id, upTo)); const loanCtl = E.bal(d, '1200', undefined, upTo);
    const sched = sum(d.loans.filter((l) => l.schedule && l.status !== 'written-off'), (l) => sum(l.schedule, (i) => i.principal - i.paidP));
    return [
      ['Trial balance: debits equal credits', Math.abs(tb.dr - tb.cr) < 0.01, `${f(tb.dr)} / ${f(tb.cr)}`],
      ['Statement of financial position balances', fp.balanced, `${f(fp.tA)} = ${f(fp.tL)} + ${f(fp.tQ)}`],
      ['Share register equals share capital', Math.abs(sub('3000', E.shares) - ctl('3000')) < 0.01, f(ctl('3000'))],
      ['Member deposits equal the deposits account', Math.abs(sub('2000', E.deposits) - ctl('2000')) < 0.01, f(ctl('2000'))],
      ['FOSA accounts equal the savings account', Math.abs(sub('2010', E.fosa) - ctl('2010')) < 0.01, f(ctl('2010'))],
      ['Loan ledger equals gross loan portfolio', Math.abs(loanSub - loanCtl) < 0.01, f(loanCtl)],
      ['Repayment schedules equal gross loan portfolio', upTo !== Infinity || Math.abs(sched - loanCtl) < 0.01, `${f(sched)} / ${f(loanCtl)}`],
    ];
  };

  /* ---------- write-off (r.43): a Loss loan comes off the books against the allowance; suspended interest is reversed.
     Later recoveries go back to the allowance, never to interest income. Insider loans need SASRA's written approval. ---------- */
  E.writeOff = (d, ln, t, minute) => {
    const mb = d.members.find((m) => m.id === ln.member) || {}; if (mb.insider) return { ok: false, why: 'Insider loan: a write-off needs SASRA’s prior written approval' };
    const { cls } = E.classify(ln, t); if (cls !== 'Loss') return { ok: false, why: 'Only loans classified Loss are written off' };
    const P = r2(E.loanPrincipal(d, ln.id, t)); const IR = r2(E.loanInterestDue(d, ln.id, t)); const S = r2(E.suspense(d, ln.id, t)); const sIR = r2(Math.min(IR, S));
    const lines = [{ a: '1210', dr: P }, { a: '1200', cr: P, loan: ln.id, m: ln.member }]; if (sIR > 0) lines.push({ a: '2100', dr: sIR, loan: ln.id }, { a: '1220', cr: sIR, loan: ln.id, m: ln.member }); if (IR - sIR > 0.004) lines.push({ a: '5100', dr: r2(IR - sIR) }, { a: '1220', cr: r2(IR - sIR), loan: ln.id, m: ln.member });
    const je = E.post(d, { t, ref: ln.no, desc: `Write-off of ${ln.no} against the allowance${minute ? ' · ' + minute : ''}`, member: ln.member, kind: 'writeoff', lines });
    ln.status = 'written-off'; ln.writtenOff = { t, principal: P, interest: IR, minute, recovered: 0 }; return { ok: true, je, principal: P };
  };
  E.recoverWrittenOff = (d, ln, amount, t, cashLine, ref) => { const je = E.post(d, { t, ref, desc: `Recovery on written-off ${ln.no} (credited to the allowance)`, member: ln.member, kind: 'recovery', lines: [cashLine(amount), { a: '1210', cr: r2(amount) }] }); ln.writtenOff.recovered = r2((ln.writtenOff.recovered || 0) + amount); return je; };
  // r.27: dormant when no transaction for at least twelve months
  E.lastActivity = (d, m) => { let t = 0; for (const j of d.journal) if (j.member === m || j.lines.some((l) => l.m === m)) if (j.t > t) t = j.t; return t; };
  E.isDormant = (d, mb, now) => mb.status === 'active' && now - Math.max(E.lastActivity(d, mb.id), mb.joined || 0) >= 365 * DAY;
  // by-laws: no more than three live guarantees per member; board and supervisory committee members do not guarantee
  E.guarantorIssue = (d, gId, excl) => { const g = d.members.find((m) => m.id === gId); if (!g) return 'Not a member'; if (g.official) return 'Board and supervisory committee members cannot guarantee loans'; const n = d.loans.filter((l) => l.id !== excl && ['applied', 'appraised', 'approved', 'active'].includes(l.status) && l.guarantors.some((x) => x.m === gId && x.status !== 'declined')).length; if (n >= 3) return 'Already guarantees three loans'; return ''; };
  // worked year-end examples published for members (unit-checked): interest on full-year balances
  E.simpleReturn = (deposits, depRate, shares, divRate, whtPct) => { const i = r2((deposits * depRate) / 100), dv = r2((shares * divRate) / 100); const g = r2(i + dv); const w = r2((g * whtPct) / 100); return { interest: i, dividend: dv, gross: g, wht: w, net: r2(g - w) }; };

  /* ---------- exit ---------- */
  E.exitStatement = (d, m) => { const dep = E.deposits(d, m); const loans = E.activeLoans(d, m); const owed = sum(loans, (l) => E.payoffAmount(d, l)); const guarantees = E.guaranteeExposure(d, m); return { dep, owed, guarantees, refund: r2(Math.max(0, dep - owed)), shortfall: r2(Math.max(0, owed - dep)), canExit: guarantees <= 0.004 && owed <= dep }; };

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.SaccoEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
