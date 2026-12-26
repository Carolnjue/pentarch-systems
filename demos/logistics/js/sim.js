/* Pentarch Courier — operations runtime: dispatch, trips along real roads, hub sorting, POD, COD.
   In production these events come from the rider app and hub scanners; in the demo a simulator drives them.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const DB = PC.DB;
  const D = () => DB.data;
  const sessionStart = Date.now();
  const pathCache = new Map();
  const VEH = { shuttle: ['Shuttle van', ['KDA 518R', 'KDE 207C', 'KDG 664W']], linehaul: ['Linehaul truck', ['KCZ 902A', 'KDB 330F']] };

  PC.parcel = (id) => DB.get('parcels', id);
  PC.rider = (id) => DB.get('riders', id);
  PC.nodePt = (id) => { const n = PC.eng.nodes[id]; return n ? [n.lat, n.lng] : [-1.2864, 36.8172]; };
  PC.tripPath = function (t) {
    const k = t.from + '>' + t.to + '>' + t.mode; let p = pathCache.get(k);
    if (!p) { p = PC.eng.roadRoute(t.from, t.to, t.mode === 'truck' ? 'truck' : t.mode); pathCache.set(k, p); }
    return p;
  };
  PC.tripProgress = (t, now = Date.now()) => Math.max(0, Math.min(1, (now - t.start) / t.dur));
  PC.tripOf = (riderId) => D().trips.find((t) => t.riderId === riderId && !t.done);
  PC.riderPos = function (r, now = Date.now()) {
    const t = PC.tripOf(r.id);
    if (t) { const p = PC.tripPath(t); const a = PC.eng.position(p.coords, PC.tripProgress(t, now)); return { pos: a.pos, bearing: a.bearing, trip: t }; }
    return { pos: PC.nodePt(r.node), bearing: 0, trip: null };
  };
  PC.tripEta = (t, now = Date.now()) => Math.max(0, t.start + t.dur - now);
  PC.realMinutes = (t) => Math.round(PC.tripPath(t).minutes);

  function startTrip(kind, { riderId = null, from, to, parcels = [], mode }) {
    const s = D().settings; const r = riderId ? PC.rider(riderId) : null;
    mode = mode || (r ? r.mode : kind === 'linehaul' ? 'truck' : 'van');
    const t = { id: PC.uid('trip'), kind, riderId, from, to, parcels, mode, start: Date.now(), done: false };
    const minutes = PC.tripPath(t).minutes || 1;
    const cap = kind === 'linehaul' ? 140e3 : 110e3;
    t.dur = Math.round(Math.max(18e3, Math.min(cap, (minutes * 60e3) / (s.speed || 10))));
    if (!r) { const [lbl, plates] = VEH[kind] || ['Vehicle', ['—']]; t.label = lbl + ' · ' + plates[Math.floor(Math.random() * plates.length)]; }
    D().trips.push(t);
    if (r) r.lastMove = Date.now();
    return t;
  }

  function event(p, s, note, at, t = Date.now()) {
    p.events.push(PC._offline ? { s, t, note, at: at || null, offline: PC._offline } : { s, t, note, at: at || null });
    if (s !== 'note') p.status = s;
    p.updatedAt = t;
  }
  PC.event = event;

  /* ---------- assignment ---------- */
  PC.candidates = function (p, kind) {
    const riders = D().riders.filter((r) => r.online);
    const job = { pickup: kind === 'pickup' ? p.from : p.hubId, weightKg: p.weightKg };
    const vs = riders.map((r) => ({ id: r.id, node: PC.riderNodeNow(r), mode: r.mode, jobs: r.jobs.length, loadKg: r.jobs.reduce((s, j) => s + (PC.parcel(j.parcelId) || {}).weightKg || 0, 0) }));
    let ranked = PC.eng.assign(job, vs);
    if (kind === 'deliver') ranked = ranked.map((v) => Object.assign(v, { score: v.score + (PC.rider(v.id).branchId === p.hubId ? 0 : 25) })).sort((a, b) => a.score - b.score);
    if (p.weightKg > 18) ranked = ranked.map((v) => Object.assign(v, { score: v.score + (v.mode === 'van' ? 0 : 500) })).sort((a, b) => a.score - b.score);
    return ranked;
  };
  PC.riderNodeNow = (r) => { const t = PC.tripOf(r.id); return t ? t.to : r.node; };

  PC.assign = function (parcelId, riderId, kind, by = 'Dispatcher') {
    const p = PC.parcel(parcelId); const r = PC.rider(riderId); if (!p || !r) return;
    kind = kind || (p.status === 'booked' ? 'pickup' : 'deliver');
    // remove from any other rider queue of the same kind
    D().riders.forEach((x) => { x.jobs = x.jobs.filter((j) => !(j.parcelId === parcelId && j.type === kind)); });
    r.jobs.push({ type: kind, parcelId, at: Date.now() });
    if (kind === 'pickup') p.pickupRiderId = r.id; else p.deliveryRiderId = r.id;
    event(p, 'note', `${kind === 'pickup' ? 'Pickup' : 'Delivery'} assigned to ${r.name} by ${by}`, null);
    p.status = kind === 'pickup' ? 'booked' : p.status;
    DB.save(); PC.emit('change', 'parcels');
  };
  PC.unassign = function (parcelId) {
    const p = PC.parcel(parcelId);
    D().riders.forEach((x) => { const j = x.jobs.find((jj) => jj.parcelId === parcelId); if (j && !(j.loaded && p.status === 'out')) x.jobs = x.jobs.filter((jj) => jj.parcelId !== parcelId); });
    if (p.status === 'booked') p.pickupRiderId = null; else if (p.status !== 'out') p.deliveryRiderId = null;
    p.queuedAt = Date.now(); DB.save(); PC.emit('change', 'parcels');
  };
  PC.autoAssignAll = function () {
    let n = 0;
    D().parcels.filter((p) => needsPickup(p) || needsDelivery(p)).forEach((p) => { const kind = needsPickup(p) ? 'pickup' : 'deliver'; const c = PC.candidates(p, kind).find((v) => v.jobs < 5); if (c) { PC.assign(p.id, c.id, kind, 'Auto-dispatch'); n++; } });
    return n;
  };
  const needsPickup = (p) => p.status === 'booked' && !p.pickupRiderId;
  const needsDelivery = (p) => p.ready && !p.deliveryRiderId && ['hub', 'transit'].includes(p.status) && !PC.isUp(p.to);
  PC.needsPickup = needsPickup; PC.needsDelivery = needsDelivery;

  /* ---------- rider actions (rider app or autopilot) ---------- */
  /* all pickups this rider has at the same sender address (one stop, many parcels) */
  PC.batchAt = (r, p0) => { const first = p0 || PC.parcel((r.waiting && r.waiting.parcelId) || (r.jobs.find((j) => j.type === 'pickup') || {}).parcelId); if (!first) return []; return r.jobs.filter((j) => j.type === 'pickup').map((j) => PC.parcel(j.parcelId)).filter((q) => q && q.status === 'booked' && q.from === first.from && q.sender.name === first.sender.name); };
  PC.confirmPickup = function (riderId, parcelId) {
    const r = PC.rider(riderId); const p = PC.parcel(parcelId);
    event(p, 'picked', 'Collected by ' + r.name, p.from);
    r.carrying = r.carrying || []; r.carrying.push(p.id);
    r.jobs = r.jobs.filter((j) => !(j.parcelId === parcelId && j.type === 'pickup')); r.waiting = null;
    PC.notify(p, 'picked'); DB.save(); PC.emit('change', 'parcels');
  };
  PC.completeDelivery = function (riderId, parcelId, pod) {
    const r = PC.rider(riderId); const p = PC.parcel(parcelId); const now = Date.now();
    if (pod.failed) {
      p.failReason = pod.reason; p.attempts = (p.attempts || 0) + 1; event(p, 'failed', pod.reason + (pod.note ? ' — ' + pod.note : ''), p.to);
      p.ready = false; p.deliveryRiderId = r.id; PC.notify(p, 'failed');
    } else {
      p.pod = { offlineSync: PC._offline || undefined, receivedBy: pod.receivedBy || p.receiver.name, otpOk: !!pod.otpOk, signature: pod.signature || null, photo: pod.photo || null, t: now, by: r.id, pos: PC.riderPos(r).pos };
      event(p, 'delivered', 'Received by ' + p.pod.receivedBy + (p.pod.otpOk ? ' · OTP verified' : '') + (p.pod.signature ? ' · signed' : '') + (p.pod.photo ? ' · photo' : ''), p.to);
      p.deliveredAt = now; p.onTime = now <= p.dueAt; p.ready = false; p.deliveryRiderId = r.id;
      if (p.cod.amount) { p.cod.collected = true; p.cod.method = pod.codMethod || 'M-Pesa'; p.cod.ref = pod.codRef || (p.cod.method === 'M-Pesa' ? PC.mpesaRef() : ''); p.cod.at = now; p.cod.riderId = r.id; p.cod.remitted = p.cod.method === 'M-Pesa'; if (p.cod.method === 'Cash') r.codCash = (r.codCash || 0) + p.cod.amount; PC.notify(p, 'cod'); }
      PC.notify(p, 'delivered');
    }
    r.jobs = r.jobs.filter((j) => !(j.parcelId === parcelId && j.type === 'deliver')); r.waiting = null; r.done = (r.done || 0) + 1;
    DB.save(); PC.emit('change', 'parcels');
  };
  PC.reattempt = function (parcelId) { const p = PC.parcel(parcelId); p.ready = true; p.readyAt = Date.now(); p.deliveryRiderId = null; p.status = 'hub'; p.events.push({ s: 'note', t: Date.now(), note: 'Rescheduled for another attempt', at: p.hubId }); p.queuedAt = Date.now(); DB.save(); PC.emit('change', 'parcels'); };
  PC.returnToSender = function (parcelId) { const p = PC.parcel(parcelId); event(p, 'returned', 'Returned to sender after ' + (p.attempts || 1) + ' attempt(s)', p.from); p.ready = false; DB.save(); PC.emit('change', 'parcels'); };
  PC.cancelParcel = function (parcelId) { const p = PC.parcel(parcelId); D().riders.forEach((x) => (x.jobs = x.jobs.filter((j) => j.parcelId !== parcelId))); event(p, 'cancelled', 'Cancelled by operations', null); DB.save(); PC.emit('change', 'parcels'); };

  function autoPod(r, p) {
    const s = D().settings; const rnd = Math.random();
    if (rnd < (s.failRate || 0)) return { failed: true, reason: ['Recipient unreachable', 'Customer asked to reschedule', 'Address not found'][Math.floor(Math.random() * 3)] };
    return { otpOk: Math.random() < 0.85, signature: PC.fakeSignature(), receivedBy: Math.random() < 0.85 ? p.receiver.name : 'Gate attendant', codMethod: Math.random() < 0.7 ? 'M-Pesa' : 'Cash' };
  }

  /* ---------- trip completion ---------- */
  function finishTrip(t) {
    t.done = true; t.endedAt = t.start + t.dur;
    const r = t.riderId ? PC.rider(t.riderId) : null;
    if (r) r.node = t.to;
    if (t.kind === 'to-pickup') {
      const p = PC.parcel(t.parcels[0]);
      if (!p || p.status !== 'booked') return;
      if (r.auto) PC.batchAt(r).forEach((q) => PC.confirmPickup(r.id, q.id)); else r.waiting = { type: 'pickup', parcelId: p.id, since: Date.now() };
    } else if (t.kind === 'to-hub') {
      (r.carrying || []).forEach((id) => { const p = PC.parcel(id); if (!p) return; event(p, 'hub', 'Received at ' + PC.nodeName(t.to) + ' · scanned in', t.to); p.hubId = t.to; p.hubAt = Date.now(); });
      r.carrying = [];
    } else if (t.kind === 'delivery') {
      const p = PC.parcel(t.parcels[0]); if (!p || p.status !== 'out') return;
      if (r.auto) PC.completeDelivery(r.id, p.id, autoPod(r, p)); else r.waiting = { type: 'drop', parcelId: p.id, since: Date.now() };
    } else if (t.kind === 'shuttle' || t.kind === 'linehaul') {
      t.parcels.forEach((id) => { const p = PC.parcel(id); if (!p) return; p.events.push({ s: 'transit', t: Date.now(), note: 'Arrived at ' + PC.nodeName(t.to), at: t.to }); p.hubId = t.to; p.ready = true; p.readyAt = Date.now(); p.queuedAt = Date.now(); p.tripId = null; if (PC.isUp(p.to)) p.timer = { at: Date.now() + 20e3, action: 'up-out' }; });
    }
    if (r) r.lastMove = Date.now();
  }

  function runRider(r) {
    if (!r.online && !r.jobs.length) return;
    if (PC.tripOf(r.id) || r.waiting || r.hold) return;
    r.carrying = r.carrying || [];
    const job = r.jobs[0];
    if (!job) {
      r.planLocked = false;
      if (r.carrying.length) startTrip('to-hub', { riderId: r.id, from: r.node, to: r.branchId });
      else if (r.node !== r.branchId && Date.now() - (r.lastMove || 0) > 6e3) startTrip('return', { riderId: r.id, from: r.node, to: r.branchId });
      return;
    }
    const p = PC.parcel(job.parcelId);
    if (!p || ['delivered', 'cancelled', 'returned'].includes(p.status)) { r.jobs.shift(); return; }
    if (job.type === 'pickup') {
      if (p.status !== 'booked') { r.jobs.shift(); return; }
      if (r.node === p.from && PC.batchAt(r, p).length > 1 && r.auto) { PC.batchAt(r, p).forEach((q) => PC.confirmPickup(r.id, q.id)); return; }
      startTrip('to-pickup', { riderId: r.id, from: r.node, to: p.from, parcels: [p.id] });
    } else {
      if (r.carrying.length && r.node !== r.branchId) { startTrip('to-hub', { riderId: r.id, from: r.node, to: r.branchId }); return; }
      if (!job.loaded) {
        if (r.node !== p.hubId) { startTrip('reposition', { riderId: r.id, from: r.node, to: p.hubId }); return; }
        // at the hub: load every delivery waiting here for this rider
        r.jobs.filter((j) => j.type === 'deliver' && !j.loaded).forEach((j) => { const q = PC.parcel(j.parcelId); if (q && q.hubId === r.node && q.ready) { j.loaded = true; event(q, 'out', 'Out for delivery with ' + r.name + ' (' + r.plate + ')', r.node); PC.notify(q, 'out'); } });
        // re-sequence loaded drops by road time
        const loaded = r.jobs.filter((j) => j.loaded); const rest = r.jobs.filter((j) => !j.loaded);
        if (loaded.length > 1 && !r.planLocked) { const seq = PC.eng.sequence(r.node, loaded.map((j) => PC.parcel(j.parcelId).to), r.mode); const ordered = []; seq.order.forEach((node) => { const i = loaded.findIndex((j) => PC.parcel(j.parcelId).to === node); if (i > -1) ordered.push(loaded.splice(i, 1)[0]); }); r.jobs = ordered.concat(loaded, rest); }
        if (!r.jobs[0].loaded) return;
      }
      const q = PC.parcel(r.jobs[0].parcelId);
      startTrip('delivery', { riderId: r.id, from: r.node, to: q.to, parcels: [q.id] });
    }
  }

  function hubWork(now) {
    const groups = {};
    D().parcels.forEach((p) => {
      if (p.status === 'hub' && !p.ready && p.hubId && now - (p.hubAt || p.updatedAt) > 6e3) {
        const dest = PC.isUp(p.to) ? p.to : PC.areaHub(p.to);
        if (dest === p.hubId) { event(p, 'transit', 'Sorted for delivery route at ' + PC.nodeName(p.hubId), p.hubId); p.ready = true; p.readyAt = now; p.queuedAt = now; }
        else (groups[p.hubId + '>' + dest] = groups[p.hubId + '>' + dest] || []).push(p);
      }
      if (p.status === 'transit' && !p.ready && !p.tripId) {
        const dest = PC.isUp(p.to) ? p.to : PC.areaHub(p.to); const from = p.hubId || 'H-IND';
        if (dest === from) { p.ready = true; p.readyAt = now; return; }
        const t = startTrip(PC.isUp(p.to) ? 'linehaul' : 'shuttle', { from, to: dest, parcels: [p.id] }); p.tripId = t.id;
      }
      if (p.timer && now >= p.timer.at) {
        const a = p.timer.action; p.timer = null;
        if (a === 'up-out' && p.status === 'transit') { event(p, 'out', 'Out for delivery from ' + PC.nodeName(p.to) + ' (branch rider)', p.to); PC.notify(p, 'out'); p.timer = { at: now + 30e3, action: 'up-del' }; }
        else if (a === 'up-del' && p.status === 'out') { p.pod = { receivedBy: p.receiver.name, otpOk: true, signature: PC.fakeSignature(), photo: null, t: now, by: null }; event(p, 'delivered', 'Received by ' + p.receiver.name + ' · OTP verified', p.to); p.deliveredAt = now; p.onTime = now <= p.dueAt; p.ready = false; if (p.cod.amount) { p.cod.collected = true; p.cod.method = 'M-Pesa'; p.cod.ref = PC.mpesaRef(); p.cod.at = now; p.cod.remitted = true; } PC.notify(p, 'delivered'); }
      }
    });
    for (const [k, ps] of Object.entries(groups)) {
      const [from, to] = k.split('>'); const kind = PC.isUp(to) ? 'linehaul' : 'shuttle';
      const t = startTrip(kind, { from, to, parcels: ps.map((p) => p.id) });
      ps.forEach((p) => { event(p, 'transit', (kind === 'linehaul' ? 'Linehaul to ' : 'Shuttle to ') + PC.nodeName(to) + ' · ' + t.label.split(' · ')[1], from); p.tripId = t.id; });
    }
  }

  function autoDispatch(now) {
    const s = D().settings; const wait = (s.autoAssignSec || 45) * 1000; if (!s.autoAssignSec) return;
    D().parcels.forEach((p) => {
      const since = Math.max(p.queuedAt || 0, p.createdAt, sessionStart);
      if (needsPickup(p) && now - since > wait) { const same = D().riders.find((r) => r.online && r.jobs.some((j) => { const q = j.type === 'pickup' && PC.parcel(j.parcelId); return q && q.status === 'booked' && q.from === p.from && q.sender.name === p.sender.name; })); const c = same ? { id: same.id } : PC.candidates(p, 'pickup').find((v) => v.jobs < 4); if (c) PC.assign(p.id, c.id, 'pickup', same ? 'Auto-dispatch (same pickup stop)' : 'Auto-dispatch'); }
      const since2 = Math.max(p.queuedAt || 0, p.readyAt || 0, sessionStart);
      if (needsDelivery(p) && now - since2 > wait) { const c = PC.candidates(p, 'deliver').find((v) => v.jobs < 5); if (c) PC.assign(p.id, c.id, 'deliver', 'Auto-dispatch'); }
    });
  }

  let lastTraffic = Date.now();
  function traffic(now) {
    const s = D().settings; if (!s.traffic || now - lastTraffic < 32e3) return; lastTraffic = now;
    const active = D().parcels.filter((p) => !['delivered', 'cancelled', 'returned', 'failed'].includes(p.status)).length;
    if (active >= 18) return;
    const accs = D().accounts; const acc = accs[Math.floor(Math.random() * accs.length)];
    const areas = Object.keys(PC.AREAS).filter((a) => a !== acc.area);
    const to = Math.random() < 0.08 ? PC.UPCOUNTRY[Math.floor(Math.random() * PC.UPCOUNTRY.length)] : areas[Math.floor(Math.random() * areas.length)];
    const N = PC.SAMPLE_NAMES; const name = N.GIVEN[Math.floor(Math.random() * N.GIVEN.length)] + ' ' + N.FIRST[Math.floor(Math.random() * N.FIRST.length)];
    PC.createBooking({ accountId: acc.id, sender: { name: acc.name, contact: acc.contact, phone: acc.phone, area: acc.area, address: acc.street }, receiver: { name, phone: '07\u2022\u2022 \u2022\u2022\u2022 ' + String(Math.floor(Math.random() * 1000)).padStart(3, '0'), area: to, address: PC.isUp(to) ? 'Collect at branch' : PC.STREETS[to][0] }, weightKg: Math.round((0.4 + Math.random() * 4) * 10) / 10, dims: { l: 30, w: 20, h: 12 }, service: PC.isUp(to) ? 'upcountry' : Math.random() < 0.25 ? 'express' : 'sameday', codAmount: Math.random() < 0.35 ? Math.round((900 + Math.random() * 6000) / 50) * 50 : 0, contents: ['Skincare set', 'Books', 'Phone accessories', 'Dress', 'Pharmacy order'][Math.floor(Math.random() * 5)], channel: 'API' });
  }

  /* ---------- booking ---------- */
  PC.createBooking = function (b) {
    const d = D(); const acc = b.accountId ? d.accounts.find((a) => a.id === b.accountId) : null;
    const price = PC.quote({ from: b.sender.area, to: b.receiver.area, parcel: { weightKg: b.weightKg, dims: b.dims, pieces: b.pieces || 1 }, service: b.service, codAmount: b.codAmount, declaredValue: b.declaredValue, insure: b.insure, fragile: b.fragile, discountPct: acc ? acc.discountPct : 0 });
    d.seq++;
    const now = Date.now();
    const p = {
      id: PC.uid('p'), waybill: PC.makeWaybill(d.seq, now), createdAt: now, updatedAt: now, accountId: acc ? acc.id : null, sender: b.sender, receiver: b.receiver, from: b.sender.area, to: b.receiver.area,
      weightKg: b.weightKg, dims: b.dims, pieces: b.pieces || 1, contents: b.contents || '', service: b.service, fragile: !!b.fragile, declaredValue: b.declaredValue || 0, insured: !!b.insure, notes: b.notes || '',
      cod: { amount: b.codAmount || 0, collected: false, method: '', ref: '', remitted: false, paidOut: false }, price, payment: acc ? 'account' : b.payment || 'mpesa', paidRef: acc ? '' : b.paidRef || '',
      status: 'booked', events: [], otp: String(1000 + Math.floor(Math.random() * 9000)), attempts: 0, queuedAt: now,
      dueAt: now + (PC.isUp(b.receiver.area) ? d.rates.upcountry[b.receiver.area].hours * 3600e3 : d.rates.services[b.service].minutes * 60e3),
    };
    event(p, 'booked', (b.channel === 'API' ? 'Booked via API by ' : 'Booked by ') + (acc ? acc.name : b.channel || 'counter staff'), PC.areaHub(p.from));
    d.parcels.unshift(p);
    PC.notify(p, 'booked');
    DB.save(); PC.emit('change', 'parcels');
    return p;
  };

  /* ---------- main loop ---------- */
  let running = false;
  PC.tick = function () {
    const now = Date.now(); const d = D(); let changed = false;
    // complete finished trips in time order (catches up after the tab was closed)
    d.trips.filter((t) => !t.done && now >= t.start + t.dur).sort((a, b) => a.start + a.dur - (b.start + b.dur)).forEach((t) => { finishTrip(t); changed = true; });
    d.trips = d.trips.filter((t) => !t.done || now - t.endedAt < 5 * 60e3).slice(-200);
    const before = d.trips.length;
    hubWork(now); autoDispatch(now);
    d.riders.forEach((r) => runRider(r));
    traffic(now);
    if (d.trips.length !== before) changed = true;
    if (changed) { DB.save(); PC.emit('change', 'trips'); }
    PC.emit('tick', now);
  };
  PC.repair = function () {
    const d = D();
    d.riders.forEach((r) => { r.carrying = r.carrying || []; r.jobs = r.jobs || []; });
    d.parcels.forEach((p) => {
      if (p.status === 'picked' && p.pickupRiderId) { const r = PC.rider(p.pickupRiderId); if (r && !r.carrying.includes(p.id) && !d.trips.some((t) => !t.done && t.riderId === r.id && t.kind === 'to-hub')) { r.carrying.push(p.id); if (r.node === r.branchId) r.node = p.from; } }
      if (p.status === 'out' && p.deliveryRiderId && !PC.isUp(p.to)) { const r = PC.rider(p.deliveryRiderId); if (r && !r.jobs.some((j) => j.parcelId === p.id)) r.jobs.unshift({ type: 'deliver', parcelId: p.id, loaded: true, at: Date.now() }); }
      if (p.tripId && !d.trips.some((t) => t.id === p.tripId && !t.done)) p.tripId = null;
    });
  };
  PC.startSim = function () { if (running) return; running = true; PC.repair(); PC.tick(); setInterval(PC.tick, 1000); };
})();
