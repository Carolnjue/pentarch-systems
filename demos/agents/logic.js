/* Pentarch Agent Portal — commission, clawback, payout and tax rules. Pure functions, used by the app and the unit checks.
   Programme rules: Pentarch Systems agent programme (levels, 7-day release, 60-day clawback, 30-day lead hold). by Pentarch Systems */
(function (root) {
  'use strict';
  const L = {};
  const DAY = 864e5;
  L.LEVELS = {
    agent: { name: 'Agent', y1: 0.20, y2: 0, after: 0, bonusMult: 1 },
    senior: { name: 'Senior agent', y1: 0.25, y2: 0.05, after: 0, bonusMult: 1.2 },
    reseller: { name: 'Reseller', y1: 0.30, y2: 0.10, after: 0.10, bonusMult: 1 },
  };
  L.RELEASE_DAYS = 7; L.CLAWBACK_DAYS = 60; L.LEAD_HOLD_DAYS = 30; L.PASS_MARK = 0.7; L.CERT_DAYS = 365;

  /* ---------- dates ---------- */
  const ymd = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  L.ymd = ymd;
  L.isWorkingDay = (t, holidays) => { const d = new Date(t).getDay(); return d !== 0 && d !== 6 && !(holidays || []).includes(ymd(t)); };
  L.addWorkingDays = (t, n, holidays) => { let x = new Date(t); x.setHours(12, 0, 0, 0); let k = 0; while (k < n) { x = new Date(x.getTime() + DAY); if (L.isWorkingDay(x.getTime(), holidays)) k++; } return x.getTime(); };
  L.nextWorkingDay = (t, holidays) => { let x = new Date(t); x.setHours(12, 0, 0, 0); while (!L.isWorkingDay(x.getTime(), holidays)) x = new Date(x.getTime() + DAY); return x.getTime(); };

  /* ---------- commission ---------- */
  // rate for the n-th paid month (1-based) at a level
  L.rateFor = (level, monthIndex) => { const lv = L.LEVELS[level] || L.LEVELS.agent; if (monthIndex <= 12) return lv.y1; if (monthIndex <= 24) return lv.y2; return lv.after; };
  // a client payment produces a commission line. payment {base, clearedAt, monthIndex, kind:'software'|'setup'}; base is never shown in the UI
  L.commissionFor = (payment, level, bonusTable) => {
    if (payment.trial) return 0;
    if (payment.kind === 'setup') { const b = (bonusTable || {})[payment.product] || 0; return Math.round(b * (L.LEVELS[level] || L.LEVELS.agent).bonusMult); }
    return Math.round(payment.base * L.rateFor(level, payment.monthIndex));
  };
  L.dueDate = (clearedAt) => clearedAt + L.RELEASE_DAYS * DAY;
  // line status at time now: held/reversed/paid/in-payout are set explicitly; otherwise pending until due
  L.statusOf = (line, now) => { if (line.status && line.status !== 'pending' && line.status !== 'due') return line.status; return now >= line.due ? 'due' : 'pending'; };
  L.inRefundWindow = (line, now) => line.amount > 0 && now - line.clearedAt < L.CLAWBACK_DAYS * DAY;
  // a refund within 60 days of the client's payment reverses the commission (negative line); later refunds only stop accrual
  L.clawback = (line, refundAt) => (refundAt - line.clearedAt <= L.CLAWBACK_DAYS * DAY ? -line.amount : 0);

  /* ---------- payouts ---------- */
  // lines for one agent: [{amount, status}] (status already resolved). Returns the statement for a run.
  // carried: balance carried from earlier runs (positive or negative)
  L.statement = (lines, carried, whtRate, minPayout) => {
    const due = lines.filter((l) => l.status === 'due');
    const earned = due.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
    const reversals = due.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0);
    const gross = earned + reversals + (carried || 0);
    const wht = gross > 0 ? Math.round(gross * whtRate) : 0;
    const net = gross - wht;
    const pay = net >= minPayout;
    return { earned, reversals, carried: carried || 0, gross, wht: pay ? wht : 0, net: pay ? net : 0, carryForward: pay ? 0 : gross, pay };
  };
  // maker-checker: initiator cannot approve; OTP valid 60 s
  L.canApprove = (run, user, now) => { if (run.initiator === user) return { ok: false, reason: 'The person who prepared a payout run cannot approve it' }; if (!run.otpAt || now - run.otpAt > 60e3) return { ok: false, reason: 'The approval code has expired — request a new one' }; return { ok: true }; };

  /* ---------- leads ---------- */
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  L.normPhone = (p) => { p = String(p || '').replace(/[\s-]/g, ''); if (/^\+?254[17]\d{8}$/.test(p)) return '0' + p.replace(/^\+?254/, ''); return p; };
  // duplicate check: same phone, same email or same business name (normalised) owned by someone else and still protected
  L.conflict = (lead, leads, clients, now) => {
    const ph = L.normPhone(lead.phone), em = norm(lead.email), bn = norm(lead.business);
    const c = (clients || []).find((x) => (ph && L.normPhone(x.phone) === ph) || (bn && norm(x.business) === bn));
    if (c) return { type: 'client', with: c, reason: 'Already a Pentarch client' };
    const l = (leads || []).find((x) => x.id !== lead.id && !['lost', 'won'].includes(x.stage) && L.protectedUntil(x) > now && ((ph && L.normPhone(x.phone) === ph) || (em && norm(x.email) === em) || (bn && norm(x.business) === bn)));
    if (l) return { type: 'lead', with: l, reason: 'Registered by another agent' };
    return null;
  };
  L.protectedUntil = (lead) => (lead.lastActivity || lead.created) + L.LEAD_HOLD_DAYS * DAY;
  L.expired = (lead, now) => !['won', 'lost'].includes(lead.stage) && L.protectedUntil(lead) <= now;

  /* ---------- KYC ---------- */
  L.validPin = (p, kind) => (kind === 'business' ? /^P\d{9}[A-Z]$/ : /^A\d{9}[A-Z]$/).test(String(p || '').toUpperCase());
  L.validId = (n) => /^\d{8,9}$/.test(String(n || ''));
  L.validPhone = (p) => /^0[17]\d{8}$/.test(L.normPhone(p));

  /* ---------- quiz ---------- */
  L.score = (answers, key) => { const right = key.filter((k, i) => answers[i] === k).length; return { right, of: key.length, pct: right / key.length, pass: right / key.length >= L.PASS_MARK }; };

  /* ---------- leaderboard ---------- */
  // rank agents in a group by a metric; returns {rows, me:{place, gapToNext}}
  L.rank = (rows, metric, meId) => {
    const sorted = rows.slice().sort((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
    const i = sorted.findIndex((r) => r.id === meId);
    return { rows: sorted, me: i < 0 ? null : { place: i + 1, of: sorted.length, gapToNext: i === 0 ? 0 : sorted[i - 1][metric] - sorted[i][metric] } };
  };

  /* ---------- buyer-initiated invoice pre-check ---------- */
  L.biiCheck = (rows) => { const seen = {}; return rows.map((r) => { let state = 'ok', why = ''; if (!L.validId(r.idNo)) { state = 'error'; why = 'ID number missing or wrong'; } else if (!(r.amount > 0)) { state = 'error'; why = 'Amount is 0'; } else if (!/^07\d{8}$|^01\d{8}$/.test(L.normPhone(r.phone)) && !/\u2022/.test(r.phone)) { state = 'error'; why = 'Phone must start 07 or 01'; } const k = r.idNo + '|' + r.period; if (state === 'ok' && seen[k]) { state = 'duplicate'; why = 'Same agent and month already listed'; } seen[k] = 1; return Object.assign({}, r, { state, why }); }); };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.AGL = L;
})(typeof window !== 'undefined' ? window : globalThis);
