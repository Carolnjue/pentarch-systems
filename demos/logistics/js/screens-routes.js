/* Pentarch Courier — route planner (stop optimisation) and zones with surge pricing.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const { $, $$, esc, icon, kes, num } = PC; const D = () => PC.DB.data;

  /* road minutes and km for visiting nodes in order from a start node */
  PC.runCost = function (start, nodes, mode) { let cur = start, min = 0, km = 0; const legs = []; nodes.forEach((n) => { const r = PC.eng.roadRoute(cur, n, mode); min += r.minutes; km += r.km; legs.push({ from: cur, to: n, minutes: r.minutes, km: r.km, coords: r.coords, cum: min }); cur = n; }); return { min, km, legs }; };
  PC.deliveryRun = (r) => r.jobs.filter((j) => j.type === 'deliver').map((j) => ({ j, p: PC.parcel(j.parcelId) })).filter((x) => x.p && ['hub', 'transit', 'out'].includes(x.p.status));
  const numPin = (n, cls = '') => L.divIcon({ className: '', html: `<div class="stop-pin ${cls}">${n}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });

  PC.route('routes', { title: 'Route planner', render(main) {
    const st = { rider: PC.current.params[0] || null, show: 'opt' };
    main.innerHTML = PC.pageHead('Route planner', 'Delivery runs are re-ordered by real road time with nearest-neighbour then 2-opt (Pentarch Route Engine). Hold a run to review it before the rider leaves.', `<button class="btn" id="rpDemo">${icon('package-plus')}Build a test run (8 drops)</button>`) +
      `<div class="layout-2b" style="grid-template-columns:340px minmax(0,1fr)"><div class="card"><header><h3>Runs</h3><span class="sub">riders with delivery stops</span></header><div class="fleet-list" id="rpList"></div></div><div class="stack" id="rpMain"></div></div>`;
    let map = null;
    const list = () => {
      const rs = D().riders.map((r) => ({ r, run: PC.deliveryRun(r) })).filter((x) => x.run.length).sort((a, b) => b.run.length - a.run.length);
      if (!st.rider && rs.length) st.rider = rs[0].r.id;
      $('#rpList', main).innerHTML = rs.map(({ r, run }) => `<div class="it ${st.rider === r.id ? 'sel' : ''}" data-r="${r.id}">${icon(r.mode === 'bike' ? 'bike' : 'truck', 'v')}<div class="meta"><div><b>${esc(r.name)}</b></div><div class="small muted">${run.length} stop${run.length > 1 ? 's' : ''} · ${esc(PC.nodeName(r.branchId))}${r.hold ? ' · <b style="color:var(--warn)">held for planning</b>' : PC.tripOf(r.id) ? ' · on the road' : ''}</div></div></div>`).join('') || '<div class="empty-state"><p>No rider has delivery stops right now. Build a test run to see the optimiser.</p></div>';
      $$('#rpList [data-r]', main).forEach((el) => (el.onclick = () => { st.rider = el.dataset.r; draw(); }));
    };
    const draw = () => {
      list(); const m = $('#rpMain', main); const r = st.rider && PC.rider(st.rider);
      if (!r) { m.innerHTML = '<div class="card"><div class="pad muted">Choose a run.</div></div>'; return; }
      const run = PC.deliveryRun(r); if (!run.length) { m.innerHTML = `<div class="card"><div class="pad"><b>${esc(r.name)}</b> has no delivery stops.</div></div>`; return; }
      const started = run.filter((x) => x.p.status === 'out' && PC.tripOf(r.id) && PC.tripOf(r.id).parcels.includes(x.p.id));
      const start = started.length ? PC.tripOf(r.id).to : PC.riderNodeNow(r) === r.branchId ? r.branchId : run[0].p.hubId || r.branchId;
      const todo = run.filter((x) => !started.includes(x));
      const booked = todo.slice().sort((a, b) => a.p.createdAt - b.p.createdAt);
      const current = todo; // the order the rider will follow now
      const seq = PC.eng.sequence(start, booked.map((x) => x.p.to), r.mode);
      const optimised = []; const pool = booked.slice(); seq.order.forEach((n) => { const i = pool.findIndex((x) => x.p.to === n); if (i > -1) optimised.push(pool.splice(i, 1)[0]); });
      const cB = PC.runCost(start, booked.map((x) => x.p.to), r.mode), cO = PC.runCost(start, optimised.map((x) => x.p.to), r.mode), cC = PC.runCost(start, current.map((x) => x.p.to), r.mode);
      const isOpt = current.map((x) => x.p.id).join() === optimised.map((x) => x.p.id).join();
      const saveMin = cB.min - cO.min, saveKm = cB.km - cO.km;
      const stops = (arr, cost, cls) => `<ol class="stops ${cls}">${arr.map((x, i) => { const late = Date.now() + cost.legs[i].cum * 60e3 > x.p.dueAt; return `<li><span class="stop-n ${cls}">${i + 1}</span><div class="meta"><div><b>${esc(PC.areaName(x.p.to))}</b> · ${esc(x.p.receiver.name)}</div><div class="small muted"><span class="mono">${x.p.waybill}</span> · +${Math.round(cost.legs[i].minutes)} min, ${cost.legs[i].km.toFixed(1)} km${x.p.service === 'express' ? ' · <span class="badge express">Express</span>' : ''}${late ? ' · <span style="color:var(--err)">misses promise</span>' : ''}</div></div><span class="mono small">${PC.fmtTime(Date.now() + cost.legs[i].cum * 60e3)}</span></li>`; }).join('')}</ol>`;
      m.innerHTML = `<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:0"><div class="kpi"><div class="l">Stops</div><div class="v">${todo.length}</div><div class="d">${started.length ? started.length + ' already under way' : 'from ' + esc(PC.nodeName(start))}</div></div><div class="kpi"><div class="l">As booked</div><div class="v">${Math.round(cB.min)} min</div><div class="d">${cB.km.toFixed(1)} km by road</div></div><div class="kpi"><div class="l">Optimised</div><div class="v" style="color:var(--ok)">${Math.round(cO.min)} min</div><div class="d">${cO.km.toFixed(1)} km by road</div></div><div class="kpi"><div class="l">Saving</div><div class="v">${saveMin > 0.5 ? Math.round(saveMin) + ' min' : '—'}</div><div class="d">${saveKm > 0.05 ? saveKm.toFixed(1) + ' km less · ' + Math.round((saveMin / Math.max(1, cB.min)) * 100) + '% faster' : 'booking order is already best'}</div></div></div>
        <div class="card"><header><h3>${esc(r.name)} · ${r.mode === 'bike' ? 'Motorbike' : 'Van'} ${esc(r.plate)}</h3><span class="sp"></span><div class="seg" id="rpShow"><button data-s="opt">Optimised</button><button data-s="booked">As booked</button></div>${r.hold ? `<button class="btn sm primary" id="rpGo">${icon('send')}Dispatch run</button>` : ''}${!isOpt ? `<button class="btn sm ${r.hold ? '' : 'primary'}" id="rpApply">${icon('route')}Apply optimised order</button>` : '<span class="badge ok">Rider is on the optimised order</span>'}</header><div class="pad" style="padding:0"><div class="map" id="rpMap" style="height:380px;border:0;border-radius:0"></div></div></div>
        <div class="grid2"><div class="card"><header><h3>As booked</h3><span class="sub">by booking time</span></header><div class="pad">${stops(booked, cB, 'b')}</div></div><div class="card"><header><h3>Optimised</h3><span class="sub">by road time</span></header><div class="pad">${stops(optimised, cO, 'o')}</div></div></div>`;
      $$('#rpShow button', m).forEach((b) => { b.classList.toggle('on', b.dataset.s === st.show); b.onclick = () => { st.show = b.dataset.s; draw(); }; });
      const ap = $('#rpApply', m); if (ap) ap.onclick = () => { const ids = optimised.map((x) => x.p.id); const rest = r.jobs.filter((j) => !(j.type === 'deliver' && ids.includes(j.parcelId))); const ordered = ids.map((id) => r.jobs.find((j) => j.parcelId === id && j.type === 'deliver')); r.jobs = rest.filter((j) => j.type === 'pickup').concat(ordered, rest.filter((j) => j.type !== 'pickup')); r.planLocked = true; PC.DB.save(); PC.toast(`Run re-ordered · ${Math.max(0, Math.round(saveMin))} min shorter · rider app updated`); draw(); };
      const go = $('#rpGo', m); if (go) go.onclick = () => { r.hold = false; PC.DB.save(); PC.toast(r.name.split(' ')[0] + ' is on the way'); draw(); };
      if (map) map.map.remove();
      map = PC.makeMap($('#rpMap', m), { fleet: false, hubs: true, zoom: 12 });
      const arr = st.show === 'opt' ? optimised : booked; const cost = st.show === 'opt' ? cO : cB;
      const pts = [PC.nodePt(start)];
      cost.legs.forEach((lg, i) => { L.polyline(lg.coords, { color: st.show === 'opt' ? '#18794e' : '#8a8d94', weight: 4, opacity: 0.85, dashArray: st.show === 'opt' ? null : '6 6' }).addTo(map.layer.route); const pt = PC.nodePt(lg.to); pts.push(pt); L.marker(pt, { icon: numPin(i + 1, st.show === 'opt' ? 'o' : 'b'), zIndexOffset: 800 }).bindTooltip(esc(PC.areaName(arr[i].p.to) + ' · ' + arr[i].p.receiver.name), { className: 'vt', direction: 'top', offset: [0, -12] }).addTo(map.layer.drops); });
      map.fit(pts);
    };
    $('#rpDemo', main).onclick = () => {
      const d = D(); const r = d.riders.find((x) => x.id === 'R-09') || d.riders.find((x) => x.mode === 'van'); const acc = d.accounts.find((a) => a.id === 'AC-JIKO'); const areas = ['kitengela', 'southb', 'embakasi', 'langata', 'syokimau', 'southc', 'donholm', 'rongai'];
      r.hold = true; r.node = 'H-IND'; r.online = true;
      const N = PC.SAMPLE_NAMES; const shuffled = areas.slice().sort(() => Math.random() - 0.5);
      shuffled.forEach((a, i) => { const p = PC.createBooking({ accountId: acc.id, sender: { name: acc.name, contact: acc.contact, phone: acc.phone, area: acc.area, address: acc.street }, receiver: { name: N.GIVEN[(i * 5) % N.GIVEN.length] + ' ' + N.FIRST[(i * 7) % N.FIRST.length], phone: '+2547' + String(20000000 + i * 1234567).slice(0, 8), area: a, address: PC.STREETS[a][0] }, weightKg: 6 + i, dims: { l: 60, w: 40, h: 40 }, service: 'sameday', codAmount: i % 2 ? 4500 + i * 500 : 0, contents: 'Home appliance', channel: 'Business portal' }); PC.event(p, 'picked', 'Collected in a morning batch', p.from); PC.event(p, 'hub', 'Received at Industrial Area sort centre', 'H-IND'); PC.event(p, 'transit', 'Sorted for delivery route', 'H-IND'); p.hubId = 'H-IND'; p.ready = true; p.readyAt = Date.now(); p.deliveryRiderId = r.id; p.pickupRiderId = r.id; r.jobs.push({ type: 'deliver', parcelId: p.id, at: Date.now() - (8 - i) * 60e3 }); p.createdAt = Date.now() - (8 - i) * 6 * 60e3; });
      PC.DB.save(); st.rider = r.id; PC.toast(`8 drops loaded on ${r.name}'s van and held for planning`); draw();
    };
    draw(); PC.live(() => { if (!$('.modal-back')) list(); }, 1500); PC.cleanup.push(() => map && map.map.remove());
  } });

  /* ================= ZONES & SURGE ================= */
  PC.route('zones', { title: 'Zones and surge', render(main) {
    const d = D(); const sg = d.rates.surge;
    main.innerHTML = PC.pageHead('Zones and surge pricing', 'Customers see the surge line on every quote, booking and invoice. Rules apply by zone, day and time, and the cap stops runaway prices.', `<label class="check" style="margin-right:8px"><input type="checkbox" id="zRain" ${sg.rain.on ? 'checked' : ''}>Heavy rain surge × <input type="number" id="zRainM" step="0.05" min="1" max="2" value="${sg.rain.mult}" style="width:70px;height:30px;margin-left:4px"></label><button class="btn primary" id="zSave">${icon('check')}Save rules</button>`) +
      `<div class="layout-2"><div class="stack"><div class="map" id="zMap" style="height:460px"></div><div class="card"><header><h3>Surge rules</h3><span class="sub">The highest matching rule applies, then rain, capped at × <input type="number" id="zCap" step="0.05" min="1" max="3" value="${sg.cap}" style="width:70px;height:28px"></span><span class="sp"></span><button class="btn sm" id="zAdd">${icon('plus')}Add rule</button></header><div class="table-wrap"><table class="tbl" id="zT"><thead><tr><th>On</th><th>Name</th><th>Zones</th><th>Days</th><th>From</th><th>To</th><th class="num">×</th><th></th></tr></thead><tbody></tbody></table></div></div></div>
      <div class="stack"><div class="card"><header><h3>Right now</h3><span class="sub" id="zNowT"></span></header><div class="pad" id="zNow"></div></div><div class="card"><header><h3>Surge in the last 30 days</h3></header><div class="pad" id="zHist"></div></div></div></div>`;
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; const ZC = { CBD: '#15171c', West: '#1d5fa8', East: '#d9480f', South: '#18794e' };
    const rows = () => { $('#zT tbody', main).innerHTML = sg.rules.map((r, i) => `<tr><td data-label="On"><input type="checkbox" data-f="on" data-i="${i}" ${r.on ? 'checked' : ''}></td><td data-label="Name"><input data-f="name" data-i="${i}" value="${esc(r.name)}"></td><td data-label="Zones"><div class="chips">${['CBD', 'West', 'East', 'South'].map((z) => `<label class="check small"><input type="checkbox" data-z="${z}" data-i="${i}" ${r.zones.includes(z) ? 'checked' : ''}>${z}</label>`).join('')}</div></td><td data-label="Days"><div class="chips">${DAYS.map((x, k) => `<label class="check small"><input type="checkbox" data-d="${k}" data-i="${i}" ${r.days.includes(k) ? 'checked' : ''}>${x.slice(0, 2)}</label>`).join('')}</div></td><td data-label="From"><input type="time" data-f="from" data-i="${i}" value="${r.from}"></td><td data-label="To"><input type="time" data-f="to" data-i="${i}" value="${r.to}"></td><td data-label="×" class="num"><input type="number" step="0.05" min="1" max="3" data-f="mult" data-i="${i}" value="${r.mult}" style="width:72px;text-align:right"></td><td><button class="icon-btn" data-del="${i}" aria-label="Delete rule">${icon('trash-2')}</button></td></tr>`).join(''); bind(); };
    const bind = () => {
      $$('#zT [data-f]', main).forEach((el) => (el.onchange = () => { const r = sg.rules[el.dataset.i]; const f = el.dataset.f; r[f] = f === 'on' ? el.checked : f === 'mult' ? Number(el.value) : el.value; now(); }));
      $$('#zT [data-z]', main).forEach((el) => (el.onchange = () => { const r = sg.rules[el.dataset.i]; r.zones = el.checked ? [...new Set(r.zones.concat(el.dataset.z))] : r.zones.filter((z) => z !== el.dataset.z); now(); }));
      $$('#zT [data-d]', main).forEach((el) => (el.onchange = () => { const r = sg.rules[el.dataset.i]; const k = Number(el.dataset.d); r.days = el.checked ? [...new Set(r.days.concat(k))] : r.days.filter((x) => x !== k); now(); }));
      $$('#zT [data-del]', main).forEach((b) => (b.onclick = () => { sg.rules.splice(Number(b.dataset.del), 1); rows(); now(); }));
    };
    let map; const marks = [];
    const now = () => {
      sg.rain.on = $('#zRain', main).checked; sg.rain.mult = Number($('#zRainM', main).value) || 1; sg.cap = Number($('#zCap', main).value) || 1.5;
      const zs = ['CBD', 'West', 'East', 'South'].map((z) => { const a = Object.keys(PC.AREAS).find((x) => PC.AREAS[x][3] === z) || 'kilimani'; const s = PC.surgeFor(a, a); return [z, s]; });
      $('#zNowT', main).textContent = PC.fmtWhen(Date.now());
      $('#zNow', main).innerHTML = zs.map(([z, s]) => `<div class="row" style="margin-bottom:8px"><span class="zone-dot" style="background:${ZC[z]}"></span><b style="min-width:60px">${z}</b>${s ? `<span class="badge cod">× ${s.multiplier.toFixed(2)}</span><span class="small muted">${esc(s.reasons.join(', '))}</span>` : '<span class="badge ok">Normal price</span>'}</div>`).join('') + `<div class="small muted" style="margin-top:8px">Example, Westlands → Embakasi, 3 kg same day: <b>${kes(PC.quote({ from: 'westlands', to: 'embakasi', parcel: { weightKg: 3 }, service: 'sameday' }).total)}</b></div>`;
      marks.forEach((mk) => { const s = PC.surgeFor(mk.a, mk.a); mk.c.setStyle({ fillOpacity: s ? 0.55 : 0.18, weight: s ? 3 : 1 }); mk.c.setTooltipContent(`${PC.areaName(mk.a)} · ${PC.AREAS[mk.a][3]}${s ? ' · × ' + s.multiplier.toFixed(2) : ''}`); });
    };
    map = PC.makeMap($('#zMap', main), { fleet: false, hubs: true, zoom: 11 });
    Object.entries(PC.AREAS).forEach(([id, a]) => { const c = L.circle([a[1], a[2]], { radius: 1500, color: ZC[a[3]], fillColor: ZC[a[3]], fillOpacity: 0.2, weight: 1 }).bindTooltip('', { className: 'vt', sticky: true }).addTo(map.layer.route); marks.push({ a: id, c }); });
    PC.cleanup.push(() => map.map.remove());
    const hist = d.parcels.filter((p) => p.createdAt > Date.now() - 30 * 864e5 && p.price.lines.some((l) => l.key === 'surge'));
    $('#zHist', main).innerHTML = `<dl class="kv"><dt>Surged bookings</dt><dd>${hist.length} of ${d.parcels.filter((p) => p.createdAt > Date.now() - 30 * 864e5).length}</dd><dt>Surge revenue</dt><dd>${kes(hist.reduce((s, p) => s + p.price.lines.find((l) => l.key === 'surge').amount, 0))} excl. VAT</dd><dt>Busiest rule</dt><dd>${(() => { const c = {}; hist.forEach((p) => { const n = p.price.lines.find((l) => l.key === 'surge').label.split(' · ')[1]; c[n] = (c[n] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return top ? esc(top[0]) + ' (' + top[1] + ')' : '—'; })()}</dd></dl><p class="small muted" style="margin-top:8px">Business accounts see surge on the line item. Turn it off for an account by giving them a fixed contract rate.</p>`;
    $('#zRain', main).onchange = now; $('#zRainM', main).oninput = now; $('#zCap', main).oninput = now;
    $('#zAdd', main).onclick = () => { sg.rules.push({ id: PC.uid('S'), name: 'New rule', zones: ['CBD'], days: [1, 2, 3, 4, 5], from: '12:00', to: '14:00', mult: 1.1, on: true }); rows(); };
    $('#zSave', main).onclick = () => { PC.DB.save(); PC.toast('Surge rules saved · new quotes use them now'); now(); };
    rows(); now();
  } });
})();
