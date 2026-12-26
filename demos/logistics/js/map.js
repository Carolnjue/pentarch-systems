/* Pentarch Courier — Leaflet live map (OpenStreetMap tiles with an offline road-network fallback).  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const D = () => PC.DB.data;
  const VICON = { bike: 'bike', van: 'truck', truck: 'truck' };

  function tripVerb(t) { return { 'to-pickup': 'to pickup at ' + PC.areaName(t.to), 'to-hub': 'to ' + PC.nodeName(t.to), delivery: 'delivering in ' + PC.areaName(t.to), reposition: 'to ' + PC.nodeName(t.to), return: 'returning to ' + PC.nodeName(t.to), shuttle: 'shuttle to ' + PC.nodeName(t.to), linehaul: 'linehaul to ' + PC.nodeName(t.to) }[t.kind] || ''; }
  PC.tripVerb = tripVerb;
  PC.makeMap = function (el, { center = [-1.2864, 36.8172], zoom = 12, fleet = true, hubs = true, onSelect } = {}) {
    const map = L.map(el, { zoomControl: true, attributionControl: true, preferCanvas: false }).setView(center, zoom);
    let tileErrors = 0, skeleton = null;
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
    tiles.on('tileerror', () => { tileErrors++; if (tileErrors === 4 && !skeleton) addSkeleton(); });
    tiles.addTo(map);
    function addSkeleton() { // draw the cached road geometry so the map still reads offline
      skeleton = L.layerGroup().addTo(map);
      Object.values(window.PC_ROUTES || {}).forEach((r) => L.polyline(r.c, { color: '#b9b5aa', weight: 2, opacity: 0.8, interactive: false }).addTo(skeleton));
      const note = document.createElement('div'); note.className = 'map-note'; note.textContent = 'Offline: showing cached road network'; el.appendChild(note);
    }
    const layer = { hubs: L.layerGroup().addTo(map), veh: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), drops: L.layerGroup().addTo(map) };
    if (hubs) D().branches.forEach((b) => { L.marker([b.lat, b.lng], { icon: L.divIcon({ className: '', html: `<div class="hub-pin" title="${PC.esc(b.name)}">${PC.esc(b.code.replace('NBO-', ''))}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindTooltip(b.name, { className: 'vt', direction: 'top', offset: [0, -12] }).addTo(layer.hubs); });
    const markers = new Map(); let selected = null;

    function vehicleList(now) {
      const list = [];
      D().riders.forEach((r) => { if (!r.online && !PC.tripOf(r.id)) return; const p = PC.riderPos(r, now); list.push({ id: r.id, label: r.name, sub: r.plate, mode: r.mode, pos: p.pos, trip: p.trip, rider: r }); });
      if (fleet) D().trips.filter((t) => !t.done && !t.riderId).forEach((t) => { const path = PC.tripPath(t); const a = PC.eng.position(path.coords, PC.tripProgress(t, now)); list.push({ id: t.id, label: t.label, sub: t.parcels.length + ' parcel(s)', mode: t.mode === 'truck' ? 'truck' : 'van', pos: a.pos, trip: t }); });
      return list;
    }
    function update(now = Date.now()) {
      const seen = new Set();
      vehicleList(now).forEach((v) => {
        seen.add(v.id); let m = markers.get(v.id);
        const html = `<div class="veh ${v.mode} ${selected === v.id ? 'sel' : ''}">${PC.icon(VICON[v.mode] || 'truck')}</div>`;
        if (!m) { m = L.marker(v.pos, { icon: L.divIcon({ className: '', html, iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 500 }).addTo(layer.veh); m.bindTooltip('', { className: 'vt', direction: 'top', offset: [0, -14] }); m.on('click', () => { select(v.id); if (onSelect) onSelect(v.id); }); m._html = html; markers.set(v.id, m); }
        else { m.setLatLng(v.pos); if (m._html !== html) { m.setIcon(L.divIcon({ className: '', html, iconSize: [30, 30], iconAnchor: [15, 15] })); m._html = html; } }
        m.setTooltipContent(`${PC.esc(v.label)}${v.trip ? ' · ' + tripVerb(v.trip) : ' · idle'}`);
      });
      for (const [id, m] of markers) if (!seen.has(id)) { layer.veh.removeLayer(m); markers.delete(id); }
      if (selected) drawRoute(selected, now);
    }

    let routeFor = null, routeLine = null, doneLine = null;
    function drawRoute(id, now) {
      const v = vehicleList(now).find((x) => x.id === id);
      if (!v || !v.trip) { layer.route.clearLayers(); layer.drops.clearLayers(); routeFor = null; return; }
      const path = PC.tripPath(v.trip);
      if (routeFor !== v.trip.id) {
        layer.route.clearLayers(); layer.drops.clearLayers(); routeFor = v.trip.id;
        routeLine = L.polyline(path.coords, { color: '#d9480f', weight: 5, opacity: 0.85 }).addTo(layer.route);
        doneLine = L.polyline([], { color: '#8a8d94', weight: 5, opacity: 0.7 }).addTo(layer.route);
        L.marker(path.coords[path.coords.length - 1], { icon: L.divIcon({ className: '', html: '<div class="drop-pin"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) }).addTo(layer.drops);
      }
      // greyed travelled part
      const f = PC.tripProgress(v.trip, now); const cut = Math.max(1, Math.round(path.coords.length * f));
      doneLine.setLatLngs(path.coords.slice(0, cut).concat([v.pos]));
    }
    function select(id, pan) {
      selected = id; routeFor = null; update();
      if (pan) { const m = markers.get(id); if (m) map.panTo(m.getLatLng(), { animate: true }); }
    }
    update();
    return { map, update, select, layer, markers, get selected() { return selected; }, vehicleList, fit: (pts) => map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 15 }) };
  };
})();
