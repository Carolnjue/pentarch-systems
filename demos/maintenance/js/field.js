/* Pentarch Maintain — asset hierarchy, offline outbox with queued sync, IoT meter and sensor feeds.  by Pentarch Systems */
(function () {
  'use strict';
  const PM = window.PM; const D = () => PM.DB.data; const H = 3600e3;

  /* ---------- hierarchy ---------- */
  PM.children = (id) => D().assets.filter((a) => a.parentId === id);
  PM.descendants = (id) => { const out = []; const walk = (x) => PM.children(x).forEach((c) => { out.push(c); walk(c.id); }); walk(id); return out; };
  PM.ancestors = (a) => { const out = []; let p = a && a.parentId && PM.asset(a.parentId); while (p && out.length < 10) { out.unshift(p); p = p.parentId && PM.asset(p.parentId); } return out; };
  PM.assetPath = (a) => PM.ancestors(a).map((x) => x.name).concat(a.name).join(' › ');
  PM.treeOrder = (list) => { const ids = new Set(list.map((a) => a.id)); const roots = list.filter((a) => !a.parentId || !ids.has(a.parentId)); const out = []; const walk = (a, depth) => { out.push({ a, depth }); list.filter((c) => c.parentId === a.id).sort((x, y) => x.tag.localeCompare(y.tag)).forEach((c) => walk(c, depth + 1)); }; roots.sort((x, y) => x.tag.localeCompare(y.tag)).forEach((a) => walk(a, 0)); return out; };

  /* ---------- time override for replaying offline actions at the time they happened ---------- */
  PM.withTime = function (t, fn) { const real = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = real; } };

  /* ---------- offline outbox ---------- */
  const OKEY = () => PM.KEY + '-outbox';
  PM.net = { simOffline: false, get online() { return navigator.onLine && !this.simOffline; } };
  PM.outbox = () => { try { return JSON.parse(localStorage.getItem(OKEY())) || []; } catch (e) { return []; } };
  const saveBox = (b) => localStorage.setItem(OKEY(), JSON.stringify(b));
  PM.queue = function (kind, args) { const b = PM.outbox(); b.push({ id: PM.uid('q'), t: Date.now(), kind, args }); saveBox(b); PM.emit('outbox'); };
  const STATUS_AFTER = { arrive: 'arrived', start: 'in_progress', parts: 'parts_needed', complete: 'completed' };
  PM.vWO = function (w) { // the work order as the technician's phone sees it, with queued actions applied
    const q = PM.outbox().filter((x) => x.args.woId === w.id); if (!q.length) return w;
    const v = Object.assign({}, w, { checklist: w.checklist.map((c) => Object.assign({}, c)), pending: q.length });
    q.forEach((x) => { if (x.kind === 'ack') v.ackAt = x.t; if (STATUS_AFTER[x.kind]) { v.status = STATUS_AFTER[x.kind]; if (x.kind === 'start') v.segStart = x.t; } if (x.kind === 'step') Object.assign(v.checklist[x.args.i], x.args.patch); });
    return v;
  };
  const APPLY = {
    ack: (a) => PM.ackWO(a.woId, a.techId), arrive: (a) => PM.arriveWO(a.woId, a.techId, 'scan'), start: (a) => PM.startWO(a.woId, a.techId),
    parts: (a) => PM.needParts(a.woId, a.techId, a.items), complete: (a) => PM.completeWO(a.woId, a.techId, a.f),
    comment: (a) => { const w = PM.wo(a.woId); (w.comments = w.comments || []).push({ t: Date.now(), by: a.by, text: a.text, offline: PM._offline || undefined }); PM.DB.save(); },
    step: (a) => { const w = PM.wo(a.woId); Object.assign(w.checklist[a.i], a.patch); PM.DB.save(); },
  };
  PM.act = function (kind, args) { if (PM.net.online) { APPLY[kind](args); return 'done'; } PM.queue(kind, args); return 'queued'; };
  PM.flush = function () {
    const b = PM.outbox(); if (!b.length || !PM.net.online) return 0; const at = Date.now();
    b.forEach((x) => { PM._offline = at; try { PM.withTime(x.t, () => APPLY[x.kind](x.args)); } catch (e) { console.warn('sync failed', x, e); } PM._offline = null; });
    saveBox([]); PM.lastSync = at; PM.DB.save(true); PM.emit('change', 'workOrders'); PM.emit('outbox'); return b.length;
  };
  window.addEventListener('online', () => { const n = PM.flush(); if (n) PM.toast(`Back online · ${n} action${n > 1 ? 's' : ''} synced`); PM.emit('outbox'); });
  window.addEventListener('offline', () => { PM.toast('No network · actions are saved on this phone and sync later', 'info'); PM.emit('outbox'); });
  PM.setSimOffline = (v) => { PM.net.simOffline = v; if (!v) { const n = PM.flush(); if (n) PM.toast(`Signal back · ${n} action${n > 1 ? 's' : ''} synced to the desk`); } else PM.toast('No signal (simulated) · actions are saved on the phone', 'info'); PM.emit('outbox'); };

  /* ---------- IoT feeds ---------- */
  PM.feedTick = function () {
    const d = D(); const hrs = (d.settings.feedHoursPerTick != null ? d.settings.feedHoursPerTick : 1); if (!hrs) return; let created = 0;
    d.assets.forEach((a) => {
      if (a.meter && a.meter.feed && a.meter.feed.source === 'iot' && a.meter.feed.on && a.status !== 'down') {
        const inc = (a.meter.perDay / 24) * hrs * (0.9 + Math.random() * 0.2); const v = Math.round(a.meter.value + inc);
        const last = a.meter.readings[a.meter.readings.length - 1];
        if (last && last.by.startsWith('IoT') && Date.now() - last.t < 60e3) { last.v = v; last.t = Date.now(); } else a.meter.readings.push({ t: Date.now(), v, by: 'IoT: ' + a.meter.feed.gateway });
        if (a.meter.readings.length > 120) a.meter.readings.splice(0, a.meter.readings.length - 120);
        a.meter.value = v; a.meter.feed.lastAt = Date.now();
      }
      (a.sensors || []).forEach((s) => {
        const [lo, hi] = s.normal; const mid = (lo + hi) / 2; s.value = s.value + (mid - s.value) * 0.25 + (Math.random() - 0.5) * (hi - lo) * 0.3 + s.drift; if (s.drift) s.drift *= 1.08;
        s.value = Math.round(s.value * 100) / 100; s.history.push(s.value); if (s.history.length > 60) s.history.shift();
        const bad = s.dir === 'high' ? s.value >= s.alarm : s.value <= s.alarm; s.over = bad ? s.over + 1 : 0; s.at = Date.now();
        if (s.over === 3 && !d.workOrders.some((w) => w.assetId === a.id && w.sensorKey === s.key && PM.isActiveWork(w))) {
          const w = PM.createWO({ assetId: a.id, type: 'corrective', priority: a.criticality === 'A' ? 2 : 3, title: `Condition alert: ${s.label.toLowerCase()} ${s.value} ${s.unit}`, description: `${s.label} has been at or beyond the alarm limit of ${s.alarm} ${s.unit} for 3 readings in a row (normal ${lo}–${hi} ${s.unit}). Raised automatically by the IoT gateway.`, reportedBy: { name: 'IoT gateway GW-01', via: 'Sensor' } });
          w.sensorKey = s.key; s.drift = 0; created++;
        }
      });
    });
    const n = PM.runScheduler(); PM.DB.save(); PM.emit('feed');
    if (n || created) { PM.emit('change', 'workOrders'); if (n) PM.toast(`IoT meter reading crossed a PM trigger · ${n} PM work order created`, 'info', 4500); if (created) PM.toast('Sensor alarm · condition-based work order raised', 'err', 4500); }
  };
  PM.injectFault = (assetId, key) => { const s = PM.asset(assetId).sensors.find((x) => x.key === key); const span = s.normal[1] - s.normal[0]; s.drift = (s.dir === 'high' ? 1 : -1) * span * 0.55; PM.DB.save(); };
  PM.fastForward = (assetId, hours) => { const a = PM.asset(assetId); const v = Math.round(a.meter.value + (a.meter.perDay / 24) * hours); a.meter.readings.push({ t: Date.now(), v, by: 'IoT: ' + a.meter.feed.gateway + ' (fast-forward ' + hours + ' h)' }); a.meter.value = v; const n = PM.runScheduler(); PM.DB.save(); PM.emit('change', 'assets'); return n; };
  PM.startFeeds = () => setInterval(PM.feedTick, 5000);
})();
