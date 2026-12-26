/* Pentarch Courier — rider app offline outbox: actions taken with no signal are saved on the phone with their real
   time, shown to the rider at once, and replayed at that time when the signal returns. The desk marks them.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC;
  const OKEY = () => PC.KEY + '-outbox';
  PC.net = { simOffline: false, get online() { return navigator.onLine && !this.simOffline; } };
  PC.outbox = () => { try { return JSON.parse(localStorage.getItem(OKEY())) || []; } catch (e) { return []; } };
  const saveBox = (b) => { try { localStorage.setItem(OKEY(), JSON.stringify(b)); } catch (e) { PC.toast('Phone storage is full. Connect to sync.', 'err'); } };
  PC.withTime = function (t, fn) { const real = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = real; } };
  const APPLY = {
    pickup: (a) => { const r = PC.rider(a.riderId); PC.confirmPickup(a.riderId, a.parcelId); const left = PC.batchAt(r, PC.parcel(a.parcelId)).filter((q) => q.status === 'booked'); if (left.length) r.waiting = { type: 'pickup', parcelId: left[0].id, since: Date.now() }; },
    deliver: (a) => PC.completeDelivery(a.riderId, a.parcelId, a.pod),
  };
  PC.riderAct = function (kind, args) { if (PC.net.online) { APPLY[kind](args); return 'done'; } const b = PC.outbox(); b.push({ id: PC.uid('q'), t: Date.now(), kind, args }); saveBox(b); PC.emit('outbox'); return 'queued'; };
  PC.queuedFor = (riderId) => PC.outbox().filter((x) => x.args.riderId === riderId);
  PC.isQueued = (parcelId) => PC.outbox().some((x) => x.args.parcelId === parcelId);
  PC.flush = function () {
    const b = PC.outbox(); if (!b.length || !PC.net.online) return 0; const at = Date.now();
    b.sort((x, y) => x.t - y.t).forEach((x) => { PC._offline = at; try { PC.withTime(x.t, () => APPLY[x.kind](x.args)); } catch (e) { console.warn('sync failed', x, e); } PC._offline = null; });
    saveBox([]); PC.lastSync = at; PC.DB.save(true); PC.emit('change', 'parcels'); PC.emit('outbox'); return b.length;
  };
  PC.setSimOffline = (v) => { PC.net.simOffline = v; if (!v) { const n = PC.flush(); if (n) PC.toast(`Signal back · ${n} action${n > 1 ? 's' : ''} synced to dispatch`); } else PC.toast('No signal (simulated) · scans and deliveries are saved on the phone', 'info'); PC.emit('outbox'); };
  window.addEventListener('online', () => { const n = PC.flush(); if (n) PC.toast(`Back online · ${n} action${n > 1 ? 's' : ''} synced`); PC.emit('outbox'); });
  window.addEventListener('offline', () => { PC.toast('No network · scans and deliveries are saved on the phone', 'info'); PC.emit('outbox'); });
  PC.netBar = () => { const q = PC.outbox(); const on = PC.net.online; return `<div class="netbar ${on ? (q.length ? 'sync' : 'ok') : 'off'}">${PC.icon(on ? 'refresh-cw' : 'triangle-alert')}${on ? (q.length ? `Syncing ${q.length}…` : PC.lastSync ? 'Synced ' + PC.fmtTime(PC.lastSync) : 'Online') : `No signal · ${q.length} action${q.length === 1 ? '' : 's'} saved on phone`}</div>`; };
})();
