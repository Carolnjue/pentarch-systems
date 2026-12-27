/* Pentarch Church & NGO — paybill matching, funds, pledges, batches, statements and grant budget rules. Pure functions shared by the app and the node checks. by Pentarch Systems */
(function (root) {
  'use strict';
  const DAY = 864e5;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const lev = (a, b) => { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; };
  const phoneKey = (p) => String(p || '').replace(/\D/g, '').slice(-3) + '|' + String(p || '').replace(/\s/g, '');

  /* ---------- paybill matching ----------
     Account reference conventions (as printed in the bulletin): member number for tithe ("204", "M204"), a fund code
     ("BUILD", "MISSIONS"), or both in either order ("TITHE-204", "204 BUILD"). Blank = offering. Misspelt codes are
     corrected when they are close to one code only. If no member number is given, the sender's phone is tried. */
  const fundByCode = (code, funds) => {
    if (!code) return null; const c = norm(code);
    for (const f of funds) if ([f.code, ...(f.aliases || [])].map(norm).includes(c)) return { fund: f, how: 'exact' };
    if (c.length < 4) return null;
    const near = funds.map((f) => ({ f, d: Math.min(...[f.code, ...(f.aliases || [])].map((a) => lev(c, norm(a)))) })).filter((x) => x.d <= (c.length >= 7 ? 2 : 1)).sort((a, b) => a.d - b.d);
    if (near.length && (near.length === 1 || near[0].d < near[1].d)) return { fund: near[0].f, how: 'corrected' };
    return null;
  };
  // Daraja now masks the payer's number (e.g. 2547•••••341) and gives the M-Pesa first name. A masked number is matched on its
  // last three digits plus the first name, and only when exactly one member fits.
  const masked = (p) => /[•*xX]/.test(String(p || ''));
  const findByPhone = (members, phone, name) => {
    const clean = String(phone || '').replace(/\s/g, ''); if (!clean) return null;
    if (!masked(clean)) return members.find((m) => m.phone && !masked(m.phone) && String(m.phone).replace(/\s/g, '') === clean) || members.find((m) => m.phone && String(m.phone).replace(/\s/g, '') === clean) || null;
    const last3 = clean.replace(/\D/g, '').slice(-3); const first = norm(String(name || '').split(/\s+/)[0]);
    const c = members.filter((m) => m.phone && String(m.phone).replace(/\D/g, '').slice(-3) === last3 && first && norm(m.name.split(/\s+/)[0]) === first);
    return c.length === 1 ? c[0] : null;
  };
  // a name typed as the reference ("JANE WANJIKU TITHE"): every word of two or more name words found in the reference
  const byName = (members, words) => { const ws = words.map(norm).filter((w) => w.length > 1); if (ws.length < 2) return null; const c = members.filter((m) => { const n = m.name.toUpperCase().split(/[^A-Z]+/).filter((x) => x.length > 1); return n.length >= 2 && ws.filter((w) => n.includes(w)).length >= 2; }); return c.length === 1 ? c[0] : null; };
  const match = (tx, { members, funds, defaultFund = 'tithe', blankFund = 'offering', paybills = [] }) => {
    const ref = String(tx.ref || '').toUpperCase().trim();
    const pb = paybills.find((p) => p.no === tx.paybill); if (pb && pb.fundId) { blankFund = pb.fundId; defaultFund = pb.fundId; }
    const byPhone = findByPhone(members, tx.phone, tx.name);
    if (!norm(ref)) return { status: 'matched', memberId: byPhone ? byPhone.id : null, fundId: blankFund, how: byPhone ? 'blank reference, giver found by phone' : 'blank reference, anonymous offering' };
    const parts = ref.replace(/([A-Z])(\d)/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1 $2').split(/[^A-Z0-9]+/).filter(Boolean);
    let member = null, fund = null, how = [];
    const words = [];
    parts.forEach((p) => {
      if (/^\d{1,5}$/.test(p) || /^M\d{1,5}$/.test(p)) { const n = Number(p.replace('M', '')); const m = members.find((x) => x.no === n); if (m) member = m; else words.push(p); }
      else if (p === 'M') { /* stray prefix */ } else words.push(p);
    });
    let fundWord = '';
    if (words.length) { const whole = fundByCode(words.join(''), funds); const each = words.map((w) => ({ w, r: fundByCode(w, funds) })).find((x) => x.r); const r = whole || (each && each.r); if (r) { fund = r.fund; fundWord = whole ? words.join(' ') : each.w; if (r.how === 'corrected') how.push(`"${fundWord}" read as ${r.fund.code}`); } }
    if (!member) { const rest = fund && fundWord && !fundWord.includes(' ') ? words.filter((w) => w !== fundWord) : fund ? [] : words; const nm = byName(members, rest); if (nm) { member = nm; how.push('name in the reference'); if (!fund && rest.length === words.length) { fund = funds.find((f) => f.id === defaultFund); how.push('name only, so ' + (fund ? fund.code.toLowerCase() : 'default fund')); } } }
    if (!member && byPhone) { member = byPhone; how.push(masked(tx.phone) ? 'giver found by last digits and M-Pesa name' : 'giver found by phone'); }
    if (!fund && member && !words.length) { fund = funds.find((f) => f.id === defaultFund); how.push('member number only, so tithe'); }
    if (fund) return { status: 'matched', memberId: member ? member.id : null, fundId: fund.id, how: how.join('; ') || 'exact' };
    // suggestions for the treasurer, best first
    const sugg = funds.map((f) => ({ fundId: f.id, d: Math.min(...[f.code, ...(f.aliases || [])].map((a) => lev(norm(words.join('')), norm(a)))) })).sort((a, b) => a.d - b.d).slice(0, 3);
    return { status: 'unmatched', memberId: member ? member.id : null, fundId: null, how: member ? 'member found, fund code not recognised' : 'reference not recognised', sugg };
  };
  // same phone, amount and reference within 10 minutes = probable double payment
  // an M-Pesa receipt already posted (a replayed callback) is ignored, never posted twice
  const replayed = (tx, posted) => !!(tx.receipt && posted.some((g) => g.receipt === tx.receipt));
  const duplicates = (txs) => { const out = new Set(); const s = txs.slice().sort((a, b) => a.t - b.t); for (let i = 1; i < s.length; i++) for (let j = i - 1; j >= 0 && s[i].t - s[j].t <= 10 * 6e4; j--) if (s[i].phone === s[j].phone && s[i].amount === s[j].amount && norm(s[i].ref) === norm(s[j].ref)) out.add(s[i].id); return out; };

  /* ---------- cash batches ---------- */
  const DENOMS = [1000, 500, 200, 100, 50, 40, 20, 10, 5, 1];
  const countTotal = (counts) => r2(sum(DENOMS, (d) => d * (Number(counts[d]) || 0)));
  const batchCheck = (b, user) => {
    if (!b.counters || b.counters.length < 2 || b.counters[0] === b.counters[1]) return 'Two different counters must sign the count';
    if (b.counters.includes(user)) return 'A counter cannot commit their own count';
    const lines = r2(sum(b.lines || [], (l) => l.amount)); const cash = countTotal(b.counts || {});
    if (Math.abs(lines + r2(b.loose || 0) - cash) > 0.001) return `Count (${cash}) does not equal envelopes (${lines}) plus loose offering (${r2(b.loose || 0)})`;
    return '';
  };

  /* ---------- funds and periods ---------- */
  // gifts: {fundId, amount, t, status:'posted'}; expenses: {fundId, amount, t (paid), status:'paid'}
  const fundMovement = ({ funds, gifts, expenses, from, to, opening }) => funds.map((f) => {
    const inc = (a, b) => r2(sum(gifts.filter((g) => g.fundId === f.id && !g.inKind && g.t >= a && g.t < b), (g) => g.amount));
    const exp = (a, b) => r2(sum(expenses.filter((e) => e.fundId === f.id && e.status === 'paid' && e.paidAt >= a && e.paidAt < b), (e) => e.amount));
    const open = r2((opening[f.id] || 0) + inc(0, from) - exp(0, from));
    const i = inc(from, to), e = exp(from, to);
    return { fundId: f.id, name: f.name, restricted: !!f.restricted, opening: open, income: i, expenses: e, closing: r2(open + i - e) };
  });
  const levy = (gifts, fundIds, pct, from, to) => { const base = r2(sum(gifts.filter((g) => fundIds.includes(g.fundId) && g.t >= from && g.t < to), (g) => g.amount)); return { base, due: r2(base * pct / 100) }; };

  /* ---------- pledges ---------- */
  // a household pledge counts gifts from anyone in the household to the campaign fund inside the campaign dates
  const pledgeProgress = (p, camp, gifts, members, now) => {
    const who = p.householdId ? members.filter((m) => m.householdId === p.householdId).map((m) => m.id) : [p.memberId];
    const given = r2(sum(gifts.filter((g) => who.includes(g.memberId) && g.fundId === camp.fundId && g.t >= camp.from && g.t <= camp.to), (g) => g.amount));
    const frac = Math.max(0, Math.min(1, (now - camp.from) / (camp.to - camp.from)));
    const expected = r2(p.amount * frac);
    const state = given >= p.amount ? 'fulfilled' : given + 0.5 >= expected * 0.9 ? 'on track' : 'behind';
    return { given, balance: r2(Math.max(0, p.amount - given)), pct: p.amount ? given / p.amount : 0, expected, state, beyond: r2(Math.max(0, given - p.amount)) };
  };
  const campaignTotal = (camp, gifts) => r2(sum(gifts.filter((g) => g.fundId === camp.fundId && g.t >= camp.from && g.t <= camp.to), (g) => g.amount));

  /* ---------- statements ---------- */
  const statement = (memberIds, gifts, year) => { const from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime(); const gs = gifts.filter((g) => memberIds.includes(g.memberId) && g.t >= from && g.t < to).sort((a, b) => a.t - b.t); const byFund = {}; const byMonth = Array(12).fill(0); gs.forEach((g) => { byFund[g.fundId] = r2((byFund[g.fundId] || 0) + g.amount); byMonth[new Date(g.t).getMonth()] = r2(byMonth[new Date(g.t).getMonth()] + g.amount); }); return { gifts: gs, byFund, byMonth, total: r2(sum(gs, (g) => g.amount)) }; };

  /* ---------- vouchers ---------- */
  const voucherCheck = (v, action, user, policy) => {
    if (action === 'approve') { if (v.requestedBy === user) return 'You requested this voucher; someone else must approve it'; if ((v.approvals || []).includes(user)) return 'You have already approved it'; }
    if (action === 'approve' && v.payee && user && String(v.payee).toLowerCase().includes(String(user).split(' (')[0].toLowerCase())) return 'You cannot approve a payment to yourself';
    if (action === 'pay') { const q = quoteCheck(v, policy); if (q) return q; const need = v.amount > policy.secondApprovalOver ? 2 : 1; if ((v.approvals || []).length < need) return need === 2 ? `Over ${policy.secondApprovalOver}: needs two approvals` : 'Needs approval first'; if (v.method === 'Cash' && v.amount > policy.pettyCashLimit) return `Cash payments are limited to ${policy.pettyCashLimit}; pay by M-Pesa or bank`; }
    return '';
  };
  /* withholding tax on payments to suppliers (resident rates): professional/management/training 5%, contractual 3% */
  const WHT = { none: 0, professional: 5, contractual: 3 };
  const whtFor = (v, policy) => { const pc = WHT[v.whtKind || 'none'] || 0; if (!pc || v.amount < (policy.whtThreshold || 0)) return { pct: 0, wht: 0, net: r2(v.amount) }; const wht = r2(v.amount * pc / 100); return { pct: pc, wht, net: r2(v.amount - wht) }; };
  // tax withheld is due within five working days of paying the supplier
  const workingDaysAfter = (t, n, closed = []) => { let x = t, k = 0; while (k < n) { x += DAY; const dw = new Date(x).getDay(); const iso = new Date(x).toDateString(); if (dw !== 0 && dw !== 6 && !closed.some((c) => new Date(c).toDateString() === iso)) k++; } return x; };
  // quotations: above the threshold, three written quotes or a written sole-source reason
  const quoteCheck = (v, policy) => (v.amount > (policy.quoteOver || Infinity) && (v.quotes || 0) < 3 && !String(v.soleReason || '').trim() ? `Over ${policy.quoteOver}: attach three quotations or give a sole-source reason` : '');
  const available = (fundRow) => fundRow.closing; // restricted funds are only spent on their own purpose

  /* ---------- grants: budget vs actual ---------- */
  // amounts in the grant currency; KES expenses are converted at the donor's agreed rate
  const bva = (grant, expenses, now) => {
    const start = grant.from, end = grant.to; const frac = Math.max(0, Math.min(1, (now - start) / (end - start)));
    const thr = grant.threshold || (grant.amount * (grant.rate || 1) > 13e6 ? 10 : 20);
    const rows = grant.lines.map((l) => { const actual = r2(sum(expenses.filter((e) => e.grantId === grant.id && e.lineId === l.id && e.status === 'paid'), (e) => e.amount / (grant.rate || 1))); const expected = r2(l.budget * frac); const variance = r2(actual - expected); const vpct = expected ? variance / expected : 0; return { ...l, actual, expected, variance, vpct, spentPct: l.budget ? actual / l.budget : 0, flag: Math.abs(vpct) * 100 >= thr && expected > 0, near: l.budget && actual / l.budget >= 0.9 }; });
    const total = { budget: r2(sum(rows, (r) => r.budget)), actual: r2(sum(rows, (r) => r.actual)), expected: r2(sum(rows, (r) => r.expected)) };
    const received = r2(sum(grant.tranches.filter((t) => t.received), (t) => t.amount));
    return { rows, total, frac, thr, received, cash: r2(received - total.actual) };
  };
  /* annual budget (church): year-to-date actual against the budget for the months gone; flag when more than 10% off */
  const budgetYtd = ({ budget, gifts, expenses, year, now, flagPct = 10 }) => { const from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime(); const frac = Math.max(0, Math.min(1, (now - from) / (to - from)));
    return budget.map((b) => { const actual = r2(b.kind === 'income' ? sum(gifts.filter((g) => b.funds.includes(g.fundId) && g.t >= from && g.t < Math.min(to, now + 1) && !g.inKind), (g) => g.amount) : sum(expenses.filter((e) => e.status === 'paid' && b.funds.includes(e.fundId) && (!b.match || new RegExp(b.match, 'i').test(e.payee + ' ' + e.desc)) && e.paidAt >= from && e.paidAt < to), (e) => e.amount)); const ytd = r2(b.annual * frac); const v = ytd ? (actual - ytd) / ytd : 0; return { ...b, ytd, actual, variance: r2(actual - ytd), vpct: v, flag: Math.abs(v) * 100 > flagPct }; }); };
  /* sources and uses of funds for the annual report: income by source type, spending by fund class */
  const sourcesUses = ({ funds, gifts, expenses, from, to }) => { const inR = (t) => t >= from && t < to; const src = {}; gifts.filter((g) => inR(g.t)).forEach((g) => { const k = g.inKind ? 'Gifts in kind' : g.grantId || /^g\d/.test(g.fundId) ? 'Grants' : g.source === 'paybill' || g.source === 'stk' ? 'M-Pesa giving' : g.source === 'batch' ? 'Cash collections' : 'Other gifts'; src[k] = r2((src[k] || 0) + g.amount); }); const uses = {}; expenses.filter((e) => e.status === 'paid' && inR(e.paidAt)).forEach((e) => { const f = funds.find((x) => x.id === e.fundId) || {}; const k = f.cls === 'restricted' ? 'Donor-restricted' : f.cls === 'designated' ? 'Designated' : 'General'; uses[k] = r2((uses[k] || 0) + e.amount); }); const tin = r2(sum(Object.values(src), (x) => x)), tout = r2(sum(Object.values(uses), (x) => x)); return { sources: src, uses, totalIn: tin, totalOut: tout, net: r2(tin - tout) }; };
  /* possible duplicate person: same phone, or a name one or two letters apart */
  const dupPerson = (p, members) => members.filter((m) => m.id !== p.id && ((p.phone && m.phone && String(m.phone).replace(/\s/g, '') === String(p.phone).replace(/\s/g, '')) || lev(norm(m.name), norm(p.name)) <= 2));
  const reallocCheck = (grant, fromId, toId, amount, limitPct = 10) => { const f = grant.lines.find((l) => l.id === fromId), t = grant.lines.find((l) => l.id === toId); if (!f || !t || f === t) return { ok: false, why: 'Pick two different lines' }; if (!(amount > 0)) return { ok: false, why: 'Enter an amount' }; if (limitPct === 0) return { ok: false, needsApproval: true, why: 'This donor approves every change between lines in writing' }; const lim = r2(Math.min(f.budget, t.budget) * limitPct / 100); return amount <= lim ? { ok: true, why: `Within ${limitPct}% (${lim}): no donor approval needed` } : { ok: false, needsApproval: true, why: `Over ${limitPct}% of the smaller line (${lim}): needs the donor's written approval` }; };

  const api = { norm, lev, masked, findByPhone, byName, fundByCode, match, replayed, WHT, whtFor, workingDaysAfter, quoteCheck, budgetYtd, sourcesUses, dupPerson, duplicates, DENOMS, countTotal, batchCheck, fundMovement, levy, pledgeProgress, campaignTotal, statement, voucherCheck, available, bva, reallocCheck, r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GVL = api;
})(typeof window !== 'undefined' ? window : globalThis);
