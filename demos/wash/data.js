/* Pentarch Wash — sample data for Mto Safi Car Wash, Ngong Road (fictional). Names, plates and numbers are made up. */
window.WASH_SEED = function () {
  const r = K.rng(5521), D = 864e5, M = 6e4, now = Date.now(), mask = K.masker(), L = WASHL;
  const P = (s, mi, mt, su, pu, mb, mo, tt) => ({ saloon: s, minisuv: mi, suv: mt, pickup: pu, minibus: mb, moto: mo, tuktuk: tt });
  const strip = (o) => { Object.keys(o).forEach((k) => o[k] == null && delete o[k]); return o; };
  const menu = {
    body: { name: 'Body wash', mins: 25, basic: true, prices: strip(P(300, 350, 450, null, 550, 700, 100, 150)) },
    interior: { name: 'Interior vacuum & dash', mins: 20, prices: strip(P(400, 450, 550, null, 600, 800, null, 200)) },
    full: { name: 'Full wash (body + interior + tyre shine)', mins: 45, prices: strip(P(600, 700, 850, null, 1000, 1300, 150, 300)) },
    engine: { name: 'Engine wash', mins: 15, prices: strip(P(400, 450, 500, null, 600, 700, null, null)) },
    under: { name: 'Under-wash', mins: 10, prices: strip(P(300, 350, 400, null, 450, 500, null, null)) },
    buff: { name: 'Buff & wax', mins: 120, prices: strip(P(1500, 1800, 2500, null, 2800, 3500, null, null)) },
    detail: { name: 'Full detailing (shampoo seats & carpets)', mins: 180, prices: strip(P(3000, 3500, 5000, null, 5500, 7000, null, null)) },
  };
  const items = [
    { id: 'shampoo', name: 'Car shampoo (concentrate)', unit: 'l', onHand: 14.5, reorder: 5, unitCost: 420, supplier: 'Sabuni Supplies' },
    { id: 'tyre', name: 'Tyre shine', unit: 'l', onHand: 3.2, reorder: 2, unitCost: 650, supplier: 'Sabuni Supplies' },
    { id: 'dash', name: 'Dashboard spray', unit: 'l', onHand: 1.6, reorder: 2, unitCost: 700, supplier: 'Sabuni Supplies' },
    { id: 'degreaser', name: 'Engine degreaser', unit: 'l', onHand: 4.1, reorder: 2, unitCost: 560, supplier: 'Mwangaza Chemicals' },
    { id: 'wax', name: 'Liquid wax', unit: 'l', onHand: 2.4, reorder: 1, unitCost: 1800, supplier: 'Mwangaza Chemicals' },
    { id: 'fresh', name: 'Air freshener', unit: 'pcs', onHand: 46, reorder: 20, unitCost: 45, supplier: 'Sabuni Supplies' },
    { id: 'water', name: 'Water (borehole/bowser)', unit: 'l', onHand: 6800, reorder: 3000, unitCost: 0.4, supplier: 'Bowser — Kibera Water Co.' },
    { id: 'towel', name: 'Microfibre towels', unit: 'pcs', onHand: 38, reorder: 20, unitCost: 300, supplier: 'Sabuni Supplies' },
  ];
  const recipes = { body: { shampoo: 0.02, water: 90, tyre: 0.015 }, interior: { dash: 0.02, fresh: 1 }, full: { shampoo: 0.02, water: 100, tyre: 0.015, dash: 0.02, fresh: 1 }, engine: { degreaser: 0.05, water: 30 }, under: { water: 40, degreaser: 0.02 }, buff: { wax: 0.08 }, detail: { shampoo: 0.05, dash: 0.05, wax: 0.05, water: 150, fresh: 1 } };
  const staff = [
    { id: 's1', name: 'Otieno Juma', role: 'attendant', driver: true, rule: { type: 'pct', value: 30 }, pin: '1111', phone: '0700 000 611', joined: now - 400 * D, active: true },
    { id: 's2', name: 'Wanjiku Ndegwa', role: 'attendant', driver: false, rule: { type: 'pct', value: 30 }, pin: '2222', phone: '0700 000 622', joined: now - 210 * D, active: true },
    { id: 's3', name: 'Kibet Rono', role: 'attendant', driver: true, rule: { type: 'pct', value: 30 }, pin: '3333', phone: '0700 000 633', joined: now - 120 * D, active: true },
    { id: 's4', name: 'Musa Abdi', role: 'attendant', driver: false, rule: { type: 'pct', value: 30 }, pin: '4444', phone: '0700 000 644', joined: now - 75 * D, active: true },
    { id: 's5', name: 'Achieng Akoth', role: 'attendant', driver: true, rule: { type: 'fixed', value: 120 }, pin: '5555', phone: '0700 000 655', joined: now - 33 * D, active: true, note: 'Detailing specialist — fixed KES 120 per job' },
    { id: 's6', name: 'Baraka Mwita', role: 'attendant', driver: false, rule: { type: 'pct', value: 30 }, pin: '6666', phone: '0700 000 666', joined: now - 18 * D, active: true },
    { id: 'c1', name: 'Joyce Mumbi', role: 'cashier', pin: '7777', phone: '0700 000 677', joined: now - 300 * D, active: true },
    { id: 'o1', name: 'Peter Kamau', role: 'owner', pin: '9999', phone: '0700 000 699', joined: now - 900 * D, active: true },
  ];
  const bays = [{ id: 'b1', name: 'Bay 1', kind: 'wash', ok: true }, { id: 'b2', name: 'Bay 2', kind: 'wash', ok: true }, { id: 'b3', name: 'Bay 3', kind: 'wash', ok: false, why: 'Pressure washer pump leaking — fundi coming 2pm' }, { id: 'b4', name: 'Bay 4 (detailing)', kind: 'detail', ok: true }];
  const L3 = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const plate = (pre) => pre + L3[r.int(0, 22)] + ' ' + String(r.int(100, 999)) + L3[r.int(0, 22)];
  const owners = ['Mary Wanjiru', 'James Odhiambo', 'Aisha Mohamed', 'Daniel Kiprono', 'Esther Muthoni', 'Victor Ochieng', 'Lilian Nyambura', 'George Kimani', 'Naomi Chepkoech', 'Samuel Mutiso', 'Ruth Atieno', 'Francis Njenga', 'Caroline Wambui', 'Hassan Omar', 'Beatrice Achieng', 'Moses Kirui', 'Ann Gathoni', 'Tom Wafula'];
  const vehicles = [];
  for (let i = 0; i < 70; i++) { const cls = r.pick(['saloon', 'saloon', 'minisuv', 'minisuv', 'suv', 'suv', 'suv', 'pickup', 'minibus', 'moto']); const pre = cls === 'moto' ? 'KM' + L3[r.int(0, 22)] : 'K' + r.pick(['C', 'D', 'D', 'D', 'E']); const pl = cls === 'moto' ? pre + L3[r.int(0, 22)] + ' ' + r.int(100, 999) + L3[r.int(0, 22)] : plate(pre); const mk = r.chance(0.5);
    vehicles.push({ plate: WASHL.prettyPlate(pl), cls, owner: owners[i % owners.length], phone: mask('07' + r.int(10000000, 99999999)), make: r.pick(cls === 'moto' ? ['Boxer', 'TVS', 'Haojue'] : cls === 'minibus' ? ['Nissan Caravan', 'Toyota HiAce'] : cls === 'pickup' ? ['Isuzu D-Max', 'Toyota Hilux'] : ['Toyota Fielder', 'Mazda Demio', 'Subaru Forester', 'Toyota Prado', 'Nissan X-Trail', 'Honda Fit', 'Toyota Harrier', 'VW Polo']), consent: { sms: mk, at: mk ? now - r.int(10, 90) * D : 0, photos: r.chance(0.2) }, fleet: '' }); }
  const fleets = [
    { id: 'f1', name: 'Savanna Couriers Ltd', pin: 'P051112223K', contact: 'Transport officer · 0700 000 701', lpo: 'LPO-2026-118', slots: 40, terms: 30, rates: { body: { minisuv: 300, pickup: 450 }, full: { minisuv: 600, pickup: 850 } }, plates: [], drivers: [{ name: 'Driver Ouma', code: '4821' }, { name: 'Driver Njeri', code: '5530' }] },
    { id: 'f2', name: 'Hope Community Clinic', pin: 'P051998877M', contact: 'Admin · 0700 000 702', lpo: 'LPO-HCC-44', slots: 12, terms: 30, rates: { full: { minibus: 1100, suv: 750 } }, plates: [], drivers: [{ name: 'Driver Kamau', code: '7712' }] },
  ];
  // fleet vehicles
  ['minisuv', 'minisuv', 'pickup', 'pickup', 'minisuv'].forEach((c) => { const v = { plate: WASHL.prettyPlate(plate('KD')), cls: c, owner: 'Savanna Couriers Ltd', phone: '0700 000 701', make: c === 'pickup' ? 'Isuzu D-Max' : 'Toyota Probox', consent: { sms: false }, fleet: 'f1' }; vehicles.push(v); fleets[0].plates.push(v.plate); });
  ['minibus', 'suv'].forEach((c) => { const v = { plate: WASHL.prettyPlate(plate('KD')), cls: c, owner: 'Hope Community Clinic', phone: '0700 000 702', make: c === 'minibus' ? 'Toyota HiAce (ambulance)' : 'Toyota Land Cruiser', consent: { sms: false }, fleet: 'f2' }; vehicles.push(v); fleets[1].plates.push(v.plate); });
  const tickets = [], closes = [], invoices = [], incidents = [];
  const att = staff.filter((s) => s.role === 'attendant');
  const svcPick = (cls) => { const roll = r(); if (cls === 'moto') return [r.pick(['body', 'full'])]; if (roll < 0.38) return ['body']; if (roll < 0.62) return ['full']; if (roll < 0.74) return ['body', 'interior']; if (roll < 0.83) return ['full', 'engine']; if (roll < 0.9) return ['full', 'under']; if (roll < 0.95) return ['buff']; return ['detail']; };
  let tno = 0;
  const mkTicket = (t, v, status) => {
    const svcs = svcPick(v.cls); const fl = fleets.find((f) => f.id === v.fleet);
    const pr = WASHL.price(menu, v.cls, svcs, fl ? fl.rates : null);
    const n = svcs.includes('detail') || svcs.includes('buff') ? 1 : r.chance(0.25) ? 2 : 1;
    const people = []; while (people.length < n) { const a = svcs.includes('detail') ? att[4] : r.pick(att.slice(0, att.length - (t < now - 18 * D ? 1 : 0))); if (!people.includes(a.id)) people.push(a.id); }
    const mins = WASHL.mins(menu, v.cls, svcs);
    const tk = { id: 'tk' + tno++, no: 0, t, plate: v.plate, cls: v.cls, svcs, lines: pr.lines, quote: pr.total, total: pr.total, discount: 0, attendants: people, bay: svcs.includes('detail') || svcs.includes('buff') ? 'b4' : r.pick(['b1', 'b2']), status, pay: '', paid: 0, receipt: '', tip: 0, tipTo: '', fleet: v.fleet, mins, started: t + r.int(2, 25) * M, readyAt: 0, collectedAt: 0, free: false, bundle: '', condition: { noDamage: r.chance(0.7), panels: r.chance(0.3) ? [r.pick(['Front bumper', 'Rear bumper', 'Left doors', 'Right doors', 'Bonnet'])] : [], photos: 4, valuables: r.chance(0.2) ? 'Phone charger in console' : '', ack: true }, keys: r.chance(0.6) ? 'office' : 'customer', addons: [], events: [{ t, s: 'Checked in' }], cashier: 'c1', inspection: [], redo: false, rating: 0, approvals: [] };
    return tk;
  };
  // history: 30 days, 14–30 cars/day (Saturday peak, mid-week dip)
  for (let day = 30; day >= 1; day--) {
    const base = now - day * D; const dt = new Date(base); dt.setHours(7, 30, 0, 0); const dow = dt.getDay(); const rain = day === 9 || day === 10;
    const count = Math.round(({ 0: 22, 1: 20, 2: 15, 3: 14, 4: 16, 5: 23, 6: 30 })[dow] * (rain ? 0.45 : 1) * (0.85 + r() * 0.3));
    let dayCash = 0, dayM = 0;
    const dayTks = [];
    for (let i = 0; i < count; i++) {
      const t = dt.getTime() + Math.floor(Math.pow(r(), 0.9) * 10.5 * 60) * M;
      const v = r.chance(0.12) ? vehicles.filter((x) => x.fleet)[r.int(0, 6)] : vehicles[r.int(0, 69)];
      const tk = mkTicket(t, v, 'collected'); tk.no = i + 1; tk.readyAt = tk.started + tk.mins * M; tk.collectedAt = tk.readyAt + r.int(3, 40) * M;
      if (v.fleet) { tk.pay = 'account'; tk.paid = tk.total; tk.signoff = fleets.find((f) => f.id === v.fleet).drivers[0].code; }
      else { tk.pay = r.chance(0.68) ? 'mpesa' : 'cash'; tk.paid = tk.total; tk.receipt = tk.pay === 'mpesa' ? 'TK' + Math.random().toString(36).slice(2, 10).toUpperCase() : ''; if (tk.pay === 'cash') dayCash += tk.total; else dayM += tk.total; }
      if (r.chance(0.18)) { tk.tip = r.pick([50, 100, 100, 200]); tk.tipTo = tk.attendants[0]; }
      tk.rating = r.chance(0.35) ? r.pick([5, 5, 4, 4, 3, 2]) : 0;
      tk.events.push({ t: tk.readyAt, s: 'Ready' }, { t: tk.collectedAt, s: 'Collected' });
      dayTks.push(tk);
    }
    dayTks.sort((a, b) => a.t - b.t).forEach((x, i) => (x.no = i + 1));
    tickets.push(...dayTks);
    const float = 3000; const petty = r.pick([0, 150, 300, 450]); const variance = r.pick([0, 0, 0, 0, -50, 20, -100, 0, -350]);
    closes.push({ day: K.sod(base), float, cashSales: dayCash, mpesaSales: dayM, mpesaStatement: dayM, pettyOut: petty, tipsPaid: 0, counted: float + dayCash - petty + variance, expected: float + dayCash - petty, variance, note: variance < -200 ? 'Change error on a KES 1,000 note — cashier coached' : variance ? 'Small change difference' : '', approvedBy: variance < -200 ? 'Peter Kamau (remote)' : '', closedBy: 'Joyce Mumbi', closedAt: base + 12 * 36e5, rain, cars: count });
  }
  // apply the loyalty rule to history: every 6th retail wash of a plate was a free basic wash
  const byPlate = {}; tickets.slice().sort((a, b) => a.t - b.t).forEach((tk) => { if (tk.fleet) return; const n = (byPlate[tk.plate] = (byPlate[tk.plate] || 0) + 1); if (n % 6 === 0) { tk.svcs = ['body']; tk.lines = WASHL.price(menu, tk.cls, ['body']).lines; tk.total = tk.quote = tk.lines.length ? tk.lines[0].price : tk.total; tk.pay = 'free'; tk.paid = 0; tk.receipt = ''; tk.free = true; } });
  // loyalty: give one regular car 5 paid washes (eligible today)
  const regular = vehicles[3]; regular.cls = 'saloon'; tickets.forEach((x) => { if (x.plate === regular.plate) x.plate = vehicles[60].plate; });
  tickets.filter((x) => x.plate === regular.plate).forEach((x) => (x.plate = vehicles[60].plate));
  for (let i = 0; i < 5; i++) { const tk = mkTicket(now - (28 - i * 6) * D, regular, 'collected'); tk.svcs = ['body']; tk.lines = WASHL.price(menu, 'saloon', ['body']).lines; tk.total = tk.quote = 300; tk.pay = 'mpesa'; tk.paid = 300; tk.no = 99; tk.readyAt = tk.t + 30 * M; tk.collectedAt = tk.t + 50 * M; tickets.push(tk); }
  // today: queue across statuses
  const today = K.sod(now); const open = new Date(); open.setHours(7, 30, 0, 0);
  const elapsed = Math.max(60, (now - open.getTime()) / M);
  const todayN = 14; const statuses = ['collected', 'collected', 'collected', 'collected', 'collected', 'collected', 'ready', 'ready', 'inspect', 'bay', 'bay', 'bay', 'waiting', 'waiting'];
  for (let i = 0; i < todayN; i++) {
    const t = open.getTime() + Math.floor((elapsed - 30) * (i / todayN)) * M; const v = i === 12 ? regular : i === 9 ? vehicles.find((x) => x.fleet) : i === 11 ? vehicles.find((x) => x.cls === 'suv') : i === 10 ? vehicles.find((x) => x.cls === 'saloon' && x !== regular) : vehicles[(i * 5 + 7) % 70];
    const st = statuses[i]; const tk = mkTicket(Math.min(t, now - (todayN - i) * 4 * M), v, st); tk.no = i + 1;
    if (st === 'collected' || st === 'ready') { tk.readyAt = tk.started + tk.mins * M; if (tk.readyAt > now) tk.readyAt = now - (todayN - i) * M; tk.events.push({ t: tk.readyAt, s: 'Ready' }); }
    if (st === 'collected') { tk.collectedAt = tk.readyAt + 10 * M; if (v.fleet) { tk.pay = 'account'; tk.signoff = '4821'; } else { tk.pay = i % 3 ? 'mpesa' : 'cash'; tk.receipt = tk.pay === 'mpesa' ? 'TK' + Math.random().toString(36).slice(2, 10).toUpperCase() : ''; } tk.paid = tk.total; tk.events.push({ t: tk.collectedAt, s: 'Collected' }); }
    if (st === 'ready' && i === 7) { tk.pay = 'mpesa'; tk.paid = tk.total; tk.receipt = 'TK' + Math.random().toString(36).slice(2, 10).toUpperCase(); }
    if (st === 'bay' || st === 'inspect') { tk.started = now - r.int(8, 30) * M; tk.bay = i === 9 ? 'b1' : i === 10 ? 'b2' : 'b4'; if (i === 11) { tk.svcs = ['detail']; tk.lines = WASHL.price(menu, tk.cls, ['detail']).lines; tk.total = tk.quote = tk.lines[0].price; tk.attendants = ['s5']; tk.mins = WASHL.mins(menu, tk.cls, ['detail']); tk.started = now - 70 * M; } }
    if (st === 'waiting') { tk.started = 0; tk.bay = ''; tk.attendants = []; }
    if (i === 10) { tk.addons.push({ svc: 'engine', reason: 'Oil residue on engine cover (photo)', price: menu.engine.prices[tk.cls] || 400, state: 'proposed', t: now - 5 * M }); }
    tickets.push(tk);
  }
  // incident example
  incidents.push({ id: 'in1', t: now - 6 * D, plate: vehicles[20].plate, kind: 'Damage claim', text: 'Customer reported a scratch on the rear bumper at collection. Check-in record shows the scratch already marked (photo 3). Shown to customer; accepted.', by: 'Joyce Mumbi', outcome: 'Closed — pre-existing, on check-in record', movedBy: '' });
  // fleet invoices: last month
  const lm = new Date(); lm.setDate(1); lm.setHours(0, 0, 0, 0); const lmEnd = lm.getTime() - 1; lm.setMonth(lm.getMonth() - 1);
  fleets.forEach((f, i) => { const ts = tickets.filter((x) => x.fleet === f.id && x.t >= lm.getTime() && x.t <= lmEnd); const amt = ts.reduce((a, x) => a + x.total, 0); if (amt) invoices.push({ id: 'inv' + i, fleet: f.id, no: 'MS-INV-' + (2026110 + i), period: lm.toLocaleString('en-GB', { month: 'long', year: 'numeric' }), issued: lmEnd + 36e5, due: lmEnd + 36e5 + f.terms * D, amount: amt, balance: i === 0 ? amt : 0, tickets: ts.map((x) => x.id), cu: 'KRACU0' + r.int(1000000, 9999999), paidAt: i === 1 ? lmEnd + 12 * D : 0 }); });
  const bundles = [{ id: 'bn1', plate: vehicles[8].plate, svc: 'full', total: 5, used: 2, sold: now - 20 * D, expires: now + 70 * D, price: 2750 }, { id: 'bn2', plate: vehicles[15].plate, svc: 'body', total: 10, used: 9, sold: now - 80 * D, expires: now + 10 * D, price: 2600 }];
  const advances = [{ id: 'adv1', staff: 's4', t: now - 2 * 36e5, amount: 200, note: 'Fare' }];
  const clock = {}; att.forEach((a) => { clock[a.id] = []; for (let d0 = 0; d0 < Math.min(60, (now - a.joined) / D); d0++) { if (r.chance(0.86) || d0 === 0) clock[a.id].push(K.sod(now - d0 * D)); } });
  return {
    settings: { name: 'Mto Safi Car Wash', site: 'Ngong Road, opposite Kenya Science Campus (sample)', pin: 'A000000555W', vatMode: 'non-vat', till: '000 000 (demo)', tolerance: 200, dailyMin: 868.44, float: 3000, loyalty: true, commissionAfterDiscount: true, cctv: 3, permits: [{ name: 'Nairobi County unified business permit', ref: 'UBP-2026-0000 (sample)', expires: new Date(new Date().getFullYear(), 11, 31).getTime() }, { name: 'Fire safety certificate', ref: 'FS-0000 (sample)', expires: now + 120 * D }, { name: 'ODPC registration (CCTV in use)', ref: 'Required if you run CCTV, whatever your size', expires: 0 }, { name: 'Effluent / oil interceptor check', ref: 'Interceptor cleaned monthly', expires: now + 20 * D }], retention: { photos: 30 }, waitAlert: 6, etaAlert: 45, ownerPhone: '0700 000 699' },
    menu, items, recipes, staff, bays, vehicles, fleets, tickets, closes, invoices, incidents, bundles, advances, clock, moves: [], petty: [], activity: [], messages: [],
  };
};
