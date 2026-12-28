/* Pentarch Chama — engine: double-entry ledger, dues and allocation, fines, merry-go-round, loans with guarantors,
   maker-checker approvals, investments with WHT and valuations, dividends, treasurer report. by Pentarch Systems */
(function (root) {
  'use strict';
  const E = {};
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f = (x) => x) => r2(a.reduce((s, x) => s + (Number(f(x)) || 0), 0));
  E.r2 = r2; E.sum = sum;
  E.period = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  E.pStart = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m - 1, 1).getTime(); };
  E.pEnd = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m, 1).getTime() - 1; };
  E.pAdd = (p, n) => { const [y, m] = p.split('-').map(Number); return E.period(new Date(y, m - 1 + n, 1).getTime()); };
  E.pLabel = (p) => { const [y, m] = p.split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y; };
  const DAYC = '123456789ABCDEFGHIJKLMNOPQRSTUV';
  E.mpesaCode = (t, rnd = Math.random) => { const d = new Date(t); const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = String.fromCharCode(84 + (d.getFullYear() - 2025)) + 'ABCDEFGHIJKL'[d.getMonth()] + DAYC[d.getDate() - 1]; for (let i = 0; i < 7; i++) s += A[Math.floor(rnd() * A.length)]; return s; };

  /* ---------- chart of accounts ---------- */
  E.COA = [
    ['1010', 'Bank – group account', 'A'], ['1020', 'M-Pesa paybill', 'A'], ['1030', 'Cash with treasurer', 'A'],
    ['1100', 'Loans to members', 'A'], ['1150', 'Fines receivable', 'A'],
    ['1200', 'Treasury bills', 'A'], ['1210', 'Money market fund', 'A'], ['1220', 'Land', 'A'], ['1230', 'Listed shares', 'A'], ['1290', 'Revaluation of investments', 'A'],
    ['2000', 'Members’ savings', 'L'], ['2100', 'Merry-go-round payable', 'L'], ['2200', 'Dividends payable', 'L'],
    ['3000', 'Retained surplus', 'Q'], ['3100', 'Revaluation reserve', 'Q'],
    ['4000', 'Loan interest', 'I'], ['4100', 'Fines', 'I'], ['4200', 'Investment income', 'I'], ['4300', 'Entrance fees and other income', 'I'],
    ['5000', 'Bank and M-Pesa charges', 'X'], ['5100', 'Meeting and admin costs', 'X'], ['5200', 'Withholding tax deducted at source', 'X'], ['5300', 'Other expenses', 'X'],
  ];
  E.CASH = ['1010', '1020', '1030'];
  E.acct = (code) => E.COA.find((a) => a.code === code || a[0] === code);
  E.accName = (code) => (E.COA.find((a) => a[0] === code) || [code, code])[1];
  E.accType = (code) => (E.COA.find((a) => a[0] === code) || [0, 0, 'X'])[2];

  // post a balanced journal entry; throws if it does not balance
  E.post = (d, je) => {
    const dr = sum(je.lines, (l) => l.dr || 0), cr = sum(je.lines, (l) => l.cr || 0);
    if (Math.abs(dr - cr) > 0.004) throw new Error(`Journal ${je.ref || ''} does not balance (${dr} vs ${cr})`);
    je.id = je.id || 'j' + (d.journal.length + 1).toString(36) + Math.random().toString(36).slice(2, 5); je.lines = je.lines.filter((l) => (l.dr || 0) + (l.cr || 0) > 0); d.journal.push(je); return je;
  };
  // balance of an account (debit positive), optionally filtered
  E.bal = (d, code, f = () => true, upTo = Infinity, from = -Infinity) => sum(d.journal.filter((j) => j.t <= upTo && j.t >= from).flatMap((j) => j.lines.filter((l) => l.a === code && f(l, j))), (l) => (l.dr || 0) - (l.cr || 0));
  E.trialBalance = (d, upTo = Infinity) => {
    const rows = E.COA.map(([code, name, type]) => { const b = E.bal(d, code, undefined, upTo); return { code, name, type, dr: b > 0 ? b : 0, cr: b < 0 ? -b : 0 }; }).filter((r) => r.dr || r.cr);
    return { rows, dr: sum(rows, (r) => r.dr), cr: sum(rows, (r) => r.cr) };
  };

  /* ---------- member sub-ledgers ---------- */
  E.savings = (d, m, upTo) => -E.bal(d, '2000', (l) => l.m === m, upTo);
  E.finesOwed = (d, m) => E.bal(d, '1150', (l) => l.m === m);
  E.loansOf = (d, m) => d.loans.filter((x) => x.member === m);
  E.loanPrincipalOut = (d, loanId) => E.bal(d, '1100', (l) => l.loan === loanId);
  E.pledgesGiven = (d, m) => sum(d.loans.filter((x) => ['pending', 'approved', 'active'].includes(x.status)).flatMap((x) => x.guarantors.filter((g) => g.m === m && g.accepted !== false)), (g) => g.amount);
  E.freeSavings = (d, m) => { const own = sum(E.loansOf(d, m).filter((x) => x.status === 'active'), (x) => E.loanPrincipalOut(d, x.id)); const s = E.savings(d, m); return r2(Math.max(0, s - E.pledgesGiven(d, m) - Math.min(s, own))); };

  /* ---------- dues ---------- */
  // due dates for a period: monthly → one date (dueDay); weekly → every Saturday in the month
  E.dueDates = (p, s) => { const [y, mo] = p.split('-').map(Number); if (s.frequency !== 'weekly') return [new Date(y, mo - 1, s.dueDay, 18).getTime()]; const out = []; for (let day = 1; day <= new Date(y, mo, 0).getDate(); day++) { const dt = new Date(y, mo - 1, day, 18); if (dt.getDay() === 6) out.push(dt.getTime()); } return out; };
  E.raiseDues = (d, p) => {
    const s = d.settings; const made = [];
    d.members.filter((m) => m.status === 'active' && m.joined <= E.pEnd(p)).forEach((m) => E.dueDates(p, s).forEach((due, i) => {
      [['savings', s.frequency === 'weekly' ? s.savingsWeekly : s.savingsAmt], ['mgr', s.frequency === 'weekly' ? s.mgrWeekly : s.mgrAmt]].forEach(([kind, amount]) => {
        if (!amount) return; const key = `${m.id}:${p}:${kind}:${i}`; if (d.dues.some((x) => x.key === key)) return; const x = { key, m: m.id, period: p, kind, amount, paid: 0, due }; d.dues.push(x); made.push(x);
      });
    }));
    return made;
  };
  E.duesOpen = (d, m, now = Infinity) => d.dues.filter((x) => x.m === m && x.paid < x.amount && x.due - 20 * 864e5 <= now).sort((a, b) => a.due - b.due || (a.kind === 'mgr' ? -1 : 1));
  E.arrears = (d, m, now) => sum(d.dues.filter((x) => x.m === m && x.paid < x.amount && x.due < now), (x) => x.amount - x.paid);

  /* ---------- receiving money from a member ---------- */
  // order: fines owed → merry-go-round dues → savings dues → loan instalments due → excess to savings
  E.receive = (d, m, amount, t, ref, cashAcc = '1020', now = t) => {
    let left = r2(amount); const lines = [{ a: cashAcc, dr: amount }]; const parts = [];
    const fine = Math.min(left, E.finesOwed(d, m)); if (fine > 0) { lines.push({ a: '1150', cr: fine, m }); parts.push(['Fines', fine]); left = r2(left - fine); }
    E.duesOpen(d, m, now).forEach((x) => { if (left <= 0) return; const take = r2(Math.min(left, x.amount - x.paid)); x.paid = r2(x.paid + take); left = r2(left - take); if (x.kind === 'mgr') { lines.push({ a: '2100', cr: take, m, period: x.period }); parts.push(['Merry-go-round ' + E.pLabel(x.period), take]); } else { lines.push({ a: '2000', cr: take, m }); parts.push(['Savings ' + E.pLabel(x.period), take]); } });
    E.loansOf(d, m).filter((ln) => ln.status === 'active').forEach((ln) => ln.schedule.filter((i) => i.due <= now + 10 * 864e5).forEach((i) => {
      if (left <= 0) return; const oi = r2(i.interest - i.paidI), op = r2(i.principal - i.paidP);
      const ti = r2(Math.min(left, oi)); if (ti > 0) { i.paidI = r2(i.paidI + ti); left = r2(left - ti); lines.push({ a: '4000', cr: ti, m, loan: ln.id }); }
      const tp = r2(Math.min(left, op)); if (tp > 0) { i.paidP = r2(i.paidP + tp); left = r2(left - tp); lines.push({ a: '1100', cr: tp, m, loan: ln.id }); }
      if (ti + tp > 0) parts.push(['Loan ' + ln.no + ' instalment ' + i.n, r2(ti + tp)]);
    }));
    if (left > 0) { lines.push({ a: '2000', cr: left, m }); parts.push(['Extra savings', left]); }
    const je = E.post(d, { t, ref, desc: 'Contribution received', member: m, lines, parts });
    d.loans.filter((ln) => ln.member === m && ln.status === 'active').forEach((ln) => E.checkCleared(d, ln, t));
    return je;
  };

  /* ---------- fines ---------- */
  E.fine = (d, m, amount, reason, t) => E.post(d, { t, ref: 'FINE', desc: 'Fine: ' + reason, member: m, lines: [{ a: '1150', dr: amount, m, reason }, { a: '4100', cr: amount, m }] });
  // one late fine per member per period when any due is unpaid after due + grace
  E.runLateFines = (d, now) => {
    const s = d.settings; const out = [];
    const byMP = {}; d.dues.filter((x) => x.paid < x.amount && now > x.due + s.graceDays * 864e5).forEach((x) => { byMP[x.m + '|' + x.period] = x; });
    Object.keys(byMP).forEach((k) => { if (d.fined[k]) return; d.fined[k] = true; const [m, p] = k.split('|'); out.push(E.fine(d, m, s.lateFine, 'late contribution ' + E.pLabel(p), byMP[k].due + (s.graceDays + 1) * 864e5)); });
    return out;
  };
  E.waiveFine = (d, m, amount, reason, t) => E.post(d, { t, ref: 'WAIVER', desc: 'Fine waived: ' + reason, member: m, lines: [{ a: '4100', dr: amount, m }, { a: '1150', cr: amount, m }] });

  /* ---------- loans ---------- */
  E.schedule = (P, months, method, rate, start) => {
    const out = []; const r = rate / 100; let bal = P;
    const due = (n) => { const d = new Date(start); return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28), 18).getTime(); };
    if (method === 'reducing') {
      const pmt = r ? (P * r) / (1 - Math.pow(1 + r, -months)) : P / months;
      for (let n = 1; n <= months; n++) { const i = r2(bal * r); let p = r2(pmt - i); if (n === months) p = r2(bal); bal = r2(bal - p); out.push({ n, due: due(n), principal: p, interest: i, paidP: 0, paidI: 0 }); }
    } else {
      const totalI = method === 'flat-loan' ? r2(P * r) : r2(P * r * months); const pp = r2(P / months), ii = r2(totalI / months);
      for (let n = 1; n <= months; n++) { const p = n === months ? r2(P - pp * (months - 1)) : pp; const i = n === months ? r2(totalI - ii * (months - 1)) : ii; out.push({ n, due: due(n), principal: p, interest: i, paidP: 0, paidI: 0 }); }
    }
    return out;
  };
  // eligibility: amount ≤ multiple × savings; any amount above the borrower's free savings must be pledged by guarantors from their free savings
  E.appraise = (d, m, amount, guarantors = []) => {
    const s = d.settings.loan; const sav = E.savings(d, m); const limit = r2(sav * s.multiple); const free = E.freeSavings(d, m);
    const cover = r2(Math.max(0, amount - free)); const pledged = sum(guarantors, (g) => g.amount);
    const gIssues = guarantors.filter((g) => g.amount > E.freeSavings(d, g.m) || g.m === m).map((g) => g.m);
    const banned = d.loans.some((x) => x.member === m && x.banUntil && x.banUntil > Date.now());
    const active = d.loans.some((x) => x.member === m && ['pending', 'approved', 'active'].includes(x.status));
    const ok = amount > 0 && amount <= limit && pledged >= cover && !gIssues.length && !banned && !active;
    return { sav, limit, free, cover, pledged, gIssues, banned, active, ok, reasons: [amount > limit ? `Above the limit of ${s.multiple}× savings` : '', pledged < cover ? 'Guarantors must pledge the amount above the borrower’s free savings' : '', gIssues.length ? 'A guarantor is pledging more than their free savings' : '', banned ? 'Borrower is in a ban period after late repayment' : '', active ? 'Borrower already has a loan in progress' : ''].filter(Boolean) };
  };
  E.disburse = (d, ln, t, cashAcc = '1020', ref = '') => { ln.status = 'active'; ln.disbursed = t; ln.schedule = E.schedule(ln.amount, ln.months, ln.method, ln.rate, t); return E.post(d, { t, ref: ref || ln.no, desc: 'Loan disbursed ' + ln.no, member: ln.member, lines: [{ a: '1100', dr: ln.amount, m: ln.member, loan: ln.id }, { a: cashAcc, cr: ln.amount }] }); };
  E.loanDue = (ln, now) => sum(ln.schedule.filter((i) => i.due <= now), (i) => i.principal + i.interest - i.paidP - i.paidI);
  E.loanOutstanding = (ln) => sum(ln.schedule, (i) => i.principal + i.interest - i.paidP - i.paidI);
  E.checkCleared = (d, ln, t) => { if (ln.status === 'active' && E.loanOutstanding(ln) <= 0.004) { ln.status = 'cleared'; ln.cleared = t; const late = ln.schedule.some((i) => i.lateFined); if (late && d.settings.loan.banMonths) ln.banUntil = t + d.settings.loan.banMonths * 30 * 864e5; } };
  E.runLoanPenalties = (d, now) => { const out = []; d.loans.filter((ln) => ln.status === 'active').forEach((ln) => ln.schedule.forEach((i) => { if (i.lateFined || now <= i.due + d.settings.graceDays * 864e5) return; if (i.principal + i.interest - i.paidP - i.paidI > 0.004) { i.lateFined = true; out.push(E.fine(d, ln.member, d.settings.loan.lateFine, `late loan instalment ${ln.no} #${i.n}`, i.due + (d.settings.graceDays + 1) * 864e5)); } })); return out; };

  /* ---------- approvals (maker-checker, 2 of the officials, never the maker) ---------- */
  E.officials = (d) => d.members.filter((m) => ['Chairperson', 'Treasurer', 'Secretary'].includes(m.role) && m.status === 'active');
  E.canApprove = (d, a, who) => { const m = d.members.find((x) => x.id === who); if (!m || !['Chairperson', 'Treasurer', 'Secretary'].includes(m.role)) return 'Only officials approve'; if (a.maker === who) return 'The person who made the request cannot approve it'; if (a.approvals.some((x) => x.by === who)) return 'Already approved by you'; if (E.beneficiary(d, a) === who) return 'You cannot approve a payment to yourself; another official must'; if (a.status !== 'pending') return 'Not pending'; return ''; };
  // who receives the money (an official may not approve a payment to themselves)
  E.beneficiary = (d, a) => { if (a.beneficiary) return a.beneficiary; if (a.kind === 'Loan') return (d.loans.find((x) => x.id === a.ref) || {}).member || null; if (a.kind === 'Merry-go-round payout') return ((d.rounds || []).find((x) => x.id === a.ref) || {}).member || null; if (a.kind === 'Fine waiver' || a.kind === 'Member exit') return a.ref; return null; };
  /* ---------- member exit: savings less fines and the exit charge; blocked while the member owes a loan or guarantees one ---------- */
  E.exitQuote = (d, mId, chargePct, reason) => {
    const savings = r2(E.savings(d, mId)); const fines = r2(Math.max(0, E.finesOwed(d, mId))); const loanOut = r2(sum(E.loansOf(d, mId).filter((x) => x.status === 'active'), (x) => E.loanOutstanding(x)));
    const guarantees = d.loans.filter((x) => ['pending', 'approved', 'active'].includes(x.status) && x.member !== mId && x.guarantors.some((g) => g.m === mId));
    const charge = reason === 'Deceased' ? 0 : r2((Math.max(0, savings - fines) * (chargePct || 0)) / 100); const refund = r2(Math.max(0, savings - fines - charge));
    const blockers = []; if (loanOut > 0) blockers.push(`Has a loan balance of KES ${loanOut.toLocaleString('en-KE')}; clear it or offset it first`); if (guarantees.length) blockers.push(`Guarantees ${guarantees.length} active loan${guarantees.length > 1 ? 's' : ''} (${guarantees.map((x) => x.no).join(', ')}); a substitute guarantor is needed`);
    return { savings, fines, charge, refund, loanOut, guarantees: guarantees.map((x) => x.id), blockers };
  };
  E.exitMember = (d, m, q, t, reason, ref = '', from = '1010') => {
    const lines = [{ a: '2000', dr: q.savings, m: m.id }]; if (q.fines) lines.push({ a: '1150', cr: Math.min(q.fines, q.savings), m: m.id }); if (q.charge) lines.push({ a: '4300', cr: q.charge }); if (q.refund) lines.push({ a: from, cr: q.refund });
    const je = q.savings > 0 ? E.post(d, { t, ref: ref || 'EXIT', desc: `Exit of ${m.name} (${reason}): savings refunded less fines and exit charge`, member: m.id, lines }) : null;
    m.status = 'left'; m.exitDate = t; m.exitReason = reason; m.mgrPos = 0; return je;
  };
  E.approve = (d, a, who, t) => { const why = E.canApprove(d, a, who); if (why) return { ok: false, why }; a.approvals.push({ by: who, t }); if (a.approvals.length >= d.settings.approvalsNeeded) a.status = 'approved'; return { ok: true, approved: a.status === 'approved' }; };

  /* ---------- merry-go-round ---------- */
  E.rotation = (d) => d.members.filter((m) => m.status === 'active' && m.mgrPos).sort((a, b) => a.mgrPos - b.mgrPos);
  E.mgrPot = (d, p) => -E.bal(d, '2100', (l) => l.period === p);
  E.mgrExpected = (d, p) => sum(d.dues.filter((x) => x.period === p && x.kind === 'mgr'), (x) => x.amount);
  E.payMgr = (d, round, t, cashAcc = '1020', ref = '') => { const amt = E.mgrPot(d, round.period); round.paid = amt; round.paidAt = t; return E.post(d, { t, ref: ref || 'MGR', desc: `Merry-go-round ${E.pLabel(round.period)} paid out`, member: round.member, lines: [{ a: '2100', dr: amt, period: round.period, m: round.member }, { a: cashAcc, cr: amt }] }); };

  /* ---------- investments ---------- */
  const INV_ACC = { 'T-bill': '1200', MMF: '1210', Land: '1220', Shares: '1230' };
  E.invAcc = (k) => INV_ACC[k];
  E.buyInvestment = (d, inv, t, from = '1010') => { inv.status = 'held'; return E.post(d, { t, ref: inv.no, desc: `Bought ${inv.name}`, lines: [{ a: INV_ACC[inv.kind], dr: inv.cost, inv: inv.id }, { a: from, cr: inv.cost }] }); };
  E.invIncome = (d, inv, gross, whtRate, t, desc, to = '1010') => { const wht = r2((gross * whtRate) / 100); inv.income.push({ t, gross, wht, net: r2(gross - wht), desc }); return E.post(d, { t, ref: inv.no, desc: `${desc} – ${inv.name}`, lines: [{ a: to, dr: r2(gross - wht) }, { a: '5200', dr: wht }, { a: '4200', cr: gross, inv: inv.id }] }); };
  // T-bill at maturity: face value received; discount is interest, 15% WHT deducted at source
  E.matureTbill = (d, inv, t, whtRate = 15, to = '1010') => { const interest = r2(inv.face - inv.cost); const wht = r2((interest * whtRate) / 100); inv.status = 'matured'; inv.income.push({ t, gross: interest, wht, net: r2(interest - wht), desc: 'Interest at maturity' }); return E.post(d, { t, ref: inv.no, desc: `Matured ${inv.name}`, lines: [{ a: to, dr: r2(inv.face - wht) }, { a: '5200', dr: wht }, { a: '1200', cr: inv.cost, inv: inv.id }, { a: '4200', cr: interest, inv: inv.id }] }); };
  E.carrying = (d, inv) => r2(E.bal(d, INV_ACC[inv.kind], (l) => l.inv === inv.id) + E.bal(d, '1290', (l) => l.inv === inv.id));
  E.revalue = (d, inv, value, t, note) => { const diff = r2(value - E.carrying(d, inv)); inv.valuations.push({ t, value, note }); if (!diff) return null; return E.post(d, { t, ref: inv.no, desc: `Revaluation of ${inv.name}`, lines: diff > 0 ? [{ a: '1290', dr: diff, inv: inv.id }, { a: '3100', cr: diff, inv: inv.id }] : [{ a: '3100', dr: -diff, inv: inv.id }, { a: '1290', cr: -diff, inv: inv.id }] }); };

  /* ---------- income statement, balance sheet, cash book ---------- */
  E.fyRange = (d, fy) => { const s = d.settings.fyStart || 1; const start = new Date(fy - (s === 1 ? 0 : 1), s - 1, 1).getTime(); const end = new Date(fy - (s === 1 ? 0 : 1) + 1, s - 1, 1).getTime() - 1; return [start, end]; };
  E.incomeStatement = (d, from, to) => {
    const rows = E.COA.filter(([, , t]) => t === 'I' || t === 'X').map(([code, name, type]) => ({ code, name, type, amount: type === 'I' ? -E.bal(d, code, undefined, to, from) : E.bal(d, code, undefined, to, from) })).filter((r) => r.amount);
    const income = sum(rows.filter((r) => r.type === 'I'), (r) => r.amount), expenses = sum(rows.filter((r) => r.type === 'X'), (r) => r.amount);
    return { rows, income, expenses, surplus: r2(income - expenses) };
  };
  E.balanceSheet = (d, upTo = Infinity) => {
    const g = (code) => E.bal(d, code, undefined, upTo);
    const assets = E.COA.filter((a) => a[2] === 'A').map(([code, name]) => ({ code, name, amount: g(code) })).filter((r) => r.amount);
    const liab = E.COA.filter((a) => a[2] === 'L').map(([code, name]) => ({ code, name, amount: -g(code) })).filter((r) => r.amount);
    const cumSurplus = -sum(E.COA.filter((a) => a[2] === 'I' || a[2] === 'X'), (a) => g(a[0]));
    const equity = [{ code: '3000', name: 'Retained surplus (after dividends)', amount: r2(-g('3000') + cumSurplus) }, { code: '3100', name: 'Revaluation reserve', amount: -g('3100') }].filter((r) => r.amount);
    const A = sum(assets, (r) => r.amount), Lb = sum(liab, (r) => r.amount), Q = sum(equity, (r) => r.amount);
    return { assets, liab, equity, A, L: Lb, Q, balanced: Math.abs(A - Lb - Q) < 0.01 };
  };
  E.cashBook = (d, from, to) => E.CASH.map((code) => { const opening = E.bal(d, code, undefined, from - 1); const lines = d.journal.filter((j) => j.t >= from && j.t <= to).flatMap((j) => j.lines.filter((l) => l.a === code).map((l) => ({ t: j.t, ref: j.ref, desc: j.desc, member: j.member, dr: l.dr || 0, cr: l.cr || 0 }))); const inn = sum(lines, (l) => l.dr), out = sum(lines, (l) => l.cr); return { code, name: E.accName(code), opening, in: inn, out, closing: r2(opening + inn - out), lines }; });
  // every control account must equal the sum of its member sub-ledgers
  E.checks = (d, upTo = Infinity) => {
    const f = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
    const tb = E.trialBalance(d, upTo); const bs = E.balanceSheet(d, upTo);
    const sav = sum(d.members, (m) => E.savings(d, m.id, upTo)); const savCtl = -E.bal(d, '2000', undefined, upTo);
    const loanSub = sum(d.loans, (ln) => E.bal(d, '1100', (l) => l.loan === ln.id, upTo)); const loanCtl = E.bal(d, '1100', undefined, upTo);
    const sched = sum(d.loans.filter((x) => x.status === 'active' || x.status === 'cleared'), (ln) => sum(ln.schedule, (i) => i.principal - i.paidP));
    const mgr = sum([...new Set(d.dues.map((x) => x.period))], (p) => -E.bal(d, '2100', (l) => l.period === p, upTo)); const mgrCtl = -E.bal(d, '2100', undefined, upTo);
    return [
      ['Trial balance: debits equal credits', Math.abs(tb.dr - tb.cr) < 0.01, `${f(tb.dr)} / ${f(tb.cr)}`],
      ['Balance sheet: assets equal liabilities plus members’ funds', bs.balanced, `${f(bs.A)} = ${f(bs.L)} + ${f(bs.Q)}`],
      ['Members’ savings ledger equals the savings account', Math.abs(sav - savCtl) < 0.01, `${f(sav)} / ${f(savCtl)}`],
      ['Loan ledger equals the loans account', Math.abs(loanSub - loanCtl) < 0.01, `${f(loanSub)} / ${f(loanCtl)}`],
      ['Loan schedules equal the loans account', upTo !== Infinity || Math.abs(sched - loanCtl) < 0.01, `${f(sched)} / ${f(loanCtl)}`],
      ['Merry-go-round by month equals the payable account', Math.abs(mgr - mgrCtl) < 0.01, `${f(mgr)} / ${f(mgrCtl)}`],
    ];
  };

  /* ---------- dividends ---------- */
  // pro rata to savings (closing balance, or shilling-months), floored to the shilling, leftover shillings to the largest fractions
  E.dividends = (d, fy, retainPct, basis = 'closing') => {
    const [from, to] = E.fyRange(d, fy); const is = E.incomeStatement(d, from, to); const retained = r2((Math.max(0, is.surplus) * retainPct) / 100); const pool = Math.floor(Math.max(0, is.surplus - retained));
    const members = d.members.filter((m) => m.joined <= to);
    const weight = (m) => { if (basis === 'closing') return E.savings(d, m.id, to); let w = 0; for (let k = 0; k < 12; k++) { const t = new Date(new Date(from).getFullYear(), new Date(from).getMonth() + k + 1, 1).getTime() - 1; w += Math.max(0, E.savings(d, m.id, t)); } return w; };
    const ws = members.map((m) => ({ m: m.id, w: Math.max(0, weight(m)) })); const W = sum(ws, (x) => x.w);
    const raw = ws.map((x) => ({ ...x, exact: W ? (pool * x.w) / W : 0 })); raw.forEach((x) => (x.amount = Math.floor(x.exact)));
    let left = pool - raw.reduce((s, x) => s + x.amount, 0); raw.slice().sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact))).forEach((x) => { if (left > 0 && x.w > 0) { x.amount += 1; left--; } });
    return { fy, from, to, surplus: is.surplus, retained, pool, basis, rows: raw, total: raw.reduce((s, x) => s + x.amount, 0) };
  };
  E.declareDividends = (d, dv, t, credit = 'savings') => {
    const je = E.post(d, { t, ref: 'DIV' + dv.fy, desc: `Dividends declared for ${dv.fy}`, lines: [{ a: '3000', dr: dv.total }, ...dv.rows.filter((x) => x.amount).map((x) => ({ a: '2200', cr: x.amount, m: x.m }))] });
    const pay = E.post(d, { t: t + 1, ref: 'DIV' + dv.fy, desc: credit === 'savings' ? 'Dividends credited to savings' : 'Dividends paid to members', lines: [...dv.rows.filter((x) => x.amount).map((x) => ({ a: '2200', dr: x.amount, m: x.m })), ...(credit === 'savings' ? dv.rows.filter((x) => x.amount).map((x) => ({ a: '2000', cr: x.amount, m: x.m })) : [{ a: '1020', cr: dv.total }])] });
    return [je, pay];
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.ChamaEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
