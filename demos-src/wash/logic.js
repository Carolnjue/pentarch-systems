/* Pentarch Wash — pure rules: prices, commission split, loyalty, ETA, day close, consumables, fleets. by Pentarch Systems */
(function (root) {
  'use strict';
  const L = {};
  const r0 = (n) => Math.round(Number(n) || 0);
  L.CLASSES = [['saloon', 'Saloon'], ['minisuv', 'Mini SUV'], ['suv', 'SUV / 4x4'], ['pickup', 'Pickup & van'], ['minibus', 'Minibus / matatu'], ['moto', 'Motorbike'], ['tuktuk', 'Tuk-tuk']];
  L.FACTOR = { saloon: 1, minisuv: 1.1, suv: 1.2, pickup: 1.3, minibus: 1.5, moto: 0.5, tuktuk: 0.6 };

  /* ---------- price ---------- */
  // menu: {svcId: {name, mins, prices:{class: KES}}}; returns {lines:[{svc,name,price}], total}
  L.price = (menu, cls, svcIds, rates) => { const lines = svcIds.filter((s) => menu[s] && (menu[s].prices[cls] != null)).map((s) => ({ svc: s, name: menu[s].name, price: r0(rates && rates[s] && rates[s][cls] != null ? rates[s][cls] : menu[s].prices[cls]) })); return { lines, total: lines.reduce((a, l) => a + l.price, 0) }; };
  // an add-on may raise the bill by at most 10% over the approved quote unless the customer approves again (CPA s.6 / s.46)
  L.withinQuote = (approved, newTotal) => newTotal <= Math.round(approved * 1.1);

  /* ---------- commission ---------- */
  // rule: {type:'pct', value:30} or {type:'fixed', value:80}; base = price after discount; split equally between attendants
  L.commission = (base, rule, nAttendants) => { const n = Math.max(1, nAttendants || 1); const total = rule.type === 'fixed' ? r0(rule.value) : r0((base * rule.value) / 100); const each = Math.floor(total / n); const rem = total - each * n; return { total, shares: Array.from({ length: n }, (_, i) => each + (i < rem ? 1 : 0)) }; };
  // pay sheet: commission + tips − advances
  L.paySheet = (comm, tips, advances) => ({ commission: comm, tips, advances, toPay: comm + tips - advances });
  L.belowMinimum = (earned, daysWorked, dailyMin) => daysWorked > 0 && earned / daysWorked < dailyMin;

  /* ---------- loyalty: every 6th wash free (5 paid washes of retail customers → 6th basic wash free) ---------- */
  L.LOYALTY_EVERY = 6;
  // visits: [{paid:true|false, free:true, fleet, member}] for this plate, oldest first; returns {count, eligible}
  L.loyalty = (visits) => { let n = 0; for (const v of visits) { if (v.fleet || v.member || v.bundle) continue; if (v.free) { n = 0; continue; } if (v.paid) n++; } return { count: n, eligible: n >= L.LOYALTY_EVERY - 1 }; };

  /* ---------- ETA ---------- */
  // minutes for a ticket = sum(service mins) × class factor
  L.mins = (menu, cls, svcIds) => Math.round(svcIds.reduce((a, s) => a + (menu[s] ? menu[s].mins : 0), 0) * (L.FACTOR[cls] || 1));
  // bays: [{busyUntil}] (ms); queue ahead: [mins...]; returns {from,to} as a narrow range
  L.eta = (now, bays, ahead, myMins) => {
    const free = bays.map((b) => Math.max(now, b.busyUntil || now)).sort((a, b) => a - b);
    if (!free.length) return { from: now, to: now };
    for (const m of ahead) { free[0] += m * 6e4; free.sort((a, b) => a - b); }
    const start = free[0]; const end = start + myMins * 6e4;
    return { start, from: end, to: end + Math.max(10, Math.round(myMins * 0.25)) * 6e4 };
  };

  /* ---------- day close ---------- */
  L.DENOMS = [1000, 500, 200, 100, 50, 40, 20, 10, 5, 1];
  L.countCash = (counts) => L.DENOMS.reduce((a, d) => a + d * (Number(counts[d]) || 0), 0);
  // expected cash = float + cash sales − cash refunds − petty cash out + cash in − tips paid out in cash
  L.expectedCash = (x) => r0(x.float + x.cashSales - (x.refunds || 0) - (x.pettyOut || 0) + (x.cashIn || 0) - (x.tipsPaid || 0) - (x.commissionPaid || 0));
  L.variance = (counted, expected) => counted - expected;
  L.needsApproval = (variance, tolerance) => Math.abs(variance) > tolerance;
  L.banked = (counted, float) => Math.max(0, counted - float);

  /* ---------- consumables ---------- */
  // recipes: {svcId: {itemId: qty}}; returns {itemId: qty} used for a ticket
  L.usage = (recipes, svcIds, cls) => { const out = {}; svcIds.forEach((s) => { const r = recipes[s] || {}; Object.entries(r).forEach(([k, q]) => { out[k] = (out[k] || 0) + q * (L.FACTOR[cls] || 1); }); }); Object.keys(out).forEach((k) => (out[k] = Math.round(out[k] * 1000) / 1000)); return out; };
  L.costOf = (usage, items) => Object.entries(usage).reduce((a, [k, q]) => a + q * ((items.find((i) => i.id === k) || {}).unitCost || 0), 0);

  /* ---------- fleets ---------- */
  L.ageing = (invoices, now) => { const b = { current: 0, d30: 0, d60: 0, over: 0 }; invoices.filter((i) => i.balance > 0).forEach((i) => { const days = Math.floor((now - i.due) / 864e5); if (days <= 0) b.current += i.balance; else if (days <= 30) b.d30 += i.balance; else if (days <= 60) b.d60 += i.balance; else b.over += i.balance; }); return b; };
  L.slotsLeft = (account, used) => (account.slots ? Math.max(0, account.slots - used) : Infinity);

  /* ---------- plates ---------- */
  L.normPlate = (p) => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  L.prettyPlate = (p) => { const s = L.normPlate(p); const m = s.match(/^(K[A-Z]{2})(\d{3})([A-Z])$/) || s.match(/^(KM[A-Z]{2})(\d{3})([A-Z])$/); return m ? m[1] + ' ' + m[2] + m[3] : s; };
  L.plateKind = (p) => { const s = L.normPlate(p); if (/^KM[A-Z]{2}\d{3}[A-Z]$/.test(s)) return 'motorbike'; if (/^K[A-Z]{2}\d{3}[A-Z]$/.test(s)) return 'standard'; if (/^GK/.test(s)) return 'government'; if (/^\d+CD/.test(s) || /CD/.test(s)) return 'diplomatic'; return 'other'; };
  L.maskPlate = (p) => { const s = L.prettyPlate(p); return s.length > 4 ? s.slice(0, 3) + ' •' + s.slice(-2) : s; };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.WASHL = L;
})(typeof window !== 'undefined' ? window : globalThis);
