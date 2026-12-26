/* Pentarch Solar Field — surveys, scheduling, crews, materials, commissioning, handover, warranties, service calls. */
(function () {
  'use strict';
  const S = window.SOLAR, $ = K.$, $$ = K.$$, esc = K.esc, I = K.icon;
  const STAGES = ['Survey', 'Scheduled', 'Installing', 'Commissioning', 'Handed over'];
  const SC = { Survey: 'info', Scheduled: '', Installing: 'warn', Commissioning: 'warn', 'Handed over': 'good' };
  const VTYPES = ['Site survey', 'Installation', 'Commissioning', 'Service visit'];
  const CHECK = [
    ['Array', 'Modules fixed to rails, clamps torqued, no shading on the array', 'none'],
    ['Array', 'String polarity checked before connection', 'none'],
    ['Array', 'String open-circuit voltage (Voc) per string', 'V'],
    ['Array', 'String short-circuit current (Isc) per string', 'A'],
    ['Array', 'Insulation resistance, array to earth (≥ 1 MΩ)', 'MΩ'],
    ['Protection', 'DC isolator and breaker fitted and labelled', 'none'],
    ['Protection', 'DC and AC surge protection fitted', 'none'],
    ['Protection', 'Earth electrode resistance (≤ 10 Ω)', 'Ω'],
    ['Protection', 'Battery fuse rated to cable and inverter', 'none'],
    ['Inverter and battery', 'Inverter settings: battery type, charge limits, grid mode', 'none'],
    ['Inverter and battery', 'Battery communication (BMS) confirmed on the inverter', 'none'],
    ['Inverter and battery', 'Anti-islanding: inverter stops exporting when grid is off (grid-tie and hybrid)', 'none'],
    ['Wiring', 'Cables in conduit or trunking, glands sealed, UV-rated outdoors', 'none'],
    ['Wiring', 'Warning labels at DB, meter and isolators', 'none'],
    ['Handover', 'Client shown how to switch off safely and read the display', 'none'],
    ['Handover', 'Logger online and reporting to Pentarch Solar Monitor', 'none']
  ];
  const job = (id) => K.find('jobs', id);
  const tech = (id) => K.db.techs.find((t) => t.id === id) || { name: '—' };
  const crewName = (c) => (K.db.crews.find((x) => x.id === c) || { name: '—' }).name;
  const stockItem = (id) => K.find('stock', id);

  /* ---------- seed ---------- */
  function seed() {
    const today = new Date();
    const techs = [
      { id: 'T1', name: 'Brian Kiptoo', phone: '07•• ••• 905', cls: 'T3', lic: 'EPRA/SPV/T3/2291', expiry: K.iso(K.addDays(today, 210)), crew: 'C1' },
      { id: 'T2', name: 'Faith Wairimu', phone: '07•• ••• 384', cls: 'T3', lic: 'EPRA/SPV/T3/1874', expiry: K.iso(K.addDays(today, 38)), crew: 'C2' },
      { id: 'T3', name: 'Samuel Ouma', phone: '07•• ••• 117', cls: 'T2', lic: 'EPRA/SPV/T2/4410', expiry: K.iso(K.addDays(today, 400)), crew: 'C1' },
      { id: 'T4', name: 'Dennis Mutiso', phone: '07•• ••• 671', cls: 'T1', lic: 'EPRA/SPV/T1/6602', expiry: K.iso(K.addDays(today, -12)), crew: 'C2' },
      { id: 'T5', name: 'Grace Achola', phone: '07•• ••• 543', cls: 'T2', lic: 'EPRA/SPV/T2/3988', expiry: K.iso(K.addDays(today, 150)), crew: 'C3' }
    ];
    const crews = [{ id: 'C1', name: 'Crew A · Utawala', lead: 'T1', vehicle: 'KDK 482M' }, { id: 'C2', name: 'Crew B · Machakos', lead: 'T2', vehicle: 'KDP 917A' }, { id: 'C3', name: 'Crew C · Service', lead: 'T5', vehicle: 'KMFX 220G (motorbike)' }];
    const stock = S.catalogue.filter((c) => !['Labour', 'Pump'].includes(c.cat)).map((c, i) => ({ id: c.sku, sku: c.sku, cat: c.cat, name: c.name, unit: c.unit, qty: c.cat === 'Cable' ? 300 + (i % 4) * 100 : c.cat === 'Panel' ? 40 + i * 6 : c.cat === 'Inverter' ? 2 + (i % 3) : c.cat === 'Battery' ? 3 + (i % 3) : 20 + i, reorder: c.cat === 'Cable' ? 150 : c.cat === 'Panel' ? 16 : c.cat === 'Inverter' || c.cat === 'Battery' ? 2 : 10, cost: c.cost }));
    const J = [
      ['Wanjiru Kamau', 'Utawala', 'Nairobi', 5.5, 10.24, 'Hybrid', 'Handed over', 'C1', -40],
      ['Greenleaf Academy, Ruai', 'Ruai', 'Nairobi', 12.4, 15.36, 'Hybrid', 'Commissioning', 'C1', -2],
      ['Ruai Family Hospital', 'Ruai', 'Nairobi', 8.8, 10.24, 'Hybrid', 'Installing', 'C2', 0],
      ['Kitengela Agrovet', 'Kitengela', 'Kajiado', 4.4, 5.12, 'Hybrid', 'Scheduled', 'C2', 3],
      ['Otieno Odhiambo', 'Kitengela', 'Kajiado', 2.2, 5.12, 'Off-grid', 'Handed over', 'C1', -90],
      ['Kangundo Road Cold Store', 'Kangundo', 'Machakos', 9.9, 15.36, 'Hybrid', 'Survey', 'C2', 1],
      ['St. Monica Church, Syokimau', 'Syokimau', 'Machakos', 11.0, 0, 'Grid-tie', 'Scheduled', 'C1', 5],
      ['Mutua Musyoka farm', 'Wote', 'Makueni', 1.1, 5.12, 'Off-grid', 'Survey', 'C3', 2],
      ['Joska Barber and Salon', 'Joska', 'Machakos', 2.2, 5.12, 'Hybrid', 'Handed over', 'C2', -200],
      ['Juja Farm Fresh', 'Juja', 'Kiambu', 9.9, 10.24, 'Hybrid', 'Handed over', 'C1', -340]
    ];
    const jobs = J.map(([client, area, county, kwp, bat, type, stage, crew, d], i) => {
      const pl = S.places.find((p) => p.area === area) || S.places[0];
      const qref = { 'Wanjiru Kamau': 'DSS-Q-0001', 'Greenleaf Academy, Ruai': 'DSS-Q-0002', 'Ruai Family Hospital': 'DSS-Q-0003', 'Otieno Odhiambo': 'DSS-Q-0004', 'Kangundo Road Cold Store': 'DSS-Q-0005', 'Mutua Musyoka farm': 'DSS-Q-0006', 'Joska Barber and Salon': 'DSS-Q-0008', 'St. Monica Church, Syokimau': 'DSS-Q-0009', 'Kitengela Agrovet': 'DSS-Q-0010' }[client];
      const j = { id: 'JB-' + String(i + 101), fromQuote: qref, client, phone: S.phone(), area, county, lat: pl.lat + (i % 3) * 0.004, lng: pl.lng - (i % 2) * 0.004, kwp, bat, type, stage, crew, date: K.iso(K.addDays(today, d)), created: Date.now() - (30 + i) * 864e5, survey: null, issues: [], check: {}, sigs: {}, serials: [], notes: '' };
      if (stage !== 'Survey') j.survey = { roof: i % 3 ? 'Iron sheet (mabati)' : 'Concrete slab', orient: 'North', tilt: 10, shade: 'None', phase: kwp > 10 ? 'Three-phase' : 'Single-phase', meter: 'Prepaid (token)', meterNo: '3720' + String(100000 + i * 7919).slice(0, 7), earth: 'Existing rod, needs test', db: 'Kitchen corridor', runPV: 12 + i, runAC: 8, notes: 'Ladder access from the back yard.', photos: [], gps: { lat: j.lat, lng: j.lng, acc: 8 }, at: Date.now() - 20 * 864e5 };
      const panelsN = Math.ceil((kwp * 1000) / 550);
      if (['Installing', 'Commissioning', 'Handed over'].includes(stage)) {
        const add = (sku, q, u) => j.issues.push({ id: K.uid('I'), sku, issued: q, used: u == null ? (stage === 'Installing' ? null : q) : u, returned: 0, at: Date.now() - 3 * 864e5 });
        add('PV-JA550', panelsN, stage === 'Installing' ? null : panelsN); add('MNT-RAIL', panelsN); add(kwp > 10 ? 'INV-DY12' : kwp > 6 ? 'INV-DY8' : 'INV-DY5', 1);
        if (bat) add('BAT-LF48', Math.round(bat / 5.12)); add('CBL-PV6', 60, stage === 'Installing' ? null : 52); add('CBL-AC6', 20, stage === 'Installing' ? null : 14); add('PRT-DCB', 2); add('PRT-SPDDC', 1); add('PRT-EARTH', 1); add('ACC-MC4', 6, stage === 'Installing' ? null : 5);
      }
      if (stage === 'Handed over' || stage === 'Commissioning') {
        CHECK.forEach((c, k) => (j.check[k] = { res: stage === 'Handed over' || k < 9 ? 'Pass' : '', val: c[2] === 'V' ? '412' : c[2] === 'A' ? '13.6' : c[2] === 'MΩ' ? '28' : c[2] === 'Ω' ? '6.2' : '' }));
        j.serials = [{ item: 'JA Solar 550 W module (array)', brand: 'JA Solar', serial: 'JAM72S30-' + (440000 + i * 131), years: 12 }, { item: kwp > 10 ? 'Deye SUN-12K-SG04LP3' : kwp > 6 ? 'Deye SUN-8K-SG01LP1' : 'Deye SUN-5K-SG04LP1', brand: 'Deye', serial: '2' + String(305119000 + i * 7771), years: 5 }].concat(bat ? [{ item: 'LiFePO4 51.2 V 100 Ah battery', brand: 'Dyness', serial: 'B48100-' + (88000 + i * 37), years: 5 }] : []);
        j.tech = 'T1'; j.commissioned = stage === 'Handed over' ? j.date : null; if (stage === 'Handed over') j.cert = 'HC-' + j.id.slice(3);
      }
      return j;
    });
    const warranties = [];
    jobs.filter((j) => j.stage === 'Handed over').forEach((j) => j.serials.forEach((s) => warranties.push({ id: K.uid('W'), job: j.id, client: j.client, item: s.item, brand: s.brand, serial: s.serial, installed: j.date, years: s.years })));
    warranties.push({ id: 'WX1', job: 'JB-110', client: 'Juja Farm Fresh', item: 'Gel 12 V 200 Ah deep-cycle battery (legacy)', brand: 'Ritar', serial: 'RA12-200-55871', installed: K.iso(K.addDays(today, -700)), years: 2 });
    warranties.push({ id: 'WX2', job: 'JB-109', client: 'Joska Barber and Salon', item: 'Growatt SPF 3000TL charge inverter', brand: 'Growatt', serial: 'SPF3K-QB88120', installed: K.iso(K.addDays(today, -1050)), years: 3 });
    const visits = [];
    jobs.forEach((j, i) => { const t = { Survey: 'Site survey', Scheduled: 'Installation', Installing: 'Installation', Commissioning: 'Commissioning' }[j.stage]; if (t) visits.push({ id: K.uid('V'), job: j.id, type: t, date: j.date, crew: j.crew, time: ['08:00', '09:30', '13:00'][i % 3], done: false }); });
    visits.push({ id: 'VS1', job: 'JB-105', type: 'Service visit', date: K.iso(K.addDays(today, 1)), crew: 'C3', time: '10:00', done: false });
    const calls = [
      { id: 'SC-0001', job: 'JB-105', client: 'Otieno Odhiambo', serial: '', issue: 'Inverter shows F13 fault every evening', status: 'Booked', crew: 'C3', date: K.iso(K.addDays(today, 1)), created: Date.now() - 864e5, notes: [] },
      { id: 'SC-0002', job: 'JB-110', client: 'Juja Farm Fresh', serial: 'RA12-200-55871', issue: 'Old gel battery no longer holds charge', status: 'Open', crew: '', date: '', created: Date.now() - 3 * 864e5, notes: [] }
    ];
    return { company: { name: 'Dynamic Smart Systems', address: 'Genesis House, Utawala, Nairobi, Kenya', phone: '0712 936 685', epra: '' }, techs, crews, stock, jobs, warranties, visits, calls, sms: [], meta: { seq: { sc: 2, job: 110 } } };
  }

  /* ---------- jobs ---------- */
  let jview = 'board';
  function jobs(el) {
    el.innerHTML = K.ph('Jobs', 'Every installation from first survey to handover.', `<div class="seg" role="group" aria-label="View"><button class="${jview === 'board' ? 'on' : ''}" data-do="v" data-arg="board">Board</button><button class="${jview === 'list' ? 'on' : ''}" data-do="v" data-arg="list">List</button></div><button class="btn pri" data-do="new" id="t-new">${I('plus')}New job</button>`) +
      K.kpis([{ l: 'Open jobs', v: K.db.jobs.filter((j) => j.stage !== 'Handed over').length }, { l: 'Being installed', v: K.db.jobs.filter((j) => j.stage === 'Installing').length }, { l: 'kWp in progress', v: K.n(K.sum(K.db.jobs.filter((j) => j.stage !== 'Handed over'), (j) => j.kwp), 1) }, { l: 'Handed over', v: K.db.jobs.filter((j) => j.stage === 'Handed over').length, dc: 'up' }]) + '<div id="b"></div>';
    const b = $('#b', el);
    if (jview === 'board') {
      b.innerHTML = `<div class="board">${STAGES.map((st) => { const js = K.db.jobs.filter((j) => j.stage === st); return `<section class="col"><div class="between col-h"><b>${st}</b><span class="muted num">${js.length}</span></div>${js.map((j) => `<a class="jc" href="#job/${j.id}"><div class="between"><span class="cell-main">${esc(j.client)}</span><span class="mono small muted">${j.id}</span></div><div class="cell-sub">${esc(j.area)} · ${K.n(j.kwp, 1)} kWp ${esc(j.type.toLowerCase())}</div>${j.fromQuote ? `<div style="margin-top:5px"><span class="b info plain">From ${esc(j.fromQuote)}</span></div>` : ''}<div class="between small" style="margin-top:6px"><span class="muted">${esc(crewName(j.crew))}</span><span>${K.date(j.date)}</span></div></a>`).join('') || '<div class="muted small" style="padding:8px">None</div>'}</section>`; }).join('')}</div>`;
    } else K.table({ el: b, id: 'jobs', rows: () => K.db.jobs, search: ['id', 'client', 'area', 'county'], placeholder: 'Search job, client or area', filters: [{ k: 'stage', l: 'Stage', opts: STAGES }, { k: 'crew', l: 'Crew', opts: K.db.crews.map((c) => [c.id, c.name]) }], cols: [{ k: 'client', l: 'Job', v: (j) => `<div class="cell-main">${esc(j.client)}</div><div class="cell-sub">${j.id} · ${esc(j.area)}, ${esc(j.county)}</div>` }, { k: 'kwp', l: 'System', v: (j) => `${K.n(j.kwp, 1)} kWp ${esc(j.type)}` }, { k: 'crew', l: 'Crew', v: (j) => esc(crewName(j.crew)) }, { k: 'date', l: 'Date', v: (j) => K.date(j.date) }, { k: 'stage', l: 'Stage', v: (j) => K.badge(j.stage, SC[j.stage]), s: (j) => STAGES.indexOf(j.stage) }], onRow: (j) => K.go('job/' + j.id) });
    K.bind(el, { v: (k) => { jview = k; K.route(); }, new: () => editJob() });
  }
  const JF = [{ k: 'client', l: 'Client / site', req: 1, full: 1 }, { k: 'phone', l: 'Phone', type: 'tel', req: 1 }, { k: 'type', l: 'System type', type: 'select', opts: ['Hybrid', 'Off-grid', 'Grid-tie'] }, { k: 'area', l: 'Area / town', req: 1 }, { k: 'county', l: 'County', type: 'select', opts: S.counties.map((c) => c.name) }, { k: 'kwp', l: 'PV size (kWp)', type: 'number', step: 0.1 }, { k: 'bat', l: 'Battery (kWh)', type: 'number', step: 0.01 }, { k: 'crew', l: 'Crew', type: 'select', opts: [] }, { k: 'date', l: 'Planned date', type: 'date' }, { k: 'notes', l: 'Notes', type: 'textarea', full: 1 }];
  async function editJob(j) {
    JF.find((f) => f.k === 'crew').opts = K.db.crews.map((c) => [c.id, c.name]);
    const isNew = !j;
    const v = await K.form({ title: isNew ? 'New job' : 'Edit ' + j.id, fields: JF, values: j || { type: 'Hybrid', county: 'Nairobi', kwp: 5, bat: 5.12, crew: 'C1', date: K.iso(K.addDays(new Date(), 2)) }, intro: isNew ? 'A new job starts at the Survey stage. Jobs can also come from a won quote in Pentarch Solar Design.' : '' });
    if (!v) return;
    if (isNew) { j = Object.assign({ id: 'JB-' + (K.db.meta.seq.job = (K.db.meta.seq.job || 110) + 1), stage: 'Survey', created: Date.now(), survey: null, issues: [], check: {}, sigs: {}, serials: [], lat: -1.2841, lng: 36.9634 }, v); K.db.jobs.unshift(j); K.db.visits.push({ id: K.uid('V'), job: j.id, type: 'Site survey', date: v.date, crew: v.crew, time: '09:00', done: false }); }
    else Object.assign(j, v);
    K.save(); K.toast(isNew ? `${j.id} created and survey booked` : 'Job saved'); K.go('job/' + j.id);
  }

  let jtab = 'overview';
  function jobView(el, [id, t]) {
    const j = job(id); if (!j) { el.innerHTML = '<div class="empty"><b>Job not found</b></div>'; return; }
    if (t) jtab = t; else if (K._lastJob !== id) jtab = 'overview'; K._lastJob = id;
    const si = STAGES.indexOf(j.stage);
    el.innerHTML = `<div class="ph"><div><div class="row"><h1>${esc(j.client)}</h1>${K.badge(j.stage, SC[j.stage])}</div><p>${j.id}${j.fromQuote ? ` · from quote <a href="../solar-design/#projects">${esc(j.fromQuote)}</a>` : ''} · ${esc(j.area)}, ${esc(j.county)} · ${K.n(j.kwp, 1)} kWp ${esc(j.type.toLowerCase())}${j.bat ? ' · ' + K.n(j.bat, 2) + ' kWh' : ''} · ${esc(K.phone(j.phone))}</p></div><div class="acts"><button class="btn" data-do="edit">${I('pencil')}Edit</button><button class="btn" data-do="sms">${I('message-square')}SMS client</button>${si < 4 ? `<button class="btn pri" data-do="next">${I('arrow-right')}Move to ${STAGES[si + 1]}</button>` : ''}</div></div>
      <ol class="steps">${STAGES.map((s, i) => `<li class="${i < si ? 'done' : i === si ? 'cur' : ''}"><span>${i < si ? I('check') : i + 1}</span>${s}</li>`).join('')}</ol>
      <div class="tabs" id="t-tabs">${[['overview', 'Overview'], ['survey', 'Survey'], ['materials', 'Materials'], ['check', 'Commissioning'], ['handover', 'Handover']].map(([k, l]) => `<button class="${jtab === k ? 'on' : ''}" data-do="tab" data-arg="${k}">${l}</button>`).join('')}</div><div id="tb"></div>`;
    const tb = $('#tb', el);
    ({ overview: tOverview, survey: tSurvey, materials: tMaterials, check: tCheck, handover: tHandover })[jtab](tb, j);
    K.bind(el, {
      tab: (k) => { jtab = k; K.route(); }, edit: () => editJob(j), sms: () => smsTo(j.phone, `${K.db.company.name}: `),
      next: async () => {
        const nx = STAGES[si + 1];
        if (nx === 'Scheduled' && !j.survey) return K.toast('Complete the site survey first', 'warn');
        if (nx === 'Commissioning' && !j.issues.length) return K.toast('Issue materials to the job first', 'warn');
        if (nx === 'Handed over') { const miss = CHECK.filter((c, i) => !j.check[i] || !j.check[i].res).length; if (miss) return K.toast(`${miss} commissioning checks still open`, 'warn'); if (!j.sigs.tech || !j.sigs.client) return K.toast('Both signatures are needed on the commissioning tab', 'warn'); const t = tech(j.tech); if (j.type !== 'Off-grid' && t.cls !== 'T3') return K.toast(`${esc(j.type)} systems must be commissioned by a T3 technician. ${esc(t.name || 'The selected technician')} is ${esc(t.cls || 'not set')}.`, 'warn'); if (t.expiry && t.expiry < K.iso()) return K.toast(`${esc(t.name)}'s EPRA licence expired on ${K.date(t.expiry)}`, 'warn'); }
        j.stage = nx; if (nx === 'Handed over') finishHandover(j); K.save(); K.toast(`${j.id} moved to ${nx}`); K.route();
      }
    });
  }
  function finishHandover(j) {
    j.commissioned = j.commissioned || K.iso(); j.cert = j.cert || 'HC-' + j.id.slice(3);
    j.serials.forEach((s) => { if (!K.db.warranties.some((w) => w.serial === s.serial)) K.db.warranties.unshift({ id: K.uid('W'), job: j.id, client: j.client, item: s.item, brand: s.brand, serial: s.serial, installed: j.commissioned, years: s.years }); });
    K.sms(j.phone, `${K.db.company.name}: your solar system is commissioned. Certificate ${j.cert}. Warranty registered for ${j.serials.length} items. Support: ${K.db.company.phone}.`);
  }
  function tOverview(b, j) {
    const vs = K.db.visits.filter((v) => v.job === j.id).sort((a, c) => (a.date > c.date ? 1 : -1));
    const iss = j.issues.length ? K.sum(j.issues, (i) => i.issued * ((stockItem(i.sku) || {}).cost || 0)) : 0;
    b.innerHTML = `<div class="grid g-2-1"><div class="stack">${K.card('Visits', vs.length ? vs.map((v) => `<div class="between" style="padding:7px 0;border-bottom:1px solid var(--line)"><span><span class="cell-main">${esc(v.type)}</span><br><span class="cell-sub">${K.date(v.date)} ${esc(v.time)} · ${esc(crewName(v.crew))}</span></span>${v.done ? K.badge('Done', 'good') : `<button class="btn sm" data-do="vdone" data-arg="${v.id}">Mark done</button>`}</div>`).join('') : '<div class="empty">No visits booked</div>', { acts: `<button class="btn sm" data-do="visit">${I('plus')}Book visit</button>` })}
      ${K.card('Site location', '<div class="map" id="jm" style="height:260px"></div>')}</div>
      <div class="stack">${K.card('Summary', `<dl class="dl"><dt>Crew</dt><dd>${esc(crewName(j.crew))}</dd><dt>Planned</dt><dd>${K.date(j.date)}</dd><dt>Survey</dt><dd>${j.survey ? 'Done ' + K.date(j.survey.at) : 'Not yet'}</dd><dt>Materials at cost</dt><dd class="num">${K.kes(iss)}</dd><dt>Checks passed</dt><dd>${Object.values(j.check).filter((c) => c.res === 'Pass').length} of ${CHECK.length}</dd><dt>Certificate</dt><dd>${j.cert || '—'}</dd></dl>`)}${j.notes ? K.card('Notes', `<p>${esc(j.notes)}</p>`) : ''}</div></div>`;
    const m = K.trackMap(K.map($('#jm', b), { center: [j.lat, j.lng], zoom: 14 })); if (m) L.marker([j.lat, j.lng], { icon: K.pin('#0f2554', j.client) }).addTo(m);
    K.bind(b, { visit: () => bookVisit({ job: j.id, crew: j.crew }), vdone: (id) => { const v = K.db.visits.find((x) => x.id === id); v.done = true; K.save(); K.route(); } });
  }
  async function bookVisit(pre = {}) {
    const v = await K.form({ title: 'Book a visit', values: Object.assign({ type: 'Installation', date: K.iso(K.addDays(new Date(), 1)), time: '09:00' }, pre), fields: [{ k: 'job', l: 'Job', type: 'select', full: 1, opts: K.db.jobs.map((j) => [j.id, `${j.id} · ${j.client}`]) }, { k: 'type', l: 'Visit type', type: 'select', opts: VTYPES }, { k: 'crew', l: 'Crew', type: 'select', opts: K.db.crews.map((c) => [c.id, c.name]) }, { k: 'date', l: 'Date', type: 'date', req: 1 }, { k: 'time', l: 'Time', type: 'time' }, { k: 'notify', l: 'SMS the client the date', type: 'checkbox', full: 1, def: true }] });
    if (!v) return; const clash = K.db.visits.filter((x) => x.crew === v.crew && x.date === v.date && !x.done).length;
    K.db.visits.push({ id: K.uid('V'), job: v.job, type: v.type, date: v.date, crew: v.crew, time: v.time, done: false }); K.save();
    if (v.notify) { const j = job(v.job); K.sms(j.phone, `${K.db.company.name}: our team will visit for your ${v.type.toLowerCase()} on ${K.date(v.date)} at ${v.time}. Call ${K.db.company.phone} to change.`); }
    K.toast(clash ? `Booked. Note: ${crewName(v.crew)} already has ${clash} visit(s) that day.` : 'Visit booked', clash ? 'warn' : 'good'); K.route();
  }
  const SVF = [{ k: 'roof', l: 'Roof type', type: 'select', opts: ['Iron sheet (mabati)', 'Clay or concrete tile', 'Concrete slab', 'Ground mount', 'Carport'] }, { k: 'orient', l: 'Roof faces', type: 'select', opts: ['North', 'North-east', 'North-west', 'East', 'West', 'South', 'Flat'] }, { k: 'tilt', l: 'Roof pitch (°)', type: 'number' }, { k: 'shade', l: 'Shading', type: 'select', opts: ['None', 'Morning only', 'Afternoon only', 'Partial all day', 'Heavy'] }, { k: 'phase', l: 'Supply', type: 'select', opts: ['Single-phase', 'Three-phase', 'No grid'] }, { k: 'meter', l: 'Kenya Power meter', type: 'select', opts: ['Prepaid (token)', 'Postpaid', 'Smart meter', 'None'] }, { k: 'meterNo', l: 'Meter number' }, { k: 'earth', l: 'Earthing', type: 'select', opts: ['Existing rod, tested OK', 'Existing rod, needs test', 'None, new rod needed'] }, { k: 'db', l: 'Distribution board location' }, { k: 'runPV', l: 'Array to inverter (m)', type: 'number' }, { k: 'runAC', l: 'Inverter to DB (m)', type: 'number' }, { k: 'notes', l: 'Access, risks and client requests', type: 'textarea', full: 1 }];
  function tSurvey(b, j) {
    const s = j.survey || { photos: [] };
    b.innerHTML = `<div class="grid g-2-1">${K.card('Site survey', `<form class="fgrid" id="sv">${SVF.map((f) => K.fieldHTML(f, s[f.k])).join('')}</form>`, { foot: `<button class="btn pri" data-do="save">${I('check')}Save survey</button>` })}
      <div class="stack">${K.card('GPS location', `<div id="gp">${s.gps ? `<dl class="dl"><dt>Latitude</dt><dd class="mono">${s.gps.lat}</dd><dt>Longitude</dt><dd class="mono">${s.gps.lng}</dd><dt>Accuracy</dt><dd>±${s.gps.acc} m${s.gps.demo ? ' ' + K.demo : ''}</dd></dl>` : '<p class="muted">Not captured yet.</p>'}</div>`, { acts: `<button class="btn sm" data-do="gps">${I('navigation')}Capture</button>` })}
      ${K.card('Photos', `<div class="thumbs" id="ph">${(s.photos || []).map((p, i) => `<figure><img src="${p.src}" alt="${esc(p.cap)}"><figcaption>${esc(p.cap)}</figcaption><button class="btn sm icon del" data-do="pdel" data-arg="${i}" aria-label="Remove photo">${I('x')}</button></figure>`).join('') || '<p class="muted">Roof, meter, DB and battery location photos.</p>'}</div>`, { acts: `<label class="btn sm">${I('camera')}Add photos<input type="file" accept="image/*" capture="environment" multiple hidden id="pf"></label>` })}</div></div>`;
    const keep = () => { const v = K.readFields($('#sv', b), SVF); j.survey = Object.assign(j.survey || { photos: [] }, v, { at: (j.survey && j.survey.at) || Date.now() }); };
    $('#pf', b).onchange = async (e) => { keep(); const fs = [...e.target.files]; for (const f of fs) { try { const src = await K.readPhoto(f); j.survey.photos.push({ src, cap: f.name.replace(/\.\w+$/, '').slice(0, 30), at: Date.now() }); } catch (er) { K.toast('Could not read ' + esc(f.name), 'bad'); } } K.save(); K.toast(`${fs.length} photo(s) added`); K.route(); };
    K.bind(b, {
      save: () => { keep(); j.survey.at = Date.now(); K.save(); K.toast('Survey saved'); },
      gps: async () => { keep(); $('#gp', b).innerHTML = '<p class="muted">Getting position…</p>'; const g = await K.gps({ lat: j.lat, lng: j.lng }); j.survey.gps = g; j.lat = g.lat; j.lng = g.lng; K.save(); K.route(); },
      pdel: (i) => { j.survey.photos.splice(+i, 1); K.save(); K.route(); }
    });
  }
  function tMaterials(b, j) {
    const rows = j.issues.map((i) => { const s = stockItem(i.sku) || { name: i.sku, unit: '', cost: 0 }; const used = i.used == null ? null : i.used; const varq = used == null ? null : i.issued - used - i.returned; return { i, s, used, varq }; });
    const cost = K.sum(rows, (r) => r.i.issued * r.s.cost), varCost = K.sum(rows, (r) => (r.varq || 0) * r.s.cost);
    const plan = j.plan && j.plan.length && !j.planIssued ? j.plan.map((l) => ({ l, s: stockItem(l.sku) })) : null;
    const planHTML = plan ? K.card(`Materials list from quote ${esc(j.fromQuote)}`, `<div class="tbl-wrap flat" style="border:0"><table class="t resp"><thead><tr><th>Item</th><th class="r">Planned</th><th class="r">In store</th><th>Status</th></tr></thead><tbody>${plan.map(({ l, s }) => `<tr><td class="first"><div class="cell-main">${esc(l.name)}</div><div class="cell-sub mono">${esc(l.sku)}</div></td><td class="r num" data-l="Planned">${l.qty} ${esc(l.unit)}</td><td class="r num" data-l="In store">${s ? s.qty : '—'}</td><td data-l="Status">${!s ? K.badge('Not a store item', '') : s.qty >= l.qty ? K.badge('Available', 'good') : K.badge(`Short ${Math.ceil(l.qty - s.qty)}`, 'bad')}</td></tr>`).join('')}</tbody></table></div>`, { bd: false, acts: `<button class="btn sm pri" data-do="issplan">${I('package')}Issue all to this job</button>` }) + '<div style="height:16px"></div>' : '';
    b.innerHTML = planHTML + K.kpis([{ l: 'Lines issued', v: rows.length }, { l: 'Issued at cost', v: K.kes(cost) }, { l: 'Unaccounted', v: K.kes(varCost), d: varCost > 0 ? 'issued but not used or returned' : 'all accounted for', dc: varCost > 0 ? 'dn' : 'up' }]) +
      K.card('Materials issued against used', `<div class="tbl-wrap flat" style="border:0"><table class="t resp edit"><thead><tr><th>Item</th><th class="r">Issued</th><th>Used</th><th>Returned</th><th class="r">Variance</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr data-id="${r.i.id}"><td class="first"><div class="cell-main">${esc(r.s.name)}</div><div class="cell-sub mono">${esc(r.i.sku)} · ${esc(r.s.unit)}</div></td><td class="r num" data-l="Issued">${r.i.issued}</td><td data-l="Used"><input class="inp sm num" type="number" min="0" data-k="used" value="${r.used == null ? '' : r.used}" placeholder="—" style="width:80px"></td><td data-l="Returned"><input class="inp sm num" type="number" min="0" data-k="returned" value="${r.i.returned}" style="width:80px"></td><td class="r num" data-l="Variance" style="${r.varq > 0 ? 'color:var(--bad);font-weight:600' : ''}">${r.varq == null ? '—' : r.varq}</td><td class="acts"><button class="btn sm ghost icon" data-do="rm" data-arg="${r.i.id}" aria-label="Remove">${I('trash-2')}</button></td></tr>`).join('') || `<tr><td colspan="6"><div class="empty"><b>Nothing issued yet</b>Issue panels, inverter, cable and protection from the store.</div></td></tr>`}</tbody></table></div>`, { bd: false, acts: `<button class="btn sm" data-do="ret">${I('rotate-ccw')}Post returns to store</button><button class="btn sm pri" data-do="iss">${I('plus')}Issue from store</button>` });
    b.querySelector('table').addEventListener('change', (e) => { const inp = e.target.closest('[data-k]'); if (!inp) return; const it = j.issues.find((x) => x.id === inp.closest('tr').dataset.id); it[inp.dataset.k] = inp.value === '' ? (inp.dataset.k === 'used' ? null : 0) : Math.max(0, +inp.value); if ((it.used || 0) + it.returned > it.issued) { K.toast('Used plus returned is more than issued', 'warn'); } K.save(); tMaterials(b, j); });
    K.bind(b, {
      issplan: () => { const short = []; let n = 0; j.plan.forEach((l) => { const st = stockItem(l.sku); if (!st) return; const q = Math.min(st.qty, Math.ceil(l.qty)); if (q < l.qty) short.push(`${l.sku} short ${Math.ceil(l.qty) - q}`); if (q > 0) { st.qty -= q; j.issues.push({ id: K.uid('I'), sku: l.sku, issued: q, used: null, returned: 0, at: Date.now(), fromPlan: true }); n++; } }); j.planIssued = Date.now(); K.save(); K.toast(`${n} lines issued from the store${short.length ? '. Order: ' + short.join(', ') : ''}`, short.length ? 'warn' : 'good', 6000); K.route(); },
      iss: async () => { const v = await K.form({ title: 'Issue from store', fields: [{ k: 'sku', l: 'Item', type: 'select', full: 1, opts: K.db.stock.map((s) => [s.id, `${s.name} · ${s.qty} ${s.unit} in stock`]) }, { k: 'qty', l: 'Quantity', type: 'number', req: 1, min: 1 }, { k: 'to', l: 'Issued to', type: 'select', opts: K.db.techs.map((t) => [t.id, t.name]) }] }); if (!v) return; const s = stockItem(v.sku); if (v.qty > s.qty) return K.toast(`Only ${s.qty} ${s.unit} in stock`, 'warn'); s.qty -= v.qty; j.issues.push({ id: K.uid('I'), sku: v.sku, issued: v.qty, used: null, returned: 0, to: v.to, at: Date.now() }); K.save(); K.toast(`${v.qty} ${s.unit} issued to ${j.id}`); if (s.qty <= s.reorder) K.toast(`${esc(s.name)} is at reorder level`, 'warn'); K.route(); },
      ret: () => { let n = 0; j.issues.forEach((i) => { if (i.returned > (i.posted || 0)) { stockItem(i.sku).qty += i.returned - (i.posted || 0); n += i.returned - (i.posted || 0); i.posted = i.returned; } }); K.save(); K.toast(n ? `${n} units returned to store` : 'No new returns to post', n ? 'good' : 'info'); },
      rm: async (id) => { const it = j.issues.find((x) => x.id === id); if (await K.confirm('Remove this line and put the issued quantity back in the store?', { ok: 'Remove' })) { stockItem(it.sku).qty += it.issued - (it.posted || 0); j.issues = j.issues.filter((x) => x.id !== id); K.save(); K.route(); } }
    });
  }
  function tCheck(b, j) {
    const groups = [...new Set(CHECK.map((c) => c[0]))];
    const done = Object.values(j.check).filter((c) => c.res).length;
    b.innerHTML = `<div class="note" style="margin-bottom:14px">Commissioning tests in the order an EPRA-licensed technician records them. Readings and results print on the handover certificate. ${done} of ${CHECK.length} recorded.</div>` +
      `<div class="grid g-2-1"><div class="stack">${groups.map((g) => K.card(g, CHECK.map((c, i) => c[0] !== g ? '' : `<div class="chk-row" data-i="${i}"><div>${esc(c[1])}</div><div class="row" style="flex-wrap:nowrap">${c[2] !== 'none' ? `<input class="inp sm num" style="width:84px" inputmode="decimal" data-v value="${esc((j.check[i] || {}).val || '')}" placeholder="${c[2]}" aria-label="Reading in ${c[2]}">` : ''}<div class="seg">${['Pass', 'Fail', 'N/A'].map((r) => `<button type="button" class="${(j.check[i] || {}).res === r ? 'on' : ''}" data-r="${r}">${r}</button>`).join('')}</div></div></div>`).join(''))).join('')}</div>
      <div class="stack">${K.card('Technician', `<label class="f">Commissioned by<select class="inp" id="tsel">${K.db.techs.map((t) => `<option value="${t.id}" ${t.id === j.tech ? 'selected' : ''}>${esc(t.name)} · ${t.cls}${t.expiry < K.iso() ? ' (licence expired)' : ''}</option>`).join('')}</select></label>${(() => { const t = tech(j.tech); return j.type !== 'Off-grid' && t.cls && t.cls !== 'T3' ? `<div class="note warn" style="margin-top:8px">${esc(t.name)} is ${t.cls}. A ${esc(j.type.toLowerCase())} system must be commissioned and signed by a T3 technician.</div>` : t.expiry && t.expiry < K.iso() ? `<div class="note bad" style="margin-top:8px">${esc(t.name)}'s licence expired on ${K.date(t.expiry)}.</div>` : '<p class="small muted" style="margin-top:8px">Grid-tie and hybrid systems need a T3 technician.</p>'; })()}`)}
      ${K.card('Equipment serial numbers', `<div id="sr">${j.serials.map((s, i) => `<div class="between" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><span class="cell-main">${esc(s.item)}</span><br><span class="cell-sub mono">${esc(s.serial)} · ${s.years} yr</span></span><button class="btn sm ghost icon" data-do="sdel" data-arg="${i}" aria-label="Remove">${I('x')}</button></div>`).join('') || '<p class="muted">Add the panel batch, inverter and battery serials for the warranty register.</p>'}</div>`, { acts: `<button class="btn sm" data-do="sadd">${I('scan-line')}Add serial</button>` })}
      ${K.card('Signatures', `<label class="f">Technician<canvas class="sig" id="s1"></canvas></label><div class="row" style="margin:6px 0 12px"><button class="btn sm" data-do="sc" data-arg="s1">Clear</button>${j.sigs.tech ? '<span class="b good">Signed</span>' : ''}</div><label class="f">Client<canvas class="sig" id="s2"></canvas></label><div class="row" style="margin-top:6px"><button class="btn sm" data-do="sc" data-arg="s2">Clear</button>${j.sigs.client ? '<span class="b good">Signed</span>' : ''}</div>`, { foot: `<button class="btn pri" data-do="sigsave">Save signatures</button>` })}</div></div>`;
    const pads = { s1: K.sigPad($('#s1', b)), s2: K.sigPad($('#s2', b)) };
    const drawSig = (cv, src) => { if (!src) return; const im = new Image(); im.onload = () => { const r = cv.getBoundingClientRect(); cv.getContext('2d').drawImage(im, 0, 0, r.width, r.height); }; im.src = src; };
    drawSig($('#s1', b), j.sigs.tech); drawSig($('#s2', b), j.sigs.client);
    b.addEventListener('click', (e) => { const r = e.target.closest('[data-r]'); if (!r) return; const row = r.closest('.chk-row'); const i = row.dataset.i; j.check[i] = Object.assign(j.check[i] || {}, { res: r.dataset.r }); const vi = $('[data-v]', row); if (vi) j.check[i].val = vi.value; $$('[data-r]', row).forEach((x) => x.classList.toggle('on', x === r)); K.save(); if (r.dataset.r === 'Fail') K.toast('Failed check recorded. Fix and re-test before handover.', 'warn'); });
    b.addEventListener('change', (e) => { if (e.target.matches('[data-v]')) { const i = e.target.closest('.chk-row').dataset.i; j.check[i] = Object.assign(j.check[i] || {}, { val: e.target.value }); K.save(); } if (e.target.id === 'tsel') { j.tech = e.target.value; K.save(); K.route(); } });
    K.bind(b, {
      sc: (id) => { pads[id].clear(); if (id === 's1') j.sigs.tech = null; else j.sigs.client = null; K.save(); },
      sigsave: () => { const a = pads.s1.data(), c = pads.s2.data(); if (a) j.sigs.tech = a; if (c) j.sigs.client = c; j.tech = $('#tsel', b).value; K.save(); K.toast('Signatures saved'); K.route(); },
      sadd: async () => { const v = await K.form({ title: 'Add serial number', fields: [{ k: 'item', l: 'Item', req: 1, full: 1, placeholder: 'e.g. Deye SUN-5K-SG04LP1' }, { k: 'brand', l: 'Brand' }, { k: 'serial', l: 'Serial number', req: 1 }, { k: 'years', l: 'Warranty (years)', type: 'number', def: 5 }] }); if (!v) return; if (K.db.warranties.some((w) => w.serial === v.serial) || j.serials.some((s) => s.serial === v.serial)) return K.toast('That serial is already registered', 'warn'); j.serials.push(v); K.save(); K.route(); },
      sdel: (i) => { j.serials.splice(+i, 1); K.save(); K.route(); }
    });
  }
  function certHTML(j) {
    const c = K.db.company, t = tech(j.tech), crew = K.db.crews.find((x) => x.id === j.crew) || {};
    return `<div class="doc">${K.letterhead('INSTALLATION COMPLETION CERTIFICATE', `<div>No. <b>${esc(j.cert || 'draft')}</b></div><div>Job ${j.id}</div><div>Date ${K.date(j.commissioned || new Date())}</div>`)}
      <div class="two"><div class="box"><div style="font-size:10px;color:#6c7686;text-transform:uppercase">System owner</div><b>${esc(j.client)}</b><div>${esc(j.area)}, ${esc(j.county)} County</div><div>GPS ${j.lat.toFixed(5)}, ${j.lng.toFixed(5)}</div><div>${esc(K.phone(j.phone))}</div></div><div class="box"><div style="font-size:10px;color:#6c7686;text-transform:uppercase">Installation</div><b>${K.n(j.kwp, 2)} kWp ${esc(j.type.toLowerCase())} solar PV system</b>${j.bat ? `<div>${K.n(j.bat, 2)} kWh lithium battery storage</div>` : ''}<div>Installed by ${esc(c.name)}${c.epra ? ' · EPRA licence ' + esc(c.epra) : ''}</div><div>Technician ${esc(t.name)} · ${esc(t.cls)} · ${esc(t.lic || '')}</div></div></div>
      <table><thead><tr><th>Equipment</th><th>Serial number</th><th class="r">Warranty</th></tr></thead><tbody>${j.serials.map((s) => `<tr><td>${esc(s.item)}</td><td>${esc(s.serial)}</td><td class="r">${s.years} years, to ${K.date(K.addDays(j.commissioned || new Date(), s.years * 365))}</td></tr>`).join('') || '<tr><td colspan="3">No serials recorded</td></tr>'}</tbody></table>
      <table><thead><tr><th>Commissioning test</th><th class="r">Reading</th><th class="r">Result</th></tr></thead><tbody>${CHECK.map((ch, i) => `<tr><td>${esc(ch[1])}</td><td class="r">${(j.check[i] || {}).val ? esc(j.check[i].val) + ' ' + ch[2] : '—'}</td><td class="r">${esc((j.check[i] || {}).res || 'Not recorded')}</td></tr>`).join('')}</tbody></table>
      <div class="box">This certifies that the system above was installed, tested and handed over in working order to the owner on the date shown, and that the owner was shown how to operate and isolate it safely. Workmanship is guaranteed for 12 months from this date.</div>
      <div class="two" style="margin-top:20px"><div>Technician<br>${j.sigs.tech ? `<img src="${j.sigs.tech}" style="height:60px">` : '<br><br>'}<br>${esc(t.name)}</div><div>System owner<br>${j.sigs.client ? `<img src="${j.sigs.client}" style="height:60px">` : '<br><br>'}<br>${esc(j.client)}</div></div>
      <div class="foot"><span>${esc(c.name)} · ${esc(c.address)} · ${esc(c.phone)}</span><span>${esc(j.cert || '')}</span></div></div>`;
  }
  function tHandover(b, j) {
    b.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn pri" data-do="pr">${I('printer')}Print certificate</button>${j.stage !== 'Handed over' ? '<span class="b warn">Draft until the job is handed over</span>' : '<span class="b good">Issued</span>'}</div><div class="doc-preview">${certHTML(j)}</div>`;
    K.bind(b, { pr: () => K.print(certHTML(j), (j.cert || j.id) + ' ' + j.client) });
  }

  /* ---------- schedule ---------- */
  let wk = 0;
  function schedule(el) {
    const start = K.addDays(new Date(), -((new Date().getDay() + 6) % 7) + wk * 7);
    const days = Array.from({ length: 7 }, (_, i) => K.addDays(start, i));
    el.innerHTML = K.ph('Schedule', `Week of ${K.date(start)}`, `<button class="btn icon" data-do="w" data-arg="-1" aria-label="Previous week">${I('chevron-left')}</button><button class="btn" data-do="w" data-arg="0">This week</button><button class="btn icon" data-do="w" data-arg="1" aria-label="Next week">${I('chevron-right')}</button><button class="btn pri" data-do="book">${I('plus')}Book visit</button>`) +
      `<div class="legend">${K.db.crews.map((c, i) => `<span><i style="background:${['#0f2554', '#b86e00', '#0b7a3e'][i % 3]}"></i>${esc(c.name)}</span>`).join('')}</div><div class="week">${days.map((d) => { const iso = K.iso(d); const vs = K.db.visits.filter((v) => v.date === iso).sort((a, c) => (a.time > c.time ? 1 : -1)); return `<section class="day ${iso === K.iso() ? 'today' : ''}"><div class="dh">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][(d.getDay() + 6) % 7]} <b>${d.getDate()} ${K.MON[d.getMonth()]}</b></div>${vs.map((v) => { const j = job(v.job) || {}; const ci = K.db.crews.findIndex((c) => c.id === v.crew); return `<div class="vis ${v.done ? 'done' : ''}" style="border-left-color:${['#0f2554', '#b86e00', '#0b7a3e'][ci % 3]}"><div class="between"><b class="small">${esc(v.time)}</b><button class="btn sm ghost icon" data-do="vm" data-arg="${v.id}" aria-label="Visit actions">${I('ellipsis')}</button></div><a href="${j.id ? '#job/' + j.id : '#service'}" class="cell-main" style="color:inherit">${esc(j.client || v.client || v.job)}</a><div class="cell-sub">${esc(v.type)} · ${esc(crewName(v.crew))}</div></div>`; }).join('') || '<div class="muted small" style="padding:6px 2px">Free</div>'}</section>`; }).join('')}</div>`;
    K.bind(el, {
      w: (n) => { wk = n === '0' ? 0 : wk + +n; K.route(); }, book: () => bookVisit(),
      vm: (id, btn) => { const v = K.db.visits.find((x) => x.id === id); K.menu(btn, [{ label: v.done ? 'Mark not done' : 'Mark done', icon: 'check', run: () => { v.done = !v.done; K.save(); K.route(); } }, { label: 'Move to next day', icon: 'calendar', run: () => { v.date = K.iso(K.addDays(v.date, 1)); K.save(); K.route(); } }, { label: 'Change crew', icon: 'users', run: async () => { const r = await K.form({ title: 'Change crew', fields: [{ k: 'crew', l: 'Crew', type: 'select', opts: K.db.crews.map((c) => [c.id, c.name]) }], values: v }); if (r) { v.crew = r.crew; K.save(); K.route(); } } }, '-', { label: 'Cancel visit', icon: 'trash-2', danger: true, run: async () => { if (await K.confirm('Cancel this visit?', { ok: 'Cancel visit', danger: true })) { K.db.visits = K.db.visits.filter((x) => x.id !== id); K.save(); K.route(); } } }]); }
    });
  }

  /* ---------- crews ---------- */
  function crews(el) {
    const exp = K.db.techs.filter((t) => K.daysBetween(new Date(), t.expiry) < 60);
    el.innerHTML = K.ph('Crews and licences', 'Technicians, EPRA licence classes and renewal dates.', `<button class="btn" data-do="crew">${I('plus')}New crew</button><button class="btn pri" data-do="add">${I('plus')}Add technician</button>`) +
      (exp.length ? `<div class="note warn" style="margin-bottom:14px"><b>Licence renewals:</b> ${exp.map((t) => `${esc(t.name)} (${t.cls}) ${t.expiry < K.iso() ? 'expired ' + K.date(t.expiry) : 'expires ' + K.date(t.expiry)}`).join('; ')}. Renew through the EPRA online licensing portal.</div>` : '') +
      `<div class="grid g-2-1"><div id="tt"></div>${K.card('Crews', K.db.crews.map((c) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="between"><b>${esc(c.name)}</b><span class="muted small">${esc(c.vehicle || '')}</span></div><div class="cell-sub">Lead: ${esc(tech(c.lead).name)} · ${K.db.techs.filter((t) => t.crew === c.id).length} technicians</div></div>`).join(''))}</div>`;
    const TF = [{ k: 'name', l: 'Name', req: 1 }, { k: 'phone', l: 'Phone', req: 1 }, { k: 'cls', l: 'EPRA class', type: 'select', opts: S.epra.tech.map(([c, d]) => [c, `${c}: ${d}`]) }, { k: 'lic', l: 'Licence number' }, { k: 'expiry', l: 'Licence expiry', type: 'date', req: 1 }, { k: 'crew', l: 'Crew', type: 'select', opts: K.db.crews.map((c) => [c.id, c.name]) }];
    K.table({ el: $('#tt', el), id: 'tech', rows: () => K.db.techs, search: ['name', 'lic', 'phone'], cols: [{ k: 'name', l: 'Technician', v: (t) => `<div class="cell-main">${esc(t.name)}</div><div class="cell-sub">${esc(t.phone)}</div>` }, { k: 'cls', l: 'Class', v: (t) => K.badge(t.cls, 'info') }, { k: 'lic', l: 'Licence', v: (t) => `<span class="mono small">${esc(t.lic)}</span>` }, { k: 'expiry', l: 'Expiry', v: (t) => { const d = K.daysBetween(new Date(), t.expiry); return d < 0 ? K.badge('Expired', 'bad') : d < 60 ? K.badge(`${d} days`, 'warn') : `<span class="muted">${K.date(t.expiry)}</span>`; } }, { k: 'crew', l: 'Crew', v: (t) => esc(crewName(t.crew)) }],
      actions: () => `<button class="btn sm ghost icon" data-act="e" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="d" aria-label="Remove">${I('trash-2')}</button>`,
      onAction: async (a, t) => { if (a === 'e') { const v = await K.form({ title: 'Edit ' + t.name, fields: TF, values: t }); if (v) { Object.assign(t, v); K.save(); K.route(); } } else if (await K.confirm(`Remove ${esc(t.name)}?`, { ok: 'Remove', danger: true })) { K.remove('techs', t.id); K.route(); } } });
    K.bind(el, { add: async () => { const v = await K.form({ title: 'Add technician', fields: TF }); if (v) { K.db.techs.push(Object.assign({ id: K.uid('T') }, v)); K.save(); K.route(); } }, crew: async () => { const v = await K.form({ title: 'New crew', fields: [{ k: 'name', l: 'Crew name', req: 1 }, { k: 'lead', l: 'Lead technician', type: 'select', opts: K.db.techs.map((t) => [t.id, t.name]) }, { k: 'vehicle', l: 'Vehicle' }] }); if (v) { K.db.crews.push(Object.assign({ id: K.uid('C') }, v)); K.save(); K.route(); } } });
  }

  /* ---------- store ---------- */
  function store(el) {
    const low = K.db.stock.filter((s) => s.qty <= s.reorder);
    el.innerHTML = K.ph('Store', 'Stock on hand. Issues to jobs and returns post here automatically.', `<button class="btn" data-do="xl">${I('file-spreadsheet')}Stock sheet</button><button class="btn pri" data-do="rcv">${I('download')}Receive stock</button>`) +
      K.kpis([{ l: 'Stock value at cost', v: K.kes(K.sum(K.db.stock, (s) => s.qty * s.cost)) }, { l: 'Lines at reorder level', v: low.length, dc: low.length ? 'dn' : 'up', d: low.slice(0, 2).map((s) => s.sku).join(', ') }, { l: 'Issued to open jobs', v: K.kes(K.sum(K.db.jobs.filter((j) => j.stage !== 'Handed over').flatMap((j) => j.issues), (i) => i.issued * ((stockItem(i.sku) || {}).cost || 0))) }]) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'st', rows: () => K.db.stock, search: ['sku', 'name'], filters: [{ k: 'cat', l: 'Category', opts: [...new Set(K.db.stock.map((s) => s.cat))] }, { k: 'lvl', l: 'Level', opts: ['Reorder', 'OK'], v: (s) => (s.qty <= s.reorder ? 'Reorder' : 'OK') }], pageSize: 15,
      cols: [{ k: 'name', l: 'Item', v: (s) => `<div class="cell-main">${esc(s.name)}</div><div class="cell-sub mono">${esc(s.sku)}</div>` }, { k: 'cat', l: 'Category' }, { k: 'qty', l: 'On hand', r: 1, v: (s) => `<span class="num" style="${s.qty <= s.reorder ? 'color:var(--bad);font-weight:600' : ''}">${s.qty} ${esc(s.unit)}</span>` }, { k: 'reorder', l: 'Reorder at', r: 1 }, { k: 'val', l: 'Value', r: 1, v: (s) => `<span class="num">${K.kes(s.qty * s.cost)}</span>`, s: (s) => s.qty * s.cost }],
      actions: () => `<button class="btn sm" data-act="adj">Adjust</button>`, onAction: async (a, s) => { const v = await K.form({ title: 'Adjust ' + s.sku, fields: [{ k: 'qty', l: 'Counted quantity', type: 'number', req: 1 }, { k: 'reorder', l: 'Reorder level', type: 'number' }, { k: 'why', l: 'Reason', type: 'select', opts: ['Stock count', 'Damaged', 'Correction'] }], values: s }); if (v) { s.qty = v.qty; s.reorder = v.reorder; K.save(); K.toast('Stock adjusted'); K.route(); } } });
    K.bind(el, {
      rcv: async () => { const v = await K.form({ title: 'Receive stock', fields: [{ k: 'sku', l: 'Item', type: 'select', full: 1, opts: K.db.stock.map((s) => [s.id, s.name]) }, { k: 'qty', l: 'Quantity received', type: 'number', req: 1 }, { k: 'cost', l: 'Unit cost (KES)', type: 'number' }, { k: 'ref', l: 'Supplier delivery note' }] }); if (!v) return; const s = stockItem(v.sku); s.qty += v.qty; if (v.cost) s.cost = v.cost; K.save(); K.toast(`${v.qty} ${s.unit} received`); K.route(); },
      xl: () => K.xlsx('dss-store-stock.xlsx', [{ name: 'Stock', title: 'Store stock sheet', cols: [{ h: 'SKU', w: 12 }, { h: 'Item', w: 44 }, { h: 'Unit', w: 7 }, { h: 'On hand', w: 10, fmt: 'int' }, { h: 'Reorder at', w: 10, fmt: 'int' }, { h: 'Unit cost', w: 11, fmt: 'kes' }, { h: 'Value', w: 13, fmt: 'kes' }, { h: 'Action', w: 12 }], rows: K.db.stock.map((s) => [s.sku, s.name, s.unit, s.qty, s.reorder, s.cost, { f: 'D{r}*F{r}' }, { f: 'IF(D{r}<=E{r},"Reorder","OK")' }]), totals: { 6: 'SUM' } }, { name: 'Job materials', title: 'Materials issued against used, by job', cols: [{ h: 'Job', w: 10 }, { h: 'Client', w: 28 }, { h: 'SKU', w: 12 }, { h: 'Issued', w: 9, fmt: 'int' }, { h: 'Used', w: 9, fmt: 'int' }, { h: 'Returned', w: 9, fmt: 'int' }, { h: 'Variance', w: 9, fmt: 'int' }, { h: 'Unit cost', w: 11, fmt: 'kes' }, { h: 'Variance cost', w: 13, fmt: 'kes' }], rows: K.db.jobs.flatMap((j) => j.issues.map((i) => [j.id, j.client, i.sku, i.issued, i.used == null ? '' : i.used, i.returned, { f: 'IF(E{r}="","",D{r}-E{r}-F{r})' }, (stockItem(i.sku) || {}).cost || 0, { f: 'IF(G{r}="",0,G{r}*H{r})' }])), totals: { 8: 'SUM' } }])
    });
  }

  /* ---------- warranties ---------- */
  const wStatus = (w) => { const exp = K.addDays(w.installed, w.years * 365); const d = K.daysBetween(new Date(), exp); return { exp, d, st: d < 0 ? 'Expired' : d < 90 ? 'Expiring' : 'Active' }; };
  function warranty(el) {
    const ex = K.db.warranties.filter((w) => wStatus(w).st === 'Expiring');
    el.innerHTML = K.ph('Warranty register', 'Every serial number installed, with its warranty end date.', `<button class="btn" data-do="csv">${I('download')}CSV</button>`) +
      (ex.length ? `<div class="note warn" style="margin-bottom:14px"><b>${ex.length} warranties end within 90 days.</b> Offer a service plan or replacement before they lapse. <button class="btn sm" data-do="remind" style="margin-left:8px">${I('message-square')}SMS these clients</button></div>` : '') + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'w', rows: () => K.db.warranties, search: ['serial', 'client', 'item', 'brand', 'job'], placeholder: 'Search by serial, client or product', filters: [{ k: 'st', l: 'Status', opts: ['Active', 'Expiring', 'Expired'], v: (w) => wStatus(w).st }, { k: 'brand', l: 'Brand', opts: [...new Set(K.db.warranties.map((w) => w.brand))] }],
      cols: [{ k: 'serial', l: 'Serial', v: (w) => `<div class="cell-main mono">${esc(w.serial)}</div><div class="cell-sub">${esc(w.item)}</div>` }, { k: 'client', l: 'Client', v: (w) => `${esc(w.client)}<div class="cell-sub">${esc(w.job)}</div>` }, { k: 'installed', l: 'Installed', v: (w) => K.date(w.installed) }, { k: 'exp', l: 'Warranty ends', v: (w) => K.date(wStatus(w).exp), s: (w) => wStatus(w).d }, { k: 'st', l: 'Status', v: (w) => { const s = wStatus(w); return K.badge(s.st === 'Expiring' ? `${s.d} days left` : s.st, s.st === 'Active' ? 'good' : s.st === 'Expiring' ? 'warn' : 'bad'); } }],
      actions: () => `<button class="btn sm" data-act="claim">Service call</button>`, onAction: (a, w) => newCall({ job: w.job, serial: w.serial, issue: `Warranty claim: ${w.item}` }) });
    K.bind(el, {
      csv: () => K.csv('dss-warranty-register.csv', [['Serial', 'Item', 'Brand', 'Client', 'Job', 'Installed', 'Years', 'Ends', 'Status'], ...K.db.warranties.map((w) => { const s = wStatus(w); return [w.serial, w.item, w.brand, w.client, w.job, w.installed, w.years, K.iso(s.exp), s.st]; })]),
      remind: () => { ex.forEach((w) => { const j = job(w.job); if (j) K.sms(j.phone, `${K.db.company.name}: the warranty on your ${w.item} ends on ${K.date(wStatus(w).exp)}. Call ${K.db.company.phone} about a service plan.`); }); }
    });
  }

  /* ---------- service calls ---------- */
  async function newCall(pre = {}) {
    const v = await K.form({ title: 'New service call', values: pre, fields: [{ k: 'job', l: 'Client / job', type: 'select', full: 1, opts: K.db.jobs.map((j) => [j.id, `${j.client} · ${j.id}`]) }, { k: 'serial', l: 'Serial (if a specific item)' }, { k: 'issue', l: 'Issue reported', req: 1, full: 1 }, { k: 'crew', l: 'Crew', type: 'select', opts: [['', 'Not yet assigned'], ...K.db.crews.map((c) => [c.id, c.name])] }, { k: 'date', l: 'Visit date', type: 'date' }] });
    if (!v) return; const j = job(v.job);
    const id = 'SC-' + String(K.db.meta.seq.sc = (K.db.meta.seq.sc || 0) + 1).padStart(4, '0');
    K.db.calls.unshift({ id, job: v.job, client: j.client, serial: v.serial, issue: v.issue, status: v.crew && v.date ? 'Booked' : 'Open', crew: v.crew, date: v.date, created: Date.now(), notes: [] });
    if (v.crew && v.date) K.db.visits.push({ id: K.uid('V'), job: v.job, type: 'Service visit', date: v.date, crew: v.crew, time: '10:00', done: false });
    K.save(); K.toast(`Service call ${id} logged`); K.go('service');
  }
  function service(el) {
    el.innerHTML = K.ph('Service calls', 'After-sales faults and warranty claims.', `<button class="btn pri" data-do="new">${I('plus')}New call</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'sc', rows: () => K.db.calls, search: ['id', 'client', 'issue', 'serial'], filters: [{ k: 'status', l: 'Status', opts: ['Open', 'Booked', 'Resolved'] }], cols: [{ k: 'issue', l: 'Call', v: (c) => `<div class="cell-main">${esc(c.issue)}</div><div class="cell-sub">${c.id} · ${esc(c.site || c.client)}${c.serial ? ' · ' + esc(c.serial) : ''}</div>${c.source ? `<span class="b info plain" style="margin-top:4px">${esc(c.source)}</span>` : ''}` }, { k: 'prio', l: 'Priority', v: (c) => K.badge(c.prio || 'Medium', { Critical: 'bad', High: 'warn', Medium: 'info', Low: '' }[c.prio || 'Medium']) }, { k: 'crew', l: 'Crew', v: (c) => esc(c.crew ? crewName(c.crew) : 'Unassigned') }, { k: 'date', l: 'Visit', v: (c) => (c.date ? K.date(c.date) : '—') }, { k: 'created', l: 'Logged', v: (c) => `<span class="muted">${K.ago(c.created)}</span>` }, { k: 'status', l: 'Status', v: (c) => K.badge(c.status, c.status === 'Resolved' ? 'good' : c.status === 'Booked' ? 'info' : 'bad') }],
      actions: (c) => `<button class="btn sm ghost icon" data-act="m" aria-label="Actions">${I('ellipsis')}</button>`,
      onAction: (a, c, btn) => K.menu(btn, [{ label: 'Book visit', icon: 'calendar', run: async () => { const v = await K.form({ title: 'Book visit for ' + c.id, fields: [{ k: 'crew', l: 'Crew', type: 'select', opts: K.db.crews.map((x) => [x.id, x.name]) }, { k: 'date', l: 'Date', type: 'date', req: 1 }], values: c }); if (v) { Object.assign(c, v, { status: 'Booked' }); K.db.visits.push({ id: K.uid('V'), job: c.job, client: c.site || c.client, type: 'Service visit', date: v.date, crew: v.crew, time: '10:00', done: false }); const j = job(c.job); const ph = (j && j.phone) || c.phone; if (ph) K.sms(ph, `${K.db.company.name}: a technician will visit on ${K.date(v.date)} about ${c.issue.toLowerCase()}.`); K.save(); K.route(); } } }, { label: 'Mark resolved', icon: 'check', run: () => { c.status = 'Resolved'; K.save(); K.route(); } }, ...(c.job ? [{ label: 'Open job', icon: 'external-link', run: () => K.go('job/' + c.job) }] : []), '-', { label: 'Delete', icon: 'trash-2', danger: true, run: async () => { if (await K.confirm(`Delete ${c.id}?`, { ok: 'Delete', danger: true })) { K.remove('calls', c.id); K.route(); } } }]) });
    K.bind(el, { new: () => newCall() });
  }
  async function smsTo(phone, text) { const v = await K.form({ title: 'Send SMS', submit: 'Send', fields: [{ k: 'to', l: 'Phone', def: phone, req: 1 }, { k: 'text', l: 'Message', type: 'textarea', full: 1, req: 1, def: text }] }); if (v) K.sms(v.to, v.text); }

  /* ---------- DSS workspace: jobs from Solar Design, service calls from Solar Monitor ---------- */
  function importWs(initial) {
    const added = [];
    K.wsTake('jobs', (it) => {
      const ex = K.db.jobs.find((j) => j.fromQuote === it.ref); if (ex) return ex.id;
      const pl = S.places.find((x) => x.area === it.area) || S.places.find((x) => x.county === it.county) || S.places[0];
      const id = 'JB-' + (K.db.meta.seq.job = (K.db.meta.seq.job || 110) + 1);
      const date = K.iso(K.addDays(new Date(), 2));
      K.db.jobs.unshift({ id, client: it.client, phone: it.phone || '', area: it.area || pl.area, county: it.county || pl.county, lat: pl.lat, lng: pl.lng, kwp: it.kwp, bat: it.bat, type: it.type, stage: 'Survey', crew: K.db.crews[0].id, date, created: Date.now(), survey: null, issues: [], check: {}, sigs: {}, serials: [], notes: it.notes || '', fromQuote: it.ref, value: it.value, plan: it.bom || [] });
      K.db.visits.push({ id: K.uid('V'), job: id, type: 'Site survey', date, crew: K.db.crews[0].id, time: '09:00', done: false });
      added.push(`job ${id} for ${it.client} (quote ${it.ref})`); return id;
    });
    K.wsTake('calls', (it) => {
      const nm = (x) => String(x || '').toLowerCase();
      const j = K.db.jobs.find((x) => nm(x.client) === nm(it.client) || nm(it.site).startsWith(nm(x.client).split(',')[0]));
      const id = 'SC-' + String(K.db.meta.seq.sc = (K.db.meta.seq.sc || 0) + 1).padStart(4, '0');
      K.db.calls.unshift({ id, job: j ? j.id : '', client: it.client, site: it.site, phone: it.phone || (j && j.phone) || '', serial: it.serial || '', issue: it.issue, prio: it.prio || 'Medium', status: 'Open', crew: '', date: '', created: Date.now(), notes: [], source: 'Solar Monitor ' + (it.kind || 'alarm'), ref: it.ref || '' });
      added.push(`service call ${id} for ${it.site || it.client}`); return id;
    });
    if (!added.length) return;
    K.save();
    const msg = 'From the DSS workspace: ' + added.join('; ');
    if (initial) setTimeout(() => K.toast(msg, 'info', 7000), 400); else { K.toast(msg, 'info', 7000); K.route(); }
  }
  function settings(el) {
    const c = K.db.company; const F = [{ k: 'name', l: 'Company name', req: 1 }, { k: 'phone', l: 'Phone', req: 1 }, { k: 'address', l: 'Address', full: 1 }, { k: 'epra', l: 'EPRA solar PV contractor licence number', hint: 'Printed on every completion certificate.' }];
    el.innerHTML = K.ph('Settings', 'Company details printed on certificates and SMS.') + K.card('Company', `<form class="fgrid" id="cf">${F.map((f) => K.fieldHTML(f, c[f.k])).join('')}</form>`, { foot: '<button class="btn pri" data-do="s">Save</button>' }) + `<div style="margin-top:16px">${K.card('Messages sent ' + K.demo, '<div id="sm"></div>')}</div>`;
    K.table({ el: $('#sm', el), id: 'sm', rows: () => K.db.sms || [], search: ['to', 'text'], empty: 'No messages yet', cols: [{ k: 'to', l: 'To', v: (x) => esc(K.phone(x.to)) }, { k: 'text', l: 'Message', v: (x) => `<span class="small">${esc(x.text)}</span>` }, { k: 'at', l: 'Sent', v: (x) => `<span class="muted">${K.dt(x.at)}</span>` }] });
    K.bind(el, { s: () => { Object.assign(c, K.readFields($('#cf', el), F)); K.save(); K.toast('Saved'); } });
  }
  K.app({
    key: 'solar-field', onWorkspace: importWs, name: 'Pentarch Solar Field', short: 'Solar Field', tagline: 'runs installation crews from survey to signed handover.', seed, home: 'jobs',
    nav: [{ grp: '', items: [{ id: 'jobs', label: 'Jobs', icon: 'hard-hat' }, { id: 'schedule', label: 'Schedule', icon: 'calendar' }, { id: 'crews', label: 'Crews and licences', icon: 'users', count: () => K.db.techs.filter((t) => K.daysBetween(new Date(), t.expiry) < 60).length }] }, { grp: 'Stock', items: [{ id: 'store', label: 'Store', icon: 'warehouse', count: () => K.db.stock.filter((s) => s.qty <= s.reorder).length }] }, { grp: 'After-sales', items: [{ id: 'warranty', label: 'Warranty register', icon: 'shield-check', count: () => K.db.warranties.filter((w) => wStatus(w).st === 'Expiring').length }, { id: 'service', label: 'Service calls', icon: 'wrench', count: () => K.db.calls.filter((c) => c.status === 'Open').length }] }, { grp: 'Account', items: [{ id: 'settings', label: 'Settings', icon: 'settings' }] }],
    navOf: { job: 'jobs' },
    routes: { jobs, job: jobView, schedule, crews, store, warranty, service, settings },
    tour: [
      { sel: '.board', title: 'Every job by stage', text: 'Survey, scheduled, installing, commissioning, handed over. Open a card to work on it.', go: '#jobs' },
      { sel: '.steps', title: 'One job, start to finish', text: 'The survey with photos and GPS, materials issued and used, the commissioning checklist and the certificate all live on the job.', go: '#job/JB-102' },
      { sel: '#t-tabs', title: 'Commissioning and handover', text: 'Record test readings, collect both signatures and print the completion certificate with serials and warranty dates.' },
      { sel: '.week', title: 'Crew schedule', text: 'A week view of every visit by crew. Book, move or reassign in two taps.', go: '#schedule' },
      { sel: '#tbl', title: 'Warranty register', text: 'Search any serial number. Expiring warranties are flagged so you can offer a service plan.', go: '#warranty' },
      { sel: '#k-help', title: 'Help and reset', text: 'Restart the tour or reset the demo data here.' }
    ]
  });
})();
