/* Pentarch Charge: shared helpers, navigation and roles.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const CH = window.CH;
  P.appTitle = 'Pentarch Charge'; P.storeKey = 'pentarch-charge'; P.defaultRoute = 'overview';
  P.DB = P.Store('pentarch-charge:data', 3, () => window.CHDATA.seed(Date.now()));
  const D = () => P.DB.data; P.D = D;
  P.tenantName = () => (D() ? D().settings.name : 'Pentarch Charge');
  P.save = () => P.DB.save();
  P.log = (what) => { D().log.unshift({ t: Date.now(), who: P.roleLabel(), what }); D().log.length = Math.min(D().log.length, 200); };

  /* lookups */
  P.st = (id) => D().stations.find((s) => s.id === id);
  P.host = (id) => D().hosts.find((h) => h.id === id);
  P.rider = (id) => D().riders.find((x) => x.id === id);
  P.bat = (id) => D().batteries.find((b) => b.id === id);
  P.cp = (id) => D().chargers.find((c) => c.id === id);
  P.cab = (id) => D().cabinets.find((c) => c.id === id);
  P.cabOf = (sid) => D().cabinets.find((c) => c.stationId === sid);
  P.tech = (id) => D().techs.find((t) => t.id === id);
  P.asset = (id) => P.cp(id) || P.cab(id);
  P.sLink = (s) => `<a href="#/station/${s.id}" class="strong">${P.esc(s.name)}</a>`;
  P.rLink = (id) => { const x = P.rider(id); return x ? `<a href="#/rider/${x.id}">${P.esc(x.name)}</a>` : '—'; };
  P.statDay = (sid, date) => D().stats.find((s) => s.stationId === sid && s.date === date);
  P.ensureStat = (sid, date) => { let s = P.statDay(sid, date); if (!s) { s = { id: 'ST' + sid + date.replace(/-/g, ''), date, stationId: sid, swaps: 0, swapRevenue: 0, swapKwh: 0, acSessions: 0, acKwh: 0, acRevenue: 0, acBusyMin: 0, dcSessions: 0, dcKwh: 0, dcRevenue: 0, dcBusyMin: 0, gridKwh: 0, gridKwhOff: 0 }; D().stats.push(s); } return s; };

  /* OCPP connector status → badge */
  const ST_K = { Available: 'ok', Preparing: 'info', Charging: 'brand', SuspendedEV: 'warn', SuspendedEVSE: 'warn', Finishing: 'info', Reserved: 'info', Unavailable: '', Faulted: 'err' };
  P.connBadge = (s) => P.badge(s, ST_K[s] || '');
  P.slotState = (sl) => { if (sl.fault) return 'fault'; if (!sl.batteryId) return 'empty'; const b = P.bat(sl.batteryId); return b.soc >= D().settings.minSocOut ? 'ready' : 'charging'; };
  P.stationAvail = (s) => {
    const cab = P.cabOf(s.id); const cps = D().chargers.filter((c) => c.stationId === s.id);
    const ready = cab ? cab.slots.filter((x) => P.slotState(x) === 'ready').length : 0;
    const reserved = D().reservations.filter((r) => r.stationId === s.id && r.status === 'active' && r.kind === 'battery').length;
    const conns = cps.flatMap((c) => c.connectors.map((k) => Object.assign({ cp: c }, k)));
    return { cab, ready: Math.max(0, ready - reserved), reserved, charging: cab ? cab.slots.filter((x) => P.slotState(x) === 'charging').length : 0, conns, free: conns.filter((k) => k.status === 'Available').length, faulted: conns.filter((k) => k.status === 'Faulted').length + (cab ? cab.slots.filter((x) => x.fault).length : 0) };
  };
  P.priceNote = (kind) => { const s = D().settings; const tr = s.tariffs[kind]; return `KES ${tr.peak}/kWh (06:00–22:00), KES ${tr.offPeak}/kWh off-peak · idle KES ${s.idleFeePerMin}/min after ${s.idleGraceMin} min · session fee KES ${s.sessionFee}`; };
  P.swapNote = () => { const s = D().settings; return (s.swapPricing === 'flat' ? `KES ${s.swapFlat} per swap` : `KES ${s.swapPerKwh} per kWh used since your last swap, minimum KES ${s.swapMin}`) + `, or a KES ${s.dayPass} day pass`; };

  /* roles */
  P.role = () => localStorage.getItem(P.storeKey + ':role') || 'operator';
  P.setRole = (r) => localStorage.setItem(P.storeKey + ':role', r);
  P.roleLabel = () => { const r = P.role(); if (r === 'operator') return 'Operations manager'; if (r.startsWith('tech:')) return P.tech(r.slice(5)).name; if (r.startsWith('host:')) return P.host(r.slice(5)).name; if (r.startsWith('rider:')) return P.rider(r.slice(6)).name; return r; };
  const NAV = [
    ['overview', 'layout-dashboard', 'Overview'],
    ['live', 'activity', 'Live status', 'cntFault'],
    ['stations', 'map-pin', 'Stations'],
    ['g', 'Operations'],
    ['batteries', 'battery-charging', 'Batteries', 'cntBat'],
    ['sessions', 'receipt', 'Sessions and swaps'],
    ['riders', 'users', 'Riders and drivers'],
    ['tickets', 'wrench', 'Fault tickets', 'cntTk'],
    ['compliance', 'shield-check', 'Compliance', 'cntComp'],
    ['g', 'Money'],
    ['accounts', 'building-2', 'Fleet accounts', 'cntInv'],
    ['settlements', 'handshake', 'Site host settlements'],
    ['reports', 'chart-column', 'Reports'],
    ['settings', 'settings', 'Tariffs and settings'],
  ];
  P.allowed = (route) => { const r = P.role(); if (r === 'operator') return true; if (r.startsWith('tech:')) return route === 'tech' || route === 'ticket'; if (r.startsWith('host:')) return route === 'host' || route === 'settlement'; if (r.startsWith('rider:')) return route === 'app'; return false; };
  P.roleHome = () => { const r = P.role(); if (r.startsWith('tech:')) return '#/tech/' + r.slice(5); if (r.startsWith('host:')) return '#/host/' + r.slice(5); if (r.startsWith('rider:')) return '#/app/' + r.slice(6); return '#/overview'; };
  P.buildNav = () => {
    const r = P.role(); const nav = document.getElementById('nav'); let html = '';
    if (r.startsWith('tech:')) html = `<div class="grp">Field technician</div><a href="#/tech/${r.slice(5)}" data-route="tech">${P.icon('wrench')}My tickets</a>`;
    else if (r.startsWith('host:')) html = `<div class="grp">Site host portal</div><a href="#/host/${r.slice(5)}" data-route="host">${P.icon('house')}My site</a>`;
    else if (r.startsWith('rider:')) html = `<div class="grp">Rider app</div><a href="#/app/${r.slice(6)}" data-route="app">${P.icon('smartphone')}App</a>`;
    else NAV.forEach((n) => { if (n[0] === 'g') { html += `<div class="grp">${n[1]}</div>`; return; } html += `<a href="#/${n[0]}" data-route="${n[0]}">${P.icon(n[1])}${n[2]}${n[3] ? `<span class="count" id="${n[3]}" hidden></span>` : ''}</a>`; });
    nav.innerHTML = html; P.updateCounts();
    const sel = document.getElementById('roleSel');
    sel.innerHTML = `<optgroup label="Operator"><option value="operator">Operations manager</option></optgroup>
      <optgroup label="Field technicians">${D().techs.map((t) => `<option value="tech:${t.id}">${P.esc(t.name)}</option>`).join('')}</optgroup>
      <optgroup label="Site hosts">${D().hosts.map((h) => `<option value="host:${h.id}">${P.esc(h.name)}</option>`).join('')}</optgroup>
      <optgroup label="Rider app">${['R015', 'R002', 'R007', 'R121', 'R124'].map((id) => { const x = P.rider(id); return `<option value="rider:${id}">${P.esc(x.name)} · ${x.kind === 'boda' ? 'e-boda' : 'car'}</option>`; }).join('')}</optgroup>`;
    sel.value = r; document.getElementById('tenantName').textContent = D().settings.name;
  };
  P.updateCounts = () => {
    const set = (id, n, alert) => { const el = document.getElementById(id); if (!el) return; el.hidden = !n; el.textContent = n; el.classList.toggle('alert', !!alert); };
    const d = D();
    set('cntFault', d.chargers.reduce((a, c) => a + c.connectors.filter((k) => k.status === 'Faulted').length, 0) + d.cabinets.reduce((a, c) => a + c.slots.filter((x) => x.fault).length, 0), true);
    set('cntBat', d.batteries.filter((b) => b.status === 'in service' && b.soh < d.settings.sohRetire).length);
    set('cntTk', d.tickets.filter((t) => t.status !== 'Resolved').length);
    if (P.compIssues) set('cntComp', P.compIssues().filter((x) => x.state !== 'due').length + d.techs.filter((t) => P.techLic(t).state === 'expired').length, true);
    set('cntInv', d.invoices.filter((x) => x.status === 'issued').length);
  };
  document.addEventListener('change', (e) => { if (e.target.id === 'roleSel') { P.setRole(e.target.value); P.buildNav(); location.hash = P.roleHome(); P.toast('Viewing as ' + P.roleLabel()); } });
  const themeLabel = () => { const b = document.getElementById('themeBtn'); if (b) b.innerHTML = P.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + (document.documentElement.dataset.theme === 'dark' ? 'Day mode' : 'Dark mode'); };
  P.onAfterRender(() => { themeLabel(); P.updateCounts(); });
  document.addEventListener('click', (e) => { if (e.target.closest('#themeBtn')) setTimeout(themeLabel, 0); });
})();
