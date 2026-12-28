/* Pentarch Fleet: simulated GPS tracker feed, M-Pesa till feed and the Leaflet map.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL; const D = () => P.D();
  const preps = {};
  const prep = (rid) => (preps[rid] = preps[rid] || FL.prepRoute(P.routeOf(rid)));
  const SIM = 3; // the demo clock runs three times faster on the map so movement is visible

  P.vehPos = (v, t = Date.now()) => {
    if (v.trackerLast && t - v.trackerLast > D().settings.trackerOfflineMin * 60000) { const last = P.vehPos(Object.assign({}, v, { trackerLast: null }), v.trackerLast); return Object.assign(last, { state: 'offline', speed: 0, place: 'No data since ' + P.hm(v.trackerLast) }); }
    if (v.status !== 'active') { const p = prep(v.routeId); return { state: 'parked', pos: v.status === 'garage' ? [-1.2445, 36.8835] : [p.segs[0].a[0], p.segs[0].a[1]], speed: 0, place: v.status === 'garage' ? 'At the garage' : 'Parked' }; }
    const off = (parseInt(v.id.slice(1), 10) * 47) % 300;
    const st = FL.simPos(prep(v.routeId), t * SIM, off, v.heavyFoot, 12);
    if (st.state === 'stage') st.place = st.end ? P.routeOf(v.routeId).path.slice(-1)[0][2] : P.routeOf(v.routeId).path[0][2];
    return st;
  };

  /* tracker tick: raise a speeding alert when a vehicle is over the limit, at most one per vehicle every 15 min */
  function tick() {
    const d = D(); if (!d) return; const now = Date.now(); const lim = d.settings.speedLimit; let changed = false;
    const hm = P.hm(now); const outside = hm < (d.settings.hoursFrom || '00:00') || hm >= (d.settings.hoursTo || '24:00');
    d.vehicles.forEach((v) => {
      const p = P.vehPos(v, now);
      if (outside && p.state === 'moving' && !d.alerts.some((a) => a.vehicleId === v.id && a.kind === 'hours' && now - a.t < 3600000)) { d.alerts.unshift({ id: P.uid('A'), kind: 'hours', t: now, vehicleId: v.id, crewId: v.driverId, speed: p.speed, limit: lim, place: p.place || '', status: 'new' }); changed = true; }
      if (p.speed > lim) {
        const last = d.alerts.filter((a) => a.vehicleId === v.id && a.kind !== 'hours').sort((a, b) => b.t - a.t)[0];
        if (!last || now - last.t > 15 * 60000) { d.alerts.unshift({ id: P.uid('A'), t: now, vehicleId: v.id, crewId: v.driverId, speed: p.speed, limit: lim, place: p.place || '', status: 'new' }); changed = true; if (P.parseHash().name === 'map') P.toast(`${v.reg} at ${p.speed} km/h near ${p.place}`, 'err'); }
      }
    });
    if (changed) { P.save(); P.updateCounts(); if (P.onAlerts) P.onAlerts(); }
  }
  /* till feed: a passenger pays a working vehicle's till every 12 s while the demo is open (05:30–22:30) */
  function tillTick() {
    const d = D(); if (!d) return; const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes(); if (mins < 330 || mins > 1350) return;
    const t = P.today(); const working = d.vehicles.filter((v) => v.status === 'active' && (P.dayRec(v.id, t) || {}).worked && (P.dayRec(v.id, t) || {}).status === 'open');
    if (!working.length) return;
    const v = working[Math.floor(Math.random() * working.length)]; const rt = P.routeOf(v.routeId);
    const amount = Math.round(rt.fare * (rt.id === 'RNK' ? 1 : [0.6, 0.8, 1, 1][Math.floor(Math.random() * 4)]) / 10) * 10;
    P.recordTill(v, amount, 'Passenger');
  }
  P.recordTill = (v, amount, name, phone) => {
    const t = P.today(); const rec = P.dayRec(v.id, t); if (!rec) return null;
    const tx = { id: P.uid('TX'), code: P.mpesaCode(), t: Date.now(), vehicleId: v.id, amount, phone: phone || '07' + String(10000000 + Math.floor(Math.random() * 89999999)), name: name || 'Passenger' };
    D().till.push(tx); rec.mpesa += amount; rec.mpesaN += 1; rec.tillCharges = P.round2(rec.tillCharges + FL.tillCharge(amount));
    P.save(); if (P.onTill) P.onTill(tx); return tx;
  };
  setInterval(tick, 4000);
  setInterval(tillTick, 12000);

  /* map */
  P.makeMap = (el, { vehicles = null, onSelect, zoom = 11, center = [-1.29, 36.84] } = {}) => {
    if (!window.L) { el.innerHTML = '<div class="note" style="margin:14px">Map library not loaded.</div>'; return null; }
    if (el._leaflet_id) return null;
    const map = L.map(el, { zoomControl: true, attributionControl: true }).setView(center, zoom);
    let errs = 0; const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' });
    tiles.on('tileerror', () => { errs++; if (errs === 4) { const n = document.createElement('div'); n.className = 'map-note'; n.textContent = 'Offline: map tiles unavailable, routes still shown'; el.appendChild(n); } });
    tiles.addTo(map);
    D().routes.forEach((r) => { L.polyline(r.path.map((p) => [p[0], p[1]]), { color: r.color, weight: 4, opacity: 0.55, interactive: false }).addTo(map); L.circleMarker([r.path[0][0], r.path[0][1]], { radius: 4, color: r.color, fillOpacity: 1 }).bindTooltip(r.path[0][2]).addTo(map); L.circleMarker([r.path.slice(-1)[0][0], r.path.slice(-1)[0][1]], { radius: 4, color: r.color, fillOpacity: 1 }).bindTooltip(r.path.slice(-1)[0][2]).addTo(map); });
    const markers = new Map(); let selected = null;
    function list() { return (vehicles ? vehicles() : D().vehicles); }
    function update() {
      const now = Date.now(); const lim = D().settings.speedLimit;
      list().forEach((v) => {
        const p = P.vehPos(v, now); const cls = p.state === 'offline' ? 'off' : p.speed > lim ? 'speed' : p.state === 'stage' || p.state === 'idle' || p.state === 'parked' ? 'idle' : '';
        const html = `<div class="vpin ${cls} ${selected === v.id ? 'sel' : ''}">${p.state === 'offline' ? P.icon('wifi-off') : p.speed > lim ? p.speed : P.icon('bus-front')}</div>`;
        let m = markers.get(v.id);
        if (!m) { m = L.marker(p.pos, { icon: L.divIcon({ className: '', html, iconSize: [30, 30], iconAnchor: [15, 15] }), keyboard: true, title: v.reg }).addTo(map); m.bindTooltip('', { className: 'vt', direction: 'top', offset: [0, -14] }); m.on('click', () => { selected = v.id; update(); if (onSelect) onSelect(v.id); }); m._h = html; markers.set(v.id, m); }
        else { m.setLatLng(p.pos); if (m._h !== html) { m.setIcon(L.divIcon({ className: '', html, iconSize: [30, 30], iconAnchor: [15, 15] })); m._h = html; } }
        m.setTooltipContent(p.state === 'offline' ? `${v.reg} · tracker offline, ${p.place.toLowerCase()}` : `${v.reg} · ${p.speed} km/h · ${p.state === 'stage' ? 'loading at ' + p.place : p.state === 'idle' ? 'stopped near ' + p.place : p.state === 'parked' ? p.place : 'near ' + p.place}`);
      });
    }
    update(); const timer = setInterval(update, 2000);
    P.cleanup.push(() => { clearInterval(timer); map.remove(); });
    setTimeout(() => { if (el.isConnected) map.invalidateSize(); }, 50);
    return { map, update, select: (id) => { selected = id; update(); const m = markers.get(id); if (m) map.setView(m.getLatLng(), 13, { animate: true }); } };
  };
})();
