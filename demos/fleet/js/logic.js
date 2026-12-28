/* Pentarch Fleet: business rules (pure functions, also loaded by the Node checks).  by Pentarch Systems */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FL = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
  const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

  /* M-Pesa Buy Goods merchant charge (from 7 Aug 2026): free up to KES 500, then 0.55% capped at KES 200. */
  function tillCharge(amount) { const a = Number(amount) || 0; if (a <= 500) return 0; return r2(Math.min(200, a * 0.0055)); }

  /* Daily collection for one vehicle.
     gross = M-Pesa received on the vehicle's till + cash declared by the crew.
     net = gross - fuel bought from the collections.
     Target model: crew keeps anything above target; a shortfall is owed by the crew.
     Salary model: crew gets fixed wages; the owner gets the rest. */
  function dayResult(c, v, settings) {
    const gross = r2((c.mpesa || 0) + (c.cash || 0));
    const fuel = r2(c.fuelCash || 0);
    const net = r2(gross - fuel);
    const out = { gross, fuel, net, target: v.payModel === 'target' ? v.target : 0, crewPay: 0, shortfall: 0, ownerShare: 0, variance: 0 };
    if (!c.worked) return out;
    if (v.payModel === 'target') {
      out.variance = r2(net - v.target);
      out.crewPay = Math.max(0, out.variance);
      out.shortfall = Math.max(0, -out.variance);
      out.ownerShare = r2(Math.min(net, v.target) + (c.shortfallCharged ? out.shortfall : 0));
    } else {
      const w = settings.crewWages; out.crewPay = r2((v.driverId ? w.driver : 0) + (v.conductorId ? w.conductor : 0));
      out.ownerShare = r2(net - out.crewPay);
      out.variance = r2(net - out.crewPay - (v.expectedNet || 0));
    }
    return out;
  }

  /* Levy for one vehicle over a period. basis: day (per day worked), month (pro-rated by days in period / days in month), seat (per seat per month), insurance (vehicle premium / 12), loan (vehicle loan instalment), pct (% of gross). */
  function levyAmount(levy, v, daysWorked, periodDays, monthDays, gross) {
    const share = periodDays / monthDays;
    switch (levy.basis) {
      case 'day': return r2(levy.amount * daysWorked);
      case 'month': return r2(levy.amount * share);
      case 'seat': return r2(levy.amount * v.seats * share);
      case 'insurance': return r2((v.insurancePremium || 0) / 12 * share);
      case 'loan': return r2((v.loanMonthly || 0) * share);
      case 'pct': return r2(gross * levy.amount / 100);
      case 'band': { const b = (levy.bands || []).find((x) => v.seats <= x.maxSeats) || (levy.bands || []).slice(-1)[0]; return b ? r2(b.amount * share) : 0; }
      default: return 0;
    }
  }

  /* Owner statement for one vehicle, from..to inclusive. */
  function vehicleStatement(v, data, from, to) {
    const s = data.settings;
    const cols = data.collections.filter((c) => c.vehicleId === v.id && c.date >= from && c.date <= to);
    const res = cols.map((c) => ({ c, r: dayResult(c, v, s) }));
    const worked = res.filter((x) => x.c.worked);
    const mpesa = r2(sum(worked, (x) => x.c.mpesa)); const cash = r2(sum(worked, (x) => x.c.cash));
    const gross = r2(mpesa + cash);
    const fuel = r2(sum(worked, (x) => x.r.fuel));
    const crewPay = r2(sum(worked, (x) => x.r.crewPay));
    const recovered = r2(sum(worked, (x) => (x.c.shortfallCharged ? x.r.shortfall : 0)));
    const fareIncome = r2(gross - fuel - crewPay + recovered);
    const tillCharges = r2(sum(worked, (x) => x.c.tillCharges || 0));
    const periodDays = dayDiff(from, to) + 1;
    const monthDays = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)), 0).getDate();
    const levies = s.levies.map((l) => ({ id: l.id, name: l.name, amount: levyAmount(l, v, worked.length, periodDays, monthDays, gross) })).filter((l) => l.amount > 0);
    const leviesTotal = r2(sum(levies, (l) => l.amount));
    const jobs = data.jobs.filter((j) => j.vehicleId === v.id && j.payer === 'owner' && j.status === 'Completed' && j.closed >= from && j.closed <= to).map((j) => ({ no: j.no, desc: j.type + ': ' + j.complaint, amount: jobTotals(j, data).total }));
    const maint = r2(sum(jobs, (j) => j.amount));
    const fines = data.fines.filter((f) => f.vehicleId === v.id && f.payer === 'owner' && f.date >= from && f.date <= to && f.status !== 'warning' && f.status !== 'disputed').map((f) => ({ ref: f.ref, desc: f.offence, amount: f.amount }));
    const finesTotal = r2(sum(fines, (f) => f.amount));
    const net = r2(fareIncome - tillCharges - leviesTotal - maint - finesTotal);
    return { vehicleId: v.id, reg: v.reg, daysWorked: worked.length, mpesa, cash, gross, fuel, crewPay, recovered, fareIncome, tillCharges, levies, leviesTotal, jobs, maint, fines, finesTotal, net };
  }

  function jobTotals(j, data) {
    const sub = r2(sum(j.lines, (l) => l.qty * l.unit));
    const g = (data.garages || []).find((x) => x.id === j.garageId);
    const vat = g && g.vatRegistered ? r2(sub * 0.16) : 0;
    return { sub, vat, total: r2(sub + vat), vatLabel: g && g.vatRegistered ? 'Standard-rated 16%' : 'Garage not VAT-registered' };
  }

  /* Fuel economy per fill: km since the previous fill / litres. Flags: over-consumption vs the vehicle's norm,
     a fill larger than the tank, odometer lower than the last reading. */
  function fuelAnalysis(entries, v, tolerancePct) {
    const list = entries.filter((e) => e.vehicleId === v.id).sort((a, b) => a.t - b.t);
    let prev = null;
    return list.map((e) => {
      const o = { id: e.id, km: null, kmpl: null, expectedL: null, excessL: 0, flags: [] };
      if (e.litres > v.tankL) o.flags.push('Fill larger than tank');
      cardFlags(e, v).forEach((x) => o.flags.push(x));
      if (prev) {
        const km = e.odo - prev.odo;
        if (e.t - prev.t < 2 * 3600000) o.flags.push('Second fill within two hours');
        if (km <= 0) o.flags.push('Odometer not higher than last fill');
        else {
          o.km = km; o.kmpl = r2(km / e.litres); o.expectedL = r2(km / v.kmplNorm);
          const over = e.litres - o.expectedL;
          if (over > o.expectedL * tolerancePct / 100) { o.excessL = r2(over); o.flags.push(`Used ${Math.round(over / o.expectedL * 100)}% more than the ${v.kmplNorm} km/L norm`); }
        }
      }
      prev = e; return o;
    });
  }

  /* Document status. */
  function docStatus(expiry, today, warnDays) {
    if (!expiry) return { k: 'missing', label: 'Missing', days: null };
    const d = dayDiff(today, expiry);
    if (d < 0) return { k: 'expired', label: `Expired ${-d} d ago`, days: d };
    if (d <= warnDays) return { k: 'due', label: d === 0 ? 'Expires today' : `Expires in ${d} d`, days: d };
    return { k: 'ok', label: 'Valid', days: d };
  }

  /* Service due by distance. */
  function serviceStatus(v) {
    const next = v.lastServiceKm + v.serviceIntervalKm; const left = next - v.odo;
    return { next, left, k: left < 0 ? 'overdue' : left <= 800 ? 'due' : 'ok' };
  }

  /* Instant fine for speeding over the limit (Traffic (Minor Offences) Rules 2016 schedule, 2026 list). */
  function speedingFine(speed, limit) {
    const over = Math.round(speed - limit);
    if (over <= 0) return { over, amount: 0, label: 'Within limit' };
    if (over <= 5) return { over, amount: 0, label: 'Warning (1–5 km/h over)' };
    if (over <= 10) return { over, amount: 500, label: 'Exceeding limit by 6–10 km/h' };
    if (over <= 15) return { over, amount: 3000, label: 'Exceeding limit by 11–15 km/h' };
    if (over <= 20) return { over, amount: 10000, label: 'Exceeding limit by 16–20 km/h' };
    return { over, amount: null, label: 'More than 20 km/h over: court offence' };
  }

  /* Cost per km for a vehicle and period: fuel + maintenance + fines (not driver-paid) + fixed (insurance pro-rata, levies) / km. */
  function costPerKm(v, data, from, to) {
    const cols = data.collections.filter((c) => c.vehicleId === v.id && c.date >= from && c.date <= to && c.worked);
    const km = sum(cols, (c) => c.km);
    const fuelCost = r2(sum(data.fuel.filter((f) => f.vehicleId === v.id && f.date >= from && f.date <= to), (f) => f.amount));
    const maint = r2(sum(data.jobs.filter((j) => j.vehicleId === v.id && j.status === 'Completed' && j.closed >= from && j.closed <= to), (j) => jobTotals(j, data).total));
    const fines = r2(sum(data.fines.filter((f) => f.vehicleId === v.id && f.date >= from && f.date <= to && ['owner', 'sacco'].includes(f.payer) && f.status !== 'warning'), (f) => f.amount));
    const days = dayDiff(from, to) + 1;
    const insurance = r2((v.insurancePremium || 0) / 365 * days);
    const revenue = r2(sum(cols, (c) => (c.mpesa || 0) + (c.cash || 0)));
    const total = r2(fuelCost + maint + fines + insurance);
    return { km, fuelCost, maint, fines, insurance, total, revenue, perKm: km ? r2(total / km) : 0, fuelPerKm: km ? r2(fuelCost / km) : 0, revPerKm: km ? r2(revenue / km) : 0 };
  }

  /* Idle time: engine on and not moving. Fuel burnt idling = idle hours x burn rate. */
  function idleSummary(v, data, from, to, dieselPrice) {
    const cols = data.collections.filter((c) => c.vehicleId === v.id && c.date >= from && c.date <= to && c.worked);
    const engine = sum(cols, (c) => c.engineMin); const idle = sum(cols, (c) => c.idleMin); const moving = sum(cols, (c) => c.movingMin);
    const litres = r2(idle / 60 * v.idleBurn);
    return { days: cols.length, engineH: r2(engine / 60), idleH: r2(idle / 60), movingH: r2(moving / 60), idlePct: engine ? r2(idle / engine * 100) : 0, litres, cost: r2(litres * dieselPrice) };
  }

  /* Route geometry helpers for the GPS simulation. */
  function hav(a, b) { const R = 6371, t = Math.PI / 180; const dLat = (b[0] - a[0]) * t, dLng = (b[1] - a[1]) * t; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  function prepRoute(route) {
    const segs = []; let km = 0, min = 0;
    for (let i = 0; i < route.path.length - 1; i++) { const a = route.path[i], b = route.path[i + 1]; const d = hav(a, b) * 1.18; const sp = b[3] || 30; const m = d / sp * 60; segs.push({ a, b, d, sp, m, km0: km, min0: min }); km += d; min += m; }
    return { segs, km, min };
  }
  /* Position at time t (ms). Cycle: stage wait, outbound, stage wait, inbound. factor > 1 drives faster. */
  function simPos(prep, t, offsetMin, factor, waitMin) {
    const leg = prep.min / factor; const cycle = 2 * (leg + waitMin);
    const m = ((t / 60000 + offsetMin) % cycle + cycle) % cycle;
    let dir, x;
    if (m < waitMin) return { state: 'stage', end: 0, pos: [prep.segs[0].a[0], prep.segs[0].a[1]], speed: 0, segIdx: 0 };
    if (m < waitMin + leg) { dir = 1; x = (m - waitMin) * factor; }
    else if (m < 2 * waitMin + leg) return { state: 'stage', end: 1, pos: [prep.segs[prep.segs.length - 1].b[0], prep.segs[prep.segs.length - 1].b[1]], speed: 0, segIdx: prep.segs.length - 1 };
    else { dir = -1; x = prep.min - (m - 2 * waitMin - leg) * factor; }
    let s = prep.segs.find((g) => x >= g.min0 && x < g.min0 + g.m) || prep.segs[prep.segs.length - 1];
    const f = Math.min(1, Math.max(0, (x - s.min0) / s.m));
    const pos = [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f];
    const wobble = 0.92 + 0.12 * Math.sin(t / 37000 + offsetMin);
    // short stops at busy junctions make some idle time
    const stopped = s.b[4] === 'jam' && Math.sin(t / 23000 + offsetMin * 3) > 0.55;
    return { state: stopped ? 'idle' : 'moving', dir, pos, speed: stopped ? 0 : Math.round(s.sp * factor * wobble), segIdx: prep.segs.indexOf(s), place: s.b[2] || s.a[2] || '' };
  }


  /* Payroll for salaried crew (rules copied from Pentarch One: KRA PAYE 2026 bands, NSSF Year 4 from Feb 2026,
     SHIF 2.75% min 300, Affordable Housing Levy 1.5% each side, NITA KES 50; SHIF and AHL deductible before PAYE). */
  const PAYE_BANDS = [[24000, 0.10], [32333, 0.25], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]];
  function payslip(gross, periodEnd) {
    const lel = periodEnd >= '2026-02-01' ? 9000 : 8000, uel = periodEnd >= '2026-02-01' ? 108000 : 72000;
    gross = r2(gross);
    const tier1 = r2(0.06 * Math.min(gross, lel)), tier2 = r2(0.06 * Math.max(0, Math.min(gross, uel) - lel)); const nssf = r2(tier1 + tier2);
    const shif = gross > 0 ? r2(Math.max(300, 0.0275 * gross)) : 0; const ahl = r2(0.015 * gross);
    const taxable = r2(Math.max(0, gross - Math.min(nssf, 30000) - shif - ahl));
    let tax = 0, lower = 0; for (const [upTo, rate] of PAYE_BANDS) { if (taxable <= lower) break; tax += (Math.min(taxable, upTo) - lower) * rate; lower = upTo; }
    const paye = r2(Math.max(0, tax - 2400));
    const net = r2(gross - nssf - shif - ahl - paye);
    return { gross, tier1, tier2, nssf, shif, ahl, taxable, paye, net, nssfEr: nssf, ahlEr: ahl, nita: gross > 0 ? 50 : 0, employerCost: r2(gross + nssf + ahl + (gross > 0 ? 50 : 0)) };
  }

  /* Driver scorecard over a period: speeding events per 1,000 km, idle share, fines and target shortfalls,
     and days over the eight-hour limit for commuter crew (PSV Regulations 2014, reg. 9). Score 50–100. */
  function driverScore(crewId, data, from, to) {
    const cols = data.collections.filter((c) => c.driverId === crewId && c.worked && c.date >= from && c.date <= to);
    const km = sum(cols, (c) => c.km); const engine = sum(cols, (c) => c.engineMin); const idle = sum(cols, (c) => c.idleMin);
    const fromMs = new Date(from + 'T00:00:00').getTime(), toMs = new Date(to + 'T23:59:59').getTime();
    const speeding = sum(cols, (c) => c.speedEvents) + data.alerts.filter((a) => a.crewId === crewId && a.kind !== 'hours' && a.t >= fromMs && a.t <= toMs && a.status !== 'dismissed').length;
    const fines = data.fines.filter((f) => f.crewId === crewId && f.date >= from && f.date <= to && f.type !== 'Speeding (GPS)').length;
    const longDays = cols.filter((c) => c.engineMin > 480).length;
    const per1000 = km ? r2(speeding / km * 1000) : 0; const idlePct = engine ? r2(idle / engine * 100) : 0;
    const score = km < 100 ? null : Math.max(50, Math.round(100 - Math.min(30, per1000 * 6) - Math.min(10, Math.max(0, idlePct - 12)) - Math.min(10, fines * 4)));
    return { crewId, days: cols.length, km, speeding, per1000, idlePct, fines, longDays, score };
  }

  /* Weekly defect inspection by a mechanic (PSV Regulations 2014, reg. 7): due seven days after the last one. */
  function inspectionDue(vehicleId, inspections, today) {
    const last = inspections.filter((i) => i.vehicleId === vehicleId && i.kind === 'weekly').sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (!last) return { last: null, due: today };
    const d = new Date(last.date + 'T12:00:00'); d.setDate(d.getDate() + 7);
    return { last: last.date, due: d.toISOString().slice(0, 10) };
  }

  /* Fuel used in a month against the vehicle's limit (fuel-card style caps). */
  function fuelMonth(v, fuel, ym) {
    const list = fuel.filter((f) => f.vehicleId === v.id && f.date.slice(0, 7) === ym);
    const litres = r2(sum(list, (f) => f.litres)), amount = r2(sum(list, (f) => f.amount));
    return { litres, amount, fills: list.length, limitL: v.fuelLimitL || 0, limitKes: v.fuelLimitKes || 0, overL: v.fuelLimitL ? litres > v.fuelLimitL : false, overKes: v.fuelLimitKes ? amount > v.fuelLimitKes : false };
  }
  /* Work ticket: distance from odometer out/in and the charge at the rate per km. */
  function workTicketCharge(t) {
    const km = t.odoIn && t.odoOut ? Math.max(0, t.odoIn - t.odoOut) : 0;
    return { km, charge: r2(km * (t.ratePerKm || 0)) };
  }

  /* Fuel card rules (per-fill cap, allowed hours, stopped card) apply to fills paid by card or the SACCO fuel account. */
  const CARD_PAY = ['Fuel card', 'SACCO fuel account'];
  function hhmm(t) { const x = new Date(t); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); }
  function cardFlags(e, v) {
    const c = v.fuelCard; if (!c || !CARD_PAY.includes(e.paidBy)) return [];
    const out = []; const at = hhmm(e.t);
    if (c.status === 'stopped' && (!c.stoppedAt || e.t >= c.stoppedAt)) out.push('Fill on a stopped card');
    if (c.perFillL && e.litres > c.perFillL) out.push(`Above the ${c.perFillL} L per-fill limit`);
    if (c.hoursFrom && c.hoursTo && (at < c.hoursFrom || at >= c.hoursTo)) out.push(`Outside fuelling hours (${c.hoursFrom} to ${c.hoursTo})`);
    return out;
  }
  /* Hours at the wheel per driver on a date. With two drivers on a trip, each is credited half. Traffic Act s.66A: no more than 8 hours in 24. */
  function driverHours(trips, date) {
    const by = {};
    trips.filter((t) => t.date === date && t.arr != null && t.dep != null && t.arr > t.dep).forEach((t) => { const h = (t.arr - t.dep) / 36e5; const ds = t.driver2Id ? [t.driverId, t.driver2Id] : [t.driverId]; ds.forEach((id) => { const x = by[id] || (by[id] = { crewId: id, hours: 0, trips: 0, shared: 0 }); x.hours += h / ds.length; x.trips++; if (ds.length > 1) x.shared++; }); });
    return Object.values(by).map((x) => Object.assign(x, { hours: r2(x.hours), state: x.hours > 8 ? 'breach' : x.hours >= 7 ? 'near' : 'ok' })).sort((a, b) => b.hours - a.hours);
  }
  /* A vehicle can only be on one work ticket at a time. Returns the clashing ticket, if any. */
  function wtClash(tickets, t, vehicleId) {
    return tickets.find((x) => x.id !== t.id && x.vehicleId === vehicleId && ['Approved', 'Out'].includes(x.status) && x.depart < t.ret && t.depart < x.ret) || null;
  }
  /* County seasonal ticket for the month: paid, due (pay by the 5th for the lower rate) or unpaid. */
  function countyTicket(v, today, payByDay) {
    const m = today.slice(0, 7); if (v.countyPaid === m) return { k: 'ok', month: m };
    const day = Number(today.slice(8, 10)); return day <= (payByDay || 5) ? { k: 'due', month: m, left: (payByDay || 5) - day } : { k: 'expired', month: m };
  }
  /* NTSA preliminary crash report is due within 24 hours of the crash. */
  function crashReportDue(f, now) { if (f.type !== 'Accident') return null; const t = f.at || new Date(f.date + 'T12:00:00').getTime(); const due = t + 24 * 3600e3; return { due, reported: !!f.ntsa, late: f.ntsa ? f.ntsa.t > due : now > due, left: due - now }; }

  return { countyTicket, cardFlags, driverHours, wtClash, crashReportDue, fuelMonth, workTicketCharge, payslip, driverScore, inspectionDue, r2, sum, dayDiff, tillCharge, dayResult, levyAmount, vehicleStatement, jobTotals, fuelAnalysis, docStatus, serviceStatus, speedingFine, costPerKm, idleSummary, hav, prepRoute, simPos };
});
