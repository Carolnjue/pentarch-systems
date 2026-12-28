/* Pentarch Charge: charger and cabinet operations (OCPP-style, simulated), wallet, swaps and the station map.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const CH = window.CH; const D = () => P.D();
  const SIM = 6; // energy and battery charging run six times faster in the demo so changes are visible
  const CHARGE_MIN_PER_PCT = 1.6;

  P.ocpp = (cp, action, info, dir = 'in') => { const l = D().ocpp; l.unshift({ t: Date.now(), cp, dir, action, info }); if (l.length > 250) l.length = 250; };

  /* wallet */
  P.walletTx = (rid, kind, amount, ref, note) => { const x = P.rider(rid); x.wallet = P.round2(x.wallet + amount); D().wallet.push({ id: P.uid('W'), riderId: rid, t: Date.now(), kind, amount: P.round2(amount), ref, note, after: x.wallet }); return x.wallet; };
  P.topup = (rid, amount) => { const code = P.mpesaCode(); P.walletTx(rid, 'topup', amount, code, 'M-Pesa STK push'); P.log(`Wallet top-up ${amount} for ${P.rider(rid).name}`); P.save(); return code; };

  /* fleet accounts: riders linked to an account are billed to it, not to their wallet */
  P.acct = (id) => D().accounts.find((a) => a.id === id);
  P.acctUnbilledFrom = (a) => { const inv = D().invoices.filter((x) => x.accountId === a.id).sort((x, y) => (x.to < y.to ? 1 : -1))[0]; return inv ? P.addDays(inv.to, 1) : '2000-01-01'; };
  P.acctMonthSpend = (a) => { const m = P.today().slice(0, 7); const inv = P.sum(D().invoices.filter((x) => x.accountId === a.id && x.to.slice(0, 7) === m), (x) => x.gross); const open = CH.accountInvoice(a, D().swaps, D().sessions, P.acctUnbilledFrom(a), P.today(), P.iso); return P.round2(inv + open.gross); };
  P.acctCanCharge = (x, amount) => { if (!x.accountId) return { ok: true }; const a = P.acct(x.accountId); if (!a || a.status !== 'active') return { ok: false, why: 'The fleet account is on hold. Ask your fleet office.' }; if (a.limitMonthly && P.acctMonthSpend(a) + amount > a.limitMonthly) return { ok: false, why: `${a.name} has reached its monthly limit of ${P.kes(a.limitMonthly)}.` }; return { ok: true, acct: a }; };

  /* swaps */
  P.swapQuote = (rid, sid, opts = {}) => {
    const s = D().settings; const x = P.rider(rid); const st = P.st(sid); const cab = P.cabOf(sid);
    if (!cab) return { ok: false, why: 'This station has no swap cabinet.' };
    if (!x.batteryId) return { ok: false, why: 'Rider has no battery to return.' };
    const res = D().reservations.find((r) => r.stationId === sid && r.status === 'active' && r.kind === 'battery');
    const pickable = cab.slots.filter((sl) => !sl.fault);
    const best = CH.pickBattery(pickable, D().batteries, s.minSocOut);
    const readyCount = P.stationAvail(st).ready + (res && res.riderId === rid ? 1 : 0);
    if (!best || readyCount <= 0) return { ok: false, why: `No battery at ${s.minSocOut}% or more is ready at ${st.name}.` };
    const empty = cab.slots.find((sl) => !sl.batteryId && !sl.fault); if (!empty) return { ok: false, why: 'No empty slot to return the battery to.' };
    const held = P.bat(x.batteryId);
    const passToday = x.passDate === P.today();
    const price = CH.swapPrice(x.lastOutSoc, held.soc, held.kwh, s, { passToday, buyPass: !passToday && opts.buyPass });
    const ac = P.acctCanCharge(x, price.gross); if (!ac.ok) return { ok: false, why: ac.why };
    return { ok: true, passToday, cab, empty, best, held, price, account: ac.acct || null, enough: ac.acct ? true : CH.canPay(x.wallet, price.gross) };
  };
  P.doSwap = (rid, sid, quiet, opts = {}) => {
    const q = P.swapQuote(rid, sid, opts); if (!q.ok) return { error: q.why }; if (!q.enough) return { error: 'Wallet balance too low. Top up by M-Pesa first.' };
    const x = P.rider(rid); const st = P.st(sid); const now = Date.now(); const out = q.best.b; const outSlot = q.best.slot; const held = q.held;
    const sw = { id: P.uid('SW'), t: now, stationId: sid, cabinetId: q.cab.id, riderId: rid, inBatteryId: held.id, inSoc: Math.round(held.soc), inSlot: q.empty.n, outBatteryId: out.id, outSoc: Math.round(out.soc), outSlot: outSlot.n, usedKwh: q.price.usedKwh, price: q.price.gross, vat: q.price.vat, basis: q.price.basis, billedTo: q.account ? q.account.id : null };
    D().swaps.push(sw); if (q.price.basis === 'day pass bought') x.passDate = P.today(); if (!q.account) P.walletTx(rid, 'swap', -q.price.gross, sw.id, st.name + (q.price.basis === 'day pass bought' ? ' · day pass bought' : q.price.basis === 'day pass' ? ' · day pass' : ''));
    q.empty.batteryId = held.id; held.loc = { kind: 'slot', cabinetId: q.cab.id, slot: q.empty.n }; held.cycles = P.round2(held.cycles + Math.max(0, x.lastOutSoc - held.soc) / 100); held.readyAt = now + (100 - held.soc) * CHARGE_MIN_PER_PCT * 60000 / SIM;
    outSlot.batteryId = null; out.loc = { kind: 'rider', riderId: rid }; x.batteryId = out.id; x.lastOutSoc = Math.round(out.soc); x.lastSwapAt = now; const dm = D().dormancy.find((r) => r.riderId === rid && r.status === 'open'); if (dm) { dm.status = 'closed'; dm.closedNote = 'Rider swapped again on ' + P.dmyhm(now); }
    const res = D().reservations.find((r) => r.riderId === rid && r.stationId === sid && r.status === 'active'); if (res) res.status = 'used';
    const stat = P.ensureStat(sid, P.today()); stat.swaps++; stat.swapRevenue = P.round2(stat.swapRevenue + sw.price); const k = P.round2((sw.outSoc - sw.inSoc) / 100 * held.kwh); stat.swapKwh = P.round2(stat.swapKwh + k); stat.gridKwh = P.round2(stat.gridKwh + k / 0.9);
    P.ocpp(q.cab.id, 'DataTransfer', `SwapCompleted: slot ${sw.inSlot} in ${held.id} (${sw.inSoc}%), slot ${sw.outSlot} out ${out.id} (${sw.outSoc}%)`);
    if (!quiet) P.log(`Swap at ${st.name} for ${x.name}`);
    P.save(); return { swap: sw };
  };

  /* reservations */
  P.reserve = (rid, sid) => {
    const s = D().settings; const av = P.stationAvail(P.st(sid));
    if (D().reservations.some((r) => r.riderId === rid && r.status === 'active')) return { error: 'You already have an active reservation.' };
    if (av.ready < 1) return { error: 'No charged battery free to reserve here.' };
    const r = { id: P.uid('RS'), riderId: rid, stationId: sid, kind: 'battery', t: Date.now(), expires: Date.now() + s.reserveMin * 60000, status: 'active' };
    D().reservations.push(r); P.ocpp(av.cab.id, 'ReserveNow', `reservation ${r.id} for ${rid}, expires in ${s.reserveMin} min`, 'out'); P.save(); return { res: r };
  };
  P.cancelReservation = (id) => { const r = D().reservations.find((x) => x.id === id); if (r && r.status === 'active') { r.status = 'cancelled'; P.save(); } };

  /* charging sessions */
  P.startSession = (cpId, connId, rid, opts = {}) => {
    const cp = P.cp(cpId); const conn = cp.connectors.find((k) => k.id === connId); const x = P.rider(rid);
    if (!['Available', 'Preparing'].includes(conn.status)) return { error: `Connector is ${conn.status}.` };
    const hold = cp.kind === 'DC' ? 500 : 300; const ac = P.acctCanCharge(x, hold); if (!ac.ok) return { error: ac.why }; if (!ac.acct && !opts.prepaid && !CH.canPay(x.wallet, hold)) return { error: `Wallet needs at least KES ${hold} to start. Top up by M-Pesa first.` };
    const now = Date.now(); const rate = CH.kwhPrice(cp.kind, now, D().settings);
    let payRef = null; if (opts.prepaid) { payRef = P.mpesaCode(); P.walletTx(rid, 'topup', opts.prepaid, payRef, 'M-Pesa STK push for one session'); }
    const ss = { id: P.uid('CS'), chargerId: cp.id, connectorId: connId, stationId: cp.stationId, riderId: rid, kind: cp.kind, start: now, end: null, chargeEnd: null, kwh: 0, idleMin: 0, rate, energy: 0, idle: 0, total: 0, vat: 0, meterStart: 100000 + Math.floor(Math.random() * 800000), status: 'charging', startSoc: 20 + Math.floor(Math.random() * 25), endSoc: 0, method: ac.acct ? 'Fleet account' : opts.prepaid ? 'M-Pesa, prepaid' : 'Wallet', billedTo: ac.acct ? ac.acct.id : null, capKwh: 60, target: 90, prepaid: opts.prepaid || 0, maxKwh: opts.prepaid ? CH.maxKwhFor(opts.prepaid, rate) : 0, payRef };
    ss.endSoc = ss.startSoc; D().sessions.push(ss); conn.status = 'Charging'; conn.sessionId = ss.id;
    P.ocpp(cp.id, 'RemoteStartTransaction', `connector ${connId}, idTag ${rid}`, 'out'); P.ocpp(cp.id, 'StartTransaction', `connector ${connId}, idTag ${rid}, meterStart ${ss.meterStart}`); P.ocpp(cp.id, 'StatusNotification', `connector ${connId}: Charging`);
    P.log(`Session started on ${cp.id} for ${x.name}`); P.save(); return { session: ss };
  };
  P.stopSession = (sid, reason = 'Remote') => {
    const ss = D().sessions.find((x) => x.id === sid); if (!ss || ss.status !== 'charging') return { error: 'Session is not running.' };
    const now = Date.now(); const s = D().settings; const cp = P.cp(ss.chargerId); const conn = cp.connectors.find((k) => k.id === ss.connectorId);
    ss.end = now; if (!ss.chargeEnd) ss.chargeEnd = now; ss.idleMin = Math.max(0, Math.round((now - ss.chargeEnd) / 60000 * SIM));
    const c = CH.sessionCost({ kind: ss.kind, kwh: ss.kwh, idleMin: ss.idleMin, start: ss.start, rate: ss.rate }, ss.prepaid ? Object.assign({}, s, { idleFeeCap: Math.max(0, P.round2(ss.prepaid - ss.kwh * ss.rate)) }) : s);
    if (ss.prepaid && c.total > ss.prepaid) { c.total = ss.prepaid; Object.assign(c, CH.vatSplit(c.total)); }
    ss.stopReason = reason;
    Object.assign(ss, { energy: c.energy, idle: c.idle, total: c.total, vat: c.vat, status: 'completed' });
    if (!ss.billedTo) P.walletTx(ss.riderId, 'session', -c.total, ss.id, P.st(ss.stationId).name + ' · ' + ss.kind);
    conn.status = 'Available'; conn.sessionId = null;
    const stat = P.ensureStat(ss.stationId, P.today()); const k = ss.kind === 'DC' ? 'dc' : 'ac'; const busy = Math.round((now - ss.start) / 60000 * SIM);
    stat[k + 'Sessions']++; stat[k + 'Kwh'] = P.round2(stat[k + 'Kwh'] + ss.kwh); stat[k + 'Revenue'] = P.round2(stat[k + 'Revenue'] + c.total); stat[k + 'BusyMin'] += busy; stat.gridKwh = P.round2(stat.gridKwh + ss.kwh / 0.93); if (CH.isOffPeak(ss.start, s)) stat.gridKwhOff = P.round2(stat.gridKwhOff + ss.kwh / 0.93);
    P.ocpp(cp.id, 'StopTransaction', `transaction ${ss.id}, meterStop ${Math.round(ss.meterStart + ss.kwh * 1000)}, reason ${reason}`); P.ocpp(cp.id, 'StatusNotification', `connector ${ss.connectorId}: Finishing → Available`);
    P.log(`Session ${ss.id} stopped: ${ss.kwh} kWh, KES ${c.total}`); P.save(); return { session: ss, cost: c };
  };

  /* connector status and faults */
  P.setConnStatus = (cpId, connId, status, error = 'NoError', source = 'Charger fault (OCPP)') => {
    const cp = P.cp(cpId); const conn = cp.connectors.find((k) => k.id === connId); conn.status = status; conn.error = error;
    P.ocpp(cp.id, 'StatusNotification', `connector ${connId}: ${status}${error !== 'NoError' ? ', ' + error : ''}`);
    let tk = null;
    if (status === 'Faulted' && !D().tickets.some((t) => t.assetId === cpId && t.connectorId === connId && t.status !== 'Resolved')) {
      const no = 'FT-' + (Math.max(...D().tickets.map((t) => parseInt(t.no.slice(3), 10))) + 1);
      tk = { id: P.uid('TK'), no, t: Date.now(), assetId: cpId, connectorId: connId, stationId: cp.stationId, source, error, summary: `${conn.std} connector reported ${error}`, priority: cp.kind === 'DC' ? 'High' : 'Normal', techId: null, status: 'Open', resolvedAt: null, resolution: '', partsCost: 0, notes: '' };
      D().tickets.push(tk); if (conn.sessionId) P.stopSession(conn.sessionId, 'EVDisconnected');
      conn.status = 'Faulted';
    }
    P.save(); P.updateCounts(); return tk;
  };
  P.remote = (cpId, cmd, connId) => {
    const cp = P.cp(cpId);
    if (cmd === 'Reset') { P.ocpp(cp.id, 'Reset', 'type Soft', 'out'); P.ocpp(cp.id, 'BootNotification', `${cp.model}, firmware ${cp.firmware}`); cp.connectors.forEach((k) => { if (k.status !== 'Charging' && k.status !== 'Unavailable') { k.status = 'Available'; k.error = 'NoError'; P.ocpp(cp.id, 'StatusNotification', `connector ${k.id}: Available`); } }); }
    if (cmd === 'Unlock') { P.ocpp(cp.id, 'UnlockConnector', `connector ${connId}: Unlocked`, 'out'); }
    if (cmd === 'Inoperative') { const k = cp.connectors.find((x) => x.id === connId); if (k.sessionId) return { error: 'Stop the session first.' }; k.status = 'Unavailable'; P.ocpp(cp.id, 'ChangeAvailability', `connector ${connId}: Inoperative`, 'out'); }
    if (cmd === 'Operative') { const k = cp.connectors.find((x) => x.id === connId); k.status = 'Available'; k.error = 'NoError'; P.ocpp(cp.id, 'ChangeAvailability', `connector ${connId}: Operative`, 'out'); }
    cp.heartbeat = Date.now(); P.log(`${cmd} sent to ${cp.id}`); P.save(); return { ok: true };
  };

  /* live tick */
  let tickN = 0;
  function tick() {
    const d = D(); if (!d) return; const s = d.settings; const now = Date.now(); tickN++;
    d.reservations.forEach((r) => { if (r.status === 'active' && r.expires < now) r.status = 'expired'; });
    // cabinet batteries charge
    d.cabinets.forEach((c) => c.slots.forEach((sl) => { if (!sl.batteryId || sl.fault) return; const b = P.bat(sl.batteryId); if (b.soc < 100) b.soc = Math.min(100, P.round2(b.soc + (3 / 60) * SIM / CHARGE_MIN_PER_PCT)); }));
    // car sessions
    d.sessions.filter((x) => x.status === 'charging').forEach((ss) => {
      const cp = P.cp(ss.chargerId); const conn = cp.connectors.find((k) => k.id === ss.connectorId);
      if (ss.chargeEnd) { if (s.sim && now - ss.chargeEnd > 40000) P.stopSession(ss.id, 'EVDisconnected'); return; }
      if (ss.maxKwh && ss.kwh >= ss.maxKwh) { ss.kwh = ss.maxKwh; P.ocpp(cp.id, 'RemoteStopTransaction', `transaction ${ss.id}: prepaid amount used`, 'out'); P.stopSession(ss.id, 'CostLimitReached'); return; }
      const step = CH.chargeStep(ss.endSoc, ss.capKwh || 60, cp.kw * (cp.kind === 'DC' ? 0.85 : 0.5), 3 / 60 * SIM, cp.kind === 'DC');
      ss.kwh = P.round2(Math.min(ss.maxKwh || Infinity, ss.kwh + step.kwh)); ss.endSoc = Math.round(step.soc * 10) / 10;
      if (tickN % 4 === 0) P.ocpp(cp.id, 'MeterValues', `connector ${ss.connectorId}: ${P.n2(ss.kwh)} kWh, SoC ${Math.round(ss.endSoc)}%`);
      if (ss.endSoc >= (ss.target || 90)) { ss.chargeEnd = now; conn.status = 'Finishing'; P.ocpp(cp.id, 'StatusNotification', `connector ${ss.connectorId}: Finishing`); }
    });
    if (s.sim) {
      const cp = d.chargers[tickN % d.chargers.length]; cp.heartbeat = now; if (tickN % 3 === 0) P.ocpp(cp.id, 'Heartbeat', '');
      if (tickN % 5 === 0) {
        const sts = d.stations.filter((x) => x.slots); const st = sts[Math.floor(Math.random() * sts.length)];
        const riders = d.riders.filter((x) => x.kind === 'boda' && x.batteryId && P.role() !== 'rider:' + x.id); const rd = riders[Math.floor(Math.random() * riders.length)];
        P.bat(rd.batteryId).soc = 8 + Math.floor(Math.random() * 30);
        const q = P.swapQuote(rd.id, st.id);
        if (q.ok) { if (!q.enough) P.walletTx(rd.id, 'topup', 1000, P.mpesaCode(), 'M-Pesa STK push'); P.doSwap(rd.id, st.id, true); }
      }
      if (tickN % 23 === 0) { const free = d.chargers.flatMap((c) => c.connectors.filter((k) => k.status === 'Available').map((k) => [c, k])); if (free.length) { const [c, k] = free[Math.floor(Math.random() * free.length)]; const cars = d.riders.filter((x) => x.kind === 'car' && !d.sessions.some((y) => y.status === 'charging' && y.riderId === x.id)); const car = cars[Math.floor(Math.random() * cars.length)]; if (car.wallet < 600) P.walletTx(car.id, 'topup', 2000, P.mpesaCode(), 'M-Pesa STK push'); P.startSession(c.id, k.id, car.id); } }
      if (tickN % 211 === 0) { const ok = d.chargers.flatMap((c) => c.connectors.filter((k) => k.status === 'Available').map((k) => [c, k])); if (ok.length) { const [c, k] = ok[Math.floor(Math.random() * ok.length)]; const err = window.CHDATA.ERRORS[Math.floor(Math.random() * window.CHDATA.ERRORS.length)]; P.ocpp(c.id, 'StatusNotification', `connector ${k.id}: Faulted, ${err}`); P.ocpp(c.id, 'Reset', 'type Soft (automatic, before raising a ticket)', 'out'); if (Math.random() < 0.5) { P.ocpp(c.id, 'StatusNotification', `connector ${k.id}: Available (cleared by automatic reset)`); P.save(); return; } P.setConnStatus(c.id, k.id, 'Faulted', err); if (['overview', 'live', 'tickets'].includes(P.parseHash().name)) P.toast(`${c.id} connector ${k.id}: ${err}`, 'err'); } }
    }
    P.save(); P.updateCounts(); if (P.onLive) P.onLive();
  }
  setInterval(tick, 3000);

  /* station map */
  P.makeMap = (el, { onSelect, zoom = 11, center = [-1.29, 36.86], label = 'ready' } = {}) => {
    if (!window.L) { el.innerHTML = '<div class="note" style="margin:14px">Map library not loaded.</div>'; return null; }
    if (el._leaflet_id) return null;
    const map = L.map(el).setView(center, zoom);
    let errs = 0; const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' });
    tiles.on('tileerror', () => { errs++; if (errs === 4) { const n = document.createElement('div'); n.className = 'map-note'; n.textContent = 'Offline: map tiles unavailable, stations still shown'; el.appendChild(n); } });
    tiles.addTo(map);
    const markers = new Map();
    function update() {
      D().stations.forEach((s) => {
        const a = P.stationAvail(s); const txt = s.slots ? a.ready : a.free; const cls = a.faulted ? 'warn' : txt ? '' : 'none';
        const html = `<div class="spin ${cls}"><b>${txt}</b><i>${s.slots ? P.icon('battery-full') : P.icon('plug-zap')}</i></div>`;
        let m = markers.get(s.id);
        if (!m) { m = L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html, iconSize: [46, 30], iconAnchor: [23, 15] }), title: s.name, keyboard: true }).addTo(map); m.bindTooltip('', { className: 'vt', direction: 'top', offset: [0, -14] }); m.on('click', () => onSelect && onSelect(s.id)); m._h = html; markers.set(s.id, m); }
        else if (m._h !== html) { m.setIcon(L.divIcon({ className: '', html, iconSize: [46, 30], iconAnchor: [23, 15] })); m._h = html; }
        m.setTooltipContent(`${s.name}, ${s.area}${s.slots ? ` · ${a.ready} charged batteries` : ''}${a.conns.length ? ` · ${a.free}/${a.conns.length} connectors free` : ''}`);
      });
    }
    update(); const tm = setInterval(update, 3000);
    P.cleanup.push(() => { clearInterval(tm); map.remove(); });
    setTimeout(() => { if (el.isConnected) map.invalidateSize(); }, 50);
    return { map, update, focus: (sid) => { const s = P.st(sid); map.setView([s.lat, s.lng], 14, { animate: true }); } };
  };
})();
