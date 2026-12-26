/* Pentarch FarmFlow — solar pump and drip irrigation controller dashboard. */
(function () {
  'use strict';
  const S = window.SOLAR, $ = K.$, esc = K.esc, I = K.icon;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hourOf = (d = new Date()) => d.getHours() + d.getMinutes() / 60;
  const sunAt = (h) => (h < 6.3 || h > 18.5 ? 0 : Math.pow(Math.sin((Math.PI * (h - 6.3)) / 12.2), 1.2));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const r01 = (s) => (hash(String(s)) % 10000) / 10000;

  function seed() {
    const now = Date.now();
    const zones = [
      { id: 'Z1', name: 'Greenhouse 1', crop: 'Tomatoes (Anna F1)', area: 240, emitters: 480, lph: 2, valve: 'V1', sensor: 'SM-01', low: 24, high: 34, mode: 'Auto', m: 27, open: false },
      { id: 'Z2', name: 'Open field A', crop: 'Sukuma wiki (kale)', area: 1000, emitters: 1200, lph: 1.6, valve: 'V2', sensor: 'SM-02', low: 22, high: 32, mode: 'Schedule', m: 21, open: false },
      { id: 'Z3', name: 'Greenhouse 2', crop: 'Capsicum (California Wonder)', area: 240, emitters: 480, lph: 2, valve: 'V3', sensor: 'SM-03', low: 25, high: 35, mode: 'Auto', m: 31, open: false },
      { id: 'Z4', name: 'Orchard', crop: 'Hass avocado, 60 trees', area: 2000, emitters: 240, lph: 4, valve: 'V4', sensor: 'SM-04', low: 20, high: 30, mode: 'Schedule', m: 26, open: false },
      { id: 'Z5', name: 'Fodder plot', crop: 'Napier grass', area: 1500, emitters: 900, lph: 2, valve: 'V5', sensor: 'SM-05', low: 18, high: 28, mode: 'Manual', m: 19, open: false }
    ];
    const schedules = [
      { id: 'P1', zone: 'Z2', start: '06:30', mins: 40, days: [0, 1, 2, 3, 4, 5, 6], skipAbove: 30, minTank: 20, on: true },
      { id: 'P2', zone: 'Z2', start: '16:30', mins: 30, days: [0, 2, 4], skipAbove: 30, minTank: 25, on: true },
      { id: 'P3', zone: 'Z4', start: '07:15', mins: 60, days: [1, 4], skipAbove: 27, minTank: 30, on: true },
      { id: 'P4', zone: 'Z5', start: '17:00', mins: 45, days: [5], skipAbove: 26, minTank: 40, on: false }
    ];
    const log = []; const water = [];
    for (let d = 13; d >= 0; d--) { const day = K.iso(K.addDays(new Date(), -d)); const sun = 0.7 + 0.3 * r01('w' + day); zones.forEach((z) => water.push({ day, zone: z.id, litres: Math.round(z.emitters * z.lph * (0.6 + 0.5 * r01(day + z.id)) * (z.id === 'Z5' && d % 7 ? 0.2 : 1)) })); log.push({ id: 'R' + d, day, pumpHrs: +(5.2 * sun + 0.8 * r01('p' + day)).toFixed(1), litres: Math.round(17500 * sun), kwh: +(1.1 * 5.2 * sun).toFixed(1) }); }
    return {
      farm: { name: 'DSS Farm', location: 'Set the farm location in Settings', county: 'Machakos', phones: '0712 936 685', diesel: 260, manager: 'Farm manager' },
      pump: { model: 'Solar submersible 1.1 kW, 4-inch, MPPT drive', kw: 1.1, maxFlow: 62, head: 60, depth: 85, pvKwp: 1.65, cutIn: 0.3, auto: true, running: false, dry: false, hoursToday: 0, litresToday: 0 },
      tank: { cap: 10000, level: 62, low: 20, high: 95 },
      zones, schedules, water, log,
      rules: [{ id: 'A1', what: 'Tank below low level', on: true }, { id: 'A2', what: 'Pump dry-run (borehole level low)', on: true }, { id: 'A3', what: 'Zone moisture below its low mark for 2 hours', on: true }, { id: 'A4', what: 'Pump not running at midday in full sun', on: true }, { id: 'A5', what: 'Controller enclosure opened', on: false }],
      events: [{ id: 'E1', at: now - 5 * 3600e3, text: 'Greenhouse 1 opened automatically at 23% moisture', kind: 'info' }, { id: 'E2', at: now - 26 * 3600e3, text: 'Pump stopped: tank full (95%)', kind: 'good' }, { id: 'E3', at: now - 50 * 3600e3, text: 'Dry-run protection tripped, pump rested 30 min', kind: 'warn' }],
      sms: [], meta: { seq: {} }
    };
  }

  /* ---------- simulation ---------- */
  let lastRunKey = {};
  const zoneFlow = (z) => (z.emitters * z.lph) / 60; // L/min
  const evt = (text, kind = 'info', sms = false) => { K.db.events.unshift({ id: K.uid('E'), at: Date.now(), text, kind }); K.db.events = K.db.events.slice(0, 150); if (sms) K.db.farm.phones.split(',').forEach((p) => K.sms(p.trim(), `${K.db.farm.name}: ${text}`)); };
  function pvW() { const h = hourOf(); return K.db.pump.pvKwp * 1000 * 0.8 * sunAt(h) * (0.75 + 0.25 * r01(K.iso() + Math.floor(h * 6))); }
  function pumpFlow() { const p = K.db.pump; const w = pvW(); const f = w / (p.kw * 1000); if (!p.running || p.dry || f < p.cutIn) return 0; return p.maxFlow * Math.min(1, f); }
  function tick() {
    const db = K.db, p = db.pump, t = db.tank, dtMin = 0.5 * 20; // each 3 s tick ≈ 10 simulated minutes of water balance, scaled down
    const sun = sunAt(hourOf());
    // schedules
    const nowT = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`; const dow = (new Date().getDay() + 6) % 7;
    db.schedules.forEach((s) => { if (!s.on || !s.days.includes(dow)) return; const key = s.id + K.iso(); if (s.start === nowT && !lastRunKey[key]) { lastRunKey[key] = 1; runProgram(s, true); } });
    db.zones.forEach((z) => { if (z.until && Date.now() > z.until) { z.open = false; z.until = 0; evt(`${z.name} closed after its run`); } });
    // auto zones
    db.zones.filter((z) => z.mode === 'Auto').forEach((z) => { if (!z.open && z.m < z.low && t.level > t.low) { z.open = true; evt(`${z.name} opened automatically at ${Math.round(z.m)}% moisture`); } else if (z.open && !z.until && z.m >= z.high) { z.open = false; evt(`${z.name} closed at ${Math.round(z.m)}% moisture`, 'good'); } });
    // pump auto
    if (p.auto && !p.dry) { if (!p.running && t.level < t.high - 10 && pvW() > p.kw * 1000 * p.cutIn) { p.running = true; evt('Pump started: enough sun and tank below its top mark'); } if (p.running && t.level >= t.high) { p.running = false; evt('Pump stopped: tank full', 'good'); } }
    if (p.running && Math.random() < 0.002) { p.dry = true; p.running = false; evt('Dry-run protection tripped: borehole level low. Pump resting 30 minutes.', 'warn', true); setTimeout(() => { K.db.pump.dry = false; }, 45000); }
    // water balance
    const inflow = pumpFlow() * dtMin; const outflow = K.sum(db.zones.filter((z) => z.open), zoneFlow) * dtMin;
    const lvlL = Math.max(0, Math.min(t.cap, (t.level / 100) * t.cap + (inflow - outflow) / 6));
    const wasLow = t.level <= t.low; t.level = (lvlL / t.cap) * 100;
    if (!wasLow && t.level <= t.low) { evt(`Tank down to ${Math.round(t.level)}%. Auto zones paused.`, 'warn', true); db.zones.filter((z) => z.mode === 'Auto' && z.open && !z.until).forEach((z) => (z.open = false)); }
    if (t.level <= 1) db.zones.forEach((z) => (z.open = false));
    p.litresToday += inflow / 6; if (p.running && pumpFlow() > 0) p.hoursToday += 3 / 3600 * 20;
    db.zones.forEach((z) => { z.m = K.clamp(z.m + (z.open ? 0.35 : 0) - (0.03 + 0.06 * sun), 8, 48); if (z.open) { const w = db.water.find((x) => x.day === K.iso() && x.zone === z.id); if (w) w.litres += Math.round((zoneFlow(z) * dtMin) / 6); else db.water.push({ day: K.iso(), zone: z.id, litres: 0 }); } });
    K.save();
  }
  function runProgram(s, auto) {
    const z = K.find('zones', s.zone); const t = K.db.tank;
    if (z.m > s.skipAbove) { evt(`${z.name} run skipped: soil already at ${Math.round(z.m)}%`); return false; }
    if (t.level < s.minTank) { evt(`${z.name} run skipped: tank at ${Math.round(t.level)}%`, 'warn', true); return false; }
    z.open = true; z.until = Date.now() + Math.max(20, s.mins * 1.5) * 1000; evt(`${z.name} ${auto ? 'started by schedule' : 'started now'} for ${s.mins} min`); return true;
  }

  /* ---------- farm view ---------- */
  const gauge = (pct, label) => { const a = (Math.PI * K.clamp(pct, 0, 100)) / 100; const x = 100 - 80 * Math.cos(a), y = 100 - 80 * Math.sin(a); const col = pct <= K.db.tank.low ? '#c0262d' : pct < 40 ? '#b86e00' : '#1d5fb8'; return `<svg viewBox="0 0 200 120" class="gauge" role="img" aria-label="${label} ${Math.round(pct)}%"><path d="M20 100 A80 80 0 0 1 180 100" stroke="var(--sunken)" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" stroke="${col}" stroke-width="16" fill="none" stroke-linecap="round"/><text x="100" y="92" text-anchor="middle" font-size="30" font-weight="650" fill="var(--ink)">${Math.round(pct)}%</text><text x="100" y="114" text-anchor="middle" font-size="11" fill="var(--ink-3)">${label}</text></svg>`; };
  function farm(el) {
    el.innerHTML = K.ph(esc(K.db.farm.name), `${esc(K.db.farm.location)} · controller live ${K.demo}`, `<button class="btn" data-do="sms">${I('message-square')}SMS commands</button><button class="btn pri" data-do="pump" id="t-pump"></button>`) + '<div id="kp"></div>' +
      `<div class="grid g-1-2"><div class="stack">${K.card('Tank', '<div id="tank"></div>')}${K.card('Pump', '<div id="pump"></div>')}</div>${K.card('Zones', '<div id="zones" class="zones"></div>', { acts: '<a class="btn sm" href="#zones">Manage zones</a>' })}</div>
      <div class="grid g-2-1" style="margin-top:16px">${K.card('Today: sun and pumping', '<div class="legend"><span><i style="background:#f0a23a"></i>Solar power to pump (W)</span><span><i style="background:#1d5fb8"></i>Flow (L/min)</span></div><div class="chart-box sm"><canvas id="cd"></canvas></div>')}${K.card('Recent events', '<div id="ev" class="stack"></div>')}</div>`;
    const hrs = []; for (let h = 6; h <= 19; h += 0.5) hrs.push(h);
    K.chart($('#cd', el), { type: 'line', data: { labels: hrs.map((h) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`), datasets: [{ data: hrs.map((h) => (h > hourOf() ? null : Math.round(K.db.pump.pvKwp * 800 * sunAt(h) * (0.75 + 0.25 * r01(K.iso() + Math.floor(h * 6)))))), borderColor: '#f0a23a', backgroundColor: 'rgba(240,162,58,.15)', fill: true, pointRadius: 0, tension: 0.3, yAxisID: 'y' }, { data: hrs.map((h) => (h > hourOf() ? null : Math.round(Math.min(1, (K.db.pump.pvKwp * 800 * sunAt(h)) / 1100) >= 0.3 ? K.db.pump.maxFlow * Math.min(1, (K.db.pump.pvKwp * 800 * sunAt(h)) / 1100) : 0))), borderColor: '#1d5fb8', pointRadius: 0, tension: 0.3, yAxisID: 'y1' }] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y1: { position: 'right', grid: { display: false }, beginAtZero: true } } } });
    const draw = () => {
      const p = K.db.pump, t = K.db.tank, w = pvW(), f = pumpFlow();
      const open = K.db.zones.filter((z) => z.open);
      const today = K.sum(K.db.water.filter((x) => x.day === K.iso()), (x) => x.litres);
      $('#kp', el).innerHTML = K.kpis([{ l: 'Solar to pump', icon: 'sun', v: K.n(w) + '<small>W</small>', d: K.pct(w / (p.kw * 1000), 0) + ' of pump rating' }, { l: 'Pump flow', icon: 'droplets', v: K.n(f, 1) + '<small>L/min</small>', d: p.dry ? 'resting: dry-run' : p.running ? 'running' : 'stopped', dc: p.dry ? 'dn' : '' }, { l: 'Tank', icon: 'gauge', v: K.n((t.level / 100) * t.cap) + '<small>L</small>', d: K.pct(t.level / 100, 0) + ' of ' + K.n(t.cap) + ' L' }, { l: 'Zones watering', icon: 'sprout', v: open.length, d: open.map((z) => z.name).join(', ') || 'none' }, { l: 'Water to crops today', icon: 'activity', v: K.n(today) + '<small>L</small>' }]);
      $('#tank', el).innerHTML = gauge(t.level, 'tank level') + `<div class="between small muted"><span>Low mark ${t.low}%</span><span>Pump stops at ${t.high}%</span></div>`;
      $('#pump', el).innerHTML = `<div class="between"><div><div class="cell-main">${esc(p.model)}</div><div class="cell-sub">${K.n(p.pvKwp, 2)} kWp array · ${p.head} m head · borehole ${p.depth} m</div></div>${p.dry ? K.badge('Dry-run rest', 'bad') : p.running ? K.badge('Running', 'good') : K.badge('Stopped')}</div><div class="row" style="margin-top:12px"><label class="chk"><input type="checkbox" id="auto" ${p.auto ? 'checked' : ''}> Automatic (run when sunny, stop when tank is full)</label></div><dl class="dl" style="margin-top:10px"><dt>Pumped today</dt><dd class="num">${K.n(p.litresToday)} L</dd><dt>Run time today</dt><dd class="num">${K.n(p.hoursToday, 1)} h</dd></dl>`;
      $('#t-pump', el).innerHTML = p.running ? `${I('power')}Stop pump` : `${I('power')}Start pump`;
      $('#zones', el).innerHTML = K.db.zones.map((z) => `<div class="zone ${z.open ? 'open' : ''}"><div class="between"><div><div class="cell-main">${esc(z.name)}</div><div class="cell-sub">${esc(z.crop)} · ${esc(z.mode)}</div></div><button class="btn sm ${z.open ? 'pri' : ''}" data-do="valve" data-arg="${z.id}" aria-pressed="${z.open}">${z.open ? 'Close valve' : 'Open valve'}</button></div><div class="moist"><div class="bar ${z.m < z.low ? 'bad' : z.m > z.high ? 'warn' : 'good'}" style="height:9px"><i style="width:${(z.m / 50) * 100}%"></i></div><span class="mk" style="left:${(z.low / 50) * 100}%"></span><span class="mk" style="left:${(z.high / 50) * 100}%"></span></div><div class="between small"><span>Soil moisture <b class="num">${K.n(z.m, 1)}%</b></span><span class="muted">target ${z.low}–${z.high}% · ${K.n(zoneFlow(z), 1)} L/min</span></div></div>`).join('');
      $('#ev', el).innerHTML = K.db.events.slice(0, 7).map((e) => `<div><div class="small muted">${K.ago(e.at)}</div><div>${esc(e.text)}</div></div>`).join('');
      const a = $('#auto', el); if (a) a.onchange = () => { p.auto = a.checked; K.save(); K.toast(p.auto ? 'Pump on automatic' : 'Pump on manual'); };
    };
    draw(); K.onTick = draw;
    K.bind(el, {
      pump: () => { const p = K.db.pump; if (p.dry) return K.toast('Pump is resting after a dry-run trip', 'warn'); p.running = !p.running; if (p.running && pvW() < p.kw * 1000 * p.cutIn) K.toast('Started, but there is not enough sun for flow yet', 'warn'); evt(`Pump ${p.running ? 'started' : 'stopped'} by hand`); K.save(); draw(); },
      valve: (id) => { const z = K.find('zones', id); if (!z.open && K.db.tank.level <= 2) return K.toast('Tank is empty', 'warn'); z.open = !z.open; z.until = 0; evt(`${z.name} ${z.open ? 'opened' : 'closed'} by hand`); K.save(); draw(); },
      sms: () => smsConsole()
    });
  }
  function smsConsole() {
    const phone = K.db.farm.phones.split(',')[0].trim();
    const d = K.dialog({ title: 'SMS commands ' , wide: false, body: `<p class="small muted">Send a command from an approved phone to the controller's SIM ${K.demo}. Try <span class="kbd">STATUS</span>, <span class="kbd">PUMP ON</span>, <span class="kbd">PUMP OFF</span>, <span class="kbd">ZONE 2 ON 20</span>, <span class="kbd">ZONE 2 OFF</span>.</p><div class="chat" id="chat"></div><div class="row" style="flex-wrap:nowrap;margin-top:10px"><input class="inp" id="cmd" placeholder="Type a command" autocomplete="off"><button class="btn pri" id="go">Send</button></div>` });
    const chat = $('#chat', d.el);
    const add = (who, text) => { chat.insertAdjacentHTML('beforeend', `<div class="msg ${who}">${esc(text)}</div>`); chat.scrollTop = chat.scrollHeight; };
    add('in', `From ${K.phone(phone)}: ready`);
    const handle = (raw) => {
      const c = raw.trim().toUpperCase().replace(/\s+/g, ' '); const p = K.db.pump, t = K.db.tank;
      let m;
      if (c === 'STATUS') return `Tank ${Math.round(t.level)}%. Pump ${p.dry ? 'resting (dry-run)' : p.running ? 'ON ' + K.n(pumpFlow(), 0) + ' L/min' : 'OFF'}. Sun ${K.n(pvW())} W. ${K.db.zones.map((z, i) => `Z${i + 1} ${Math.round(z.m)}%${z.open ? ' open' : ''}`).join(', ')}.`;
      if (c === 'PUMP ON') { if (p.dry) return 'Pump resting after dry-run. Try again in 30 min.'; p.running = true; evt('Pump started by SMS'); return 'Pump ON.'; }
      if (c === 'PUMP OFF') { p.running = false; evt('Pump stopped by SMS'); return 'Pump OFF.'; }
      if ((m = /^ZONE (\d) (ON|OFF)(?: (\d{1,3}))?$/.exec(c))) { const z = K.db.zones[+m[1] - 1]; if (!z) return 'No such zone.'; if (m[2] === 'OFF') { z.open = false; z.until = 0; evt(`${z.name} closed by SMS`); return `${z.name} OFF.`; } const mins = +(m[3] || 15); z.open = true; z.until = Date.now() + Math.max(20, mins * 1.5) * 1000; evt(`${z.name} opened by SMS for ${mins} min`); return `${z.name} ON for ${mins} min.`; }
      return 'Unknown command. Send HELP for the list.';
    };
    const go = () => { const v = $('#cmd', d.el).value; if (!v.trim()) return; add('out', v); $('#cmd', d.el).value = ''; const r = v.trim().toUpperCase() === 'HELP' ? 'STATUS, PUMP ON, PUMP OFF, ZONE n ON mins, ZONE n OFF' : handle(v); K.save(); setTimeout(() => { add('in', r); (K.db.sms = K.db.sms || []).unshift({ id: K.uid('S'), at: Date.now(), to: phone, text: r, status: 'Delivered' }); K.save(); }, 600); };
    $('#go', d.el).onclick = go; $('#cmd', d.el).onkeydown = (e) => { if (e.key === 'Enter') go(); };
  }

  /* ---------- zones ---------- */
  const ZF = [{ k: 'name', l: 'Zone name', req: 1 }, { k: 'crop', l: 'Crop', req: 1 }, { k: 'area', l: 'Area (m²)', type: 'number' }, { k: 'emitters', l: 'Drippers / emitters', type: 'number', req: 1 }, { k: 'lph', l: 'Litres per hour per emitter', type: 'number', step: 0.1, req: 1 }, { k: 'valve', l: 'Valve output' }, { k: 'sensor', l: 'Moisture sensor ID' }, { k: 'mode', l: 'Control', type: 'select', opts: ['Auto', 'Schedule', 'Manual'], hint: 'Auto opens below the low mark and closes at the high mark.' }, { k: 'low', l: 'Low moisture mark (%)', type: 'number' }, { k: 'high', l: 'High moisture mark (%)', type: 'number' }];
  function zones(el) {
    el.innerHTML = K.ph('Zones', 'Each valve, its crop, drippers and moisture targets.', `<button class="btn pri" data-do="add">${I('plus')}Add zone</button>`) + '<div id="tbl"></div><div style="margin-top:16px" id="zc"></div>';
    const t = K.table({ el: $('#tbl', el), id: 'z', rows: () => K.db.zones, search: ['name', 'crop'], cols: [{ k: 'name', l: 'Zone', v: (z) => `<div class="cell-main">${esc(z.name)}</div><div class="cell-sub">${esc(z.crop)} · ${K.n(z.area)} m²</div>` }, { k: 'mode', l: 'Control', v: (z) => K.badge(z.mode, z.mode === 'Auto' ? 'good' : z.mode === 'Schedule' ? 'info' : '') }, { k: 'm', l: 'Moisture', r: 1, v: (z) => `<span class="num" style="color:${z.m < z.low ? 'var(--bad)' : 'inherit'}">${K.n(z.m, 1)}%</span>` }, { k: 'target', l: 'Target', r: 1, v: (z) => `${z.low}–${z.high}%` }, { k: 'flow', l: 'Flow', r: 1, v: (z) => `<span class="num">${K.n(zoneFlow(z), 1)} L/min</span>` }, { k: 'open', l: 'Valve', v: (z) => (z.open ? K.badge('Open', 'info') : K.badge('Closed')) }],
      actions: (z) => `<button class="btn sm" data-act="t">${z.open ? 'Close' : 'Open'}</button><button class="btn sm ghost icon" data-act="e" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="d" aria-label="Delete">${I('trash-2')}</button>`,
      onAction: async (a, z) => { if (a === 't') { z.open = !z.open; z.until = 0; evt(`${z.name} ${z.open ? 'opened' : 'closed'} by hand`); K.save(); return t.draw(); } if (a === 'e') { const v = await K.form({ title: 'Edit ' + z.name, fields: ZF, values: z, validate: (v) => (v.low >= v.high ? 'Low mark must be below the high mark' : null) }); if (v) { Object.assign(z, v); K.save(); K.route(); } } else if (await K.confirm(`Delete ${esc(z.name)} and its schedules?`, { ok: 'Delete', danger: true })) { K.remove('zones', z.id); K.db.schedules = K.db.schedules.filter((s) => s.zone !== z.id); K.save(); K.route(); } } });
    K.onTick = () => t.draw();
    $('#zc', el).innerHTML = K.card('Water to each zone, last 14 days (litres)', '<div class="chart-box"><canvas id="c"></canvas></div>');
    const days = [...new Set(K.db.water.map((w) => w.day))].sort().slice(-14);
    const cols = ['#0f2554', '#1d5fb8', '#0b7a3e', '#b86e00', '#8a94a3', '#c0262d'];
    K.chart($('#c', el), { type: 'bar', data: { labels: days.map((d) => +d.slice(8)), datasets: K.db.zones.map((z, i) => ({ label: z.name, data: days.map((d) => (K.db.water.find((w) => w.day === d && w.zone === z.id) || {}).litres || 0), backgroundColor: cols[i % 6] })) }, options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { stacked: true }, y: { stacked: true } } } });
    K.bind(el, { add: async () => { const v = await K.form({ title: 'Add zone', fields: ZF, values: { mode: 'Schedule', low: 22, high: 32, lph: 2, valve: 'V' + (K.db.zones.length + 1) }, validate: (v) => (v.low >= v.high ? 'Low mark must be below the high mark' : null) }); if (v) { K.db.zones.push(Object.assign({ id: K.uid('Z'), m: 25, open: false }, v)); K.save(); K.route(); } } });
  }

  /* ---------- schedules ---------- */
  function schedules(el) {
    el.innerHTML = K.ph('Schedules', 'Watering programmes. Each one checks soil moisture and tank level before it opens a valve.', `<button class="btn pri" data-do="add">${I('plus')}New programme</button>`) + '<div id="tbl"></div><div class="note" style="margin-top:16px"><b>Best practice for drip on Kenyan smallholdings:</b> water early morning and late afternoon, keep runs short and frequent on sandy soils, and let Auto zones handle greenhouses where moisture swings fastest.</div>';
    const SF = [{ k: 'zone', l: 'Zone', type: 'select', opts: K.db.zones.map((z) => [z.id, z.name]) }, { k: 'start', l: 'Start time', type: 'time', req: 1 }, { k: 'mins', l: 'Run for (minutes)', type: 'number', req: 1, min: 1 }, { k: 'skipAbove', l: 'Skip if moisture above (%)', type: 'number' }, { k: 'minTank', l: 'Only if tank above (%)', type: 'number' }, { k: 'days', l: 'Days', type: 'html', full: 1, html: '' }, { k: 'on', l: 'Enabled', type: 'checkbox', full: 1 }];
    const dayPick = (sel) => `<div class="f"><span style="font-size:12px;font-weight:600;color:var(--ink-2)">Days</span><div class="row" style="margin-top:5px">${DAYS.map((d, i) => `<label class="chip ${sel.includes(i) ? 'on' : ''}"><input type="checkbox" value="${i}" ${sel.includes(i) ? 'checked' : ''} hidden data-day>${d}</label>`).join('')}</div></div>`;
    const edit = async (s) => { const isNew = !s; s = s || { zone: K.db.zones[0].id, start: '06:30', mins: 30, skipAbove: 30, minTank: 20, days: [0, 2, 4], on: true }; SF.find((f) => f.k === 'days').html = dayPick(s.days); let days = s.days.slice(); const v = await K.form({ title: isNew ? 'New programme' : 'Edit programme', fields: SF, values: s, onMount: (d) => d.el.addEventListener('change', (e) => { if (e.target.matches('[data-day]')) { e.target.parentElement.classList.toggle('on', e.target.checked); days = [...d.el.querySelectorAll('[data-day]:checked')].map((x) => +x.value); } }) }); if (!v) return; if (!days.length) return K.toast('Pick at least one day', 'warn'); Object.assign(s, v, { days: days.sort() }); if (isNew) K.db.schedules.push(Object.assign({ id: K.uid('P') }, s)); K.save(); K.route(); };
    K.table({ el: $('#tbl', el), id: 'p', rows: () => K.db.schedules, sort: 'start', cols: [{ k: 'zone', l: 'Zone', v: (s) => `<span class="cell-main">${esc((K.find('zones', s.zone) || {}).name)}</span>` }, { k: 'start', l: 'Starts', v: (s) => `<span class="num">${s.start}</span>` }, { k: 'mins', l: 'Runs', r: 1, v: (s) => s.mins + ' min' }, { k: 'days', l: 'Days', v: (s) => (s.days.length === 7 ? 'Every day' : s.days.map((d) => DAYS[d]).join(', ')) }, { k: 'cond', l: 'Conditions', v: (s) => `<span class="small">skip above ${s.skipAbove}% · tank over ${s.minTank}%</span>` }, { k: 'litres', l: 'Water per run', r: 1, v: (s) => `<span class="num">${K.n(zoneFlow(K.find('zones', s.zone) || { emitters: 0, lph: 0 }) * s.mins)} L</span>` }, { k: 'on', l: 'Status', v: (s) => (s.on ? K.badge('On', 'good') : K.badge('Paused')) }],
      actions: () => `<button class="btn sm" data-act="run">Run now</button><button class="btn sm ghost icon" data-act="e" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="d" aria-label="Delete">${I('trash-2')}</button>`,
      onAction: async (a, s) => { if (a === 'run') { if (runProgram(s, false)) K.toast('Programme started'); else K.toast('Skipped: see the event log on the farm page', 'warn'); K.save(); return; } if (a === 'e') return edit(s); if (await K.confirm('Delete this programme?', { ok: 'Delete', danger: true })) { K.remove('schedules', s.id); K.route(); } } });
    K.bind(el, { add: () => edit() });
  }

  /* ---------- alerts ---------- */
  function alerts(el) {
    el.innerHTML = K.ph('Alerts and SMS', 'Which events send an SMS, and to whom.', `<button class="btn" data-do="console">${I('message-square')}SMS command console</button>`) +
      `<div class="grid g2">${K.card('Alert rules', K.db.rules.map((r) => `<label class="chk" style="display:flex;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-r="${r.id}" ${r.on ? 'checked' : ''}> ${esc(r.what)}</label>`).join(''))}${K.card('SMS recipients', `<label class="f">Phone numbers, separated by commas<input class="inp" id="ph" value="${esc(K.db.farm.phones)}"></label><p class="small muted" style="margin-top:8px">Alerts and command replies go to these numbers. Commands are accepted only from them.</p>`, { foot: '<button class="btn pri" data-do="save">Save</button>' })}</div>
      <div class="grid g2" style="margin-top:16px">${K.card('Event log', '<div id="ev"></div>')}${K.card('SMS sent ' + K.demo, '<div id="sm"></div>')}</div>`;
    K.table({ el: $('#ev', el), id: 'ev', rows: () => K.db.events, search: ['text'], pageSize: 8, cols: [{ k: 'text', l: 'Event', v: (e) => `<span class="small">${esc(e.text)}</span>` }, { k: 'at', l: 'When', v: (e) => `<span class="muted small">${K.dt(e.at)}</span>` }] });
    K.table({ el: $('#sm', el), id: 'sm', rows: () => K.db.sms || [], pageSize: 8, empty: 'No messages yet', cols: [{ k: 'to', l: 'To', v: (x) => esc(K.phone(x.to)) }, { k: 'text', l: 'Message', v: (x) => `<span class="small">${esc(x.text)}</span>` }, { k: 'at', l: 'When', v: (x) => `<span class="muted small">${K.dt(x.at)}</span>` }] });
    el.addEventListener('change', (e) => { const r = e.target.closest('[data-r]'); if (!r) return; K.find('rules', r.dataset.r).on = r.checked; K.save(); K.toast('Alert rule ' + (r.checked ? 'on' : 'off')); });
    K.bind(el, { save: () => { const v = $('#ph', el).value.split(',').map((x) => x.trim()).filter(Boolean); if (!v.length || v.some((x) => !/^0[17]\d{2} ?\d{3} ?\d{3}$/.test(x))) return K.toast('Use numbers like 0700 000 678', 'warn'); K.db.farm.phones = v.join(', '); K.save(); K.toast('Recipients saved'); }, console: () => smsConsole() });
  }

  /* ---------- pump & tank ---------- */
  function pump(el) {
    const p = K.db.pump, t = K.db.tank;
    const PF = [{ k: 'model', l: 'Pump', full: 1 }, { k: 'kw', l: 'Pump rating (kW)', type: 'number', step: 0.05 }, { k: 'pvKwp', l: 'Solar array (kWp)', type: 'number', step: 0.05 }, { k: 'maxFlow', l: 'Flow at full power (L/min)', type: 'number' }, { k: 'head', l: 'Total head (m)', type: 'number' }, { k: 'depth', l: 'Borehole depth (m)', type: 'number' }, { k: 'cutIn', l: 'Start at share of rated power (0–1)', type: 'number', step: 0.05 }];
    const TF = [{ k: 'cap', l: 'Tank capacity (L)', type: 'number' }, { k: 'low', l: 'Low mark (%)', type: 'number' }, { k: 'high', l: 'Pump stops at (%)', type: 'number' }];
    el.innerHTML = K.ph('Pump and tank', 'Equipment, protection settings and the daily run log.', `<button class="btn" data-do="xl">${I('file-spreadsheet')}Water report (Excel)</button>`) +
      `<div class="grid g2">${K.card('Pump', `<form class="fgrid" id="pf">${PF.map((f) => K.fieldHTML(f, p[f.k])).join('')}</form>`, { foot: '<button class="btn pri" data-do="sp">Save pump</button>' })}${K.card('Tank', `<form class="fgrid" id="tf">${TF.map((f) => K.fieldHTML(f, t[f.k])).join('')}</form><div class="note" style="margin-top:14px"><b>Dry-run protection</b> stops the pump when the borehole level probe goes dry, rests it 30 minutes and sends an SMS. It protects the pump from burning out.</div>`, { foot: '<button class="btn pri" data-do="st">Save tank</button>' })}</div>
      <div style="margin-top:16px">${K.card('Daily run log', '<div id="lg"></div>')}</div>`;
    K.table({ el: $('#lg', el), id: 'lg', rows: () => K.db.log.slice().sort((a, b) => (a.day < b.day ? 1 : -1)), cols: [{ k: 'day', l: 'Day', v: (r) => K.date(r.day) }, { k: 'pumpHrs', l: 'Pump hours', r: 1 }, { k: 'litres', l: 'Litres pumped', r: 1, v: (r) => `<span class="num">${K.n(r.litres)}</span>` }, { k: 'kwh', l: 'Solar kWh used', r: 1 }, { k: 'save', l: 'Diesel avoided', r: 1, v: (r) => `<span class="num">${K.kes((r.litres / 1000) * K.db.farm.diesel)}</span>` }], pageSize: 14 });
    K.bind(el, { sp: () => { Object.assign(p, K.readFields($('#pf', el), PF)); K.save(); K.toast('Pump saved'); }, st: () => { const v = K.readFields($('#tf', el), TF); if (v.low >= v.high) return K.toast('Low mark must be below the stop level', 'warn'); Object.assign(t, v); K.save(); K.toast('Tank saved'); }, xl: () => exportWater() });
  }
  function exportWater() {
    const days = [...new Set(K.db.water.map((w) => w.day))].sort();
    const z = K.db.zones;
    K.xlsx(`farm-water-report-${K.iso()}.xlsx`, [
      { name: 'By zone', title: `${K.db.farm.name} · water to crops (litres)`, cols: [{ h: 'Day', w: 12 }, ...z.map((x) => ({ h: x.name, w: 14, fmt: 'int' })), { h: 'Total litres', w: 13, fmt: 'int' }, { h: 'Cubic metres', w: 12, fmt: 'num2' }], rows: days.map((d) => [d, ...z.map((x) => (K.db.water.find((w) => w.day === d && w.zone === x.id) || {}).litres || 0), { f: `SUM(B{r}:${K.colL(z.length)}{r})` }, { f: `${K.colL(z.length + 1)}{r}/1000` }]), totals: Object.fromEntries([...z.map((_, i) => [i + 1, 'SUM']), [z.length + 1, 'SUM'], [z.length + 2, 'SUM']]) },
      { name: 'Pump', title: 'Pump log and diesel avoided', cols: [{ h: 'Day', w: 12 }, { h: 'Pump hours', w: 11, fmt: 'num' }, { h: 'Litres pumped', w: 13, fmt: 'int' }, { h: 'Solar kWh', w: 10, fmt: 'num' }, { h: 'Litres per kWh', w: 13, fmt: 'int' }, { h: 'Diesel cost per m³ (KES)', w: 18, fmt: 'kes' }, { h: 'Diesel avoided (KES)', w: 17, fmt: 'kes' }], rows: K.db.log.map((r) => [r.day, r.pumpHrs, r.litres, r.kwh, { f: 'IF(D{r}=0,0,C{r}/D{r})' }, K.db.farm.diesel, { f: 'C{r}/1000*F{r}' }]), totals: { 1: 'SUM', 2: 'SUM', 3: 'SUM', 6: 'SUM' }, notes: ['Diesel cost per m³ is the farm\u2019s own figure for pumping with a petrol or diesel pump (fuel and upkeep). Edit it in Settings.'] },
      { name: 'Zones', title: 'Zone set-up', cols: [{ h: 'Zone', w: 16 }, { h: 'Crop', w: 26 }, { h: 'Area m²', w: 9, fmt: 'int' }, { h: 'Emitters', w: 9, fmt: 'int' }, { h: 'L/h each', w: 9, fmt: 'num' }, { h: 'Flow L/min', w: 10, fmt: 'num' }, { h: 'mm per hour', w: 11, fmt: 'num2' }], rows: z.map((x) => [x.name, x.crop, x.area, x.emitters, x.lph, { f: 'D{r}*E{r}/60' }, { f: 'IF(C{r}=0,0,D{r}*E{r}/C{r})' }]) }
    ]);
  }

  /* ---------- farmer phone ---------- */
  function phone(el) {
    el.innerHTML = K.ph('Farmer app', 'The phone view for the farm manager. Works on any smartphone; SMS commands cover basic phones.') + `<div class="grid g-1-2"><div class="phone"><div class="scr" id="ph"></div></div><div class="stack">${K.card('How the farm manager uses it', '<p>The tank level comes first, and one tap waters a zone for 15 minutes. Every action is logged in the event list.</p><p class="muted">On a basic phone, send STATUS, PUMP ON or ZONE 2 ON 20 by SMS instead.</p>')}</div></div>`;
    const draw = () => { const t = K.db.tank, p = K.db.pump; $('#ph', el).innerHTML = `<div style="background:#0f2554;color:#fff;padding:16px"><div class="small" style="opacity:.8">${esc(K.db.farm.name)}</div><div class="between" style="margin-top:6px"><div><div style="font-size:30px;font-weight:700" class="num">${Math.round(t.level)}%</div><div class="small" style="opacity:.8">tank · ${K.n((t.level / 100) * t.cap)} L</div></div><div style="text-align:right"><div style="font-weight:650">${p.dry ? 'Resting' : p.running ? 'Pumping' : 'Pump off'}</div><div class="small" style="opacity:.8">${K.n(pumpFlow(), 0)} L/min · ${K.n(pvW())} W sun</div></div></div></div><div style="padding:12px" class="stack"><button class="btn ${p.running ? '' : 'pri'}" style="width:100%;justify-content:center;height:46px" data-do="pump">${I('power')}${p.running ? 'Stop pump' : 'Start pump'}</button>${K.db.zones.map((z) => `<div class="card"><div class="bd" style="padding:10px 12px"><div class="between"><b>${esc(z.name)}</b><span class="num ${z.m < z.low ? '' : 'muted'}" style="${z.m < z.low ? 'color:var(--bad);font-weight:650' : ''}">${Math.round(z.m)}%</span></div><div class="cell-sub">${esc(z.crop)}</div><button class="btn sm ${z.open ? 'pri' : ''}" style="margin-top:8px;width:100%;justify-content:center;height:36px" data-do="z" data-arg="${z.id}">${z.open ? 'Watering · tap to stop' : 'Water 15 min'}</button></div></div>`).join('')}</div>`; };
    draw(); K.onTick = draw;
    K.bind(el, { pump: () => { const p = K.db.pump; if (p.dry) return K.toast('Pump resting after a dry-run trip', 'warn'); p.running = !p.running; evt(`Pump ${p.running ? 'started' : 'stopped'} from the phone`); K.save(); draw(); }, z: (id) => { const z = K.find('zones', id); if (z.open) { z.open = false; z.until = 0; } else { z.open = true; z.until = Date.now() + 25000; } evt(`${z.name} ${z.open ? 'watering 15 min' : 'stopped'} from the phone`); K.save(); draw(); } });
  }

  function settings(el) {
    const f = K.db.farm; const F = [{ k: 'name', l: 'Farm name', req: 1 }, { k: 'location', l: 'Location', full: 1 }, { k: 'county', l: 'County', type: 'select', opts: S.counties.map((c) => c.name) }, { k: 'manager', l: 'Farm manager' }, { k: 'diesel', l: 'Cost of pumping 1 m³ with a fuel pump (KES)', type: 'number', hint: 'Used for the diesel-avoided figures.' }];
    el.innerHTML = K.ph('Settings', 'Farm details used across the controller.') + K.card('Farm', `<form class="fgrid" id="ff">${F.map((x) => K.fieldHTML(x, f[x.k])).join('')}</form>`, { foot: '<button class="btn pri" data-do="s">Save</button>' });
    K.bind(el, { s: () => { Object.assign(f, K.readFields($('#ff', el), F)); K.save(); K.toast('Saved'); } });
  }

  K.app({
    key: 'solar-irrigation', name: 'Pentarch FarmFlow', short: 'FarmFlow', tenantSub: 'Solar irrigation', tagline: 'runs a solar pump, tank and drip zones from soil-moisture readings, schedules and SMS.', seed, home: 'farm', tickMs: 3000,
    nav: [{ grp: '', items: [{ id: 'farm', label: 'Farm now', icon: 'sprout' }, { id: 'zones', label: 'Zones', icon: 'grid-3x3' }, { id: 'schedules', label: 'Schedules', icon: 'clock' }, { id: 'pump', label: 'Pump and tank', icon: 'droplets' }] }, { grp: 'People', items: [{ id: 'phone', label: 'Farmer app', icon: 'smartphone' }, { id: 'alerts', label: 'Alerts and SMS', icon: 'bell' }, { id: 'settings', label: 'Settings', icon: 'settings' }] }],
    routes: { farm, zones, schedules, pump, phone, alerts, settings },
    tick: () => { tick(); if (K.onTick) K.onTick(); },
    tour: [
      { sel: '#tank', title: 'Tank and pump', text: 'The tank level, what the sun is giving the pump and the flow right now. The pump runs itself when it is sunny and stops when the tank is full.', go: '#farm' },
      { sel: '#zones', title: 'Zones and soil moisture', text: 'Each drip zone shows its soil moisture against the crop\u2019s target. Auto zones open and close by themselves.' },
      { sel: '[data-do=sms]', title: 'SMS control', text: 'Check status or start the pump by SMS from a basic phone.' },
      { sel: '#tbl', title: 'Schedules with conditions', text: 'Programmes skip a run if the soil is already wet or the tank is low.', go: '#schedules' },
      { sel: '[data-do=xl]', title: 'Water report', text: 'Litres per zone per day, pump hours and diesel avoided, in Excel with formulas.', go: '#pump' },
      { sel: '#k-help', title: 'Help and reset', text: 'Restart the tour or reset the demo data here.' }
    ]
  });
})();
