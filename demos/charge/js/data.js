/* Pentarch Charge: sample operator, sites, assets, riders and history. All names and businesses are fictional.  by Pentarch Systems */
(function (root, factory) {
  const api = factory(root.CH || (typeof require === 'function' ? require('./logic.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CHDATA = api;
})(typeof self !== 'undefined' ? self : this, function (CH) {
  'use strict';
  const FIRST = ['Brian', 'Kevin', 'Dennis', 'Collins', 'Victor', 'Moses', 'Erick', 'Felix', 'Isaac', 'Simon', 'Martin', 'Geoffrey', 'Benard', 'Wycliffe', 'Kennedy', 'Samuel', 'Joseph', 'Daniel', 'Peter', 'John', 'Stephen', 'Patrick', 'Evans', 'Hillary', 'Duncan', 'Allan', 'Ian', 'Faith', 'Mercy', 'Grace', 'Esther', 'Lucy', 'Ann'];
  const LAST = ['Kamau', 'Otieno', 'Mutua', 'Wekesa', 'Kiprono', 'Njoroge', 'Ouma', 'Mwangi', 'Odhiambo', 'Kariuki', 'Musyoka', 'Rotich', 'Simiyu', 'Wambua', 'Kosgei', 'Ndungu', 'Omondi', 'Barasa', 'Kimani', 'Chege', 'Mburu', 'Nyaga', 'Okoth', 'Kilonzo', 'Langat', 'Gitau', 'Maina', 'Ochieng', 'Achieng', 'Wanjiru'];
  const HOSTS = [
    { id: 'H1', name: 'Faraja Shops Ltd', contact: 'Esther Wambui', phone: '0700 000 211', meter: 'host', share: { swap: 10, ac: 0, dc: 0 }, rentMonthly: 0, payout: 'mpesa', bank: '' },
    { id: 'H2', name: 'Upendo Service Station', contact: 'Joseph Kirui', phone: '0700 000 233', meter: 'host', share: { swap: 10, ac: 0, dc: 12 }, rentMonthly: 0, payout: 'bank', bank: 'Bank account ••• 2210' },
    { id: 'H3', name: 'City Square Parking Ltd', contact: 'Ann Mutheu', phone: '0700 000 245', meter: 'operator', share: { swap: 8, ac: 0, dc: 0 }, rentMonthly: 15000, payout: 'bank', bank: 'Bank account ••• 7781' },
    { id: 'H4', name: 'Mlimani Office Park', contact: 'David Otieno', phone: '0700 000 268', meter: 'operator', share: { swap: 0, ac: 15, dc: 12 }, rentMonthly: 0, payout: 'bank', bank: 'Bank account ••• 0934' },
    { id: 'H5', name: 'Baraka Plaza', contact: 'Lucy Nyokabi', phone: '0700 000 279', meter: 'host', share: { swap: 10, ac: 15, dc: 0 }, rentMonthly: 0, payout: 'mpesa', bank: '' },
    { id: 'H6', name: 'Highway Junction Petrol', contact: 'Ali Hassan', phone: '0700 000 290', meter: 'host', share: { swap: 10, ac: 0, dc: 12 }, rentMonthly: 0, payout: 'bank', bank: 'Bank account ••• 5523' },
    { id: 'H7', name: 'Tumaini Centre', contact: 'Peter Ole Sankale', phone: '0700 000 304', meter: 'operator', share: { swap: 10, ac: 0, dc: 0 }, rentMonthly: 0, payout: 'mpesa', bank: '' },
    { id: 'H8', name: 'Ruiru Junction Petrol', contact: 'Mary Wanjiku', phone: '0700 000 316', meter: 'host', share: { swap: 10, ac: 0, dc: 12 }, rentMonthly: 0, payout: 'bank', bank: 'Bank account ••• 6610' },
    { id: 'H9', name: 'Kijani Hub Karen', contact: 'Ruth Achieng', phone: '0700 000 328', meter: 'operator', share: { swap: 0, ac: 15, dc: 0 }, rentMonthly: 0, payout: 'bank', bank: 'Bank account ••• 4402' },
    { id: 'H10', name: 'Neema Centre', contact: 'Daniel Saitoti', phone: '0700 000 331', meter: 'operator', share: { swap: 10, ac: 0, dc: 0 }, rentMonthly: 0, payout: 'mpesa', bank: '' },
  ];
  // [id, name, area, lat, lng, hostId, swapSlots, AC chargers, DC chargers, swaps per day]
  const SITES = [
    ['S01', 'Githurai 45 stage', 'Githurai', -1.1962, 36.9183, 'H1', 12, 0, 0, 62],
    ['S02', 'Mwiki Road', 'Kasarani', -1.2236, 36.9135, 'H2', 12, 0, 1, 48],
    ['S03', 'Moi Avenue parking', 'CBD', -1.2848, 36.8232, 'H3', 16, 0, 0, 74],
    ['S04', 'Mlimani Office Park', 'Westlands', -1.2655, 36.8045, 'H4', 0, 2, 1, 0],
    ['S05', 'Baraka Plaza', 'Kilimani', -1.2905, 36.7840, 'H5', 12, 1, 0, 40],
    ['S06', 'Highway Junction', 'Syokimau', -1.3790, 36.9300, 'H6', 12, 0, 1, 37],
    ['S07', 'Tumaini Centre', 'Rongai', -1.3955, 36.7575, 'H7', 12, 0, 0, 45],
    ['S08', 'Ruiru Junction', 'Ruiru', -1.1465, 36.9605, 'H8', 12, 0, 1, 41],
    ['S09', 'Kijani Hub', 'Karen', -1.3230, 36.7100, 'H9', 0, 2, 0, 0],
    ['S10', 'Neema Centre', 'Kitengela', -1.4735, 36.9605, 'H10', 12, 0, 0, 33],
  ];
  const TECHS = [{ id: 'T1', name: 'Kelvin Mutiso', phone: '0700 000 501', area: 'North and East' }, { id: 'T2', name: 'Sharon Atieno', phone: '0700 000 502', area: 'CBD and West' }, { id: 'T3', name: 'Hassan Abdi', phone: '0700 000 503', area: 'South' }];
  const ERRORS = ['GroundFailure', 'OverCurrentFailure', 'HighTemperature', 'ConnectorLockFailure', 'PowerMeterFailure', 'EVCommunicationError', 'UnderVoltage', 'PowerLoss'];

  function seed(nowMs) {
    const now = nowMs || Date.now();
    const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const today = iso(now);
    const addD = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
    const day0 = (s) => new Date(s + 'T00:00:00').getTime();
    const r = mulberry(20261228); const pick = (a) => a[Math.floor(r() * a.length)]; const between = (a, b) => a + r() * (b - a); const int = (a, b) => Math.floor(between(a, b + 1)); const r2 = CH.r2;
    const code = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'T'; for (let i = 0; i < 9; i++) s += A[Math.floor(r() * A.length)]; return s; };

    const settings = {
      name: 'Mwendo Swap & Charge Ltd', kraPin: 'P052••••••Q', office: 'Mwendo House, Mombasa Road, Nairobi', phone: '0700 000 600', email: 'ops@mwendo.example', support: '0700 000 610',
      swapPricing: 'flat', swapFlat: 300, swapPerKwh: 120, swapMin: 100, minSocOut: 90, batteryKwh: 3.07, batteryModel: '76.8 V 40 Ah LFP swap pack',
      tariffs: { AC: { peak: 38, offPeak: 30 }, DC: { peak: 48, offPeak: 40 } }, touMode: 'epra', offPeakFrom: 22 * 60, offPeakTo: 6 * 60, idleGraceMin: 15, idleFeePerMin: 10, idleFeeCap: 500, sessionFee: 0, dayPass: 350,
      reserveMin: 15, sohRetire: 80, gridPeak: 27.5, gridOff: 19, slaHours: 8, sim: true,
    };

    const stations = SITES.map(([id, name, area, lat, lng, hostId, slots, ac, dc, spd]) => ({ id, name, area, lat, lng, hostId, slots, ac, dc, spd, hours: slots && !ac && !dc ? '05:00–23:00' : '24 hours', status: 'online' }));
    // assets
    const cabinets = [], chargers = [];
    stations.forEach((s) => {
      if (s.slots) cabinets.push({ id: 'CAB-' + s.id.slice(1), stationId: s.id, model: s.slots + '-slot swap cabinet', slots: Array.from({ length: s.slots }, (_, i) => ({ n: i + 1, batteryId: null, fault: false })), status: 'Available', temp: int(27, 33), heartbeat: now - int(5, 50) * 1000, firmware: 'v3.4.2' });
      for (let i = 0; i < s.ac; i++) chargers.push({ id: `CP-${s.id.slice(1)}-A${i + 1}`, stationId: s.id, kind: 'AC', model: 'AC 22 kW, twin Type 2', kw: 22, connectors: [{ id: 1, std: 'Type 2', status: 'Available', error: 'NoError', sessionId: null }, { id: 2, std: 'Type 2', status: 'Available', error: 'NoError', sessionId: null }], heartbeat: now - int(5, 50) * 1000, firmware: 'v1.9.0', ocpp: 'OCPP 1.6J' });
      for (let i = 0; i < s.dc; i++) chargers.push({ id: `CP-${s.id.slice(1)}-D${i + 1}`, stationId: s.id, kind: 'DC', model: s.id === 'S06' ? 'DC 60 kW, CCS2 and CHAdeMO' : 'DC 60 kW, CCS2', kw: 60, connectors: [{ id: 1, std: 'CCS2', status: 'Available', error: 'NoError', sessionId: null }].concat(s.id === 'S06' ? [{ id: 2, std: 'CHAdeMO', status: 'Available', error: 'NoError', sessionId: null }] : []), heartbeat: now - int(5, 50) * 1000, firmware: 'v2.2.1', ocpp: 'OCPP 1.6J' });
    });

    // riders
    const used = new Set(); const nm = () => { let s; do { s = pick(FIRST) + ' ' + pick(LAST); } while (used.has(s)); used.add(s); return s; };
    const riders = [];
    for (let i = 0; i < 120; i++) riders.push({ id: 'R' + String(i + 1).padStart(3, '0'), name: nm(), phone: '07' + String(int(10000000, 99999999)), kind: 'boda', vehicle: `KM${'FGHJ'[i % 4]}${'ABCDEFGH'[int(0, 7)]} ${String(int(100, 999))}${'ABCDEFGHJK'[int(0, 9)]}`, wallet: 0, batteryId: null, lastOutSoc: 95, joined: addD(today, -int(20, 500)), kyc: 'ID verified', fleet: i % 6 === 0 ? 'Haraka Deliveries' : '' });
    for (let i = 0; i < 22; i++) riders.push({ id: 'R' + String(121 + i).padStart(3, '0'), name: nm(), phone: '07' + String(int(10000000, 99999999)), kind: 'car', vehicle: `KD${'ABCDEFGHJKLMN'[int(0, 12)]} ${int(100, 999)}${'ABCDEFGHJK'[int(0, 9)]} · ${pick(['Nissan Leaf', 'BYD Atto 3', 'Hyundai Kona Electric', 'Volkswagen ID.4', 'BYD Dolphin'])}`, wallet: 0, batteryId: null, lastOutSoc: 0, joined: addD(today, -int(20, 400)), kyc: 'ID verified', fleet: i % 7 === 0 ? 'Savanna Executive Cabs' : '' });
    const accounts = [
      { id: 'FA1', name: 'Haraka Deliveries Ltd', contact: 'Operations desk', phone: '0700 000 701', kraPin: 'P051••••••R', limitMonthly: 600000, discountPct: 5, status: 'active' },
      { id: 'FA2', name: 'Savanna Executive Cabs', contact: 'Fleet office', phone: '0700 000 702', kraPin: 'P052••••••T', limitMonthly: 300000, discountPct: 3, status: 'active' },
    ];
    riders.forEach((x) => { x.accountId = x.fleet === 'Haraka Deliveries' ? 'FA1' : x.fleet === 'Savanna Executive Cabs' ? 'FA2' : null; if (x.accountId) x.fleet = accounts.find((a) => a.id === x.accountId).name; });
    const bodasAll = riders.filter((x) => x.kind === 'boda');
    // three riders who own fleet-free bikes have not swapped for a week (illness, repairs): they hold a battery but are not in this week's swaps
    const dormant = bodasAll.filter((x) => !x.accountId).slice(-3); const dormantIds = new Set(dormant.map((x) => x.id));
    const bodas = bodasAll.filter((x) => !dormantIds.has(x.id));

    // batteries: one per rider + cabinet stock + workshop + retired
    const batteries = [];
    const mkBat = (i) => { const cycles = i % 37 === 5 ? int(1990, 2150) : int(40, 1850); return { id: 'BAT-' + String(10230 + i), model: settings.batteryModel, kwh: settings.batteryKwh, soc: 0, soh: r2(100 - cycles * 0.01 - between(0, 0.8)), cycles, temp: int(24, 34), status: 'in service', loc: { kind: 'none' }, commissioned: addD(today, -int(60, 900)), readyAt: 0, notes: '' }; };
    let bi = 0;
    bodasAll.forEach((x) => { const b = mkBat(bi++); b.soc = int(20, 95); b.loc = { kind: 'rider', riderId: x.id }; x.batteryId = b.id; x.lastOutSoc = int(90, 100); batteries.push(b); });
    cabinets.forEach((c) => c.slots.forEach((sl, k) => { if (k < c.slots.length - 2) { const b = mkBat(bi++); b.soc = int(92, 100); b.loc = { kind: 'slot', cabinetId: c.id, slot: sl.n }; b.readyAt = 0; sl.batteryId = b.id; batteries.push(b); } }));
    for (let k = 0; k < 6; k++) { const b = mkBat(bi++); b.soc = int(30, 70); b.loc = { kind: 'workshop' }; b.notes = pick(['Cell imbalance above 60 mV', 'Casing cracked', 'BMS reports high temperature']); batteries.push(b); }
    for (let k = 0; k < 4; k++) { const b = mkBat(bi++); b.soh = r2(between(72, 79)); b.cycles = int(2100, 2500); b.status = 'retired'; b.loc = { kind: 'retired' }; b.notes = 'Retired below 80% state of health'; b.retired = { date: addD(today, -int(20, 80)), soh: b.soh }; if (k < 2) b.retired.handover = { route: k === 0 ? 'second' : 'recycler', handler: k === 0 ? 'Jua Storage Refurbishers Ltd' : 'Taka Safi E-Waste Recyclers Ltd', licence: 'NEMA/EW/' + int(1000, 9999), transporter: 'NEMA/WT/' + int(10000, 99999), note: 'HN-' + int(10000, 99999), date: addD(today, -int(5, 15)) }; batteries.push(b); }

    // daily stats, swaps and sessions
    const stats = []; const swaps = []; const sessions = []; const wallet = []; const ocpp = [];
    const start = addD(today, -57); const nowMin = (now - day0(today)) / 60000;
    const dowToday = new Date(today + 'T12:00:00').getDay(); const monday = addD(today, -((dowToday + 6) % 7)); const detailStart = monday < addD(today, -3) ? monday : addD(today, -3);
    const byId = (id) => batteries.find((b) => b.id === id);
    const balance = {}; riders.forEach((x) => { balance[x.id] = int(0, 6) * 100; });
    const walletTx = (rid, t, kind, amount, ref, note) => { balance[rid] = r2(balance[rid] + amount); wallet.push({ id: 'W' + wallet.length.toString(36).toUpperCase().padStart(5, '0'), riderId: rid, t, kind, amount, ref, note, after: balance[rid] }); };
    const topupIfNeeded = (rid, t, need) => { if (balance[rid] < need) { const amt = [500, 1000, 1000, 1500, 2000][int(0, 4)]; walletTx(rid, t - int(2, 30) * 60000, 'topup', Math.max(amt, Math.ceil((need - balance[rid]) / 100) * 100), code(), 'M-Pesa STK push'); } };
    const chargeMinPerPct = 1.6; // about 2.7 h from empty to full in a cabinet slot
    for (let k = 0; k <= 57; k++) {
      const date = addD(start, k); const isToday = date === today; const detail = date >= detailStart; const dow = new Date(date + 'T12:00:00').getDay();
      const frac = isToday ? Math.max(0, Math.min(1, (nowMin - 330) / (22 * 60 - 330))) : 1;
      stations.forEach((s) => {
        const st = { id: 'ST' + s.id + date.replace(/-/g, ''), date, stationId: s.id, swaps: 0, swapRevenue: 0, swapKwh: 0, acSessions: 0, acKwh: 0, acRevenue: 0, acBusyMin: 0, dcSessions: 0, dcKwh: 0, dcRevenue: 0, dcBusyMin: 0, gridKwh: 0, gridKwhOff: 0 };
        const growth = 0.85 + 0.15 * k / 57; const wk = dow === 0 ? 0.7 : 1;
        // swaps
        if (s.slots) {
          const n = Math.round(s.spd * growth * wk * between(0.9, 1.1) * frac);
          if (!detail) { st.swaps = n; st.swapRevenue = n * settings.swapFlat; st.swapKwh = r2(n * between(1.9, 2.3)); }
          else {
            const cab = cabinets.find((c) => c.stationId === s.id);
            for (let j = 0; j < n; j++) {
              const t = day0(date) + (330 + (isToday ? (nowMin - 330) : (22 * 60 - 330)) * (j + 0.5) / n) * 60000 + int(-5, 5) * 60000;
              if (t > now) continue;
              const rd = bodas[int(0, bodas.length - 1)]; const held = byId(rd.batteryId);
              const inSoc = int(6, 38); held.soc = inSoc;
              // cabinet: free a slot, take the fullest ready battery
              const readyList = cab.slots.filter((x) => x.batteryId && byId(x.batteryId).readyAt <= t && byId(x.batteryId).status === 'in service');
              const empty = cab.slots.find((x) => !x.batteryId && !x.fault);
              if (!readyList.length || !empty) continue;
              const outSlot = readyList.sort((a, b) => byId(b.batteryId).soh - byId(a.batteryId).soh)[0]; const out = byId(outSlot.batteryId);
              const outSoc = int(92, 100);
              const price = CH.swapPrice(rd.lastOutSoc, inSoc, settings.batteryKwh, settings);
              if (!rd.accountId) topupIfNeeded(rd.id, t, price.gross);
              const sw = { id: 'SW' + String(swaps.length + 1).padStart(5, '0'), t, stationId: s.id, cabinetId: cab.id, riderId: rd.id, inBatteryId: held.id, inSoc, inSlot: empty.n, outBatteryId: out.id, outSoc, outSlot: outSlot.n, usedKwh: price.usedKwh, price: price.gross, vat: price.vat, basis: price.basis, billedTo: rd.accountId || null };
              swaps.push(sw); if (!rd.accountId) walletTx(rd.id, t, 'swap', -price.gross, sw.id, s.name);
              empty.batteryId = held.id; held.loc = { kind: 'slot', cabinetId: cab.id, slot: empty.n }; held.cycles = r2(held.cycles + (rd.lastOutSoc - inSoc) / 100); held.readyAt = t + (100 - inSoc) * chargeMinPerPct * 60000; held.soc = inSoc;
              outSlot.batteryId = null; out.loc = { kind: 'rider', riderId: rd.id }; out.soc = outSoc; rd.batteryId = out.id; rd.lastOutSoc = outSoc;
              st.swaps++; st.swapRevenue += price.gross; st.swapKwh = r2(st.swapKwh + (outSoc - inSoc) / 100 * settings.batteryKwh);
            }
          }
          st.gridKwh = r2(st.swapKwh / 0.9); st.gridKwhOff = r2(st.gridKwh * 0.3);
        }
        // charging sessions
        chargers.filter((c) => c.stationId === s.id).forEach((cp) => {
          const nS = Math.round((cp.kind === 'DC' ? between(4, 9) : between(2, 5)) * growth * wk * frac);
          for (let j = 0; j < nS; j++) {
            const kwh = r2(cp.kind === 'DC' ? between(14, 46) : between(7, 28));
            const startT = day0(date) + int(360, isToday ? Math.max(361, Math.floor(nowMin) - 60) : 1380) * 60000;
            if (startT > now - 30 * 60000) continue;
            const chargeMin = Math.round(kwh / (cp.kw * (cp.kind === 'DC' ? 0.75 : 0.5)) * 60);
            const idleMin = cp.kind === 'AC' ? int(0, 40) : int(0, 22);
            const rate = CH.kwhPrice(cp.kind, startT, settings);
            const cost = CH.sessionCost({ kind: cp.kind, kwh, idleMin, start: startT, rate }, settings);
            const busy = chargeMin + idleMin;
            if (cp.kind === 'DC') { st.dcSessions++; st.dcKwh = r2(st.dcKwh + kwh); st.dcRevenue = r2(st.dcRevenue + cost.total); st.dcBusyMin += busy; } else { st.acSessions++; st.acKwh = r2(st.acKwh + kwh); st.acRevenue = r2(st.acRevenue + cost.total); st.acBusyMin += busy; }
            const grid = r2(kwh / 0.93); st.gridKwh = r2(st.gridKwh + grid); if (CH.isOffPeak(startT, settings)) st.gridKwhOff = r2(st.gridKwhOff + grid);
            if (detail) {
              const car = riders.filter((x) => x.kind === 'car')[int(0, 21)];
              if (!car.accountId) topupIfNeeded(car.id, startT, cost.total);
              const conn = cp.connectors[j % cp.connectors.length];
              const ss = { id: 'CS' + String(sessions.length + 1).padStart(5, '0'), chargerId: cp.id, connectorId: conn.id, stationId: s.id, riderId: car.id, kind: cp.kind, start: startT, end: startT + busy * 60000, chargeEnd: startT + chargeMin * 60000, kwh, idleMin, rate, energy: cost.energy, idle: cost.idle, total: cost.total, vat: cost.vat, meterStart: int(100000, 900000), status: 'completed', startSoc: int(10, 45), endSoc: 0, method: car.accountId ? 'Fleet account' : 'Wallet', billedTo: car.accountId || null };
              ss.endSoc = Math.min(100, ss.startSoc + Math.round(kwh / 0.6));
              sessions.push(ss); if (!car.accountId) walletTx(car.id, ss.end, 'session', -cost.total, ss.id, s.name + ' · ' + cp.kind);
            }
          }
        });
        st.swapRevenue = r2(st.swapRevenue);
        stats.push(st);
      });
    }
    // battery charge state now in cabinets
    cabinets.forEach((c) => c.slots.forEach((sl) => { if (!sl.batteryId) return; const b = byId(sl.batteryId); if (b.readyAt > now) { b.soc = Math.min(99, Math.round(100 - (b.readyAt - now) / 60000 / chargeMinPerPct)); } else b.soc = Math.max(b.soc, int(95, 100)); }));
    // a faulty slot
    cabinets[2].slots[5].fault = true; if (cabinets[2].slots[5].batteryId) { const b = byId(cabinets[2].slots[5].batteryId); b.loc = { kind: 'workshop' }; b.notes = 'Removed from a faulty slot'; cabinets[2].slots[5].batteryId = null; }
    // wallets
    riders.forEach((x) => { x.wallet = balance[x.id]; });

    // live sessions now
    const live = [['CP-02-D1', 1, 'R121', 31], ['CP-04-A1', 2, 'R124', 52], ['CP-08-D1', 1, 'R130', 64]];
    live.forEach(([cpid, cn, rid, soc]) => {
      const cp = chargers.find((c) => c.id === cpid); const conn = cp.connectors.find((x) => x.id === cn); const t0 = now - int(10, 25) * 60000;
      const kwh = r2((cp.kind === 'DC' ? 40 : 11) * (now - t0) / 3600000 * (cp.kind === 'DC' ? 0.8 : 0.9));
      const ss = { id: 'CS' + String(sessions.length + 1).padStart(5, '0'), chargerId: cp.id, connectorId: cn, stationId: cp.stationId, riderId: rid, kind: cp.kind, start: t0, end: null, chargeEnd: null, kwh, idleMin: 0, rate: CH.kwhPrice(cp.kind, t0, settings), energy: 0, idle: 0, total: 0, vat: 0, meterStart: int(100000, 900000), status: 'charging', startSoc: soc - Math.round(kwh / 0.6), endSoc: soc, method: 'Wallet', capKwh: cp.kind === 'DC' ? 60 : 64 };
      sessions.push(ss); conn.status = 'Charging'; conn.sessionId = ss.id;
      const rd = riders.find((x) => x.id === rid); if (rd.wallet < 1500) { rd.wallet = r2(rd.wallet + 2000); wallet.push({ id: 'W' + wallet.length.toString(36).toUpperCase().padStart(5, '0'), riderId: rid, t: t0 - 120000, kind: 'topup', amount: 2000, ref: code(), note: 'M-Pesa STK push', after: rd.wallet }); }
    });

    // tickets: resolved history and two open
    const tickets = []; let tn = 140;
    const assets = chargers.map((c) => ({ id: c.id, stationId: c.stationId, conn: 1 })).concat(cabinets.map((c) => ({ id: c.id, stationId: c.stationId })));
    for (let k = 0; k < 15; k++) {
      const a = assets[int(0, assets.length - 1)]; const t = now - int(2, 56) * 864e5 - int(0, 600) * 60000; const hrs = between(1.5, 14);
      const isCab = a.id.startsWith('CAB');
      tickets.push({ id: 'TK' + (++tn), no: 'FT-' + tn, t, assetId: a.id, connectorId: isCab ? null : 1, stationId: a.stationId, source: k % 4 === 0 ? 'Rider report' : 'Charger fault (OCPP)', error: isCab ? pick(['Slot door sensor', 'Cabinet over temperature', 'Charger module fault']) : pick(ERRORS), summary: isCab ? 'Cabinet reported a fault' : 'Connector went to Faulted', priority: pick(['High', 'Normal', 'Normal']), techId: pick(TECHS).id, status: 'Resolved', resolvedAt: t + hrs * 3600000, resolution: pick(['Reset remotely', 'Replaced RCD', 'Cleaned and reseated connector', 'Replaced power meter', 'Firmware updated', 'Replaced slot door latch']), partsCost: pick([0, 0, 1800, 4500, 12500]), notes: '' });
    }
    const fcp = chargers.find((c) => c.id === 'CP-06-D1'); fcp.connectors[1].status = 'Faulted'; fcp.connectors[1].error = 'ConnectorLockFailure';
    tickets.push({ id: 'TK' + (++tn), no: 'FT-' + tn, t: now - 95 * 60000, assetId: fcp.id, connectorId: 2, stationId: fcp.stationId, source: 'Charger fault (OCPP)', error: 'ConnectorLockFailure', summary: 'CHAdeMO connector will not lock', priority: 'High', techId: 'T3', status: 'Assigned', resolvedAt: null, resolution: '', partsCost: 0, notes: '' });
    tickets.push({ id: 'TK' + (++tn), no: 'FT-' + tn, t: now - 40 * 60000, assetId: cabinets[2].id, connectorId: null, stationId: cabinets[2].stationId, source: 'Rider report', error: 'Slot door sensor', summary: 'Slot 6 door does not open; rider waited and used slot 9', priority: 'Normal', techId: null, status: 'Open', resolvedAt: null, resolution: '', partsCost: 0, notes: 'Reported from the rider app' });
    chargers.find((c) => c.id === 'CP-09-A1').connectors[1].status = 'Unavailable';

    // station compliance (EPRA guidelines: retail supply licence, completion certificate, KEBS type approval, licensed installer)
    stations.forEach((st, i) => { st.docs = { licence: { ref: 'EPRA/RSL/' + int(1000, 9999) + '/26', expiry: addD(today, int(90, 600)) }, completion: { ref: 'CC-' + int(10000, 99999), date: addD(today, -int(120, 700)), by: pick(['Mwangaza Electrical Contractors', 'Kilele Power Installations']), nextInspection: addD(today, int(30, 330)) }, installer: { name: pick(['Mwangaza Electrical Contractors', 'Kilele Power Installations']), ref: 'EPRA/EL/' + int(10000, 99999), expiry: addD(today, int(60, 360)) }, permit: { ref: 'SBP/' + int(100000, 999999), expiry: i % 4 === 1 ? today.slice(0, 4) + '-12-31' : (Number(today.slice(0, 4)) + 1) + '-12-31' }, eia: { ref: 'NEMA/EIA/PSL/' + int(10000, 99999), date: addD(today, -int(200, 900)) }, fire: { ref: 'FSC/' + int(1000, 9999), expiry: addD(today, int(60, 330)) } }; });
    stations[7].docs.fire.expiry = addD(today, -9);
    cabinets.forEach((c, i) => { c.kebs = 'KEBS-TA-' + int(100000, 999999); });
    stations[5].docs.licence.expiry = addD(today, 18); stations[2].docs.completion.nextInspection = addD(today, -4);
    chargers.forEach((c, i) => { c.kebs = i === 7 ? '' : 'KEBS-TA-' + int(100000, 999999); });
    // thermal lockouts logged by cabinets
    const thermal = [{ id: 'TH1', t: now - 2 * 864e5 - 3 * 3600e3, cabinetId: cabinets[4].id, slot: 3, temp: 61, action: 'Slot locked, charging stopped', cleared: now - 2 * 864e5 }, { id: 'TH2', t: now - 6 * 3600e3, cabinetId: cabinets[0].id, slot: 9, temp: 58, action: 'Slot locked, charging stopped', cleared: now - 5 * 3600e3 }];
    // fleet accounts are invoiced weekly (Monday to Sunday); the last three weeks are paid
    const invoices = [];
    accounts.forEach((a, ai) => { for (let w = 1; w <= 3; w++) { const from = addD(monday, -7 * w), to = addD(from, 6); const nSw = ai === 0 ? int(405, 450) : 0; const nSe = ai === 1 ? int(55, 68) : 0; const g = ai === 0 ? nSw * settings.swapFlat : r2(nSe * between(960, 1060)); const disc = r2(g * a.discountPct / 100); const due = r2(g - disc); invoices.push({ id: 'INV-' + a.id + '-' + from.replace(/-/g, ''), no: 'FI/' + from.replace(/-/g, '').slice(2) + '/' + a.id, accountId: a.id, from, to, swaps: nSw, sessions: nSe, swapTotal: ai === 0 ? g : 0, sessTotal: ai === 1 ? g : 0, gross: g, discount: disc, due, vat: CH.vatSplit(due).vat, net: CH.vatSplit(due).net, status: 'paid', issuedAt: addD(to, 1), paidAt: addD(to, 6), payRef: code() }); } });
    // a reservation
    const reservations = [{ id: 'RS1', riderId: 'R015', stationId: 'S01', kind: 'battery', t: now - 4 * 60000, expires: now + 11 * 60000, status: 'active' }];

    // OCPP log for the last hour
    chargers.forEach((cp) => { for (let k = 0; k < 4; k++) ocpp.push({ t: now - k * 5 * 60000 - int(0, 60) * 1000, cp: cp.id, dir: 'in', action: 'Heartbeat', info: '' }); });
    sessions.filter((x) => x.status === 'charging').forEach((x) => { ocpp.push({ t: x.start, cp: x.chargerId, dir: 'in', action: 'StartTransaction', info: `connector ${x.connectorId}, idTag ${x.riderId}, meterStart ${x.meterStart}` }); ocpp.push({ t: x.start + 1000, cp: x.chargerId, dir: 'in', action: 'StatusNotification', info: `connector ${x.connectorId}: Charging` }); });
    ocpp.push({ t: now - 95 * 60000, cp: 'CP-06-D1', dir: 'in', action: 'StatusNotification', info: 'connector 2: Faulted, ConnectorLockFailure' });
    ocpp.sort((a, b) => b.t - a.t);

    // November settlements, already paid
    const lastSwap = {}; swaps.forEach((x) => { lastSwap[x.riderId] = Math.max(lastSwap[x.riderId] || 0, x.t); });
    riders.forEach((x) => { x.lastSwapAt = lastSwap[x.id] || null; }); dormant.forEach((x, i) => { x.lastSwapAt = day0(detailStart) - (1 + i * 2) * 864e5 + 15 * 3600e3; });
    const techs = TECHS.map((t, i) => Object.assign({}, t, { licence: { cls: i === 0 ? 'Class B electrical worker' : 'Class A2 electrical worker', ref: 'EPRA/EW/' + int(10000, 99999), expiry: i === 2 ? addD(today, 21) : addD(today, int(200, 900)) } }));
    const data = { dormancy: [], accounts, thermal, invoices, settings, hosts: HOSTS, stations, cabinets, chargers, batteries, riders, techs, stats, swaps, sessions, wallet, tickets, reservations, ocpp, settlements: [], log: [{ t: now - 3600000, who: 'System', what: 'Demo data created' }] };
    const m0 = today.slice(0, 7); const prevEnd = addD(m0 + '-01', -1); const pm = prevEnd.slice(0, 7);
    if (pm + '-01' >= start) HOSTS.forEach((h, i) => { const st = CH.settlement(h, stations, stats, settings, pm + '-01', prevEnd); data.settlements.push(Object.assign({ id: 'SE-' + pm.replace('-', '') + '-' + h.id, no: 'HS/' + pm.replace('-', '/') + '/' + String(i + 1).padStart(3, '0'), status: 'paid', paidAt: addD(prevEnd, 7), method: h.payout === 'bank' ? 'Bank transfer (EFT)' : 'M-Pesa B2C', payRef: h.payout === 'bank' ? 'EFT' + int(100000, 999999) : code() }, st)); });
    return data;
  }
  function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  return { seed, ERRORS };
});
