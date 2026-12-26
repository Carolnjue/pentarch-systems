/*
 * Pentarch FarmGate logistics engine (by Pentarch Systems)
 * Compares transport options for fresh produce on cost, transit time, cold-chain risk,
 * shelf-life margin and CO2, then recommends one. Pure functions, no DOM: works in the
 * browser (window.FarmLogistics) and in Node (module.exports).
 *
 * All rates are indicative and editable. Sources are listed in out/farm/research.md.
 * Figures flagged `est: true` are working estimates, not published rates.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FarmLogistics = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Temperature groups. Mixed loads should stay in one group.
  const GROUPS = {
    A: { label: '0–2 °C, high humidity', min: 0, max: 2 },
    B: { label: '5–10 °C', min: 5, max: 10 },
    C: { label: '12–15 °C', min: 12, max: 15 },
    D: { label: '0–4 °C, dry (65–70% RH)', min: 0, max: 4 },
  };

  // shelf: published range in days at the optimum temperature. plan: the figure the analyser plans
  // with (a cautious point inside the range; avocado assumes controlled-atmosphere reefers).
  const CROPS = {
    beans:     { name: 'French beans', group: 'B', shelf: [7, 10], plan: 9, t: '4–7 °C', rh: '95%' },
    snowpeas:  { name: 'Snow peas', group: 'A', shelf: [7, 14], plan: 10, t: '0 °C', rh: '95–98%' },
    sukuma:    { name: 'Kale (sukuma wiki)', group: 'A', shelf: [14, 21], plan: 16, t: '0 °C', rh: '95–100%' },
    spinach:   { name: 'Spinach', group: 'A', shelf: [10, 14], plan: 12, t: '0 °C', rh: '95–100%' },
    cabbage:   { name: 'Cabbage', group: 'A', shelf: [21, 42], plan: 35, t: '0 °C', rh: '98–100%' },
    carrots:   { name: 'Carrots', group: 'A', shelf: [28, 42], plan: 35, t: '0 °C', rh: '98–100%' },
    coriander: { name: 'Coriander (dhania)', group: 'A', shelf: [10, 14], plan: 12, t: '0–2 °C', rh: '95%', est: true },
    cucumber:  { name: 'Cucumber', group: 'B', shelf: [10, 14], plan: 12, t: '10–13 °C', rh: '95%' },
    capsicum:  { name: 'Capsicum', group: 'B', shelf: [14, 21], plan: 18, t: '7–13 °C', rh: '90–95%' },
    courgette: { name: 'Courgette', group: 'B', shelf: [7, 14], plan: 10, t: '5–10 °C', rh: '95%' },
    tomato:    { name: 'Tomatoes (firm ripe)', group: 'C', shelf: [4, 7], plan: 5, t: '13–21 °C', rh: '90–95%' },
    tomatomg:  { name: 'Tomatoes (mature green)', group: 'C', shelf: [7, 21], plan: 14, t: '13–21 °C', rh: '90–95%' },
    avocado:   { name: 'Avocado (Hass)', group: 'B', shelf: [28, 50], plan: 45, t: '5–7 °C', rh: '85–90%', est: true },
    onion:     { name: 'Red onions (dry)', group: 'D', shelf: [30, 240], plan: 120, t: '0–4 °C', rh: '65–70%' },
  };

  // Destinations. region decides which modes apply. km values are approximate.
  const DESTS = {
    // Local and domestic
    'NBO-WST': { name: 'Westlands, Nairobi', region: 'local', lat: -1.2655, lng: 36.8109, roadKm: 72 },
    'NBO-KRN': { name: 'Karen, Nairobi', region: 'local', lat: -1.3196, lng: 36.7085, roadKm: 78 },
    'NBO-CBD': { name: 'Nairobi CBD', region: 'local', lat: -1.2841, lng: 36.8255, roadKm: 66 },
    'NBO-SYK': { name: 'Syokimau', region: 'local', lat: -1.3611, lng: 36.9433, roadKm: 48 },
    'MSA':     { name: 'Mombasa', region: 'kenya', lat: -4.0435, lng: 39.6682, roadKm: 455 },
    'NKR':     { name: 'Nakuru', region: 'kenya', lat: -0.3031, lng: 36.0800, roadKm: 225 },
    'KSM':     { name: 'Kisumu', region: 'kenya', lat: -0.0917, lng: 34.7680, roadKm: 410 },
    // Europe
    'AMS': { name: 'Amsterdam / Rotterdam, Netherlands', region: 'europe', lat: 52.31, lng: 4.76, airKm: 6750, seaKm: 11600, airport: 'AMS', port: 'Rotterdam' },
    'LHR': { name: 'London, United Kingdom', region: 'europe', lat: 51.47, lng: -0.45, airKm: 6820, seaKm: 11900, airport: 'LHR', port: 'London Gateway' },
    'LGG': { name: 'Liège, Belgium', region: 'europe', lat: 50.64, lng: 5.44, airKm: 6650, seaKm: 11650, airport: 'LGG', port: 'Antwerp' },
    'FRA': { name: 'Frankfurt, Germany', region: 'europe', lat: 50.03, lng: 8.56, airKm: 6300, seaKm: 11650, airport: 'FRA', port: 'Hamburg' },
    // Gulf
    'DXB': { name: 'Dubai, UAE', region: 'gulf', lat: 25.25, lng: 55.36, airKm: 3550, seaKm: 4400, airport: 'DXB', port: 'Jebel Ali' },
    'DOH': { name: 'Doha, Qatar', region: 'gulf', lat: 25.27, lng: 51.61, airKm: 3480, seaKm: 4700, airport: 'DOH', port: 'Hamad' },
    'RUH': { name: 'Riyadh, Saudi Arabia', region: 'gulf', lat: 24.96, lng: 46.70, airKm: 3150, seaKm: 5200, airport: 'RUH', port: 'Dammam' },
    // Asia
    'BOM': { name: 'Mumbai, India', region: 'asia', lat: 19.09, lng: 72.87, airKm: 4530, seaKm: 4500, airport: 'BOM', port: 'Nhava Sheva' },
    'SIN': { name: 'Singapore', region: 'asia', lat: 1.36, lng: 103.99, airKm: 7200, seaKm: 7100, airport: 'SIN', port: 'Singapore' },
    'CAN': { name: 'Guangzhou, China', region: 'asia', lat: 23.39, lng: 113.30, airKm: 8900, seaKm: 9800, airport: 'CAN', port: 'Nansha' },
  };

  const HUBS = {
    farm: { name: 'Farm packhouse', lat: -1.52, lng: 37.26 },   // placeholder location, editable in settings
    jkia: { name: 'JKIA cargo village', lat: -1.3192, lng: 36.9278 },
    icd:  { name: 'Nairobi ICD (SGR)', lat: -1.3268, lng: 36.8836 },
    msa:  { name: 'Port of Mombasa', lat: -4.0435, lng: 39.6682 },
    dxb:  { name: 'Jebel Ali / DXB', lat: 25.01, lng: 55.06 },
  };

  // Default rate card. Currency of each field is in its name. Editable in the app.
  const DEFAULT_RATES = {
    fx: { USD: 129.4, EUR: 151.2, AED: 35.2, GBP: 174.6 }, // KES per unit, demo rates
    farmToNairobiKm: 65,
    farmToMombasaKm: 470,
    // Local road
    vanBaseKES: 2500, vanPerKmKES: 60, vanCapKg: 800,
    reeferTruckBaseKES: 6000, reeferTruckPerKmKES: 120, reeferTruckCapKg: 3000,
    // Air (USD per chargeable kg, all-in airline rate incl. fuel and security)
    airUSDPerKg: { europe: 3.6, gulf: 1.9, asia: 4.2 },
    airHandlingUSDPerKg: 0.15, // JKIA handling and cold store, estimate
    airFlightHours: { europe: 9, gulf: 5, asia: 11 },
    airMinKg: 100,
    // Sea (USD per 40 ft reefer, ocean freight only)
    seaUSDPer40ft: { europe: 8500, gulf: 3800, asia: 5500 },
    seaDays: { europe: 21, gulf: 14, asia: 20 },
    seaReroutingDays: 12, // extra days when vessels go round the Cape
    reroutingActive: true,
    reeferPayloadKg: 18000, // usable produce payload in a 40 ft reefer
    roadToMombasaKESPer40ft: 150000,
    sgrToMombasaKESPer40ft: 95000, sgrFirstMileKES: 15000,
    portChargesKESPer40ft: 45000,
    // Sea-air via Dubai (Europe only)
    seaAirOnwardUSDPerKg: 1.6,
    // Paperwork (KEPHIS and others, KES)
    phytoBaseKES: 500, phytoPerKgKES: 0.5, phytoMinKES: 100,
    docsKES: 6500, // certificate of origin, clearing agent fee share, estimate
    // Buyer's minimum remaining shelf life on arrival (days)
    buyerShelfDays: 4,
    packhouseDays: 0.5,
    // CO2e factors, kg per tonne-km (approximate DESNZ freight factors)
    co2: { air: 1.1, sea: 0.03, rail: 0.025, reeferTruck: 0.13, van: 0.6 },
  };

  const PRIORITIES = {
    balanced: { label: 'Balanced', w: { cost: 0.35, time: 0.15, risk: 0.25, shelf: 0.2, co2: 0.05 } },
    cheapest: { label: 'Lowest cost', w: { cost: 0.65, time: 0.05, risk: 0.15, shelf: 0.1, co2: 0.05 } },
    fastest:  { label: 'Fastest', w: { cost: 0.15, time: 0.55, risk: 0.15, shelf: 0.1, co2: 0.05 } },
    freshest: { label: 'Most shelf life left', w: { cost: 0.15, time: 0.1, risk: 0.3, shelf: 0.4, co2: 0.05 } },
    greenest: { label: 'Lowest CO2', w: { cost: 0.2, time: 0.05, risk: 0.15, shelf: 0.1, co2: 0.5 } },
  };

  const MODE_LABEL = {
    van: 'Ambient van', reefer: 'Refrigerated truck', air: 'Air freight', sea: 'Sea reefer (road to port)',
    rail_sea: 'SGR rail + sea reefer', sea_air: 'Sea–air via Dubai', moto: 'Motorbike courier',
  };

  function merge(base, over) {
    const out = JSON.parse(JSON.stringify(base));
    if (!over) return out;
    for (const k of Object.keys(over)) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && out[k] && typeof out[k] === 'object') out[k] = Object.assign({}, out[k], over[k]);
      else out[k] = over[k];
    }
    return out;
  }

  function cropInfo(mix) {
    const groups = new Set(); let minShelf = Infinity; let limiting = null;
    for (const m of mix) {
      const c = CROPS[m.id]; if (!c || !(m.kg > 0)) continue;
      groups.add(c.group);
      const pl = c.plan || c.shelf[0];
      if (pl < minShelf) { minShelf = pl; limiting = c.name; }
    }
    return { groups: [...groups], minShelf: isFinite(minShelf) ? minShelf : 7, limiting };
  }

  function legCO2(kg, km, factor) { return (kg / 1000) * km * factor; }

  function build(input, R, road) {
    const d = DESTS[input.destination];
    // Road legs: real roads from a provider (FarmRoads / Pentarch Route Engine) when given, else the rate-card km.
    const rd = (from, to, mode, km, hours) => { let r = null; try { r = road ? road(from, to, mode) : null; } catch (e) { r = null; } return r && r.km > 0 ? { km: r.km, hours: r.hours, coords: r.coords, src: r.source } : { km, hours, src: 'rate card' }; };
    if (!d) throw new Error('Unknown destination ' + input.destination);
    const kg = Math.max(1, +input.weightKg || 0);
    const volKg = (+input.volumeM3 || 0) * 167; // IATA volumetric
    const chargeable = Math.max(kg, volKg, R.airMinKg);
    const usd = R.fx.USD;
    const opts = [];
    const phyto = Math.max(R.phytoMinKES, R.phytoBaseKES + R.phytoPerKgKES * kg);

    if (d.region === 'local' || d.region === 'kenya') {
      const base = rd('farm', input.destination, 'reefer', d.region === 'local' ? (d.roadKm || R.farmToNairobiKm) : d.roadKm, (d.region === 'local' ? (d.roadKm || R.farmToNairobiKm) / 38 : d.roadKm / 55));
      const km = base.km; const roadH = base.hours; const geo = { coords: base.coords, src: base.src };
      // Ambient van
      const vans = Math.ceil(kg / R.vanCapKg);
      opts.push({ mode: 'van', legs: [Object.assign({ mode: 'van', from: 'farm', to: input.destination, km, hours: roadH * 1.1, costKES: vans * (R.vanBaseKES + R.vanPerKmKES * km), co2: legCO2(kg, km, R.co2.van), cooled: false }, geo)], units: vans + ' van' + (vans > 1 ? 's' : '') });
      // Reefer truck
      const trucks = Math.ceil(kg / R.reeferTruckCapKg);
      opts.push({ mode: 'reefer', legs: [Object.assign({ mode: 'reefer', from: 'farm', to: input.destination, km, hours: roadH, costKES: trucks * (R.reeferTruckBaseKES + R.reeferTruckPerKmKES * km), co2: legCO2(kg, km, R.co2.reeferTruck), cooled: true }, geo)], units: trucks + ' truck' + (trucks > 1 ? 's' : '') });
      if (d.region === 'local' && kg <= 40) {
        opts.push({ mode: 'moto', legs: [{ mode: 'reefer', from: 'farm', to: 'NBO-CBD', km: R.farmToNairobiKm, hours: 1.8, costKES: 0, co2: 0, cooled: true, note: 'rides on the daily cold run' }, { mode: 'moto', from: 'NBO-CBD', to: input.destination, km: 12, hours: 0.6, costKES: 450, co2: legCO2(kg, 12, 0.25), cooled: false }], units: 'insulated box' });
      }
      return { d, kg, chargeable, opts, phyto: 0, docs: 0 };
    }

    const reg = d.region;
    // Air: farm -> JKIA reefer, JKIA -> destination
    const airCost = chargeable * (R.airUSDPerKg[reg] + R.airHandlingUSDPerKg) * usd;
    const trucksJkia = Math.ceil(kg / R.reeferTruckCapKg);
    const fj = rd('farm', 'jkia', 'reefer', R.farmToNairobiKm, R.farmToNairobiKm / 40);
    const fm = rd('farm', 'msa', 'reefer', R.farmToMombasaKm, 14);
    const fi = rd('farm', 'icd', 'reefer', R.farmToNairobiKm, 2);
    const firstMile = { mode: 'reefer', from: 'farm', to: 'jkia', km: fj.km, hours: fj.hours, coords: fj.coords, src: fj.src, costKES: trucksJkia * (R.reeferTruckBaseKES + R.reeferTruckPerKmKES * fj.km), co2: legCO2(kg, fj.km, R.co2.reeferTruck), cooled: true };
    opts.push({ mode: 'air', legs: [firstMile,
      { mode: 'handling', from: 'jkia', to: 'jkia', km: 0, hours: 6, costKES: 0, co2: 0, cooled: true, note: 'cargo acceptance cut-off, build-up, cold store' },
      { mode: 'air', from: 'jkia', to: input.destination, km: d.airKm, hours: R.airFlightHours[reg] + 10, costKES: airCost, co2: legCO2(kg, d.airKm, R.co2.air), cooled: false, note: 'includes destination handling and clearance' }],
      units: Math.round(chargeable) + ' kg chargeable' });

    // Sea: FCL reefer, road to Mombasa
    const ctrs = Math.ceil(kg / R.reeferPayloadKg);
    const seaDays = R.seaDays[reg] + (R.reroutingActive && reg === 'europe' ? R.seaReroutingDays : 0);
    const ocean = ctrs * R.seaUSDPer40ft[reg] * usd;
    const port = ctrs * (R.portChargesKESPer40ft + 1000);
    opts.push({ mode: 'sea', legs: [
      { mode: 'reefer', from: 'farm', to: 'msa', km: fm.km, hours: fm.hours, coords: fm.coords, src: fm.src, costKES: ctrs * R.roadToMombasaKESPer40ft, co2: legCO2(kg, fm.km, R.co2.reeferTruck), cooled: true },
      { mode: 'port', from: 'msa', to: 'msa', km: 0, hours: 72, costKES: port, co2: 0, cooled: true, note: 'gate-in, KEPHIS container inspection, loading' },
      { mode: 'sea', from: 'msa', to: input.destination, km: d.seaKm + (R.reroutingActive && reg === 'europe' ? 4500 : 0), hours: seaDays * 24, costKES: ocean, co2: legCO2(kg, d.seaKm, R.co2.sea), cooled: true },
      { mode: 'reefer', from: 'port', to: input.destination, km: 120, hours: 24, costKES: ctrs * 0, co2: legCO2(kg, 120, R.co2.reeferTruck), cooled: true, note: 'on-carriage, buyer side' }],
      units: ctrs + ' × 40 ft reefer' });
    // Rail + sea
    opts.push({ mode: 'rail_sea', legs: [
      { mode: 'reefer', from: 'farm', to: 'icd', km: fi.km, hours: fi.hours, coords: fi.coords, src: fi.src, costKES: ctrs * R.sgrFirstMileKES, co2: legCO2(kg, fi.km, R.co2.reeferTruck), cooled: true },
      { mode: 'rail', from: 'icd', to: 'msa', km: 472, hours: 20, costKES: ctrs * R.sgrToMombasaKESPer40ft, co2: legCO2(kg, 472, R.co2.rail), cooled: true, note: 'SGR refrigerated wagon, plugged in' },
      { mode: 'port', from: 'msa', to: 'msa', km: 0, hours: 60, costKES: port, co2: 0, cooled: true },
      { mode: 'sea', from: 'msa', to: input.destination, km: d.seaKm + (R.reroutingActive && reg === 'europe' ? 4500 : 0), hours: seaDays * 24, costKES: ocean, co2: legCO2(kg, d.seaKm, R.co2.sea), cooled: true },
      { mode: 'reefer', from: 'port', to: input.destination, km: 120, hours: 24, costKES: 0, co2: legCO2(kg, 120, R.co2.reeferTruck), cooled: true }],
      units: ctrs + ' × 40 ft reefer' });
    // Sea-air via Dubai, Europe only
    if (reg === 'europe') {
      opts.push({ mode: 'sea_air', legs: [
        { mode: 'reefer', from: 'farm', to: 'msa', km: fm.km, hours: fm.hours, coords: fm.coords, src: fm.src, costKES: ctrs * R.roadToMombasaKESPer40ft, co2: legCO2(kg, fm.km, R.co2.reeferTruck), cooled: true },
        { mode: 'port', from: 'msa', to: 'msa', km: 0, hours: 72, costKES: port, co2: 0, cooled: true },
        { mode: 'sea', from: 'msa', to: 'dxb', km: 4400, hours: R.seaDays.gulf * 24, costKES: ctrs * R.seaUSDPer40ft.gulf * usd, co2: legCO2(kg, 4400, R.co2.sea), cooled: true },
        { mode: 'handling', from: 'dxb', to: 'dxb', km: 0, hours: 30, costKES: kg * 0.2 * usd, co2: 0, cooled: true, note: 'de-stuff and re-palletise in Dubai cold store' },
        { mode: 'air', from: 'dxb', to: input.destination, km: 5200, hours: 18, costKES: chargeable * R.seaAirOnwardUSDPerKg * usd, co2: legCO2(kg, 5200, R.co2.air), cooled: false }],
        units: ctrs + ' × 40 ft reefer, then air' });
    }
    return { d, kg, chargeable, opts, phyto, docs: R.docsKES };
  }

  function riskScore(opt, info) {
    // 0 (safe) to 100 (very risky). Each warm handover and each day adds risk.
    let r = 0; const notes = [];
    const hours = opt.legs.reduce((s, l) => s + l.hours, 0);
    const handovers = opt.legs.length - 1;
    for (const l of opt.legs) {
      if (!l.cooled && (l.mode === 'van' || l.mode === 'moto')) {
        const add = 12 + l.hours * (info.groups.includes('A') ? 9 : 6);
        r += add; notes.push('No cooling on the ' + (l.mode === 'van' ? 'van' : 'courier') + ' leg');
      }
      if (l.mode === 'air') { r += 14; notes.push('Tarmac and ramp time at both airports'); }
      if (l.mode === 'handling') r += 4;
      if (l.mode === 'port') { r += 6; notes.push('Reefer plug-in gaps at the port'); }
      if (l.mode === 'sea') r += Math.min(20, l.hours / 24 * 0.5);
    }
    r += handovers * 3;
    if (info.groups.length > 1) { r += 15 * (info.groups.length - 1); notes.push('Mixed temperature groups in one load (' + info.groups.join(', ') + ')'); }
    r += Math.min(10, hours / 72);
    return { score: Math.max(2, Math.min(100, Math.round(r))), notes: [...new Set(notes)] };
  }

  // opts.road(from, to, mode) -> { km, hours, coords, source } supplies real road legs (see farm-shared/js/roads.js).
  function analyse(input, overrides, opts) {
    const R = merge(DEFAULT_RATES, overrides);
    const mix = (input.crops && input.crops.length) ? input.crops : [{ id: 'sukuma', kg: input.weightKg }];
    const info = cropInfo(mix);
    const { d, kg, chargeable, opts: built, phyto, docs } = build(input, R, opts && opts.road);
    const deadlineDays = +input.deadlineDays || null;
    const pri = PRIORITIES[input.priority] || PRIORITIES.balanced;

    const rows = built.map((o) => {
      const transitH = o.legs.reduce((s, l) => s + l.hours, 0) + R.packhouseDays * 24;
      const transitDays = transitH / 24;
      const freight = o.legs.reduce((s, l) => s + l.costKES, 0);
      const paper = (d.region === 'local' || d.region === 'kenya') ? 0 : phyto + docs;
      const cost = freight + paper;
      const co2 = o.legs.reduce((s, l) => s + l.co2, 0);
      const risk = riskScore(o, info);
      // Shelf-life margin: shelf at optimum minus transit, minus buyer's required shelf, minus a
      // penalty when legs run uncooled (an hour at ambient costs roughly a day of shelf life on leafy crops).
      const warmH = o.legs.filter((l) => !l.cooled).reduce((s, l) => s + (l.mode === 'air' ? 4 : l.hours), 0);
      const warmPenaltyDays = warmH * (info.groups.includes('A') ? 0.9 : 0.5) / 4;
      const buyer = (d.region === 'local') ? 2 : R.buyerShelfDays;
      const margin = info.minShelf - transitDays - warmPenaltyDays - buyer;
      const issues = [];
      if (margin < 0) issues.push('Arrives with too little shelf life left for ' + info.limiting);
      if (deadlineDays && transitDays > deadlineDays) issues.push('Misses the ' + deadlineDays + '-day deadline');
      if ((o.mode === 'sea' || o.mode === 'rail_sea' || o.mode === 'sea_air') && kg < R.reeferPayloadKg * 0.5) issues.push('Fills only ' + Math.round(kg / R.reeferPayloadKg * 100) + '% of a reefer container');
      if (o.mode === 'moto' && kg > 40) issues.push('Too heavy for a courier');
      return {
        mode: o.mode, label: MODE_LABEL[o.mode], units: o.units, legs: o.legs,
        costKES: Math.round(cost), freightKES: Math.round(freight), paperKES: Math.round(paper),
        costPerKgKES: cost / kg, transitDays, co2Kg: co2, co2PerKg: co2 / kg,
        risk: risk.score, riskNotes: risk.notes, shelfMarginDays: margin,
        viable: margin >= 0 && !(o.mode === 'moto' && kg > 40), onTime: !deadlineDays || transitDays <= deadlineDays, issues,
      };
    });

    // Score on absolute scales so a seven-fold cost gap counts as one, and shelf life beyond
    // about eight spare days stops adding value.
    const pool = rows.filter((r) => r.viable && r.onTime);
    const ref = pool.length ? pool : rows;
    const minCost = Math.min(...ref.map((r) => r.costPerKgKES));
    const minCO2 = Math.max(0.005, Math.min(...ref.map((r) => r.co2PerKg)));
    const horizon = deadlineDays || (d.region === 'local' || d.region === 'kenya' ? 2 : 60);
    const clamp = (v) => Math.max(0, Math.min(1, v));
    for (const r of rows) {
      const parts = {
        cost: clamp(minCost / r.costPerKgKES),
        time: clamp(1 - r.transitDays / horizon),
        risk: clamp(1 - r.risk / 100),
        shelf: clamp(r.shelfMarginDays / 8),
        co2: clamp(minCO2 / Math.max(0.005, r.co2PerKg)),
      };
      r.parts = parts;
      r.score = Math.round(100 * Object.keys(pri.w).reduce((s, k) => s + pri.w[k] * parts[k], 0));
      if (!r.viable) r.score = Math.min(r.score, 15);
      else if (!r.onTime) r.score = Math.min(r.score, 30);
      else if (r.issues.length) r.score = Math.max(0, r.score - 10);
    }
    rows.sort((a, b) => b.score - a.score);
    const best = rows.find((r) => r.viable && r.onTime) || null;
    const warnings = [];
    if (info.groups.length > 1) warnings.push('This mix spans temperature groups ' + info.groups.map((g) => g + ' (' + GROUPS[g].label + ')').join(' and ') + '. Split the load or pack the warmer group in insulated liners.');
    if (!best) warnings.push('No option meets both the deadline and the shelf-life floor. Shorten the route, remove ' + info.limiting + ' from the mix, or relax the deadline.');
    if (R.reroutingActive && d.region === 'europe') warnings.push('Sea times include ' + R.seaReroutingDays + ' extra days for vessels rerouting round the Cape.');
    return { input: Object.assign({}, input, { weightKg: kg }), roads: opts && opts.road ? 'Pentarch Route Engine' : 'rate card', dest: d, chargeableKg: chargeable, crops: info, priority: pri.label, options: rows, best, warnings, rates: R };
  }

  // Build a time plan for a chosen option, for dispatch and tracking.
  function plan(option, startISO) {
    let t = new Date(startISO || Date.now()).getTime();
    return option.legs.map((l, i) => {
      const start = t; t += l.hours * 3600e3;
      return { seq: i + 1, mode: l.mode, from: l.from, to: l.to, km: l.km, note: l.note || '', cooled: l.cooled, coords: l.coords || null, src: l.src || null, start: new Date(start).toISOString(), end: new Date(t).toISOString() };
    });
  }

  // Simple deterministic temperature log for a leg plan (demo telemetry).
  function telemetry(planLegs, groupId, seed, upTo) {
    const g = GROUPS[groupId] || GROUPS.A; const out = []; let s = seed || 7;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const end = Math.min(new Date(planLegs[planLegs.length - 1].end).getTime(), upTo || Date.now());
    const start = new Date(planLegs[0].start).getTime();
    const step = Math.max(15 * 60e3, (end - start) / 160);
    for (let t = start; t <= end; t += step) {
      const leg = planLegs.find((l) => t >= new Date(l.start).getTime() && t <= new Date(l.end).getTime()) || planLegs[planLegs.length - 1];
      let v = (g.min + g.max) / 2 + (rnd() - 0.5) * (g.max - g.min) * 0.8;
      if (!leg.cooled) {
        // Air: the hold is cool; the risk is ramp and tarmac time at each end of the flight.
        const ls = new Date(leg.start).getTime(), le = new Date(leg.end).getTime();
        const ramp = leg.mode !== 'air' || t - ls < 1.5 * 3600e3 || le - t < 1.5 * 3600e3;
        v += ramp ? 3 + rnd() * 6 : rnd() * 1.2;
      }
      if (leg.mode === 'handling' || leg.mode === 'port') v += rnd() * 2.5;
      out.push({ t: new Date(t).toISOString(), c: Math.round(v * 10) / 10, leg: leg.seq });
    }
    return out;
  }

  return { GROUPS, CROPS, DESTS, HUBS, DEFAULT_RATES, PRIORITIES, MODE_LABEL, analyse, plan, telemetry, merge };
});
