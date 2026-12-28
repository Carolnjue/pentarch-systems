/* Pentarch Charge: pricing, settlement, utilisation and battery rules (pure functions, also used by the Node checks).  by Pentarch Systems */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CH = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
  const VAT = 0.16;

  /* Prices are VAT-inclusive (standard-rated 16%). */
  function vatSplit(gross) { const net = r2(gross / (1 + VAT)); return { gross: r2(gross), net, vat: r2(gross - net) }; }

  /* Off-peak window, e.g. 22:00–06:00. t is ms. */
  /* Off-peak. 'epra' follows the EPRA time-of-use calendar: weekdays 22:00–06:00; Saturdays and public holidays
     00:00–08:00 and 14:00–24:00; Sundays all day. Otherwise a fixed daily window, e.g. 22:00–06:00. */
  const HOLIDAYS = ['2026-01-01', '2026-04-03', '2026-04-06', '2026-05-01', '2026-06-01', '2026-10-10', '2026-10-20', '2026-12-12', '2026-12-25', '2026-12-26', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-06-01'];
  function isOffPeak(t, s) {
    const d = new Date(t); const m = d.getHours() * 60 + d.getMinutes();
    if (s.touMode === 'epra') {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const dow = d.getDay();
      if (dow === 0) return true;
      if (dow === 6 || HOLIDAYS.includes(key)) return m < 480 || m >= 840;
      return m >= 1320 || m < 360;
    }
    const a = s.offPeakFrom, b = s.offPeakTo; return a > b ? (m >= a || m < b) : (m >= a && m < b);
  }
  function kwhPrice(kind, t, s) { const tr = s.tariffs[kind]; return isOffPeak(t, s) ? tr.offPeak : tr.peak; }

  /* Charging session cost: energy at the tariff in force when the session started, plus an idle fee per minute
     after the grace period once charging has finished, plus any session fee. */
  function sessionCost(sess, s) {
    const rate = sess.rate != null ? sess.rate : kwhPrice(sess.kind, sess.start, s);
    const energy = r2(sess.kwh * rate);
    const idleBill = Math.max(0, (sess.idleMin || 0) - s.idleGraceMin);
    const idle = sess.kind === 'DC' || sess.kind === 'AC' ? r2(Math.min(s.idleFeeCap == null ? Infinity : s.idleFeeCap, idleBill * s.idleFeePerMin)) : 0;
    const total = r2(energy + idle + (s.sessionFee || 0));
    return Object.assign({ rate, energy, idle, idleBill, fee: s.sessionFee || 0, total }, vatSplit(total));
  }

  /* Swap price. Flat: one price per swap. Energy: pay for the energy used since the last swap
     (state of charge handed out last time minus state of charge returned now) at the per-kWh swap rate, with a minimum. */
  function swapPrice(lastOutSoc, inSoc, kwhCap, s, opts) {
    if (opts && opts.passToday) return Object.assign({ basis: 'day pass', usedKwh: r2(Math.max(0, (lastOutSoc - inSoc)) / 100 * kwhCap) }, vatSplit(0));
    if (opts && opts.buyPass) return Object.assign({ basis: 'day pass bought', usedKwh: r2(Math.max(0, (lastOutSoc - inSoc)) / 100 * kwhCap) }, vatSplit(s.dayPass));
    if (s.swapPricing === 'flat') return Object.assign({ basis: 'flat', usedKwh: r2(Math.max(0, (lastOutSoc - inSoc)) / 100 * kwhCap) }, vatSplit(s.swapFlat));
    const used = r2(Math.max(0, lastOutSoc - inSoc) / 100 * kwhCap);
    const price = Math.max(s.swapMin, Math.round(used * s.swapPerKwh));
    return Object.assign({ basis: 'energy', usedKwh: used }, vatSplit(price));
  }

  /* Pick the battery a cabinet hands out: the fullest ready battery that meets the minimum state of charge. */
  function pickBattery(slots, batteries, minSoc) {
    const ready = slots.filter((x) => x.batteryId).map((x) => ({ slot: x, b: batteries.find((b) => b.id === x.batteryId) })).filter((x) => x.b && x.b.soc >= minSoc && x.b.status === 'in service').sort((a, b) => b.b.soc - a.b.soc || b.b.soh - a.b.soh);
    return ready[0] || null;
  }

  function batteryHealth(b, s) {
    if (b.status === 'retired') return { k: 'retired', label: 'Retired' };
    if (b.status === 'locked') return { k: 'locked', label: 'Locked: lost or stolen' };
    if (b.soh < s.sohRetire) return { k: 'retire', label: `Below ${s.sohRetire}%: retire` };
    if (b.soh < s.sohRetire + 5) return { k: 'watch', label: 'Watch' };
    return { k: 'ok', label: 'Healthy' };
  }

  /* Utilisation: minutes in use / minutes available, for a connector or a cabinet slot set. */
  function utilisation(busyMin, units, minutes) { return units && minutes ? r2(busyMin / (units * minutes) * 100) : 0; }

  /* Uptime from charger-reported faults: downtime runs from the Faulted status until the ticket is resolved (or now). */
  function uptime(assetId, tickets, fromMs, toMs) {
    const total = toMs - fromMs; let down = 0;
    tickets.filter((t) => t.assetId === assetId && t.source === 'Charger fault (OCPP)').forEach((t) => { const a = Math.max(fromMs, t.t); const b = Math.min(toMs, t.resolvedAt || toMs); if (b > a) down += b - a; });
    return { downMin: Math.round(down / 60000), pct: total ? r2((1 - down / total) * 100) : 100 };
  }

  /* Monthly settlement for a site host. Revenue share is worked on revenue excluding VAT. Where the host's meter
     supplies the site, the host is reimbursed for the electricity at the e-mobility tariff. */
  function settlement(host, stations, stats, s, from, to) {
    const ids = stations.filter((x) => x.hostId === host.id).map((x) => x.id);
    const rows = stats.filter((d) => ids.includes(d.stationId) && d.date >= from && d.date <= to);
    const streams = [['swap', 'Battery swaps', 'swapRevenue', host.share.swap], ['ac', 'AC charging', 'acRevenue', host.share.ac], ['dc', 'DC charging', 'dcRevenue', host.share.dc]].map(([k, label, field, pct]) => {
      const gross = r2(sum(rows, (d) => d[field])); const v = vatSplit(gross); return { k, label, gross, vat: v.vat, net: v.net, pct, share: r2(v.net * pct / 100) };
    }).filter((x) => x.gross > 0 || x.pct > 0);
    const kwhBought = r2(sum(rows, (d) => d.gridKwh));
    const offShare = rows.length ? sum(rows, (d) => d.gridKwhOff) / (kwhBought || 1) : 0;
    const elecRate = r2(s.gridPeak * (1 - offShare) + s.gridOff * offShare);
    const reimburse = host.meter === 'host' ? r2(kwhBought * elecRate) : 0;
    const shareTotal = r2(sum(streams, (x) => x.share));
    const rent = r2(host.rentMonthly || 0);
    return { hostId: host.id, from, to, streams, grossTotal: r2(sum(streams, (x) => x.gross)), netTotal: r2(sum(streams, (x) => x.net)), shareTotal, kwhBought, elecRate, reimburse, rent, payable: r2(shareTotal + reimburse + rent) };
  }

  /* Wallet: balance after each transaction must never go below zero for a debit. */
  function canPay(balance, amount) { return r2(balance) >= r2(amount); }

  /* Session energy simulation: kWh added in dtMin minutes at power kW, tapering above 80% for DC. */
  function chargeStep(socPct, capKwh, powerKw, dtMin, dc) {
    const taper = dc && socPct > 80 ? Math.max(0.25, (100 - socPct) / 20) : 1;
    const kwh = Math.min(powerKw * taper * dtMin / 60, (100 - socPct) / 100 * capKwh);
    return { kwh: r2(kwh), soc: Math.min(100, socPct + kwh / capKwh * 100) };
  }

  /* Who usually resolves an OCPP error (ChargeX minimum required error codes). */
  const FAULT_OWNER = { ConnectorLockFailure: 'Driver or vehicle first: ask the driver to re-seat the plug', EVCommunicationError: 'Vehicle side first: ask the driver to restart the car', GroundFailure: 'Charger and vehicle: send a technician if a reset does not clear it', HighTemperature: 'Charger: check cooling and shade', OverCurrentFailure: 'Charger and vehicle: send a technician', PowerMeterFailure: 'Charger: technician', UnderVoltage: 'Supply side: check with the site host and Kenya Power', OverVoltage: 'Supply side: check with the site host and Kenya Power', PowerLoss: 'Supply side: grid outage; it clears when power returns' };
  /* Prepaid M-Pesa session: the most energy the prepaid amount buys at the session rate (OCA OCPP and M-Pesa paper). */
  function maxKwhFor(prepaid, rate) { return rate ? r2(prepaid / rate) : 0; }

  /* Fleet account invoice for a month: swaps and sessions billed to the account, less the agreed discount. VAT inclusive. */
  function accountInvoice(acc, swaps, sessions, from, to, dayOf) {
    const sw = swaps.filter((x) => x.billedTo === acc.id && dayOf(x.t) >= from && dayOf(x.t) <= to);
    const se = sessions.filter((x) => x.billedTo === acc.id && x.status === 'completed' && dayOf(x.start) >= from && dayOf(x.start) <= to);
    const swapTotal = r2(sum(sw, (x) => x.price)), sessTotal = r2(sum(se, (x) => x.total));
    const gross = r2(swapTotal + sessTotal); const discount = r2(gross * (acc.discountPct || 0) / 100); const due = r2(gross - discount);
    return Object.assign({ accountId: acc.id, from, to, swaps: sw.length, sessions: se.length, swapTotal, sessTotal, gross, discount, due, overLimit: acc.limitMonthly ? gross > acc.limitMonthly : false }, { vat: vatSplit(due).vat, net: vatSplit(due).net });
  }

  /* Days between two ISO dates (b minus a). */
  function dDiff(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }

  /* EPRA, county, NEMA and KEBS documents a station must hold (EPRA E-Mobility Guidelines 1.1, 1.5, 1.6, 3.8-3.10, Annex 1).
     Each item: expired, due within warnDays, missing, or valid. */
  function stationCompliance(st, chargers, cabinet, today, warnDays) {
    const w = warnDays == null ? 30 : warnDays; const dc = st.docs || {}; const items = [];
    const exp = (label, doc, field, kind) => { if (!doc || !doc.ref) { items.push({ label, kind, ref: '', due: '', state: 'missing' }); return; } const due = doc[field]; const left = due ? dDiff(today, due) : null; items.push({ label, kind, ref: doc.ref, due: due || '', left, state: left == null ? 'valid' : left < 0 ? 'expired' : left <= w ? 'due' : 'valid' }); };
    exp('EPRA electricity retail supply licence', dc.licence, 'expiry', 'licence');
    exp('Completion certificate: next inspection', dc.completion, 'nextInspection', 'completion');
    exp('Electrical contractor licence (installer)', dc.installer, 'expiry', 'installer');
    exp('County single business permit', dc.permit, 'expiry', 'permit');
    exp('NEMA EIA licence', dc.eia, null, 'eia');
    exp('Fire safety certificate', dc.fire, 'expiry', 'fire');
    chargers.forEach((c) => items.push({ label: 'KEBS type approval · ' + c.id, kind: 'kebs', ref: c.kebs || '', due: '', state: c.kebs ? 'valid' : 'missing' }));
    if (cabinet) items.push({ label: 'KEBS type approval · ' + cabinet.id, kind: 'kebs', ref: cabinet.kebs || '', due: '', state: cabinet.kebs ? 'valid' : 'missing' });
    const bad = items.filter((x) => x.state !== 'valid');
    return { items, expired: items.filter((x) => x.state === 'expired').length, due: items.filter((x) => x.state === 'due').length, missing: items.filter((x) => x.state === 'missing').length, ok: !bad.length };
  }

  /* Riders holding a battery with no swap for minDays or more. Nothing is locked automatically: the list is for a phone call first. */
  function dormantRiders(riders, now, minDays) {
    return riders.filter((x) => x.batteryId && x.lastSwapAt && (now - x.lastSwapAt) >= minDays * 864e5).map((x) => ({ rider: x, days: Math.floor((now - x.lastSwapAt) / 864e5) })).sort((a, b) => b.days - a.days);
  }

  /* Fleet account spend this calendar month, used against its monthly limit. */
  function accountMonthSpend(acc, swaps, sessions, month, dayOf) {
    const sw = swaps.filter((x) => x.billedTo === acc.id && dayOf(x.t).slice(0, 7) === month); const se = sessions.filter((x) => x.billedTo === acc.id && x.status === 'completed' && dayOf(x.start).slice(0, 7) === month);
    return r2(sum(sw, (x) => x.price) + sum(se, (x) => x.total));
  }

  return { dDiff, stationCompliance, dormantRiders, accountMonthSpend, accountInvoice, FAULT_OWNER, maxKwhFor, r2, sum, VAT, vatSplit, isOffPeak, kwhPrice, sessionCost, swapPrice, pickBattery, batteryHealth, utilisation, uptime, settlement, canPay, chargeStep };
});
