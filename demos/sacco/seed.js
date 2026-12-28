/* Pentarch SACCO — sample data for a fictional SACCO: 60 members, three check-off employers, a year of activity to today. */
(function () {
  const E = window.SaccoEngine;
  window.SACCO_SEED = function () {
    const r = K.rng(4096); const now = Date.now(); const D = 864e5; const MK = K.masker([]); const ph = () => MK('07' + String(r.int(10000000, 99999999)));
    let seq = 0; const id = (p) => p + (++seq).toString(36);
    const fy = new Date(now).getFullYear(); const fyStart = new Date(fy, 0, 1).getTime();
    const settings = { name: 'Kipaji Sacco Society Ltd', sub: 'Non-withdrawable deposit-taking · Chuka', regNo: 'CS/•••/2011', type: 'NWDT', paybill: '7 230 615', ussd: '*483*20#', sender: 'KIPAJISACCO', sharePar: 500, minShares: 50, entranceFee: 1000, minDeposit: 2000, exciseRate: 20, whtRate: 5, reserveRate: 20, depRate: 7, divRate: 10, insiderLimit: 10,
      provision: { Performing: 1, Watch: 5, Substandard: 25, Doubtful: 50, Loss: 100 },
      capitalDT: { core: 10000000, coreAssets: 10, coreDeposits: 8, inst: 8, liquidity: 15 }, capitalNWDT: { core: 5000000, coreAssets: 8, coreDeposits: 5, liquidity: 10 } };
    const products = [
      { id: 'dev', code: 'DEV', name: 'Development loan', multiple: 4, maxTerm: 48, rate: 13, method: 'reducing', feeFlat: 500, feePct: 0, insurancePct: 1, guarantorsMin: 2, minMonths: 6, checkoff: true, maxAmount: 3000000 },
      { id: 'sch', code: 'SCH', name: 'School fees loan', multiple: 3, maxTerm: 12, rate: 13, method: 'reducing', feeFlat: 500, feePct: 0, insurancePct: 1, guarantorsMin: 2, minMonths: 3, checkoff: true, maxAmount: 600000 },
      { id: 'emg', code: 'EMG', name: 'Emergency loan', multiple: 1, maxTerm: 12, rate: 12, method: 'reducing', feeFlat: 300, feePct: 0, insurancePct: 1, guarantorsMin: 1, minMonths: 3, checkoff: true, maxAmount: 300000 },
      { id: 'ins', code: 'INS', name: 'Instant mobile loan', multiple: 0, maxTerm: 3, rate: 15, method: 'flat', feeFlat: 0, feePct: 1, insurancePct: 0, guarantorsMin: 0, minMonths: 3, checkoff: false, instant: true, maxAmount: 50000 },
    ];
    const employers = [{ id: 'e1', code: 'MWS', name: 'Mlima Water & Sanitation Co.', contact: 'Payroll office', payDay: 25 }, { id: 'e2', code: 'TAP', name: 'Tawi Agro Processors Ltd', contact: 'HR and payroll', payDay: 26 }, { id: 'e3', code: 'KDS', name: 'Kilima Day Secondary School (BOM)', contact: 'Bursar', payDay: 27 }];
    const staff = [{ id: 's1', name: 'Purity Mwende', role: 'manager', title: 'Chief executive' }, { id: 's2', name: 'Kevin Murithi', role: 'credit', title: 'Credit officer' }, { id: 's3', name: 'Rev. John Kinyua', role: 'committee', title: 'Credit committee chair' }, { id: 's4', name: 'Esther Gacheri', role: 'committee', title: 'Credit committee member' }, { id: 's5', name: 'Brian Mugambi', role: 'accounts', title: 'Accountant' }];
    const FIRST_F = ['Grace', 'Faith', 'Mercy', 'Esther', 'Ann', 'Lucy', 'Jane', 'Caroline', 'Purity', 'Rose', 'Agnes', 'Beatrice', 'Joyce', 'Winnie', 'Doris', 'Teresia', 'Gladys', 'Naomi', 'Eunice', 'Florence'];
    const FIRST_M = ['Peter', 'John', 'Joseph', 'Samuel', 'David', 'James', 'Stephen', 'Daniel', 'Patrick', 'Moses', 'Kennedy', 'Dennis', 'Charles', 'Simon', 'Paul', 'Martin', 'Erick', 'Isaac', 'George', 'Francis'];
    const LAST = ['Mutegi', 'Kirimi', 'Mwenda', 'Gitonga', 'Muthomi', 'Kinyua', 'Murithi', 'Mbaabu', 'Njeru', 'Kariuki', 'Mugambi', 'Nkirote', 'Kawira', 'Mwiti', 'Kaburu', 'Gacheri', 'Muriuki', 'Kathure', 'Mutua', 'Ndwiga'];
    const members = []; const deps = []; let open = { t: fyStart - D, ref: 'B/F', desc: 'Balances brought forward ' + (fy - 1), kind: 'opening', lines: [] };
    for (let i = 0; i < 60; i++) {
      const female = i % 2 === 0; const name = (female ? FIRST_F : FIRST_M)[Math.floor(i / 2) % 20] + ' ' + LAST[(i * 7 + 3) % 20];
      const emp = i < 20 ? 'e1' : i < 34 ? 'e2' : i < 46 ? 'e3' : null; const basic = emp ? r.int(28, 95) * 1000 : 0;
      const mb = { id: id('m'), no: String(1040 + i * 3), name, gender: female ? 'Female' : 'Male', dob: new Date(1968 + r.int(0, 30), r.int(0, 11), r.int(1, 28)).getTime(), idNo: r.int(10, 39) + '•••••' + r.int(10, 99), kra: 'A0' + r.int(0, 1) + '•••••' + r.int(10, 99) + 'K', phone: ph(), email: '', employer: emp, payrollNo: emp ? employers.find((e) => e.id === emp).code + '-' + r.int(1000, 9999) : '', basicPay: basic, otherDeductions: emp ? Math.round(basic * (0.22 + r() * 0.12)) : 0, monthlyDeposit: emp ? (basic > 60000 ? 4000 : 2500) : 2000, occupation: emp ? (emp === 'e3' ? 'Teacher (BOM)' : 'Staff') : r.pick(['Dairy farmer', 'Retail shop owner', 'Boda boda owner', 'Tailor', 'Agrovet owner']), joined: new Date(2012 + r.int(0, 11), r.int(0, 11), 1).getTime(), nominees: [{ name: LAST[(i * 3) % 20] + ' family', rel: female ? 'Husband' : 'Wife', pct: 60 }, { name: 'Child', rel: 'Child', pct: 40 }], kyc: { id: true, kra: true, pep: false, photo: true, sign: true, iprs: true }, status: 'active', insider: i === 7, wa: r.chance(0.75) };
      members.push(mb);
      const sh = 30000 + r.int(0, 8) * 2500; const dp = 75000 + r.int(0, 40) * 6000 + (i < 5 ? 120000 : 0); deps.push(dp);
      open.lines.push({ a: '3000', cr: sh, m: mb.id }, { a: '2000', cr: dp, m: mb.id });
    }
    members[7].occupation = 'Board member (director)';
    const d = { _seededAt: now, settings, products, employers, staff, members, journal: [], loans: [], applications: [], checkoffs: [], approvals: [], ussdLog: [], messages: [], activity: [], complaints: [], seq: { loan: 2200, app: 40, co: 300, mem: 1220 } };
    // opening loans (disbursed last year or earlier); three of them in arrears for the classification table
    const oldLoans = [[0, 'dev', 900000, 36, -14], [2, 'dev', 650000, 36, -10], [4, 'dev', 700000, 48, -16], [6, 'sch', 180000, 12, -4], [9, 'dev', 500000, 24, -8], [11, 'emg', 90000, 12, -5], [13, 'dev', 420000, 36, -12], [15, 'dev', 700000, 36, -6], [21, 'dev', 800000, 48, -9], [23, 'dev', 350000, 24, -11], [25, 'sch', 120000, 12, -3], [28, 'dev', 560000, 36, -7], [30, 'dev', 950000, 48, -13], [35, 'dev', 450000, 36, -15], [37, 'emg', 100000, 12, -6], [40, 'dev', 600000, 36, -9], [43, 'dev', 300000, 24, -10], [47, 'dev', 160000, 36, -20, 'loss'], [49, 'dev', 220000, 24, -14, 'doubtful'], [52, 'dev', 260000, 24, -8, 'sub'], [55, 'dev', 420000, 36, -5], [57, 'sch', 150000, 12, -2], [8, 'dev', 350000, 48, -7], [10, 'dev', 300000, 48, -9], [14, 'dev', 330000, 48, -4], [16, 'dev', 280000, 48, -11], [18, 'dev', 300000, 36, -3], [20, 'dev', 340000, 48, -8], [27, 'dev', 260000, 48, -6], [32, 'dev', 320000, 48, -10], [34, 'dev', 300000, 48, -2], [36, 'dev', 290000, 48, -5], [42, 'dev', 310000, 48, -7], [45, 'dev', 280000, 48, -12]];
    let openLoans = 0, openSusp = 0;
    oldLoans.forEach(([mi, pid, amt, months, startM, trouble]) => {
      const mb = members[mi]; const prod = products.find((p) => p.id === pid); amt = trouble ? amt : Math.min(560000, Math.round(amt * 1.6 / 10000) * 10000); const start = new Date(fy, startM, prod.checkoff && mb.employer ? 28 : 12, 12).getTime();
      const ln = { id: id('l'), no: 'LN-' + ++d.seq.loan, member: mb.id, product: pid, amount: amt, months, purpose: pid === 'sch' ? 'School fees' : pid === 'emg' ? 'Medical bill' : r.pick(['Dairy unit', 'Rental house construction', 'Land purchase', 'Shop stock', 'Car purchase']), applied: start - 10 * D, guarantors: [], status: 'active', disbursed: start, schedule: E.schedule(amt, months, prod.method, prod.rate, start), approvals: [{ by: 's3', t: start - 3 * D }, { by: 's4', t: start - 3 * D }], minute: 'CC/' + (fy - 1) + '/' + r.int(10, 99) };
      const stopAt = trouble === 'loss' ? new Date(fy - 1, 0, 1).getTime() - 30 * D : trouble === 'doubtful' ? new Date(fy, 3, 20).getTime() : trouble === 'sub' ? new Date(fy, 9, 1).getTime() : Infinity;
      ln.schedule.forEach((i) => { if (i.due < fyStart && i.due < stopAt) { i.paidP = i.principal; i.paidI = i.interest; i.accrued = true; } else if (i.due < fyStart) { i.accrued = true; i.suspended = true; } });
      const p = E.sum(ln.schedule, (i) => i.principal - i.paidP); const susp = E.sum(ln.schedule.filter((i) => i.accrued && i.suspended), (i) => i.interest);
      openLoans += p; openSusp += susp; open.lines.push({ a: '1200', dr: p, loan: ln.id, m: mb.id }); if (susp) open.lines.push({ a: '1220', dr: susp, loan: ln.id, m: mb.id }, { a: '2100', cr: susp, loan: ln.id });
      ln.trouble = trouble; ln.payStop = stopAt; d.loans.push(ln);
    });
    // guarantors for opening loans (simple pairs)
    d.loans.forEach((ln, k) => { const need = Math.max(0, ln.amount - deps[members.findIndex((x) => x.id === ln.member)]); if (need) { const g1 = members[(k * 5 + 17) % 60], g2 = members[(k * 7 + 31) % 60]; ln.guarantors = [{ m: g1.id, amount: Math.ceil(need / 2), status: 'accepted' }, { m: g2.id, amount: Math.floor(need / 2), status: 'accepted' }]; } });
    // rest of the opening position
    const tbills = 1600000, placements = 1000000, ppe = 1450000, cash = 85000, bankBal = 450000;
    open.lines.push({ a: '1100', dr: tbills }, { a: '1110', dr: placements }, { a: '1400', dr: ppe }, { a: '1010', dr: cash }, { a: '1020', dr: bankBal }, { a: '3100', cr: 2350000 });
    const drs = E.sum(open.lines, (l) => l.dr || 0), crs = E.sum(open.lines, (l) => l.cr || 0); open.lines.push({ a: '3200', cr: E.r2(drs - crs) });
    E.post(d, open);
    // opening allowance for loan loss
    const pt0 = E.provisionTable(d, fyStart - D); E.post(d, { t: fyStart - D, ref: 'B/F', desc: 'Allowance for loan loss brought forward', kind: 'opening', lines: [{ a: '3200', dr: pt0.required }, { a: '1210', cr: pt0.required }] });

    const months = []; for (let k = 0; k < 12; k++) { const p = E.period(new Date(fy, k, 1).getTime()); if (E.pStart(p) <= now) months.push(p); }
    const newLoans = [[1, 'dev', 450000, 36, 1], [17, 'sch', 160000, 12, 1], [26, 'dev', 700000, 48, 2], [33, 'emg', 80000, 10, 3], [19, 'dev', 380000, 36, 4], [44, 'sch', 140000, 12, 5], [5, 'dev', 600000, 36, 6], [31, 'dev', 520000, 36, 7], [53, 'emg', 60000, 6, 8], [12, 'sch', 200000, 12, 8], [39, 'dev', 450000, 36, 9], [22, 'dev', 300000, 24, 10], [48, 'ins', 20000, 3, 10], [56, 'ins', 15000, 3, 11], [3, 'emg', 120000, 12, 11]];
    const pickG = (mb, need, st = 'accepted', skip = 0) => { const out = []; let left = need; members.filter((x) => x.id !== mb.id && x.status === 'active' && !d.loans.some((l) => ['applied', 'appraised', 'approved'].includes(l.status) && (l.member === x.id || l.guarantors.some((g) => g.m === x.id)))).map((x) => [x, E.freeDeposits(d, x.id)]).filter(([, f]) => f > 30000).sort((a, b) => b[1] - a[1]).slice(skip).forEach(([x, f]) => { if (left <= 0 || out.length >= 6) return; const a = Math.min(left, Math.floor(f * 0.7)); out.push({ m: x.id, amount: a, status: out.length ? 'accepted' : st }); left -= a; }); return out; };
    const mk = (mi, pid, amt, months2, t) => { const mb = members[mi]; const ln = { id: id('l'), no: 'LN-' + ++d.seq.loan, member: mb.id, product: pid, amount: amt, months: months2, purpose: pid === 'sch' ? 'School fees' : pid === 'emg' ? 'Medical bill' : pid === 'ins' ? 'Mobile instant loan' : r.pick(['Dairy unit', 'Greenhouse', 'Rental house construction', 'Shop stock']), applied: t - 9 * D, guarantors: [], status: 'approved', approvals: pid === 'ins' ? [] : [{ by: 's3', t: t - 2 * D }, { by: 's4', t: t - 2 * D }], minute: pid === 'ins' ? 'Auto (instant limit)' : 'CC/' + fy + '/' + r.int(10, 99), appraisal: { by: 's2', t: t - 5 * D } }; const free = E.freeDeposits(d, mb.id); const need = pid === 'ins' ? 0 : Math.max(0, amt - free); if (need) ln.guarantors = pickG(mb, need, 'accepted', mi % 5); d.loans.push(ln); E.disburse(d, ln, t, mb.employer ? 'bank' : 'mpesa', E.mpesaCode(t, r)); return ln; };
    const mpesaDeposit = (mb, amt, t, kind = 'deposit') => E.post(d, { t, ref: E.mpesaCode(t, r), desc: 'M-Pesa deposit (paybill, account ' + mb.no + ')', member: mb.id, kind: 'mpesa', lines: [{ a: '1030', dr: amt }, { a: '2000', cr: amt, m: mb.id }] });
    months.forEach((p, k) => {
      const ps = E.pStart(p); const last = k === months.length - 1;
      newLoans.filter((x) => x[4] === k).forEach(([mi, pid, amt, mo]) => { const t = ps + r.int(9, 16) * D + 11 * 36e5; if (t < now) mk(mi, pid, amt, mo, t); });
      // self-employed members pay by M-Pesa between the 3rd and 18th: deposit + instalments due
      members.filter((mb) => !mb.employer).forEach((mb) => { const t = ps + r.int(2, 17) * D + r.int(8, 19) * 36e5; if (t > now) return; if (last && (mb === members[55] || mb === members[57])) return; mpesaDeposit(mb, mb.monthlyDeposit, t); E.activeLoans(d, mb.id).forEach((ln) => { if (ln.payStop <= t) return; const due = E.sum(ln.schedule.filter((i) => i.due <= t + 20 * D), (i) => i.principal + i.interest - i.paidP - i.paidI); if (due > 0) E.repayLoan(d, ln, due, t + 36e5, (a) => ({ a: '1030', dr: a }), E.mpesaCode(t, r)); }); });
      // check-off on the 28th
      employers.forEach((e) => { const t = ps + 27 * D + 15 * 36e5; if (t > now) return; const adv = E.checkoffAdvice(d, e.id, p); let lines = adv.map((a) => { const stop = E.activeLoans(d, a.m).some((l) => l.payStop <= t); return { payroll: a.payroll, amount: stop ? a.deposit : a.total }; }); const treat = {};
        if (e.id === 'e3' && k === months.length - 2) { lines = []; adv.forEach((a) => (treat[a.m] = 'employer')); }
        if (e.id === 'e2' && k === 5) { lines[2].amount = Math.round(lines[2].amount / 2); }
        const rec = E.reconcile(d, e.id, p, lines); const co = { id: id('co'), no: 'CO-' + ++d.seq.co, emp: e.id, period: p, t, expected: rec.expected, received: rec.received, rows: rec.rows.map((x) => ({ m: x.m, payroll: x.payroll, total: x.total, received: x.received, status: x.status, treat: treat[x.m] || (x.status === 'short' || x.status === 'missing' ? 'arrears' : '') })), ref: lines.length ? 'EFT' + r.int(100000, 999999) : '' };
        E.postCheckoff(d, e.id, p, rec, t, co.no, treat); d.checkoffs.push(co); });
      // month end: accrual, provisioning, running costs, investment income
      const pe = Math.min(now, E.pEnd(p)); E.accrue(d, pe);
      if (!last) { E.post(d, { t: pe - 2 * 36e5, ref: 'EXP-' + p, desc: 'Salaries, governance and running costs ' + E.pLabel(p), kind: 'expense', lines: [{ a: '5200', dr: 42000 }, { a: '5300', dr: 6000 }, { a: '5400', dr: 14000 }, { a: '5500', dr: 4000 }, { a: '1400', cr: 4000 }, { a: '1020', cr: 62000 }] });
        E.post(d, { t: pe - 36e5, ref: 'INV-' + p, desc: 'Interest on Treasury bills and fixed deposit', kind: 'income', lines: [{ a: '1020', dr: Math.round((tbills * 0.088 + placements * 0.07) / 12) }, { a: '4100', cr: Math.round((tbills * 0.088 + placements * 0.07) / 12) }] });
        const mp = E.bal(d, '1030', undefined, pe); if (mp > 50000) E.post(d, { t: pe, ref: 'SWEEP', desc: 'Paybill balance to bank', kind: 'transfer', lines: [{ a: '1020', dr: mp - 50000 }, { a: '1030', cr: mp - 50000 }] });
        E.provide(d, pe); }
      // new members joining during the year
      if (k === 3 || k === 8) { const nm = { ...members[k], id: id('m'), no: String(++d.seq.mem + 600), name: k === 3 ? 'Collins Mutembei' : 'Sharon Kendi', gender: k === 3 ? 'Male' : 'Female', joined: ps + 10 * D, employer: k === 3 ? 'e2' : null, payrollNo: k === 3 ? 'TAP-' + r.int(1000, 9999) : '', basicPay: k === 3 ? 41000 : 0, otherDeductions: k === 3 ? 9000 : 0, insider: false, phone: ph() }; members.push(nm); E.post(d, { t: ps + 10 * D, ref: E.mpesaCode(ps + 10 * D, r), desc: 'Entrance fee, shares and first deposit', member: nm.id, kind: 'join', lines: [{ a: '1030', dr: 1000 + 5000 + 2000 }, { a: '4200', cr: 1000 }, { a: '3000', cr: 5000, m: nm.id }, { a: '2000', cr: 2000, m: nm.id }] }); }
    });
    // pipeline today
    const t0 = now - 30 * 36e5;
    const app = (mi, pid, amt, months2, status, extra = {}) => { const mb = members[mi]; const lid = id('l'); let a = amt; let ap; let gs = [];
      for (let k = 0; k < 14; k++) { const need = pid === 'ins' ? 0 : Math.max(0, a - E.freeDeposits(d, mb.id)); gs = need ? pickG(mb, need, status === 'applied' ? 'pending' : 'accepted', mi % 4) : []; ap = E.appraise(d, mb.id, pid, a, months2, gs, now, lid); if (ap.ok || status === 'applied') break; a = Math.round(a * 0.85 / 10000) * 10000; }
      const ln = Object.assign({ id: lid, no: 'LN-' + ++d.seq.loan, member: mb.id, product: pid, amount: a, months: months2, purpose: pid === 'sch' ? 'School fees, January term' : 'Dairy unit expansion', applied: t0, guarantors: gs, status, approvals: [], via: 'Office' }, extra); d.loans.push(ln); return ln; };
    app(18, 'sch', 150000, 12, 'applied', { via: 'USSD' });
    app(24, 'dev', 650000, 36, 'appraised', { appraisal: { by: 's2', t: now - 6 * 36e5, note: 'Payslip verified; CRB clear (demo). Recommend approval.' } });
    const ap2 = app(41, 'dev', 400000, 36, 'appraised', { appraisal: { by: 's2', t: now - 20 * 36e5, note: 'Recommend; guarantors confirmed.' } }); ap2.approvals = [{ by: 's3', t: now - 4 * 36e5 }];
    app(7, 'dev', 800000, 48, 'appraised', { appraisal: { by: 's2', t: now - 10 * 36e5, note: 'Insider: to the board. Same rate and terms as members.' } });
    app(29, 'emg', 70000, 8, 'approved', { approvals: [{ by: 's3', t: now - 8 * 36e5 }, { by: 's4', t: now - 7 * 36e5 }], minute: 'CC/' + fy + '/77', appraisal: { by: 's2', t: now - D } });
    // onboarding applications
    d.applications.push({ id: id('ap'), name: 'Mary Kanana', gender: 'Female', phone: ph(), idNo: '3•••••82', kra: 'A01•••••71P', employer: 'e1', payrollNo: 'MWS-5521', basicPay: 38000, nominees: [{ name: 'Brian Kanana', rel: 'Son', pct: 100 }], kyc: { id: true, iprs: true, kra: true, photo: true, sign: false, pep: false }, fee: true, shares: 5000, t: now - 2 * D, status: 'kyc' });
    d.applications.push({ id: id('ap'), name: 'Dominic Mwirigi', gender: 'Male', phone: ph(), idNo: '2•••••19', kra: '', employer: null, payrollNo: '', basicPay: 0, nominees: [{ name: 'Lilian Mwirigi', rel: 'Wife', pct: 60 }, { name: 'Ian Mwirigi', rel: 'Son', pct: 40 }], kyc: { id: true, iprs: false, kra: false, photo: true, sign: true, pep: false }, fee: false, shares: 0, t: now - 5 * 36e5, status: 'kyc' });
    // exiting member
    const ex = members[58]; ex.status = 'exiting'; ex.exit = { notice: now - 41 * D, reason: 'Relocating abroad' };
    d.complaints.push({ id: id('c'), member: members[20].id, t: now - 3 * D, text: 'November deposit not showing on my statement although my payslip shows the deduction.', status: 'Resolved', reply: 'Kilima Day Secondary did not remit November check-off. Your account is credited and the school is being followed up.' });
    d.complaints[0].member = members[38].id;
    d.activity.unshift({ id: id('a'), t: now - 5 * 36e5, msg: 'November check-off from Kilima Day Secondary School not received; members credited, employer arrears raised', kind: 'warn' });
    // two governance officials (who may not guarantee loans); chosen among members who guarantee nothing
    { const gs = new Set(d.loans.flatMap((l) => l.guarantors.map((g) => g.m))); const free = d.members.filter((x) => x.status === 'active' && !gs.has(x.id) && !x.insider); if (free[0]) free[0].official = 'Board member'; if (free[1]) free[1].official = 'Supervisory committee'; }
    return d;
  };
})();
