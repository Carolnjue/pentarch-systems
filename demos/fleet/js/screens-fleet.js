/* Pentarch Fleet: vehicles, compliance, crew, fuel, maintenance, fines.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL; const D = () => P.D(); const esc = P.esc;

  /* ---------------- vehicles ---------------- */
  P.route('vehicles', () => {
    const d = D(); const t = P.today(); const from = P.addDays(t, -29);
    const rows = d.vehicles.map((v) => { const cols = d.collections.filter((c) => c.vehicleId === v.id && c.date >= from && c.worked); const comp = P.DOCS.map(([k]) => FL.docStatus(v.docs[k].expiry, t, d.settings.docWarnDays).k); return Object.assign({ docsK: comp.includes('expired') ? 'expired' : comp.includes('due') ? 'due' : 'ok', rev30: P.sum(cols, (c) => c.mpesa + c.cash), days30: cols.length }, v); });
    return `${P.head('Vehicles', `${d.vehicles.length} vehicles · ${d.vehicles.filter((v) => v.ownerId).length} owned by members, ${d.vehicles.filter((v) => !v.ownerId).length} by the SACCO`, `<button class="btn primary" data-act="editVeh">${P.icon('plus')}Add vehicle</button>`)}
      <section class="card">${P.table('vehT', {
        rows, rowAct: 'openVeh', search: ['reg', 'model', (x) => P.ownerName(x), (x) => P.crewName(x.driverId)], searchPh: 'Registration, owner or driver', exportName: 'Vehicles',
        filters: [{ k: 'routeId', label: 'Route', options: d.routes.map((r) => [r.id, r.code + ' ' + r.name]) }, { k: 'status', label: 'Status', options: [['active', 'On the road'], ['garage', 'In garage'], ['parked', 'Parked']] }, { k: 'docsK', label: 'Documents', options: [['expired', 'Expired'], ['due', 'Due soon'], ['ok', 'All valid']] }],
        cols: [
          { k: 'reg', label: 'Vehicle', fmt: (v) => `<span class="cell-main">${esc(v.reg)}</span><div class="cell-sub">${esc(v.model)} · ${v.year}</div>` },
          { k: 'routeId', label: 'Route', val: (v) => P.routeOf(v.routeId).code, fmt: (v) => esc(P.routeOf(v.routeId).code + ' · ' + P.routeOf(v.routeId).name) },
          { k: 'owner', label: 'Owner', val: (v) => P.ownerName(v), fmt: (v) => (v.ownerId ? esc(P.member(v.ownerId).name) : '<span class="muted">SACCO-owned</span>') },
          { k: 'driver', label: 'Driver', val: (v) => P.crewName(v.driverId), fmt: (v) => esc(P.crewName(v.driverId)) },
          { k: 'rev30', label: 'Collected, 30 days', num: true, fmt: (v) => P.n0(v.rev30) },
          { k: 'docsK', label: 'Documents', fmt: (v) => P.badge({ expired: 'Expired', due: 'Due soon', ok: 'Valid' }[v.docsK], { expired: 'err', due: 'warn', ok: 'ok' }[v.docsK]) },
          { k: 'status', label: 'Status', fmt: (v) => P.vehStatus(v) },
        ],
      })}</section>`;
  });
  P.action('openVeh', (id) => P.go('#/vehicle/' + id));

  P.route('vehicle', (args, q) => {
    const d = D(); const v = P.veh(args[0]); if (!v) return '<p>Vehicle not found.</p>';
    const tab = q.tab || 'summary'; const t = P.today(); const from = P.addDays(t, -29);
    const cols = d.collections.filter((c) => c.vehicleId === v.id && c.date >= from).sort((a, b) => (a.date < b.date ? 1 : -1));
    const res = cols.filter((c) => c.worked).map((c) => FL.dayResult(c, v, d.settings));
    const svc = FL.serviceStatus(v); const cpk = FL.costPerKm(v, d, from, t);
    const head = `<div class="crumb"><a href="#/vehicles">Vehicles</a> / ${esc(v.reg)}</div>${P.head(`${esc(v.reg)} ${P.vehStatus(v)}`, `${esc(v.model)} · Route ${esc(P.routeOf(v.routeId).code)} ${esc(P.routeOf(v.routeId).name)} · ${esc(P.ownerName(v))}`, `<a class="btn" href="#/map?v=${v.id}">${P.icon('map-pin')}On the map</a><button class="btn" data-act="editVeh" data-id="${v.id}">${P.icon('pencil')}Edit</button><button class="btn primary" data-act="newJob" data-id="${v.id}">${P.icon('wrench')}Job card</button>`)}`;
    const tabs = P.tabs([['summary', 'Summary'], ['collections', 'Collections'], ['fuel', 'Fuel'], ['maintenance', 'Maintenance'], ['fines', 'Fines and incidents']], tab, `#/vehicle/${v.id}?tab=`);
    let body = '';
    if (tab === 'summary') {
      body = `<div class="kpis">${P.kpi('Collected, 30 days', P.kes(P.sum(res, (r) => r.gross)), `${res.length} days worked`)}${P.kpi('Owner share, 30 days', P.kes(P.sum(res, (r) => r.ownerShare)))}${P.kpi('Cost per km', P.kes(cpk.perKm, true), `Revenue ${P.kes(cpk.revPerKm, true)} a km`)}${P.kpi('Odometer', P.n0(v.odo) + ' km', svc.k === 'ok' ? `Service in ${P.n0(svc.left)} km` : svc.k === 'due' ? `Service due in ${P.n0(svc.left)} km` : `Service overdue by ${P.n0(-svc.left)} km`, svc.k === 'overdue' ? 'alert' : '')}</div>
      <div class="grid2">
        ${P.card('Documents', `<div class="tbl-scroll"><table class="stackable"><thead><tr><th>Document</th><th>Reference</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>${P.DOCS.map(([k, label]) => { const doc = v.docs[k]; return `<tr><td data-label="Document">${label}${k === 'insurance' ? `<div class="cell-sub">${esc(doc.insurer)} · ${esc(doc.cover)}</div>` : ''}</td><td data-label="Reference" class="mono">${esc(doc.ref)}</td><td data-label="Expires">${P.dmy(doc.expiry)}</td><td data-label="Status">${P.docBadge(doc.expiry)}</td><td data-label=""><button class="btn sm" data-act="renewDoc" data-id="${v.id}:${k}">Renew</button></td></tr>`; }).join('')}</tbody></table></div>`, {}).replace('class="card-body"', 'class="card-body flush"')}
        ${P.card('Details', P.dl([['Owner', esc(P.ownerName(v))], ['Driver', P.cLink(v.driverId)], ['Conductor', v.conductorId ? P.cLink(v.conductorId) : '<span class="muted">None</span>'], ['Crew pay', v.payModel === 'target' ? 'Daily target ' + P.kes(v.target) : 'Salaried crew'], ['M-Pesa till', `<span class="mono">${esc(v.till)}</span>`], ['Seats', String(v.seats)], ['Fuel norm', v.kmplNorm + ' km/L'], ['Tank', v.tankL + ' L'], ['Insurance premium', P.kes(v.insurancePremium) + ' a year'], ['SACCO loan', v.loanMonthly ? P.kes(v.loanMonthly) + ' a month' : 'None']]))}
      </div>`;
    } else if (tab === 'collections') {
      body = `<section class="card">${P.table('vcolT', { rows: cols.map((c) => Object.assign({ r: FL.dayResult(c, v, d.settings) }, c)), exportName: v.reg + ' collections', cols: [
        { k: 'date', label: 'Date', fmt: (c) => `${P.dow(c.date)} ${P.dm(c.date)}` }, { k: 'trips', label: 'Trips', num: true }, { k: 'pax', label: 'Passengers', num: true }, { k: 'km', label: 'km', num: true },
        { k: 'mpesa', label: 'M-Pesa', num: true, fmt: (c) => P.n0(c.mpesa) }, { k: 'cash', label: 'Cash', num: true, fmt: (c) => P.n0(c.cash) }, { k: 'fuel', label: 'Fuel', num: true, val: (c) => c.r.fuel, fmt: (c) => P.n0(c.r.fuel) },
        { k: 'net', label: 'Net', num: true, val: (c) => c.r.net, fmt: (c) => P.n0(c.r.net) }, { k: 'own', label: 'Owner share', num: true, val: (c) => c.r.ownerShare, fmt: (c) => P.n0(c.r.ownerShare) }, { k: 'status', label: 'Status', fmt: (c) => P.statusBadge(c.status) }],
        foot: (rs) => `<tr><td data-label="Days">${rs.filter((x) => x.worked).length} days</td><td class="num" data-label="Trips">${P.sum(rs, (x) => x.trips)}</td><td class="num" data-label="Passengers">${P.n0(P.sum(rs, (x) => x.pax))}</td><td class="num" data-label="km">${P.n0(P.sum(rs, (x) => x.km))}</td><td class="num" data-label="M-Pesa">${P.n0(P.sum(rs, (x) => x.mpesa))}</td><td class="num" data-label="Cash">${P.n0(P.sum(rs, (x) => x.cash))}</td><td class="num" data-label="Fuel">${P.n0(P.sum(rs, (x) => x.r.fuel))}</td><td class="num" data-label="Net">${P.n0(P.sum(rs, (x) => x.r.net))}</td><td class="num" data-label="Owner share">${P.n0(P.sum(rs, (x) => x.r.ownerShare))}</td><td></td></tr>` })}</section>`;
    } else if (tab === 'fuel') body = fuelTable('vfuelT', d.fuel.filter((f) => f.vehicleId === v.id && f.date >= P.addDays(t, -30)));
    else if (tab === 'maintenance') body = jobsTable('vjobT', d.jobs.filter((j) => j.vehicleId === v.id));
    else body = finesTable('vfineT', d.fines.filter((f) => f.vehicleId === v.id));
    return head + tabs + body;
  });

  P.action('editVeh', (id) => {
    const d = D(); const v = id ? P.veh(id) : null; const drivers = d.crew.filter((c) => c.role === 'driver'); const conds = d.crew.filter((c) => c.role === 'conductor');
    P.modal({ title: v ? `Edit ${v.reg}` : 'Add vehicle', wide: true, body: P.form([
      { k: 'reg', label: 'Registration', value: v ? v.reg : '', req: true, placeholder: 'KDZ 123A' }, { k: 'model', label: 'Make and model', value: v ? v.model : 'Toyota Hiace 14-seater', req: true },
      { k: 'seats', label: 'Seats', type: 'number', min: 1, max: 70, value: v ? v.seats : 14, req: true }, { k: 'routeId', label: 'Route', type: 'select', options: d.routes.map((r) => [r.id, r.code + ' ' + r.name]), value: v ? v.routeId : 'R237' },
      { k: 'ownerId', label: 'Owner', type: 'select', options: [['', 'SACCO-owned']].concat(d.members.map((m) => [m.id, m.name])), value: v ? v.ownerId || '' : d.members[0].id },
      { k: 'payModel', label: 'Crew pay', type: 'select', options: [['target', 'Daily target (crew keeps the rest)'], ['salary', 'Salaried crew (SACCO banks all takings)']], value: v ? v.payModel : 'salary', hint: 'PSV Regulations 2014, reg. 9: commuter crew should be on a regular salary, not commission.' },
      { k: 'target', label: 'Daily target (KES)', type: 'number', min: 0, value: v ? v.target : 4500 }, { k: 'till', label: 'M-Pesa till number', value: v ? v.till : String(5211500 + d.vehicles.length), req: true },
      { k: 'driverId', label: 'Driver', type: 'select', options: [['', 'Unassigned']].concat(drivers.map((c) => [c.id, c.name])), value: v ? v.driverId || '' : '' },
      { k: 'conductorId', label: 'Conductor', type: 'select', options: [['', 'None']].concat(conds.map((c) => [c.id, c.name])), value: v ? v.conductorId || '' : '' },
      { k: 'odo', label: 'Odometer (km)', type: 'number', min: 0, value: v ? v.odo : '', req: true }, { k: 'kmplNorm', label: 'Fuel norm (km/L)', type: 'number', step: 0.1, min: 1, value: v ? v.kmplNorm : 9, req: true },
      { k: 'status', label: 'Status', type: 'select', options: [['active', 'On the road'], ['garage', 'In garage'], ['parked', 'Parked']], value: v ? v.status : 'active' },
      { k: 'insurancePremium', label: 'Insurance premium a year (KES)', type: 'number', min: 0, value: v ? v.insurancePremium : 130000 },
      { k: 'fuelLimitL', label: 'Fuel limit a month (litres)', type: 'number', min: 0, value: v ? v.fuelLimitL : 1250 }, { k: 'fuelLimitKes', label: 'Fuel limit a month (KES)', type: 'number', min: 0, value: v ? v.fuelLimitKes : 283000 },
    ]), actions: [{ label: 'Cancel' }, { label: v ? 'Save changes' : 'Add vehicle', kind: 'primary', onClick: (w) => {
      if (!P.validate(w)) return false; const f = P.readForm(w);
      if (!/^K[A-Z]{2} ?\d{3}[A-Z]$/i.test(f.reg)) { P.toast('Registration should look like KDZ 123A', 'err'); return false; }
      f.reg = f.reg.toUpperCase().replace(/^(K[A-Z]{2})\s?/, '$1 ');
      if (d.vehicles.some((x) => x.reg === f.reg && x !== v)) { P.toast('That registration is already on the list', 'err'); return false; }
      if (f.payModel === 'target' && !f.target) { P.toast('Set a daily target', 'err'); return false; }
      const assign = (x) => { Object.assign(x, { reg: f.reg, model: f.model, seats: f.seats, routeId: f.routeId, ownerId: f.ownerId || null, payModel: f.payModel, target: f.payModel === 'target' ? f.target : 0, till: f.till, driverId: f.driverId || null, conductorId: f.conductorId || null, odo: f.odo, kmplNorm: f.kmplNorm, status: f.status, insurancePremium: f.insurancePremium, fuelLimitL: f.fuelLimitL, fuelLimitKes: f.fuelLimitKes }); [x.driverId, x.conductorId].forEach((cid) => { const c = P.crewOf(cid); if (c) c.vehicleId = x.id; }); };
      if (v) { assign(v); P.log('Edited ' + v.reg); P.save(); P.toast('Vehicle saved'); P.rerender(); }
      else {
        const t = P.today(); const nv = { id: 'V' + String(d.vehicles.length + 1).padStart(2, '0') + P.uid('').slice(0, 2), year: 2020, tankL: f.seats > 14 ? 100 : 70, fuel: 'Diesel', serviceIntervalKm: 5000, lastServiceKm: f.odo, lastServiceDate: t, loanMonthly: 0, idleBurn: f.seats > 14 ? 1.6 : 0.9, heavyFoot: 1, expectedNet: 4500, docs: { inspection: { expiry: '', ref: '' }, insurance: { expiry: '', ref: '', insurer: '', cover: 'PSV comprehensive' }, rsl: { expiry: '', ref: '' }, limiter: { expiry: '', ref: '' } } };
        assign(nv); d.vehicles.push(nv); d.collections.push({ id: 'D' + nv.id + t.replace(/-/g, ''), date: t, vehicleId: nv.id, worked: f.status === 'active', trips: 0, pax: 0, km: 0, mpesa: 0, mpesaN: 0, cash: 0, fuelCash: 0, tillCharges: 0, status: f.status === 'active' ? 'open' : 'off', shortfallCharged: false, engineMin: 0, movingMin: 0, idleMin: 0, maxSpeed: 0, speedEvents: 0, driverId: nv.driverId, conductorId: nv.conductorId });
        P.log('Added ' + nv.reg); P.save(); P.toast(nv.reg + ' added. Record its documents next.'); P.go('#/vehicle/' + nv.id);
      }
    } }] });
  });

  /* renew a document: vehicle "V01:insurance" or crew "C001:badgeExpiry" */
  P.action('renewDoc', (key) => {
    const [id, k] = key.split(':'); if (k === 'weekly') { P.inspectModal(id, 'weekly'); return; }
    if (k === 'county') { const v = P.veh(id); const lv = D().settings.levies.find((l) => l.basis === 'band'); const b = lv ? (lv.bands.find((x) => v.seats <= x.maxSeats) || lv.bands.slice(-1)[0]) : null; const late = Number(P.today().slice(8, 10)) > 5; const full = b ? { 3650: 5000, 5280: 8000, 7200: 10000 }[b.amount] || b.amount : 0; P.modal({ title: `County seasonal ticket · ${v.reg}`, sub: `${v.seats} seats · ${P.monthLabel(P.today().slice(0, 7))}`, body: `<p>${late ? `Paid after the 5th: full rate ${P.kes(full)}.` : `Paid by the 5th: ${P.kes(b ? b.amount : 0)}.`} The SACCO pays and the owner's statement carries the ${P.kes(b ? b.amount : 0)} levy.</p>` + P.form([{ k: 'ref', label: 'County receipt number', req: true }]), actions: [{ label: 'Cancel' }, { label: 'Record payment', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; v.countyPaid = P.today().slice(0, 7); v.countyRef = P.readForm(w).ref.trim(); P.log('County ticket paid for ' + v.reg); P.save(); P.toast('County ticket recorded'); P.rerender(); } }] }); return; } const isVeh = id.startsWith('V'); const d = D();
    const v = isVeh ? P.veh(id) : null; const c = isVeh ? null : P.crewOf(id);
    const label = isVeh ? P.DOCS.find((x) => x[0] === k)[1] : k === 'badgeExpiry' ? 'PSV badge' : 'Driving licence';
    const cur = isVeh ? v.docs[k] : { expiry: c[k], ref: k === 'badgeExpiry' ? c.badgeNo : c.dlNo };
    const base = cur.expiry && cur.expiry > P.today() ? cur.expiry : P.today();
    const months = k === 'dlExpiry' ? 36 : 12;
    const fields = [{ k: 'expiry', label: 'New expiry date', type: 'date', value: P.addDays(base, Math.round(months * 30.42)), req: true }, { k: 'ref', label: isVeh ? (k === 'insurance' ? 'Policy or certificate number' : 'Certificate or receipt number') : 'Number', value: cur.ref || '', req: true }];
    if (k === 'insurance') fields.push({ k: 'insurer', label: 'Insurer', value: cur.insurer || '' }, { k: 'cover', label: 'Cover', type: 'select', options: ['PSV comprehensive', 'PSV third party'], value: cur.cover }, { k: 'premium', label: 'Premium a year (KES)', type: 'number', min: 0, value: v.insurancePremium });
    if (k === 'inspection') fields.push({ k: 'result', label: 'Result', type: 'select', options: ['Passed', 'Passed after re-inspection'] });
    P.modal({ title: `Record renewal · ${label}`, sub: `${esc(isVeh ? v.reg : c.name)} · current expiry ${P.dmy(cur.expiry)}`, body: P.form(fields) + `<p class="small muted" style="margin-top:10px">Record the renewal once it is done on eCitizen, with the insurer or the limiter vendor. Pentarch Fleet keeps the dates and reminds you; it does not file with NTSA.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Save renewal', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w); if (f.expiry <= P.today()) { P.toast('The new expiry must be in the future', 'err'); return false; }
        if (isVeh) { Object.assign(v.docs[k], { expiry: f.expiry, ref: f.ref }); if (k === 'insurance') { v.docs[k].insurer = f.insurer; v.docs[k].cover = f.cover; v.insurancePremium = f.premium; } }
        else { c[k] = f.expiry; if (k === 'badgeExpiry') c.badgeNo = f.ref; else c.dlNo = f.ref; }
        P.log(`Renewed ${label} for ${isVeh ? v.reg : c.name}`); P.save(); P.toast(`${label} renewed to ${P.dmy(f.expiry)}`); P.rerender();
      } }] });
  });

  /* ---------------- compliance ---------------- */
  P.route('compliance', (args, q) => {
    const d = D(); const items = P.complianceItems();
    const ex = items.filter((x) => x.st.k === 'expired'), due = items.filter((x) => x.st.k === 'due');
    return `${P.head('Compliance', `NTSA inspection, insurance, road service licence, speed limiter certificate (KS 2295, via IRSMS) and the weekly defect inspection for every vehicle; PSV badge and driving licence for every crew member. Alerts start ${d.settings.docWarnDays} days before expiry.`)}
      <div class="kpis">${P.kpi('Expired', String(ex.length), 'Act today', ex.length ? 'alert' : 'good')}${P.kpi(`Due in ${d.settings.docWarnDays} days`, String(due.length))}${P.kpi('Vehicles fully valid', `${d.vehicles.filter((v) => items.filter((x) => x.ref === v).every((x) => x.st.k === 'ok')).length} / ${d.vehicles.length}`)}${P.kpi('Crew fully valid', `${d.crew.filter((c) => items.filter((x) => x.ref === c).every((x) => x.st.k === 'ok')).length} / ${d.crew.length}`)}</div>
      <section class="card">${P.table('compT', {
        rows: items, sort: 'expiry', exportName: 'Compliance register', search: ['who', 'label', 'docRef'], searchPh: 'Vehicle, person or document',
        filters: [{ k: 'k', label: 'Status', get: (x) => x.st.k, options: [['expired', 'Expired'], ['due', 'Due soon'], ['ok', 'Valid'], ['missing', 'Missing']] }, { k: 'kind', label: 'For', options: [['vehicle', 'Vehicles'], ['crew', 'Crew']] }, { k: 'label', label: 'Document', options: ['NTSA inspection', 'Insurance', 'Road service licence', 'Speed limiter certificate', 'Weekly defect inspection', 'PSV badge', 'Driving licence'] }],
        cols: [
          { k: 'who', label: 'Vehicle or person', fmt: (x) => (x.kind === 'vehicle' ? P.vLink(x.ref) : `<a href="#/crew/${x.ref.id}">${esc(x.who)}</a><div class="cell-sub">${x.ref.role === 'driver' ? 'Driver' : 'Conductor'}</div>`) },
          { k: 'label', label: 'Document' }, { k: 'docRef', label: 'Reference', fmt: (x) => `<span class="mono">${esc(x.docRef || '—')}</span>` },
          { k: 'expiry', label: 'Expires', val: (x) => x.expiry || '0', fmt: (x) => P.dmy(x.expiry) },
          { k: 'st', label: 'Status', val: (x) => (x.st.days == null ? -9999 : x.st.days), text: (x) => x.st.label, fmt: (x) => P.badge(x.st.label, x.st.k === 'ok' ? 'ok' : x.st.k === 'due' ? 'warn' : 'err') },
          { k: 'act', label: '', nosort: true, noexport: true, fmt: (x) => `<button class="btn sm" data-act="renewDoc" data-id="${x.ref.id}:${x.doc}">${x.doc === 'weekly' ? 'Record inspection' : x.doc === 'county' ? 'Record payment' : 'Renew'}</button>` },
        ], filtersDefault: null,
      })}</section>`;
  });

  /* ---------------- crew ---------------- */
  P.route('crew', (args, q) => {
    const d = D();
    if (args[0]) return crewDetail(P.crewOf(args[0]));
    if (q.tab === 'payroll') return payrollView(q);
    if (q.tab === 'hours') return P.hoursView(q);
    const owed = (c) => P.sum(d.crewLedger.filter((l) => l.crewId === c.id && !l.settled), (l) => l.amount);
    const rows = d.crew.map((c) => Object.assign({ owed: owed(c), comp: [c.badgeExpiry, c.role === 'driver' ? c.dlExpiry : null].filter(Boolean).map((e) => FL.docStatus(e, P.today(), d.settings.docWarnDays).k) }, c));
    return `${P.head('Drivers and conductors', `${d.crew.filter((c) => c.role === 'driver').length} drivers and ${d.crew.filter((c) => c.role === 'conductor').length} conductors`, `<button class="btn primary" data-act="editCrew">${P.icon('user-plus')}Add crew member</button>`)}
      ${P.tabs([['list', 'Crew'], ['hours', 'Driving hours'], ['payroll', 'Payroll for salaried crew']], 'list', '#/crew?tab=')}
      <section class="card">${P.table('crewT', { rows, rowAct: 'openCrew', search: ['name', 'badgeNo', 'dlNo', (x) => (P.veh(x.vehicleId) || {}).reg], searchPh: 'Name, badge or vehicle', exportName: 'Crew',
        filters: [{ k: 'role', label: 'Role', options: [['driver', 'Drivers'], ['conductor', 'Conductors']] }, { k: 'status', label: 'Status', options: [['active', 'Active'], ['suspended', 'Suspended']] }],
        cols: [
          { k: 'name', label: 'Name', fmt: (c) => `<span class="cell-main">${esc(c.name)}</span><div class="cell-sub mono">${P.mask(c.phone)}</div>` },
          { k: 'role', label: 'Role', fmt: (c) => (c.role === 'driver' ? 'Driver' : 'Conductor') },
          { k: 'veh', label: 'Vehicle', val: (c) => (P.veh(c.vehicleId) || {}).reg || '', fmt: (c) => (P.veh(c.vehicleId) ? P.vLink(P.veh(c.vehicleId)) : '<span class="muted">Relief</span>') },
          { k: 'badgeExpiry', label: 'PSV badge', fmt: (c) => P.docBadge(c.badgeExpiry) },
          { k: 'dlExpiry', label: 'Licence', fmt: (c) => (c.role === 'driver' ? P.docBadge(c.dlExpiry) : '<span class="muted">—</span>') },
          { k: 'owed', label: 'Owes SACCO', num: true, fmt: (c) => (c.owed ? `<span class="neg">${P.n0(c.owed)}</span>` : '<span class="muted">0</span>') },
          { k: 'status', label: 'Status', fmt: (c) => P.badge(c.status === 'active' ? 'Active' : 'Suspended', c.status === 'active' ? 'ok' : 'err') },
        ] })}</section>`;
  });
  P.action('openCrew', (id) => P.go('#/crew/' + id));
  function payrollView(q) {
    const d = D(); const t = P.today(); const pers = P.periods(); const per = pers.find((p) => p.id === q.p) || pers[pers.length - 1];
    const rows = [];
    d.vehicles.filter((v) => v.payModel === 'salary').forEach((v) => {
      [['driver', d.settings.crewWages.driver], ['conductor', d.settings.crewWages.conductor]].forEach(([role, wage]) => {
        const cid = role === 'driver' ? v.driverId : v.conductorId; if (!cid) return;
        const days = d.collections.filter((c) => c.vehicleId === v.id && c.worked && c.date >= per.from && c.date <= per.to && (role === 'driver' ? c.driverId : c.conductorId) === cid).length;
        const ps = FL.payslip(days * wage, per.to); rows.push(Object.assign({ id: cid + v.id, c: P.crewOf(cid), v, role, days, wage }, ps));
      });
    });
    const T = (k) => P.round2(P.sum(rows, (r) => r[k]));
    P._payroll = { per, rows };
    return `${P.head('Drivers and conductors', `Payroll for crews on salaried vehicles · ${esc(per.label)}`, `<select id="paySel" aria-label="Period" style="width:auto">${pers.map((p) => `<option value="${p.id}" ${p.id === per.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select><button class="btn" data-act="payrollXlsx">${P.icon('file-spreadsheet')}P10 schedule (Excel)</button>`)}
      ${P.tabs([['list', 'Crew'], ['hours', 'Driving hours'], ['payroll', 'Payroll for salaried crew']], 'payroll', '#/crew?tab=')}
      <div class="note info" style="margin-bottom:14px">${P.icon('info')} PSV Regulations 2014 (reg. 9) require commuter crew to be paid a regular salary, not commission. Gross pay is the daily wage times days worked; deductions follow KRA PAYE bands, NSSF Year 4, SHIF 2.75% (minimum KES 300) and the Housing Levy 1.5%. PAYE, SHIF, NSSF and Housing Levy are due by the 9th of the next month.</div>
      <div class="kpis">${P.kpi('Crew on payroll', String(rows.length))}${P.kpi('Gross pay', P.kes(T('gross')))}${P.kpi('PAYE', P.kes(T('paye')))}${P.kpi('NSSF, SHIF, Housing Levy (employee)', P.kes(T('nssf') + T('shif') + T('ahl')))}${P.kpi('Net pay', P.kes(T('net')))}${P.kpi('Employer cost', P.kes(T('employerCost')), 'Gross + NSSF + Housing Levy + NITA')}</div>
      <section class="card">${P.table('payT', { rows, cols: [{ k: 'name', label: 'Name', val: (r) => r.c.name, fmt: (r) => `<a href="#/crew/${r.c.id}">${esc(r.c.name)}</a><div class="cell-sub">${r.role === 'driver' ? 'Driver' : 'Conductor'} · ${esc(r.v.reg)}</div>` }, { k: 'days', label: 'Days', num: true }, { k: 'gross', label: 'Gross', num: true, fmt: (r) => P.n2(r.gross) }, { k: 'nssf', label: 'NSSF', num: true, fmt: (r) => P.n2(r.nssf) }, { k: 'shif', label: 'SHIF', num: true, fmt: (r) => P.n2(r.shif) }, { k: 'ahl', label: 'Housing Levy', num: true, fmt: (r) => P.n2(r.ahl) }, { k: 'paye', label: 'PAYE', num: true, fmt: (r) => P.n2(r.paye) }, { k: 'net', label: 'Net pay', num: true, fmt: (r) => `<b>${P.n2(r.net)}</b>` }, { k: 'employerCost', label: 'Employer cost', num: true, fmt: (r) => P.n2(r.employerCost) }],
        foot: () => `<tr><td data-label="Total">Total</td><td class="num" data-label="Days">${P.sum(rows, (r) => r.days)}</td><td class="num" data-label="Gross">${P.n2(T('gross'))}</td><td class="num" data-label="NSSF">${P.n2(T('nssf'))}</td><td class="num" data-label="SHIF">${P.n2(T('shif'))}</td><td class="num" data-label="Housing Levy">${P.n2(T('ahl'))}</td><td class="num" data-label="PAYE">${P.n2(T('paye'))}</td><td class="num" data-label="Net">${P.n2(T('net'))}</td><td class="num" data-label="Employer cost">${P.n2(T('employerCost'))}</td></tr>`, empty: 'No salaried crew in this period' })}</section>`;
  }
  P.onAfterRender(() => { const s2 = document.getElementById('paySel'); if (s2) s2.onchange = () => P.go('#/crew?tab=payroll&p=' + s2.value); });
  P.action('payrollXlsx', () => { const x = P._payroll; P.xlsx('Crew payroll ' + x.per.id, [{ name: 'P10', title: `Crew payroll, ${x.per.label}`, head: ['Name', 'Role', 'Vehicle', 'ID number', 'Days', 'Gross pay', 'NSSF employee', 'NSSF employer', 'SHIF', 'Housing Levy employee', 'Housing Levy employer', 'Taxable pay', 'PAYE', 'Net pay'], rows: x.rows.map((r) => [r.c.name, r.role, r.v.reg, r.c.idNo, r.days, r.gross, r.nssf, r.nssfEr, r.shif, r.ahl, r.ahlEr, r.taxable, r.paye, r.net]) }]); });
  function crewDetail(c) {
    if (!c) return '<p>Not found.</p>'; const d = D(); const v = P.veh(c.vehicleId);
    const ledger = d.crewLedger.filter((l) => l.crewId === c.id).sort((a, b) => (a.date < b.date ? 1 : -1));
    const fines = d.fines.filter((f) => f.crewId === c.id);
    const owed = P.sum(ledger.filter((l) => !l.settled), (l) => l.amount);
    return `<div class="crumb"><a href="#/crew">Drivers and conductors</a> / ${esc(c.name)}</div>${P.head(`${esc(c.name)} ${P.badge(c.status === 'active' ? 'Active' : 'Suspended', c.status === 'active' ? 'ok' : 'err')}`, `${c.role === 'driver' ? 'Driver' : 'Conductor'} · ${v ? esc(v.reg) : 'Relief crew'} · joined ${P.dmy(c.joined)}`, `<button class="btn" data-act="editCrew" data-id="${c.id}">${P.icon('pencil')}Edit</button><button class="btn ${c.status === 'active' ? 'danger' : 'primary'}" data-act="toggleSuspend" data-id="${c.id}">${c.status === 'active' ? 'Suspend' : 'Reinstate'}</button>`)}
      <div class="grid2">
        ${P.card('Licences', P.dl([['Phone', `<span class="mono">${P.mask(c.phone)}</span>`], ['National ID', `<span class="mono">${esc(c.idNo)}</span>`], ['PSV badge', `<span class="mono">${esc(c.badgeNo)}</span> ${P.docBadge(c.badgeExpiry)}`], ['Badge expires', P.dmy(c.badgeExpiry)]].concat(c.role === 'driver' ? [['Driving licence', `<span class="mono">${esc(c.dlNo)}</span> · ${esc(c.dlClass)}`], ['Licence expires', `${P.dmy(c.dlExpiry)} ${P.docBadge(c.dlExpiry)}`]] : [])) + `<div class="row" style="margin-top:12px"><button class="btn sm" data-act="renewDoc" data-id="${c.id}:badgeExpiry">Renew badge</button>${c.role === 'driver' ? `<button class="btn sm" data-act="renewDoc" data-id="${c.id}:dlExpiry">Renew licence</button>` : ''}</div>`)}
        ${P.card('Owed to the SACCO', `<div class="big-num ${owed ? 'neg' : ''}">${P.kes(owed)}</div><div class="muted small" style="margin-bottom:10px">Shortfalls and fines not yet recovered</div>${ledger.length ? `<div class="tbl-scroll"><table class="stackable"><thead><tr><th>Date</th><th>Item</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${ledger.slice(0, 10).map((l) => `<tr><td data-label="Date">${P.dm(l.date)}</td><td data-label="Item">${l.kind === 'shortfall' ? 'Target shortfall' : 'Fine'} · ${esc(l.ref)}</td><td data-label="Amount" class="num">${P.n0(l.amount)}</td><td data-label="Status">${l.settled ? P.badge('Recovered', 'ok') : `<button class="btn sm" data-act="settleLedger" data-id="${l.id}">Mark recovered</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}`)}
      </div>
      ${c.role === 'driver' ? ((sc) => `<div style="margin-top:16px">${P.card('Driver scorecard, last 4 weeks', P.dl([['Score', sc.score == null ? 'Not enough km' : `<b>${sc.score}</b> / 100`], ['Km driven', P.n0(sc.km)], ['Speeding events per 1,000 km', P.n2(sc.per1000)], ['Idle share', P.pct(sc.idlePct, 1)], ['Fines', String(sc.fines)], ['Days over 8 hours', String(sc.longDays) + ' of ' + sc.days]]))}</div>`)(FL.driverScore(c.id, d, P.addDays(P.today(), -28), P.addDays(P.today(), -1))) : ''}
      <h2 style="margin:20px 0 10px">Fines and incidents</h2>${finesTable('cfineT', fines)}`;
  }
  P.action('settleLedger', (id) => { const l = D().crewLedger.find((x) => x.id === id); l.settled = true; P.log('Recovered ' + l.amount + ' from ' + P.crewName(l.crewId)); P.save(); P.toast('Marked as recovered'); P.rerender(); });
  P.action('toggleSuspend', (id) => { const c = P.crewOf(id); const act = c.status === 'active'; P.confirm(act ? `Suspend ${c.name}?` : `Reinstate ${c.name}?`, act ? 'A suspended crew member cannot be assigned to a vehicle. The vehicle keeps running with relief crew.' : 'They can be assigned to a vehicle again.', () => { c.status = act ? 'suspended' : 'active'; if (act) { const v = P.veh(c.vehicleId); if (v) { if (v.driverId === c.id) v.driverId = null; if (v.conductorId === c.id) v.conductorId = null; } c.vehicleId = ''; } P.log((act ? 'Suspended ' : 'Reinstated ') + c.name); P.save(); P.toast(act ? 'Suspended' : 'Reinstated'); P.rerender(); }, act ? 'Suspend' : 'Reinstate', act ? 'danger' : 'primary'); });
  P.action('editCrew', (id) => {
    const d = D(); const c = id ? P.crewOf(id) : null;
    P.modal({ title: c ? `Edit ${c.name}` : 'Add crew member', body: P.form([
      { k: 'name', label: 'Full name', value: c ? c.name : '', req: true }, { k: 'role', label: 'Role', type: 'select', options: [['driver', 'Driver'], ['conductor', 'Conductor']], value: c ? c.role : 'driver' },
      { k: 'phone', label: 'Phone', value: c ? c.phone : '', req: true, placeholder: '07XX XXX XXX' }, { k: 'idNo', label: 'National ID', value: c ? c.idNo : '', req: true },
      { k: 'badgeNo', label: 'PSV badge number', value: c ? c.badgeNo : '', req: true }, { k: 'badgeExpiry', label: 'Badge expiry', type: 'date', value: c ? c.badgeExpiry : '', req: true },
      { k: 'dlNo', label: 'Driving licence (drivers)', value: c ? c.dlNo : '' }, { k: 'dlExpiry', label: 'Licence expiry (drivers)', type: 'date', value: c ? c.dlExpiry : '' },
      { k: 'vehicleId', label: 'Vehicle', type: 'select', options: [['', 'Relief crew']].concat(d.vehicles.map((v) => [v.id, v.reg])), value: c ? c.vehicleId : '' }]),
      actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w);
        if (!/^0[17]\d{8}$/.test(f.phone.replace(/\s/g, ''))) { P.toast('Enter a Kenyan mobile number, e.g. 0712 345 678', 'err'); return false; }
        if (f.role === 'driver' && (!f.dlNo || !f.dlExpiry)) { P.toast('Drivers need a licence number and expiry', 'err'); return false; }
        const x = c || { id: 'C' + String(d.crew.length + 1).padStart(3, '0') + P.uid('').slice(0, 2), status: 'active', joined: P.today(), rating: 4.5, dlClass: 'B, D1 (PSV)' };
        Object.assign(x, f, { phone: f.phone.replace(/\s/g, '') }); if (!c) d.crew.push(x);
        if (f.vehicleId) { const v = P.veh(f.vehicleId); if (f.role === 'driver') v.driverId = x.id; else v.conductorId = x.id; }
        P.log((c ? 'Edited ' : 'Added ') + x.name); P.save(); P.toast('Saved'); P.rerender();
      } }] });
  });

  /* ---------------- fuel ---------------- */
  function fuelTable(id, entries) {
    const d = D(); const tol = d.settings.fuelTolerance; const an = {};
    d.vehicles.forEach((v) => FL.fuelAnalysis(d.fuel, v, tol).forEach((a) => { an[a.id] = a; }));
    const rows = entries.map((e) => Object.assign({ a: an[e.id] || { flags: [] }, v: P.veh(e.vehicleId) }, e));
    return `<section class="card">${P.table(id, { rows, sort: 't', dir: -1, exportName: 'Fuel log', search: [(x) => x.v.reg, 'station', 'receipt'], searchPh: 'Vehicle, station or receipt',
      filters: [{ k: 'flag', label: 'Flags', get: (x) => (x.a.flags.length ? (x.review ? 'reviewed' : 'open') : 'none'), options: [['open', 'Flagged, not reviewed'], ['reviewed', 'Reviewed'], ['none', 'No flag']] }],
      cols: [
        { k: 't', label: 'Date', val: (x) => x.t, text: (x) => P.dmyhm(x.t), fmt: (x) => `${P.dm(x.date)} <span class="mono">${P.hm(x.t)}</span>` },
        { k: 'veh', label: 'Vehicle', val: (x) => x.v.reg, fmt: (x) => P.vLink(x.v) },
        { k: 'litres', label: 'Litres', num: true, fmt: (x) => P.n2(x.litres) }, { k: 'amount', label: 'Amount', num: true, fmt: (x) => P.n0(x.amount) },
        { k: 'odo', label: 'Odometer', num: true, fmt: (x) => P.n0(x.odo) }, { k: 'km', label: 'km', num: true, val: (x) => x.a.km || 0, fmt: (x) => (x.a.km == null ? '—' : P.n0(x.a.km)) },
        { k: 'kmpl', label: 'km/L', num: true, val: (x) => x.a.kmpl || 0, fmt: (x) => (x.a.kmpl == null ? '—' : `<span class="${x.a.flags.length ? 'neg strong' : ''}">${P.n2(x.a.kmpl)}</span><div class="cell-sub">norm ${x.v.kmplNorm}</div>`) },
        { k: 'flags', label: 'Check', val: (x) => x.a.flags.join('; '), fmt: (x) => (x.a.flags.length ? (x.review ? P.badge(x.review.status, x.review.status === 'Charged to driver' ? 'err' : 'ok') : `<button class="btn sm" data-act="reviewFuel" data-id="${x.id}">${P.icon('triangle-alert')}Review</button>`) : '<span class="muted small">OK</span>') },
        { k: 'paidBy', label: 'Paid by', fmt: (x) => `<span class="small">${esc(x.paidBy)}</span>` },
      ] })}</section>`;
  }
  P.route('fuel', (args, q) => {
    const d = D(); const t = P.today(); const from = P.addDays(t, -29); const tol = d.settings.fuelTolerance;
    const entries = d.fuel.filter((f) => f.date >= from);
    const flags = P.fuelFlags().filter((f) => f.entry.date >= from);
    const ym = t.slice(0, 7);
    const per = d.vehicles.map((v) => { const es = entries.filter((e) => e.vehicleId === v.id); const an = FL.fuelAnalysis(d.fuel, v, tol).filter((a) => es.some((e) => e.id === a.id) && a.km); const km = P.sum(an, (a) => a.km), l = P.sum(an, (a) => es.find((e) => e.id === a.id).litres); return { v, kmpl: l ? km / l : 0, excess: P.sum(an, (a) => a.excessL), m: FL.fuelMonth(v, d.fuel, ym) }; }).sort((a, b) => (b.m.overL - a.m.overL) || (b.excess - a.excess));
    if (q.flag) { const s = P.tableRows; } // filter applied through the table filter below
    const html = `${P.head('Fuel', `Fills for the last 30 days. Each fill is checked against the vehicle's km/L norm (tolerance ${tol}%), the tank size and the last odometer reading.`, `<button class="btn primary" data-act="newFuel">${P.icon('plus')}Record fill</button>`)}
      <div class="kpis">${P.kpi('Diesel bought, 30 days', P.n0(P.sum(entries, (e) => e.litres)) + ' L', P.kes(P.sum(entries, (e) => e.amount)))}${P.kpi('Pump price today', P.kes(P.diesel(), true), 'Diesel, Nairobi, EPRA from 15 Dec')}${P.kpi('Fills flagged', String(flags.length), `${flags.filter((f) => !f.review).length} not reviewed`, flags.some((f) => !f.review) ? 'alert' : '')}${P.kpi('Excess litres flagged', P.n0(P.sum(flags, (f) => f.excessL)) + ' L', P.kes(P.sum(flags, (f) => f.excessL * f.entry.price)))}${P.kpi('Over the monthly fuel limit', String(per.filter((p) => p.m.overL || p.m.overKes).length), `${P.monthLabel(ym)} so far`, per.some((p) => p.m.overL || p.m.overKes) ? 'alert' : 'good')}</div>
      <div class="g-main"><div>${fuelTable('fuelT', entries)}</div>
      ${P.card('Fuel economy and limits by vehicle', `<div class="tbl-scroll"><table><thead><tr><th>Vehicle</th><th class="num">km/L</th><th class="num">Norm</th><th class="num">Excess L</th><th class="num">This month L / limit</th></tr></thead><tbody>${per.map((p) => `<tr><td>${P.vLink(p.v)}</td><td class="num ${p.kmpl && p.kmpl < p.v.kmplNorm * (1 - tol / 100) ? 'neg strong' : ''}">${p.kmpl ? P.n2(p.kmpl) : '—'}</td><td class="num">${p.v.kmplNorm}</td><td class="num">${p.excess ? P.n1(p.excess) : '0'}</td><td class="num ${p.m.overL || p.m.overKes ? 'neg strong' : ''}">${P.n0(p.m.litres)} / ${P.n0(p.m.limitL)}</td></tr>`).join('')}</tbody></table></div>`, { sub: '30 days, from odometer and litres; monthly limits work like fuel-card caps' }).replace('class="card-body"', 'class="card-body flush"')}</div><div style="margin-top:16px">${P.fuelCardsCard()}</div>`;
    if (q.flag) setTimeout(() => { const s = document.querySelector('[data-tf="fuelT"][data-k="flag"]'); if (s) { s.value = 'open'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    return html;
  });
  P.action('reviewFuel', (id) => {
    const e = D().fuel.find((f) => f.id === id); const v = P.veh(e.vehicleId); const a = FL.fuelAnalysis(D().fuel, v, D().settings.fuelTolerance).find((x) => x.id === id);
    P.modal({ title: `Review fill · ${v.reg}`, sub: `${P.dmyhm(e.t)} · ${esc(e.station)} · ${esc(P.crewName(e.driverId))}`, body: `<div class="note warn" style="margin-bottom:12px">${a.flags.map(esc).join('<br>')}</div>${P.dl([['Litres', P.n2(e.litres)], ['Expected', a.expectedL ? P.n2(a.expectedL) + ' L' : '—'], ['Excess', P.n2(a.excessL) + ' L'], ['Value of excess', P.kes(a.excessL * e.price)], ['km since last fill', a.km == null ? '—' : P.n0(a.km)], ['Receipt', esc(e.receipt || '—')]])}` + `<div style="margin-top:12px">${P.form([{ k: 'status', label: 'Outcome', type: 'select', options: ['Explained: long idling or traffic', 'Explained: odometer entered wrongly', 'Charged to driver'], full: true }, { k: 'note', label: 'Note', type: 'textarea', full: true }])}</div>`,
      actions: [{ label: 'Cancel' }, { label: 'Save review', kind: 'primary', onClick: (w) => { const f = P.readForm(w); e.review = { status: f.status.startsWith('Explained') ? 'Explained' : 'Charged to driver', note: f.status + (f.note ? ' · ' + f.note : ''), by: P.roleLabel(), t: Date.now() }; if (e.review.status === 'Charged to driver') D().crewLedger.push({ id: P.uid('CL'), date: e.date, crewId: e.driverId, kind: 'fine', amount: P.round2(a.excessL * e.price), ref: 'Excess fuel ' + v.reg, settled: false }); P.log('Reviewed fuel fill on ' + v.reg); P.save(); P.toast('Review saved'); P.rerender(); } }] });
  });
  P.action('newFuel', (vid) => {
    const d = D(); const vs = d.vehicles.filter((v) => v.status === 'active');
    P.modal({ title: 'Record fuel fill', body: P.form([
      { k: 'v', label: 'Vehicle', type: 'select', options: vs.map((v) => [v.id, v.reg]), value: vid }, { k: 'litres', label: 'Litres', type: 'number', min: 1, step: 0.01, req: true },
      { k: 'odo', label: 'Odometer (km)', type: 'number', min: 0, req: true }, { k: 'price', label: 'Price a litre (KES)', type: 'number', step: 0.01, value: P.diesel(), req: true },
      { k: 'station', label: 'Station', value: 'Allsops service station' }, { k: 'paidBy', label: 'Paid by', type: 'select', options: ['Cash from collections', 'Fuel card', 'SACCO fuel account'] }, { k: 'receipt', label: 'Receipt number' }]),
      actions: [{ label: 'Cancel' }, { label: 'Save fill', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w); const v = P.veh(f.v); const last = d.fuel.filter((x) => x.vehicleId === v.id).sort((a, b) => b.t - a.t)[0];
        if (last && f.odo <= last.odo) { P.toast(`Odometer must be above the last fill (${P.n0(last.odo)} km)`, 'err'); return false; }
        const e = { id: P.uid('F'), date: P.today(), t: Date.now(), vehicleId: v.id, litres: f.litres, price: f.price, amount: P.round2(f.litres * f.price), odo: f.odo, station: f.station, paidBy: f.paidBy, driverId: v.driverId, receipt: f.receipt, review: null };
        d.fuel.push(e); if (f.odo > v.odo) v.odo = f.odo; const c = P.dayRec(v.id, P.today()); if (c && f.paidBy === 'Cash from collections') c.fuelCash = P.round2((c.fuelCash || 0) + e.amount);
        const a = FL.fuelAnalysis(d.fuel, v, d.settings.fuelTolerance).find((x) => x.id === e.id);
        const fm = FL.fuelMonth(v, d.fuel, P.today().slice(0, 7)); if (fm.overL || fm.overKes) a.flags.push(`Over this month's limit (${P.n0(fm.litres)} of ${P.n0(fm.limitL)} L)`);
        P.log('Fuel fill for ' + v.reg); P.save(); P.toast(a.flags.length ? 'Saved and flagged: ' + a.flags[0] : `Saved · ${a.kmpl ? P.n2(a.kmpl) + ' km/L' : 'first fill'}`, a.flags.length ? 'err' : 'ok'); P.rerender();
      } }] });
  });

  /* ---------------- maintenance ---------------- */
  const JOB_FLOW = ['Open', 'In progress', 'Awaiting approval', 'Approved', 'Completed'];
  function jobsTable(id, jobs) {
    const d = D();
    return `<section class="card">${P.table(id, { rows: jobs.map((j) => Object.assign({ v: P.veh(j.vehicleId), tot: FL.jobTotals(j, d).total }, j)), rowAct: 'openJob', sort: 'opened', dir: -1, exportName: 'Job cards', search: ['no', (x) => x.v.reg, 'complaint'],
      filters: [{ k: 'status', label: 'Status', options: JOB_FLOW }, { k: 'type', label: 'Type', options: ['Service', 'Repair', 'Tyres', 'Accident repair'] }],
      cols: [{ k: 'no', label: 'Job card', fmt: (j) => `<span class="mono strong">${esc(j.no)}</span>` }, { k: 'opened', label: 'Opened', fmt: (j) => P.dm(j.opened) }, { k: 'veh', label: 'Vehicle', val: (j) => j.v.reg, fmt: (j) => esc(j.v.reg) }, { k: 'type', label: 'Type' }, { k: 'complaint', label: 'Work', fmt: (j) => `<span class="small">${esc(j.complaint)}</span>` }, { k: 'garage', label: 'Garage', val: (j) => P.garage(j.garageId).name, fmt: (j) => `<span class="small">${esc(P.garage(j.garageId).name)}</span>` }, { k: 'tot', label: 'Total', num: true, fmt: (j) => P.n0(j.tot) }, { k: 'payer', label: 'Charged to', fmt: (j) => ({ owner: 'Owner', sacco: 'SACCO' }[j.payer]) }, { k: 'status', label: 'Status', fmt: (j) => P.badge(j.status, j.status === 'Completed' ? 'ok' : j.status === 'Awaiting approval' ? 'warn' : 'info') }] })}</section>`;
  }
  P.route('maintenance', (args, q) => {
    const d = D(); const tab = q.tab || 'schedule';
    const sched = d.vehicles.map((v) => Object.assign({ s: FL.serviceStatus(v) }, v)).sort((a, b) => a.s.left - b.s.left);
    const open = d.jobs.filter((j) => j.status !== 'Completed');
    const head = P.head('Maintenance', 'Service schedules by distance and job cards from opening to approval and completion. Completed jobs are charged to the owner statement or the SACCO.', `<button class="btn primary" data-act="newJob">${P.icon('plus')}New job card</button>`);
    const kpis = `<div class="kpis">${P.kpi('Services overdue', String(sched.filter((v) => v.s.k === 'overdue').length), 'Past the 5,000 km interval', sched.some((v) => v.s.k === 'overdue') ? 'alert' : 'good')}${P.kpi('Services due', String(sched.filter((v) => v.s.k === 'due').length), 'Within 800 km')}${P.kpi('Open job cards', String(open.length), `${open.filter((j) => j.status === 'Awaiting approval').length} awaiting approval`)}${P.kpi('Spent, 30 days', P.kes(P.sum(d.jobs.filter((j) => j.status === 'Completed' && j.closed >= P.addDays(P.today(), -29)), (j) => FL.jobTotals(j, d).total)))}</div>`;
    const tabs = P.tabs([['schedule', 'Service schedule'], ['jobs', 'Job cards'], ['inspections', 'Inspections']], tab, '#/maintenance?tab=');
    if (tab === 'jobs') return head + kpis + tabs + jobsTable('jobT', d.jobs);
    if (tab === 'inspections') return head + kpis + tabs + `<div class="note info" style="margin-bottom:14px">${P.icon('info')} Drivers check the vehicle before the first trip each day. A mechanic inspects every vehicle weekly, and the records are kept for at least six months (PSV Regulations 2014, reg. 7). A failed item opens a job card.</div><div class="row" style="margin-bottom:12px"><button class="btn primary" data-act="newInspection">${P.icon('clipboard-check')}Record inspection</button></div>` + inspTable('inspT', d.inspections);
    return head + kpis + tabs + `<section class="card">${P.table('schedT', { rows: sched, exportName: 'Service schedule', search: ['reg'], cols: [
      { k: 'reg', label: 'Vehicle', fmt: (v) => P.vLink(v) }, { k: 'odo', label: 'Odometer', num: true, fmt: (v) => P.n0(v.odo) }, { k: 'last', label: 'Last service', val: (v) => v.lastServiceKm, fmt: (v) => `${P.n0(v.lastServiceKm)} km<div class="cell-sub">${P.dmy(v.lastServiceDate)}</div>` },
      { k: 'next', label: 'Next at', num: true, val: (v) => v.s.next, fmt: (v) => P.n0(v.s.next) }, { k: 'left', label: 'Remaining', num: true, val: (v) => v.s.left, fmt: (v) => `<span class="${v.s.k === 'overdue' ? 'neg strong' : v.s.k === 'due' ? 'warn-t strong' : ''}">${P.n0(v.s.left)} km</span>` },
      { k: 'bar', label: 'Interval used', nosort: true, noexport: true, fmt: (v) => P.meter(v.serviceIntervalKm - v.s.left, v.serviceIntervalKm, v.s.k === 'overdue' ? 'err' : v.s.k === 'due' ? 'warn' : 'ok') },
      { k: 'act', label: '', nosort: true, noexport: true, fmt: (v) => (v.s.k !== 'ok' ? `<button class="btn sm primary" data-act="newJob" data-id="${v.id}:service">Book service</button>` : '') }] })}</section>`;
  });
  function inspTable(id, list) {
    return `<section class="card">${P.table(id, { rows: list.map((i) => Object.assign({ v: P.veh(i.vehicleId) }, i)), sort: 't', dir: -1, exportName: 'Vehicle inspections', search: [(x) => x.v.reg, (x) => P.crewOf(x.by) ? P.crewOf(x.by).name : x.by],
      filters: [{ k: 'kind', label: 'Type', options: [['pretrip', 'Daily pre-trip'], ['weekly', 'Weekly defect inspection']] }, { k: 'result', label: 'Result', options: [['pass', 'Passed'], ['fail', 'Defects found']] }],
      cols: [{ k: 't', label: 'When', text: (x) => P.dmyhm(x.t), fmt: (x) => P.dmyhm(x.t) }, { k: 'veh', label: 'Vehicle', val: (x) => x.v.reg, fmt: (x) => P.vLink(x.v) }, { k: 'kind', label: 'Type', fmt: (x) => (x.kind === 'pretrip' ? 'Daily pre-trip' : 'Weekly defect inspection') }, { k: 'by', label: 'Done by', val: (x) => (P.crewOf(x.by) ? P.crewOf(x.by).name : x.by), fmt: (x) => esc(P.crewOf(x.by) ? P.crewOf(x.by).name : x.by) },
        { k: 'defects', label: 'Defects', val: (x) => x.defects.map((d) => P.ITEMS.find((i) => i[0] === d.k)[1]).join('; '), fmt: (x) => (x.defects.length ? x.defects.map((d) => `<div class="small">${esc(P.ITEMS.find((i) => i[0] === d.k)[1])}${d.note ? ': ' + esc(d.note) : ''}</div>`).join('') : '<span class="muted small">None</span>') },
        { k: 'result', label: 'Result', fmt: (x) => (x.result === 'pass' ? P.badge('Passed', 'ok') : P.badge('Defects', 'err')) + (x.jobId ? ` <a class="small" href="#/job/${x.jobId}">Job card</a>` : '') }] })}</section>`;
  }
  P.inspTable = inspTable;
  P.inspectModal = (vid, kind, by) => {
    const d = D(); const vs = vid ? [P.veh(vid)] : d.vehicles.filter((v) => v.status !== 'parked');
    P.modal({ title: kind === 'weekly' ? 'Weekly defect inspection' : 'Pre-trip check', sub: kind === 'weekly' ? 'By a qualified mechanic. Untick anything that fails.' : 'Before the first trip. Untick anything that is not right.', wide: true,
      body: `${vid ? '' : P.form([{ k: 'v', label: 'Vehicle', type: 'select', options: vs.map((v) => [v.id, v.reg]) }, { k: 'kind', label: 'Type', type: 'select', options: [['weekly', 'Weekly defect inspection'], ['pretrip', 'Daily pre-trip']], value: kind || 'weekly' }])}
        <div class="chk-list" style="margin-top:12px">${P.ITEMS.map(([k, label]) => `<div class="chk-row"><input type="checkbox" id="ck_${k}" data-ck="${k}" checked><label for="ck_${k}">${esc(label)}</label><input type="text" data-cn="${k}" placeholder="Note if failed" aria-label="Note for ${esc(label)}" style="max-width:220px"></div>`).join('')}</div>
        <div style="margin-top:12px">${P.form([{ k: 'odo', label: 'Odometer (km)', type: 'number', min: 0, value: vid ? P.veh(vid).odo : '', full: true }])}</div>`,
      actions: [{ label: 'Cancel' }, { label: 'Save inspection', kind: 'primary', onClick: (w) => {
        const f = P.readForm(w); const v = P.veh(vid || f.v); const kd = vid ? kind : f.kind;
        const defects = [...w.querySelectorAll('[data-ck]')].filter((x) => !x.checked).map((x) => ({ k: x.dataset.ck, note: (w.querySelector(`[data-cn="${x.dataset.ck}"]`).value || '').trim() }));
        const ins = { id: P.uid('IN'), kind: kd, date: P.today(), t: Date.now(), vehicleId: v.id, by: kd === 'pretrip' ? (by || v.driverId) : 'SACCO workshop mechanic', odo: Number(f.odo) || v.odo, defects, result: defects.length ? 'fail' : 'pass', jobId: null };
        if (defects.length) { const no = 'JC-' + (Math.max(...d.jobs.map((j) => parseInt(j.no.slice(3), 10))) + 1); const j = { id: P.uid('J'), no, vehicleId: v.id, opened: P.today(), closed: '', type: 'Repair', complaint: 'Inspection defects: ' + defects.map((x) => P.ITEMS.find((i) => i[0] === x.k)[1] + (x.note ? ' (' + x.note + ')' : '')).join('; '), odo: v.odo, garageId: 'G4', lines: [], status: 'Open', payer: v.ownerId ? 'owner' : 'sacco', approvedBy: '', notes: 'Opened from inspection ' + ins.id }; d.jobs.push(j); ins.jobId = j.id; }
        d.inspections.push(ins); P.log(`${kd === 'weekly' ? 'Weekly inspection' : 'Pre-trip check'} for ${v.reg}: ${ins.result}`); P.save();
        P.toast(defects.length ? `${defects.length} defect${defects.length > 1 ? 's' : ''} recorded. Job card opened; do not run the vehicle until fixed.` : 'Inspection passed', defects.length ? 'err' : 'ok'); P.rerender();
      } }] });
  };
  P.action('newInspection', () => P.inspectModal(null, 'weekly'));
  P.action('preTrip', (key) => { const [vid, cid] = key.split(':'); P.inspectModal(vid, 'pretrip', cid); });
  P.action('openJob', (id) => P.go('#/job/' + id));
  P.action('newJob', (key) => {
    const d = D(); const [vid, kind] = (key || '').split(':');
    P.modal({ title: 'New job card', body: P.form([
      { k: 'v', label: 'Vehicle', type: 'select', options: d.vehicles.map((v) => [v.id, v.reg]), value: vid || d.vehicles[0].id }, { k: 'type', label: 'Type', type: 'select', options: ['Service', 'Repair', 'Tyres', 'Accident repair'], value: kind === 'service' ? 'Service' : 'Repair' },
      { k: 'complaint', label: 'Work needed', value: kind === 'service' ? '5,000 km service' : '', req: true, full: true }, { k: 'garageId', label: 'Garage', type: 'select', options: d.garages.map((g) => [g.id, g.name + (g.vatRegistered ? ' (VAT-registered)' : '')]) },
      { k: 'payer', label: 'Charge to', type: 'select', options: [['owner', 'Owner statement'], ['sacco', 'SACCO']] }]),
      actions: [{ label: 'Cancel' }, { label: 'Open job card', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w); const v = P.veh(f.v); const no = 'JC-' + (Math.max(...d.jobs.map((j) => parseInt(j.no.slice(3), 10))) + 1);
        const j = { id: P.uid('J'), no, vehicleId: v.id, opened: P.today(), closed: '', type: f.type, complaint: f.complaint, odo: v.odo, garageId: f.garageId, lines: f.type === 'Service' ? [{ kind: 'part', desc: 'Engine oil 15W-40', qty: v.seats > 14 ? 12 : 7, unit: 780 }, { kind: 'part', desc: 'Oil filter', qty: 1, unit: 1350 }, { kind: 'part', desc: 'Diesel filter', qty: 1, unit: 1800 }, { kind: 'labour', desc: 'Service labour', qty: 1, unit: 2000 }] : [], status: 'Open', payer: v.ownerId ? f.payer : 'sacco', approvedBy: '', notes: '' };
        d.jobs.push(j); P.log('Opened ' + no + ' for ' + v.reg); P.save(); P.toast(no + ' opened'); P.go('#/job/' + j.id);
      } }] });
  });
  P.navAlias.job = 'maintenance'; P.navAlias.vehicle = 'vehicles';
  P.route('job', (args) => {
    const d = D(); const j = d.jobs.find((x) => x.id === args[0]); if (!j) return '<p>Job card not found.</p>'; const v = P.veh(j.vehicleId); const g = P.garage(j.garageId); const tot = FL.jobTotals(j, d);
    const idx = JOB_FLOW.indexOf(j.status); const next = JOB_FLOW[idx + 1]; const editable = j.status === 'Open' || j.status === 'In progress';
    const steps = `<div class="row small" style="gap:6px;margin-bottom:16px">${JOB_FLOW.map((s, i) => `<span class="badge ${i < idx ? 'ok' : i === idx ? 'brand' : ''}">${i + 1}. ${s}</span>`).join('')}</div>`;
    const nextBtn = next ? (next === 'Approved' ? `<button class="btn primary" data-act="jobNext" data-id="${j.id}">${P.icon('check')}Approve ${P.kes(tot.total)}</button><button class="btn" data-act="jobReject" data-id="${j.id}">Send back</button>` : `<button class="btn primary" data-act="jobNext" data-id="${j.id}">${{ 'In progress': 'Start work', 'Awaiting approval': 'Submit for approval', Completed: 'Mark completed' }[next]}</button>`) : '';
    return `<div class="crumb"><a href="#/maintenance?tab=jobs">Job cards</a> / ${esc(j.no)}</div>${P.head(`${esc(j.no)} · ${esc(v.reg)}`, `${esc(j.type)} · opened ${P.dmy(j.opened)} at ${P.n0(j.odo)} km · ${esc(g.name)}`, `<button class="btn" data-act="printJob" data-id="${j.id}">${P.icon('printer')}Print</button>${nextBtn}`)}${steps}
      <div class="g-main">
        ${P.card('Work and costs', `<p><b>Work needed:</b> ${esc(j.complaint)}</p><div class="tbl-scroll"><table class="stackable"><thead><tr><th>Item</th><th>Kind</th><th class="num">Qty</th><th class="num">Unit (KES)</th><th class="num">Amount</th>${editable ? '<th></th>' : ''}</tr></thead><tbody>${j.lines.map((l, i) => `<tr><td data-label="Item">${esc(l.desc)}</td><td data-label="Kind">${l.kind === 'part' ? 'Part' : 'Labour'}</td><td data-label="Qty" class="num">${l.qty}</td><td data-label="Unit" class="num">${P.n0(l.unit)}</td><td data-label="Amount" class="num">${P.n0(l.qty * l.unit)}</td>${editable ? `<td data-label=""><button class="btn sm ghost" data-act="jobDelLine" data-id="${j.id}:${i}" aria-label="Remove line">${P.icon('trash-2')}</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="6" class="empty">No lines yet</td></tr>`}</tbody>
          <tfoot><tr><td data-label="">Subtotal</td><td></td><td></td><td></td><td class="num" data-label="Subtotal">${P.n0(tot.sub)}</td>${editable ? '<td></td>' : ''}</tr><tr><td data-label="">VAT (${esc(tot.vatLabel)})</td><td></td><td></td><td></td><td class="num" data-label="VAT">${P.n0(tot.vat)}</td>${editable ? '<td></td>' : ''}</tr><tr><td data-label="">Total</td><td></td><td></td><td></td><td class="num" data-label="Total">${P.n0(tot.total)}</td>${editable ? '<td></td>' : ''}</tr></tfoot></table></div>
          ${editable ? `<div class="row" style="margin-top:12px"><button class="btn sm" data-act="jobAddLine" data-id="${j.id}">${P.icon('plus')}Add part or labour</button></div>` : ''}`)}
        ${P.card('Job details', P.dl([['Status', P.badge(j.status, j.status === 'Completed' ? 'ok' : 'info')], ['Charged to', j.payer === 'owner' ? 'Owner statement · ' + esc(P.ownerName(v)) : 'SACCO'], ['Approved by', esc(j.approvedBy || '—')], ['Closed', P.dmy(j.closed)], ['Garage phone', `<span class="mono">${esc(g.phone)}</span>`], ['Notes', esc(j.notes || '—')]]))}
      </div>`;
  });
  P.action('jobAddLine', (id) => { const j = D().jobs.find((x) => x.id === id); P.modal({ title: 'Add line', body: P.form([{ k: 'desc', label: 'Description', req: true, full: true }, { k: 'kind', label: 'Kind', type: 'select', options: [['part', 'Part'], ['labour', 'Labour']] }, { k: 'qty', label: 'Quantity', type: 'number', min: 0.1, step: 0.1, value: 1, req: true }, { k: 'unit', label: 'Unit price (KES, before VAT)', type: 'number', min: 0, req: true }]), actions: [{ label: 'Cancel' }, { label: 'Add', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; j.lines.push(P.readForm(w)); P.save(); P.rerender(); } }] }); });
  P.action('jobDelLine', (key) => { const [id, i] = key.split(':'); const j = D().jobs.find((x) => x.id === id); j.lines.splice(+i, 1); P.save(); P.rerender(); });
  P.action('jobNext', (id) => {
    const j = D().jobs.find((x) => x.id === id); const next = JOB_FLOW[JOB_FLOW.indexOf(j.status) + 1]; const v = P.veh(j.vehicleId);
    if (next === 'Awaiting approval' && !j.lines.length) { P.toast('Add the parts and labour first', 'err'); return; }
    j.status = next; if (next === 'Approved') j.approvedBy = P.roleLabel();
    if (next === 'In progress' && j.type !== 'Service') v.status = 'garage';
    if (next === 'Completed') { j.closed = P.today(); if (j.type === 'Service') { v.lastServiceKm = v.odo; v.lastServiceDate = P.today(); } if (v.status === 'garage') v.status = 'active'; }
    P.log(`${j.no}: ${next}`); P.save(); P.toast(`${j.no} · ${next}`); P.rerender();
  });
  P.action('jobReject', (id) => { const j = D().jobs.find((x) => x.id === id); j.status = 'In progress'; j.notes = (j.notes ? j.notes + ' ' : '') + 'Sent back for a revised quote.'; P.save(); P.toast('Sent back to the garage'); P.rerender(); });
  P.action('printJob', (id) => { const d = D(); const j = d.jobs.find((x) => x.id === id); const v = P.veh(j.vehicleId); const g = P.garage(j.garageId); const tot = FL.jobTotals(j, d);
    P.print(`<div class="doc-head"><div><h1>Job card ${esc(j.no)}</h1><div>${esc(d.settings.name)} · ${esc(d.settings.office)}</div></div><div class="right"><b>${esc(v.reg)}</b><br>${esc(v.model)}<br>Odometer ${P.n0(j.odo)} km</div></div>
      <p><b>Garage:</b> ${esc(g.name)} · <b>Type:</b> ${esc(j.type)} · <b>Opened:</b> ${P.dmy(j.opened)} · <b>Status:</b> ${esc(j.status)}</p><p><b>Work needed:</b> ${esc(j.complaint)}</p>
      <table><thead><tr><th>Item</th><th>Kind</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Amount</th></tr></thead><tbody>${j.lines.map((l) => `<tr><td>${esc(l.desc)}</td><td>${l.kind === 'part' ? 'Part' : 'Labour'}</td><td class="num">${l.qty}</td><td class="num">${P.n0(l.unit)}</td><td class="num">${P.n0(l.qty * l.unit)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="4">Subtotal</td><td class="num">${P.n0(tot.sub)}</td></tr><tr><td colspan="4">VAT (${esc(tot.vatLabel)})</td><td class="num">${P.n0(tot.vat)}</td></tr><tr><td colspan="4">Total</td><td class="num">${P.n0(tot.total)}</td></tr></tfoot></table>
      <p style="margin-top:30px">Approved by: ${esc(j.approvedBy || '________________')} &nbsp;&nbsp; Charged to: ${j.payer === 'owner' ? 'Owner, ' + esc(P.ownerName(v)) : 'SACCO'}</p>`, j.no); });

  /* ---------------- fines and incidents ---------------- */
  function finesTable(id, list) {
    return `<section class="card">${P.table(id, { rows: list.map((f) => Object.assign({ v: P.veh(f.vehicleId) }, f)), sort: 'date', dir: -1, exportName: 'Fines and incidents', search: ['offence', 'ref', (x) => x.v.reg, (x) => P.crewName(x.crewId)],
      filters: [{ k: 'type', label: 'Type', options: ['Traffic fine', 'County fine', 'Speeding (GPS)', 'Accident', 'Passenger complaint'] }, { k: 'status', label: 'Status', options: [['unpaid', 'Unpaid'], ['paid', 'Paid'], ['deducted', 'Deducted from pay'], ['warning', 'Warning'], ['disputed', 'Under claim or dispute']] }],
      cols: [{ k: 'date', label: 'Date', fmt: (f) => P.dm(f.date) }, { k: 'ref', label: 'Ref', fmt: (f) => `<span class="mono">${esc(f.ref)}</span>` }, { k: 'veh', label: 'Vehicle', val: (f) => f.v.reg, fmt: (f) => esc(f.v.reg) }, { k: 'crew', label: 'Crew', val: (f) => P.crewName(f.crewId), fmt: (f) => esc(P.crewName(f.crewId)) }, { k: 'type', label: 'Type' }, { k: 'offence', label: 'Offence or incident', fmt: (f) => `<span class="small">${esc(f.offence)}</span><div class="cell-sub">${esc(f.location || '')}</div>` }, { k: 'amount', label: 'Amount', num: true, fmt: (f) => (f.amount ? P.n0(f.amount) : '—') }, { k: 'payer', label: 'Paid by', fmt: (f) => ({ driver: 'Driver', conductor: 'Conductor', owner: 'Owner', sacco: 'SACCO' }[f.payer]) },
        { k: 'ntsa', label: 'NTSA report', nosort: true, noexport: true, fmt: (f) => (f.type !== 'Accident' ? '' : f.ntsa ? `<button class="btn sm" data-act="crashReport" data-id="${f.id}">Reported</button>` : `<button class="btn sm primary" data-act="crashReport" data-id="${f.id}">Report to NTSA</button>`) },
        { k: 'status', label: 'Status', fmt: (f) => (f.status === 'unpaid' ? `<button class="btn sm" data-act="fineSettle" data-id="${f.id}">Settle</button>` : P.badge({ paid: 'Paid', deducted: 'Deducted', warning: 'Warning', disputed: 'Claim open' }[f.status], { paid: 'ok', deducted: 'ok', warning: '', disputed: 'warn' }[f.status])) }] })}</section>`;
  }
  P.route('fines', () => {
    const d = D(); const t = P.today(); const m = t.slice(0, 7);
    return `${P.head('Fines and incidents', 'Traffic and county fines, GPS speeding records, accidents and passenger complaints, with who pays. Amounts follow the Traffic (Minor Offences) Rules instant-fine list.', `<button class="btn primary" data-act="newFine">${P.icon('plus')}Record</button>`)}
      <div class="kpis">${P.kpi('Unpaid fines', P.kes(P.sum(d.fines.filter((f) => f.status === 'unpaid'), (f) => f.amount)), `${d.fines.filter((f) => f.status === 'unpaid').length} records`, d.fines.some((f) => f.status === 'unpaid') ? 'alert' : '')}${P.kpi('Fines this month', P.kes(P.sum(d.fines.filter((f) => f.date.startsWith(m)), (f) => f.amount)))}${P.kpi('Speeding records, 30 days', String(d.fines.filter((f) => f.type === 'Speeding (GPS)' && f.date >= P.addDays(t, -29)).length))}${P.kpi('Open claims', String(d.fines.filter((f) => f.status === 'disputed').length))}</div>
      ${finesTable('fineT', d.fines)}`;
  });
  const OFFENCES = [['Exceeding limit by 6–10 km/h', 500], ['Exceeding limit by 11–15 km/h', 3000], ['Exceeding limit by 16–20 km/h', 10000], ['Touting', 3000], ['Failure to wear badge and uniform', 2000], ['Picking or dropping passengers at an undesignated place', 3000], ['Driver using a mobile phone while moving', 2000], ['Failure to fit a prescribed speed governor', 10000], ['Employing an unlicensed driver or conductor', 10000], ['Failure to carry a fire extinguisher', 2000], ['Failure to refund fare for an incomplete journey', 3000], ['Other', 0]];
  P.fineModal = (pre, after) => {
    const d = D(); pre = pre || {};
    P.modal({ title: 'Record fine or incident', wide: true, body: P.form([
      { k: 'date', label: 'Date', type: 'date', value: pre.date || P.today(), req: true }, { k: 'type', label: 'Type', type: 'select', options: ['Traffic fine', 'County fine', 'Speeding (GPS)', 'Accident', 'Passenger complaint'], value: pre.type || 'Traffic fine' },
      { k: 'vehicleId', label: 'Vehicle', type: 'select', options: d.vehicles.map((v) => [v.id, v.reg]), value: pre.vehicleId }, { k: 'crewId', label: 'Crew member', type: 'select', options: d.crew.map((c) => [c.id, c.name + ' · ' + (c.role === 'driver' ? 'Driver' : 'Conductor')]), value: pre.crewId },
      { k: 'preset', label: 'Offence (instant-fine list)', type: 'select', options: OFFENCES.map(([o, a]) => [o, a ? `${o} · KES ${P.n0(a)}` : o]), full: true },
      { k: 'offence', label: 'Description', value: pre.offence || '', req: true, full: true }, { k: 'amount', label: 'Amount (KES)', type: 'number', min: 0, value: pre.amount != null ? pre.amount : '', req: true },
      { k: 'payer', label: 'Who pays', type: 'select', options: [['driver', 'Driver (deduct)'], ['conductor', 'Conductor (deduct)'], ['owner', 'Owner statement'], ['sacco', 'SACCO']], value: pre.payer || 'driver' },
      { k: 'status', label: 'Status', type: 'select', options: [['unpaid', 'Unpaid'], ['paid', 'Paid'], ['warning', 'Warning only'], ['disputed', 'Claim or dispute open']], value: pre.status || 'unpaid' }, { k: 'location', label: 'Location', value: pre.location || '' },
      { k: 'notes', label: 'Notes (police abstract, OB number, insurer claim)', type: 'textarea', value: pre.notes || '', full: true }]),
      onOpen: (w) => { const ps = w.querySelector('[name=preset]'); ps.onchange = () => { const o = OFFENCES.find((x) => x[0] === ps.value); if (o && o[0] !== 'Other') { w.querySelector('[name=offence]').value = o[0]; w.querySelector('[name=amount]').value = o[1]; } }; },
      actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (w) => {
        if (!P.validate(w)) return false; const f = P.readForm(w); delete f.preset;
        const rec = Object.assign({ id: P.uid('FN'), ref: 'INC-' + (2700 + d.fines.length) }, f); d.fines.push(rec);
        if ((f.payer === 'driver' || f.payer === 'conductor') && f.amount > 0 && f.status === 'unpaid') d.crewLedger.push({ id: P.uid('CL'), date: f.date, crewId: f.crewId, kind: 'fine', amount: f.amount, ref: rec.ref + ' ' + f.offence.slice(0, 30), settled: false });
        P.log('Recorded ' + rec.ref); P.save(); P.toast(rec.ref + ' saved'); if (after) after(rec); P.rerender();
      } }] });
  };
  P.action('newFine', () => P.fineModal());
  P.action('fineSettle', (id) => { const f = D().fines.find((x) => x.id === id); P.modal({ title: `Settle ${f.ref}`, body: `<p>${esc(f.offence)} · ${P.kes(f.amount)}</p>` + P.form([{ k: 'how', label: 'How it was settled', type: 'select', options: [['paid', 'Paid on eCitizen or at court'], ['deducted', 'Deducted from crew pay']] }, { k: 'receipt', label: 'Receipt or reference' }]), actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (w) => { const v = P.readForm(w); f.status = v.how; if (v.receipt) f.notes = (f.notes ? f.notes + ' ' : '') + 'Receipt ' + v.receipt; D().crewLedger.filter((l) => l.ref.startsWith(f.ref)).forEach((l) => { l.settled = true; }); P.log('Settled ' + f.ref); P.save(); P.toast('Settled'); P.rerender(); } }] }); });
})();
/* Pentarch Fleet: work tickets and charters.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL; const D = () => P.D(); const esc = P.esc;
  const FLOW = ['Requested', 'Approved', 'Out', 'Closed'];
  const stB = (s) => P.badge(s, { Requested: 'warn', Approved: 'info', Out: 'brand', Closed: 'ok', Declined: 'err' }[s]);
  P.route('worktickets', () => {
    const d = D(); const list = d.workTickets.map((t) => Object.assign({ v: P.veh(t.vehicleId), c: FL.workTicketCharge(t) }, t));
    const closed = list.filter((t) => t.status === 'Closed');
    return `${P.head('Work tickets and charters', 'Requests to use a vehicle outside its normal route: charters, staff transport and company trips. Each one is approved, assigned a vehicle and driver, and closed with the odometer and fuel drawn; distance is charged to the customer or department.', `<button class="btn primary" data-act="newWT">${P.icon('plus')}New request</button>`)}
      <div class="kpis">${P.kpi('Waiting for approval', String(list.filter((t) => t.status === 'Requested').length), '', list.some((t) => t.status === 'Requested') ? 'alert' : '')}${P.kpi('Approved or out', String(list.filter((t) => t.status === 'Approved' || t.status === 'Out').length))}${P.kpi('Closed this month', String(closed.filter((t) => t.depart.slice(0, 7) === P.today().slice(0, 7)).length))}${P.kpi('Charged, closed tickets', P.kes(P.sum(closed, (t) => t.c.charge)), `${P.n0(P.sum(closed, (t) => t.c.km))} km`)}</div>
      <section class="card">${P.table('wtT', { rows: list, rowAct: 'openWT', sort: 'depart', dir: -1, exportName: 'Work tickets', search: ['no', 'dept', 'purpose', 'dest', (x) => (x.v ? x.v.reg : '')],
        filters: [{ k: 'status', label: 'Status', options: FLOW.concat(['Declined']) }, { k: 'type', label: 'Type', options: ['Charter', 'Staff transport', 'Company trip'] }],
        cols: [{ k: 'no', label: 'Ticket', fmt: (t) => `<span class="mono strong">${esc(t.no)}</span>` }, { k: 'depart', label: 'Departs', fmt: (t) => `${P.dm(t.depart.slice(0, 10))} <span class="mono">${t.depart.slice(11)}</span>` }, { k: 'dept', label: 'Customer or department', fmt: (t) => `${esc(t.dept)}<div class="cell-sub">${esc(t.type)} · ${esc(t.costCentre)}</div>` }, { k: 'dest', label: 'Destination', fmt: (t) => `${esc(t.dest)}<div class="cell-sub">${esc(t.purpose)}</div>` }, { k: 'veh', label: 'Vehicle', val: (t) => (t.v ? t.v.reg : ''), fmt: (t) => (t.v ? esc(t.v.reg) : '<span class="muted">Not assigned</span>') }, { k: 'km', label: 'km', num: true, val: (t) => t.c.km, fmt: (t) => (t.c.km ? P.n0(t.c.km) : '—') }, { k: 'charge', label: 'Charge', num: true, val: (t) => t.c.charge, fmt: (t) => (t.ratePerKm ? P.n0(t.c.charge) : '<span class="muted">Internal</span>') }, { k: 'status', label: 'Status', fmt: (t) => stB(t.status) }] })}</section>`;
  });
  P.action('openWT', (id) => P.go('#/workticket/' + id));
  P.navAlias.workticket = 'worktickets';
  P.route('workticket', (args) => {
    const d = D(); const t = d.workTickets.find((x) => x.id === args[0]); if (!t) return '<p>Not found.</p>'; const v = P.veh(t.vehicleId); const c = FL.workTicketCharge(t);
    const acts = { Requested: `<button class="btn" data-act="declineWT" data-id="${t.id}">Decline</button><button class="btn primary" data-act="approveWT" data-id="${t.id}">${P.icon('check')}Approve and assign</button>`, Approved: `<button class="btn primary" data-act="outWT" data-id="${t.id}">${P.icon('log-out')}Vehicle out</button>`, Out: `<button class="btn primary" data-act="closeWT" data-id="${t.id}">${P.icon('log-in')}Close ticket</button>` }[t.status] || '';
    return `<div class="crumb"><a href="#/worktickets">Work tickets</a> / ${esc(t.no)}</div>${P.head(`${esc(t.no)} ${stB(t.status)}`, `${esc(t.type)} · ${esc(t.dept)} · ${esc(t.purpose)}`, `<button class="btn" data-act="printWT" data-id="${t.id}">${P.icon('printer')}Print work ticket</button>${acts}`)}
      <div class="row small" style="gap:6px;margin-bottom:16px">${FLOW.map((s, i) => `<span class="badge ${i < FLOW.indexOf(t.status) ? 'ok' : i === FLOW.indexOf(t.status) ? 'brand' : ''}">${i + 1}. ${s}</span>`).join('')}</div>
      <div class="grid2">${P.card('Request', P.dl([['Requested by', esc(t.requestedBy)], ['Cost centre', esc(t.costCentre)], ['Destination', esc(t.dest)], ['Departs', `${P.dmy(t.depart.slice(0, 10))} ${t.depart.slice(11)}`], ['Returns', `${P.dmy(t.ret.slice(0, 10))} ${t.ret.slice(11)}`], ['Passengers', String(t.pax)], ['Rate', t.ratePerKm ? `KES ${t.ratePerKm} per km` : 'Internal, not charged'], ['Notes', esc(t.notes || '—')]]))}
      ${P.card('Trip', P.dl([['Vehicle', v ? P.vLink(v) : 'Not assigned'], ['Driver', t.driverId ? P.cLink(t.driverId) : '—'], ['Approved by', esc(t.approvedBy || '—')], ['Odometer out', t.odoOut ? P.n0(t.odoOut) : '—'], ['Odometer in', t.odoIn ? P.n0(t.odoIn) : '—'], ['Distance', c.km ? P.n0(c.km) + ' km' : '—'], ['Fuel drawn', t.fuelL ? t.fuelL + ' L' : '—'], ['Charge', t.ratePerKm ? P.kes(c.charge) : '—']]))}</div>`;
  });
  P.action('newWT', () => { const d = D(); P.modal({ title: 'New work ticket request', wide: true, body: P.form([{ k: 'type', label: 'Type', type: 'select', options: ['Charter', 'Staff transport', 'Company trip'] }, { k: 'dept', label: 'Customer or department', req: true }, { k: 'costCentre', label: 'Cost centre', value: 'Private hire', req: true }, { k: 'purpose', label: 'Purpose', req: true }, { k: 'dest', label: 'Destination', req: true }, { k: 'pax', label: 'Passengers', type: 'number', min: 1, max: 70, value: 14, req: true }, { k: 'depart', label: 'Departs', type: 'datetime-local', value: P.addDays(P.today(), 1) + 'T07:00', req: true }, { k: 'ret', label: 'Returns', type: 'datetime-local', value: P.addDays(P.today(), 1) + 'T18:00', req: true }, { k: 'ratePerKm', label: 'Rate per km (KES, 0 if internal)', type: 'number', min: 0, value: 140, req: true }, { k: 'notes', label: 'Notes', type: 'textarea', full: true }]),
    actions: [{ label: 'Cancel' }, { label: 'Submit request', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; const f = P.readForm(w); if (f.ret <= f.depart) { P.toast('Return must be after departure', 'err'); return false; } const no = 'WT-' + (Math.max(...d.workTickets.map((x) => parseInt(x.no.slice(3), 10))) + 1); const t = Object.assign({ id: P.uid('WT'), no, status: 'Requested', requestedBy: f.dept, approvedBy: '', vehicleId: '', driverId: '', odoOut: 0, odoIn: 0, fuelL: 0 }, f); d.workTickets.push(t); P.log('Work ticket ' + no + ' requested'); P.save(); P.toast(no + ' submitted for approval'); P.go('#/workticket/' + t.id); } }] }); });
  P.action('approveWT', (id) => { const d = D(); const t = d.workTickets.find((x) => x.id === id); const big = d.vehicles.filter((v) => v.seats >= t.pax && v.status !== 'garage'); P.modal({ title: `Approve ${t.no}`, body: P.form([{ k: 'v', label: 'Vehicle', type: 'select', options: big.map((v) => [v.id, `${v.reg} · ${v.seats} seats${v.ownerId ? ' · member vehicle' : ''}`]), full: true }, { k: 'drv', label: 'Driver', type: 'select', options: d.crew.filter((c) => c.role === 'driver' && c.status === 'active').map((c) => [c.id, c.name]), full: true }]) + `<p class="small muted" style="margin-top:8px">Only vehicles with at least ${t.pax} seats are listed. The driver does the pre-trip check before leaving.</p>`, actions: [{ label: 'Cancel' }, { label: 'Approve', kind: 'primary', onClick: (w) => { const f = P.readForm(w); if (!f.v) { P.toast('No vehicle has enough seats', 'err'); return false; } const clash = FL.wtClash(d.workTickets, t, f.v); if (clash) { P.toast(`${P.veh(f.v).reg} is already on ${clash.no} from ${clash.depart.replace('T', ' ')} to ${clash.ret.replace('T', ' ')}`, 'err'); return false; } const dc = d.crew.find((c) => c.id === f.drv); if (dc && (dc.badgeExpiry < t.depart.slice(0, 10) || (dc.dlExpiry && dc.dlExpiry < t.depart.slice(0, 10)))) { P.toast(`${dc.name}'s licence or PSV badge will have expired by then`, 'err'); return false; } Object.assign(t, { vehicleId: f.v, driverId: f.drv, status: 'Approved', approvedBy: P.roleLabel() }); P.log(`${t.no} approved`); P.save(); P.toast(`${t.no} approved`); P.rerender(); } }] }); });
  P.action('declineWT', (id) => { const t = D().workTickets.find((x) => x.id === id); t.status = 'Declined'; t.approvedBy = P.roleLabel(); P.save(); P.toast('Declined'); P.rerender(); });
  P.action('outWT', (id) => { const t = D().workTickets.find((x) => x.id === id); const v = P.veh(t.vehicleId); P.modal({ title: `Vehicle out · ${t.no}`, body: P.form([{ k: 'odoOut', label: 'Odometer out (km)', type: 'number', min: 0, value: v.odo, req: true }]), actions: [{ label: 'Cancel' }, { label: 'Record', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; t.odoOut = P.readForm(w).odoOut; t.status = 'Out'; P.save(); P.toast('Vehicle out'); P.rerender(); } }] }); });
  P.action('closeWT', (id) => { const t = D().workTickets.find((x) => x.id === id); const v = P.veh(t.vehicleId); P.modal({ title: `Close ${t.no}`, body: P.form([{ k: 'odoIn', label: 'Odometer in (km)', type: 'number', min: t.odoOut + 1, value: t.odoOut + 120, req: true }, { k: 'fuelL', label: 'Fuel drawn (litres)', type: 'number', min: 0, value: 0, req: true }]), actions: [{ label: 'Cancel' }, { label: 'Close ticket', kind: 'primary', onClick: (w) => { if (!P.validate(w)) return false; const f = P.readForm(w); if (f.odoIn <= t.odoOut) { P.toast('Odometer in must be higher than out', 'err'); return false; } Object.assign(t, f, { status: 'Closed' }); if (f.odoIn > v.odo) v.odo = f.odoIn; const c = FL.workTicketCharge(t); P.log(`${t.no} closed: ${c.km} km`); P.save(); P.toast(`${t.no} closed · ${c.km} km${t.ratePerKm ? ' · ' + P.kes(c.charge) : ''}`); P.rerender(); } }] }); });
  P.action('printWT', (id) => { const d = D(); const t = d.workTickets.find((x) => x.id === id); const v = P.veh(t.vehicleId); const c = FL.workTicketCharge(t);
    P.print(`<div class="doc-head"><div><h1>Work ticket ${esc(t.no)}</h1><div>${esc(d.settings.name)}</div></div><div class="right"><b>${v ? esc(v.reg) : 'Vehicle not assigned'}</b><br>${esc(t.type)}</div></div><table class="st-table"><tbody>${[['Customer or department', t.dept], ['Cost centre', t.costCentre], ['Purpose', t.purpose], ['Destination', t.dest], ['Departs', t.depart.replace('T', ' ')], ['Returns', t.ret.replace('T', ' ')], ['Passengers', t.pax], ['Driver', t.driverId ? P.crewName(t.driverId) : ''], ['Approved by', t.approvedBy], ['Odometer out', t.odoOut || ''], ['Odometer in', t.odoIn || ''], ['Distance (km)', c.km || ''], ['Fuel drawn (litres)', t.fuelL || ''], ['Charge', t.ratePerKm ? 'KES ' + P.n0(c.charge) + ' at KES ' + t.ratePerKm + '/km' : 'Internal']].map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p style="margin-top:30px">Driver signature: ______________ &nbsp; Transport officer: ______________</p>`, t.no); });
})();
