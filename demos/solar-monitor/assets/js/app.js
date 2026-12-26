/* Pentarch Solar Monitor: fleet telemetry, alarms, tickets, client view and monthly reports. */
(function () {
  'use strict';
  const S = window.SOLAR, $ = K.$, esc = K.esc, I = K.icon;
  /* ---------- deterministic randomness ---------- */
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => { let a = hash(String(seed)); return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const r01 = (seed) => rng(seed)();
  const PRIOS = ['Low', 'Medium', 'High', 'Critical'];
  const PC = { Low: '', Medium: 'info', High: 'warn', Critical: 'bad' };
  const TST = ['Open', 'Assigned', 'In progress', 'Resolved'];
  const TC = { Open: 'bad', Assigned: 'warn', 'In progress': 'info', Resolved: 'good' };

  /* ---------- model ---------- */
  const hourOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const sunAt = (h) => (h < 6.2 || h > 18.6 ? 0 : Math.pow(Math.sin((Math.PI * (h - 6.2)) / 12.4), 1.25));
  const cloud = (site, d, h) => 0.62 + 0.38 * r01(site.id + K.iso(d) + Math.floor(h * 4));
  const loadAt = (site, h) => { const b = site.base; const m = h >= 6 && h < 9 ? 0.9 : 0; const e = h >= 18 && h < 22.5 ? 1.6 : 0; const day = site.seg === 'School' || site.seg === 'Business' || site.seg === 'Clinic' ? (h >= 8 && h < 17 ? 1.8 : 0.15) : 0.35; return b * (0.35 + m + e + day); };
  function pvAt(site, d) { const h = hourOf(d); return site.kwp * 0.8 * sunAt(h) * cloud(site, d, h) * (site.soiling || 1); }
  const live = {};
  function liveOf(site) {
    const now = new Date();
    if (!live[site.id]) { const h = hourOf(now); live[site.id] = { soc: K.clamp(35 + 55 * sunAt(h - 2) + 20 * r01(site.id), 18, 98), t: now.getTime(), eToday: 0, gridOk: site.id !== K.db.sites[5]?.id }; for (let x = 6; x < h; x += 0.25) live[site.id].eToday += site.kwp * 0.8 * sunAt(x) * (0.62 + 0.38 * r01(site.id + K.iso(now) + Math.floor(x * 4))) * 0.25 * (site.soiling || 1); }
    const L = live[site.id];
    const offline = site.offline;
    const pv = offline ? 0 : pvAt(site, now) * (0.97 + 0.06 * Math.random());
    const load = offline ? 0 : loadAt(site, hourOf(now)) * (0.9 + 0.2 * Math.random());
    let bat = 0, grid = 0; const net = pv - load;
    if (site.batKWh) { if (net > 0) { bat = L.soc < 99.5 ? Math.min(net, site.invKW) : 0; grid = -(net - bat) * (site.netMeter ? 1 : 0); } else { bat = L.soc > site.minSoc ? net : 0; grid = -(net - bat); if (!L.gridOk) grid = 0; } }
    else grid = -net;
    return Object.assign({ pv, load, bat, grid, offline, temp: 30 + (pv / site.kwp) * 20 + 3 * Math.random() }, L);
  }
  function step() {
    const now = Date.now();
    K.db.sites.forEach((s) => { const v = liveOf(s); const L = live[s.id]; const dt = (now - L.t) / 3600000 * 20; L.t = now; if (s.batKWh) L.soc = K.clamp(L.soc + (v.bat * dt * 100) / s.batKWh, 5, 100); L.eToday += (v.pv * (now - (L.t0 || now))) / 3600000; L.t0 = now; checkAlarms(s, liveOf(s)); });
  }
  function checkAlarms(s, v) {
    const th = K.db.settings;
    const raise = (code, sev, text) => { if (K.db.alarms.some((a) => a.site === s.id && a.code === code && !a.cleared)) return; const a = { id: K.uid('AL'), site: s.id, code, sev, text, at: Date.now(), ack: false, cleared: false }; K.db.alarms.unshift(a); K.save(); if (sev === 'Critical' || sev === 'High') K.toast(`${esc(s.name)}: ${esc(text)}`, 'warn'); };
    if (s.offline) raise('OFFLINE', 'High', 'Logger not reporting');
    if (s.batKWh && v.soc < th.socLow) raise('SOC_LOW', 'High', `Battery at ${Math.round(v.soc)}%`);
    if (!v.gridOk && s.batKWh) raise('GRID_OUT', 'Medium', 'Kenya Power supply lost: running on battery');
    if (v.temp > th.tempHigh) raise('TEMP', 'Medium', `Inverter at ${Math.round(v.temp)} °C`);
  }
  const expectedDay = (s, d) => s.kwp * (S.county(s.county).psh) * 0.78 * (0.72 + 0.33 * r01(s.id + 'd' + K.iso(d)));
  const monthDays = (s, y, m) => { const n = new Date(y, m + 1, 0).getDate(); const today = new Date(); const out = []; for (let i = 1; i <= n; i++) { const d = new Date(y, m, i); if (d > today) break; let kwh = expectedDay(s, d) * (s.soiling || 1); if (s.offline && K.daysBetween(d, today) < 1) kwh *= 0.4; out.push({ d, kwh, load: s.base * 24 * 0.75 * (0.9 + 0.2 * r01(s.id + 'L' + i)) }); } return out; };
  const statusOf = (s) => { if (s.offline) return ['Offline', 'bad']; const open = K.db.alarms.filter((a) => a.site === s.id && !a.cleared); if (open.some((a) => a.sev === 'Critical' || a.sev === 'High')) return ['Alarm', 'warn']; if (open.length) return ['Warning', 'info']; return ['Normal', 'good']; };
  const statusColor = { good: '#0b7a3e', warn: '#b86e00', bad: '#c0262d', info: '#1d5fb8' };

  /* ---------- seed ---------- */
  function seed() {
    const defs = [
      ['Wanjiru Kamau residence', 'Home', 0, 5.5, 10.24, 5, 0.55], ['Greenleaf Academy', 'School', 1, 12.4, 15.36, 12, 1.9], ['Utawala Family Clinic', 'Clinic', 0, 8.8, 10.24, 8, 1.4],
      ['Syokimau Heights apartments', 'Home', 2, 15.5, 20.48, 12, 2.6], ['Kitengela Hardware', 'Business', 3, 6.6, 5.12, 5, 0.9], ['Ngong Hills Dairy', 'Business', 4, 18.6, 30.72, 12, 3.1],
      ['Juja Farm Fresh', 'Business', 5, 9.9, 10.24, 8, 1.6], ['Thika Road Pharmacy', 'Business', 6, 3.3, 5.12, 5, 0.5], ['Kangundo Girls Secondary', 'School', 7, 22.3, 30.72, 24, 2.8],
      ['Machakos County Referral annex', 'Clinic', 8, 30.0, 40.96, 24, 4.6], ['Kamulu Poultry Farm', 'Business', 9, 7.7, 10.24, 8, 1.2], ['Joska Barber and Salon', 'Business', 10, 2.2, 5.12, 3.5, 0.4],
      ['Embakasi warehouse', 'Business', 11, 25.0, 0, 25, 3.4], ['Otieno Odhiambo home', 'Home', 2, 2.2, 5.12, 3.5, 0.3]
    ];
    const invs = { 3.5: 'Felicity IVEM 3.5 kVA', 5: 'Deye SUN-5K-SG04LP1', 8: 'Deye SUN-8K-SG01LP1', 12: 'Deye SUN-12K-SG04LP3', 24: '2 × Deye SUN-12K-SG04LP3', 25: 'Growatt MAX 25KTL3' };
    const sites = defs.map(([name, seg, pi, kwp, bat, inv, base], i) => { const pl = S.places[pi]; return { id: 'ST' + String(i + 1).padStart(3, '0'), name, seg, client: seg === 'Home' ? name.replace(/ (residence|home)$/i, '') : S.person(i + 3), phone: S.phone(), area: pl.area, county: pl.county, lat: pl.lat + (r01('la' + i) - 0.5) * 0.02, lng: pl.lng + (r01('lo' + i) - 0.5) * 0.02, kwp, batKWh: bat, invKW: inv, inverter: invs[inv], serial: '2' + String(hash(name)).slice(0, 9), logger: 'SL-' + String(4100 + i), base, minSoc: 15, netMeter: bat === 0 || i % 3 === 0, rate: seg === 'Home' ? 27.46 : 27.98, commissioned: K.iso(K.addDays(new Date(), -(60 + Math.floor(r01('c' + i) * 600)))), offline: i === 7, soiling: i === 5 ? 0.78 : 1 }; });
    const techs = [{ id: 'T1', name: 'Brian Kiptoo', phone: '07•• ••• 905', cls: 'T3' }, { id: 'T2', name: 'Faith Wairimu', phone: '07•• ••• 384', cls: 'T3' }, { id: 'T3', name: 'Samuel Ouma', phone: '07•• ••• 117', cls: 'T2' }];
    const now = Date.now();
    const alarms = [
      { id: 'AL1', site: 'ST008', code: 'OFFLINE', sev: 'High', text: 'Logger not reporting', at: now - 3.2 * 3600e3, ack: false, cleared: false },
      { id: 'AL2', site: 'ST006', code: 'PV_LOW', sev: 'Medium', text: 'Yield 22% below expected for 6 days: panels need cleaning', at: now - 26 * 3600e3, ack: true, cleared: false },
      { id: 'AL3', site: 'ST002', code: 'GRID_OUT', sev: 'Medium', text: 'Kenya Power supply lost: running on battery', at: now - 50 * 3600e3, ack: true, cleared: true },
      { id: 'AL4', site: 'ST010', code: 'BMS', sev: 'Critical', text: 'Battery module 3 cell imbalance 85 mV', at: now - 5 * 3600e3, ack: false, cleared: false }
    ];
    const tickets = [
      { id: 'TK-0001', site: 'ST006', title: 'Clean array and check soiling', prio: 'Medium', status: 'Assigned', tech: 'T2', created: now - 20 * 3600e3, due: K.iso(K.addDays(new Date(), 2)), log: [{ at: now - 20 * 3600e3, text: 'Created from alarm: yield below expected' }] },
      { id: 'TK-0002', site: 'ST010', title: 'Battery cell imbalance on module 3', prio: 'Critical', status: 'Open', tech: '', created: now - 4 * 3600e3, due: K.iso(new Date()), log: [{ at: now - 4 * 3600e3, text: 'Created from BMS alarm' }] },
      { id: 'TK-0003', site: 'ST003', title: 'Client asked for extra socket on backup circuit', prio: 'Low', status: 'Resolved', tech: 'T3', created: now - 6 * 864e5, due: K.iso(K.addDays(new Date(), -3)), log: [{ at: now - 6 * 864e5, text: 'Created by phone' }, { at: now - 4 * 864e5, text: 'Resolved on site' }] }
    ];
    return { company: { name: 'Dynamic Smart Systems', address: 'Genesis House, Utawala, Nairobi, Kenya', phone: '0712 936 685' }, sites, techs, alarms, tickets, sms: [], settings: { socLow: 20, tempHigh: 60, co2: 0.47 }, meta: { seq: { tk: 3 } } };
  }

  /* ---------- shared bits ---------- */
  const site = (id) => K.find('sites', id);
  const kw = (v) => `${K.n(Math.abs(v), 2)} kW`;
  function flowSVG(s, v) {
    const ln = (x1, y1, x2, y2, p, rev) => `<path d="M${x1} ${y1} L${x2} ${y2}" class="fl ${Math.abs(p) > 0.03 ? 'on' : ''} ${rev ? 'rev' : ''}"/>`;
    const node = (x, y, ic, label, val, col) => `<g transform="translate(${x},${y})"><circle r="30" fill="var(--surface)" stroke="${col}" stroke-width="2"/><g transform="translate(-12,-17) scale(1)" stroke="${col}" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><svg width="24" height="24" viewBox="0 0 24 24">${window.KIT_ICONS[ic]}</svg></g><text y="16" text-anchor="middle" font-size="10" font-weight="600" fill="var(--ink)">${val}</text><text y="48" text-anchor="middle" font-size="11" fill="var(--ink-3)">${label}</text></g>`;
    return `<svg viewBox="0 0 420 260" class="flow" role="img" aria-label="Power flow">${ln(80, 60, 210, 130, v.pv)}${ln(210, 130, 340, 60, v.load)}${s.batKWh ? ln(210, 130, 80, 200, v.bat, v.bat < 0) : ''}${ln(210, 130, 340, 200, v.grid, v.grid > 0)}
      <g transform="translate(210,130)"><rect x="-34" y="-24" width="68" height="48" rx="8" fill="#0f2554"/><text y="4" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">Inverter</text></g>
      ${node(80, 60, 'sun', 'Solar', kw(v.pv), '#b86e00')}${node(340, 60, 'house', 'Loads', kw(v.load), '#0f2554')}${s.batKWh ? node(80, 200, 'battery-charging', `Battery ${Math.round(v.soc)}%`, (v.bat >= 0 ? '+' : '−') + kw(v.bat), '#0b7a3e') : ''}${node(340, 200, 'zap', v.gridOk ? (v.grid > 0 ? 'Grid import' : 'Grid export') : 'Grid down', kw(v.grid), v.gridOk ? '#1d5fb8' : '#c0262d')}</svg>`;
  }
  function todaySeries(s) {
    const now = new Date(), labels = [], pv = [], load = [];
    for (let h = 5; h <= 21; h += 0.25) { const d = new Date(now); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); labels.push(K.time(d)); if (d > now) { pv.push(null); load.push(null); continue; } pv.push(s.offline && h > hourOf(now) - 3.2 ? null : +(s.kwp * 0.8 * sunAt(h) * cloud(s, now, h) * (s.soiling || 1)).toFixed(2)); load.push(s.offline && h > hourOf(now) - 3.2 ? null : +(loadAt(s, h) * (0.9 + 0.2 * r01(s.id + h))).toFixed(2)); }
    return { labels, pv, load };
  }

  /* ---------- fleet ---------- */
  let markers = {};
  function fleet(el) {
    const ss = K.db.sites;
    el.innerHTML = K.ph('Fleet', `${ss.length} monitored systems · ${K.n(K.sum(ss, (s) => s.kwp), 1)} kWp installed`, `<span class="b good" id="livetag">Live ${K.demo}</span>`) + '<div id="kp"></div>' +
      `<div class="grid g-2-1"><section class="card"><div class="hd"><h3>Sites</h3><div class="legend" style="margin:0"><span><i style="background:#0b7a3e"></i>Normal</span><span><i style="background:#1d5fb8"></i>Warning</span><span><i style="background:#b86e00"></i>Alarm</span><span><i style="background:#c0262d"></i>Offline</span></div></div><div class="bd"><div class="map" id="map" style="height:440px"></div></div></section>
      ${K.card('Needs attention', '<div id="att" class="stack"></div>', { acts: '<a class="btn sm" href="#alarms">All alarms</a>' })}</div>
      <div style="margin-top:16px">${K.card('Fleet output now', '<div class="chart-box"><canvas id="cf"></canvas></div>')}</div>`;
    const m = K.trackMap(K.map($('#map', el), { fit: ss.map((s) => [s.lat, s.lng]) })); markers = {};
    if (m) ss.forEach((s) => { const [st, c] = statusOf(s); markers[s.id] = L.marker([s.lat, s.lng], { icon: K.pin(statusColor[c]) }).addTo(m).bindPopup(() => { const v = liveOf(s); return `<b>${esc(s.name)}</b><br>${esc(s.area)}, ${esc(s.county)}<br>${K.n(s.kwp, 1)} kWp · ${st}<br>Solar now ${kw(v.pv)}${s.batKWh ? ` · battery ${Math.round(v.soc)}%` : ''}<br><a href="#site/${s.id}">Open site</a>`; }); });
    const ch = K.chart($('#cf', el), { type: 'bar', data: { labels: ss.map((s) => s.name.split(' ').slice(0, 2).join(' ')), datasets: [{ label: 'Solar kW', data: [], backgroundColor: '#f0a23a', borderRadius: 3 }, { label: 'Load kW', data: [], backgroundColor: '#0f2554', borderRadius: 3 }] }, options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { ticks: { autoSkip: false, maxRotation: 50, minRotation: 0, font: { size: 10 } } } } } });
    const upd = () => {
      const vs = ss.map(liveOf);
      const online = ss.filter((s) => !s.offline).length;
      const eT = K.sum(vs, (v) => v.eToday);
      const act = K.db.alarms.filter((a) => !a.cleared);
      $('#kp', el).innerHTML = K.kpis([{ l: 'Online', icon: 'wifi', v: `${online}<small>/ ${ss.length}</small>`, d: ss.length - online ? `${ss.length - online} offline` : 'all reporting', dc: ss.length - online ? 'dn' : 'up' }, { l: 'Solar now', icon: 'sun', v: K.n(K.sum(vs, (v) => v.pv), 1) + '<small>kW</small>', d: K.pct(K.sum(vs, (v) => v.pv) / K.sum(ss, (s) => s.kwp), 0) + ' of capacity' }, { l: 'Energy today', icon: 'zap', v: K.n(eT, 0) + '<small>kWh</small>', d: `${K.kes(K.sum(ss.map((s, i) => vs[i].eToday * s.rate)))} saved for clients` }, { l: 'CO₂ avoided today', icon: 'sprout', v: K.n(eT * K.db.settings.co2, 0) + '<small>kg</small>', d: 'grid factor ' + K.db.settings.co2 + ' kg/kWh' }, { l: 'Active alarms', icon: 'bell', v: act.length, d: act.filter((a) => !a.ack).length + ' not acknowledged', dc: act.length ? 'dn' : '' }]);
      $('#att', el).innerHTML = act.slice(0, 6).map((a) => { const s = site(a.site); return `<a class="between" href="#site/${s.id}" style="color:inherit;text-decoration:none;gap:10px"><span><span class="cell-main">${esc(s.name)}</span><br><span class="cell-sub">${esc(a.text)}</span></span>${K.badge(a.sev, PC[a.sev])}</a>`; }).join('<hr class="hr" style="margin:4px 0">') || '<div class="empty"><b>All clear</b>No active alarms.</div>';
      if (ch) { ch.data.datasets[0].data = vs.map((v) => +v.pv.toFixed(2)); ch.data.datasets[1].data = vs.map((v) => +v.load.toFixed(2)); ch.update('none'); }
      ss.forEach((s) => { const mk = markers[s.id]; if (mk) mk.setIcon(K.pin(statusColor[statusOf(s)[1]])); });
    };
    upd(); K.onTick = upd;
  }

  /* ---------- sites ---------- */
  function sites(el) {
    el.innerHTML = K.ph('Sites', 'Every system under monitoring, with live status.', `<button class="btn" data-do="csv">${I('download')}CSV</button><button class="btn pri" data-do="add">${I('plus')}Add site</button>`) + '<div id="tbl"></div>';
    const t = K.table({ el: $('#tbl', el), id: 'sites', rows: () => K.db.sites, search: ['name', 'client', 'area', 'county', 'logger', 'serial'], placeholder: 'Search site, client, logger or serial', filters: [{ k: 'seg', l: 'Segment', opts: ['Home', 'School', 'Clinic', 'Business'] }, { k: 'st', l: 'Status', opts: ['Normal', 'Warning', 'Alarm', 'Offline'], v: (s) => statusOf(s)[0] }],
      cols: [{ k: 'name', l: 'Site', v: (s) => `<div class="cell-main">${esc(s.name)}</div><div class="cell-sub">${esc(s.area)}, ${esc(s.county)} · ${esc(s.logger)}</div>` }, { k: 'kwp', l: 'Size', v: (s) => `<span class="num">${K.n(s.kwp, 1)} kWp${s.batKWh ? ' · ' + K.n(s.batKWh, 1) + ' kWh' : ''}</span>` }, { k: 'pv', l: 'Solar now', r: 1, v: (s) => `<span class="num">${kw(liveOf(s).pv)}</span>`, s: (s) => liveOf(s).pv }, { k: 'soc', l: 'Battery', r: 1, v: (s) => (s.batKWh ? `<span class="num">${Math.round(liveOf(s).soc)}%</span>` : '<span class="muted">—</span>'), s: (s) => liveOf(s).soc }, { k: 'e', l: 'Today', r: 1, v: (s) => `<span class="num">${K.n(liveOf(s).eToday, 1)} kWh</span>`, s: (s) => liveOf(s).eToday }, { k: 'st', l: 'Status', v: (s) => { const [a, b] = statusOf(s); return K.badge(a, b); } }],
      onRow: (s) => K.go('site/' + s.id) });
    K.onTick = () => t.draw();
    K.bind(el, { add: () => editSite(), csv: () => K.csv('dss-monitored-sites.csv', [['Site', 'Client', 'Phone', 'Area', 'County', 'kWp', 'Battery kWh', 'Inverter', 'Serial', 'Logger', 'Commissioned', 'Status'], ...K.db.sites.map((s) => [s.name, s.client, s.phone, s.area, s.county, s.kwp, s.batKWh, s.inverter, s.serial, s.logger, s.commissioned, statusOf(s)[0]])]) });
  }
  const SF = [{ k: 'name', l: 'Site name', req: 1, full: 1 }, { k: 'client', l: 'Client name', req: 1 }, { k: 'phone', l: 'Client phone', type: 'tel', req: 1 }, { k: 'seg', l: 'Segment', type: 'select', opts: ['Home', 'School', 'Clinic', 'Business'] }, { k: 'area', l: 'Area / town' }, { k: 'county', l: 'County', type: 'select', opts: S.counties.map((c) => c.name) }, { k: 'kwp', l: 'PV array (kWp)', type: 'number', step: 0.1, req: 1 }, { k: 'batKWh', l: 'Battery (kWh, 0 if none)', type: 'number', step: 0.01 }, { k: 'invKW', l: 'Inverter (kW)', type: 'number', step: 0.5 }, { k: 'inverter', l: 'Inverter model' }, { k: 'serial', l: 'Inverter serial' }, { k: 'logger', l: 'Logger ID' }, { k: 'rate', l: 'Client tariff (KES/kWh)', type: 'number', step: 0.01 }, { k: 'base', l: 'Average load (kW)', type: 'number', step: 0.1 }, { k: 'lat', l: 'Latitude', type: 'number', step: 'any' }, { k: 'lng', l: 'Longitude', type: 'number', step: 'any' }, { k: 'netMeter', l: 'Net-metered with Kenya Power', type: 'checkbox', full: 1 }];
  async function editSite(s) {
    const isNew = !s; s = s || { id: 'ST' + String(K.db.sites.length + 1).padStart(3, '0') + K.uid().slice(0, 2), seg: 'Home', county: 'Nairobi', rate: 27.46, base: 0.6, minSoc: 15, invKW: 5, lat: -1.2841, lng: 36.9634, commissioned: K.iso(), logger: 'SL-' + (4100 + K.db.sites.length) };
    const v = await K.form({ title: isNew ? 'Add monitored site' : 'Edit ' + s.name, fields: SF, values: s, intro: isNew ? 'Register the logger on the site first; telemetry starts within a minute of the logger going online.' : '' });
    if (!v) return; Object.assign(s, v); if (isNew) { K.db.sites.push(s); K.log('Site added: ' + s.name); } K.save(); K.toast(isNew ? 'Site added' : 'Site saved'); K.go('site/' + s.id);
  }
  function siteView(el, [id]) {
    const s = site(id); if (!s) { el.innerHTML = '<div class="empty"><b>Site not found</b></div>'; return; }
    const [st, sc] = statusOf(s);
    el.innerHTML = `<div class="ph"><div><div class="row"><h1>${esc(s.name)}</h1>${K.badge(st, sc)}</div><p>${esc(s.client)} · ${esc(K.phone(s.phone))} · ${esc(s.area)}, ${esc(s.county)} · commissioned ${K.date(s.commissioned)}</p></div><div class="acts"><button class="btn" data-do="edit">${I('pencil')}Edit</button><button class="btn" data-do="sms">${I('message-square')}SMS client</button><button class="btn" data-do="csv">${I('download')}Today CSV</button><a class="btn" href="#report/${s.id}">${I('file-text')}Monthly report</a><button class="btn pri" data-do="ticket">${I('wrench')}New ticket</button></div></div>
      <div id="kp"></div><div class="grid g2">${K.card('Power flow now ' + K.demo, '<div id="flow"></div>')}${K.card('Today', '<div class="legend"><span><i style="background:#f0a23a"></i>Solar kW</span><span><i style="background:#0f2554"></i>Load kW</span></div><div class="chart-box"><canvas id="ct"></canvas></div>')}</div>
      <div class="grid g-2-1" style="margin-top:16px">${K.card('Last 30 days', '<div class="chart-box sm"><canvas id="c30"></canvas></div>')}${K.card('Equipment', `<dl class="dl"><dt>Array</dt><dd>${K.n(s.kwp, 1)} kWp</dd><dt>Inverter</dt><dd>${esc(s.inverter)}<br><span class="muted mono">${esc(s.serial)}</span></dd><dt>Battery</dt><dd>${s.batKWh ? K.n(s.batKWh, 2) + ' kWh LiFePO4' : 'None (grid-tie)'}</dd><dt>Logger</dt><dd class="mono">${esc(s.logger)}</dd><dt>Net metering</dt><dd>${s.netMeter ? 'Yes' : 'No'}</dd><dt>Tariff</dt><dd>KES ${K.n(s.rate, 2)}/kWh</dd></dl>`)}</div>
      <div class="grid g2" style="margin-top:16px">${K.card('Alarms', '<div id="al"></div>')}${K.card('Tickets', '<div id="tk"></div>')}</div>`;
    const ser = todaySeries(s);
    K.chart($('#ct', el), { type: 'line', data: { labels: ser.labels, datasets: [{ data: ser.pv, borderColor: '#f0a23a', backgroundColor: 'rgba(240,162,58,.18)', fill: true, pointRadius: 0, tension: 0.3, spanGaps: false }, { data: ser.load, borderColor: '#0f2554', pointRadius: 0, tension: 0.3, borderWidth: 1.6 }] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } } } } });
    const days = []; for (let i = 29; i >= 0; i--) { const d = K.addDays(new Date(), -i); days.push({ d, kwh: expectedDay(s, d) * (s.soiling && i < 8 ? s.soiling : 1) }); }
    K.chart($('#c30', el), { type: 'bar', data: { labels: days.map((x) => x.d.getDate() + ' ' + K.MON[x.d.getMonth()]), datasets: [{ type: 'line', label: 'Expected', data: days.map(() => +(s.kwp * S.county(s.county).psh * 0.78).toFixed(1)), borderColor: '#b86e00', borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 }, { label: 'Actual', data: days.map((x) => +x.kwh.toFixed(1)), backgroundColor: days.map((x, i) => (i > 21 && s.soiling < 1 ? '#c0262d' : '#0f2554')), borderRadius: 2 }] }, options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: 'kWh' } } } } });
    const al = K.db.alarms.filter((a) => a.site === s.id);
    $('#al', el).innerHTML = al.length ? al.map((a) => `<div class="between" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><span class="cell-main">${esc(a.text)}</span><br><span class="cell-sub">${K.dt(a.at)}${a.cleared ? ' · cleared' : a.ack ? ' · acknowledged' : ''}</span></span>${K.badge(a.sev, a.cleared ? '' : PC[a.sev])}</div>`).join('') : '<div class="empty">No alarms recorded</div>';
    const tk = K.db.tickets.filter((t) => t.site === s.id);
    $('#tk', el).innerHTML = tk.length ? tk.map((t) => `<a class="between" href="#ticket/${t.id}" style="padding:6px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none"><span><span class="cell-main">${esc(t.title)}</span><br><span class="cell-sub">${t.id} · due ${K.date(t.due)}</span></span>${K.badge(t.status, TC[t.status])}</a>`).join('') : '<div class="empty">No tickets</div>';
    const upd = () => { const v = liveOf(s); $('#flow', el).innerHTML = s.offline ? `<div class="note bad"><b>No data for ${K.ago(Date.now() - 3.2 * 3600e3).replace(' ago', '')}.</b> Last reading at ${K.time(Date.now() - 3.2 * 3600e3)}. Check the logger power and SIM credit, or open a ticket.</div>` : flowSVG(s, v); $('#kp', el).innerHTML = K.kpis([{ l: 'Solar now', v: kw(v.pv), d: K.pct(v.pv / s.kwp, 0) + ' of array' }, { l: 'Load now', v: kw(v.load) }, { l: 'Battery', v: s.batKWh ? Math.round(v.soc) + '<small>%</small>' : '—', d: s.batKWh ? (v.bat > 0.03 ? 'charging' : v.bat < -0.03 ? 'discharging' : 'idle') : 'no battery' }, { l: 'Solar today', v: K.n(v.eToday, 1) + '<small>kWh</small>', d: K.kes(v.eToday * s.rate) + ' saved' }, { l: 'Inverter temp.', v: Math.round(v.temp) + '<small>°C</small>' }]); };
    upd(); K.onTick = upd;
    K.bind(el, { edit: () => editSite(s), ticket: () => newTicket({ site: s.id }), sms: () => smsClient(s), csv: () => { const t = todaySeries(s); K.csv(`${s.logger}-${K.iso()}.csv`, [['Time', 'Solar kW', 'Load kW'], ...t.labels.map((l, i) => [l, t.pv[i] == null ? '' : t.pv[i], t.load[i] == null ? '' : t.load[i]]).filter((r) => r[1] !== '' || r[2] !== '')]); } });
  }
  async function smsClient(s, text) {
    const v = await K.form({ title: 'SMS to ' + s.client, fields: [{ k: 'to', l: 'Phone', def: s.phone, req: 1 }, { k: 'text', l: 'Message', type: 'textarea', full: 1, req: 1, def: text || `Hello, this is ${K.db.company.name}. ` }], submit: 'Send SMS' });
    if (v) K.sms(v.to, v.text, { site: s.id });
  }

  /* ---------- link: alarm or ticket -> Solar Field service call ---------- */
  function toField(sid, issue, prio, kind, ref, onDone) {
    const st = site(sid);
    K.wsPush('calls', { client: st.client, site: st.name, phone: st.phone, serial: st.serial, issue, prio, kind, ref }, `${kind === 'ticket' ? 'Ticket' : 'Alarm'} at ${st.name} sent as a service call`);
    onDone && onDone(); K.save();
    K.toast(`Service call created in Solar Field for ${esc(st.name)}. <a href="../solar-field/#service" style="color:#9cc3ff">Open Solar Field</a>`, 'good', 6000);
  }
  /* ---------- alarms ---------- */
  function alarms(el) {
    el.innerHTML = K.ph('Alarms', 'Raised automatically from logger data. Acknowledge, turn into a ticket or clear.', `<button class="btn" data-do="ackall">${I('check')}Acknowledge all</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'al', rows: () => K.db.alarms, search: (a) => a.text + ' ' + site(a.site).name, filters: [{ k: 'sev', l: 'Severity', opts: PRIOS }, { k: 'state', l: 'State', opts: ['Active', 'Cleared'], v: (a) => (a.cleared ? 'Cleared' : 'Active') }], sort: 'at', dir: -1,
      cols: [{ k: 'text', l: 'Alarm', v: (a) => `<div class="cell-main">${esc(a.text)}</div><div class="cell-sub">${esc(site(a.site).name)}</div>` }, { k: 'sev', l: 'Severity', v: (a) => K.badge(a.sev, PC[a.sev]), s: (a) => PRIOS.indexOf(a.sev) }, { k: 'at', l: 'Raised', v: (a) => `<span class="muted">${K.dt(a.at)}</span>` }, { k: 'state', l: 'State', v: (a) => (a.cleared ? K.badge('Cleared', 'good') : a.ack ? K.badge('Acknowledged', 'info') : K.badge('New', 'bad')) }],
      actions: (a) => (a.cleared ? '' : `${a.ack ? '' : `<button class="btn sm" data-act="ack">Acknowledge</button>`}<button class="btn sm" data-act="tk">Ticket</button>${a.field ? '<span class="b info plain">In Solar Field</span>' : '<button class="btn sm" data-act="fc" title="Create a service call for the field crews">Field call</button>'}<button class="btn sm ghost" data-act="clr">Clear</button>`),
      onRow: (a) => K.go('site/' + a.site),
      onAction: (act, a) => { if (act === 'fc') return toField(a.site, a.text, a.sev, 'alarm', a.id, () => { a.field = Date.now(); a.ack = true; K.route(); }); if (act === 'ack') a.ack = true; if (act === 'clr') { a.cleared = true; a.ack = true; } K.save(); if (act === 'tk') { a.ack = true; return newTicket({ site: a.site, title: a.text, prio: a.sev, from: a.id }); } K.route(); } });
    K.bind(el, { ackall: () => { K.db.alarms.forEach((a) => (a.ack = true)); K.save(); K.toast('All alarms acknowledged'); K.route(); } });
  }

  /* ---------- tickets ---------- */
  async function newTicket(pre = {}) {
    const v = await K.form({ title: 'New service ticket', values: Object.assign({ prio: 'Medium', due: K.iso(K.addDays(new Date(), 2)) }, pre), fields: [{ k: 'site', l: 'Site', type: 'select', full: 1, opts: K.db.sites.map((s) => [s.id, s.name]) }, { k: 'title', l: 'Issue', req: 1, full: 1 }, { k: 'prio', l: 'Priority', type: 'select', opts: PRIOS }, { k: 'tech', l: 'Assign to', type: 'select', opts: [['', 'Unassigned'], ...K.db.techs.map((t) => [t.id, `${t.name} (${t.cls})`])] }, { k: 'due', l: 'Due', type: 'date' }, { k: 'notes', l: 'Notes', type: 'textarea', full: 1 }, { k: 'notify', l: 'SMS the client that a technician is booked', type: 'checkbox', full: 1 }] });
    if (!v) return;
    const id = 'TK-' + String(K.db.meta.seq.tk = (K.db.meta.seq.tk || 0) + 1).padStart(4, '0');
    const t = { id, site: v.site, title: v.title, prio: v.prio, status: v.tech ? 'Assigned' : 'Open', tech: v.tech, created: Date.now(), due: v.due, log: [{ at: Date.now(), text: pre.from ? 'Created from alarm' : 'Created' }].concat(v.notes ? [{ at: Date.now(), text: v.notes }] : []) };
    K.db.tickets.unshift(t); K.save();
    const s = site(v.site);
    if (v.notify) K.sms(s.phone, `${K.db.company.name}: we have booked a technician for your solar system (${t.id}) on ${K.date(t.due)}. Questions: ${K.db.company.phone}.`);
    if (v.tech) { const tc = K.db.techs.find((x) => x.id === v.tech); K.sms(tc.phone, `New job ${t.id}: ${t.title} at ${s.name}, ${s.area}. Due ${K.date(t.due)}.`); }
    K.toast('Ticket ' + id + ' created'); K.go('ticket/' + id);
  }
  function tickets(el) {
    el.innerHTML = K.ph('Service tickets', 'Faults, maintenance and client requests, from report to resolved.', `<button class="btn pri" data-do="new">${I('plus')}New ticket</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'tk', rows: () => K.db.tickets, search: (t) => t.id + ' ' + t.title + ' ' + site(t.site).name, filters: [{ k: 'status', l: 'Status', opts: TST }, { k: 'prio', l: 'Priority', opts: PRIOS }, { k: 'tech', l: 'Technician', opts: K.db.techs.map((t) => [t.id, t.name]) }],
      cols: [{ k: 'title', l: 'Ticket', v: (t) => `<div class="cell-main">${esc(t.title)}</div><div class="cell-sub">${t.id} · ${esc(site(t.site).name)}</div>` }, { k: 'prio', l: 'Priority', v: (t) => K.badge(t.prio, PC[t.prio]), s: (t) => PRIOS.indexOf(t.prio) }, { k: 'tech', l: 'Technician', v: (t) => esc((K.db.techs.find((x) => x.id === t.tech) || {}).name || 'Unassigned') }, { k: 'due', l: 'Due', v: (t) => { const late = t.status !== 'Resolved' && t.due < K.iso(); return `<span class="${late ? '' : 'muted'}" style="${late ? 'color:var(--bad);font-weight:600' : ''}">${K.date(t.due)}${late ? ' · late' : ''}</span>`; } }, { k: 'status', l: 'Status', v: (t) => K.badge(t.status, TC[t.status]) }],
      onRow: (t) => K.go('ticket/' + t.id) });
    K.bind(el, { new: () => newTicket() });
  }
  function ticketView(el, [id]) {
    const t = K.find('tickets', id); if (!t) { el.innerHTML = '<div class="empty"><b>Ticket not found</b></div>'; return; }
    const s = site(t.site);
    el.innerHTML = `<div class="ph"><div><div class="row"><h1>${esc(t.title)}</h1>${K.badge(t.status, TC[t.status])}</div><p>${t.id} · <a href="#site/${s.id}">${esc(s.name)}</a> · opened ${K.dt(t.created)}</p></div><div class="acts"><button class="btn danger" data-do="del">${I('trash-2')}Delete</button><button class="btn" data-do="sms">${I('message-square')}SMS client</button>${t.field ? `<a class="btn" href="../solar-field/#service">${I('hard-hat')}In Solar Field</a>` : `<button class="btn pri" data-do="fc">${I('hard-hat')}Send to Solar Field</button>`}</div></div>
      <div class="grid g-1-2">${K.card('Details', `<form class="stack" id="tf"><label class="f">Status<select class="inp" name="status">${TST.map((x) => `<option ${x === t.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">Priority<select class="inp" name="prio">${PRIOS.map((x) => `<option ${x === t.prio ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">Technician<select class="inp" name="tech"><option value="">Unassigned</option>${K.db.techs.map((x) => `<option value="${x.id}" ${x.id === t.tech ? 'selected' : ''}>${esc(x.name)} (${x.cls})</option>`).join('')}</select></label><label class="f">Due<input class="inp" type="date" name="due" value="${t.due}"></label></form>`, { foot: `<button class="btn pri" data-do="save">Save changes</button>` })}
      ${K.card('Activity', `<div class="row" style="margin-bottom:12px;flex-wrap:nowrap"><input class="inp" id="note" placeholder="Add a note, reading or action taken"><button class="btn" data-do="note">Add</button></div><div class="stack">${t.log.slice().reverse().map((l) => `<div><div class="small muted">${K.dt(l.at)}</div><div>${esc(l.text)}</div></div>`).join('')}</div>`)}</div>`;
    K.bind(el, {
      save: () => { const f = $('#tf', el); const ch = []; ['status', 'prio', 'tech', 'due'].forEach((k) => { if (f[k].value !== (t[k] || '')) { ch.push(`${k} → ${f[k].value || 'unassigned'}`); t[k] = f[k].value; } }); if (ch.length) t.log.push({ at: Date.now(), text: 'Changed: ' + ch.join(', ').replace('tech →', 'technician →') }); if (t.status === 'Resolved') K.db.alarms.filter((a) => a.site === t.site && !a.cleared && t.title.includes(a.text.slice(0, 12))).forEach((a) => (a.cleared = true)); K.save(); K.toast('Ticket saved'); K.route(); },
      fc: () => toField(t.site, t.title, t.prio, 'ticket', t.id, () => { t.field = Date.now(); t.status = t.status === 'Open' ? 'Assigned' : t.status; t.log.push({ at: Date.now(), text: 'Sent to Solar Field as a service call' }); K.route(); }),
      note: () => { const n = $('#note', el).value.trim(); if (!n) return; t.log.push({ at: Date.now(), text: n }); K.save(); K.route(); },
      sms: () => smsClient(s, `${K.db.company.name}: update on your service request ${t.id}: `),
      del: async () => { if (await K.confirm(`Delete ticket ${t.id}?`, { ok: 'Delete', danger: true })) { K.remove('tickets', t.id); K.go('tickets'); } }
    });
  }

  /* ---------- client app ---------- */
  function client(el, [id]) {
    const s = site(id) || K.db.sites[0];
    el.innerHTML = K.ph('Client app', 'What your client sees on their phone. Pick a site to preview it.', `<select class="inp" id="pick" style="width:auto;min-width:220px" aria-label="Site">${K.db.sites.map((x) => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`) +
      `<div class="grid g-1-2"><div class="phone"><div class="scr" id="ph"></div></div><div class="stack">${K.card('How clients get it', `<p>Each client gets a link by SMS after commissioning. They log in with their phone number and a one-time code ${K.demo}.</p><p class="muted">The view shows live output, battery level, this month's savings in shillings against their Kenya Power tariff, and a one-tap problem report that opens a ticket here.</p><div class="row"><button class="btn" data-do="link">${I('send')}SMS the app link</button></div>`)}${K.card('What the client can do', '<p class="muted">View live output, battery level and monthly savings, and report a problem. Clients cannot change any inverter or alarm settings; those stay with your technicians.</p>')}</div></div>`;
    $('#pick', el).onchange = (e) => K.go('client/' + e.target.value);
    const draw = () => {
      const v = liveOf(s), now = new Date(); const md = monthDays(s, now.getFullYear(), now.getMonth()); const mk = K.sum(md, (x) => x.kwh);
      $('#ph', el).innerHTML = `<div style="background:#0f2554;color:#fff;padding:18px 16px 22px"><div class="between"><b>${esc(K.db.company.name)}</b><span style="font-size:11px;opacity:.75">${s.offline ? 'Offline' : 'Live'}</span></div><div style="opacity:.8;font-size:12px;margin-top:10px">${esc(s.client)}</div><div style="font-size:30px;font-weight:700;margin-top:4px" class="num">${K.kes(mk * s.rate)}</div><div style="opacity:.8;font-size:12.5px">saved this month · ${K.n(mk, 0)} kWh from the sun</div></div>
        <div style="padding:14px" class="stack"><div class="kpis" style="margin:0;grid-template-columns:1fr 1fr"><div class="kpi"><div class="l">Solar now</div><div class="v" style="font-size:19px">${kw(v.pv)}</div></div><div class="kpi" style="border-right:0"><div class="l">Battery</div><div class="v" style="font-size:19px">${s.batKWh ? Math.round(v.soc) + '%' : '—'}</div></div></div>
        ${s.batKWh ? `<div class="card"><div class="bd"><div class="between small"><span>Battery</span><span class="muted">${v.bat > 0.03 ? 'charging' : v.bat < -0.03 ? 'powering your home' : 'resting'}</span></div><div class="bar good" style="height:10px;margin-top:8px"><i style="width:${Math.round(v.soc)}%"></i></div><div class="small muted" style="margin-top:6px">About ${K.n((s.batKWh * (v.soc - s.minSoc)) / 100 / Math.max(0.2, s.base), 1)} hours of backup at your usual load</div></div></div>` : ''}
        <div class="card"><div class="bd"><div class="small muted" style="margin-bottom:6px">This month, day by day (kWh)</div><div style="height:130px"><canvas id="pc"></canvas></div></div></div>
        <div class="card"><div class="bd"><dl class="dl"><dt>Today</dt><dd>${K.n(v.eToday, 1)} kWh · ${K.kes(v.eToday * s.rate)}</dd><dt>CO₂ avoided this month</dt><dd>${K.n(mk * K.db.settings.co2, 0)} kg</dd><dt>System</dt><dd>${K.n(s.kwp, 1)} kWp${s.batKWh ? ' · ' + K.n(s.batKWh, 1) + ' kWh' : ''}</dd></dl></div></div>
        <button class="btn pri" style="width:100%;justify-content:center;height:42px" data-do="report">${I('wrench')}Report a problem</button><a class="btn" style="width:100%;justify-content:center;height:42px" href="tel:${K.db.company.phone.replace(/\s/g, '')}">${I('phone')}Call ${esc(K.db.company.phone)}</a></div>`;
      K.killCharts(); K.chart($('#pc', el), { type: 'bar', data: { labels: md.map((x) => x.d.getDate()), datasets: [{ data: md.map((x) => +x.kwh.toFixed(1)), backgroundColor: '#f0a23a', borderRadius: 2 }] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { ticks: { maxTicksLimit: 4 } } } } });
    };
    draw(); let n = 0; K.onTick = () => { if (++n % 3 === 0) draw(); };
    K.bind(el, {
      link: () => K.sms(s.phone, `${K.db.company.name}: see your solar system live and your monthly savings at https://pentarchsystemssolutions.co.ke/demo/solar-monitor/#client/${s.id}`),
      report: async () => { const v = await K.form({ title: 'Report a problem', submit: 'Send', fields: [{ k: 'what', l: 'What is wrong?', type: 'select', full: 1, opts: ['No power in the house', 'Battery runs out early', 'Inverter beeping or showing an error', 'Panels damaged or dirty', 'Something else'] }, { k: 'more', l: 'Tell us more', type: 'textarea', full: 1 }] }); if (!v) return; const id = 'TK-' + String(K.db.meta.seq.tk = (K.db.meta.seq.tk || 0) + 1).padStart(4, '0'); K.db.tickets.unshift({ id, site: s.id, title: v.what, prio: v.what.startsWith('No power') ? 'High' : 'Medium', status: 'Open', tech: '', created: Date.now(), due: K.iso(K.addDays(new Date(), 1)), log: [{ at: Date.now(), text: 'Reported by client in the app' + (v.more ? ': ' + v.more : '') }] }); K.save(); K.sms(s.phone, `${K.db.company.name}: we received your report (${id}). A technician will call you shortly.`); K.toast(`Ticket ${id} opened for the service team`); }
    });
  }

  /* ---------- reports ---------- */
  function reports(el, [id, ym]) {
    const now = new Date(); const [y, m] = ym ? ym.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1];
    const months = []; for (let i = 0; i < 6; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push([`${d.getFullYear()}-${d.getMonth() + 1}`, `${K.MON[d.getMonth()]} ${d.getFullYear()}`]); }
    const s = site(id);
    el.innerHTML = K.ph('Reports', 'Monthly energy and savings reports for each client, and the fleet summary in Excel.', `<select class="inp" id="rs" style="width:auto" aria-label="Site"><option value="">Whole fleet</option>${K.db.sites.map((x) => `<option value="${x.id}" ${s && x.id === s.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><select class="inp" id="rm" style="width:auto" aria-label="Month">${months.map(([v, l]) => `<option value="${v}" ${v === `${y}-${m}` ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" data-do="xl">${I('file-spreadsheet')}Excel</button>${s ? `<button class="btn pri" data-do="print">${I('printer')}Print report</button>` : ''}`) + '<div id="body"></div>';
    const go = () => K.go(`report/${$('#rs', el).value || '-'}/${$('#rm', el).value}`);
    $('#rs', el).onchange = go; $('#rm', el).onchange = go;
    const rows = K.db.sites.map((x) => { const md = monthDays(x, y, m - 1); const kwh = K.sum(md, (d) => d.kwh); const load = K.sum(md, (d) => d.load); return { s: x, md, kwh, load, sav: Math.min(kwh, load) * x.rate + Math.max(0, kwh - load) * x.rate * 0.5 * (x.netMeter ? 1 : 0), yld: kwh / x.kwp, pr: kwh / (x.kwp * S.county(x.county).psh * md.length || 1) }; });
    const body = $('#body', el);
    if (!s) {
      body.innerHTML = K.kpis([{ l: 'Energy generated', v: K.n(K.sum(rows, (r) => r.kwh)) + '<small>kWh</small>' }, { l: 'Client savings', v: K.kes(K.sum(rows, (r) => r.sav)) }, { l: 'Average yield', v: K.n(K.sum(rows, (r) => r.yld) / rows.length, 1) + '<small>kWh/kWp</small>' }, { l: 'CO₂ avoided', v: K.n((K.sum(rows, (r) => r.kwh) * K.db.settings.co2) / 1000, 2) + '<small>t</small>' }]) + '<div id="tbl"></div>';
      K.table({ el: $('#tbl', body), id: 'rep', rows: rows.map((r) => Object.assign({ id: r.s.id }, r)), pageSize: 20, sort: 'yld', dir: -1, cols: [{ k: 'n', l: 'Site', v: (r) => `<span class="cell-main">${esc(r.s.name)}</span>`, s: (r) => r.s.name }, { k: 'kwh', l: 'kWh', r: 1, v: (r) => `<span class="num">${K.n(r.kwh)}</span>` }, { k: 'yld', l: 'Yield kWh/kWp', r: 1, v: (r) => `<span class="num">${K.n(r.yld, 1)}</span>` }, { k: 'pr', l: 'Performance ratio', r: 1, v: (r) => `<span class="num" style="${r.pr < 0.7 ? 'color:var(--bad);font-weight:600' : ''}">${K.pct(r.pr, 0)}</span>` }, { k: 'sav', l: 'Savings', r: 1, v: (r) => `<span class="num">${K.kes(r.sav)}</span>` }], onRow: (r) => K.go(`report/${r.s.id}/${y}-${m}`) });
    } else body.innerHTML = `<div class="doc-preview">${reportHTML(rows.find((r) => r.s.id === s.id), y, m)}</div>`;
    if (s) { const r = rows.find((q) => q.s.id === s.id); setTimeout(() => K.chart($('#rc', body), { type: 'bar', data: { labels: r.md.map((d) => d.d.getDate()), datasets: [{ data: r.md.map((d) => +d.kwh.toFixed(1)), backgroundColor: '#0f2554', borderRadius: 2 }] }, options: { animation: false, scales: { x: { ticks: { maxTicksLimit: 16 } } } } }), 0); }
    K.bind(el, {
      print: () => { const cv = $('#rc', body); const img = cv ? cv.toDataURL('image/png') : ''; const html = reportHTML(rows.find((r) => r.s.id === s.id), y, m).replace(/<canvas id="rc"><\/canvas>/, `<img src="${img}" style="width:100%">`); K.print(html, `${s.name} ${K.MON[m - 1]} ${y}`); },
      xl: () => K.xlsx(`dss-fleet-report-${y}-${String(m).padStart(2, '0')}.xlsx`, [
        { name: 'Fleet', title: `Fleet energy report · ${K.MON[m - 1]} ${y}`, cols: [{ h: 'Site', w: 32 }, { h: 'County', w: 12 }, { h: 'kWp', w: 8, fmt: 'num' }, { h: 'Days', w: 7, fmt: 'int' }, { h: 'Sun hours', w: 10, fmt: 'num' }, { h: 'kWh generated', w: 14, fmt: 'int' }, { h: 'Yield kWh/kWp', w: 14, fmt: 'num' }, { h: 'Performance ratio', w: 14, fmt: 'pct' }, { h: 'Tariff KES/kWh', w: 13, fmt: 'num2' }, { h: 'Savings KES', w: 14, fmt: 'kes' }, { h: 'Flag', w: 18 }],
          rows: rows.map((r) => [r.s.name, r.s.county, r.s.kwp, r.md.length, S.county(r.s.county).psh, Math.round(r.kwh), { f: 'F{r}/C{r}' }, { f: 'F{r}/(C{r}*E{r}*D{r})' }, r.s.rate, Math.round(r.sav), { f: 'IF(H{r}<0.7,"Check site","OK")' }]), totals: { 2: 'SUM', 5: 'SUM', 9: 'SUM' } },
        { name: 'Daily', title: 'Daily generation (kWh)', cols: [{ h: 'Site', w: 32 }, ...rows[0].md.map((d) => ({ h: String(d.d.getDate()), w: 6, fmt: 'num' })), { h: 'Month', w: 10, fmt: 'int' }], rows: rows.map((r) => { const n = r.md.length; return [r.s.name, ...r.md.map((d) => +d.kwh.toFixed(1)), { f: `SUM(B{r}:${K.colL(n)}{r})` }]; }) }
      ])
    });
  }
  function reportHTML(r, y, m) {
    const s = r.s; const best = r.md.reduce((a, b) => (b.kwh > a.kwh ? b : a), r.md[0] || { kwh: 0, d: new Date() });
    return `<div class="doc">${K.letterhead('MONTHLY SOLAR REPORT', `<div>${K.MON[m - 1]} ${y}</div><div>${esc(s.name)}</div>`)}
      <div class="two"><div class="box"><b>${esc(s.client)}</b><div>${esc(s.area)}, ${esc(s.county)}</div><div>${K.n(s.kwp, 1)} kWp${s.batKWh ? ' · ' + K.n(s.batKWh, 1) + ' kWh battery' : ''} · ${esc(s.inverter)}</div></div><div class="box"><div style="font-size:10px;color:#6c7686;text-transform:uppercase">Saved this month</div><div style="font-size:22px;font-weight:700;color:#0f2554">${K.kes(r.sav)}</div><div>at KES ${K.n(s.rate, 2)} per kWh</div></div></div>
      <table><thead><tr><th>Measure</th><th class="r">Value</th></tr></thead><tbody><tr><td>Energy from your panels</td><td class="r">${K.n(r.kwh)} kWh</td></tr><tr><td>Yield per kWp</td><td class="r">${K.n(r.yld, 1)} kWh/kWp</td></tr><tr><td>Performance ratio</td><td class="r">${K.pct(r.pr, 0)}</td></tr><tr><td>Best day</td><td class="r">${K.date(best.d)} · ${K.n(best.kwh, 1)} kWh</td></tr><tr><td>Carbon dioxide avoided</td><td class="r">${K.n(r.kwh * K.db.settings.co2)} kg</td></tr></tbody></table>
      <div style="height:200px;margin:8px 0"><canvas id="rc"></canvas></div>
      <div class="box"><b>Our notes</b><div>${r.pr < 0.7 ? 'Output is below what your system should give. We recommend cleaning the panels and a check of the connections; our team will call to book a visit.' : 'Your system performed as expected this month. Keep the panels clear of dust and shade for the best results.'}</div></div>
      <div class="foot"><span>${esc(K.db.company.name)} · ${esc(K.db.company.phone)}</span><span>Generated by Pentarch Solar Monitor</span></div></div>`;
  }

  /* ---------- loggers ---------- */
  function loggers(el) {
    el.innerHTML = K.ph('Loggers', 'Data loggers that read each inverter and send readings every minute.', `<button class="btn pri" data-do="add">${I('plus')}Register logger</button>`) + '<div id="tbl"></div><div class="note" style="margin-top:16px"><b>Supported links.</b> Pentarch SolarLink reads Deye, Growatt, Felicity and Victron inverters over RS485 Modbus RTU and posts over Wi-Fi or a Safaricom M2M SIM. Linking existing SolarMan and VRM accounts by API key is on the roadmap.</div>';
    K.table({ el: $('#tbl', el), id: 'lg', rows: () => K.db.sites.map((s) => Object.assign({ id: s.id }, s)), search: ['logger', 'name', 'serial'], cols: [{ k: 'logger', l: 'Logger', v: (s) => `<span class="cell-main mono">${esc(s.logger)}</span><div class="cell-sub">${esc(s.name)}</div>` }, { k: 'link', l: 'Link', v: (s) => (r01(s.id + 'l') > 0.45 ? 'GSM (Safaricom M2M)' : 'Wi-Fi') }, { k: 'proto', l: 'Protocol', v: (s) => (s.inverter.startsWith('Deye') ? 'Modbus RTU · Deye map' : s.inverter.startsWith('Growatt') ? 'Modbus RTU · Growatt map' : 'Modbus RTU · generic') }, { k: 'sig', l: 'Signal', r: 1, v: (s) => (s.offline ? '<span class="muted">—</span>' : `<span class="num">${-60 - Math.round(r01(s.id + 's') * 35)} dBm</span>`) }, { k: 'seen', l: 'Last seen', v: (s) => (s.offline ? `<span style="color:var(--bad)">${K.ago(Date.now() - 3.2 * 3600e3)}</span>` : 'just now') }, { k: 'fw', l: 'Firmware', v: () => '<span class="mono">1.4.2</span>' }],
      actions: (s) => `<button class="btn sm" data-act="ping">Ping</button>`, onAction: (a, s) => { K.toast(s.offline ? `${s.logger}: no reply. Check power and SIM credit.` : `${s.logger} replied in ${Math.round(180 + Math.random() * 400)} ms`, s.offline ? 'warn' : 'good'); } });
    K.bind(el, { add: async () => { const v = await K.form({ title: 'Register logger', fields: [{ k: 'logger', l: 'Logger ID (on the label)', req: 1, placeholder: 'SL-4120' }, { k: 'site', l: 'Site', type: 'select', opts: K.db.sites.map((s) => [s.id, s.name]) }, { k: 'link', l: 'Link', type: 'select', opts: ['Wi-Fi', 'GSM (Safaricom M2M)'] }, { k: 'iccid', l: 'SIM ICCID (GSM only)' }] }); if (!v) return; const s = site(v.site); s.logger = v.logger; s.offline = false; K.save(); K.toast(`${v.logger} linked to ${esc(s.name)}`); K.route(); } });
  }

  /* ---------- settings ---------- */
  function settings(el) {
    const st = K.db.settings;
    const CO = [{ k: 'name', l: 'Company name', req: 1 }, { k: 'phone', l: 'Support phone', req: 1 }, { k: 'address', l: 'Address', full: 1 }];
    el.innerHTML = K.ph('Settings', 'Company details, alarm rules, technicians and the messages log.') + `<div style="margin-bottom:16px">${K.card('Company (shown in the client app, SMS and reports)', `<form class="fgrid" id="cof">${CO.map((f) => K.fieldHTML(f, K.db.company[f.k])).join('')}</form>`, { foot: '<button class="btn pri" data-do="co">Save company</button>' })}</div><div class="grid g2">${K.card('Alarm rules', `<form class="fgrid" id="af"><label class="f">Battery low alarm (%)<input class="inp num" type="number" name="socLow" value="${st.socLow}"></label><label class="f">Inverter temperature alarm (°C)<input class="inp num" type="number" name="tempHigh" value="${st.tempHigh}"></label><label class="f">Grid emission factor (kg CO₂/kWh)<input class="inp num" type="number" step="0.01" name="co2" value="${st.co2}"></label></form>`, { foot: '<button class="btn pri" data-do="save">Save rules</button>' })}
      ${K.card('Technicians', '<div id="tt"></div>', { acts: `<button class="btn sm" data-do="tech">${I('plus')}Add</button>` })}</div><div style="margin-top:16px">${K.card('Messages sent ' + K.demo, '<div id="sm"></div>')}</div>`;
    K.table({ el: $('#tt', el), id: 'te', rows: () => K.db.techs, cols: [{ k: 'name', l: 'Name', v: (t) => `<span class="cell-main">${esc(t.name)}</span>` }, { k: 'phone', l: 'Phone' }, { k: 'cls', l: 'EPRA class' }], actions: () => `<button class="btn sm ghost icon" data-act="del" aria-label="Remove">${I('trash-2')}</button>`, onAction: async (a, t) => { if (await K.confirm(`Remove ${esc(t.name)}?`, { ok: 'Remove', danger: true })) { K.remove('techs', t.id); K.route(); } } });
    K.table({ el: $('#sm', el), id: 'sm', rows: () => K.db.sms || [], search: ['to', 'text'], empty: 'No messages yet', cols: [{ k: 'to', l: 'To', v: (x) => esc(K.phone(x.to)) }, { k: 'text', l: 'Message', v: (x) => `<span class="small">${esc(x.text)}</span>` }, { k: 'at', l: 'Sent', v: (x) => `<span class="muted">${K.dt(x.at)}</span>` }, { k: 'status', l: 'Status', v: (x) => K.badge(x.status, 'good') }] });
    K.bind(el, { co: () => { Object.assign(K.db.company, K.readFields($('#cof', el), CO)); K.save(); K.toast('Company saved'); }, save: () => { const f = $('#af', el); st.socLow = +f.socLow.value; st.tempHigh = +f.tempHigh.value; st.co2 = +f.co2.value; K.save(); K.toast('Alarm rules saved'); }, tech: async () => { const v = await K.form({ title: 'Add technician', fields: [{ k: 'name', l: 'Name', req: 1 }, { k: 'phone', l: 'Phone', req: 1 }, { k: 'cls', l: 'EPRA licence class', type: 'select', opts: ['T1', 'T2', 'T3'] }] }); if (v) { K.db.techs.push(Object.assign({ id: K.uid('T') }, v)); K.save(); K.route(); } } });
  }

  K.app({
    key: 'solar-monitor', name: 'Pentarch Solar Monitor', short: 'Solar Monitor', tagline: 'watches every system you have installed and tells you before the client calls.', seed, home: 'fleet', tickMs: 3000,
    nav: [{ grp: '', items: [{ id: 'fleet', label: 'Fleet', icon: 'map' }, { id: 'sites', label: 'Sites', icon: 'building-2' }, { id: 'alarms', label: 'Alarms', icon: 'bell', count: () => K.db.alarms.filter((a) => !a.cleared && !a.ack).length }, { id: 'tickets', label: 'Service tickets', icon: 'wrench', count: () => K.db.tickets.filter((t) => t.status === 'Open').length }] }, { grp: 'Clients', items: [{ id: 'client', label: 'Client app', icon: 'smartphone' }, { id: 'report', label: 'Reports', icon: 'file-text' }] }, { grp: 'System', items: [{ id: 'loggers', label: 'Loggers', icon: 'radio' }, { id: 'settings', label: 'Settings', icon: 'settings' }] }],
    navOf: { site: 'sites', ticket: 'tickets' },
    routes: { fleet, sites, site: siteView, alarms, tickets, ticket: ticketView, client, report: (el, a) => reports(el, [a[0] === '-' ? '' : a[0], a[1]]), loggers, settings },
    tick: () => { step(); if (K.onTick) K.onTick(); K.navDraw((K.cfg.navOf[(location.hash.slice(1) || 'fleet').split('/')[0]]) || (location.hash.slice(1) || 'fleet').split('/')[0]); },
    tour: [
      { sel: '#map', title: 'Your whole fleet', text: 'Every installed system on one map, coloured by status. Data refreshes every few seconds.', go: '#fleet' },
      { sel: '#att', title: 'What needs attention', text: 'Offline loggers, low batteries, faults and under-performing arrays appear here first.' },
      { sel: '#nav [data-nav=tickets]', alt: '#k-menu', title: 'Alarm to ticket', text: 'Turn an alarm into a service ticket, assign a technician and SMS the client in two clicks.' },
      { sel: '.phone', title: 'Client app', text: 'Clients see live output and the shillings they saved this month, and can report a problem.', go: '#client' },
      { sel: '[data-do=xl]', title: 'Monthly reports', text: 'Print a branded report for each client or export the fleet to Excel with yield and performance-ratio formulas.', go: '#report' },
      { sel: '#k-help', title: 'Help and reset', text: 'Restart the tour or reset the demo data here.' }
    ]
  });
})();
