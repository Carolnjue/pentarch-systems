/* Pentarch Charge: overview, live status, stations.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const CH = window.CH; const D = () => P.D(); const esc = P.esc;

  P.todayTotals = () => { const t = P.today(); const rows = D().stats.filter((s) => s.date === t); return { swaps: P.sum(rows, (r) => r.swaps), rev: P.sum(rows, (r) => r.swapRevenue + r.acRevenue + r.dcRevenue), kwh: P.sum(rows, (r) => r.swapKwh + r.acKwh + r.dcKwh), sessions: P.sum(rows, (r) => r.acSessions + r.dcSessions) }; };

  /* ---------------- overview ---------------- */
  P.route('overview', () => {
    const d = D(); const t = P.today(); const tt = P.todayTotals();
    const conns = d.chargers.flatMap((c) => c.connectors); const charging = conns.filter((k) => k.status === 'Charging' || k.status === 'Finishing').length;
    const slots = d.cabinets.flatMap((c) => c.slots); const ready = slots.filter((x) => P.slotState(x) === 'ready').length;
    const faults = conns.filter((k) => k.status === 'Faulted').length + slots.filter((x) => x.fault).length;
    const days = []; for (let i = 13; i >= 0; i--) days.push(P.addDays(t, -i));
    const byDay = days.map((dt) => d.stats.filter((s) => s.date === dt));
    const chart = P.barChart({ labels: days.map((x) => P.dm(x)), series: [{ name: 'Swaps', color: 'var(--brand)', values: byDay.map((r) => P.sum(r, (s) => s.swapRevenue)) }, { name: 'DC charging', color: 'var(--accent)', values: byDay.map((r) => P.sum(r, (s) => s.dcRevenue)) }, { name: 'AC charging', color: 'var(--info)', values: byDay.map((r) => P.sum(r, (s) => s.acRevenue)) }], fmt: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)) });
    const openTk = d.tickets.filter((x) => x.status !== 'Resolved');
    const lowBat = d.batteries.filter((b) => b.status === 'in service' && b.soh < d.settings.sohRetire);
    const att = [];
    openTk.forEach((k) => att.push(`<li><span class="dot ${k.priority === 'High' ? 'err' : 'warn'}"></span><div class="li-main"><b>${esc(k.no)}</b> · ${esc(P.st(k.stationId).name)} · ${esc(k.error)}<div class="muted small">${esc(k.summary)} · ${k.techId ? 'with ' + esc(P.tech(k.techId).name) : 'not assigned'} · ${P.ago(k.t)}</div></div><div class="li-side"><a class="btn sm" href="#/ticket/${k.id}">Open</a></div></li>`));
    d.stations.filter((s) => s.slots && P.stationAvail(s).ready < 3).forEach((s) => att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${esc(s.name)}</b> has ${P.stationAvail(s).ready} charged batteries<div class="muted small">Riders may wait. Move stock from a quieter station.</div></div><div class="li-side"><a class="btn sm" href="#/station/${s.id}">View</a></div></li>`));
    const comp = P.compIssues(); const compBad = comp.filter((x) => x.state !== 'due');
    if (comp.length) att.push(`<li><span class="dot ${compBad.length ? 'err' : 'warn'}"></span><div class="li-main"><b>${comp.length} station documents to renew or file</b><div class="muted small">${compBad.length ? compBad.slice(0, 2).map((x) => esc(x.station.name + ': ' + x.label.toLowerCase().replace('kebs', 'KEBS').replace('epra', 'EPRA').replace('nema', 'NEMA'))).join(' · ') : 'Renewals due within 30 days'}</div></div><div class="li-side"><a class="btn sm" href="#/compliance?tab=attention">Review</a></div></li>`);
    const dorm = P.dormantList().filter((x) => !(x.f && x.f.status === 'open'));
    if (dorm.length) att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${dorm.length} riders have not swapped for 5 days</b><div class="muted small">Call them before anything else. Batteries are not locked automatically.</div></div><div class="li-side"><a class="btn sm" href="#/batteries">Follow up</a></div></li>`);
    const unpaid = d.invoices.filter((x) => x.status === 'issued');
    if (unpaid.length) att.push(`<li><span class="dot info"></span><div class="li-main"><b>${unpaid.length} fleet invoice${unpaid.length > 1 ? 's' : ''} unpaid</b><div class="muted small">${P.kes(P.sum(unpaid, (x) => x.due), true)} due</div></div><div class="li-side"><a class="btn sm" href="#/accounts">View</a></div></li>`);
    if (lowBat.length) att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${lowBat.length} batteries below ${d.settings.sohRetire}% health</b><div class="muted small">Take them out of service and retire</div></div><div class="li-side"><a class="btn sm" href="#/batteries?h=retire">Review</a></div></li>`);
    setTimeout(() => { const el = document.getElementById('miniMap'); if (el) P.makeMap(el, { zoom: 10, center: [-1.28, 36.86], onSelect: (id) => P.go('#/station/' + id) }); P.onLive = () => { const k = document.getElementById('liveKpis'); if (k) k.outerHTML = kpis(); }; P.cleanup.push(() => { P.onLive = null; }); });
    function kpis() {
      const tt = P.todayTotals(); const conns = D().chargers.flatMap((c) => c.connectors); const ch = conns.filter((k) => k.status === 'Charging' || k.status === 'Finishing').length; const sl = D().cabinets.flatMap((c) => c.slots); const rd = sl.filter((x) => P.slotState(x) === 'ready').length;
      const fl = conns.filter((k) => k.status === 'Faulted').length + sl.filter((x) => x.fault).length;
      return `<div class="kpis" id="liveKpis">${P.kpi('Revenue today', P.kes(tt.rev), 'VAT inclusive')}${P.kpi('Swaps today', P.n0(tt.swaps), `${D().cabinets.length} cabinets`)}${P.kpi('Energy delivered today', P.n0(tt.kwh) + ' kWh', `${tt.sessions} charging sessions`)}${P.kpi('Connectors in use', `${ch} / ${conns.length}`, P.pct(ch / conns.length * 100) + ' utilisation now')}${P.kpi('Charged batteries ready', String(rd), `${sl.filter((x) => P.slotState(x) === 'charging').length} charging · ${sl.length} cabinet slots`)}${P.kpi('Faults', String(fl), `${D().tickets.filter((x) => x.status !== 'Resolved').length} open tickets`, fl ? 'alert' : 'good')}</div>`;
    }
    return `${P.head('Network overview', `${esc(d.settings.name)} · ${d.stations.length} sites · ${P.dow(t)} ${P.dmy(t)}`, `<a class="btn" href="#/live">${P.icon('activity')}Live status</a><a class="btn primary" href="#/sessions">${P.icon('receipt')}Sessions and swaps</a>`)}
      ${kpis()}
      <div class="g-main">
        <div class="stack">
          ${P.card('Stations', '<div id="miniMap" class="map short"></div>', { sub: 'Green pins show charged batteries or free connectors', actions: `<span class="demo-tag">Simulated OCPP feed</span><a class="btn sm" href="#/stations">All stations${P.icon('arrow-right')}</a>` }).replace('class="card-body"', 'class="card-body flush"')}
          ${P.card('Revenue, last 14 days', chart, { sub: 'VAT inclusive, by stream' })}
        </div>
        <div class="stack">
          ${P.card('Needs attention', att.length ? `<ul class="list">${att.join('')}</ul>` : '<p class="muted" style="padding:14px 16px">All stations healthy.</p>').replace('class="card-body"', 'class="card-body flush"')}
          ${P.card('Recent swaps', `<ul class="list">${d.swaps.slice().sort((a, b) => b.t - a.t).slice(0, 6).map((s) => `<li><span class="dot ok"></span><div class="li-main"><b>${esc(P.st(s.stationId).name)}</b> · ${esc(P.rider(s.riderId).name)}<div class="muted small mono">${s.inSoc}% in → ${s.outSoc}% out · ${esc(s.outBatteryId)}</div></div><div class="li-side"><b>${P.kes(s.price)}</b><div class="small muted">${P.hm(s.t)}</div></div></li>`).join('')}</ul>`).replace('class="card-body"', 'class="card-body flush"')}
        </div>
      </div>`;
  });

  /* ---------------- live status ---------------- */
  function connTile(cp, k) {
    const ss = k.sessionId ? D().sessions.find((x) => x.id === k.sessionId) : null;
    return `<div class="conn ${k.status}"><div class="head"><b>${esc(cp.id)} · ${k.id}</b>${P.connBadge(k.status)}</div><div class="small muted">${esc(k.std)} · ${cp.kw} kW ${cp.kind}${k.error !== 'NoError' ? ` · <span class="neg">${esc(k.error)}</span>` : ''}</div>
      ${ss ? `<div class="small"><b>${P.n2(ss.kwh)} kWh</b> · SoC ${Math.round(ss.endSoc)}% · ${esc(P.rider(ss.riderId).name)}</div>${P.meter(ss.endSoc, 100, 'ok')}` : ''}
      <div class="row" style="gap:6px">${ss ? `<button class="btn sm" data-act="stopSess" data-id="${ss.id}">Remote stop</button>` : ''}${k.status === 'Available' ? `<button class="btn sm" data-act="remoteStart" data-id="${cp.id}:${k.id}">Remote start</button>` : ''}${k.status === 'Unavailable' ? `<button class="btn sm" data-act="remote" data-id="${cp.id}:Operative:${k.id}">Make available</button>` : k.status === 'Available' ? `<button class="btn sm ghost" data-act="remote" data-id="${cp.id}:Inoperative:${k.id}">Take offline</button>` : ''}${k.status === 'Faulted' ? `<button class="btn sm" data-act="remote" data-id="${cp.id}:Reset:${k.id}">Reset charger</button>` : ''}</div></div>`;
  }
  function slotGrid(cab) {
    return `<div class="slots">${cab.slots.map((sl) => { const st = P.slotState(sl); const b = sl.batteryId ? P.bat(sl.batteryId) : null; return `<div class="slot ${st}" title="Slot ${sl.n}"><b>Slot ${sl.n}</b>${st === 'fault' ? '<span>Fault</span>' : b ? `<span class="soc">${Math.round(b.soc)}%</span>${P.meter(b.soc, 100, st === 'ready' ? 'ok' : 'warn')}<span class="muted mono" style="font-size:10.5px">${esc(b.id.slice(4))}</span>` : '<span>Empty</span>'}</div>`; }).join('')}</div>`;
  }
  P.connTile = connTile; P.slotGrid = slotGrid;
  function logList(filter) { return `<ul class="log" tabindex="0" aria-label="OCPP messages">${D().ocpp.filter((l) => !filter || l.cp === filter).slice(0, 60).map((l) => `<li><span class="t">${P.hm(l.t)}:${String(new Date(l.t).getSeconds()).padStart(2, '0')}</span><span class="cp">${esc(l.cp)}</span><span class="${l.dir === 'out' ? 'out' : 'a'}">${l.dir === 'out' ? '→ ' : '← '}${esc(l.action)}</span>${l.info ? `<span class="i">${esc(l.info)}</span>` : ''}</li>`).join('')}</ul>`; }
  P.route('live', (args, q) => {
    const d = D(); const f = q.cp || '';
    setTimeout(() => { P.onLive = () => { if (document.getElementById('modal')) return; const a = document.getElementById('liveConns'); if (a) a.innerHTML = d.chargers.map((cp) => cp.connectors.map((k) => connTile(cp, k)).join('')).join(''); const c = document.getElementById('liveCabs'); if (c) c.innerHTML = cabsHtml(); const l = document.getElementById('liveLog'); if (l) l.innerHTML = logList(f); }; P.cleanup.push(() => { P.onLive = null; }); });
    function cabsHtml() { return d.cabinets.map((c) => `<div style="margin-bottom:16px"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${esc(P.st(c.stationId).name)} · ${esc(c.id)}</b><span class="small muted">${c.slots.filter((x) => P.slotState(x) === 'ready').length} ready · ${c.slots.filter((x) => P.slotState(x) === 'charging').length} charging · ${c.temp} °C</span></div>${slotGrid(c)}</div>`).join(''); }
    return `${P.head('Live status', 'Every connector and swap cabinet as the chargers report it, with the OCPP messages behind each change.', '<span class="demo-tag">Simulated OCPP 1.6J</span>')}
      <div class="g-main">
        <div class="stack">
          ${P.card('Charging connectors', `<div class="conns" id="liveConns">${d.chargers.map((cp) => cp.connectors.map((k) => connTile(cp, k)).join('')).join('')}</div>`, { sub: 'Statuses: Available, Preparing, Charging, Finishing, Reserved, Unavailable, Faulted' })}
          ${P.card('Swap cabinets', `<div id="liveCabs">${cabsHtml()}</div>`, { sub: `A battery is handed out only at ${d.settings.minSocOut}% or more` })}
        </div>
        ${P.card('OCPP messages', `<div class="row" style="padding:10px 14px;border-bottom:1px solid var(--line)"><select id="logF" aria-label="Filter by charge point"><option value="">All charge points and cabinets</option>${d.chargers.concat(d.cabinets).map((c) => `<option ${c.id === f ? 'selected' : ''}>${c.id}</option>`).join('')}</select></div><div id="liveLog">${logList(f)}</div>`, { sub: '← from the charger, → sent by the central system' }).replace('class="card-body"', 'class="card-body flush"')}
      </div>`;
  });
  P.onAfterRender(() => { const f = document.getElementById('logF'); if (f) f.onchange = () => P.go('#/live' + (f.value ? '?cp=' + f.value : '')); });
  P.action('stopSess', (id) => { const r = P.stopSession(id, 'Remote'); if (r.error) P.toast(r.error, 'err'); else { P.toast(`Stopped · ${P.n2(r.session.kwh)} kWh · ${P.kes(r.cost.total, true)}`); P.rerender(); } });
  P.action('remote', (key) => { const [id, cmd, conn] = key.split(':'); const r = P.remote(id, cmd, Number(conn)); if (r.error) P.toast(r.error, 'err'); else { P.toast({ Reset: 'Reset sent', Inoperative: 'Connector taken offline', Operative: 'Connector available', Unlock: 'Unlock sent' }[cmd] + ' · ' + id); P.rerender(); } });
  P.action('remoteStart', (key) => { const [id, conn] = key.split(':'); const cp = P.cp(id); const cars = D().riders.filter((x) => x.kind === 'car' && !D().sessions.some((s) => s.status === 'charging' && s.riderId === x.id)); P.modal({ title: `Remote start · ${id} connector ${conn}`, sub: P.priceNote(cp.kind), body: P.form([{ k: 'rider', label: 'Driver account', type: 'select', options: cars.map((x) => [x.id, `${x.name} · wallet ${P.kes(x.wallet)}`]), full: true }]) + '<p class="small muted" style="margin-top:10px">Used when a driver calls support and cannot start from the app or by SMS.</p>', actions: [{ label: 'Cancel' }, { label: 'Start session', kind: 'primary', onClick: (w) => { const r = P.startSession(id, Number(conn), P.readForm(w).rider); if (r.error) { P.toast(r.error, 'err'); return false; } P.toast('Session started'); P.rerender(); } }] }); });

  /* ---------------- stations ---------------- */
  P.route('stations', () => {
    const d = D(); const t = P.today(); const from = P.addDays(t, -29);
    const rows = d.stations.map((s) => { const a = P.stationAvail(s); const st = d.stats.filter((x) => x.stationId === s.id && x.date >= from); return Object.assign({ a, rev30: P.sum(st, (x) => x.swapRevenue + x.acRevenue + x.dcRevenue), swaps30: P.sum(st, (x) => x.swaps) }, s); });
    setTimeout(() => { const el = document.getElementById('stMap'); if (el) P.makeMap(el, { zoom: 10, center: [-1.28, 36.86], onSelect: (id) => P.go('#/station/' + id) }); });
    return `${P.head('Stations', `${d.stations.length} sites · ${d.cabinets.length} swap cabinets · ${d.chargers.length} chargers with ${d.chargers.reduce((a, c) => a + c.connectors.length, 0)} connectors`)}
      <section class="card" style="margin-bottom:16px"><div class="card-body flush"><div id="stMap" class="map short" style="border-radius:10px"></div></div></section>
      <section class="card">${P.table('stT', { rows, rowAct: 'openSt', search: ['name', 'area', (x) => P.host(x.hostId).name], exportName: 'Stations', cols: [
        { k: 'name', label: 'Station', fmt: (s) => `<span class="cell-main">${esc(s.name)}</span><div class="cell-sub">${esc(s.area)} · ${esc(s.hours)}</div>` },
        { k: 'host', label: 'Site host', val: (s) => P.host(s.hostId).name, fmt: (s) => esc(P.host(s.hostId).name) },
        { k: 'assets', label: 'Assets', val: (s) => s.slots + s.ac + s.dc, fmt: (s) => [s.slots ? `${s.slots}-slot cabinet` : '', s.ac ? `${s.ac} AC` : '', s.dc ? `${s.dc} DC` : ''].filter(Boolean).join(' · ') },
        { k: 'ready', label: 'Ready batteries', num: true, val: (s) => s.a.ready, fmt: (s) => (s.slots ? `<b class="${s.a.ready < 3 ? 'warn-t' : ''}">${s.a.ready}</b>` : '<span class="muted">—</span>') },
        { k: 'free', label: 'Free connectors', num: true, val: (s) => s.a.free, fmt: (s) => (s.a.conns.length ? `${s.a.free} / ${s.a.conns.length}` : '<span class="muted">—</span>') },
        { k: 'swaps30', label: 'Swaps, 30 days', num: true, fmt: (s) => P.n0(s.swaps30) }, { k: 'rev30', label: 'Revenue, 30 days', num: true, fmt: (s) => P.n0(s.rev30) },
        { k: 'state', label: 'Status', val: (s) => s.a.faulted, fmt: (s) => (s.a.faulted ? P.badge(`${s.a.faulted} fault${s.a.faulted > 1 ? 's' : ''}`, 'err') : P.badge('Online', 'ok')) }] })}</section>`;
  });
  P.action('openSt', (id) => P.go('#/station/' + id));
  P.navAlias.station = 'stations';
  P.route('station', (args, q) => {
    const d = D(); const s = P.st(args[0]); if (!s) return '<p>Station not found.</p>'; const h = P.host(s.hostId); const a = P.stationAvail(s); const tab = q.tab || 'assets'; const t = P.today();
    const head = `<div class="crumb"><a href="#/stations">Stations</a> / ${esc(s.name)}</div>${P.head(esc(s.name), `${esc(s.area)} · host ${esc(h.name)} · ${esc(s.hours)}`, `<a class="btn" href="#/live">${P.icon('activity')}Live status</a>`)}`;
    const tabs = P.tabs([['assets', 'Chargers and cabinet'], ['activity', 'Swaps and sessions'], ['host', 'Host agreement'], ['compliance', 'Compliance'], ['uptime', 'Uptime']], tab, `#/station/${s.id}?tab=`);
    let body = '';
    if (tab === 'assets') {
      setTimeout(() => { P.onLive = () => { if (document.getElementById('modal')) return; const x = document.getElementById('stAssets'); if (x) x.innerHTML = assets(); }; P.cleanup.push(() => { P.onLive = null; }); });
      const assets = () => `${a.cab ? P.card(`Swap cabinet ${esc(a.cab.id)}`, P.slotGrid(P.cab(a.cab.id)), { sub: `${esc(a.cab.model)} · firmware ${esc(a.cab.firmware)} · ${a.cab.temp} °C · last heartbeat ${P.ago(a.cab.heartbeat)}` }) : ''}
        ${d.chargers.filter((c) => c.stationId === s.id).map((cp) => P.card(`${esc(cp.id)}`, `<div class="conns">${cp.connectors.map((k) => P.connTile(cp, k)).join('')}</div>`, { sub: `${esc(cp.model)} · ${esc(cp.ocpp)} · firmware ${esc(cp.firmware)} · heartbeat ${P.ago(cp.heartbeat)}`, actions: `<button class="btn sm" data-act="remote" data-id="${cp.id}:Reset:1">Reset</button><button class="btn sm" data-act="remote" data-id="${cp.id}:Unlock:1">Unlock connector</button><a class="btn sm" href="#/live?cp=${cp.id}">OCPP log</a>` })).join('')}`;
      body = `<div class="kpis">${P.kpi('Charged batteries', s.slots ? String(a.ready) : '—', s.slots ? `${a.charging} charging · ${a.reserved} reserved` : 'No cabinet')}${P.kpi('Connectors free', a.conns.length ? `${a.free} / ${a.conns.length}` : '—')}${P.kpi('Revenue today', P.kes(((x) => x ? x.swapRevenue + x.acRevenue + x.dcRevenue : 0)(P.statDay(s.id, t))))}${P.kpi('Open faults', String(a.faulted), '', a.faulted ? 'alert' : 'good')}</div><div class="stack" id="stAssets">${assets()}</div>${a.cab ? `<div style="margin-top:16px">${P.thermalCard(a.cab.id)}</div>` : ''}`;
    } else if (tab === 'activity') {
      const sw = d.swaps.filter((x) => x.stationId === s.id); const se = d.sessions.filter((x) => x.stationId === s.id);
      body = (sw.length ? `<h2 style="margin-bottom:10px">Swaps</h2>${P.swapsTable('stSw', sw)}` : '') + (se.length ? `<h2 style="margin:18px 0 10px">Charging sessions</h2>${P.sessTable('stSe', se)}` : '');
    } else if (tab === 'host') {
      body = `<div class="grid2">${P.card('Agreement', P.dl([['Site host', esc(h.name)], ['Contact', `${esc(h.contact)} · <span class="mono">${esc(h.phone)}</span>`], ['Share of swap revenue', h.share.swap + '% of revenue excluding VAT'], ['Share of AC revenue', h.share.ac + '%'], ['Share of DC revenue', h.share.dc + '%'], ['Electricity', h.meter === 'host' ? "Host's meter, reimbursed at the e-mobility tariff" : "Operator's own meter"], ['Fixed rent', h.rentMonthly ? P.kes(h.rentMonthly) + ' a month' : 'None'], ['Paid by', h.payout === 'bank' ? 'Bank transfer · ' + esc(h.bank) : 'M-Pesa']]), { actions: `<button class="btn sm" data-act="editHost" data-id="${h.id}">Edit</button>` })}
        ${P.card('Settlements', `<ul class="list">${d.settlements.filter((x) => x.hostId === h.id).map((x) => `<li><div class="li-main"><a href="#/settlement/${x.id}"><b>${P.monthLabel(x.from.slice(0, 7))}</b></a><div class="small muted mono">${esc(x.no)}</div></div><div class="li-side"><b>${P.kes(x.payable)}</b><div class="small">${x.status === 'paid' ? 'Paid' : x.status === 'approved' ? 'Approved' : 'Draft'}</div></div></li>`).join('') || '<li class="muted">None yet</li>'}</ul>`).replace('class="card-body"', 'class="card-body flush"')}</div>`;
    } else if (tab === 'compliance') {
      const c = P.stComp(s);
      body = `<div class="kpis">${P.kpi('Documents in order', `${c.items.length - c.expired - c.due - c.missing} / ${c.items.length}`, '', c.ok ? 'good' : '')}${P.kpi('Expired', String(c.expired), '', c.expired ? 'alert' : 'good')}${P.kpi('Due in 30 days', String(c.due))}${P.kpi('Missing', String(c.missing), '', c.missing ? 'alert' : 'good')}</div>${P.card('Licences, certificates and type approvals', P.compTable(s), { sub: 'What the EPRA charging guidelines, the county and NEMA ask this site to hold' }).replace('class="card-body"', 'class="card-body flush"')}`;
    } else {
      const from = new Date(t.slice(0, 7) + '-01T00:00:00').getTime(); const to = Date.now();
      const list = d.chargers.filter((c) => c.stationId === s.id).map((c) => ({ id: c.id, label: c.id + ' (' + c.kind + ')' })).concat(a.cab ? [{ id: a.cab.id, label: a.cab.id + ' (cabinet)' }] : []);
      body = P.card('Uptime this month', `<div class="tbl-scroll"><table class="stackable"><thead><tr><th>Asset</th><th class="num">Downtime</th><th class="num">Uptime</th><th>Faults</th></tr></thead><tbody>${list.map((x) => { const u = CH.uptime(x.id, d.tickets, from, to); const n = d.tickets.filter((k) => k.assetId === x.id && k.t >= from).length; return `<tr><td data-label="Asset">${esc(x.label)}</td><td data-label="Downtime" class="num">${Math.floor(u.downMin / 60)} h ${u.downMin % 60} min</td><td data-label="Uptime" class="num"><b class="${u.pct < 97 ? 'neg' : ''}">${P.pct(u.pct, 2)}</b></td><td data-label="Faults">${n}</td></tr>`; }).join('')}</tbody></table></div><p class="small muted" style="margin-top:10px">Downtime runs from each fault until its ticket is resolved. Port uptime history and live status are kept as the EPRA charging guidelines ask.</p>`);
    }
    return head + tabs + body;
  });
  P.action('editHost', (id) => { const h = P.host(id); P.modal({ title: `Agreement · ${h.name}`, body: P.form([{ k: 'swap', label: 'Swap share (%)', type: 'number', min: 0, max: 50, value: h.share.swap, req: true }, { k: 'ac', label: 'AC share (%)', type: 'number', min: 0, max: 50, value: h.share.ac, req: true }, { k: 'dc', label: 'DC share (%)', type: 'number', min: 0, max: 50, value: h.share.dc, req: true }, { k: 'meter', label: 'Electricity', type: 'select', options: [['host', "Host's meter (reimbursed)"], ['operator', "Operator's meter"]], value: h.meter }, { k: 'rentMonthly', label: 'Fixed rent a month (KES)', type: 'number', min: 0, value: h.rentMonthly, req: true }]), actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; const f = P.readForm(w); h.share = { swap: f.swap, ac: f.ac, dc: f.dc }; h.meter = f.meter; h.rentMonthly = f.rentMonthly; P.log('Updated agreement with ' + h.name); P.save(); P.toast('Agreement saved. Draft settlements pick it up when recalculated.'); P.rerender(); } }] }); });
})();
