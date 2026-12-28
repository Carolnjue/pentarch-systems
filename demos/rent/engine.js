/* Pentarch Rent — engine: invoicing, M-Pesa matching, allocation, arrears, landlord accounts, MRI, deposits.
   Pure functions over the data object; used by the app and by test/unit.mjs. by Pentarch Systems */
(function (root) {
  'use strict';
  const E = {};
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f = (x) => x) => r2(a.reduce((s, x) => s + (Number(f(x)) || 0), 0));
  E.r2 = r2; E.sum = sum;

  /* ---------- periods ---------- */
  E.period = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  E.pStart = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m - 1, 1).getTime(); };
  E.pEnd = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m, 1).getTime() - 1; };
  E.pAdd = (p, n) => { const [y, m] = p.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return E.period(d); };
  E.pDays = (p) => { const [y, m] = p.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  E.pLabel = (p) => { const [y, m] = p.split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y; };
  E.dueDate = (p, day) => { const [y, m] = p.split('-').map(Number); return new Date(y, m - 1, Math.min(day, 28), 23, 59).getTime(); };

  /* ---------- M-Pesa transaction codes (year letter, month A–L, day 1–9 then A–V, 7 more characters) ---------- */
  const DAYC = '123456789ABCDEFGHIJKLMNOPQRSTUV';
  E.codePrefix = (t) => { const d = new Date(t); return String.fromCharCode(84 + (d.getFullYear() - 2025)) + 'ABCDEFGHIJKL'[d.getMonth()] + DAYC[d.getDate() - 1]; };
  E.mpesaCode = (t, rnd = Math.random) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = E.codePrefix(t); for (let i = 0; i < 7; i++) s += A[Math.floor(rnd() * A.length)]; return s; };
  // true when the code's date part matches the payment date (an edited or invented SMS usually fails this)
  E.codeMatchesDate = (code, t) => /^[A-Z0-9]{10}$/.test(String(code || '').toUpperCase()) && String(code).toUpperCase().slice(0, 3) === E.codePrefix(t);

  /* ---------- account matching ---------- */
  E.normRef = (s) => String(s || '').toUpperCase().replace(/\b(HSE|HOUSE|UNIT|APT|APARTMENT|RM|ROOM|NO|HS)\b\.?/g, '').replace(/[^A-Z0-9]/g, '');
  const lev = (a, b) => { const m = a.length, n = b.length; const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) dp[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return dp[m][n]; };
  E.lev = lev;
  // returns {unit, how} or {unit:null, suggestions:[unit]}
  E.matchAccount = (d, billRef) => {
    const units = d.units; const n = E.normRef(billRef);
    if (!n) return { unit: null, suggestions: [] };
    let u = units.find((x) => x.acc === n); if (u) return { unit: u, how: n === String(billRef).toUpperCase() ? 'account number' : 'account number (tidied “' + billRef + '”)' };
    const swapped = n.replace(/O/g, '0').replace(/I/g, '1'); u = units.find((x) => x.acc === swapped || x.acc.replace(/O/g, '0').replace(/I/g, '1') === swapped);
    if (u) return { unit: u, how: 'account number (O/0 corrected)' };
    // unit code without the property prefix, e.g. "A3": only if exactly one unit has it
    const bare = units.filter((x) => String(x.no || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === n);
    if (bare.length === 1) return { unit: bare[0], how: 'unit code without property prefix' };
    const sug = units.map((x) => [x, lev(n, x.acc)]).filter(([x, k]) => k <= 1 || bare.includes(x)).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([x]) => x);
    return { unit: null, suggestions: sug };
  };

  /* ---------- tenants, invoices, balances ---------- */
  E.tenantOfUnit = (d, unitId) => d.tenants.find((t) => t.unit === unitId && t.status !== 'moved');
  E.invOpen = (v) => r2(v.total - v.paid);
  E.tenantBalance = (d, tenantId) => { const t = d.tenants.find((x) => x.id === tenantId); return r2(sum(d.invoices.filter((v) => v.tenant === tenantId), (v) => v.total - v.paid) - (t ? t.credit || 0 : 0)); };
  E.lineTotal = (lines) => sum(lines, (l) => l.amount + (l.vat || 0));

  // monthly invoice for one tenant; returns null if already billed or lease not active in the period
  E.buildInvoice = (d, t, p) => {
    if (d.invoices.some((v) => v.tenant === t.id && v.period === p && v.kind === 'rent')) return null;
    const u = d.units.find((x) => x.id === t.unit); const prop = d.properties.find((x) => x.id === u.prop); const ll = d.landlords.find((x) => x.id === prop.landlord);
    const ps = E.pStart(p), pe = E.pEnd(p);
    if (t.leaseStart > pe || (t.moveOutDate && t.moveOutDate < ps)) return null;
    const lines = []; let rent = t.rent;
    if (t.leaseStart > ps && t.prorate) { const days = E.pDays(p); const occ = days - new Date(t.leaseStart).getDate() + 1; rent = r2((t.rent * occ) / days); lines.push({ k: 'rent', desc: `Rent ${E.pLabel(p)} (${occ} of ${days} days)`, amount: rent }); }
    else lines.push({ k: 'rent', desc: 'Rent ' + E.pLabel(p), amount: rent });
    if (u.vat === 'Standard-rated' && ll && ll.vatReg) lines[0].vat = r2(rent * 0.16);
    if (u.service) lines.push({ k: 'service', desc: 'Service charge', amount: u.service });
    if (u.garbage) lines.push({ k: 'garbage', desc: 'Garbage collection', amount: u.garbage });
    if (u.security) lines.push({ k: 'security', desc: 'Security', amount: u.security });
    const rd = d.readings.find((x) => x.unit === u.id && x.period === p);
    if (rd) { const used = Math.max(0, rd.curr - rd.prev); lines.push({ k: 'water', desc: `Water ${rd.prev}→${rd.curr} m³ (${used} m³ × KES ${prop.waterRate})`, amount: r2(Math.max(used * prop.waterRate, prop.waterMin || 0)), reading: rd.id }); }
    if (u.power) lines.push({ k: 'power', desc: 'Common-area electricity share (at cost)', amount: u.power });
    d.expenses.filter((x) => x.chargeTo === 'tenant' && x.tenant === t.id && !x.billed).forEach((x) => { lines.push({ k: 'repair', desc: 'Repair: ' + x.desc, amount: x.amount, expense: x.id }); });
    return { tenant: t.id, unit: u.id, prop: prop.id, period: p, kind: 'rent', issued: ps, due: E.dueDate(p, t.dueDay || 5), lines, total: E.lineTotal(lines), paid: 0, penalised: false };
  };
  E.runInvoices = (d, p, mk) => {
    const made = [];
    d.tenants.filter((t) => t.status !== 'moved').forEach((t) => { const v = E.buildInvoice(d, t, p); if (!v) return; Object.assign(v, mk ? mk(v) : {}); v.lines.filter((l) => l.expense).forEach((l) => { const x = d.expenses.find((e) => e.id === l.expense); if (x) x.billed = true; }); d.invoices.push(v); made.push(v); });
    made.forEach((v) => { const t = d.tenants.find((x) => x.id === v.tenant); if (t.credit > 0) E.applyCredit(d, t, v.issued); });
    return made;
  };

  // allocation order inside an invoice: rent first, then fixed charges, water, repairs, penalty last
  const ORDER = { deposit: 0, rent: 1, service: 2, garbage: 3, security: 4, power: 5, water: 6, repair: 7, damage: 8, penalty: 9 };
  E.allocate = (d, t, amount, payId) => {
    let left = r2(amount); const allocs = [];
    d.invoices.filter((v) => v.tenant === t.id && E.invOpen(v) > 0).sort((a, b) => a.due - b.due || a.issued - b.issued).forEach((v) => {
      v.lines.map((l, i) => [l, i]).sort((a, b) => ORDER[a[0].k] - ORDER[b[0].k]).forEach(([l, i]) => {
        if (left <= 0) return; const owe = r2(l.amount + (l.vat || 0) - (l.paid || 0)); if (owe <= 0) return;
        const take = r2(Math.min(owe, left)); l.paid = r2((l.paid || 0) + take); v.paid = r2(v.paid + take); left = r2(left - take); allocs.push({ inv: v.id, line: i, k: l.k, amount: take, vatPart: l.vat ? r2((take * l.vat) / (l.amount + l.vat)) : 0, pay: payId });
      });
    });
    return { allocs, left };
  };
  E.applyPayment = (d, p, t, how) => {
    p.tenant = t.id; p.match = how; const { allocs, left } = E.allocate(d, t, p.amount, p.id); p.allocs = allocs;
    if (left > 0) { t.credit = r2((t.credit || 0) + left); p.toCredit = left; }
    return p;
  };
  E.applyCredit = (d, t, when) => { if (!(t.credit > 0)) return; const { allocs, left } = E.allocate(d, t, t.credit, 'credit'); if (allocs.length) d.creditUses.push({ tenant: t.id, t: when || Date.now(), allocs, amount: r2(t.credit - left) }); t.credit = left; };

  // late penalties: once per invoice, only if the lease sets one, after due date + grace
  E.penaltyFor = (t, v) => { if (!t.penalty || !t.penalty.value) return 0; const rentLine = v.lines.find((l) => l.k === 'rent'); const unpaidRent = rentLine ? r2(rentLine.amount + (rentLine.vat || 0) - (rentLine.paid || 0)) : 0; if (unpaidRent <= 0) return 0; return t.penalty.type === 'pct' ? r2((unpaidRent * t.penalty.value) / 100) : t.penalty.value; };
  E.runPenalties = (d, now) => {
    const out = [];
    d.invoices.filter((v) => v.kind === 'rent' && !v.penalised && E.invOpen(v) > 0).forEach((v) => {
      const t = d.tenants.find((x) => x.id === v.tenant); if (!t) return; if (now <= v.due + (t.graceDays || 0) * 864e5) return;
      const amt = E.penaltyFor(t, v); v.penalised = true; if (!amt) return;
      v.lines.push({ k: 'penalty', desc: t.penalty.type === 'pct' ? `Late payment penalty (${t.penalty.value}% of unpaid rent, per lease)` : 'Late payment penalty (per lease)', amount: amt }); v.total = E.lineTotal(v.lines); out.push({ inv: v.id, amount: amt });
    });
    return out;
  };

  // ageing of open invoice amounts by days past due
  E.BUCKETS = [['cur', 'Not yet due'], ['b30', '1–30 days'], ['b60', '31–60 days'], ['b90', '61–90 days'], ['b90p', 'Over 90 days']];
  E.ageing = (d, tenantId, now) => {
    const a = { cur: 0, b30: 0, b60: 0, b90: 0, b90p: 0, total: 0 };
    d.invoices.filter((v) => v.tenant === tenantId && E.invOpen(v) > 0).forEach((v) => { const o = E.invOpen(v); const days = Math.floor((now - v.due) / 864e5); const k = days <= 0 ? 'cur' : days <= 30 ? 'b30' : days <= 60 ? 'b60' : days <= 90 ? 'b90' : 'b90p'; a[k] = r2(a[k] + o); a.total = r2(a.total + o); });
    const t = d.tenants.find((x) => x.id === tenantId); a.credit = t ? t.credit || 0 : 0; a.net = r2(a.total - a.credit); return a;
  };

  /* ---------- landlord account (what the agency owes each landlord) ---------- */
  // Every money movement that affects a landlord becomes an entry: + collections (excluding deposits), − commission (and VAT on it), − expenses, − MRI withheld, − remittances.
  E.landlordEntries = (d, llId) => {
    const ll = d.landlords.find((x) => x.id === llId); const props = d.properties.filter((p) => p.landlord === llId).map((p) => p.id);
    const inv = Object.fromEntries(d.invoices.map((v) => [v.id, v])); const ent = [];
    const allAllocs = [...d.payments.filter((p) => p.tenant).flatMap((p) => (p.allocs || []).map((a) => ({ ...a, t: p.t, ref: p.ref }))), ...d.creditUses.flatMap((c) => c.allocs.map((a) => ({ ...a, t: c.t, ref: 'credit' })))];
    allAllocs.forEach((a) => {
      const v = inv[a.inv]; if (!v || !props.includes(v.prop) || a.k === 'deposit') return;
      const u = d.units.find((x) => x.id === v.unit);
      ent.push({ t: a.t, kind: 'collected', k: a.k, unit: u.code, prop: v.prop, residential: u.vat !== 'Standard-rated', amount: a.amount, vat: a.vatPart || 0, ref: a.ref, desc: `${u.code} · ${a.k === 'rent' ? 'rent' : a.k}` });
      if (a.k === 'rent') { const net = r2(a.amount - (a.vatPart || 0)); const pct = u.vat === 'Standard-rated' ? ll.commissionCom : ll.commission; const fee = r2((net * pct) / 100); ent.push({ t: a.t, kind: 'commission', amount: -fee, base: net, pct, desc: `Management fee ${pct}% on ${u.code} rent` }); if (d.settings.agencyVatReg) ent.push({ t: a.t, kind: 'commissionVat', amount: -r2(fee * 0.16), desc: 'VAT 16% on management fee' }); if (d.settings.mriAgent && u.vat !== 'Standard-rated' && ll.mri) ent.push({ t: a.t, kind: 'mri', amount: -r2((net * d.settings.mriRate) / 100), desc: `MRI ${d.settings.mriRate}% withheld (${u.code})` }); }
    });
    d.expenses.filter((x) => x.chargeTo === 'landlord' && props.includes(x.prop) && x.paid).forEach((x) => ent.push({ t: x.paidAt || x.date, kind: 'expense', amount: -x.amount, desc: x.desc, ref: x.ref }));
    d.remittances.filter((r) => r.landlord === llId).forEach((r) => ent.push({ t: r.t, kind: 'remittance', amount: -r.amount, desc: `Remittance ${r.method} ${r.ref}`, ref: r.ref }));
    (ll.opening || 0) && ent.push({ t: 0, kind: 'opening', amount: ll.opening, desc: 'Balance brought forward' });
    return ent.sort((a, b) => a.t - b.t);
  };
  E.landlordStatement = (d, llId, p) => {
    const ps = E.pStart(p), pe = E.pEnd(p); const ent = E.landlordEntries(d, llId);
    const opening = sum(ent.filter((e) => e.t < ps), (e) => e.amount); const inP = ent.filter((e) => e.t >= ps && e.t <= pe);
    const by = (k) => sum(inP.filter((e) => e.kind === k), (e) => e.amount);
    const coll = inP.filter((e) => e.kind === 'collected');
    const s = { period: p, opening, rent: sum(coll.filter((e) => e.k === 'rent'), (e) => e.amount - e.vat), vatCollected: sum(coll, (e) => e.vat), charges: sum(coll.filter((e) => e.k !== 'rent'), (e) => e.amount), commission: by('commission'), commissionVat: by('commissionVat'), expenses: by('expense'), mri: by('mri'), remitted: by('remittance'), entries: inP };
    s.collected = r2(s.rent + s.vatCollected + s.charges); s.deductions = r2(s.commission + s.commissionVat + s.expenses + s.mri);
    s.netForPeriod = r2(s.collected + s.deductions); s.closing = r2(opening + s.netForPeriod + s.remitted); s.dueNow = r2(opening + s.netForPeriod);
    return s;
  };
  E.landlordBalance = (d, llId) => sum(E.landlordEntries(d, llId), (e) => e.amount);
  /* Client money (Estate Agents Accounts Rules): everything the agency holds for others, per landlord and in total.
     An agent may not pay out more for a landlord than it holds for that landlord. */
  E.clientMoney = (d) => {
    const landlords = d.landlords.map((l) => ({ id: l.id, name: l.name, held: r2(Math.max(0, E.landlordBalance(d, l.id))) }));
    const live = d.tenants.filter((t) => t.status !== 'moved');
    const deposits = r2(sum(live, (t) => (t.depositHeld || 0) + (t.waterDepositHeld || 0)));
    const credit = r2(sum(d.tenants, (t) => t.credit || 0));
    const unallocated = r2(sum(d.payments.filter((p) => !p.tenant), (p) => p.amount));
    const due = r2(sum(landlords, (l) => l.held));
    return { landlords, due, deposits, credit, unallocated, total: r2(due + deposits + credit + unallocated) };
  };

  /* ---------- MRI (residential rent received, per landlord per month) ---------- */
  E.mri = (d, llId, p) => {
    const ps = E.pStart(p), pe = E.pEnd(p); const ent = E.landlordEntries(d, llId).filter((e) => e.kind === 'collected' && e.k === 'rent' && e.residential && e.t >= ps && e.t <= pe);
    const gross = sum(ent, (e) => e.amount); const ll = d.landlords.find((x) => x.id === llId);
    const annual = r2(sum(d.units.filter((u) => d.properties.find((pp) => pp.id === u.prop).landlord === llId && u.vat !== 'Standard-rated'), (u) => u.rent) * 12);
    const inBand = annual > d.settings.mriFloor && annual <= d.settings.mriCeiling;
    const tax = inBand && ll.mri ? r2((gross * d.settings.mriRate) / 100) : 0; const ahl = r2((gross * d.settings.ahlRate) / 100);
    const [y, m] = p.split('-').map(Number);
    return { period: p, gross, annual, inBand, tax, ahl, withheld: d.settings.mriAgent && ll.mri ? tax : 0, due: new Date(y, m, 20).getTime(), ahlDue: new Date(y, m, 9).getTime() };
  };

  /* ---------- move-out and deposit refund ---------- */
  E.depositStatement = (d, t, damages, finalWater) => {
    const held = r2((t.depositHeld || 0) + (t.waterDepositHeld || 0)); const arrears = Math.max(0, E.tenantBalance(d, t.id));
    const dmg = r2(damages || 0), fw = r2(finalWater || 0); const deductions = r2(arrears + dmg + fw); const refund = r2(held - deductions);
    return { held, arrears, damages: dmg, finalWater: fw, deductions, refund: refund > 0 ? refund : 0, owed: refund < 0 ? -refund : 0 };
  };

  /* ---------- vacancy ---------- */
  E.vacancy = (d, now) => d.units.filter((u) => u.status === 'vacant').map((u) => { const days = Math.max(0, Math.floor((now - (u.vacantSince || now)) / 864e5)); return { unit: u, days, lost: r2((u.rent * days) / 30) }; });

  /* ---------- collection summary for a period ---------- */
  E.collection = (d, p, propId) => {
    const inv = d.invoices.filter((v) => v.period === p && v.kind === 'rent' && (!propId || v.prop === propId));
    const billed = sum(inv, (v) => v.total); const paid = sum(inv, (v) => v.paid); return { billed, paid, open: r2(billed - paid), rate: billed ? paid / billed : 0, count: inv.length };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.RentEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
