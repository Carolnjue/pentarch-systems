/* Pentarch Shop — sample data for Kitambaa Lane (a fictional Nairobi label). All names, numbers and places are made up. */
window.SHOP_SEED = function () {
  const r = K.rng(4127), D = 864e5, now = Date.now(), mask = K.masker();
  const SZ = ['S', 'M', 'L', 'XL', '2XL', '3XL'], UK = { S: '8–10', M: '12', L: '14', XL: '16', '2XL': '18', '3XL': '20–22' };
  const P = (id, name, cat, price, colours, sizes, extra) => Object.assign({ id, name, cat, price, colours, sizes, desc: '', fit: '', care: '', material: '', weight: 0.6, active: true, madeToOrder: false, priceHistory: [] }, extra);
  const products = [
    P('p01', 'Amani wrap dress', 'Dresses', 3200, [['Terracotta', '#b5562f'], ['Deep teal', '#1f5c5a']], SZ, { material: 'Cotton–linen blend', fit: 'Wraps at the waist; room through the hip. Model is 168 cm and wears M.', desc: 'Midi wrap dress with a tie waist and flutter sleeves. Lined bodice, unlined skirt.', care: 'Hand wash cold, dry in shade.', tags: ['new'] }),
    P('p02', 'Zuri two-piece set', 'Sets', 3800, [['Mustard', '#c99326'], ['Black', '#26231f']], SZ, { material: 'Polycotton crepe', fit: 'Relaxed top, straight-leg trousers with elastic back waist. Model wears M.', desc: 'Matching short-sleeve top and wide trousers — wear together or apart.', care: 'Machine wash 30°C.' }),
    P('p03', 'Neema kaftan', 'Dresses', 2600, [['Indigo print', '#33427a'], ['Rust print', '#a24a2a']], ['Free size'], { material: 'Viscose', fit: 'Free size, fits UK 10–22. Length 140 cm.', desc: 'Floor-length kaftan in a hand-drawn print, side slits, V neck.', care: 'Hand wash cold.' }),
    P('p04', 'Imani bodycon midi', 'Dresses', 2400, [['Olive', '#5d6a3a'], ['Wine', '#6d2236']], SZ, { material: 'Ribbed knit (stretch)', fit: 'Close fit with stretch. Size up for a looser feel. Model wears S.', desc: 'Square-neck ribbed midi with a back slit.', care: 'Machine wash 30°C, do not tumble dry.' }),
    P('p05', 'Baraka wide-leg trousers', 'Bottoms', 2200, [['Sand', '#c8b08a'], ['Charcoal', '#3b3a38']], SZ, { material: 'Linen-look polyester', fit: 'High rise, full length 104 cm. Model wears M.', desc: 'Pleated wide-leg trousers with side pockets.', care: 'Machine wash 30°C.' }),
    P('p06', 'Shani shirt dress', 'Dresses', 2900, [['Sky stripe', '#6d93b8']], SZ, { material: 'Cotton poplin', fit: 'Straight cut with a self-tie belt. Model wears M.', desc: 'Knee-length shirt dress with roll-up sleeves.', care: 'Machine wash 40°C.' }),
    P('p07', 'Kito ankara blazer', 'Tops', 4800, [['Ankara blue', '#2d5aa0']], ['S', 'M', 'L', 'XL'], { material: 'Cotton wax print, lined', fit: 'Tailored, single button. Made to your size in 5 working days.', desc: 'Made-to-order blazer in a bold wax print. 50% deposit, balance before dispatch.', madeToOrder: true, leadDays: 5 }),
    P('p08', 'Tamu headwrap', 'Accessories', 800, [['Terracotta', '#b5562f'], ['Mustard', '#c99326'], ['Indigo print', '#33427a']], ['One size'], { material: 'Cotton', fit: 'Pre-shaped, 180 × 60 cm.', desc: 'Soft cotton headwrap, matches the Amani and Neema prints.', weight: 0.1 }),
    P('p09', 'Siri crossbody bag', 'Accessories', 2100, [['Tan', '#a87649'], ['Black', '#26231f']], ['One size'], { material: 'Vegan leather', fit: '22 × 15 cm, adjustable strap.', desc: 'Small crossbody with a zip pocket and a phone slot.', weight: 0.4 }),
    P('p10', 'Whipped shea body butter', 'Beauty', 1400, [['Unscented', '#efe4cf'], ['Vanilla', '#ead7b0']], ['200 ml', '400 ml'], { material: 'Ingredients: shea butter, coconut oil, sweet almond oil, vitamin E (tocopherol), fragrance (Vanilla only).', fit: 'How to use: warm a little between palms, apply to damp skin.', desc: 'Small-batch whipped shea butter made in Nairobi. Best before shown on the batch in stock.', care: 'Store below 30°C.', beauty: true, priceBySize: { '200 ml': 1400, '400 ml': 2300 }, batch: 'KL-SB-2611', bestBefore: now + 300 * D, weight: 0.3 }),
    P('p11', 'Rosehip face oil', 'Beauty', 1800, [['Plain', '#e7c7a0']], ['30 ml'], { material: 'Ingredients: rosehip seed oil, jojoba oil, vitamin E.', fit: 'How to use: 2–3 drops at night on clean skin.', desc: 'Light face oil in a dropper bottle.', beauty: true, batch: 'KL-RO-2610', bestBefore: now + 260 * D, weight: 0.1 }),
    P('p12', 'Lulu linen shirt', 'Tops', 2300, [['White', '#f1efe9'], ['Sage', '#8fa48a']], SZ, { material: 'Linen blend', fit: 'Oversized; size down for a closer fit. Model wears S.', desc: 'Boxy shirt with dropped shoulders.', care: 'Machine wash 30°C.', priceHistory: [{ price: 2700, from: now - 70 * D, to: now - 12 * D }] }),
  ];
  // variants with stock
  const variants = [];
  products.forEach((p) => p.colours.forEach(([c]) => p.sizes.forEach((s) => {
    const sku = `KL-${p.id.slice(1)}-${c.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${s.replace(/\s/g, '').toUpperCase()}`;
    let onHand = p.madeToOrder ? 0 : r.int(0, 9); if (s === '3XL' || s === '2XL') onHand = Math.min(onHand, r.int(0, 3));
    variants.push({ id: 'v' + variants.length, pid: p.id, colour: c, size: s, sku, onHand, committed: 0, damaged: 0, reorder: p.beauty ? 6 : 2, cost: Math.round((p.priceBySize ? p.priceBySize[s] : p.price) * 0.42) });
  })));
  const zones = [
    { id: 'z1', name: 'Nairobi CBD', area: 'Nairobi', kind: 'rider', fee: 150, freeOver: 6000, days: [0, 1], cutoff: '13:00', cod: true, codLimit: 0, sunday: true },
    { id: 'z2', name: 'Kilimani, Westlands, Parklands, South B & C', area: 'Nairobi', kind: 'rider', fee: 300, freeOver: 8000, days: [0, 1], cutoff: '12:00', cod: true, codLimit: 0, sunday: true },
    { id: 'z3', name: 'Donholm, Buruburu, Umoja, Lang’ata, Kileleshwa', area: 'Nairobi', kind: 'rider', fee: 380, freeOver: 8000, days: [0, 1], cutoff: '12:00', cod: true, codLimit: 0, sunday: true },
    { id: 'z4', name: 'Kasarani, Ruaka, Embakasi, Rongai, Kitengela', area: 'Nairobi metro', kind: 'rider', fee: 480, freeOver: 0, days: [1, 1], cutoff: '15:00', cod: true, codLimit: 0, sunday: true },
    { id: 'z5', name: 'Syokimau, Ruiru, Juja, Thika, Ngong', area: 'Nairobi metro', kind: 'rider', fee: 600, freeOver: 0, days: [1, 2], cutoff: '15:00', cod: false, sunday: true },
    { id: 'z6', name: 'Pickup point (any Mtaa Parcel agent, Nairobi)', area: 'Pickup', kind: 'pickup', fee: 150, freeOver: 5000, days: [1, 2], cutoff: '15:00', cod: false, sunday: true },
    { id: 'z7', name: 'Collect from our studio, Ngara (Mon–Sat)', area: 'Collect', kind: 'collect', fee: 0, freeOver: 0, days: [0, 1], cutoff: '16:00', cod: true, codLimit: 0, sunday: false },
    { id: 'z8', name: 'Nakuru, Naivasha (Upcountry Express office)', area: 'Upcountry', kind: 'courier', fee: 400, freeOver: 0, days: [1, 2], cutoff: '14:00', cod: false, sunday: false },
    { id: 'z9', name: 'Eldoret, Kisumu, Kakamega (Upcountry Express office)', area: 'Upcountry', kind: 'courier', fee: 500, freeOver: 0, days: [1, 3], cutoff: '14:00', cod: false, sunday: false },
    { id: 'z10', name: 'Mombasa, Malindi, Kilifi (Upcountry Express office)', area: 'Upcountry', kind: 'courier', fee: 650, freeOver: 0, days: [2, 3], cutoff: '14:00', cod: false, sunday: false },
    { id: 'z11', name: 'Other towns — courier office (2–4 days)', area: 'Upcountry', kind: 'courier', fee: 700, freeOver: 0, days: [2, 4], cutoff: '14:00', cod: false, sunday: false },
  ];
  const first = ['Wanjiru', 'Achieng', 'Mumbi', 'Nafula', 'Chebet', 'Atieno', 'Njeri', 'Halima', 'Wairimu', 'Akinyi', 'Kerubo', 'Nyokabi', 'Zawadi', 'Makena', 'Faith', 'Mercy', 'Ivy', 'Brenda', 'Esther', 'Joy', 'Kevin', 'Brian', 'Otieno', 'Amina', 'Lilian', 'Sharon', 'Tabitha', 'Grace', 'Neema', 'Rehema'];
  const last = ['Mwangi', 'Odhiambo', 'Kamau', 'Wekesa', 'Kiprotich', 'Njoroge', 'Ochieng', 'Hassan', 'Mutua', 'Kariuki', 'Moraa', 'Wambui', 'Chege', 'Omondi', 'Kilonzo'];
  const sources = ['ig', 'ig', 'ig', 'tt', 'tt', 'wa', 'wa', 'fb', 'direct'];
  const customers = [];
  for (let i = 0; i < 46; i++) {
    const name = first[i % first.length] + ' ' + last[(i * 7) % last.length];
    const marketing = r.chance(0.55);
    customers.push({ id: 'c' + i, name, phone: mask('07' + r.int(10000000, 99999999)), zone: r.pick(['z2', 'z2', 'z3', 'z3', 'z1', 'z4', 'z6', 'z8', 'z9', 'z10', 'z5']), landmark: r.pick(['Opposite the Total petrol station', 'Gate B, blue gate', 'Next to Naivas', 'Apartment 3B, ask the caretaker', 'Behind the church', 'Near the matatu stage']), source: r.pick(sources), refusals: i === 7 ? 2 : i === 12 ? 1 : 0, consent: { marketing, channel: marketing ? r.pick(['SMS', 'WhatsApp']) : '', at: marketing ? now - r.int(5, 90) * D : 0, source: 'checkout', wording: 'v2', stopped: false }, created: now - r.int(20, 160) * D });
  }
  const riders = [{ id: 'r1', name: 'Juma (boda)', phone: '0700 000 214' }, { id: 'r2', name: 'Kelvin (boda)', phone: '0700 000 377' }];
  const couriers = ['Upcountry Express', 'Mtaa Parcel'];
  const codes = [
    { id: 'd1', code: 'KARIBU10', type: 'pct', value: 10, min: 2000, start: now - 60 * D, end: now + 30 * D, limit: 300, used: 0, perPhone: 1, active: true, creator: '', note: 'First order welcome' },
    { id: 'd2', code: 'WANJIKU10', type: 'pct', value: 10, min: 0, start: now - 40 * D, end: now + 20 * D, limit: 0, used: 0, perPhone: 1, active: true, creator: 'Wanjiku M. (creator)', note: 'Creator code — 8% share agreed outside the shop' },
    { id: 'd3', code: 'FREEDEL', type: 'ship', value: 0, min: 4000, start: now - 15 * D, end: now + 15 * D, limit: 100, used: 0, perPhone: 1, active: true, creator: '', note: 'December free delivery' },
    { id: 'd4', code: 'NOV500', type: 'fixed', value: 500, min: 3500, start: now - 58 * D, end: now - 28 * D, limit: 200, used: 0, perPhone: 1, active: true, creator: '', note: 'Black Friday — ended' },
  ];
  // orders
  const orders = [], moves = [], msgs = [];
  const findV = (pid, c, s) => variants.find((v) => v.pid === pid && v.colour === c && v.size === s);
  let no = 1041;
  const priceOf = (p, s) => (p.priceBySize ? p.priceBySize[s] : p.price);
  for (let i = 0; i < 96; i++) {
    const daysAgo = Math.floor(Math.pow(r(), 1.6) * 58);
    const t = now - daysAgo * D - r.int(1, 10) * 36e5 - r.int(0, 59) * 6e4;
    const c = customers[r.int(0, customers.length - 1)];
    const z = zones.find((x) => x.id === c.zone);
    const nl = r.chance(0.3) ? 2 : 1, lines = [];
    for (let k = 0; k < nl; k++) { const p = products[r.int(0, products.length - 1)]; if (p.madeToOrder && daysAgo < 6) continue; const [col] = r.pick(p.colours); const s = r.pick(p.sizes); const v = findV(p.id, col, s); if (lines.find((l) => l.vid === v.id)) continue; lines.push({ vid: v.id, pid: p.id, name: p.name, colour: col, size: s, sku: v.sku, price: priceOf(p, s), qty: 1 }); }
    if (!lines.length) continue;
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    let code = null, discount = 0;
    if (daysAgo > 28 && daysAgo < 58 && subtotal >= 3500 && r.chance(0.35)) { code = 'NOV500'; discount = 500; }
    else if (r.chance(0.12)) { code = 'WANJIKU10'; discount = Math.round(subtotal * 0.1); }
    else if (r.chance(0.1) && subtotal >= 2000) { code = 'KARIBU10'; discount = Math.round(subtotal * 0.1); }
    const delivery = z.freeOver && subtotal - discount >= z.freeOver ? 0 : z.fee;
    const total = subtotal - discount + delivery;
    const cod = z.cod && r.chance(0.22);
    const pay = cod ? 'cod' : r.chance(0.08) ? 'airtel' : 'mpesa';
    let st = daysAgo > 3 ? 'delivered' : daysAgo > 1 ? r.pick(['out', 'courier', 'delivered']) : daysAgo === 1 ? r.pick(['packed', 'out', 'confirmed']) : r.pick(['new', 'confirmed', 'packed']);
    if (z.kind === 'courier' && st === 'out') st = 'courier';
    if (z.kind !== 'courier' && st === 'courier') st = 'out';
    if (r.chance(0.04) && daysAgo > 2) st = 'cancelled';
    const o = { id: 'o' + no, no: 'KL-' + no, t, cust: c.id, name: c.name, phone: c.phone, zone: z.id, landmark: c.landmark, lines, subtotal, discount, code, delivery, total, pay, source: c.source,
      payStatus: cod ? (st === 'delivered' ? 'paid' : 'pending') : 'paid', fulfil: st, refunded: 0, returnStatus: '', events: [{ t, s: 'Order placed' }], deliveryCode: String(r.int(1000, 9999)), rider: '', courier: '', waybill: '', receipt: '', payerMasked: '', deliveredAt: 0 };
    if (!cod) { o.receipt = 'T' + (pay === 'airtel' ? 'A' : 'K') + Math.random().toString(36).slice(2, 10).toUpperCase(); o.payerMasked = c.phone; o.events.push({ t: t + 6e4, s: (pay === 'airtel' ? 'Airtel Money' : 'M-Pesa') + ' payment confirmed · ' + o.receipt }); }
    if (cod && st === 'delivered') { o.receipt = r.chance(0.6) ? 'TK' + Math.random().toString(36).slice(2, 10).toUpperCase() : 'CASH'; o.codMethod = o.receipt === 'CASH' ? 'cash' : 'mpesa'; }
    const steps = ['confirmed', 'packed', 'out', 'courier', 'delivered'];
    const reached = st === 'cancelled' ? 0 : steps.indexOf(st) + 1;
    const labels = { confirmed: 'Confirmed', packed: 'Packed', out: 'Out for delivery', courier: 'With courier', delivered: 'Delivered' };
    steps.slice(0, reached).forEach((s, j) => { if (s === 'courier' && z.kind !== 'courier') return; if (s === 'out' && z.kind === 'courier') return; o.events.push({ t: t + (j + 1) * 5 * 36e5, s: labels[s] }); });
    if (reached >= 3) { if (z.kind === 'courier') { o.courier = 'Upcountry Express'; o.waybill = 'UE' + r.int(100000, 999999); } else if (z.kind === 'rider') o.rider = r.pick(riders).id; else if (z.kind === 'pickup') { o.courier = 'Mtaa Parcel'; o.waybill = 'MP' + r.int(10000, 99999); } }
    if (st === 'delivered') o.deliveredAt = t + 2 * D;
    if (st === 'cancelled') { o.events.push({ t: t + 3 * 36e5, s: 'Cancelled — buyer asked (changed mind)' }); o.fulfil = 'cancelled'; if (!cod) { o.refunded = total; o.payStatus = 'refunded'; o.events.push({ t: t + 4 * 36e5, s: 'Refunded by M-Pesa ' + K.DEMO.replace(/<[^>]+>/g, '') }); } else o.payStatus = 'void'; }
    // stock effects: delivered/dispatched lines leave stock; open orders are committed
    lines.forEach((l) => { const v = variants.find((x) => x.id === l.vid); if (st === 'cancelled') return; if (['new', 'confirmed', 'packed'].includes(st)) v.committed += l.qty; });
    orders.push(o); no++;
  }
  // a return in progress and a completed exchange
  const dl = orders.filter((o) => o.fulfil === 'delivered' && Date.now() - o.deliveredAt < 6 * D && !o.lines.some((l) => /p10|p11/.test(l.pid)));
  if (dl[0]) { dl[0].returnStatus = 'requested'; dl[0].returnReq = { t: Date.now() - 2 * 36e5, reason: 'Too small', note: 'Fits tight on the hips — can I swap for the next size?', want: 'exchange', vid: dl[0].lines[0].vid }; dl[0].events.push({ t: Date.now() - 2 * 36e5, s: 'Return requested — Too small' }); }
  // codes usage
  codes.forEach((c) => (c.used = orders.filter((o) => o.code === c.code && o.fulfil !== 'cancelled').length));
  // stock movements history (receipts)
  variants.forEach((v) => { if (v.onHand + v.committed) moves.push({ id: 'm' + moves.length, t: now - r.int(20, 70) * D, vid: v.id, type: 'received', qty: v.onHand + v.committed + r.int(0, 4), note: 'Opening stock count', supplier: 'Own workshop', inv: '' }); v.onHand += v.committed; });
  // abandoned carts
  const carts = [];
  for (let i = 0; i < 7; i++) { const c = customers[(i * 5 + 3) % customers.length]; const p = products[(i * 3) % products.length]; const [col] = p.colours[0]; const s = p.sizes[Math.min(1, p.sizes.length - 1)]; const v = findV(p.id, col, s); carts.push({ id: 'k' + i, t: now - (i < 3 ? r.int(35, 300) * 6e4 : r.int(26, 70) * 36e5), phone: c.phone, name: c.name, cust: c.id, lines: [{ vid: v.id, pid: p.id, name: p.name, colour: col, size: s, price: priceOf(p, s), qty: 1 }], reminders: i >= 3 ? [{ t: now - r.int(20, 25) * 36e5, step: '30 min' }] : [], recovered: i === 6 ? 'KL-' + (no - 3) : '' }); }
  return {
    settings: { business: 'Kitambaa Lane', legal: 'Kitambaa Lane Enterprises', regNo: 'BN-K7Q2X9 (sample)', pin: 'P000000777K', address: 'Studio 4, Kirinyaga Road, Ngara, Nairobi', whatsapp: '0700 000 418', email: 'hello@kitambaalane.example', till: '000 000 (demo)', paybill: '000 000 (demo)', taxMode: 'tot', codLimit: 3000, commitmentFee: 200, refusalLimit: 2, returnDays: 7, reminderMins: 30, reminder2h: 24, retention: { carts: 30, customers: 24 } },
    products, variants, zones, customers, riders, couriers, codes, orders, moves, carts, msgs, reservations: [], runs: [], activity: [], cleanups: [],
  };
};
