/* Pentarch Solar Design: load audit, sizing, BOM, quote and savings for solar installers. */
(function () {
  'use strict';
  const S = window.SOLAR, $ = K.$, $$ = K.$$, esc = K.esc, I = K.icon;
  const STATUS = ['Draft', 'Sent', 'Won', 'Lost'];
  const STC = { Draft: '', Sent: 'info', Won: 'good', Lost: 'bad' };
  const TYPES = { off: 'Off-grid', hybrid: 'Hybrid (grid + battery)', grid: 'Grid-tie (no battery)' };
  const SEG = ['Home', 'School', 'Clinic', 'Business', 'Farm', 'Church'];
  const STD_A = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
  const MM2 = [2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];
  const AMP_DC = { 2.5: 30, 4: 41, 6: 53, 10: 73, 16: 98, 25: 129, 35: 158, 50: 197, 70: 245, 95: 290, 120: 335 };
  const AMP_AC = { 2.5: 24, 4: 32, 6: 41, 10: 57, 16: 76, 25: 101, 35: 125, 50: 151 };
  const RHO = 0.0175;
  const up = (v, arr) => arr.find((x) => x >= v) || arr[arr.length - 1];
  const item = (sku) => K.db.catalogue.find((c) => c.sku === sku);

  /* ---------------- sizing engine ---------------- */
  const vStrChk = (n, pan) => n * pan.spec.vmp;
  function calc(p) {
    const d = p.design, w = { lines: [], warn: [] };
    const loads = p.loads || [];
    const dayWh = K.sum(loads, (l) => l.qty * l.w * l.h);
    const nightWh = K.sum(loads, (l) => l.qty * l.w * l.h * l.night);
    const connW = K.sum(loads, (l) => l.qty * l.w);
    const peakW = connW * d.diversity;
    const surgeW = peakW + Math.max(0, ...loads.map((l) => l.w * (l.surge - 1)));
    const county = S.county(p.county);
    const psh = (K.db.psh && K.db.psh[county.name]) || county.psh;
    const OF = { north: 1, south: 1, flat: 0.97, east: 0.9, west: 0.9 };
    const orientF = OF[d.orient || 'north'] || 1, shade = K.clamp(d.shade || 0, 0, 0.5);
    const pr = +(d.pr * orientF * (1 - shade)).toFixed(3);
    const pan = item(d.panel) || item('PV-JA550');
    // inverter
    const needKW = Math.max(peakW * 1.25, surgeW / 2) / 1000;
    const kinds = d.type === 'grid' ? ['grid'] : d.type === 'hybrid' ? ['hybrid'] : ['off', 'hybrid'];
    const all = K.db.catalogue.filter((c) => c.cat === 'Inverter' && kinds.includes(c.spec.kind)).sort((a, b) => a.spec.kw - b.spec.kw);
    const phased = all.filter((c) => (d.phase === 3 ? c.spec.phase === 3 : c.spec.phase !== 3));
    const invs = phased.length ? phased : all;
    if (!phased.length && d.phase === 3) w.warn.push('No three-phase inverter of this type in the catalogue: a single-phase unit is used. Add a three-phase model or balance loads across phases.');
    let inv = d.inverter !== 'auto' ? item(d.inverter) : null, invN = 1;
    if (!inv) { inv = invs.find((x) => x.spec.kw >= needKW); if (!inv) { inv = invs[invs.length - 1]; invN = Math.ceil(needKW / inv.spec.kw); } }
    else invN = Math.max(1, Math.ceil(needKW / inv.spec.kw));
    if (d.phase === 3 && inv.spec.phase !== 3 && phased.length) w.warn.push(`${inv.name} is single-phase but the site is three-phase. Choose a three-phase inverter or confirm a single-phase backup circuit.`);
    const invKW = inv.spec.kw * invN;
    // PV
    const pvWh = dayWh * d.coverage;
    const kwpNeed = pvWh / (psh * pr) / 1000;
    let nPanels = Math.max(1, Math.ceil((kwpNeed * 1000) / pan.spec.w));
    const vocCold = pan.spec.voc * 1.08;
    const maxSeries = Math.max(1, Math.floor(inv.spec.vocmax / vocCold));
    const mppts = inv.spec.mppt * invN;
    const vmin = inv.spec.vmin || 100;
    const minSeries = Math.ceil((vmin * 1.1) / pan.spec.vmp);
    let strings = Math.max(1, Math.ceil(nPanels / maxSeries));
    if (strings < mppts && nPanels / mppts >= minSeries) strings = mppts;
    if (nPanels < minSeries && minSeries <= maxSeries) { w.lines.push(`Minimum string   = ${minSeries} panels to keep Vmp above the ${vmin} V MPPT start voltage`); nPanels = minSeries; }
    const perString = Math.ceil(nPanels / strings);
    nPanels = perString * strings;
    const kwp = (nPanels * pan.spec.w) / 1000;
    if (vStrChk(perString, pan) < vmin) w.warn.push(`String voltage ${K.n(perString * pan.spec.vmp)} V is below the inverter MPPT start (${vmin} V). Add panels to the string.`);
    if (kwp * 1000 > inv.spec.pvmax * invN) w.warn.push(`PV array ${K.n(kwp, 2)} kWp is above the inverter PV input limit (${K.n((inv.spec.pvmax * invN) / 1000, 1)} kWp). Add an inverter or reduce coverage.`);
    if (strings > mppts * 2) w.warn.push(`${strings} strings on ${mppts} MPPT inputs: a combiner box with string fuses is included.`);
    // battery
    let bat = null, batN = 0, batKWh = 0, usable = 0, series = 1, parallel = 0;
    if (d.type !== 'grid') {
      bat = item(d.battery) || item('BAT-LF48');
      const bus = inv.spec.v || 48;
      if (bat.spec.v > bus || bus % bat.spec.v) { const alt = K.db.catalogue.find((c) => c.cat === 'Battery' && c.spec.v === bus && c.spec.dod >= 0.8) || K.db.catalogue.find((c) => c.cat === 'Battery' && bus % c.spec.v === 0); if (alt) { w.lines.push(`Battery choice   = ${bat.name} does not suit the ${bus} V bus, so ${alt.name} is used`); bat = alt; } }
      const need = d.type === 'off' ? nightWh * d.autonomy : nightWh * d.backup;
      usable = need / 1000;
      const nominal = usable / (bat.spec.dod * 0.92);
      series = Math.max(1, Math.round((inv.spec.v || 48) / bat.spec.v));
      parallel = Math.max(1, Math.ceil(nominal / (bat.spec.kwh * series)));
      batN = series * parallel; batKWh = batN * bat.spec.kwh;
      if (bat.spec.v * series !== inv.spec.v) w.warn.push(`Battery voltage ${bat.spec.v} V does not divide into the ${inv.spec.v} V inverter bus. Choose a matching battery.`);
    }
    // cables
    const vStr = perString * pan.spec.vmp, iStr = pan.spec.imp;
    const aPV = (2 * d.lenPV * iStr * RHO) / (0.015 * vStr);
    const mmPV = Math.max(4, up(aPV, MM2.filter((x) => x >= 4)));
    const vBus = inv.spec.v || 48;
    const iBat = bat ? (inv.spec.kw * 1000) / (vBus * 0.9) : 0;
    const aBat = bat ? (2 * d.lenBat * iBat * RHO) / (0.01 * vBus) : 0;
    const mmBat = bat ? MM2.find((m) => m >= aBat && AMP_DC[m] >= iBat * 1.25) || 120 : 0;
    const iAC = (invKW * 1000) / (inv.spec.phase === 3 ? 400 * 1.732 : 230);
    const aAC = (2 * d.lenAC * iAC * RHO) / (0.03 * 230);
    const mmAC = MM2.find((m) => m >= aAC && (AMP_AC[m] || 0) >= iAC * 1.25) || 50;
    // protection
    const dcBrk = up(1.25 * pan.spec.isc * Math.ceil(strings / mppts), STD_A);
    const batFuse = bat ? up(1.25 * iBat, STD_A) : 0;
    const acBrk = up(1.25 * iAC, STD_A);
    // energy
    const genDay = kwp * psh * pr; const genMonth = genDay * 30.4;
    w.lines.push(
      `Daily energy      = Σ(qty × W × h)            = ${K.n(dayWh)} Wh/day`,
      `Night energy      = Σ(qty × W × h × night%)   = ${K.n(nightWh)} Wh/day`,
      `Peak demand       = ${K.n(connW)} W connected × ${d.diversity} diversity = ${K.n(peakW)} W (surge ${K.n(surgeW)} W)`,
      `Inverter needed   = max(1.25 × peak, surge ÷ 2) = ${K.n(needKW, 2)} kW → ${invN} × ${inv.name}`,
      `PV array          = ${K.n(pvWh)} Wh ÷ (${psh} PSH × ${pr} PR) = ${K.n(kwpNeed, 2)} kWp → ${nPanels} × ${pan.spec.w} W = ${K.n(kwp, 2)} kWp`,
      `Strings           = ${strings} × ${perString} panels (max ${maxSeries} in series at Voc ${K.n(vocCold, 1)} V cold, limit ${inv.spec.vocmax} V); string Vmp ${K.n(vStr)} V`,
      bat ? `Battery usable    = ${d.type === 'off' ? `${K.n(nightWh)} Wh × ${d.autonomy} day(s)` : `${K.n(nightWh)} Wh × ${K.pct(d.backup, 0)} backup`} = ${K.n(usable, 2)} kWh → nominal ÷ (${bat.spec.dod} DoD × 0.92) → ${batN} × ${bat.spec.kwh} kWh = ${K.n(batKWh, 2)} kWh` : 'Battery           = none (grid-tie)',
      `PV cable          = 2 × ${d.lenPV} m × ${K.n(iStr, 1)} A × ρ ÷ (1.5% × ${K.n(vStr)} V) = ${K.n(aPV, 2)} mm² → ${mmPV} mm²`,
      bat ? `Battery cable     = ${K.n(iBat)} A at ${vBus} V, ${d.lenBat} m, ≤1% drop → ${mmBat} mm²; fuse ${batFuse} A` : '',
      `AC output         = ${K.n(iAC, 1)} A, ${d.lenAC} m, ≤3% drop → ${mmAC} mm²; breaker ${acBrk} A`,
      `PV breaker        = 1.25 × Isc ${pan.spec.isc} A × strings per MPPT → ${dcBrk} A DC`,
      `Expected yield    = ${K.n(kwp, 2)} kWp × ${psh} × ${pr} = ${K.n(genDay, 1)} kWh/day (${K.n(genMonth)} kWh/month)`,
      `Effective PR      = ${d.pr} base × ${orientF} facing ${d.orient || 'north'} × (1 − ${K.pct(shade, 0)} shading) = ${pr}`
    );
    if (d.type === 'grid' || d.type === 'hybrid') {
      const cap = d.phase === 3 ? S.epra.netMeter.domestic3 : S.epra.netMeter.domestic1;
      if (p.segment === 'Home' && d.netMeter && kwp > cap) w.warn.push(`Net metering: domestic ${d.phase === 3 ? 'three' : 'single'}-phase systems are capped at ${cap} kW under the Energy (Net-Metering) Regulations, 2024.`);
      if (d.netMeter && kwp > 10) w.warn.push('Net metering above 10 kW needs an engineer\u2019s feasibility study with the application (Form 001).');
    }
    if (genDay * 1000 < dayWh * d.coverage * 0.95) w.warn.push('Yield is below the target. Check coverage and panel choice.');
    return { dayWh, nightWh, connW, peakW, surgeW, psh, pr, pan, inv, invN, invKW, nPanels, kwp, strings, perString, maxSeries, vStr, bat, batN, batKWh, usable, series, parallel, mmPV, mmBat, mmAC, dcBrk, batFuse, acBrk, genDay, genMonth, iBat, iAC, mppts, w };
  }

  function bomFrom(p, r) {
    const L = [];
    const add = (sku, qty, note = '') => { const c = item(sku); if (c && qty > 0) L.push({ id: K.uid('L'), sku, cat: c.cat, name: c.name + (note ? ` (${note})` : ''), unit: c.unit, qty: Math.round(qty * 100) / 100, price: c.price, cost: c.cost, vat: c.vat || 'Standard' }); };
    const d = p.design;
    add(r.pan.sku, r.nPanels);
    add(d.mount === 'ground' ? 'MNT-GRND' : 'MNT-RAIL', r.nPanels);
    add(r.inv.sku, r.invN);
    if (r.bat) add(r.bat.sku, r.batN);
    add(r.mmPV >= 6 ? 'CBL-PV6' : 'CBL-PV4', Math.ceil(2 * d.lenPV * r.strings + 6));
    if (r.bat) add(r.mmBat >= 50 ? 'CBL-BAT50' : 'CBL-BAT35', Math.ceil(2 * d.lenBat + 1));
    add(r.mmAC >= 10 ? 'CBL-AC10' : 'CBL-AC6', Math.ceil(d.lenAC + 2));
    add('PRT-DCB', r.strings, `${r.dcBrk} A`);
    add('PRT-DCI', Math.min(r.strings, r.mppts));
    add('PRT-SPDDC', Math.min(r.strings, r.mppts));
    add('PRT-SPDAC', 1);
    if (r.bat) add('PRT-FUSE', r.parallel, `${r.batFuse} A`);
    add('PRT-ACB', 2, `${r.acBrk} A`);
    if (d.type !== 'grid') add('PRT-CO', 1);
    if (r.strings > r.mppts * 2) add('PRT-COMB', Math.ceil(r.strings / 2));
    add('PRT-EARTH', 1);
    add('ACC-MC4', r.strings * 2 + 2);
    add('ACC-LOG', 1);
    add('ACC-CONS', 1);
    add('LAB-INST', Math.max(1, Math.round(r.kwp * 10) / 10));
    add('LAB-COMM', 1);
    add('LAB-TRANS', p.county === 'Nairobi' || p.county === 'Machakos' || p.county === 'Kajiado' || p.county === 'Kiambu' ? 1 : 2);
    p.bomSig = sig(r);
    return L;
  }
  const sig = (r) => [r.pan.sku, r.nPanels, r.inv.sku, r.invN, r.bat ? r.bat.sku : '-', r.batN].join('|');
  const stale = (p) => p.bom.length && p.bomSig && p.bomSig !== sig(calc(p)) ? `<div class="note warn" style="margin-bottom:12px"><b>The design has changed since this bill of materials was built.</b> <button class="btn sm" data-do="regen2" style="margin-left:8px">${I('refresh-cw')}Rebuild from design</button></div>` : '';
  const SCOPE = 'Supply, installation, testing and commissioning of the system listed, including mounting, cabling, protection and earthing. Excludes civil works, trenching beyond 10 m, changes to the client’s wiring beyond the distribution board, and Kenya Power fees for net metering.';
  const vatRate = (v) => (v === 'Standard' ? 0.16 : 0);
  function totals(p) {
    const lines = p.bom || [];
    const sub = K.sum(lines, (l) => l.qty * l.price);
    const disc = sub * (p.discount || 0);
    const net = sub - disc;
    const vat = K.sum(lines, (l) => l.qty * l.price * (1 - (p.discount || 0)) * vatRate(l.vat));
    const cost = K.sum(lines, (l) => l.qty * (l.cost || 0));
    return { sub, disc, net, vat, total: net + vat, cost, margin: net ? (net - cost) / net : 0 };
  }
  function roi(p, r, t) {
    const tf = S.tariffs.find((x) => x.code === p.tariff) || S.tariffs[2];
    const rate = (K.db.tariffs && K.db.tariffs[tf.code]) || tf.allin;
    const loadMonth = (r.dayWh / 1000) * 30.4;
    const useMonth = Math.min(r.genMonth, loadMonth);
    const exportMonth = p.design.netMeter && p.design.type !== 'off' ? Math.max(0, r.genMonth - loadMonth) * 0.35 : 0;
    const saveMonth = useMonth * rate + exportMonth * rate * S.epra.netMeter.credit;
    const esc = p.escalation != null ? p.escalation : 0.06;
    const om = 6000 + r.kwp * 600;
    const years = []; let cum = -t.total; let payback = null;
    for (let y = 1; y <= 15; y++) {
      const deg = Math.pow(0.995, y - 1);
      const sav = saveMonth * 12 * Math.pow(1 + esc, y - 1) * deg;
      const batRep = r.bat && y === 11 ? K.sum((p.bom || []).filter((l) => l.cat === 'Battery'), (l) => l.qty * l.price) * 0.7 : 0;
      const net = sav - om - batRep; const prev = cum; cum += net;
      if (payback == null && cum >= 0) payback = y - 1 + -prev / net;
      years.push({ y, rate: rate * Math.pow(1 + esc, y - 1), sav, om, batRep, net, cum });
    }
    return { tf, rate, loadMonth, useMonth, exportMonth, saveMonth, years, payback, billBefore: loadMonth * rate, billAfter: Math.max(0, (loadMonth - useMonth) * rate) };
  }

  /* ---------------- seed ---------------- */
  function seed() {
    const db = {
      company: { name: 'Dynamic Smart Systems', address: 'Genesis House, Utawala, Nairobi, Kenya', phone: '0712 936 685', email: '', pin: '', terms: '70% deposit to order equipment; 30% on commissioning and handover.', validity: 14, warranty: 'Panels: 12-year product and 25-year performance warranty (manufacturer). Inverter: 5 years. Lithium battery: 5 years or 6,000 cycles. Workmanship: 12 months.', prefix: 'DSS-Q-' },
      catalogue: JSON.parse(JSON.stringify(S.catalogue)),
      appliances: JSON.parse(JSON.stringify(S.appliances)).map((a, i) => Object.assign({ id: 'AP' + i }, a)),
      psh: {}, tariffs: {}, projects: [], activity: [], meta: { seq: {} }
    };
    K.db = db;
    const A = (n, qty) => { const a = S.appliances.find((x) => x.name === n); return { id: K.uid('R'), name: a.name, qty, w: a.w, h: a.h, night: a.night, surge: a.surge }; };
    const P = [
      ['Wanjiru Kamau', 'Home', 'Utawala', 'Nairobi', 'hybrid', 'Won', 'DC3', [['LED bulb 9 W', 14], ['Television 43" LED', 2], ['Fridge 300 L', 1], ['Wi-Fi router', 1], ['Laptop', 2], ['Water pump 0.5 hp', 1], ['Microwave', 1], ['CCTV DVR with 4 cameras', 1], ['Iron box', 1]], 60],
      ['Greenleaf Academy, Ruai', 'School', 'Ruai', 'Nairobi', 'hybrid', 'Won', 'SC3', [['LED tube 18 W', 48], ['Desktop PC with monitor', 20], ['Printer (laser)', 2], ['Wi-Fi router', 2], ['Water pump 1 hp', 1], ['Fridge 300 L', 1], ['CCTV DVR with 4 cameras', 2]], 34],
      ['Ruai Family Hospital', 'Clinic', 'Ruai', 'Nairobi', 'hybrid', 'Won', 'SC3', [['LED tube 18 W', 22], ['Fridge 200 L (inverter)', 2], ['Desktop PC with monitor', 4], ['Wi-Fi router', 1], ['Water dispenser', 1], ['Ceiling fan', 6], ['CCTV DVR with 4 cameras', 1]], 20],
      ['Otieno Odhiambo', 'Home', 'Kitengela', 'Kajiado', 'off', 'Won', 'DC2', [['LED bulb 9 W', 10], ['Television 43" LED', 1], ['Satellite decoder', 1], ['Fridge 200 L (inverter)', 1], ['Phone charging', 4], ['Laptop', 1]], 110],
      ['Kangundo Road Cold Store', 'Business', 'Kangundo', 'Machakos', 'hybrid', 'Won', 'SC3', [['Chest freezer 300 L', 4], ['LED tube 18 W', 10], ['Desktop PC with monitor', 1], ['CCTV DVR with 4 cameras', 1]], 9],
      ['Mutua Musyoka farm', 'Farm', 'Wote', 'Makueni', 'off', 'Won', 'GEN', [['Water pump 1 hp', 1], ['LED bulb 9 W', 6], ['Phone charging', 3], ['Television 43" LED', 1]], 8],
      ['Chebet Koech', 'Home', 'Eldoret', 'Uasin Gishu', 'grid', 'Lost', 'DC3', [['LED bulb 9 W', 18], ['Television 43" LED', 2], ['Fridge 300 L', 1], ['Washing machine', 1], ['Air conditioner 12,000 BTU (inverter)', 1], ['Electric kettle', 1]], 25],
      ['Joska Barber and Salon', 'Business', 'Joska', 'Machakos', 'hybrid', 'Won', 'SC2', [['LED tube 18 W', 6], ['Hair dryer (salon)', 2], ['Barber clipper', 4], ['Television 43" LED', 1], ['Water dispenser', 1]], 220],
      ['St. Monica Church, Syokimau', 'Church', 'Syokimau', 'Machakos', 'grid', 'Won', 'SC3', [['LED tube 18 W', 30], ['Ceiling fan', 10], ['Desktop PC with monitor', 1], ['CCTV DVR with 4 cameras', 1]], 12],
      ['Kitengela Agrovet', 'Business', 'Kitengela', 'Kajiado', 'hybrid', 'Won', 'SC2', [['LED tube 18 W', 8], ['Chest freezer 300 L', 1], ['Desktop PC with monitor', 1], ['Wi-Fi router', 1]], 10],
      ['Kamulu Day Secondary School', 'School', 'Kamulu', 'Nairobi', 'hybrid', 'Sent', 'SC3', [['LED tube 18 W', 64], ['Desktop PC with monitor', 30], ['Printer (laser)', 2], ['Wi-Fi router', 2], ['Water pump 1 hp', 1], ['CCTV DVR with 4 cameras', 2], ['Fridge 300 L', 1]], 3],
      ['Mama Njeri Supermarket, Joska', 'Business', 'Joska', 'Machakos', 'hybrid', 'Sent', 'SC3', [['LED tube 18 W', 24], ['Chest freezer 300 L', 3], ['Desktop PC with monitor', 2], ['CCTV DVR with 4 cameras', 1], ['Water dispenser', 1]], 5],
      ['Syokimau Dental Clinic', 'Clinic', 'Syokimau', 'Machakos', 'hybrid', 'Draft', 'SC3', [['LED tube 18 W', 12], ['Air conditioner 12,000 BTU (inverter)', 1], ['Desktop PC with monitor', 2], ['Fridge 200 L (inverter)', 1], ['Wi-Fi router', 1]], 1],
      ['Wambui Ndungu', 'Home', 'Ruai', 'Nairobi', 'hybrid', 'Draft', 'DC3', [['LED bulb 9 W', 12], ['Television 43" LED', 1], ['Fridge 300 L', 1], ['Wi-Fi router', 1], ['Laptop', 1], ['Iron box', 1], ['Phone charging', 4]], 2]
    ];
    P.forEach(([name, seg, area, county, type, status, tariff, loads, daysAgo], i) => {
      const p = newProject({ client: name, segment: seg, area, county, status, tariff, phone: S.phone() });
      p.design.type = type; p.design.autonomy = type === 'off' ? 1.5 : 1; p.design.netMeter = type !== 'off' && seg !== 'Farm'; if (seg === 'School') p.design.phase = 3;
      if (seg === 'Farm') p.design.mount = 'ground';
      p.loads = loads.map(([n, q]) => A(n, q));
      p.created = Date.now() - daysAgo * 864e5; p.updated = p.created + 864e5;
      const r = calc(p); p.bom = bomFrom(p, r);
      if (status === 'Won') { p.discount = 0.03; p.fieldSent = 'seed'; }
      db.projects.push(p);
    });
    db.activity = [{ id: 'a1', at: Date.now() - 3 * 3600e3, text: 'Quote DSS-Q-0011 sent to Kamulu Day Secondary School', kind: 'info' }, { id: 'a2', at: Date.now() - 2 * 86400e3, text: 'Quote DSS-Q-0010 accepted by Kitengela Agrovet', kind: 'good' }];
    return db;
  }
  function newProject(o = {}) {
    return Object.assign({
      id: K.uid('P'), ref: K.seq('q', (K.db.company && K.db.company.prefix) || 'DSS-Q-'), client: '', phone: '', email: '', segment: 'Home', area: '', county: 'Nairobi', status: 'Draft', tariff: 'DC3', discount: 0, escalation: 0.06,
      created: Date.now(), updated: Date.now(), loads: [], bom: [], notes: '', terms: '', scope: SCOPE,
      design: { type: 'hybrid', diversity: 0.6, pr: 0.75, coverage: 1, autonomy: 1, backup: 1, panel: 'PV-JA550', inverter: 'auto', battery: 'BAT-LF48', lenPV: 15, lenBat: 2, lenAC: 10, mount: 'roof', orient: 'north', shade: 0, phase: 1, netMeter: true }
    }, o);
  }

  /* ---------------- views ---------------- */
  function dash(el) {
    const ps = K.db.projects;
    const open = ps.filter((p) => p.status === 'Sent' || p.status === 'Draft');
    const won = ps.filter((p) => p.status === 'Won'), lost = ps.filter((p) => p.status === 'Lost');
    const T = (p) => totals(p).total;
    const kw = ps.map((p) => calc(p).kwp);
    el.innerHTML = K.ph('Overview', 'Your solar sales pipeline at a glance.', `<button class="btn pri" data-do="new" id="t-new">${I('plus')}New design</button>`) +
      K.kpis([
        { l: 'Open quotes', icon: 'file-text', v: open.length, d: K.kes(K.sum(open, T)) + ' in value' },
        { l: 'Won', icon: 'award', v: won.length, d: K.kes(K.sum(won, T)), dc: 'up' },
        { l: 'Win rate', icon: 'trending-up', v: won.length + lost.length ? K.pct(won.length / (won.length + lost.length), 0) : '—', d: 'decided quotes' },
        { l: 'Average system', icon: 'sun', v: K.n(K.sum(kw) / (kw.length || 1), 1) + '<small>kWp</small>', d: K.n(K.sum(kw), 1) + ' kWp designed' }
      ]) +
      `<div class="grid g-2-1">${K.card('Pipeline value by stage', `<div class="chart-box"><canvas id="c1"></canvas></div>`)}${K.card('Recent activity', `<div class="stack">${(K.db.activity || []).slice(0, 7).map((a) => `<div class="between"><span>${esc(a.text)}</span><span class="muted small">${K.ago(a.at)}</span></div>`).join('') || '<div class="empty">No activity yet</div>'}</div>`)}</div>
      <div style="margin-top:16px">${K.card('Latest projects', '<div id="tbl"></div>', { bd: true, acts: '<a class="btn sm" href="#projects">All projects</a>' })}</div>`;
    K.chart($('#c1', el), { type: 'bar', data: { labels: STATUS, datasets: [{ data: STATUS.map((s) => K.sum(ps.filter((p) => p.status === s), T)), backgroundColor: ['#8a94a3', '#257de0', '#0b7a3e', '#c0262d'], borderRadius: 4, maxBarThickness: 46 }] }, options: { scales: { y: { ticks: { callback: (v) => 'KES ' + K.n(v / 1000) + 'k' } } } } });
    projTable($('#tbl', el), 6);
    K.bind(el, { new: () => createProject() });
  }
  function projTable(el, n) {
    return K.table({
      el, id: 'proj' + (n || ''), rows: () => K.db.projects.slice().sort((a, b) => b.updated - a.updated).slice(0, n || 9999), pageSize: n || 12,
      search: n ? null : ['ref', 'client', 'area', 'county', 'segment'], placeholder: 'Search client, quote or area',
      filters: n ? [] : [{ k: 'status', l: 'Status', opts: STATUS }, { k: 'type', l: 'System', opts: Object.entries(TYPES), v: (r) => r.design.type }, { k: 'segment', l: 'Segment', opts: SEG }],
      cols: [
        { k: 'client', l: 'Client', v: (p) => `<div class="cell-main">${esc(p.client)}</div><div class="cell-sub">${esc(p.ref)} · ${esc(p.area)}, ${esc(p.county)}</div>` },
        { k: 'type', l: 'System', v: (p) => { const r = calc(p); return `${TYPES[p.design.type].split(' ')[0]} · <span class="num">${K.n(r.kwp, 2)} kWp</span>${r.bat ? ` · <span class="num">${K.n(r.batKWh, 1)} kWh</span>` : ''}`; }, s: (p) => calc(p).kwp },
        { k: 'total', l: 'Quote total', r: 1, v: (p) => `<span class="num">${K.kes(totals(p).total)}</span>`, s: (p) => totals(p).total },
        { k: 'status', l: 'Status', v: (p) => K.badge(p.status, STC[p.status]) },
        { k: 'updated', l: 'Updated', v: (p) => `<span class="muted">${K.date(p.updated)}</span>`, s: (p) => p.updated }
      ],
      actions: (p) => `<button class="btn sm icon ghost" data-act="menu" aria-label="More actions">${I('ellipsis')}</button>`,
      onRow: (p) => K.go('project/' + p.id),
      onAction: (a, p, btn) => K.menu(btn, [
        { label: 'Open design', icon: 'pencil', run: () => K.go('project/' + p.id) },
        { label: 'Duplicate', icon: 'copy', run: () => { const c = JSON.parse(JSON.stringify(p)); c.id = K.uid('P'); c.ref = K.seq('q', K.db.company.prefix); c.client += ' (copy)'; c.status = 'Draft'; c.created = c.updated = Date.now(); K.upsert('projects', c); K.toast('Duplicated as ' + c.ref); K.route(); } },
        ...STATUS.filter((s) => s !== p.status).map((s) => ({ label: 'Mark as ' + s, icon: 'check', run: () => { p.status = s; p.updated = Date.now(); K.log(`${p.ref} marked ${s}`, s === 'Won' ? 'good' : 'info'); K.save(); K.route(); if (s === 'Won' && !p.fieldSent) offerField(p); } })),
        '-',
        { label: 'Delete', icon: 'trash-2', danger: true, run: async () => { if (await K.confirm(`Delete ${p.ref} for ${esc(p.client)}?`, { ok: 'Delete', danger: true })) { K.remove('projects', p.id); K.toast('Project deleted'); K.route(); } } }
      ])
    });
  }
  function projects(el) {
    el.innerHTML = K.ph('Projects and quotes', 'Every design and quote, from first site visit to won or lost.', `<button class="btn" data-do="csv">${I('download')}CSV</button><button class="btn pri" data-do="new">${I('plus')}New design</button>`) + '<div id="tbl"></div>';
    projTable($('#tbl', el));
    K.bind(el, {
      new: () => createProject(),
      csv: () => K.csv('dss-solar-projects.csv', [['Quote', 'Client', 'Phone', 'Segment', 'Area', 'County', 'System', 'kWp', 'Battery kWh', 'Total KES', 'Status', 'Updated'], ...K.db.projects.map((p) => { const r = calc(p); return [p.ref, p.client, p.phone, p.segment, p.area, p.county, TYPES[p.design.type], r.kwp.toFixed(2), r.batKWh.toFixed(2), Math.round(totals(p).total), p.status, K.date(p.updated)]; })])
    });
  }
  async function createProject() {
    const v = await K.form({ title: 'New solar design', submit: 'Create and open', fields: [
      { k: 'client', l: 'Client or site name', req: 1, full: 1, placeholder: 'e.g. Wanjiru Kamau or Greenleaf Academy' },
      { k: 'phone', l: 'Phone', type: 'tel', placeholder: '07XX XXX XXX' }, { k: 'segment', l: 'Segment', type: 'select', opts: SEG },
      { k: 'area', l: 'Area / town', placeholder: 'e.g. Utawala' }, { k: 'county', l: 'County (sets sun hours)', type: 'select', opts: S.counties.map((c) => c.name), def: 'Nairobi' },
      { k: 'type', l: 'System type', type: 'select', opts: Object.entries(TYPES), def: 'hybrid' }, { k: 'tariff', l: 'Current power source', type: 'select', opts: S.tariffs.map((t) => [t.code, t.label]), def: 'DC3' },
      { k: 'template', l: 'Start load audit from', type: 'select', full: 1, opts: [['blank', 'Blank list'], ['home', 'Typical 3-bedroom home'], ['shop', 'Small shop or salon'], ['school', 'Day school (10 classrooms)']] }
    ] });
    if (!v) return;
    const p = newProject({ client: v.client, phone: v.phone, segment: v.segment, area: v.area, county: v.county, tariff: v.tariff });
    p.design.type = v.type; p.design.netMeter = v.type !== 'off';
    const T = { home: [['LED bulb 9 W', 12], ['Television 43" LED', 1], ['Fridge 300 L', 1], ['Wi-Fi router', 1], ['Laptop', 1], ['Iron box', 1], ['Phone charging', 4]], shop: [['LED tube 18 W', 6], ['Hair dryer (salon)', 1], ['Barber clipper', 2], ['Television 43" LED', 1]], school: [['LED tube 18 W', 40], ['Desktop PC with monitor', 10], ['Printer (laser)', 1], ['Wi-Fi router', 1], ['Water pump 1 hp', 1]] }[v.template] || [];
    p.loads = T.map(([n, q]) => { const a = K.db.appliances.find((x) => x.name === n); return { id: K.uid('R'), name: a.name, qty: q, w: a.w, h: a.h, night: a.night, surge: a.surge }; });
    p.bom = p.loads.length ? bomFrom(p, calc(p)) : [];
    K.upsert('projects', p); K.log(`New design ${p.ref} for ${p.client}`);
    K.go('project/' + p.id);
  }

  /* ---------------- project editor ---------------- */
  let tab = 'loads';
  function project(el, [id, t]) {
    const p = K.find('projects', id);
    if (!p) { el.innerHTML = '<div class="empty"><b>Project not found</b><a href="#projects">Back to projects</a></div>'; return; }
    if (t) tab = t; else if (K._lastProj !== id) tab = 'loads';
    K._lastProj = id;
    const touch = () => { p.updated = Date.now(); K.save(); };
    const draw = () => {
      const r = calc(p), t2 = totals(p);
      el.innerHTML = `<div class="ph"><div><div class="row" style="gap:10px"><h1>${esc(p.client)}</h1>${K.badge(p.status, STC[p.status])}</div><p>${esc(p.ref)} · ${esc(p.segment)} · ${esc(p.area || '—')}, ${esc(p.county)} · ${TYPES[p.design.type]}</p></div>
        <div class="acts"><button class="btn" data-do="edit">${I('pencil')}Client details</button><select class="inp" style="width:auto" id="st" aria-label="Status">${STATUS.map((s) => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn" data-do="xlsx">${I('file-spreadsheet')}Excel</button>${fieldBtn(p)}<button class="btn pri" data-do="print">${I('printer')}Print quote</button></div></div>
        <div class="kpis" id="sum">${K.kpis([{ l: 'Daily energy', v: K.n(r.dayWh / 1000, 2) + '<small>kWh</small>' }, { l: 'PV array', v: K.n(r.kwp, 2) + '<small>kWp</small>', d: `${r.nPanels} × ${r.pan.spec.w} W` }, { l: 'Inverter', v: K.n(r.invKW, 1) + '<small>kW</small>', d: r.invN > 1 ? r.invN + ' in parallel' : r.inv.sku }, { l: 'Battery', v: r.bat ? K.n(r.batKWh, 1) + '<small>kWh</small>' : 'None', d: r.bat ? `${r.batN} × ${r.bat.spec.kwh} kWh` : 'grid-tie' }, { l: 'Quote total', v: K.kes(t2.total), d: 'margin ' + K.pct(t2.margin, 0) }]).replace(/^<div class="kpis">|<\/div>$/g, '')}</div>
        <div class="tabs" role="tablist" id="t-tabs">${[['loads', 'Load audit', 'list'], ['design', 'System design', 'calculator'], ['bom', 'Bill of materials', 'package'], ['quote', 'Quote', 'file-text'], ['roi', 'Savings', 'trending-up']].map(([k, l, ic]) => `<button role="tab" class="${tab === k ? 'on' : ''}" data-do="tab" data-arg="${k}">${I(ic)}${l}</button>`).join('')}</div><div id="tabbody"></div>`;
      $('#st', el).onchange = (e) => { p.status = e.target.value; touch(); K.log(`${p.ref} marked ${p.status}`, p.status === 'Won' ? 'good' : 'info'); K.toast('Status: ' + p.status); draw(); if (p.status === 'Won' && !p.fieldSent) offerField(p); };
      const b = $('#tabbody', el);
      ({ loads: tabLoads, design: tabDesign, bom: tabBom, quote: tabQuote, roi: tabRoi })[tab](b, p, r, t2, draw, touch);
    };
    const refreshSum = () => { const r = calc(p), t2 = totals(p); const k = $('#sum', el); if (k) k.innerHTML = K.kpis([{ l: 'Daily energy', v: K.n(r.dayWh / 1000, 2) + '<small>kWh</small>' }, { l: 'PV array', v: K.n(r.kwp, 2) + '<small>kWp</small>', d: `${r.nPanels} × ${r.pan.spec.w} W` }, { l: 'Inverter', v: K.n(r.invKW, 1) + '<small>kW</small>', d: r.invN > 1 ? r.invN + ' in parallel' : r.inv.sku }, { l: 'Battery', v: r.bat ? K.n(r.batKWh, 1) + '<small>kWh</small>' : 'None', d: r.bat ? `${r.batN} × ${r.bat.spec.kwh} kWh` : 'grid-tie' }, { l: 'Quote total', v: K.kes(t2.total), d: 'margin ' + K.pct(t2.margin, 0) }]).replace(/^<div class="kpis">|<\/div>$/g, ''); };
    p._refresh = refreshSum;
    K.bind(el, {
      field: () => offerField(p, true),
      tab: (k) => { tab = k; draw(); },
      print: () => printQuote(p),
      xlsx: () => exportXlsx(p),
      edit: async () => {
        const v = await K.form({ title: 'Client details', values: p, fields: [{ k: 'client', l: 'Client or site name', req: 1, full: 1 }, { k: 'phone', l: 'Phone', type: 'tel' }, { k: 'email', l: 'Email', type: 'email' }, { k: 'segment', l: 'Segment', type: 'select', opts: SEG }, { k: 'area', l: 'Area / town' }, { k: 'county', l: 'County', type: 'select', opts: S.counties.map((c) => c.name) }, { k: 'tariff', l: 'Current power source', type: 'select', opts: S.tariffs.map((t) => [t.code, t.label]) }, { k: 'notes', l: 'Site notes', type: 'textarea', full: 1 }] });
        if (v) { Object.assign(p, v); touch(); K.toast('Client details saved'); draw(); }
      }
    });
    draw();
  }

  function tabLoads(b, p, r, t, draw, touch) {
    const row = (l) => `<tr data-id="${l.id}"><td class="first" data-l="Appliance"><input class="inp sm" data-k="name" value="${esc(l.name)}" aria-label="Appliance"></td><td data-l="Qty"><input class="inp sm num" type="number" min="0" data-k="qty" value="${l.qty}" style="width:64px"></td><td data-l="Watts"><input class="inp sm num" type="number" min="0" data-k="w" value="${l.w}" style="width:80px"></td><td data-l="Hours/day"><input class="inp sm num" type="number" min="0" max="24" step="0.25" data-k="h" value="${l.h}" style="width:72px"></td><td data-l="Night share %"><input class="inp sm num" type="number" min="0" max="100" data-k="night" value="${Math.round(l.night * 100)}" style="width:64px"></td><td data-l="Surge ×"><input class="inp sm num" type="number" min="1" max="8" step="0.5" data-k="surge" value="${l.surge}" style="width:60px"></td><td class="r num" data-l="Wh/day" data-wh>${K.n(l.qty * l.w * l.h)}</td><td class="acts"><button class="btn sm icon ghost" data-do="del" data-arg="${l.id}" aria-label="Remove">${I('trash-2')}</button></td></tr>`;
    b.innerHTML = `<div class="grid g-2-1"><div>${K.card('Appliances on site', `<div class="tbl-wrap flat" style="border:0"><table class="t resp edit" id="lt"><thead><tr><th>Appliance</th><th>Qty</th><th>Watts</th><th>Hours/day</th><th>Night %</th><th>Surge ×</th><th class="r">Wh/day</th><th></th></tr></thead><tbody>${p.loads.map(row).join('') || ''}</tbody><tfoot><tr><td colspan="6" data-l="">Total daily energy</td><td class="r num" id="tot" data-l="Total">${K.n(r.dayWh)} Wh</td><td></td></tr></tfoot></table></div>`, { bd: false, acts: `<button class="btn sm" data-do="lib">${I('plus')}From library</button><button class="btn sm" data-do="blank">${I('plus')}Custom line</button>` })}</div>
      <div class="stack">${K.card('What this site needs', `<dl class="dl" id="ld"></dl>`)}${K.card('Day and night split', '<div class="chart-box sm"><canvas id="c2"></canvas></div>')}<div class="note">Night share is the part of each appliance's use after sunset. It drives battery size. Surge is the start-up multiple for motors and compressors.</div></div></div>`;
    const ld = () => { const r2 = calc(p); $('#ld', b).innerHTML = `<dt>Daily energy</dt><dd class="num">${K.n(r2.dayWh)} Wh</dd><dt>At night</dt><dd class="num">${K.n(r2.nightWh)} Wh (${K.pct(r2.dayWh ? r2.nightWh / r2.dayWh : 0, 0)})</dd><dt>Connected load</dt><dd class="num">${K.n(r2.connW)} W</dd><dt>Expected peak</dt><dd class="num">${K.n(r2.peakW)} W</dd><dt>Start-up surge</dt><dd class="num">${K.n(r2.surgeW)} W</dd><dt>Monthly energy</dt><dd class="num">${K.n((r2.dayWh / 1000) * 30.4)} kWh</dd>`; $('#tot', b).textContent = K.n(r2.dayWh) + ' Wh'; p._refresh && p._refresh(); return r2; };
    const ch = K.chart($('#c2', b), { type: 'doughnut', data: { labels: ['Daytime', 'Night'], datasets: [{ data: [r.dayWh - r.nightWh, r.nightWh], backgroundColor: ['#f0a23a', '#0f2554'], borderWidth: 0 }] }, options: { cutout: '68%', plugins: { legend: { display: true, position: 'bottom' } } } });
    ld();
    $('#lt', b).addEventListener('input', (e) => {
      const inp = e.target.closest('[data-k]'); if (!inp) return; const tr = inp.closest('tr'); const l = p.loads.find((x) => x.id === tr.dataset.id); const k = inp.dataset.k;
      l[k] = k === 'name' ? inp.value : k === 'night' ? K.clamp(+inp.value || 0, 0, 100) / 100 : Math.max(0, +inp.value || 0);
      $('[data-wh]', tr).textContent = K.n(l.qty * l.w * l.h); touch(); const r2 = ld(); if (ch) { ch.data.datasets[0].data = [r2.dayWh - r2.nightWh, r2.nightWh]; ch.update(); }
    });
    K.bind(b, {
      del: (id) => { p.loads = p.loads.filter((x) => x.id !== id); touch(); draw(); },
      blank: () => { p.loads.push({ id: K.uid('R'), name: 'New appliance', qty: 1, w: 100, h: 4, night: 0.3, surge: 1 }); touch(); draw(); },
      lib: () => {
        const d = K.dialog({ title: 'Add from appliance library', wide: true, body: `<div class="toolbar"><div class="search">${I('search')}<input class="inp" id="q" placeholder="Search appliances"></div></div><div class="tbl-wrap flat"><table class="t resp"><thead><tr><th>Appliance</th><th class="r">Watts</th><th class="r">Hours</th><th class="r">Qty</th><th></th></tr></thead><tbody id="lb"></tbody></table></div>`, foot: '<button class="btn" data-x2>Done</button>' });
        const fill = () => { const q = $('#q', d.el).value.toLowerCase(); $('#lb', d.el).innerHTML = K.db.appliances.filter((a) => a.name.toLowerCase().includes(q)).map((a) => `<tr><td class="first">${esc(a.name)}</td><td class="r num" data-l="Watts">${a.w}</td><td class="r num" data-l="Hours">${a.h}</td><td class="r" data-l="Qty"><input class="inp sm num" type="number" min="1" value="1" style="width:60px" data-q="${a.id}"></td><td class="acts"><button class="btn sm pri" data-add="${a.id}">Add</button></td></tr>`).join(''); };
        fill(); $('#q', d.el).oninput = fill; $('[data-x2]', d.el).onclick = () => { d.close(); draw(); };
        d.el.addEventListener('click', (e) => { const bt = e.target.closest('[data-add]'); if (!bt) return; const a = K.db.appliances.find((x) => x.id === bt.dataset.add); const q = +$(`[data-q="${a.id}"]`, d.el).value || 1; p.loads.push({ id: K.uid('R'), name: a.name, qty: q, w: a.w, h: a.h, night: a.night, surge: a.surge }); touch(); bt.textContent = 'Added'; bt.classList.remove('pri'); K.toast(`${q} × ${esc(a.name)} added`); });
        d.el.querySelector('[data-x]').onclick = () => { d.close(); draw(); };
      }
    });
  }

  function tabDesign(b, p, r, t, draw, touch) {
    const d = p.design;
    const pans = K.db.catalogue.filter((c) => c.cat === 'Panel'), bats = K.db.catalogue.filter((c) => c.cat === 'Battery'), invs = K.db.catalogue.filter((c) => c.cat === 'Inverter');
    const F = [
      { k: 'type', l: 'System type', type: 'select', opts: Object.entries(TYPES) },
      { k: 'panel', l: 'Panel', type: 'select', opts: pans.map((x) => [x.sku, x.name]) },
      { k: 'inverter', l: 'Inverter', type: 'select', opts: [['auto', 'Choose automatically'], ...invs.map((x) => [x.sku, x.name])] },
      { k: 'battery', l: 'Battery', type: 'select', opts: bats.map((x) => [x.sku, x.name]) },
      { k: 'coverage', l: 'Share of daily energy from solar', type: 'number', step: 0.05, min: 0.1, max: 1.5, hint: '1.0 = all daily energy' },
      { k: 'autonomy', l: 'Battery autonomy (nights, off-grid)', type: 'number', step: 0.5, min: 0.5, max: 4 },
      { k: 'backup', l: 'Night load on battery (hybrid)', type: 'number', step: 0.05, min: 0, max: 1, hint: '1.0 = all night load' },
      { k: 'diversity', l: 'Diversity factor', type: 'number', step: 0.05, min: 0.3, max: 1, hint: 'share of loads on at once' },
      { k: 'pr', l: 'Performance ratio', type: 'number', step: 0.01, min: 0.6, max: 0.9, hint: 'losses: heat, dust, wiring, inverter' },
      { k: 'mount', l: 'Mounting', type: 'select', opts: [['roof', 'Roof (iron sheet / tile)'], ['ground', 'Ground frame']] },
      { k: 'orient', l: 'Array faces', type: 'select', opts: [['north', 'North or south (no loss)'], ['flat', 'Flat, under 5° (−3%)'], ['east', 'East (−10%)'], ['west', 'West (−10%)']], hint: 'Near the equator, north and south faces yield about the same' },
      { k: 'shade', l: 'Shading loss (0–0.5)', type: 'number', step: 0.01, min: 0, max: 0.5, hint: 'From the site survey, e.g. 0.05 for a tree in the late afternoon' },
      { k: 'lenPV', l: 'PV cable run (m, one way)', type: 'number', min: 1 }, { k: 'lenBat', l: 'Battery cable run (m)', type: 'number', min: 0.5, step: 0.5 },
      { k: 'lenAC', l: 'AC run to DB (m)', type: 'number', min: 1 }, { k: 'phase', l: 'Supply', type: 'select', opts: [[1, 'Single-phase'], [3, 'Three-phase']] },
      { k: 'netMeter', l: 'Apply for net metering with Kenya Power', type: 'checkbox', full: 1 }
    ];
    b.innerHTML = `<div class="grid g-design"><div class="stack">${K.card('Design inputs', `<form class="fgrid narrow" id="df">${F.map((f) => K.fieldHTML(f, d[f.k])).join('')}</form>`, { foot: `<button class="btn" data-do="regen">${I('refresh-cw')}Rebuild bill of materials</button>` })}</div>
      <div class="stack" id="res"></div></div>`;
    const res = () => {
      const r2 = calc(p); p._refresh && p._refresh();
      $('#res', b).innerHTML = (r2.w.warn.length ? `<div class="note warn"><b>Check before quoting</b><ul style="margin:6px 0 0;padding-left:18px">${r2.w.warn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : `<div class="note good"><b>Design checks passed.</b> String voltage, inverter input and cable drop are within limits.</div>`) +
        K.card('Sized system', `<div class="grid g2"><dl class="dl"><dt>Sun hours</dt><dd>${r2.psh} kWh/m²/day · ${esc(p.county)}</dd><dt>Panels</dt><dd>${r2.nPanels} × ${esc(r2.pan.name)}</dd><dt>Array</dt><dd class="num">${K.n(r2.kwp, 2)} kWp</dd><dt>Strings</dt><dd>${r2.strings} × ${r2.perString} in series (${K.n(r2.vStr)} V)</dd><dt>Inverter</dt><dd>${r2.invN} × ${esc(r2.inv.name)}</dd></dl><dl class="dl"><dt>Battery</dt><dd>${r2.bat ? `${r2.batN} × ${esc(r2.bat.name)}<br><span class="muted">${r2.series}S${r2.parallel}P · ${K.n(r2.batKWh, 2)} kWh</span>` : 'None'}</dd><dt>PV cable</dt><dd>${r2.mmPV} mm² · breaker ${r2.dcBrk} A DC</dd>${r2.bat ? `<dt>Battery cable</dt><dd>${r2.mmBat} mm² · fuse ${r2.batFuse} A</dd>` : ''}<dt>AC cable</dt><dd>${r2.mmAC} mm² · breaker ${r2.acBrk} A</dd><dt>Yield</dt><dd class="num">${K.n(r2.genDay, 1)} kWh/day</dd></dl></div>`) +
        K.card('String layout', stringSVG(r2)) +
        K.card('Workings', `<div class="work">${r2.w.lines.filter(Boolean).map(esc).join('\n')}</div>`, { acts: '<span class="muted small">for the engineer\u2019s file</span>' });
    };
    res();
    $('#df', b).addEventListener('change', () => { const v = K.readFields($('#df', b), F); v.phase = +v.phase; Object.keys(v).forEach((k) => { if (v[k] !== null && !(typeof v[k] === 'number' && isNaN(v[k]))) d[k] = v[k]; }); touch(); res(); });
    K.bind(b, { regen: async () => { if (!p.bom.length || (await K.confirm('Replace the current bill of materials with one built from this design? Manual edits to lines will be lost.', { ok: 'Rebuild' }))) { p.bom = bomFrom(p, calc(p)); touch(); K.toast('Bill of materials rebuilt from the design'); tab = 'bom'; draw(); } } });
  }
  function stringSVG(r) {
    const n = Math.min(r.perString, 14), rows = Math.min(r.strings, 6), W = 30, H = 20;
    const vbw = Math.max(420, n * (W + 6) + 190), vbh = rows * (H + 14) + 30;
    let s = `<svg viewBox="0 0 ${vbw} ${vbh}" style="width:100%;max-width:${vbw}px" role="img" aria-label="String layout">`;
    for (let j = 0; j < rows; j++) { const y = 10 + j * (H + 14); for (let i = 0; i < n; i++) s += `<rect x="${10 + i * (W + 6)}" y="${y}" width="${W}" height="${H}" rx="2" fill="#0f2554" opacity=".85"/><line x1="${10 + i * (W + 6) + W}" y1="${y + H / 2}" x2="${10 + (i + 1) * (W + 6)}" y2="${y + H / 2}" stroke="#b86e00" stroke-width="1.5"/>`; s += `<text x="${14 + n * (W + 6)}" y="${y + 14}" font-size="11" fill="currentColor">String ${j + 1}: ${r.perString} × ${r.pan.spec.w} W${r.perString > n ? ' (…)' : ''}</text>`; }
    if (r.strings > rows) s += `<text x="10" y="${rows * (H + 14) + 22}" font-size="11" fill="currentColor">+ ${r.strings - rows} more strings</text>`;
    return s + '</svg>';
  }

  function tabBom(b, p, r, t, draw, touch) {
    const cats = [...new Set(K.db.catalogue.map((c) => c.cat))];
    b.innerHTML = stale(p) + K.card('Bill of materials', `<div class="tbl-wrap flat" style="border:0"><table class="t resp edit" id="bt"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th class="r">Unit price</th><th>VAT</th><th class="r">Line total</th><th></th></tr></thead><tbody></tbody><tfoot></tfoot></table></div>`, { bd: false, acts: `<button class="btn sm" data-do="add">${I('plus')}Add item</button><button class="btn sm" data-do="custom">${I('plus')}Custom line</button>` }) +
      `<div class="grid g2" style="margin-top:16px">${K.card('Pricing', `<div class="fgrid"><label class="f">Discount %<input class="inp num" type="number" id="disc" min="0" max="50" step="0.5" value="${(p.discount || 0) * 100}"></label><div></div></div><dl class="dl" id="tt" style="margin-top:14px"></dl>`)}${K.card('By category', '<div class="chart-box sm"><canvas id="c3"></canvas></div>')}</div>`;
    const tb = $('#bt tbody', b);
    const fill = () => {
      tb.innerHTML = p.bom.map((l) => `<tr data-id="${l.id}"><td class="first" data-l="Item"><div class="cell-main">${esc(l.name)}</div><div class="cell-sub">${esc(l.cat)}${l.sku ? ' · ' + esc(l.sku) : ''}</div></td><td data-l="Qty"><input class="inp sm num" type="number" min="0" step="any" data-k="qty" value="${l.qty}" style="width:76px"></td><td data-l="Unit">${esc(l.unit)}</td><td class="r" data-l="Unit price"><input class="inp sm num" type="number" min="0" data-k="price" value="${l.price}" style="width:110px"></td><td data-l="VAT"><select class="inp sm" data-k="vat" style="width:auto">${['Standard', 'Exempt', 'Zero-rated'].map((v) => `<option ${l.vat === v ? 'selected' : ''}>${v}</option>`).join('')}</select></td><td class="r num" data-l="Line total" data-lt>${K.kes(l.qty * l.price)}</td><td class="acts"><button class="btn sm icon ghost" data-do="del" data-arg="${l.id}" aria-label="Remove line">${I('trash-2')}</button></td></tr>`).join('') || `<tr><td colspan="7"><div class="empty"><b>No lines yet</b>Open System design and press Rebuild, or add items.</div></td></tr>`;
      tot();
    };
    let ch;
    const tot = () => {
      const T = totals(p);
      $('#tt', b).innerHTML = `<dt>Subtotal</dt><dd class="num">${K.kes(T.sub)}</dd><dt>Discount</dt><dd class="num">− ${K.kes(T.disc)}</dd><dt>VAT 16% (standard-rated lines)</dt><dd class="num">${K.kes(T.vat)}</dd><dt><b>Total</b></dt><dd class="num"><b>${K.kes(T.total)}</b></dd><dt>Cost of goods</dt><dd class="num muted">${K.kes(T.cost)}</dd><dt>Gross margin</dt><dd class="num">${K.pct(T.margin)} · ${K.kes(T.net - T.cost)}</dd>`;
      $('#bt tfoot', b).innerHTML = `<tr><td colspan="5" data-l="">Subtotal before discount and VAT</td><td class="r num" data-l="Subtotal">${K.kes(T.sub)}</td><td></td></tr>`;
      const by = cats.map((c) => K.sum(p.bom.filter((l) => l.cat === c), (l) => l.qty * l.price));
      if (ch) { ch.data.datasets[0].data = by; ch.update(); } else ch = K.chart($('#c3', b), { type: 'bar', data: { labels: cats, datasets: [{ data: by, backgroundColor: '#0f2554', borderRadius: 3 }] }, options: { indexAxis: 'y', scales: { x: { ticks: { callback: (v) => K.n(v / 1000) + 'k' } } } } });
      p._refresh && p._refresh();
    };
    fill();
    $('#bt', b).addEventListener('input', (e) => { const i = e.target.closest('[data-k]'); if (!i) return; const tr = i.closest('tr'); const l = p.bom.find((x) => x.id === tr.dataset.id); l[i.dataset.k] = i.dataset.k === 'vat' ? i.value : Math.max(0, +i.value || 0); $('[data-lt]', tr).textContent = K.kes(l.qty * l.price); touch(); tot(); });
    $('#bt', b).addEventListener('change', (e) => { const i = e.target.closest('select[data-k]'); if (!i) return; const l = p.bom.find((x) => x.id === i.closest('tr').dataset.id); l.vat = i.value; touch(); tot(); });
    $('#disc', b).oninput = (e) => { p.discount = K.clamp(+e.target.value || 0, 0, 50) / 100; touch(); tot(); };
    K.bind(b, {
      regen2: () => { p.bom = bomFrom(p, calc(p)); touch(); K.toast('Bill of materials rebuilt'); draw(); },
      del: (id) => { p.bom = p.bom.filter((l) => l.id !== id); touch(); fill(); },
      add: async () => { const v = await K.form({ title: 'Add catalogue item', fields: [{ k: 'sku', l: 'Item', type: 'select', full: 1, opts: K.db.catalogue.map((c) => [c.sku, `${c.cat}: ${c.name} (${K.kes(c.price)})`]) }, { k: 'qty', l: 'Quantity', type: 'number', def: 1, min: 0, step: 'any' }] }); if (!v) return; const c = item(v.sku); p.bom.push({ id: K.uid('L'), sku: c.sku, cat: c.cat, name: c.name, unit: c.unit, qty: v.qty || 1, price: c.price, cost: c.cost, vat: c.vat || 'Standard' }); touch(); fill(); },
      custom: async () => { const v = await K.form({ title: 'Custom line', fields: [{ k: 'name', l: 'Description', req: 1, full: 1 }, { k: 'cat', l: 'Category', type: 'select', opts: cats }, { k: 'unit', l: 'Unit', def: 'pc' }, { k: 'qty', l: 'Quantity', type: 'number', def: 1 }, { k: 'price', l: 'Unit price (KES)', type: 'number', req: 1 }, { k: 'cost', l: 'Unit cost (KES)', type: 'number' }, { k: 'vat', l: 'VAT', type: 'select', opts: ['Standard', 'Exempt', 'Zero-rated'] }] }); if (!v) return; p.bom.push(Object.assign({ id: K.uid('L'), sku: '' }, v)); touch(); fill(); }
    });
  }

  function quoteHTML(p) {
    const r = calc(p), T = totals(p), c = K.db.company, R = roi(p, r, T);
    const valid = K.addDays(p.updated, c.validity || 14);
    const groups = [...new Set(p.bom.map((l) => l.cat))];
    return `<div class="doc">${K.letterhead('QUOTATION', `<div>No. <b>${esc(p.ref)}</b></div><div>Date ${K.date(p.updated)}</div><div>Valid until ${K.date(valid)}</div>`)}
      <div class="two"><div class="box"><div style="font-size:10px;color:#6c7686;text-transform:uppercase;letter-spacing:.06em">Prepared for</div><b style="font-size:14px">${esc(p.client)}</b><div>${esc(p.area)}${p.area ? ', ' : ''}${esc(p.county)} County</div>${p.phone ? `<div>${esc(K.phone(p.phone))}</div>` : ''}${p.email ? `<div>${esc(p.email)}</div>` : ''}</div>
      <div class="box"><div style="font-size:10px;color:#6c7686;text-transform:uppercase;letter-spacing:.06em">Proposed system</div><b style="font-size:14px">${K.n(r.kwp, 2)} kWp ${TYPES[p.design.type].toLowerCase()}</b><div>${r.nPanels} × ${r.pan.spec.w} W panels · ${K.n(r.invKW, 1)} kW inverter${r.bat ? ` · ${K.n(r.batKWh, 1)} kWh lithium storage` : ''}</div><div>Expected output about ${K.n(r.genMonth)} kWh a month</div></div></div>
      <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount (KES)</th></tr></thead><tbody>${groups.map((g) => `<tr><td colspan="4" style="background:#f1f3f7;font-weight:700;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em">${esc(g)}</td></tr>` + p.bom.filter((l) => l.cat === g).map((l) => `<tr><td>${esc(l.name)}${l.vat !== 'Standard' ? ` <span style="color:#6c7686">(VAT ${esc(l.vat)})</span>` : ''}</td><td class="r">${K.n(l.qty, l.qty % 1 ? 1 : 0)} ${esc(l.unit)}</td><td class="r">${K.n(l.price)}</td><td class="r">${K.n(l.qty * l.price)}</td></tr>`).join('')).join('')}</tbody>
      <tbody class="tot"><tr><td colspan="3" class="r">Subtotal</td><td class="r">${K.n(T.sub)}</td></tr>${T.disc ? `<tr><td colspan="3" class="r">Discount (${K.pct(p.discount, 1)})</td><td class="r">−${K.n(T.disc)}</td></tr>` : ''}<tr><td colspan="3" class="r">VAT 16%</td><td class="r">${K.n(T.vat)}</td></tr><tr><td colspan="3" class="r" style="font-size:14px;color:#0f2554">Total (KES)</td><td class="r" style="font-size:14px;color:#0f2554">${K.n(T.total)}</td></tr></tbody></table>
      <div class="box" style="margin-bottom:12px"><b>Scope of works</b><div>${esc(p.scope || '')}</div></div>
      <div class="two"><div class="box"><b>Payment terms</b><div>${esc(p.terms || c.terms)}</div><table style="margin:6px 0 0"><tbody>${paySchedule(p, T).map((x) => `<tr><td>${esc(x[0])}</td><td class="r">${K.kes(x[1])}</td></tr>`).join('')}</tbody></table></div>
      <div class="box"><b>Estimated savings</b><div>Against ${esc(R.tf.label.split(' (')[0])} at about KES ${K.n(R.rate, 2)} per kWh: around <b>${K.kes(R.saveMonth)}</b> a month in the first year${R.payback ? `, paying back in about <b>${K.n(R.payback, 1)} years</b>` : ''}. Estimates depend on weather and use.</div></div></div>
      ${p.bom.some((l) => l.vat !== 'Standard') ? `<div style="font-size:10px;color:#6c7686;margin-top:8px">VAT: photovoltaic modules and deep-cycle solar batteries are exempt under the VAT Act, First Schedule Part I item 113; solar and lithium-ion batteries of tariff heading 8507.60.00 are zero-rated under the Second Schedule. Other items carry VAT at 16%.</div>` : ''}
      <div class="box" style="margin-top:12px"><b>Warranty</b><div>${esc(c.warranty)}</div><div style="margin-top:6px">Installation by an EPRA-licensed solar PV technician. A commissioning test report and completion certificate are issued at handover.</div></div>
      <div class="two" style="margin-top:26px"><div>Accepted for ${esc(p.client)}<br><br>Signature ____________________ Date __________</div><div>For ${esc(c.name)}<br><br>Signature ____________________ Date __________</div></div>
      <div class="foot"><span>${esc(c.name)} · ${esc(c.address)} · ${esc(c.phone)}</span><span>${esc(p.ref)}</span></div></div>`;
  }
  function paySchedule(p, T) {
    const m = /(\d+)%[^\d]+(\d+)%/.exec(p.terms || K.db.company.terms || '');
    if (m) return [[`Deposit (${m[1]}%) on acceptance`, (T.total * m[1]) / 100], [`Balance (${m[2]}%) on commissioning`, (T.total * m[2]) / 100]];
    return [['Full amount on acceptance', T.total]];
  }
  function tabQuote(b, p) {
    b.innerHTML = K.card('Wording for this quote', `<form class="fgrid" id="qf"><label class="f full">Scope of works<textarea class="inp" name="scope" rows="3">${esc(p.scope || '')}</textarea></label><label class="f full">Payment terms<textarea class="inp" name="terms" rows="2" placeholder="${esc(K.db.company.terms)}">${esc(p.terms || '')}</textarea><span class="hint">Leave empty to use the company default. Write the split as two percentages to show a schedule.</span></label></form>`, { foot: '<button class="btn" data-do="qsave">Update quote</button>' }) + `<div class="row" style="margin:16px 0 12px"><button class="btn pri" data-do="print">${I('printer')}Print or save as PDF</button><button class="btn" data-do="send">${I('message-square')}Send by WhatsApp ${K.demo}</button><button class="btn" data-do="sent">${I('send')}Mark as sent</button></div>${stale(p)}<div class="doc-preview">${quoteHTML(p)}</div>`;
    K.bind(b, {
      regen2: () => { p.bom = bomFrom(p, calc(p)); p.updated = Date.now(); K.save(); K.toast('Bill of materials rebuilt'); K.route(); },
      qsave: () => { const f = $('#qf', b); p.scope = f.scope.value.trim(); p.terms = f.terms.value.trim(); p.updated = Date.now(); K.save(); K.toast('Quote wording updated'); tabQuote(b, p); },
      print: () => printQuote(p),
      sent: () => { p.status = 'Sent'; p.updated = Date.now(); K.log(`Quote ${p.ref} sent to ${p.client}`); K.save(); K.toast('Marked as sent'); K.route(); },
      send: () => { const T = totals(p); const msg = `Hello, here is quotation ${p.ref} from ${K.db.company.name} for a ${K.n(calc(p).kwp, 2)} kWp solar system: total ${K.kes(T.total)}. Valid ${K.db.company.validity} days. Call or WhatsApp ${K.db.company.phone}.`; const d = K.dialog({ title: 'WhatsApp message', body: `<div class="muted small" style="margin-bottom:8px">To ${esc(K.phone(p.phone) || 'client')} ${K.demo}</div><textarea class="inp" id="m" rows="5">${esc(msg)}</textarea><p class="small muted" style="margin-top:8px">The PDF quote is attached when sent from a connected WhatsApp Business number.</p>`, foot: '<button class="btn" data-n>Cancel</button><button class="btn pri" data-y>Send</button>' }); $('[data-n]', d.el).onclick = () => d.close(); $('[data-y]', d.el).onclick = () => { K.sms(p.phone || '0700000000', $('#m', d.el).value, { channel: 'WhatsApp' }); p.status = p.status === 'Draft' ? 'Sent' : p.status; p.updated = Date.now(); K.log(`Quote ${p.ref} sent by WhatsApp`); K.save(); d.close(); K.route(); }; }
    });
  }
  const printQuote = (p) => K.print(quoteHTML(p), `${p.ref} ${p.client}`);
  /* ---------- link: won quote -> Solar Field job ---------- */
  function fieldBtn(p) {
    if (p.status !== 'Won') return '';
    if (!p.fieldSent) return `<button class="btn" data-do="field">${I('hard-hat')}Send to Solar Field</button>`;
    const it = K.wsFind('jobs', (x) => x.ref === p.ref);
    const href = it && it.result ? `../solar-field/#job/${it.result}` : '../solar-field/#jobs';
    return `<a class="btn" href="${href}">${I('hard-hat')}${it && it.status === 'new' ? 'Waiting in Solar Field' : 'Open job in Solar Field'}</a>`;
  }
  async function offerField(p, direct) {
    if (!direct && !(await K.confirm(`${esc(p.client)} accepted ${esc(p.ref)}. Create the installation job in Solar Field now, with this bill of materials as the materials list?`, { title: 'Quote won', ok: 'Create job' }))) return;
    const r = calc(p);
    const T = { off: 'Off-grid', hybrid: 'Hybrid', grid: 'Grid-tie' };
    K.wsPush('jobs', { ref: p.ref, client: p.client, phone: p.phone, area: p.area, county: p.county, type: T[p.design.type], kwp: +r.kwp.toFixed(2), bat: +r.batKWh.toFixed(2), value: Math.round(totals(p).total), bom: p.bom.filter((l) => l.cat !== 'Labour' && l.sku).map((l) => ({ sku: l.sku, name: l.name, qty: l.qty, unit: l.unit })), notes: p.notes || '' }, `Quote ${p.ref} won: job requested for ${p.client}`);
    p.fieldSent = Date.now(); p.updated = Date.now(); K.save(); K.log(`${p.ref} sent to Solar Field`, 'good');
    K.toast(`Job created for Solar Field. <a href="../solar-field/#jobs" style="color:#9cc3ff">Open Solar Field</a>`, 'good', 6000);
    K.route();
  }

  function tabRoi(b, p, r, T) {
    const R = roi(p, r, T);
    b.innerHTML = K.kpis([{ l: 'Bill today', v: K.kes(R.billBefore), d: `${K.n(R.loadMonth)} kWh × KES ${K.n(R.rate, 2)}` }, { l: 'Bill with solar', v: K.kes(R.billAfter), d: 'grid energy still bought' }, { l: 'Monthly saving', v: K.kes(R.saveMonth), dc: 'up', d: R.exportMonth ? `incl. ${K.n(R.exportMonth)} kWh exported at 50% credit` : 'first year' }, { l: 'Payback', v: R.payback ? K.n(R.payback, 1) + '<small>years</small>' : '15+ yrs', d: `on ${K.kes(T.total)}` }]) +
      `<div class="grid g-2-1">${K.card('Cumulative cash position', '<div class="chart-box"><canvas id="c4"></canvas></div>')}${K.card('Assumptions', `<form class="fgrid" id="rf"><label class="f full">Compare against<select class="inp" name="tariff">${S.tariffs.map((t) => `<option value="${t.code}" ${t.code === p.tariff ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></label><label class="f">Tariff rise per year %<input class="inp num" type="number" name="esc" step="0.5" value="${(p.escalation * 100).toFixed(1)}"></label><label class="f">Rate used (KES/kWh)<input class="inp num" readonly value="${K.n(R.rate, 2)}"></label></form><p class="small muted" style="margin-top:12px">Rates are Kenya Power all-in unit costs for December 2026 (energy charge, fuel and forex pass-through, levies and VAT). Panel output falls 0.5% a year. Upkeep ${K.kes(R.years[0].om)} a year. ${r.bat ? 'Batteries are replaced in year 11 at 70% of today\u2019s price.' : ''} Net-metering exports earn a 50% credit under the 2024 regulations.</p>`)}</div>
      <div style="margin-top:16px">${K.card('Year by year', `<div class="tbl-wrap flat" style="border:0"><table class="t resp"><thead><tr><th>Year</th><th class="r">Tariff KES/kWh</th><th class="r">Savings</th><th class="r">Upkeep</th><th class="r">Battery</th><th class="r">Net</th><th class="r">Cumulative</th></tr></thead><tbody>${R.years.map((y) => `<tr><td class="first">Year ${y.y}</td><td class="r num" data-l="Tariff">${K.n(y.rate, 2)}</td><td class="r num" data-l="Savings">${K.kes(y.sav)}</td><td class="r num" data-l="Upkeep">${K.kes(y.om)}</td><td class="r num" data-l="Battery">${y.batRep ? K.kes(y.batRep) : '—'}</td><td class="r num" data-l="Net">${K.kes(y.net)}</td><td class="r num" data-l="Cumulative" style="color:${y.cum < 0 ? 'var(--bad)' : 'var(--good)'}">${K.kes(y.cum)}</td></tr>`).join('')}</tbody></table></div>`, { bd: false })}</div>`;
    K.chart($('#c4', b), { type: 'line', data: { labels: ['Now', ...R.years.map((y) => 'Y' + y.y)], datasets: [{ data: [-T.total, ...R.years.map((y) => y.cum)], borderColor: '#0f2554', backgroundColor: 'rgba(15,37,84,.08)', fill: true, tension: 0.25, pointRadius: 2 }] }, options: { scales: { y: { beginAtZero: false, ticks: { callback: (v) => K.n(v / 1000) + 'k' } } } } });
    $('#rf', b).addEventListener('change', (e) => { const f = e.currentTarget; p.tariff = f.tariff.value; p.escalation = (+f.esc.value || 0) / 100; p.updated = Date.now(); K.save(); tabRoi(b, p, calc(p), totals(p)); });
  }

  async function exportXlsx(p) {
    const r = calc(p), T = totals(p), R = roi(p, r, T);
    const loads = p.loads.map((l) => [l.name, l.qty, l.w, l.h, { f: 'B{r}*C{r}*D{r}', v: l.qty * l.w * l.h }, l.night, { f: 'E{r}*F{r}', v: l.qty * l.w * l.h * l.night }, { f: 'B{r}*C{r}', v: l.qty * l.w }]);
    const bom = p.bom.map((l) => [l.cat, l.name, l.unit, l.qty, l.price, { f: 'D{r}*E{r}', v: l.qty * l.price }, l.vat, { f: `IF(G{r}="Standard",0.16,0)`, v: vatRate(l.vat) }, { f: `F{r}*(1-Sizing!$B$16)*H{r}`, v: 0 }, l.cost || 0, { f: 'D{r}*J{r}', v: 0 }]);
    const n = p.bom.length + 4;
    await K.xlsx(`${p.ref} ${p.client.replace(/[^\w\s-]/g, '')}.xlsx`, [
      { name: 'Load audit', title: `Load audit · ${p.client}`, sub: p.ref, cols: [{ h: 'Appliance', w: 34 }, { h: 'Qty', w: 7, fmt: 'int' }, { h: 'Watts', w: 9, fmt: 'int' }, { h: 'Hours/day', w: 10, fmt: 'num2' }, { h: 'Wh/day', w: 11, fmt: 'int' }, { h: 'Night share', w: 11, fmt: 'pct' }, { h: 'Night Wh', w: 11, fmt: 'int' }, { h: 'Connected W', w: 13, fmt: 'int' }], rows: loads, totals: { 4: 'SUM', 6: 'SUM', 7: 'SUM' } },
      { name: 'Sizing', title: `System sizing · ${TYPES[p.design.type]}`, sub: p.ref, cols: [{ h: 'Parameter', w: 40 }, { h: 'Value', w: 16, fmt: 'num2' }, { h: 'Notes', w: 50 }], rows: [
        ['Daily energy (Wh)', { f: `'Load audit'!E${p.loads.length + 5}`, v: r.dayWh }, 'From load audit'],
        ['Night energy (Wh)', { f: `'Load audit'!G${p.loads.length + 5}`, v: r.nightWh }, ''],
        ['Peak sun hours', r.psh, p.county + ' County, indicative'],
        ['Performance ratio', p.design.pr, 'Heat, dust, wiring and inverter losses'],
        ['Solar coverage', p.design.coverage, 'Share of daily energy'],
        ['PV array needed (kWp)', { f: 'B5*B9/(B7*B8)/1000', v: 0 }, ''],
        ['Panel watts', r.pan.spec.w, r.pan.name],
        ['Panels (rounded to strings)', r.nPanels, `${r.strings} strings × ${r.perString}`],
        ['Installed array (kWp)', { f: 'B12*B11/1000', v: r.kwp }, ''],
        ['Expected yield (kWh/day)', { f: 'B13*B7*B8', v: r.genDay }, ''],
        ['Battery installed (kWh)', r.batKWh, r.bat ? r.bat.name : 'none'],
        ['Discount', p.discount || 0, 'Used on the BOM sheet'],
        ['Inverter (kW)', r.invKW, `${r.invN} × ${r.inv.name}`],
        ['PV cable (mm²)', r.mmPV, ''], ['Battery cable (mm²)', r.mmBat, ''], ['AC cable (mm²)', r.mmAC, '']
      ] },
      { name: 'BOM', title: `Bill of materials · ${p.client}`, sub: p.ref, cols: [{ h: 'Category', w: 12 }, { h: 'Item', w: 44 }, { h: 'Unit', w: 7 }, { h: 'Qty', w: 8, fmt: 'num2' }, { h: 'Unit price', w: 12, fmt: 'kes' }, { h: 'Line total', w: 13, fmt: 'kes' }, { h: 'VAT class', w: 11 }, { h: 'VAT rate', w: 9, fmt: 'pct' }, { h: 'VAT amount', w: 12, fmt: 'kes' }, { h: 'Unit cost', w: 11, fmt: 'kes' }, { h: 'Line cost', w: 12, fmt: 'kes' }], rows: bom, totals: { 5: 'SUM', 8: 'SUM', 10: 'SUM' },
        extra: (ws, { last }) => { const t = last + 1; const rows = [['Discount', `-F${t}*Sizing!B16`], ['Net before VAT', `F${t}+F${t + 2}`], ['VAT', `I${t}`], ['Total (KES)', `F${t + 3}+F${t + 4}`], ['Gross margin', `IF(F${t + 3}=0,0,(F${t + 3}-K${t})/F${t + 3})`]]; rows.forEach(([l, f], i) => { const rr = ws.getRow(t + 2 + i); rr.getCell(5).value = l; rr.getCell(6).value = { formula: f }; rr.getCell(6).numFmt = i === 4 ? '0.0%' : '#,##0'; rr.font = { bold: i === 3 }; }); } },
      { name: 'Savings', title: 'Savings and payback', sub: R.tf.label, cols: [{ h: 'Year', w: 8, fmt: 'int' }, { h: 'Tariff KES/kWh', w: 14, fmt: 'num2' }, { h: 'Solar kWh used', w: 14, fmt: 'int' }, { h: 'Savings', w: 13, fmt: 'kes' }, { h: 'Upkeep', w: 11, fmt: 'kes' }, { h: 'Battery', w: 12, fmt: 'kes' }, { h: 'Net', w: 13, fmt: 'kes' }, { h: 'Cumulative', w: 14, fmt: 'kes' }],
        rows: R.years.map((y, i) => [y.y, i === 0 ? R.rate : { f: `B${4 + i}*(1+${p.escalation})`, v: y.rate }, R.useMonth * 12 * Math.pow(0.995, i) + R.exportMonth * 12 * 0.5 * Math.pow(0.995, i), { f: 'B{r}*C{r}', v: y.sav }, y.om, y.batRep, { f: 'D{r}-E{r}-F{r}', v: y.net }, i === 0 ? { f: `-BOM!F${n + 6}+G{r}`, v: y.cum } : { f: `H${4 + i}+G{r}`, v: y.cum }]),
        notes: ['Payback year is the first year where Cumulative turns positive.', 'Rates: Kenya Power all-in cost per kWh, December 2026. Exports credited at 50% under the Energy (Net-Metering) Regulations, 2024.'] }
    ]);
  }

  /* ---------------- catalogue ---------------- */
  let ctab = 'items';
  function catalogue(el) {
    el.innerHTML = K.ph('Catalogue', 'Components, prices and the appliance library used by every design.', `<button class="btn" data-do="xl">${I('file-spreadsheet')}Price list (Excel)</button><button class="btn pri" data-do="add">${I('plus')}${ctab === 'items' ? 'New item' : 'New appliance'}</button>`) +
      `<div class="tabs"><button class="${ctab === 'items' ? 'on' : ''}" data-do="ct" data-arg="items">Components</button><button class="${ctab === 'apps' ? 'on' : ''}" data-do="ct" data-arg="apps">Appliance library</button></div><div id="tbl"></div>`;
    const CF = [{ k: 'cat', l: 'Category', type: 'select', opts: ['Panel', 'Inverter', 'Battery', 'Mounting', 'Cable', 'Protection', 'Accessory', 'Labour', 'Pump'] }, { k: 'sku', l: 'SKU', req: 1 }, { k: 'name', l: 'Name', req: 1, full: 1 }, { k: 'unit', l: 'Unit', def: 'pc' }, { k: 'vat', l: 'VAT', type: 'select', opts: ['Standard', 'Exempt', 'Zero-rated'] }, { k: 'cost', l: 'Cost (KES)', type: 'number', req: 1 }, { k: 'price', l: 'Selling price (KES)', type: 'number', req: 1 }];
    const AF = [{ k: 'name', l: 'Appliance', req: 1, full: 1 }, { k: 'w', l: 'Watts', type: 'number', req: 1 }, { k: 'h', l: 'Typical hours a day', type: 'number', step: 0.25 }, { k: 'night', l: 'Night share (0–1)', type: 'number', step: 0.05, min: 0, max: 1 }, { k: 'surge', l: 'Surge multiple', type: 'number', step: 0.5, def: 1 }];
    if (ctab === 'items') K.table({ el: $('#tbl', el), id: 'cat', rows: () => K.db.catalogue, search: ['sku', 'name', 'cat'], placeholder: 'Search SKU or name', filters: [{ k: 'cat', l: 'Category', opts: [...new Set(K.db.catalogue.map((c) => c.cat))] }], pageSize: 15,
      cols: [{ k: 'name', l: 'Item', v: (c) => `<div class="cell-main">${esc(c.name)}</div><div class="cell-sub mono">${esc(c.sku)}</div>` }, { k: 'cat', l: 'Category' }, { k: 'unit', l: 'Unit' }, { k: 'cost', l: 'Cost', r: 1, v: (c) => `<span class="num">${K.kes(c.cost)}</span>` }, { k: 'price', l: 'Price', r: 1, v: (c) => `<span class="num">${K.kes(c.price)}</span>` }, { k: 'm', l: 'Margin', r: 1, v: (c) => `<span class="num">${K.pct(c.price ? (c.price - c.cost) / c.price : 0, 0)}</span>`, s: (c) => (c.price - c.cost) / c.price }, { k: 'vat', l: 'VAT' }],
      actions: () => `<button class="btn sm ghost icon" data-act="edit" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="del" aria-label="Delete">${I('trash-2')}</button>`,
      onAction: async (a, c) => { if (a === 'edit') { const v = await K.form({ title: 'Edit ' + c.sku, fields: CF, values: c }); if (v) { Object.assign(c, v); K.save(); K.toast('Saved'); K.route(); } } else if (await K.confirm(`Delete ${esc(c.name)}? Designs that use it keep their lines.`, { ok: 'Delete', danger: true })) { K.remove('catalogue', c.id); K.route(); } } });
    else K.table({ el: $('#tbl', el), id: 'apps', rows: () => K.db.appliances, search: ['name'], pageSize: 15, cols: [{ k: 'name', l: 'Appliance', v: (a) => `<span class="cell-main">${esc(a.name)}</span>` }, { k: 'w', l: 'Watts', r: 1 }, { k: 'h', l: 'Hours/day', r: 1 }, { k: 'night', l: 'Night share', r: 1, v: (a) => K.pct(a.night, 0) }, { k: 'surge', l: 'Surge ×', r: 1 }, { k: 'wh', l: 'Wh/day each', r: 1, v: (a) => K.n(a.w * a.h), s: (a) => a.w * a.h }],
      actions: () => `<button class="btn sm ghost icon" data-act="edit" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="del" aria-label="Delete">${I('trash-2')}</button>`,
      onAction: async (a, x) => { if (a === 'edit') { const v = await K.form({ title: 'Edit appliance', fields: AF, values: x }); if (v) { Object.assign(x, v); K.save(); K.route(); } } else if (await K.confirm(`Remove ${esc(x.name)} from the library?`, { ok: 'Remove', danger: true })) { K.remove('appliances', x.id); K.route(); } } });
    K.bind(el, {
      ct: (k) => { ctab = k; K.route(); },
      add: async () => { if (ctab === 'items') { const v = await K.form({ title: 'New catalogue item', fields: CF }); if (v) { if (item(v.sku)) return K.toast('That SKU already exists', 'warn'); K.db.catalogue.push(Object.assign({ id: v.sku, spec: {} }, v)); K.save(); K.route(); } } else { const v = await K.form({ title: 'New appliance', fields: AF }); if (v) { K.db.appliances.push(Object.assign({ id: K.uid('AP') }, v)); K.save(); K.route(); } } },
      xl: () => K.xlsx('dss-solar-price-list.xlsx', [{ name: 'Price list', title: 'Solar price list', cols: [{ h: 'SKU', w: 12 }, { h: 'Category', w: 12 }, { h: 'Item', w: 46 }, { h: 'Unit', w: 7 }, { h: 'Cost', w: 12, fmt: 'kes' }, { h: 'Price', w: 12, fmt: 'kes' }, { h: 'Margin', w: 10, fmt: 'pct' }, { h: 'VAT', w: 11 }, { h: 'Price incl. VAT', w: 15, fmt: 'kes' }], rows: K.db.catalogue.map((c) => [c.sku, c.cat, c.name, c.unit, c.cost, c.price, { f: 'IF(F{r}=0,0,(F{r}-E{r})/F{r})' }, c.vat, { f: 'IF(H{r}="Standard",F{r}*1.16,F{r})' }]) }])
    });
  }

  /* ---------------- sun map ---------------- */
  function sun(el) {
    el.innerHTML = K.ph('Sun hours by county', 'Peak sun hours used to size arrays. Edit a value when you have measured data for a site.', `<button class="btn" data-do="reset">${I('rotate-ccw')}Restore defaults</button>`) +
      `<div class="grid g-1-2"><div id="tbl"></div>${K.card('Map', '<div class="map" id="map"></div><div class="legend" style="margin:10px 0 0"><span><i style="background:#f6c453"></i>under 5.3</span><span><i style="background:#f08a24"></i>5.3–5.8</span><span><i style="background:#c0392b"></i>over 5.8 kWh/m²/day</span></div>', { bd: true })}</div>`;
    const val = (c) => K.db.psh[c.name] || c.psh;
    const col = (v) => (v < 5.3 ? '#f6c453' : v <= 5.8 ? '#f08a24' : '#c0392b');
    K.table({ el: $('#tbl', el), id: 'sun', rows: () => S.counties.map((c) => Object.assign({ id: c.name }, c)), search: ['name'], placeholder: 'Search county', pageSize: 12, sort: 'name',
      cols: [{ k: 'name', l: 'County', v: (c) => `<span class="cell-main">${esc(c.name)}</span>` }, { k: 'psh', l: 'PSH', r: 1, v: (c) => `<span class="num">${K.n(val(c), 1)}</span>${K.db.psh[c.name] ? ' <span class="b info plain">edited</span>' : ''}`, s: val }, { k: 'y', l: 'kWh per kWp a year', r: 1, v: (c) => `<span class="num">${K.n(val(c) * 0.75 * 365)}</span>`, s: val }],
      actions: () => `<button class="btn sm ghost icon" data-act="edit" aria-label="Edit">${I('pencil')}</button>`,
      onAction: async (a, c) => { const v = await K.form({ title: `Sun hours: ${c.name}`, fields: [{ k: 'psh', l: 'Peak sun hours (kWh/m²/day)', type: 'number', step: 0.1, min: 3, max: 8, req: 1 }], values: { psh: val(c) } }); if (v) { K.db.psh[c.name] = v.psh; K.save(); K.route(); } } });
    const m = K.trackMap(K.map($('#map', el)));
    if (m) S.counties.forEach((c) => L.circleMarker([c.lat, c.lng], { radius: 8, color: '#fff', weight: 1.5, fillColor: col(val(c)), fillOpacity: 0.95 }).bindTooltip(`${c.name}: ${K.n(val(c), 1)} PSH`).addTo(m));
    K.bind(el, { reset: async () => { if (await K.confirm('Restore the default sun hours for every county?', { ok: 'Restore' })) { K.db.psh = {}; K.save(); K.route(); } } });
  }

  /* ---------------- settings ---------------- */
  function settings(el) {
    const c = K.db.company;
    const F = [{ k: 'name', l: 'Company name', req: 1 }, { k: 'phone', l: 'Phone on quotes', req: 1 }, { k: 'address', l: 'Address', full: 1 }, { k: 'email', l: 'Email', type: 'email' }, { k: 'pin', l: 'KRA PIN' }, { k: 'prefix', l: 'Quote number prefix' }, { k: 'validity', l: 'Quote validity (days)', type: 'number' }, { k: 'terms', l: 'Payment terms', type: 'textarea', full: 1, hint: 'Write the split as two percentages, e.g. "60% deposit … 40% on commissioning", to show a schedule on the quote.' }, { k: 'warranty', l: 'Warranty text', type: 'textarea', full: 1 }];
    el.innerHTML = K.ph('Settings', 'Company details, quote wording and tariff rates.') + `<div class="grid g-2-1">${K.card('Company and quote wording', `<form class="fgrid" id="sf">${F.map((f) => K.fieldHTML(f, c[f.k])).join('')}</form>`, { foot: `<button class="btn pri" data-do="save">${I('check')}Save settings</button>` })}
      ${K.card('Kenya Power all-in rates', `<form class="stack" id="tf">${S.tariffs.map((t) => `<label class="f">${esc(t.label)}<input class="inp num" type="number" step="0.01" name="${t.code}" value="${(K.db.tariffs[t.code] || t.allin).toFixed(2)}"></label>`).join('')}</form><p class="small muted" style="margin-top:12px">KES per kWh including fuel and forex pass-through, levies and 16% VAT. Update monthly when EPRA publishes the pass-through charges.</p>`, { foot: `<button class="btn" data-do="tsave">Save rates</button>` })}</div>`;
    K.bind(el, {
      save: () => { Object.assign(c, K.readFields($('#sf', el), F)); K.save(); K.toast('Settings saved'); K.route(); },
      tsave: () => { S.tariffs.forEach((t) => { const v = +$(`[name="${t.code}"]`, el).value; if (v) K.db.tariffs[t.code] = v; }); K.save(); K.toast('Tariff rates saved'); }
    });
  }

  function migrate(db) {
    if (db.meta.v2) return;
    db.catalogue.forEach((c) => { if (c.vat === 'Standard') c.vat = S.vatDefault(c.cat, c.sku); });
    db.projects.forEach((p) => { (p.bom || []).forEach((l) => { if (l.vat === 'Standard' && l.sku) l.vat = S.vatDefault(l.cat, l.sku); }); if (p.scope == null) p.scope = SCOPE; if (p.terms == null) p.terms = ''; p.design.orient = p.design.orient || 'north'; p.design.shade = p.design.shade || 0; if (p.status === 'Won' && !p.fieldSent) p.fieldSent = 'seed'; });
    db.meta.v2 = true; K.saveNow();
  }
  K.app({
    key: 'solar-design', migrate, name: 'Pentarch Solar Design', short: 'Solar Design', tagline: 'sizes solar systems from a load audit and turns them into priced quotes.', seed, home: 'overview',
    nav: [{ grp: '', items: [{ id: 'overview', label: 'Overview', icon: 'layout-dashboard' }, { id: 'projects', label: 'Projects and quotes', icon: 'file-text' }] }, { grp: 'Library', items: [{ id: 'catalogue', label: 'Catalogue', icon: 'package' }, { id: 'sun', label: 'Sun hours', icon: 'sun' }] }, { grp: 'Account', items: [{ id: 'settings', label: 'Settings', icon: 'settings' }] }],
    navOf: { project: 'projects' },
    routes: { overview: dash, projects, project, catalogue, sun, settings },
    topActions: () => `<button class="btn pri sm hide-m" onclick="K.go('projects');setTimeout(()=>document.querySelector('[data-do=new]').click(),200)">${I('plus')}New design</button>`,
    tour: [
      { sel: '#t-new', title: 'Start a design', text: 'Create a project for a client. Pick a county and the sun hours are set for you.', go: '#overview' },
      { sel: '#nav [data-nav=projects]', alt: '#k-menu', title: 'Projects and quotes', text: 'Every quote with its status: Draft, Sent, Won or Lost. Search, filter, duplicate or export to CSV.' },
      { sel: '#t-tabs', title: 'From load audit to quote', text: 'List the appliances, then the System design tab sizes panels, inverter, batteries, cables and breakers with full workings.', go: '#project/' + '__first' },
      { sel: '[data-do=xlsx]', title: 'Excel with live formulas', text: 'The workbook keeps the formulas: line totals, VAT, discount, payback. Your engineer can check every number.' },
      { sel: '[data-do=print]', title: 'Printable quote', text: 'A branded quotation with payment schedule, warranty and savings estimate. Print or save as PDF.' },
      { sel: '#k-help', title: 'Help and reset', text: 'Restart this tour or reset the demo data here at any time.' }
    ]
  });
  // first project id for tour
  const first = K.db.projects[0]; if (first) K.cfg.tour[2].go = '#project/' + first.id;
})();
