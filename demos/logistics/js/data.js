/* Pentarch Courier — network, rate card and sample data (removable).  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC;

  /* ---------- network ---------- */
  const AREAS = {
    kilimani: ['Kilimani', -1.2921, 36.7866, 'West', 'H-CBD'], kileleshwa: ['Kileleshwa', -1.2803, 36.7837, 'West', 'H-WST'], lavington: ['Lavington', -1.2776, 36.7690, 'West', 'H-WST'],
    westlands: ['Westlands', -1.2655, 36.8109, 'West', 'H-WST'], parklands: ['Parklands', -1.2618, 36.8199, 'West', 'H-WST'], upperhill: ['Upper Hill', -1.2985, 36.8148, 'West', 'H-CBD'],
    karen: ['Karen', -1.3196, 36.7085, 'West', 'H-CBD'], gigiri: ['Gigiri', -1.2336, 36.8052, 'West', 'H-WST'], ruaka: ['Ruaka', -1.2055, 36.7783, 'West', 'H-WST'],
    eastleigh: ['Eastleigh', -1.2736, 36.8504, 'East', 'H-CBD'], donholm: ['Donholm', -1.2965, 36.8888, 'East', 'H-IND'], embakasi: ['Embakasi', -1.3209, 36.9030, 'East', 'H-IND'],
    kasarani: ['Kasarani', -1.2219, 36.8986, 'East', 'H-RYS'], roysambu: ['Roysambu', -1.2188, 36.8853, 'East', 'H-RYS'], ruiru: ['Ruiru', -1.1464, 36.9606, 'East', 'H-RYS'],
    southb: ['South B', -1.3108, 36.8370, 'South', 'H-IND'], southc: ['South C', -1.3186, 36.8253, 'South', 'H-IND'], langata: ["Lang'ata", -1.3365, 36.7726, 'South', 'H-IND'],
    rongai: ['Rongai', -1.3963, 36.7437, 'South', 'H-IND'], syokimau: ['Syokimau', -1.3611, 36.9433, 'South', 'H-IND'], kitengela: ['Kitengela', -1.4747, 36.9606, 'South', 'H-IND'],
  };
  const STREETS = {
    kilimani: ['Argwings Kodhek Rd', 'Lenana Rd', 'Ring Rd Kilimani', 'Kindaruma Rd'], kileleshwa: ['Othaya Rd', 'Mandera Rd', 'Laikipia Rd'], lavington: ['James Gichuru Rd', 'Muthangari Dr', 'Gitanga Rd'],
    westlands: ['Woodvale Grove', 'Mpaka Rd', 'Waiyaki Way', 'Rhapta Rd'], parklands: ['3rd Parklands Ave', 'Limuru Rd', 'Forest Rd'], upperhill: ['Elgon Rd', 'Matumbato Rd', 'Hospital Rd'],
    karen: ['Ngong Rd, Karen', 'Langata South Rd', 'Dagoretti Rd'], gigiri: ['UN Avenue', 'Gigiri Rd', 'Limuru Rd, Gigiri'], ruaka: ['Ruaka Rd', 'Limuru Rd, Ruaka', 'Banana Hill Rd'],
    eastleigh: ['1st Avenue Eastleigh', 'General Waruinge St', '12th Street'], donholm: ['Rabai Rd', 'Outering Rd', 'Savannah Rd'], embakasi: ['Airport North Rd', 'Mombasa Rd, Embakasi', 'Pipeline Rd'],
    kasarani: ['Kasarani–Mwiki Rd', 'Thika Rd, Kasarani', 'Seasons Rd'], roysambu: ['Lumumba Dr', 'Garden Estate Rd', 'Thika Rd service lane'], ruiru: ['Kamiti Rd', 'Ruiru–Kiambu Rd', 'Thika Rd, Ruiru'],
    southb: ['Mchumbi Rd', 'Muhoho Ave', 'Kapiti Rd'], southc: ['Muhoho Ave, South C', 'Mugoya Rd', 'Lusaka Rd'], langata: ["Lang'ata Rd", 'Otiende Rd', 'Mbagathi Way'],
    rongai: ['Magadi Rd', 'Kware Rd', 'Maasai Lodge Rd'], syokimau: ['Mombasa Rd, Syokimau', 'Katani Rd', 'Airport South Rd'], kitengela: ['Namanga Rd', 'Kitengela–Isinya Rd', 'EPZ Rd'],
  };
  const HUBS = [
    { id: 'H-IND', code: 'NBO-IND', name: 'Industrial Area sort centre', type: 'Sort centre', town: 'Nairobi', address: 'Enterprise Rd, Industrial Area', lat: -1.3045, lng: 36.8560, phone: '+254700000100', manager: 'Grace Wambui', hours: 'Mon–Sat 06:00–22:00', zone: 'South' },
    { id: 'H-CBD', code: 'NBO-CBD', name: 'CBD branch', type: 'Branch', town: 'Nairobi', address: 'Moi Avenue, opp. Bazaar Plaza', lat: -1.2841, lng: 36.8255, phone: '+254700000101', manager: 'Joseph Kamau', hours: 'Mon–Sat 07:30–19:00', zone: 'CBD' },
    { id: 'H-WST', code: 'NBO-WST', name: 'Westlands branch', type: 'Branch', town: 'Nairobi', address: 'Woodvale Grove, Westlands', lat: -1.2649, lng: 36.8040, phone: '+254700000102', manager: 'Lucy Akinyi', hours: 'Mon–Sat 07:30–19:00', zone: 'West' },
    { id: 'H-RYS', code: 'NBO-RYS', name: 'Roysambu branch', type: 'Branch', town: 'Nairobi', address: 'TRM Drive, Roysambu', lat: -1.2186, lng: 36.8869, phone: '+254700000103', manager: 'Daniel Mutiso', hours: 'Mon–Sat 07:30–19:00', zone: 'East' },
    { id: 'NKR', code: 'NKR', name: 'Nakuru branch', type: 'Upcountry branch', town: 'Nakuru', address: 'Kenyatta Ave, Nakuru', lat: -0.2863, lng: 36.0700, phone: '+254700000110', manager: 'Agnes Chebet', hours: 'Mon–Sat 08:00–18:00', zone: 'Upcountry' },
    { id: 'MSA', code: 'MSA', name: 'Mombasa branch', type: 'Upcountry branch', town: 'Mombasa', address: 'Moi Avenue, Mombasa', lat: -4.0617, lng: 39.6700, phone: '+254700000111', manager: 'Hassan Omar', hours: 'Mon–Sat 08:00–18:00', zone: 'Upcountry' },
    { id: 'KSM', code: 'KSM', name: 'Kisumu branch', type: 'Upcountry branch', town: 'Kisumu', address: 'Oginga Odinga St, Kisumu', lat: -0.1022, lng: 34.7617, phone: '+254700000112', manager: 'Tom Odhiambo', hours: 'Mon–Sat 08:00–18:00', zone: 'Upcountry' },
    { id: 'ELD', code: 'ELD', name: 'Eldoret branch', type: 'Upcountry branch', town: 'Eldoret', address: 'Uganda Rd, Eldoret', lat: 0.5143, lng: 35.2698, phone: '+254700000113', manager: 'Ruth Jeptoo', hours: 'Mon–Sat 08:00–18:00', zone: 'Upcountry' },
    { id: 'NYR', code: 'NYR', name: 'Nyeri branch', type: 'Upcountry branch', town: 'Nyeri', address: 'Kimathi Way, Nyeri', lat: -0.4201, lng: 36.9476, phone: '+254700000114', manager: 'John Maina', hours: 'Mon–Sat 08:00–18:00', zone: 'Upcountry' },
  ];
  PC.AREAS = AREAS; PC.STREETS = STREETS;
  PC.UPCOUNTRY = ['NKR', 'MSA', 'KSM', 'ELD', 'NYR'];
  PC.isUp = (id) => PC.UPCOUNTRY.includes(id);
  PC.areaName = (id) => (AREAS[id] ? AREAS[id][0] : (PC.DB.data && PC.DB.get('branches', id) ? PC.DB.get('branches', id).town : id));
  PC.areaHub = (id) => (AREAS[id] ? AREAS[id][4] : id);
  PC.nodeName = (id) => { if (AREAS[id]) return AREAS[id][0]; const b = PC.DB.get('branches', id); return b ? b.name : id; };

  PC.buildEngine = function () {
    const nodes = {};
    for (const [id, a] of Object.entries(AREAS)) nodes[id] = { name: a[0], lat: a[1], lng: a[2], kind: 'area', zone: a[3] };
    for (const b of PC.DB.data.branches) nodes[b.id] = { name: b.name, lat: b.lat, lng: b.lng, kind: 'hub', zone: b.zone };
    const edges = {};
    for (const [k, v] of Object.entries(window.PC_ROUTES || {})) edges[k.replace('>NKR', '>NKR').replace('H-IND>', 'H-IND>')] = v;
    // linehaul keys in routes.js are 'H-IND>NKR' etc. — already node ids
    const eng = PentarchRoute.createEngine({ nodes, edges });
    const rc = PC.DB.data.rates;
    eng.setRateCard(Object.assign({}, rc, { zoneOf: (n) => (AREAS[n] ? AREAS[n][3] : (PC.DB.get('branches', n) || {}).zone || 'CBD') }));
    PC.eng = eng;
    return eng;
  };

  PC.defaultRates = () => ({
    zones: ['CBD', 'West', 'East', 'South'],
    matrix: { CBD: { CBD: 250, West: 300, East: 300, South: 300 }, West: { CBD: 300, West: 300, East: 450, South: 400 }, East: { CBD: 300, West: 450, East: 300, South: 400 }, South: { CBD: 300, West: 400, East: 400, South: 300 } },
    includedKm: 8, perKm: 20, includedKg: 2, perKg: 40,
    services: {
      express: { name: 'Express 3 h', multiplier: 1.6, minutes: 180 },
      sameday: { name: 'Same day', multiplier: 1, minutes: 480 },
      nextday: { name: 'Next day', multiplier: 0.85, minutes: 1440 },
      upcountry: { name: 'Upcountry', multiplier: 1, minutes: 1440 },
    },
    upcountry: { NKR: { base: 450, perKg: 60, hours: 24 }, NYR: { base: 450, perKg: 60, hours: 24 }, KSM: { base: 600, perKg: 75, hours: 30 }, ELD: { base: 600, perKg: 75, hours: 30 }, MSA: { base: 650, perKg: 80, hours: 36 } },
    insurancePct: 1, insuranceMin: 100, codPct: 2, codMin: 50, fragileFee: 100, fuelPct: 3, vatPct: 16,
    surge: { cap: 1.5, rain: { on: false, mult: 1.25 }, rules: [
      { id: 'S1', name: 'Evening peak', zones: ['East', 'South'], days: [1, 2, 3, 4, 5], from: '16:30', to: '19:30', mult: 1.2, on: true },
      { id: 'S2', name: 'Morning peak', zones: ['West', 'CBD'], days: [1, 2, 3, 4, 5], from: '07:00', to: '09:30', mult: 1.15, on: true },
      { id: 'S3', name: 'Saturday Westlands', zones: ['West'], days: [6], from: '12:00', to: '20:00', mult: 1.1, on: true },
      { id: 'S4', name: 'December peak season', zones: ['CBD', 'West', 'East', 'South'], days: [0, 1, 2, 3, 4, 5, 6], from: '00:00', to: '23:59', mult: 1.1, on: false, months: [11] },
    ] },
  });
  const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  PC.zoneOf = (n) => (AREAS[n] ? AREAS[n][3] : (PC.DB.get('branches', n) || {}).zone || 'CBD');
  /* surge for a trip at time t: highest matching rule × rain, capped */
  PC.surgeFor = function (from, to, t = Date.now(), d = PC.DB.data) {
    const sg = d.rates.surge; if (!sg || PC.isUp(to)) return null; const dt = new Date(t); const mins = dt.getHours() * 60 + dt.getMinutes();
    const zs = [PC.zoneOf(from), PC.zoneOf(to)];
    const hits = sg.rules.filter((r) => r.on && r.days.includes(dt.getDay()) && (!r.months || r.months.includes(dt.getMonth())) && mins >= hm(r.from) && mins <= hm(r.to) && r.zones.some((z) => zs.includes(z)));
    let mult = hits.reduce((m, r) => Math.max(m, r.mult), 1); const why = hits.filter((r) => r.mult === mult).map((r) => r.name);
    if (sg.rain && sg.rain.on) { mult *= sg.rain.mult; why.push('heavy rain'); }
    mult = Math.min(sg.cap || 2, Math.round(mult * 100) / 100); if (mult <= 1) return null;
    return { multiplier: mult, label: `Surge × ${mult.toFixed(2)} · ${why.join(', ')}`, reasons: why };
  };
  PC.quote = (req, t) => PC.eng.quote(Object.assign({ surge: PC.surgeFor(req.from, req.to, t) }, req));

  PC.STAGES = ['booked', 'picked', 'hub', 'transit', 'out', 'delivered'];
  PC.STAGE_LABEL = { booked: 'Booked', picked: 'Picked up', hub: 'At hub', transit: 'In transit', out: 'Out for delivery', delivered: 'Delivered', failed: 'Delivery failed', returned: 'Returned to sender', cancelled: 'Cancelled' };

  PC.templates = () => ({
    booked: { on: true, to: 'receiver', text: 'Hello {receiver}, {sender} has sent you a parcel with Kasi Couriers. Waybill {waybill}. Track it live: {link}' },
    picked: { on: false, to: 'sender', text: 'Your parcel {waybill} was collected by {rider} at {time}. Track: {link}' },
    out: { on: true, to: 'receiver', text: 'Your parcel {waybill} is out for delivery with {rider} ({riderPhone}). Share code {otp} with the rider on arrival.{cod} Live map: {link}' },
    delivered: { on: true, to: 'sender', text: 'Delivered: {waybill} to {receiver} in {area} at {time}. Proof: {proof}.' },
    failed: { on: true, to: 'receiver', text: 'We could not deliver {waybill} today ({reason}). Reply 1 to reschedule or call 0700 000 100.' },
    cod: { on: true, to: 'sender', text: 'COD collected for {waybill}: {codAmount} via {codMethod}. It will be in your next payout.' },
  });

  /* ---------- seeded random ---------- */
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  PC.rng = rng;
  const FIRST = ['Wanjiru', 'Achieng', 'Mwangi', 'Otieno', 'Njeri', 'Kamau', 'Wairimu', 'Kiptoo', 'Atieno', 'Mutua', 'Nyambura', 'Omondi', 'Chebet', 'Kibet', 'Moraa', 'Onyango', 'Wambui', 'Kariuki', 'Akinyi', 'Ndirangu', 'Halima', 'Abdi', 'Nekesa', 'Wekesa', 'Muthoni', 'Kilonzo'];
  const GIVEN = ['Grace', 'Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Esther', 'Collins', 'Joy', 'Ian', 'Lilian', 'Victor', 'Purity', 'Allan', 'Sharon', 'Felix', 'Diana', 'Martin', 'Caroline', 'Eric', 'Amina', 'Paul', 'Rose', 'George', 'Winnie', 'Samuel'];
  PC.SAMPLE_NAMES = { FIRST, GIVEN };
  const CONTENTS = ['Skincare set', 'Phone accessories', 'Books (3)', 'Documents', 'Fresh groceries', 'Ladies dresses', 'Pharmacy order', 'Laptop charger', 'Baby clothes', 'Kitchen blender', 'Shoes', 'Printer toner', 'Wall clock', 'Hair products', 'Tender documents'];

  PC.seed = function () {
    const r = rng(20261226); const pick = (a) => a[Math.floor(r() * a.length)];
    const now = Date.now(); const day = 864e5;
    const person = () => pick(GIVEN) + ' ' + pick(FIRST);
    // Seeded people get masked numbers (last three digits only, unique in the demo), so no real person's number appears.
    const usedPh = new Set();
    const mk = (n) => { n = ((n % 1000) + 1000) % 1000; for (let i = 0; i < 1000 && usedPh.has(n); i++) n = (n + 1) % 1000; usedPh.add(n); return '07\u2022\u2022 \u2022\u2022\u2022 ' + String(n).padStart(3, '0'); };
    const phone = () => mk(Math.floor(r() * 1e8));
    const data = {
      version: 1, seededAt: now, seq: 4800,
      tenant: { name: 'Kasi Couriers Ltd', short: 'Kasi', kra: 'P052XXXXXXA', phone: '+254700000100', email: 'ops@kasicouriers.co.ke', paybill: '522522', till: '5098812', note: 'Fictional courier used as sample data' },
      settings: { autoAssignSec: 45, traffic: true, speed: 10, channel: 'whatsapp', smsSender: 'KASI_COURIER', failRate: 0.06, pod: { photoCod: true, photoAlways: false, otpAbove: 10000 } },
      branches: HUBS.map((h) => Object.assign({}, h)),
      rates: PC.defaultRates(),
      templates: PC.templates(),
      accounts: [
        { id: 'AC-ZURI', name: 'Zuri Naturals', kind: 'E-commerce (skincare)', contact: 'Wanjiru Kamau', phone: '07•• ••• 403', email: 'orders@zurinaturals.co.ke', kra: 'P051987654K', area: 'kilimani', street: 'Kindaruma Rd', discountPct: 10, terms: 30, channel: 'whatsapp', codPayout: 'weekly' },
        { id: 'AC-TECH', name: 'Luthuli Tech Hub', kind: 'Electronics retail', contact: 'Ibrahim Hassan', phone: '07•• ••• 910', email: 'accounts@luthulitech.co.ke', kra: 'P051223344M', area: 'eastleigh', street: 'Luthuli Avenue (CBD branch drop-off)', discountPct: 8, terms: 30, channel: 'sms', codPayout: 'daily' },
        { id: 'AC-KIBA', name: 'Kibanda Books', kind: 'Bookshop', contact: 'Esther Njeri', phone: '07•• ••• 821', email: 'hello@kibandabooks.co.ke', kra: 'P051556677Q', area: 'westlands', street: 'Mpaka Rd', discountPct: 5, terms: 30, channel: 'whatsapp', codPayout: 'weekly' },
        { id: 'AC-SHAM', name: 'Shamba Fresh Grocers', kind: 'Groceries', contact: 'Paul Kariuki', phone: '07•• ••• 155', email: 'paul@shambafresh.co.ke', kra: 'P051889900R', area: 'karen', street: 'Dagoretti Rd', discountPct: 12, terms: 15, channel: 'whatsapp', codPayout: 'daily' },
        { id: 'AC-UZUR', name: 'Uzuri Fashion House', kind: 'Clothing', contact: 'Halima Abdi', phone: '07•• ••• 033', email: 'shop@uzurifashion.co.ke', kra: 'P051112233S', area: 'eastleigh', street: '1st Avenue Eastleigh', discountPct: 7, terms: 30, channel: 'whatsapp', codPayout: 'weekly' },
        { id: 'AC-AFYA', name: 'Afya Bora Chemists', kind: 'Pharmacy', contact: 'Dr Lilian Moraa', phone: '07•• ••• 877', email: 'dispatch@afyabora.co.ke', kra: 'P051445566T', area: 'southb', street: 'Mchumbi Rd', discountPct: 10, terms: 30, channel: 'sms', codPayout: 'weekly' },
        { id: 'AC-JIKO', name: 'Jiko Smart Appliances', kind: 'Home appliances', contact: 'George Ndirangu', phone: '07•• ••• 412', email: 'logistics@jikosmart.co.ke', kra: 'P051778899U', area: 'donholm', street: 'Outering Rd', discountPct: 6, terms: 30, channel: 'sms', codPayout: 'weekly' },
      ],
      riders: [
        ['R-01', 'Brian Otieno', 'bike', 'KMFB 214Q', 'H-CBD'], ['R-02', 'Faith Wanjiru', 'bike', 'KMEW 880L', 'H-WST'], ['R-03', 'Kevin Mwangi', 'bike', 'KMFC 033A', 'H-WST'],
        ['R-04', 'Dennis Kiprotich', 'bike', 'KMEZ 471J', 'H-IND'], ['R-05', 'Mercy Achieng', 'bike', 'KMFA 612D', 'H-CBD'], ['R-06', 'Collins Mutua', 'bike', 'KMEY 905S', 'H-RYS'],
        ['R-07', 'Ibrahim Abdi', 'bike', 'KMFD 140K', 'H-IND'], ['R-08', 'Joyce Nduta', 'bike', 'KMFB 778P', 'H-RYS'], ['R-09', 'Peter Njoroge', 'van', 'KDB 812T', 'H-IND'], ['R-10', 'Samuel Kariuki', 'van', 'KDC 431M', 'H-WST'],
      ].map(([id, name, mode, plate, hub], i) => ({ id, name, mode, plate, branchId: hub, node: hub, phone: mk(482100 + i * 1137), online: i !== 7, auto: true, codCash: 0, jobs: [], rating: (4.5 + r() * 0.45).toFixed(1), joined: now - (200 + Math.floor(r() * 700)) * day })),
      parcels: [], trips: [], messages: [], remittances: [], payouts: [], invoices: [],
    };
    PC.DB.data = data; PC.buildEngine();

    // ---- history: 45 days of delivered parcels
    const accIds = data.accounts.map((a) => a.id); const areaIds = Object.keys(AREAS);
    for (let d = 45; d >= 1; d--) {
      const date = PC.startOfDay(now - d * day); const dow = new Date(date).getDay(); if (dow === 0) continue;
      const n = 9 + Math.floor(r() * 9) + (dow === 5 || dow === 6 ? 4 : 0);
      for (let i = 0; i < n; i++) {
        const acc = r() < 0.78 ? data.accounts[Math.floor(r() * accIds.length)] : null;
        const up = r() < 0.09; const to = up ? pick(PC.UPCOUNTRY) : pick(areaIds);
        const from = acc ? acc.area : pick(areaIds);
        const service = up ? 'upcountry' : r() < 0.22 ? 'express' : r() < 0.85 ? 'sameday' : 'nextday';
        const t0 = date + (8 + r() * 8) * 3600e3;
        const p = makeParcel({ r, pick, person, phone, acc, from, to, service, t0, cod: acc && r() < 0.42 ? Math.round((800 + r() * 9000) / 50) * 50 : 0 });
        // lifecycle
        const svcMin = data.rates.services[service].minutes; const late = r() < 0.07; const failFirst = r() < 0.05;
        const tPick = t0 + (20 + r() * 50) * 60e3, tHub = tPick + (25 + r() * 35) * 60e3, tTr = tHub + (15 + r() * 40) * 60e3;
        const total = (up ? (data.rates.upcountry[to].hours * 60) * (0.55 + r() * 0.4) : svcMin * (late ? 1.15 + r() * 0.4 : 0.35 + r() * 0.5)) * 60e3;
        const tDel = t0 + Math.max(total, (tTr - t0) + 40 * 60e3); const tOut = tDel - (25 + r() * 50) * 60e3;
        const pool1 = data.riders.filter((x) => x.branchId === PC.areaHub(p.from)); const rider = pick(pool1.length ? pool1 : data.riders);
        const pool2 = data.riders.filter((x) => x.branchId === PC.areaHub(to)); const drider = up ? null : pick(pool2.length ? pool2 : data.riders);
        p.pickupRiderId = rider.id; p.deliveryRiderId = drider ? drider.id : null;
        p.hubId = up ? to : PC.areaHub(to);
        ev(p, 'booked', t0, acc ? 'Booked via API by ' + acc.name : 'Booked at counter', PC.areaHub(p.from));
        ev(p, 'picked', tPick, 'Collected by ' + rider.name);
        ev(p, 'hub', tHub, 'Received at ' + PC.nodeName(PC.areaHub(p.from)));
        ev(p, 'transit', tTr, up ? 'Linehaul to ' + PC.nodeName(to) : 'Shuttle to ' + PC.nodeName(PC.areaHub(to)));
        if (failFirst && !up) { ev(p, 'out', tOut - 20 * 3600e3 > tTr ? tOut - 20 * 3600e3 : tOut - 3600e3, 'Out for delivery with ' + drider.name); ev(p, 'failed', tOut - 30 * 60e3, 'Recipient unreachable — rescheduled'); p.attempts = 2; }
        ev(p, 'out', tOut, up ? 'Out for delivery from ' + PC.nodeName(to) : 'Out for delivery with ' + drider.name);
        const otp = r() < 0.8;
        ev(p, 'delivered', tDel, 'Received by ' + p.receiver.name + (otp ? ' · OTP verified' : ' · signed'));
        p.status = 'delivered'; p.deliveredAt = tDel; p.onTime = tDel <= p.dueAt; p.updatedAt = tDel;
        p.pod = { receivedBy: p.receiver.name, otpOk: otp, signature: otp ? null : PC.fakeSignature(r), photo: null, t: tDel, by: drider ? drider.id : null };
        if (p.cod.amount) {
          const mp = r() < 0.72; p.cod.collected = true; p.cod.method = mp ? 'M-Pesa' : 'Cash'; p.cod.ref = mp ? mpesaRef(r) : ''; p.cod.at = tDel; p.cod.riderId = drider ? drider.id : null;
          p.cod.remitted = mp || d > 1; p.cod.paidOut = d > 7;
        }
        data.parcels.push(p);
      }
    }
    // remittances for cash COD (summarised per rider per day)
    const cashByRiderDay = {};
    data.parcels.filter((p) => p.cod.amount && p.cod.method === 'Cash' && p.cod.remitted).forEach((p) => { const k = p.cod.riderId + '|' + PC.startOfDay(p.cod.at); (cashByRiderDay[k] = cashByRiderDay[k] || []).push(p); });
    for (const [k, ps] of Object.entries(cashByRiderDay)) { const [rid, d0] = k.split('|'); const amt = ps.reduce((s, p) => s + p.cod.amount, 0); const rem = { id: PC.uid('rem'), riderId: rid, amount: amt, method: r() < 0.6 ? 'M-Pesa to paybill' : 'Cash at branch', ref: mpesaRef(r), t: Number(d0) + 19.5 * 3600e3, parcels: ps.map((p) => p.id), by: 'Grace Wambui' }; data.remittances.push(rem); ps.forEach((p) => (p.cod.remittanceId = rem.id)); }
    // merchant payouts (weekly) for paid-out COD
    data.accounts.forEach((a) => {
      const ps = data.parcels.filter((p) => p.accountId === a.id && p.cod.paidOut);
      const byWeek = {}; ps.forEach((p) => { const w = Math.floor((p.cod.at - PC.startOfDay(now - 50 * day)) / (7 * day)); (byWeek[w] = byWeek[w] || []).push(p); });
      for (const [w, list] of Object.entries(byWeek)) { const gross = list.reduce((s, p) => s + p.cod.amount, 0); const fees = list.reduce((s, p) => s + (p.price.lines.find((l) => l.key === 'cod') || { amount: 0 }).amount, 0); const po = { id: PC.uid('po'), accountId: a.id, gross, fees: 0, net: gross, count: list.length, method: 'M-Pesa B2B', ref: mpesaRef(r), t: PC.startOfDay(now - 50 * day) + (Number(w) + 1) * 7 * day + 10 * 3600e3, parcels: list.map((p) => p.id), note: `COD fees (${PC.kes(fees)}) are billed on the monthly invoice` }; data.payouts.push(po); list.forEach((p) => (p.cod.payoutId = po.id)); }
    });
    // invoices: previous month issued (some paid)
    const d0 = new Date(now); const prev = new Date(d0.getFullYear(), d0.getMonth() - 1, 1);
    data.accounts.forEach((a, i) => { const inv = PC.buildInvoice(a.id, prev.getFullYear(), prev.getMonth(), data); if (inv) { inv.status = i % 3 === 2 ? 'issued' : 'paid'; inv.issuedAt = new Date(d0.getFullYear(), d0.getMonth(), 2, 10).getTime(); if (inv.status === 'paid') { inv.paidAt = inv.issuedAt + (5 + i * 2) * day; inv.payRef = mpesaRef(r); } data.invoices.push(inv); } });

    // ---- today: live parcels in each stage (they move once the app runs)
    const live = [
      ['AC-ZURI', 'lavington', 'express', 'booked', 2500], ['AC-KIBA', 'gigiri', 'sameday', 'booked', 0], ['AC-UZUR', 'kasarani', 'sameday', 'booked', 4200], [null, 'karen', 'sameday', 'booked', 0],
      ['AC-TECH', 'syokimau', 'express', 'picked', 6800], ['AC-AFYA', 'langata', 'express', 'picked', 0],
      ['AC-JIKO', 'ruaka', 'sameday', 'hub', 18500], ['AC-SHAM', 'westlands', 'sameday', 'hub', 1950], ['AC-ZURI', 'embakasi', 'sameday', 'hub', 3100],
      ['AC-KIBA', 'NKR', 'upcountry', 'transit', 0], ['AC-TECH', 'MSA', 'upcountry', 'transit', 12400],
      ['AC-UZUR', 'parklands', 'sameday', 'ready', 5600], ['AC-SHAM', 'kilimani', 'express', 'ready', 2300], ['AC-AFYA', 'southc', 'sameday', 'ready', 0], ['AC-ZURI', 'roysambu', 'sameday', 'ready', 2750],
      ['AC-JIKO', 'kitengela', 'sameday', 'failed', 24500],
      ['AC-KIBA', 'upperhill', 'sameday', 'delivered', 0], ['AC-ZURI', 'kileleshwa', 'express', 'delivered', 3400], ['AC-UZUR', 'donholm', 'sameday', 'delivered', 6100], ['AC-TECH', 'rongai', 'sameday', 'delivered', 9900],
    ];
    const base = now - 4 * 3600e3;
    live.forEach(([accId, to, service, stage, cod], i) => {
      const acc = data.accounts.find((a) => a.id === accId) || null;
      const t0 = Math.min(now - 10 * 60e3, base + i * 9 * 60e3);
      const p = makeParcel({ r, pick, person, phone, acc, from: acc ? acc.area : 'kilimani', to, service, t0, cod });
      ev(p, 'booked', t0, acc ? 'Booked via API by ' + acc.name : 'Booked at counter', PC.areaHub(p.from));
      const fromHub = PC.areaHub(p.from); const toHub = PC.isUp(to) ? to : PC.areaHub(to);
      const pr = data.riders.find((x) => x.branchId === fromHub) || data.riders[0];
      if (stage !== 'booked') { ev(p, 'picked', t0 + 25 * 60e3, 'Collected by ' + pr.name); p.pickupRiderId = pr.id; ev(p, 'hub', Math.min(now - 60e3, t0 + 55 * 60e3), 'Received at ' + PC.nodeName(fromHub)); p.hubId = fromHub; p.status = 'hub'; }
      if (stage === 'picked') { p.events.splice(-1, 1); p.status = 'picked'; p.hubId = null; p.events[p.events.length - 1].t = now - 6 * 60e3; }
      if (['transit', 'ready', 'failed', 'delivered'].includes(stage)) { ev(p, 'transit', Math.min(now - 30e3, t0 + 70 * 60e3), PC.isUp(to) ? 'Linehaul to ' + PC.nodeName(to) : fromHub === toHub ? 'Sorted for delivery route' : 'Shuttle to ' + PC.nodeName(toHub)); p.status = 'transit'; }
      if (['ready', 'failed', 'delivered'].includes(stage)) { p.hubId = toHub; p.ready = true; p.readyAt = now - 90e3; if (fromHub !== toHub) p.events.push({ s: 'transit', t: Math.min(now - 20e3, t0 + 100 * 60e3), note: 'Arrived at ' + PC.nodeName(toHub), at: toHub }); }
      const dr = data.riders.find((x) => x.branchId === toHub && x.online) || data.riders[0];
      if (stage === 'failed') { ev(p, 'out', now - 70 * 60e3, 'Out for delivery with ' + dr.name); ev(p, 'failed', now - 35 * 60e3, 'Recipient unreachable — phone off'); p.status = 'failed'; p.ready = false; p.attempts = 1; p.failReason = 'Recipient unreachable'; p.deliveryRiderId = dr.id; }
      if (stage === 'delivered') { ev(p, 'out', now - 80 * 60e3, 'Out for delivery with ' + dr.name); const tD = now - (12 + i) * 60e3; ev(p, 'delivered', tD, 'Received by ' + p.receiver.name + ' · OTP verified'); p.status = 'delivered'; p.ready = false; p.deliveredAt = tD; p.onTime = tD <= p.dueAt; p.deliveryRiderId = dr.id; p.pod = { receivedBy: p.receiver.name, otpOk: true, signature: PC.fakeSignature(r), photo: null, t: tD, by: dr.id }; if (cod) { const mp = i % 2 === 0; p.cod.collected = true; p.cod.method = mp ? 'M-Pesa' : 'Cash'; p.cod.ref = mp ? mpesaRef(r) : ''; p.cod.at = tD; p.cod.riderId = dr.id; p.cod.remitted = mp; if (!mp) dr.codCash += cod; } }
      p.updatedAt = p.events[p.events.length - 1].t; p.live = stage;
      data.parcels.push(p);
    });
    data.parcels.sort((a, b) => b.createdAt - a.createdAt);
    // seed a few messages from today
    data.parcels.filter((p) => PC.isToday(p.createdAt)).slice(0, 12).forEach((p) => { PC.notify(p, 'booked', data, p.createdAt); if (p.status === 'delivered') { PC.notify(p, 'out', data, p.deliveredAt - 30 * 60e3); PC.notify(p, 'delivered', data, p.deliveredAt); } });
    return data;

    function makeParcel({ r, person, phone, acc, from, to, service, t0, cod }) {
      const weight = Math.round((0.3 + r() * (r() < 0.15 ? 18 : 4.5)) * 10) / 10; const big = weight > 5;
      const dims = big ? { l: 60, w: 40, h: 40 } : r() < 0.5 ? { l: 30, w: 20, h: 10 } : { l: 40, w: 30, h: 20 };
      const declared = r() < 0.3 ? Math.round((2000 + r() * 40000) / 100) * 100 : 0;
      const sender = acc ? { name: acc.name, contact: acc.contact, phone: acc.phone, area: acc.area, address: acc.street } : { name: person(), phone: phone(), area: from, address: pick(STREETS[from]) };
      const receiver = { name: person(), phone: phone(), area: to, address: PC.isUp(to) ? 'Collect at ' + PC.nodeName(to) + ' or deliver in town' : pick(STREETS[to]) + ', ' + ['Apt ', 'House ', 'Shop ', 'Office '][Math.floor(r() * 4)] + (1 + Math.floor(r() * 40)) };
      const price = PC.quote({ from: sender.area, to, parcel: { weightKg: weight, dims, pieces: 1 }, service, codAmount: cod, declaredValue: declared, insure: declared > 0, discountPct: acc ? acc.discountPct : 0 }, t0);
      data.seq++;
      const p = {
        id: PC.uid('p'), waybill: PC.makeWaybill(data.seq, t0), createdAt: t0, updatedAt: t0, accountId: acc ? acc.id : null, sender, receiver, from: sender.area, to,
        weightKg: weight, dims, pieces: 1, contents: pick(CONTENTS), service, fragile: r() < 0.1, declaredValue: declared, insured: declared > 0,
        cod: { amount: cod || 0, collected: false, method: '', ref: '', remitted: false, paidOut: false }, price, payment: acc ? 'account' : cod ? 'mpesa' : 'mpesa', paidRef: acc ? '' : mpesaRef(r),
        status: 'booked', events: [], otp: String(1000 + Math.floor(r() * 9000)), dueAt: t0 + data.rates.services[service].minutes * 60e3 * (PC.isUp(to) ? data.rates.upcountry[to].hours / 24 : 1), attempts: 0,
      };
      return p;
    }
    function ev(p, s, t, note, at) { p.events.push({ s, t, note, at: at || null }); p.status = s; }
  };

  function mpesaRef(r) { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'S'; for (let i = 0; i < 9; i++) s += c[Math.floor(r() * c.length)]; return s; }
  PC.mpesaRef = () => mpesaRef(Math.random);
  PC.makeWaybill = (seq, t) => { const d = new Date(t || Date.now()); const core = String(d.getFullYear()).slice(2) + PC.pad(d.getMonth() + 1) + String(seq).padStart(5, '0'); let s = 0; for (const ch of core) s = (s * 3 + Number(ch)) % 10; return 'KSC' + core + s; };
  PC.fakeSignature = (r = Math.random) => { let x = 10, y = 60 + r() * 20, d = `M${x} ${y.toFixed(0)}`; for (let i = 0; i < 9; i++) { x += 18 + r() * 14; const cy = 20 + r() * 70; y = 40 + r() * 50; d += ` Q${(x - 10).toFixed(0)} ${cy.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`; } return d; };

  /* ---------- invoices ---------- */
  PC.buildInvoice = function (accountId, year, month, data = PC.DB.data) {
    const from = new Date(year, month, 1).getTime(), to = new Date(year, month + 1, 1).getTime();
    const ps = data.parcels.filter((p) => p.accountId === accountId && p.payment === 'account' && p.status === 'delivered' && p.deliveredAt >= from && p.deliveredAt < to && !p.invoiceId);
    if (!ps.length) return null;
    const lines = ps.map((p) => ({ parcelId: p.id, waybill: p.waybill, date: p.deliveredAt, to: PC.areaName(p.to), service: data.rates.services[p.service].name, amount: p.price.subtotal }));
    const subtotal = lines.reduce((s, l) => s + l.amount, 0); const vat = Math.round((subtotal * data.rates.vatPct) / 100);
    const n = data.invoices.length + 1;
    const inv = { id: PC.uid('inv'), no: `INV-${year}${PC.pad(month + 1)}-${String(n).padStart(3, '0')}`, accountId, period: `${year}-${PC.pad(month + 1)}`, lines, subtotal, vat, total: subtotal + vat, status: 'draft', createdAt: Date.now(), etims: 'KRA eTIMS CU 0040' + String(812000 + n * 37) };
    ps.forEach((p) => (p.invoiceId = inv.id));
    return inv;
  };

  /* ---------- notifications (simulated SMS / WhatsApp) ---------- */
  PC.notify = function (p, kind, data = PC.DB.data, t = Date.now(), extra = {}) {
    const tpl = data.templates[kind]; if (!tpl || !tpl.on) return;
    const acc = p.accountId ? data.accounts.find((a) => a.id === p.accountId) : null;
    const channel = acc ? acc.channel : data.settings.channel;
    const rider = data.riders.find((x) => x.id === (p.deliveryRiderId || p.pickupRiderId));
    const link = 'kasi.co.ke/t/' + p.waybill;
    const map = { receiver: p.receiver.name.split(' ')[0], sender: p.sender.name, waybill: p.waybill, link, rider: rider ? rider.name.split(' ')[0] : 'our rider', riderPhone: rider ? PC.phoneFmt(rider.phone) : '', otp: p.otp, area: PC.areaName(p.to), time: PC.fmtTime(t), proof: p.pod ? (p.pod.otpOk ? 'OTP verified' : 'signature') + (p.pod.photo ? ' + photo' : '') : '', reason: p.failReason || extra.reason || 'recipient unavailable', cod: p.cod.amount ? ` Amount to pay: ${PC.kes(p.cod.amount)} (M-Pesa Till ${data.tenant.till} or cash).` : '', codAmount: PC.kes(p.cod.amount), codMethod: p.cod.method || 'M-Pesa' };
    const text = tpl.text.replace(/\{(\w+)\}/g, (_, k) => (map[k] != null ? map[k] : ''));
    const to = tpl.to === 'sender' ? (acc ? acc.phone : p.sender.phone) : p.receiver.phone;
    const toName = tpl.to === 'sender' ? p.sender.name : p.receiver.name;
    data.messages.unshift({ id: PC.uid('msg'), t, channel, to, toName, parcelId: p.id, waybill: p.waybill, kind, text, status: 'delivered' });
    if (data.messages.length > 600) data.messages.length = 600;
  };
})();
