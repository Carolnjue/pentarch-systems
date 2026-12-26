/*
 * Shared demo data and store for the Sheejec Ventures demos.
 * Pentarch FarmGate by Pentarch Systems. Everything lives in localStorage under one key, so an
 * order placed in the shop shows up in the back office on the same site. Sample data is
 * removable: Settings > Reset demo data, or SJ.reset().
 */
(function () {
  'use strict';
  const KEY = 'sj.farmgate.v2';
  const DAY = 864e5;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const iso = (d) => new Date(d).toISOString();
  const ago = (days, h) => { const d = today(); d.setTime(d.getTime() - days * DAY); if (h != null) d.setHours(h); return d; };
  const ymd = (d) => { d = new Date(d); return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };

  const CONFIG = {
    brand: 'Sheejec Ventures', workingName: true,
    line: 'Vegetables grown with solar-powered drip irrigation',
    phone: '0712 936 685', phoneIntl: '+254712936685', whatsapp: '254712936685',
    email: 'support@dynamiccloudgroup.com', // placeholder address until the domain is registered
    collection: 'Genesis House, Utawala, Nairobi',
    farmLocation: 'Farm location to be confirmed', // left editable on purpose
    hours: 'Mon–Sat, 7am–6pm',
  };

  const CATS = [
    { id: 'leafy', name: 'Leafy greens', blurb: 'Cut in the morning, in the cold room by noon' },
    { id: 'fruiting', name: 'Tomatoes, peppers and cucumbers', blurb: 'Greenhouse grown, picked firm-ripe' },
    { id: 'beans', name: 'Beans and peas', blurb: 'Export-grade, hand-graded' },
    { id: 'roots', name: 'Roots, bulbs and avocados', blurb: 'Keepers for the pantry' },
    { id: 'herbs', name: 'Herbs', blurb: 'For the sufuria and the salad' },
  ];

  // price: retail KES per unit. ws: wholesale KES per kg (tier 1). exp: export FCA USD per kg.
  const PRODUCTS = [
    { id: 'sukuma', name: 'Sukuma wiki', alt: 'Collard greens / kale', cat: 'leafy', unit: 'Bunch, about 350 g', kgPerUnit: 0.35, price: 60, ws: 140, exp: null, crop: 'sukuma', img: 'p-sukuma.webp', grown: 'Net-house, drip line 3', code: 'SUK', note: 'Tender leaves, stems trimmed.' },
    { id: 'spinach', name: 'Spinach', alt: 'Swiss chard type', cat: 'leafy', unit: 'Bunch, about 400 g', kgPerUnit: 0.4, price: 70, ws: 150, exp: null, crop: 'spinach', img: 'p-spinach.webp', grown: 'Net-house, drip line 4', code: 'SPN', note: 'Washed once in borehole water, spun dry.' },
    { id: 'cabbage', name: 'Cabbage', alt: 'Gloria F1', cat: 'leafy', unit: 'Head, 1.2–1.6 kg', kgPerUnit: 1.4, price: 95, ws: 55, exp: 0.9, crop: 'cabbage', img: 'p-cabbage.webp', grown: 'Open field, solar drip', code: 'CAB', note: 'Tight heads that keep for weeks in the fridge.' },
    { id: 'tomato', name: 'Tomatoes', alt: 'Greenhouse, firm-ripe', cat: 'fruiting', unit: '1 kg', kgPerUnit: 1, price: 160, ws: 120, exp: null, crop: 'tomato', img: 'p-tomato.webp', grown: 'Greenhouse 1, drip fertigation', code: 'TOM', note: 'Picked at breaker to pink stage. Keep out of the fridge.' },
    { id: 'capsicum', name: 'Capsicum, mixed colours', alt: 'Red, yellow and green', cat: 'fruiting', unit: '500 g', kgPerUnit: 0.5, price: 220, ws: 320, exp: 2.6, crop: 'capsicum', img: 'p-capsicum.webp', grown: 'Greenhouse 2', code: 'CAP', note: 'Thick-walled, glossy, export size.' },
    { id: 'cucumber', name: 'Cucumbers', alt: 'English type', cat: 'fruiting', unit: '1 kg, 3–4 pieces', kgPerUnit: 1, price: 120, ws: 85, exp: 1.4, crop: 'cucumber', img: 'p-cucumber.webp', grown: 'Greenhouse 2, trellised', code: 'CUC', note: 'Crisp, thin-skinned, no bitterness.' },
    { id: 'courgette', name: 'Courgettes', alt: 'Zucchini', cat: 'fruiting', unit: '1 kg', kgPerUnit: 1, price: 180, ws: 130, exp: 1.9, crop: 'courgette', img: 'p-courgette.webp', grown: 'Open field, mulched', code: 'CRG', note: 'Picked at 15–20 cm, before the seeds harden.' },
    { id: 'beans', name: 'French beans', alt: 'Fine, export grade', cat: 'beans', unit: '500 g', kgPerUnit: 0.5, price: 180, ws: 260, exp: 3.4, crop: 'beans', img: 'p-beans.webp', grown: 'Open field, solar drip', code: 'FBN', note: 'Fine grade, 6–8 mm, string-free.' },
    { id: 'snowpeas', name: 'Snow peas', alt: 'Mangetout', cat: 'beans', unit: '250 g', kgPerUnit: 0.25, price: 160, ws: 420, exp: 4.1, crop: 'snowpeas', img: 'p-snowpeas.webp', grown: 'Net-house, trellised', code: 'SNP', note: 'Flat, bright pods. Eat raw or flash-fried.' },
    { id: 'carrots', name: 'Carrots', alt: 'Nantes type', cat: 'roots', unit: '1 kg', kgPerUnit: 1, price: 140, ws: 95, exp: 1.1, crop: 'carrots', img: 'p-carrots.webp', grown: 'Open field, raised beds', code: 'CRT', note: 'Sweet, washed, tops removed for keeping.' },
    { id: 'onion', name: 'Red onions', alt: 'Red Creole', cat: 'roots', unit: '1 kg', kgPerUnit: 1, price: 150, ws: 110, exp: 0.95, crop: 'onion', img: 'p-onion.webp', grown: 'Open field, sun-cured', code: 'ONR', note: 'Cured for two weeks so they store well.' },
    { id: 'avocado', name: 'Hass avocados', alt: 'Ready in 3–5 days', cat: 'roots', unit: 'Pack of 4', kgPerUnit: 0.9, price: 200, ws: 150, exp: 1.6, crop: 'avocado', img: 'p-avocado.webp', grown: 'Orchard block, partner grower', code: 'AVH', note: 'Dry-matter tested before picking.' },
    { id: 'coriander', name: 'Coriander (dhania)', alt: 'Fresh bunch', cat: 'herbs', unit: 'Bunch, about 100 g', kgPerUnit: 0.1, price: 40, ws: 320, exp: null, crop: 'coriander', img: 'p-coriander.webp', grown: 'Net-house, drip line 1', code: 'COR', note: 'Roots on, so it lasts longer in a glass of water.' },
  ];

  const BOXES = [
    { id: 'box-s', name: 'Small box', who: 'For one or two', meals: '6–8 meals', kg: 4, price: 1450, items: ['sukuma', 'spinach', 'tomato', 'carrots', 'onion', 'coriander', 'cucumber'] },
    { id: 'box-m', name: 'Medium box', who: 'For three or four', meals: '10–14 meals', kg: 7, price: 2350, items: ['sukuma', 'spinach', 'cabbage', 'tomato', 'carrots', 'onion', 'capsicum', 'cucumber', 'beans', 'coriander'] },
    { id: 'box-l', name: 'Large box', who: 'For five or more, or a shared house', meals: '16–20 meals', kg: 11, price: 3450, items: ['sukuma', 'spinach', 'cabbage', 'tomato', 'carrots', 'onion', 'capsicum', 'cucumber', 'beans', 'courgette', 'avocado', 'coriander'] },
  ];

  const ZONES = [
    { id: 'col', name: 'Collect from Utawala', fee: 0, areas: 'Genesis House, Utawala' },
    { id: 'a', name: 'Zone A', fee: 250, areas: 'Westlands, Kilimani, Kileleshwa, Lavington, Parklands, Upper Hill' },
    { id: 'b', name: 'Zone B', fee: 300, areas: 'Karen, Runda, Gigiri, Lang\u2019ata, South B, South C, Embakasi' },
    { id: 'c', name: 'Zone C', fee: 400, areas: 'Syokimau, Kitengela, Ruaka, Rongai, Ruiru, Kasarani' },
  ];
  const FREE_DELIVERY_OVER = 4000;
  const MIN_DELIVERY_ORDER = 1000; // collection has no minimum
  const SLOTS = ['8am–11am', '11am–2pm', '2pm–5pm'];
  const DELIVERY_DAYS = [2, 5]; // Tuesday, Friday

  const LANES = [
    { id: 'europe', name: 'Europe and the UK', moqKg: 500, mode: 'Air from JKIA (FCA/CPT); sea reefer from Mombasa for avocados, onions and cabbage (FOB/CIF)', currency: 'EUR', ports: 'Amsterdam, Liège, London, Frankfurt' },
    { id: 'gulf', name: 'Middle East', moqKg: 300, mode: 'Air from JKIA, daily freighters to Dubai, Doha and Riyadh; sea to Jebel Ali for hardy crops', currency: 'AED', ports: 'Dubai, Sharjah, Doha, Riyadh, Muscat' },
    { id: 'asia', name: 'Asia', moqKg: 500, mode: 'Air via Mumbai or Haikou; sea reefer for onions and avocados', currency: 'USD', ports: 'Mumbai, Singapore, Guangzhou' },
  ];

  const INCOTERMS = [
    { id: 'FCA', name: 'FCA JKIA', desc: 'We deliver, cleared for export, to your forwarder at JKIA. The right term for air freight.', freight: false },
    { id: 'CPT', name: 'CPT destination airport', desc: 'We pay air freight to your airport. Risk passes to you at JKIA.', freight: true, mode: 'air' },
    { id: 'FOB', name: 'FOB Mombasa', desc: 'Loaded on the vessel at Mombasa. Sea freight only.', freight: false, sea: true },
    { id: 'CIF', name: 'CIF destination port', desc: 'We pay sea freight and insurance to your port. Sea freight only.', freight: true, mode: 'sea' },
  ];

  const FX = { KES: 1, USD: 129.4, EUR: 151.2, AED: 35.2, GBP: 174.6 };
  const SYM = { KES: 'KES ', USD: 'US$', EUR: '€', AED: 'AED ', GBP: '£' };

  // ---------- seed ----------
  function seedBatches() {
    const out = [];
    const sprays = {
      leafy: [{ p: 'Neem oil (botanical insecticide)', phi: 0 }, { p: 'Bacillus thuringiensis (biological)', phi: 0 }],
      fruiting: [{ p: 'Trichoderma (biological soil treatment)', phi: 0 }, { p: 'Copper hydroxide (fungicide)', phi: 3 }],
      beans: [{ p: 'Neem oil (botanical insecticide)', phi: 0 }, { p: 'Sulphur 80 WG (fungicide)', phi: 3 }],
      roots: [{ p: 'Neem oil (botanical insecticide)', phi: 0 }],
      herbs: [{ p: 'None applied this cycle', phi: 0 }],
    };
    PRODUCTS.forEach((p, i) => {
      for (let k = 0; k < 2; k++) {
        const h = ago(k === 0 ? (i % 3) : 3 + (i % 4), 6 + (i % 3));
        const planted = ago((k === 0 ? (i % 3) : 3 + (i % 4)) + 55 + (i * 7) % 40);
        const code = 'SJ-' + ymd(h) + '-' + p.code;
        const sp = (sprays[p.cat] || sprays.leafy).map((s, j) => ({ product: s.p, date: iso(new Date(h.getTime() - (9 + j * 6) * DAY)), phiDays: s.phi }));
        out.push({
          code, product: p.id, plot: p.grown.split(',')[0] + ', bed ' + (1 + (i * 3 + k) % 12),
          planted: iso(planted), harvested: iso(h), sprays: sp,
          waterL: 1800 + (i * 431) % 2600, solarKWh: Math.round((38 + (i * 17) % 60) * 10) / 10,
          kgHarvested: 80 + (i * 37) % 260, gradeA: 0.78 + ((i * 7) % 15) / 100,
          coldIn: iso(new Date(h.getTime() + 5 * 3600e3)), roomTemp: roomTempFor(p.crop),
          status: k === 0 ? 'in stock' : 'sold',
        });
      }
    });
    return out;
  }

  const NAMES = [
    ['Wanjiru Kamau', '07•• ••• 905', 'Kilimani', 'a'], ['Otieno Ouma', '07•• ••• 117', 'Karen', 'b'], ['Achieng Odhiambo', '07•• ••• 820', 'Syokimau', 'c'],
    ['Mutua Musyoka', '07•• ••• 263', 'Westlands', 'a'], ['Njeri Mwangi', '07•• ••• 377', 'Lavington', 'a'], ['Kiprono Kirui', '07•• ••• 041', 'Runda', 'b'],
    ['Amina Hassan', '07•• ••• 508', 'Parklands', 'a'], ['Wafula Barasa', '07•• ••• 632', 'Ruaka', 'c'], ['Chebet Langat', '07•• ••• 284', 'South C', 'b'],
    ['Kamande Githinji', '07•• ••• 935', 'Kileleshwa', 'a'],
  ];
  const BIZ = [
    { name: 'Mvule Gardens Hotel', kind: 'Hotel', contact: 'Grace Wambui (Head chef)', phone: '07•• ••• 093', area: 'Westlands', terms: 30, tier: 2 },
    { name: 'Kilimani Bistro', kind: 'Restaurant', contact: 'Brian Ochieng', phone: '07•• ••• 461', area: 'Kilimani', terms: 14, tier: 1 },
    { name: 'Baraka Mart Syokimau', kind: 'Supermarket', contact: 'Peter Mutiso (Fresh buyer)', phone: '07•• ••• 302', area: 'Syokimau', terms: 30, tier: 3 },
    { name: 'Riverside Prep School kitchen', kind: 'School', contact: 'Esther Nduta (Bursar)', phone: '07•• ••• 718', area: 'Lavington', terms: 30, tier: 2 },
  ];
  const EXP = [
    { name: 'Van Leeuwen Fresh Imports BV', country: 'Netherlands', city: 'Rotterdam', dest: 'AMS', contact: 'Sanne de Vries', email: 'sanne@vanleeuwen-demo.nl', currency: 'EUR' },
    { name: 'Al Waha Fresh Trading LLC', country: 'United Arab Emirates', city: 'Dubai', dest: 'DXB', contact: 'Omar Haddad', email: 'omar@alwaha-demo.ae', currency: 'AED' },
    { name: 'Greenline Produce Pte Ltd', country: 'Singapore', city: 'Singapore', dest: 'SIN', contact: 'Mei Lin Tan', email: 'meilin@greenline-demo.sg', currency: 'USD' },
  ];

  function lineOf(id, qty) { const p = PRODUCTS.find((x) => x.id === id) || BOXES.find((x) => x.id === id); return { id, name: p.name, qty, unit: p.unit || p.who, price: p.price }; }

  function seed() {
    const customers = NAMES.map((n, i) => ({ id: 'C' + (1001 + i), type: 'retail', name: n[0], phone: n[1], area: n[2], zone: n[3], email: n[0].split(' ')[0].toLowerCase() + '@example.co.ke', since: iso(ago(30 + i * 11)), sample: true }))
      .concat(BIZ.map((b, i) => Object.assign({ id: 'B' + (201 + i), type: 'b2b', since: iso(ago(90 + i * 20)), sample: true }, b)))
      .concat(EXP.map((e, i) => Object.assign({ id: 'E' + (301 + i), type: 'export', since: iso(ago(40 + i * 15)), sample: true }, e)));
    const orders = []; let n = 2401;
    const stages = ['new', 'confirmed', 'picking', 'packed', 'dispatched', 'delivered'];
    // retail
    for (let i = 0; i < 14; i++) {
      const c = customers[i % 10];
      const lines = i % 3 === 0 ? [lineOf(['box-s', 'box-m', 'box-l'][i % 3], 1)] : [lineOf(PRODUCTS[i % 13].id, 2), lineOf(PRODUCTS[(i + 4) % 13].id, 1), lineOf(PRODUCTS[(i + 7) % 13].id, 3)];
      const sub = lines.reduce((s, l) => s + l.qty * l.price, 0);
      const zone = ZONES.find((z) => z.id === c.zone);
      const fee = sub >= FREE_DELIVERY_OVER ? 0 : zone.fee;
      // delivered orders sit on past Tuesdays and Fridays, open ones on the next two delivery days
      const past = (() => { const d = today(); let k = 0; while (k < 2 + (i % 2)) { d.setDate(d.getDate() - 1); if (DELIVERY_DAYS.includes(d.getDay())) k++; } return d; })();
      const nx = nextDeliveryDays(2); const slotDate = i < 5 ? past : (nx[i < 10 ? 0 : 1] || nx[0]).date;
      const dayOff = Math.round((today() - slotDate) / DAY);
      orders.push({ id: 'SJ-' + (n++), channel: 'local', customerId: c.id, customer: c.name, phone: c.phone, area: c.area, zone: c.zone,
        lines, subtotal: sub, delivery: fee, total: sub + fee, currency: 'KES', pay: { method: 'M-Pesa', status: 'paid', ref: 'SL' + (7000000 + i * 37171).toString(36).toUpperCase().slice(0, 8) },
        slot: { date: iso(slotDate), window: SLOTS[i % 3] }, stage: i < 5 ? 'delivered' : stages[i % 5], created: iso(ago(Math.max(0, dayOff) + 1 + (i % 2), 9 + i % 8)), sample: true });
    }
    // b2b
    BIZ.forEach((b, i) => {
      const lines = [['tomato', 25], ['sukuma', 30], ['capsicum', 8], ['cucumber', 12], ['coriander', 4], ['carrots', 20], ['onion', 25]].slice(i, i + 4).map(([id, kg]) => ({ id, name: PRODUCTS.find((p) => p.id === id).name, qty: kg, unit: 'kg', price: Math.round(PRODUCTS.find((p) => p.id === id).ws * [1, 0.95, 0.9][b.tier - 1]) }));
      const sub = lines.reduce((s, l) => s + l.qty * l.price, 0);
      orders.push({ id: 'SJ-' + (n++), channel: 'b2b', customerId: 'B' + (201 + i), customer: b.name, phone: b.phone, area: b.area, lines, subtotal: sub, delivery: 0, total: sub, currency: 'KES',
        pay: { method: 'Invoice, ' + b.terms + ' days', status: i === 2 ? 'overdue' : 'on account' }, standing: i % 2 === 0 ? 'Every Tuesday' : null,
        slot: { date: iso(nextWorkDays(2)[i % 2]), window: '6am–8am (receiving dock)' }, stage: ['confirmed', 'picking', 'new', 'packed'][i], created: iso(ago(1 + i, 10)), po: 'PO-' + (5520 + i * 13), sample: true });
    });
    // export
    // Export: one past air shipment delivered, one in the air now, one quoted, one confirmed with papers in progress.
    const ex = [
      { id: 'SJX-100', c: 0, lines: [['beans', 600], ['snowpeas', 300]], inc: 'CPT', stage: 'delivered', dest: 'AMS', cur: 'EUR', created: 24, ship: -12, start: 13 },
      { id: 'SJX-101', c: 0, lines: [['beans', 800], ['snowpeas', 400]], inc: 'CPT', stage: 'shipped', dest: 'AMS', cur: 'EUR', created: 6, ship: 1, startH: 9.5 },
      { id: 'SJX-102', c: 1, lines: [['cabbage', 1200], ['carrots', 800], ['capsicum', 300]], inc: 'FCA', stage: 'quoted', dest: 'DXB', cur: 'AED', created: 3, ship: 9 },
      { id: 'SJX-103', c: 2, lines: [['onion', 16000]], inc: 'CIF', stage: 'confirmed', dest: 'SIN', cur: 'USD', created: 5, ship: 14 },
    ];
    const docs = {}; const shipments = []; let shpN = 501;
    ex.forEach((e, i) => {
      const lines = e.lines.map(([id, kg]) => { const p = PRODUCTS.find((x) => x.id === id); return { id, name: p.name, qty: kg, unit: 'kg', priceUSD: p.exp }; });
      const subUSD = lines.reduce((s, l) => s + l.qty * l.priceUSD, 0);
      const o = { id: e.id, channel: 'export', customerId: 'E' + (301 + e.c), customer: EXP[e.c].name, contact: EXP[e.c].contact, email: EXP[e.c].email, area: EXP[e.c].city + ', ' + EXP[e.c].country, dest: e.dest,
        lines, incoterm: e.inc, currency: e.cur, subtotalUSD: subUSD, freightUSD: 0, totalUSD: subUSD, total: Math.round(subUSD * FX.USD), stage: e.stage, proforma: 'PF-' + new Date().getFullYear() + '-' + String(90 + i).padStart(4, '0'),
        ship: { by: iso(ago(-e.ship)) }, created: iso(ago(e.created, 11)), pay: { method: '50% advance, balance against documents', status: e.stage === 'delivered' ? 'paid' : e.stage === 'shipped' ? 'advance received' : 'pending' }, sample: true };
      // freight priced by the engine for CPT and CIF
      const FL = window.FarmLogistics;
      if (FL && (e.inc === 'CPT' || e.inc === 'CIF')) {
        const kg = e.lines.reduce((s, l) => s + l[1], 0);
        const r = FL.analyse({ destination: e.dest, weightKg: kg, crops: lines.map((l) => ({ id: PRODUCTS.find((p) => p.id === l.id).crop, kg: l.qty })) });
        const opt = e.inc === 'CPT' ? r.options.find((x) => x.mode === 'air') : r.options.filter((x) => x.mode === 'sea' || x.mode === 'rail_sea').sort((a, b) => a.costKES - b.costKES)[0];
        const fr = opt.legs.filter((l) => (e.inc === 'CPT' ? l.mode === 'air' : ['sea', 'rail', 'port'].includes(l.mode))).reduce((s, l) => s + l.costKES, 0) / FX.USD;
        o.freightUSD = Math.round(fr); o.totalUSD = Math.round(subUSD + fr + 60); o.total = Math.round(o.totalUSD * FX.USD);
        if (e.start != null || e.startH != null) {
          const start = e.startH != null ? new Date(Date.now() - e.startH * 3600e3) : (() => { const d = ago(e.start); d.setHours(5, 30, 0, 0); return d; })();
          shipments.push(makeShipment(opt, r, e.id, start.toISOString(), 'SHP-' + (shpN++)));
          o.shipment = 'SHP-' + (shpN - 1);
        }
      }
      if (e.stage === 'delivered' || e.stage === 'shipped') docs[e.id] = { licence: true, phi: true, mrl: true, phyto: 'KEPHIS/PC/' + new Date().getFullYear() + '/' + (48190 + i * 27), origin: true, invoice: true, packing: true, awb: true, prenotify: true, gap: false };
      if (e.stage === 'confirmed') docs[e.id] = { licence: true, phi: true, mrl: false, origin: false };
      orders.push(o);
    });
    const subs = [
      { id: 'S-301', customerId: 'C1001', customer: 'Wanjiru Kamau', box: 'box-m', freq: 'weekly', day: 2, slot: SLOTS[0], zone: 'a', status: 'active', skip: [], dislikes: ['courgette'], since: iso(ago(60)), sample: true },
      { id: 'S-302', customerId: 'C1005', customer: 'Njeri Mwangi', box: 'box-s', freq: 'fortnightly', day: 5, slot: SLOTS[1], zone: 'a', status: 'active', skip: [], dislikes: [], since: iso(ago(34)), sample: true },
      { id: 'S-303', customerId: 'C1006', customer: 'Kiprono Kirui', box: 'box-l', freq: 'weekly', day: 5, slot: SLOTS[2], zone: 'b', status: 'paused', skip: [], dislikes: ['onion'], since: iso(ago(80)), sample: true },
    ];
    const batches = seedBatches();
    // harvest plan: next 14 days, expected kg per crop
    const harvest = [];
    PRODUCTS.forEach((p, i) => { for (let d = 0; d < 14; d++) if ((d + i) % 3 !== 1) harvest.push({ date: iso(ago(-d)), product: p.id, kg: 20 + ((i * 13 + d * 7) % 70) * (p.id === 'onion' ? 4 : 1) }); });
    return {
      v: 2, created: iso(new Date()), config: Object.assign({}, CONFIG), fx: Object.assign({}, FX),
      customers, orders, subs, batches, harvest, invoices: [], bookings: [],
      enquiries: [
        { id: 'ENQ-S1', kind: 'Trade account', name: 'Savannah Grill, Kilimani', contact: 'Kevin Otieno', phone: '07•• ••• 384', detail: 'Restaurant, 80 kg a week, Kilimani', created: iso(ago(1, 15)), status: 'new', sample: true },
        { id: 'ENQ-S2', kind: 'Site assessment', name: 'Mary Wambui', phone: '07•• ••• 776', detail: 'Quarter to half an acre, Borehole, Kiambu', created: iso(ago(2, 11)), status: 'contacted', sample: true },
      ],
      assessments: [{ id: 'SA-100', name: 'Mary Wambui', phone: '07•• ••• 776', county: 'Kiambu', town: 'Limuru', land: 'Quarter to half an acre', water: 'Borehole', power: 'None', budget: 'KES 300,000 to 1 million', crops: 'Tomatoes, capsicum', date: iso(ago(-4)), created: iso(ago(2, 11)), status: 'contacted', sample: true }],
      cart: [], rateOverrides: {}, docs, shipments, seq: { order: n, exp: 104, inv: 1001, shp: shpN },
    };
  }

  // A tracked shipment from an analyser option (shared by the back office and the buyer portal).
  // Carriers and forwarders offered at dispatch. Bookings are simulated in the demo.
  const CARRIERS = { air: ['Air forwarder at JKIA', 'Airline direct booking'], sea: ['Sea forwarder, Mombasa', 'Shipping line direct booking'], road: ['Reefer haulier', 'Own reefer truck'] };
  function mainLeg(legs) { return legs.find((l) => l.mode === 'air' || l.mode === 'sea') || null; }
  function makeBooking(legs, carrier, seed) {
    const m = mainLeg(legs); const kind = m ? m.mode : 'road';
    const cut = new Date(new Date((m || legs[0]).start).getTime() - (kind === 'sea' ? 24 : kind === 'air' ? 5 : 1) * 3600e3).toISOString();
    return { kind, carrier: carrier || CARRIERS[kind][0], ref: 'BK-' + String(100000 + ((seed || 7) * 7919) % 899999), cutoff: cut, at: new Date(Math.min(Date.now(), new Date(legs[0].start).getTime() - 30 * 3600e3)).toISOString() };
  }
  function makeShipment(opt, res, orderId, startISO, id, carrier) {
    const FL = window.FarmLogistics; const legs = FL.plan(opt, startISO);
    const sh = makeShipmentRaw(opt, res, orderId, legs, id); sh.booking = makeBooking(legs, carrier, sh.seed); return sh;
  }
  function makeShipmentRaw(opt, res, orderId, legs, id) {
    const FL = window.FarmLogistics;
    return { id: id || 'SHP-' + nextId('shp'), orderId: orderId || null, dest: res.input.destination, destName: res.dest.name, region: res.dest.region, mode: opt.mode, label: opt.label, units: opt.units, kg: res.input.weightKg, crops: res.input.crops, group: res.crops.groups[0] || 'A', costKES: opt.costKES, transitDays: opt.transitDays, legs, created: new Date().toISOString(), seed: (orderId || 'x').split('').reduce((a, c) => a + c.charCodeAt(0), 7) };
  }

  // Real road legs for the logistics engine when the shared route engine is loaded.
  function roadOpts() { if (!window.FarmRoads) return {}; const c = load().config; const farm = { lat: c.lat || -1.52, lng: c.lng || 37.26 }; return { road: (a, b, m) => window.FarmRoads.road(a, b, m, farm) }; }

  // ---------- store ----------
  // Storage set points, matching the rooms in FarmGate: greens 1 °C, beans and peppers 7 °C, tomatoes and cucumbers 12 °C, onions in the dry store at 4 °C.
  function roomTempFor(crop) { return ['tomato', 'cucumber'].includes(crop) ? 12 : crop === 'onion' ? 4 : (['beans', 'capsicum', 'courgette', 'avocado'].includes(crop) ? 7 : 1); }
  /* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
  let db = null;
  function load() {
    if (db) return db;
    try { db = JSON.parse(scrubPhones(localStorage.getItem(KEY))); } catch (e) { db = null; }
    if (!db || db.v !== 2) { db = seed(); save(); }
    else if (db.rooms3 !== 2) { db.batches.forEach((b) => { const p = (db.products || PRODUCTS).find((x) => x.id === b.product); if (p) b.roomTemp = roomTempFor(p.crop); }); db.rooms3 = 2; save(); }
    if (db.shipments && db.shipments.some((x) => !x.booking)) { db.shipments.forEach((x) => { if (!x.booking) x.booking = makeBooking(x.legs, null, x.seed); }); save(); }
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked */ } }
  function reset() { db = seed(); save(); return db; }
  function nextId(kind) { load(); const s = db.seq; const v = s[kind]++; save(); return v; }

  // ---------- helpers ----------
  function money(v, cur) {
    cur = cur || 'KES'; const n = Number(v) || 0;
    const dp = cur === 'KES' ? 0 : 2;
    return (SYM[cur] || cur + ' ') + n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function convert(kes, cur) { load(); return kes / (db.fx[cur] || 1); }
  function fmtDate(d, opts) { return new Date(d).toLocaleDateString('en-GB', opts || { day: 'numeric', month: 'short', year: 'numeric' }); }
  function fmtDay(d) { return new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function daysSince(d) { return Math.floor((today() - new Date(new Date(d).setHours(0, 0, 0, 0))) / DAY); }
  function product(id) { return PRODUCTS.find((p) => p.id === id); }
  function box(id) { return BOXES.find((b) => b.id === id); }
  function latestBatch(pid) { load(); return db.batches.filter((b) => b.product === pid && b.status === 'in stock').sort((a, b) => new Date(b.harvested) - new Date(a.harvested))[0] || db.batches.find((b) => b.product === pid); }
  function batch(code) { load(); return db.batches.find((b) => b.code.toUpperCase() === String(code || '').toUpperCase().trim()); }
  // Fixed-date Kenyan public holidays (month-day). Easter and Eid move each year and are added in settings in the live system.
  const HOLIDAYS = ['01-01', '05-01', '06-01', '10-10', '10-20', '12-12', '12-25', '12-26'];
  function isHoliday(d) { d = new Date(d); return HOLIDAYS.includes(String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
  function nextWorkDays(n) { const out = []; const d = today(); while (out.length < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && !isHoliday(d)) out.push(new Date(d)); } return out; }
  function nextDeliveryDays(n) {
    const out = []; const d = new Date(); const cutoffHour = 12;
    for (let i = 0; out.length < (n || 4) && i < 21; i++) {
      const c = new Date(); c.setHours(0, 0, 0, 0); c.setDate(c.getDate() + i);
      if (!DELIVERY_DAYS.includes(c.getDay()) || isHoliday(c)) continue;
      const cutoff = new Date(c); cutoff.setDate(cutoff.getDate() - 1); cutoff.setHours(cutoffHour, 0, 0, 0);
      if (d < cutoff) out.push({ date: c, cutoff });
    }
    return out;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  window.SJ = { KEY, CONFIG, CATS, PRODUCTS, BOXES, ZONES, SLOTS, LANES, INCOTERMS, FX, SYM, FREE_DELIVERY_OVER, MIN_DELIVERY_ORDER, DELIVERY_DAYS,
    load, save, reset, nextId, isHoliday, nextWorkDays, makeShipment, makeBooking, CARRIERS, roadOpts, money, convert, fmtDate, fmtDay, daysSince, product, box, latestBatch, batch, nextDeliveryDays, esc, iso, ago, ymd, get db() { return load(); } };
})();
