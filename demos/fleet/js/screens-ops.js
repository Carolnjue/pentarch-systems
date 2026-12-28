/* Pentarch Fleet: overview, collections, live map, trips and routes.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL; const D = () => P.D(); const esc = P.esc;

  /* ---------------- overview ---------------- */
  P.route('overview', () => {
    const d = D(); const t = P.today(); const y = P.addDays(t, -1);
    const todays = d.collections.filter((c) => c.date === t);
    const working = todays.filter((c) => c.worked);
    const mpesaToday = P.sum(working, (c) => c.mpesa);
    const yRows = d.collections.filter((c) => c.date === y && c.worked);
    const yRes = yRows.map((c) => FL.dayResult(c, P.veh(c.vehicleId), d.settings));
    const comp = P.complianceItems(); const expired = comp.filter((x) => x.st.k === 'expired'); const due = comp.filter((x) => x.st.k === 'due');
    const alertsNew = d.alerts.filter((a) => a.status === 'new');
    const fuelOpen = P.fuelFlags().filter((f) => !f.review);
    const declared = d.collections.filter((c) => c.status === 'declared');
    const hr = new Date().getHours(); const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    // 14-day chart
    const days = []; for (let i = 13; i >= 0; i--) days.push(P.addDays(t, -i));
    const byDay = days.map((dt) => d.collections.filter((c) => c.date === dt && c.worked));
    const chart = P.barChart({ labels: days.map((x) => P.dm(x)), series: [{ name: 'M-Pesa', color: 'var(--brand)', values: byDay.map((r) => P.sum(r, (c) => c.mpesa)) }, { name: 'Cash declared', color: 'var(--accent)', values: byDay.map((r) => P.sum(r, (c) => c.cash)) }], fmt: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)) });
    const att = [];
    expired.slice(0, 4).forEach((x) => att.push(`<li><span class="dot err"></span><div class="li-main"><b>${esc(x.who)}</b> · ${esc(x.label)} expired<div class="muted small">${x.kind === 'vehicle' && x.doc === 'insurance' && x.ref.status === 'active' ? 'Vehicle is on the road without valid insurance' : 'Expired on ' + P.dmy(x.expiry)}</div></div><div class="li-side"><a class="btn sm" href="${x.kind === 'vehicle' ? '#/vehicle/' + x.ref.id : '#/crew/' + x.ref.id}">Open</a></div></li>`));
    d.vehicles.filter((v) => P.vehPos(v).state === 'offline').forEach((v) => att.push(`<li><span class="dot err"></span><div class="li-main"><b>${esc(v.reg)}</b> tracker not sending data<div class="muted small">Last position ${P.hm(v.trackerLast)}. Check the speed limiter and tracker; NTSA flags limiters that stop transmitting.</div></div><div class="li-side"><a class="btn sm" href="#/map?v=${v.id}">View</a></div></li>`));
    P.hoursBreaches().forEach((x) => att.push(`<li><span class="dot err"></span><div class="li-main"><b>${esc(P.crewName(x.crewId))}</b> drove ${P.n1(x.hours)} hours on ${P.dm(x.date)}<div class="muted small">Over the 8-hour limit. Give the next leg to a relief driver.</div></div><div class="li-side"><a class="btn sm" href="#/crew?tab=hours&date=${x.date}">View</a></div></li>`));
    P.crashOpen().forEach((f) => att.push(`<li><span class="dot err"></span><div class="li-main"><b>${esc(P.veh(f.vehicleId).reg)}</b> accident not yet reported to NTSA<div class="muted small">${esc(f.ref)} · ${P.dm(f.date)} · the preliminary report is due within 24 hours</div></div><div class="li-side"><button class="btn sm" data-act="crashReport" data-id="${f.id}">Report</button></div></li>`));
    if (declared.length) att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${declared.length} collection${declared.length > 1 ? 's' : ''} to clear</b><div class="muted small">Cash declared by crews, waiting for the office</div></div><div class="li-side"><a class="btn sm" href="#/collections?date=${y}">Review</a></div></li>`);
    alertsNew.slice(0, 2).forEach((a) => { const v = P.veh(a.vehicleId); att.push(`<li><span class="dot err"></span><div class="li-main"><b>${esc(v.reg)}</b> at ${a.speed} km/h near ${esc(a.place)}<div class="muted small">${P.hm(a.t)} · ${esc(P.crewName(a.crewId))}</div></div><div class="li-side"><a class="btn sm" href="#/map">Act</a></div></li>`); });
    if (fuelOpen.length) att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${fuelOpen.length} fuel fill${fuelOpen.length > 1 ? 's' : ''} above the norm</b><div class="muted small">Check for siphoning or a wrong odometer reading</div></div><div class="li-side"><a class="btn sm" href="#/fuel?flag=1">Review</a></div></li>`);
    d.vehicles.filter((v) => FL.serviceStatus(v).k !== 'ok').slice(0, 2).forEach((v) => { const s = FL.serviceStatus(v); att.push(`<li><span class="dot ${s.k === 'overdue' ? 'err' : 'warn'}"></span><div class="li-main"><b>${esc(v.reg)}</b> service ${s.k === 'overdue' ? 'overdue by ' + P.n0(-s.left) + ' km' : 'due in ' + P.n0(s.left) + ' km'}</div><div class="li-side"><a class="btn sm" href="#/maintenance">Plan</a></div></li>`); });
    due.slice(0, 2).forEach((x) => att.push(`<li><span class="dot warn"></span><div class="li-main"><b>${esc(x.who)}</b> · ${esc(x.label)}<div class="muted small">${esc(x.st.label)}</div></div><div class="li-side"><a class="btn sm" href="#/compliance">Renew</a></div></li>`));
    const feed = d.till.filter((x) => P.iso(x.t) === t).sort((a, b) => b.t - a.t).slice(0, 7);
    setTimeout(() => {
      const el = document.getElementById('miniMap'); if (el) P.makeMap(el, { zoom: 10, center: [-1.25, 36.86] });
      P.onTill = (tx) => { const ul = document.getElementById('tillFeed'); if (!ul) return; ul.insertAdjacentHTML('afterbegin', tillLi(tx)); while (ul.children.length > 7) ul.lastElementChild.remove(); const k = document.getElementById('kMpesa'); if (k) k.textContent = P.kes(P.sum(D().collections.filter((c) => c.date === P.today()), (c) => c.mpesa)); };
      P.cleanup.push(() => { P.onTill = null; });
    });
    return `${P.head(`${greet}, Wanjiku`, `${esc(d.settings.name)} · ${P.dow(t)} ${P.dmy(t)}`, `<a class="btn" href="#/map">${P.icon('map')}Live map</a><a class="btn primary" href="#/collections">${P.icon('banknote')}Today's collections</a>`)}
      <div class="kpis">
        ${P.kpi('M-Pesa received today', `<span id="kMpesa">${P.kes(mpesaToday)}</span>`, `${working.length} vehicles working · live <span class="demo-tag">Demo till</span>`)}
        ${P.kpi('Yesterday, net after fuel', P.kes(P.sum(yRes, (r) => r.net)), `${yRows.length} vehicles · target ${P.kes(P.sum(yRows, (c) => P.veh(c.vehicleId).target))}`)}
        ${P.kpi('Shortfalls yesterday', P.kes(P.sum(yRes, (r) => r.shortfall)), `${yRes.filter((r) => r.shortfall > 0).length} vehicles below target`, P.sum(yRes, (r) => r.shortfall) ? 'alert' : '')}
        ${P.kpi('Documents expired', String(expired.length), `${due.length} more due in ${d.settings.docWarnDays} days`, expired.length ? 'alert' : 'good')}
        ${P.kpi('Speed alerts today', String(d.alerts.filter((a) => P.iso(a.t) === t).length), `${alertsNew.length} not yet handled`, alertsNew.length ? 'alert' : '')}
        ${P.kpi('Vehicles on the road', `${d.vehicles.filter((v) => v.status === 'active').length} / ${d.vehicles.length}`, `${d.vehicles.filter((v) => v.status === 'garage').length} in the garage`)}
      </div>
      <div class="g-main">
        <div class="stack">
          ${P.card('Live fleet', '<div id="miniMap" class="map short"></div>', { sub: 'Tracker positions on Nairobi routes', actions: `<span class="demo-tag">Simulated GPS</span><a class="btn sm" href="#/map">Open map${P.icon('arrow-right')}</a>`, cls: '' }).replace('class="card-body"', 'class="card-body flush"')}
          ${P.card('Collections, last 14 days', chart, { sub: 'M-Pesa on vehicle tills and cash declared by crews' })}
        </div>
        <div class="stack">
          ${P.card('Needs attention', att.length ? `<ul class="list">${att.join('')}</ul>` : '<p class="muted" style="padding:14px 16px">Nothing needs attention.</p>', { cls: '' }).replace('class="card-body"', 'class="card-body flush"')}
          ${P.card('Till payments', `<ul class="list" id="tillFeed">${feed.map(tillLi).join('')}</ul>`, { sub: 'Lipa na M-Pesa, one till per vehicle', actions: '<span class="demo-tag">Demo</span>' }).replace('class="card-body"', 'class="card-body flush"')}
        </div>
      </div>`;
  });
  function tillLi(tx) { const v = P.veh(tx.vehicleId); return `<li><span class="dot ok"></span><div class="li-main"><b>${P.kes(tx.amount)}</b> · ${esc(v.reg)}<div class="muted small mono">${esc(tx.code)} · ${P.mask(tx.phone)}</div></div><div class="li-side muted small">${P.hm(tx.t)}</div></li>`; }

  /* ---------------- collections ---------------- */
  P.route('collections', (args, q) => {
    const d = D(); const date = q.date || P.today(); const isToday = date === P.today();
    const rows = d.collections.filter((c) => c.date === date).map((c) => { const v = P.veh(c.vehicleId); return Object.assign({ v, r: FL.dayResult(c, v, d.settings) }, c); });
    const w = rows.filter((x) => x.worked);
    const tot = (f) => P.sum(w, f);
    const table = P.table('colT', {
      rows, search: [(x) => x.v.reg, (x) => P.crewName(x.driverId), (x) => P.routeOf(x.v.routeId).name], searchPh: 'Vehicle, crew or route', exportName: 'Collections ' + date,
      filters: [{ k: 'status', label: 'Status', options: [['open', 'Open'], ['declared', 'Declared'], ['cleared', 'Cleared'], ['off', 'Off duty']] }, { k: 'route', label: 'Route', get: (x) => x.v.routeId, options: d.routes.map((r) => [r.id, r.code + ' ' + r.name]) }],
      cols: [
        { k: 'reg', label: 'Vehicle', val: (x) => x.v.reg, fmt: (x) => `${P.vLink(x.v)}<div class="cell-sub">${esc(P.routeOf(x.v.routeId).code)} · ${x.v.payModel === 'target' ? 'Target' : 'Salaried crew'}</div>` },
        { k: 'crew', label: 'Driver', val: (x) => P.crewName(x.driverId), fmt: (x) => esc(P.crewName(x.driverId)) },
        { k: 'target', label: 'Target', num: true, val: (x) => x.r.target, fmt: (x) => (x.v.payModel === 'target' ? P.n0(x.v.target) : '<span class="muted">Wages</span>') },
        { k: 'mpesa', label: 'M-Pesa', num: true, val: (x) => x.mpesa, fmt: (x) => `${P.n0(x.mpesa)}<div class="cell-sub">${x.mpesaN} payments</div>` },
        { k: 'cash', label: 'Cash', num: true, val: (x) => x.cash, fmt: (x) => (x.status === 'open' && x.worked ? '<span class="muted">Not declared</span>' : P.n0(x.cash)) },
        { k: 'fuel', label: 'Fuel paid', num: true, val: (x) => x.r.fuel, fmt: (x) => P.n0(x.r.fuel) },
        { k: 'net', label: 'Net', num: true, val: (x) => x.r.net, fmt: (x) => `<b>${P.n0(x.r.net)}</b>` },
        { k: 'variance', label: 'Variance', num: true, val: (x) => x.r.variance, fmt: (x) => (!x.worked || x.status === 'open' ? '<span class="muted">—</span>' : `<span class="${x.r.variance < 0 ? 'neg' : 'pos'}">${x.r.variance > 0 ? '+' : ''}${P.n0(x.r.variance)}</span>${x.shortfallCharged ? '<div class="cell-sub">Charged to crew</div>' : ''}`) },
        { k: 'status', label: 'Status', fmt: (x) => P.statusBadge(x.status) },
        { k: 'act', label: 'Action', nosort: true, noexport: true, fmt: (x) => !x.worked ? '' : x.status === 'open' ? `<button class="btn sm primary" data-act="declare" data-id="${x.id}">Declare</button>` : x.status === 'declared' ? `<button class="btn sm primary" data-act="clearDay" data-id="${x.id}">Clear</button>` : `<button class="btn sm" data-act="tillList" data-id="${x.id}">Payments</button>` },
      ],
      foot: (rs) => { const ww = rs.filter((x) => x.worked); return `<tr><td data-label="Total">${ww.length} working</td><td></td><td class="num" data-label="Target">${P.n0(P.sum(ww, (x) => x.r.target))}</td><td class="num" data-label="M-Pesa">${P.n0(P.sum(ww, (x) => x.mpesa))}</td><td class="num" data-label="Cash">${P.n0(P.sum(ww, (x) => x.cash))}</td><td class="num" data-label="Fuel paid">${P.n0(P.sum(ww, (x) => x.r.fuel))}</td><td class="num" data-label="Net">${P.n0(P.sum(ww, (x) => x.r.net))}</td><td class="num" data-label="Variance">${P.n0(P.sum(ww.filter((x) => x.status !== 'open'), (x) => x.r.variance))}</td><td></td><td></td></tr>`; },
      pageSize: 30,
    });
    return `${P.head('Collections', `What each vehicle banked on ${P.dow(date)} ${P.dmy(date)}: M-Pesa on its till, cash declared by the crew, fuel paid from takings, and the result against target.`, `
        <a class="btn" href="#/collections?date=${P.addDays(date, -1)}" aria-label="Previous day">${P.icon('chevron-left')}</a>
        <input type="date" id="colDate" value="${date}" max="${P.today()}" aria-label="Date" style="width:auto">
        <a class="btn" href="#/collections?date=${P.addDays(date, 1)}" aria-label="Next day" ${isToday ? 'hidden' : ''}>${P.icon('chevron-right')}</a>
        ${isToday ? `<button class="btn" data-act="simTill">${P.icon('smartphone')}Simulate till payment</button>` : ''}`)}
      <div class="kpis">
        ${P.kpi('Working vehicles', String(w.length), `${rows.length - w.length} off duty or in the garage`)}
        ${P.kpi('Gross collected', P.kes(tot((x) => x.r.gross)), `M-Pesa ${P.pct(tot((x) => x.mpesa) / (tot((x) => x.r.gross) || 1) * 100)}`)}
        ${P.kpi('Fuel paid from takings', P.kes(tot((x) => x.r.fuel)))}
        ${P.kpi('Net after fuel', P.kes(tot((x) => x.r.net)), `Target ${P.kes(tot((x) => x.r.target))}`)}
        ${P.kpi('Shortfalls', P.kes(P.sum(w.filter((x) => x.status !== 'open'), (x) => x.r.shortfall)), `${w.filter((x) => x.status !== 'open' && x.r.shortfall > 0).length} vehicles below target`, w.some((x) => x.status !== 'open' && x.r.shortfall > 0) ? 'alert' : '')}
        ${P.kpi('M-Pesa till charges', P.kes(tot((x) => x.tillCharges), true), 'Free up to KES 500 a payment')}
      </div>
      ${isToday ? `<div class="note info" style="margin-bottom:14px">${P.icon('info')} Today's M-Pesa updates as passengers pay each vehicle's till. Crews declare cash and fuel when they finish; the office then clears the day. <span class="demo-tag">Demo till feed</span></div>` : ''}
      <section class="card">${table}</section>`;
  });
  P.onAfterRender((r) => { const i = document.getElementById('colDate'); if (i) i.onchange = () => P.go('#/collections?date=' + i.value); if (r.name === 'collections' && (r.q.date || P.today()) === P.today()) { P.onTill = () => { clearTimeout(P._colT); P._colT = setTimeout(() => { if (!document.getElementById('modal')) P.rerender(); }, 400); }; P.cleanup.push(() => { P.onTill = null; }); } });

  P.action('declare', (id) => {
    const c = D().collections.find((x) => x.id === id); const v = P.veh(c.vehicleId); const price = P.diesel(c.date);
    const lastFuel = D().fuel.filter((f) => f.vehicleId === v.id).sort((a, b) => b.t - a.t)[0];
    P.modal({
      title: `Declare day · ${v.reg}`, sub: `${P.dmy(c.date)} · ${esc(P.crewName(c.driverId))} · M-Pesa on till ${P.kes(c.mpesa)}`,
      body: P.form([
        { k: 'cash', label: 'Cash handed in (KES)', type: 'number', min: 0, value: c.cash || '', req: true },
        { k: 'trips', label: 'One-way trips', type: 'number', min: 0, value: c.trips, req: true },
        { k: 'litres', label: 'Diesel bought today (litres)', type: 'number', min: 0, step: 0.01, value: '', hint: `Pump price ${P.kes(price, true)} a litre` },
        { k: 'odo', label: 'Odometer at the fill (km)', type: 'number', min: 0, value: '', hint: lastFuel ? `Last fill at ${P.n0(lastFuel.odo)} km` : '' },
        { k: 'station', label: 'Station', type: 'select', options: ['Allsops service station', 'Ruiru bypass station', 'Mlolongo highway station', 'Langata Road station', 'Ngong Road station', 'Kariobangi North station'] },
        { k: 'receipt', label: 'Fuel receipt number', placeholder: 'ETR number' },
      ]) + `<div class="note" style="margin-top:12px" id="declPrev"></div>`,
      onOpen: (w) => { const upd = () => { const f = P.readForm(w); const fuel = (Number(f.litres) || 0) * price; const net = c.mpesa + (Number(f.cash) || 0) - fuel; w.querySelector('#declPrev').innerHTML = `Gross ${P.kes(c.mpesa + (Number(f.cash) || 0))} · fuel ${P.kes(fuel)} · net <b>${P.kes(net)}</b>${v.payModel === 'target' ? ` · target ${P.kes(v.target)} · <b class="${net - v.target < 0 ? 'neg' : 'pos'}">${net - v.target < 0 ? 'short ' + P.kes(v.target - net) : 'crew share ' + P.kes(net - v.target)}</b>` : ''}`; }; w.addEventListener('input', upd); upd(); },
      actions: [{ label: 'Cancel' }, { label: 'Save declaration', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w);
        if (f.litres) { if (!f.odo) { P.toast('Enter the odometer reading for the fuel fill', 'err'); return false; } if (lastFuel && f.odo <= lastFuel.odo) { P.toast('Odometer must be higher than the last fill', 'err'); return false; } }
        c.cash = f.cash; c.trips = f.trips; c.status = 'declared';
        if (f.litres) { const amount = P.round2(f.litres * price); const e = { id: P.uid('F'), date: c.date, t: Date.now(), vehicleId: v.id, litres: f.litres, price, amount, odo: f.odo, station: f.station, paidBy: v.ownerId ? 'Cash from collections' : 'SACCO fuel account', driverId: c.driverId, receipt: f.receipt || '', review: null }; D().fuel.push(e); if (v.ownerId) c.fuelCash = P.round2((c.fuelCash || 0) + amount); if (f.odo > v.odo) v.odo = f.odo; }
        P.log(`Declared ${v.reg} for ${c.date}: cash ${f.cash}`); P.save(); P.toast('Declaration saved'); P.rerender();
      } }],
    });
  });
  P.action('clearDay', (id) => {
    const c = D().collections.find((x) => x.id === id); const v = P.veh(c.vehicleId); const r = FL.dayResult(c, v, D().settings);
    P.modal({ title: `Clear day · ${v.reg}`, sub: P.dmy(c.date), body: `${P.dl([['M-Pesa', P.kes(c.mpesa)], ['Cash', P.kes(c.cash)], ['Fuel paid', P.kes(r.fuel)], ['Net', P.kes(r.net)], [v.payModel === 'target' ? 'Target' : 'Crew wages', P.kes(v.payModel === 'target' ? v.target : r.crewPay)], ['Owner share', P.kes(r.ownerShare)]])}
      ${r.shortfall > 0 ? `<div style="margin-top:12px">${P.field({ k: 'charge', type: 'checkbox', label: `Charge the shortfall of ${P.kes(r.shortfall)} to ${P.crewName(c.driverId)}`, value: true, full: true })}<div class="hint muted small">The owner is credited the full target; the driver repays the shortfall from future earnings.</div></div>` : r.crewPay > 0 && v.payModel === 'target' ? `<p class="small muted" style="margin-top:10px">Crew share above target: ${P.kes(r.crewPay)}, paid out from the till.</p>` : ''}`,
      actions: [{ label: 'Cancel' }, { label: 'Clear day', kind: 'primary', onClick: (w) => {
        const ch = w.querySelector('[name=charge]'); if (ch && ch.checked) { c.shortfallCharged = true; D().crewLedger.push({ id: P.uid('CL'), date: c.date, crewId: c.driverId, kind: 'shortfall', amount: r.shortfall, ref: v.reg + ' ' + c.date, settled: false }); }
        c.status = 'cleared'; P.log(`Cleared ${v.reg} for ${c.date}`); P.save(); P.toast(`${v.reg} cleared`); P.rerender();
      } }] });
  });
  P.action('tillList', (id) => {
    const c = D().collections.find((x) => x.id === id); const v = P.veh(c.vehicleId);
    const txs = D().till.filter((x) => x.vehicleId === v.id && P.iso(x.t) === c.date).sort((a, b) => b.t - a.t);
    P.modal({ title: `Till ${v.till} · ${v.reg}`, sub: `${P.dmy(c.date)} · ${c.mpesaN} payments · ${P.kes(c.mpesa)}`, wide: true,
      body: txs.length ? `<p class="small muted" style="margin-bottom:8px">Each payment is confirmed by M-Pesa to the system, not from the passenger's SMS. A reversal arrives later and is taken off the day's takings.</p><div class="tbl-scroll"><table class="stackable"><thead><tr><th>Time</th><th>M-Pesa code</th><th>Payer</th><th>Phone</th><th class="num">Amount</th><th class="num">Charge</th><th>Status</th></tr></thead><tbody>${txs.map((x) => `<tr><td data-label="Time">${P.hm(x.t)}</td><td data-label="Code" class="mono ${x.status === 'reversed' ? 'rev' : ''}">${esc(x.code)}</td><td data-label="Payer">${esc(x.name)}</td><td data-label="Phone" class="mono">${P.mask(x.phone)}</td><td data-label="Amount" class="num ${x.status === 'reversed' ? 'rev' : ''}">${P.n0(x.amount)}</td><td data-label="Charge" class="num">${x.status === 'reversed' ? '—' : P.n2(FL.tillCharge(x.amount))}</td><td data-label="Status">${x.status === 'reversed' ? P.badge('Reversed ' + P.hm(x.reversedAt), 'err') : P.role() === 'manager' ? `<button class="btn sm ghost" data-act="reverseTx" data-id="${x.id}">Record reversal</button>` : P.badge('Confirmed', 'ok')}</td></tr>`).join('')}</tbody></table></div>`
        : `<p class="muted">Payment-level detail is kept for today. For ${P.dmy(c.date)} the till statement shows ${c.mpesaN} payments totalling ${P.kes(c.mpesa)}.</p>`,
      actions: [{ label: 'Close' }] });
  });
  P.action('reverseTx', (id) => { const x = D().till.find((t) => t.id === id); const v = P.veh(x.vehicleId); P.confirm(`Record reversal of ${x.code}?`, `M-Pesa reversed ${P.kes(x.amount)} to the passenger. It is taken off ${esc(v.reg)}'s takings for ${P.dmy(P.iso(x.t))}.`, () => { const c = P.dayRec(v.id, P.iso(x.t)); x.status = 'reversed'; x.reversedAt = Date.now(); c.mpesa -= x.amount; c.mpesaN -= 1; c.tillCharges = P.round2(Math.max(0, c.tillCharges - FL.tillCharge(x.amount))); P.log('Reversal ' + x.code + ' on ' + v.reg); P.save(); P.toast('Reversal recorded'); P.closeModal(); P.rerender(); }, 'Record reversal', 'danger'); });
  P.action('simTill', () => {
    const t = P.today(); const vs = D().vehicles.filter((v) => (P.dayRec(v.id, t) || {}).worked);
    P.modal({ title: 'Simulate a till payment', sub: 'What the system receives from M-Pesa when a passenger pays a vehicle\'s till <span class="demo-tag">Demo</span>',
      body: P.form([{ k: 'v', label: 'Vehicle', type: 'select', options: vs.map((v) => [v.id, `${v.reg} · till ${v.till}`]) }, { k: 'amount', label: 'Amount (KES)', type: 'number', min: 10, value: 100, req: true }, { k: 'phone', label: 'Passenger phone', value: '0712 345 678' }]),
      actions: [{ label: 'Cancel' }, { label: 'Send payment', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; const f = P.readForm(w); const tx = P.recordTill(P.veh(f.v), f.amount, 'Passenger', f.phone.replace(/\D/g, '')); P.toast(`${tx.code} · ${P.kes(f.amount)} received on ${P.veh(f.v).reg}`); P.rerender(); } }] });
  });

  /* ---------------- live map ---------------- */
  P.route('map', (args, q) => {
    const d = D();
    setTimeout(() => {
      const el = document.getElementById('bigMap'); if (!el) return;
      const m = P.makeMap(el, { zoom: 10, center: [-1.22, 36.85], onSelect: (id) => showVeh(id) }); if (!m) return;
      const refresh = () => { const box = document.getElementById('vehList'); if (!box) return; const lim = D().settings.speedLimit; box.innerHTML = D().vehicles.map((v) => { const p = P.vehPos(v); return `<tr class="click" data-act="mapSel" data-id="${v.id}" tabindex="0"><td data-label="Vehicle"><b>${esc(v.reg)}</b><div class="cell-sub">${esc(P.routeOf(v.routeId).code)} · ${esc(p.place || '')}</div></td><td data-label="State">${p.state === 'offline' ? P.badge('No data', 'err') : p.state === 'moving' ? P.badge('Moving', 'ok') : p.state === 'stage' ? P.badge('At stage', 'info') : p.state === 'idle' ? P.badge('Stopped', 'warn') : P.badge(v.status === 'garage' ? 'Garage' : 'Parked')}</td><td class="num" data-label="Speed"><span class="${p.speed > lim ? 'neg strong' : ''}">${p.speed}</span> km/h</td></tr>`; }).join(''); };
      refresh(); const tm = setInterval(refresh, 2000); P.cleanup.push(() => clearInterval(tm));
      P._mapSel = (id) => { m && m.select(id); showVeh(id); };
      P.onAlerts = () => { const a = document.getElementById('alertBox'); if (a) a.innerHTML = alertList(); };
      P.cleanup.push(() => { P.onAlerts = null; });
      if (q.v) P._mapSel(q.v);
    });
    function showVeh(id) {
      const v = P.veh(id); const p = P.vehPos(v); const c = P.dayRec(v.id, P.today()); const box = document.getElementById('vehInfo'); if (!box) return;
      box.innerHTML = `<div class="row" style="justify-content:space-between"><div><h3>${esc(v.reg)}</h3><div class="muted small">${esc(v.model)} · ${esc(P.routeOf(v.routeId).name)}</div></div><a class="btn sm" href="#/vehicle/${v.id}">Vehicle${P.icon('arrow-right')}</a></div>
        <div style="margin-top:10px">${P.dl([['Speed', `${p.speed} km/h`], ['Near', esc(p.place || '—')], ['Driver', esc(P.crewName(v.driverId))], ['M-Pesa today', c ? P.kes(c.mpesa) : '—'], ['Trips today', c ? String(c.trips) : '—'], ['Till', v.till]])}</div>`;
    }
    return `${P.head('Live map', 'Where every vehicle is now, its speed against the ' + d.settings.speedLimit + ' km/h PSV limit, and alerts to act on.', `<span class="demo-tag">Simulated GPS tracker feed</span>`)}
      <div class="g-main">
        <section class="card"><div class="card-head"><div><h2>Fleet on the road</h2><div class="muted small">Red pins are over the limit; amber pins are loading or stopped with the engine on</div></div></div><div class="card-body flush"><div id="bigMap" class="map"></div></div></section>
        <div class="stack">
          ${P.card('Selected vehicle', '<div id="vehInfo" class="muted">Pick a vehicle on the map or in the list.</div>')}
          ${P.card('Speed alerts', `<div id="alertBox">${alertList()}</div>`, { sub: 'Raised when the tracker reports more than ' + d.settings.speedLimit + ' km/h' }).replace('class="card-body"', 'class="card-body flush"')}
          <section class="card"><div class="card-head"><h2>Vehicles</h2></div><div class="tbl-scroll" style="max-height:420px;overflow-y:auto"><table class="stackable"><thead><tr><th>Vehicle</th><th>State</th><th class="num">Speed</th></tr></thead><tbody id="vehList"></tbody></table></div></section>
        </div>
      </div>`;
  });
  function alertList() {
    const list = D().alerts.slice().sort((a, b) => b.t - a.t).slice(0, 8);
    if (!list.length) return '<p class="muted" style="padding:14px 16px">No speed alerts today.</p>';
    return `<ul class="list">${list.map((a) => { const v = P.veh(a.vehicleId); const fine = FL.speedingFine(a.speed, a.limit); return `<li><span class="dot ${a.status === 'new' ? 'err' : 'ok'}"></span><div class="li-main"><b>${esc(v.reg)}</b> · ${a.kind === 'hours' ? 'moving outside permitted hours' : a.speed + ' km/h'} near ${esc(a.place)}<div class="muted small">${P.dmyhm(a.t)} · ${esc(P.crewName(a.crewId))} · ${esc(fine.label)}</div>
      ${a.status === 'new' ? `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="alertWarn" data-id="${a.id}">Send warning SMS</button><button class="btn sm" data-act="alertFine" data-id="${a.id}">Record incident</button><button class="btn sm ghost" data-act="alertDismiss" data-id="${a.id}">Dismiss</button></div>` : `<div class="small muted">${{ warned: 'Warning sent', fined: 'Incident recorded', dismissed: 'Dismissed' }[a.status]}</div>`}</div></li>`; }).join('')}</ul>`;
  }
  P.action('mapSel', (id) => P._mapSel && P._mapSel(id));
  P.action('alertWarn', (id) => { const a = D().alerts.find((x) => x.id === id); const c = P.crewOf(a.crewId); a.status = 'warned'; D().fines.push({ id: P.uid('FN'), ref: 'INC-' + (2700 + D().fines.length), date: P.iso(a.t), vehicleId: a.vehicleId, crewId: a.crewId, type: 'Speeding (GPS)', offence: `GPS speed ${a.speed} km/h in an ${a.limit} km/h vehicle`, amount: 0, payer: 'driver', status: 'warning', location: a.place, notes: 'Warning SMS sent' }); P.log('Speed warning sent to ' + (c ? c.name : '')); P.save(); P.toast(`Warning SMS sent to ${c ? c.name : 'driver'} (${c ? P.mask(c.phone) : ''}) · demo`); if (P.onAlerts) P.onAlerts(); P.updateCounts(); });
  P.action('alertDismiss', (id) => { const a = D().alerts.find((x) => x.id === id); a.status = 'dismissed'; P.save(); if (P.onAlerts) P.onAlerts(); P.updateCounts(); });
  P.action('alertFine', (id) => { const a = D().alerts.find((x) => x.id === id); const f = FL.speedingFine(a.speed, a.limit); P.fineModal({ date: P.iso(a.t), vehicleId: a.vehicleId, crewId: a.crewId, type: 'Speeding (GPS)', offence: `GPS speed ${a.speed} km/h in an ${a.limit} km/h vehicle`, amount: 0, payer: 'driver', status: 'warning', location: a.place, notes: `Instant-fine band if stopped by police: ${f.label}${f.amount ? ' (' + P.kes(f.amount) + ')' : ''}` }, () => { a.status = 'fined'; P.save(); if (P.onAlerts) P.onAlerts(); P.updateCounts(); }); });

  /* ---------------- trips and routes ---------------- */
  P.route('trips', (args, q) => {
    const d = D(); const tab = q.tab || 'trips';
    const head = P.head('Trips and routes', 'Trips logged by crews and the tracker, and the routes the SACCO is licensed for.', tab === 'trips' ? `<button class="btn primary" data-act="newTrip">${P.icon('plus')}Record trip</button>` : '');
    const tabs = P.tabs([['trips', 'Trips, last 4 days'], ['routes', 'Routes']], tab, '#/trips?tab=');
    if (tab === 'routes') {
      return head + tabs + `<div class="grid2">${d.routes.map((r) => { const p = FL.prepRoute(r); const vs = d.vehicles.filter((v) => v.routeId === r.id); return P.card(`<span style="color:${r.color}">●</span> Route ${esc(r.code)} · ${esc(r.name)}`, `${P.dl([['Full fare', P.kes(r.fare)], ['Distance', P.n1(p.km) + ' km'], ['Running time', Math.round(p.min) + ' min'], ['Vehicles', String(vs.length)]])}<div class="small muted" style="margin-top:10px">Stages: ${r.path.map((x) => esc(x[2])).join(' · ')}</div>`, { actions: `<button class="btn sm" data-act="editFare" data-id="${r.id}">Edit fare</button>` }); }).join('')}</div>`;
    }
    const rows = d.trips.map((t) => Object.assign({ v: P.veh(t.vehicleId) }, t));
    return head + tabs + `<section class="card">${P.table('tripT', {
      rows, sort: 'dep', dir: -1, search: [(x) => x.v.reg, (x) => P.crewName(x.driverId)], exportName: 'Trips',
      filters: [{ k: 'date', label: 'Date', options: [...new Set(d.trips.map((t) => t.date))].sort().reverse().map((x) => [x, P.dmy(x)]) }, { k: 'routeId', label: 'Route', options: d.routes.map((r) => [r.id, r.code + ' ' + r.name]) }],
      cols: [
        { k: 'dep', label: 'Departed', val: (x) => x.dep, text: (x) => P.dmyhm(x.dep), fmt: (x) => `${P.dm(x.date)} <span class="mono">${P.hm(x.dep)}</span>` },
        { k: 'veh', label: 'Vehicle', val: (x) => x.v.reg, fmt: (x) => P.vLink(x.v) },
        { k: 'routeId', label: 'Route', val: (x) => P.routeOf(x.routeId).name, fmt: (x) => { const r = P.routeOf(x.routeId); const [a, b] = r.name.split(' – '); return `${esc(r.code)} · ${esc(x.dir === 'out' ? a + ' → ' + b : b + ' → ' + a)}`; } },
        { k: 'dur', label: 'Duration', num: true, val: (x) => Math.round((x.arr - x.dep) / 60000), fmt: (x) => Math.round((x.arr - x.dep) / 60000) + ' min' },
        { k: 'pax', label: 'Passengers', num: true },
        { k: 'km', label: 'km', num: true, fmt: (x) => P.n1(x.km) },
        { k: 'drv', label: 'Driver', val: (x) => P.crewName(x.driverId), fmt: (x) => esc(P.crewName(x.driverId)) + (x.driver2Id ? `<div class="cell-sub">and ${esc(P.crewName(x.driver2Id))}</div>` : '') },
        { k: 'man', label: 'Manifest', nosort: true, noexport: true, fmt: (x) => (x.manifest ? `<button class="btn sm" data-act="manifest" data-id="${x.id}">${x.manifest.length} passengers</button>` : '<span class="muted small">Commuter</span>') },
      ],
      foot: (rs) => `<tr><td data-label="Trips">${rs.length} trips</td><td></td><td></td><td></td><td class="num" data-label="Passengers">${P.n0(P.sum(rs, (x) => x.pax))}</td><td class="num" data-label="km">${P.n0(P.sum(rs, (x) => x.km))}</td><td></td></tr>`,
    })}</section>`;
  });
  P.action('newTrip', (vid) => {
    const t = P.today(); const vs = D().vehicles.filter((v) => v.status === 'active');
    const nowHm = P.hm(Date.now());
    P.modal({ title: 'Record trip', body: P.form([
      { k: 'v', label: 'Vehicle', type: 'select', options: vs.map((v) => [v.id, `${v.reg} · ${P.routeOf(v.routeId).name}`]), value: vid }, { k: 'dir', label: 'Direction', type: 'select', options: [['out', 'From CBD'], ['in', 'To CBD']] },
      { k: 'dep', label: 'Departed', type: 'time', value: P.hm(Date.now() - 70 * 60000), req: true }, { k: 'arr', label: 'Arrived', type: 'time', value: nowHm, req: true },
      { k: 'pax', label: 'Passengers', type: 'number', min: 0, max: 60, value: 14, req: true }]),
      actions: [{ label: 'Cancel' }, { label: 'Save trip', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w); const v = P.veh(f.v); const dep = new Date(t + 'T' + f.dep + ':00').getTime(); const arr = new Date(t + 'T' + f.arr + ':00').getTime();
        if (arr <= dep) { P.toast('Arrival must be after departure', 'err'); return false; }
        const km = P.round2(FL.prepRoute(P.routeOf(v.routeId)).km);
        D().trips.push({ id: P.uid('T'), date: t, vehicleId: v.id, routeId: v.routeId, dir: f.dir, dep, arr, pax: f.pax, km, driverId: v.driverId });
        const c = P.dayRec(v.id, t); if (c) { c.trips += 1; c.pax += f.pax; c.km += Math.round(km); }
        v.odo += Math.round(km); P.log('Trip recorded for ' + v.reg); P.save(); P.toast('Trip saved'); P.rerender();
      } }] });
  });
  P.manifestHtml = (t) => { const v = P.veh(t.vehicleId); const r = P.routeOf(t.routeId); return `<div class="doc-head"><div><h1>Passenger manifest</h1><div>${esc(D().settings.name)}</div></div><div class="right"><b>${esc(v.reg)}</b><br>${esc(r.name)}, ${t.dir === 'out' ? 'outbound' : 'return'}<br>Departs ${P.dmyhm(t.dep)}</div></div>
      <p>Drivers: ${esc(P.crewName(t.driverId))}${t.driver2Id ? ' and ' + esc(P.crewName(t.driver2Id)) : ' <b class="neg">(second driver required)</b>'} · ${t.manifest.length} of ${v.seats} seats · Fares: passenger transport, VAT Exempt</p>
      <table class="st-table"><thead><tr><th>Seat</th><th>Name</th><th>Phone</th><th>Boards</th><th>Alights</th><th>Ticket</th><th>Paid</th></tr></thead><tbody>${t.manifest.map((m) => `<tr><td>${m.seat}</td><td>${esc(m.name)}</td><td class="mono">${P.mask(m.phone)}</td><td>${esc(m.from)}</td><td>${esc(m.to)}</td><td class="mono">${esc(m.ticket)}</td><td class="small">${esc(m.paid)}</td></tr>`).join('')}</tbody></table>
      <p class="small" style="margin-top:10px">Kept for ${D().settings.bookingRetentionMonths} months after travel, then deleted. Phone numbers are shown masked.</p>`; };
  P.action('manifest', (id) => { const t = D().trips.find((x) => x.id === id); const v = P.veh(t.vehicleId);
    P.modal({ title: `Manifest · ${v.reg}`, sub: `${P.dmyhm(t.dep)} · ${t.manifest.length} of ${v.seats} seats`, wide: true, body: `<div class="statement">${P.manifestHtml(t)}</div>`,
      actions: [{ label: 'Close' }, { label: 'Print', icon: 'printer', onClick: () => { P.print(P.manifestHtml(t), 'Manifest ' + v.reg); } }].concat(t.manifest.length < v.seats ? [{ label: 'Add passenger', kind: 'primary', onClick: () => { setTimeout(() => {
        const free = Array.from({ length: v.seats }, (_, i) => i + 1).filter((n) => !t.manifest.some((m) => m.seat === n));
        P.modal({ title: 'Add passenger', body: P.form([{ k: 'seat', label: 'Seat', type: 'select', options: free.map((n) => [n, 'Seat ' + n]) }, { k: 'name', label: 'Name', req: true }, { k: 'phone', label: 'Phone', req: true }, { k: 'from', label: 'Boards at', value: t.dir === 'out' ? 'Nairobi' : 'Nakuru' }, { k: 'to', label: 'Alights at', value: t.dir === 'out' ? 'Nakuru' : 'Nairobi' }, { k: 'paid', label: 'Paid by', type: 'select', options: ['M-Pesa', 'Cash'] }]) + '<p class="small muted" style="margin-top:8px">Only what the manifest needs is collected: no ID number is stored.</p>',
          actions: [{ label: 'Cancel' }, { label: 'Add', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; const f = P.readForm(w); if (!/^0[17]\d{8}$/.test(f.phone.replace(/\s/g, ''))) { P.toast('Enter a Kenyan mobile number', 'err'); return false; } t.manifest.push({ seat: Number(f.seat), name: f.name, phone: f.phone.replace(/\s/g, ''), from: f.from, to: f.to, ticket: 'TK' + Date.now().toString(36).toUpperCase().slice(-8), paid: f.paid === 'M-Pesa' ? 'M-Pesa ' + P.mpesaCode() : 'Cash' }); t.manifest.sort((a, b) => a.seat - b.seat); P.save(); P.toast('Passenger added to seat ' + f.seat); setTimeout(() => P.actionRun('manifest', id), 50); } }] }); }, 50); } }] : []) }); });
  P.action('editFare', (id) => { const r = P.routeOf(id); P.modal({ title: `Fare · route ${r.code}`, body: P.form([{ k: 'fare', label: 'Full fare (KES)', type: 'number', min: 10, value: r.fare, req: true }]), actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; r.fare = P.readForm(w).fare; P.log('Fare changed on ' + r.code); P.save(); P.toast('Fare updated'); P.rerender(); } }] }); });
})();
