/* Pentarch Fleet: sample SACCO, routes and 58 days of history. All names and businesses are fictional.  by Pentarch Systems */
(function (root, factory) {
  const api = factory(root.FL || (typeof require === 'function' ? require('./logic.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FLDATA = api;
})(typeof self !== 'undefined' ? self : this, function (FL) {
  'use strict';
  // path point: [lat, lng, place, km/h on the segment that ends here, 'jam' where traffic stops]
  const ROUTES = [
    { id: 'R237', code: '237', name: 'CBD – Thika', fare: 150, color: '#1f47b8', path: [
      [-1.2833, 36.8271, 'Odeon stage, CBD'], [-1.2795, 36.8300, 'Tom Mboya Street', 15, 'jam'], [-1.2720, 36.8330, 'Ngara', 22, 'jam'], [-1.2650, 36.8390, 'Pangani', 35],
      [-1.2560, 36.8440, 'Muthaiga', 55], [-1.2440, 36.8590, 'Allsops', 68], [-1.2330, 36.8730, 'Garden City', 72], [-1.2190, 36.8870, 'Roysambu', 72], [-1.2100, 36.9020, 'Githurai 44', 70],
      [-1.1960, 36.9180, 'Githurai 45', 70], [-1.1790, 36.9330, 'Kenyatta University', 72], [-1.1460, 36.9610, 'Ruiru', 74], [-1.1040, 37.0130, 'Juja', 74], [-1.0640, 37.0560, 'Witeithie', 72],
      [-1.0390, 37.0840, 'Thika Town stage', 28, 'jam']] },
    { id: 'R125', code: '125', name: 'CBD – Rongai', fare: 100, color: '#0f7a5a', path: [
      [-1.2864, 36.8250, 'Railways stage, CBD'], [-1.2930, 36.8240, 'Haile Selassie Avenue', 16, 'jam'], [-1.3020, 36.8210, 'Nyayo Stadium', 32], [-1.3110, 36.8130, 'Madaraka', 40],
      [-1.3190, 36.8060, 'Wilson Airport', 48], [-1.3270, 36.7930, 'Carnivore', 52], [-1.3380, 36.7760, 'Langata', 52], [-1.3480, 36.7640, 'Bomas', 42, 'jam'], [-1.3640, 36.7620, 'Multimedia University', 52],
      [-1.3800, 36.7600, 'Maasai Lodge turn', 50], [-1.3963, 36.7570, 'Rongai stage', 22, 'jam']] },
    { id: 'R110', code: '110', name: 'CBD – Kitengela', fare: 120, color: '#a3460f', path: [
      [-1.2885, 36.8285, 'Ambassadeur stage, CBD'], [-1.2970, 36.8270, 'Uhuru Highway', 24, 'jam'], [-1.3060, 36.8300, 'Nyayo roundabout', 34], [-1.3170, 36.8440, 'South B turn', 48],
      [-1.3260, 36.8620, 'Imara Daima', 62], [-1.3370, 36.8820, 'Cabanas', 70], [-1.3520, 36.9050, 'JKIA turn-off', 70], [-1.3790, 36.9300, 'Syokimau', 70], [-1.3940, 36.9450, 'Mlolongo', 40, 'jam'],
      [-1.4200, 36.9600, 'Signature Mall', 68], [-1.4440, 36.9690, 'Athi River', 66], [-1.4600, 36.9620, 'Namanga Road', 52], [-1.4740, 36.9600, 'Kitengela stage', 24, 'jam']] },
    { id: 'R111', code: '111', name: 'CBD – Ngong', fare: 100, color: '#7a3db8', path: [
      [-1.2860, 36.8235, 'Kencom stage, CBD'], [-1.2920, 36.8150, 'Haile Selassie / Uhuru', 18, 'jam'], [-1.2990, 36.8060, 'Kenyatta Hospital', 34], [-1.2995, 36.7880, 'Prestige Plaza', 30, 'jam'],
      [-1.2990, 36.7650, 'The Junction', 40], [-1.3010, 36.7500, 'Dagoretti Corner', 42], [-1.3110, 36.7270, 'Karen Road', 50], [-1.3240, 36.7090, 'Karen shops', 40, 'jam'],
      [-1.3400, 36.6850, 'Bulbul', 52], [-1.3530, 36.6700, 'Kibiko', 48], [-1.3610, 36.6570, 'Ngong Town stage', 22, 'jam']] },
    { id: 'RNK', code: 'NK', name: 'Nairobi – Nakuru Express', fare: 600, color: '#b8860b', path: [
      [-1.2840, 36.8230, 'Accra Road stage, CBD'], [-1.2700, 36.8090, 'Museum Hill', 28, 'jam'], [-1.2640, 36.8020, 'Westlands', 34, 'jam'], [-1.2560, 36.7700, 'Kangemi', 55],
      [-1.2560, 36.7310, 'Uthiru', 60], [-1.2470, 36.6700, 'Kikuyu turn', 70], [-1.1130, 36.6390, 'Limuru', 72], [-0.9000, 36.5400, 'Kinungi', 74], [-0.7170, 36.4330, 'Naivasha', 74],
      [-0.4980, 36.3180, 'Gilgil', 74], [-0.3800, 36.1700, 'Elementaita', 74], [-0.3031, 36.0800, 'Nakuru stage', 28, 'jam']] },
  ];

  const FIRST_M = ['Peter', 'John', 'Samuel', 'Daniel', 'Joseph', 'Brian', 'Kevin', 'Dennis', 'Collins', 'Victor', 'George', 'Patrick', 'Stephen', 'Moses', 'Erick', 'Felix', 'James', 'Paul', 'Charles', 'Isaac', 'Simon', 'Martin', 'Francis', 'Geoffrey', 'Anthony', 'Benard', 'Wycliffe', 'Kennedy'];
  const FIRST_F = ['Grace', 'Esther', 'Mary', 'Faith', 'Jane', 'Lucy', 'Mercy', 'Ann', 'Caroline', 'Purity'];
  const LAST = ['Kamau', 'Otieno', 'Mutua', 'Wekesa', 'Kiprono', 'Njoroge', 'Ouma', 'Mwangi', 'Odhiambo', 'Kariuki', 'Musyoka', 'Rotich', 'Simiyu', 'Wambua', 'Kosgei', 'Ndungu', 'Omondi', 'Barasa', 'Kimani', 'Chege', 'Mburu', 'Nyaga', 'Okoth', 'Kilonzo', 'Langat', 'Gitau', 'Maina', 'Ochieng'];
  const OWNERS = [
    ['Peter Kamau Njoroge', 3], ['Grace Wanjiru Mwangi', 2], ['John Otieno Ouma', 3], ['Esther Akinyi Odhiambo', 2], ['Samuel Kiprono Rotich', 3],
    ['Mary Nyambura Kariuki', 2], ['Daniel Mutua Musyoka', 2], ['Faith Chebet Kosgei', 3], ['Joseph Wekesa Simiyu', 2],
  ];
  const GARAGES = [
    { id: 'G1', name: 'Kariobangi Light Industries Motors', vatRegistered: false, phone: '0700 000 214' },
    { id: 'G2', name: 'Mombasa Road Auto Centre Ltd', vatRegistered: true, phone: '0700 000 388' },
    { id: 'G3', name: 'Thika Road Tyre & Brake Centre', vatRegistered: true, phone: '0700 000 512' },
    { id: 'G4', name: 'SACCO workshop, Kariobangi', vatRegistered: false, phone: '0700 000 101' },
  ];
  const INSURERS = ['Amani General Insurance', 'Pwani Assurance Ltd', 'Kilima Insurance Company'];
  const INSPECTION_ITEMS = [['tyres', 'Tyres and wheels, including the spare'], ['brakes', 'Foot brake and handbrake'], ['lights', 'Headlamps, brake lights and indicators'], ['wipers', 'Windscreen, wipers and washers'], ['mirrors', 'Mirrors'], ['belts', 'Seat belts at every seat'], ['limiter', 'Speed limiter working and sealed'], ['extinguisher', 'Fire extinguisher and first-aid kit'], ['triangles', 'Reflective warning triangles'], ['leaks', 'No fuel, oil or coolant leaks'], ['horn', 'Horn and dashboard warning lights'], ['body', 'Doors, body and seats secure']];
  const STATIONS = ['Allsops service station', 'Ruiru bypass station', 'Mlolongo highway station', 'Langata Road station', 'Ngong Road station', 'Naivasha highway station', 'Kariobangi North station'];

  function dieselPrice(iso) { return iso >= '2026-12-15' ? 224.76 : iso >= '2026-11-15' ? 227.76 : 217.86; }

  function seed(nowMs) {
    const now = nowMs || Date.now();
    const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const today = iso(now);
    const addD = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
    const r = mulberry(20261227);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const between = (a, b) => a + r() * (b - a);
    const int = (a, b) => Math.floor(between(a, b + 1));
    const r2 = FL.r2;
    const dayStart = (s) => new Date(s + 'T00:00:00').getTime();

    const settings = {
      name: 'Tujenge Line SACCO Ltd', type: 'sacco', regNo: 'CS/2011/•••41', kraPin: 'P051••••••K', office: 'Tujenge House, Kariobangi North, Nairobi', phone: '0700 000 100', email: 'office@tujengeline.example',
      speedLimit: 80, fuelTolerance: 15, gpsRetentionDays: 90, trackerOfflineMin: 30, bookingRetentionMonths: 12, hoursFrom: '05:00', hoursTo: '22:00', officers: ['Treasurer, Agnes Wairimu', 'Chairperson, Joseph Kibet', 'Secretary, Mercy Atieno'], docWarnDays: 30, idleAlertMin: 10, crewWages: { driver: 1000, conductor: 700 },
      levies: [
        { id: 'L1', name: 'SACCO management fee', basis: 'day', amount: 150 },
        { id: 'L2', name: 'Welfare fund', basis: 'day', amount: 30 },
        { id: 'L3', name: 'Nairobi seasonal parking ticket (by seats, paid by the 5th)', basis: 'band', amount: 0, bands: [{ maxSeats: 14, amount: 3650 }, { maxSeats: 42, amount: 5280 }, { maxSeats: 62, amount: 7200 }] },
        { id: 'L4', name: 'Tracking and speed limiter airtime', basis: 'month', amount: 1000 },
        { id: 'L5', name: 'Advance tax (KRA), per seat', basis: 'seat', amount: 60 },
        { id: 'L6', name: 'Insurance premium instalment', basis: 'insurance', amount: 0 },
        { id: 'L7', name: 'SACCO vehicle loan repayment', basis: 'loan', amount: 0 },
      ],
      payoutDay: 5,
    };

    const members = OWNERS.map(([name, n], i) => ({ id: 'M' + String(i + 1).padStart(2, '0'), memberNo: 'TL/' + String(112 + i * 17), name, phone: '0700 000 ' + String(400 + i * 13).padStart(3, '0'), payout: i % 3 === 2 ? 'bank' : 'mpesa', bank: i % 3 === 2 ? 'Bank account ••• ' + String(3000 + i * 377).slice(-4) : '', shares: 10000 * (2 + (i % 4)), joined: addD(today, -400 - i * 90), vehicles: n }));

    // vehicles
    const plates = ['KDA 214M', 'KDB 588Q', 'KDC 041T', 'KDD 772J', 'KDE 309L', 'KDF 615A', 'KDG 128R', 'KDH 940C', 'KDJ 356W', 'KDK 703B', 'KDL 467S', 'KDM 019P', 'KDN 832H', 'KDP 275E', 'KDQ 601K', 'KDR 148G', 'KDS 993N', 'KDT 520D', 'KDU 337F', 'KDV 784X', 'KDW 062Y', 'KDX 419U', 'KCZ 873V', 'KDY 230Z'];
    const routePlan = ['R237', 'R237', 'R237', 'R237', 'R237', 'R237', 'R125', 'R125', 'R125', 'R125', 'R125', 'R110', 'R110', 'R110', 'R110', 'R110', 'R111', 'R111', 'R111', 'R111', 'R111', 'R111', 'RNK', 'RNK'];
    const vehicles = []; let oi = 0, oc = 0;
    for (let i = 0; i < 24; i++) {
      const routeId = routePlan[i]; const company = routeId === 'RNK';
      let ownerId = null; if (!company) { ownerId = members[oi].id; oc++; if (oc >= OWNERS[oi][1]) { oi = Math.min(oi + 1, members.length - 1); oc = 0; } }
      const big = company; const model = big ? pick(['Isuzu NQR 33-seater', 'Isuzu FRR 33-seater']) : pick(['Toyota Hiace 14-seater', 'Toyota Hiace 14-seater', 'Nissan Caravan NV350 14-seater']);
      const payModel = company ? 'salary' : i % 4 === 3 ? 'salary' : 'target';
      const fare = ROUTES.find((x) => x.id === routeId).fare;
      const target = routeId === 'R237' ? 5000 : routeId === 'R110' ? 4500 : 4000;
      const v = {
        id: 'V' + String(i + 1).padStart(2, '0'), reg: plates[i], model, seats: big ? 33 : 14, routeId, ownerId, payModel, target: payModel === 'target' ? target : 0, expectedNet: payModel === 'salary' ? (big ? 17000 : 4500) : 0,
        till: String(5210400 + i * 37), status: 'active', odo: int(88000, 310000), kmplNorm: big ? 5.2 : model.startsWith('Nissan') ? 9.4 : 9.0, tankL: big ? 200 : 70, fuel: 'Diesel', year: big ? int(2019, 2022) : int(2015, 2021),
        serviceIntervalKm: 5000, lastServiceKm: 0, lastServiceDate: '', insurancePremium: big ? 210000 : int(11, 16) * 10000, loanMonthly: i % 3 === 0 ? int(4, 9) * 5000 : 0, idleBurn: big ? 1.6 : 0.9,
        heavyFoot: [2, 9, 13, 22].includes(i) ? 1.2 : 0.95 + r() * 0.08, idler: [4, 17].includes(i), siphon: [7, 19].includes(i),
        docs: {}, driverId: null, conductorId: null, fareAvg: fare,
      };
      v.lastServiceKm = v.odo - int(500, 5600);
      const ins = pick(INSURERS);
      v.docs = {
        inspection: { expiry: addD(today, int(40, 330)), ref: 'NTSA-INS-' + int(100000, 999999) },
        insurance: { expiry: addD(today, int(35, 300)), ref: 'PSV/' + int(10000, 99999) + '/26', insurer: ins, cover: big ? 'PSV comprehensive' : pick(['PSV comprehensive', 'PSV comprehensive', 'PSV third party']) },
        rsl: { expiry: addD(today, int(60, 340)), ref: 'RSL-' + int(1000000, 9999999) },
        limiter: { expiry: addD(today, int(45, 320)), ref: 'SLC-' + int(100000, 999999), vendor: 'Licensed limiter vendor' },
      };
      vehicles.push(v);
    }
    // deliberate compliance situations
    vehicles[5].docs.insurance.expiry = addD(today, -3);
    vehicles[11].docs.inspection.expiry = addD(today, 9);
    vehicles[16].docs.inspection.expiry = addD(today, 21);
    vehicles[2].docs.limiter.expiry = addD(today, 14);
    vehicles[20].docs.rsl.expiry = addD(today, -11);
    vehicles[14].status = 'garage';
    vehicles[8].odo = vehicles[8].lastServiceKm + 5350; // service overdue
    vehicles[19].odo = vehicles[19].lastServiceKm + 4600; // due soon

    // crew
    const crew = []; let n = 0; const used = new Set();
    const name = (female) => { let s; do { s = (female ? pick(FIRST_F) : pick(FIRST_M)) + ' ' + pick(LAST); } while (used.has(s)); used.add(s); return s; };
    vehicles.forEach((v, i) => {
      const d = { id: 'C' + String(++n).padStart(3, '0'), name: name(false), role: 'driver', phone: '0700 000 ' + String(600 + n).slice(-3), idNo: '2•••••' + int(10, 99), dlNo: 'DL-' + int(1000000, 9999999), dlClass: v.seats > 14 ? 'C, D1 (PSV)' : 'B, D1 (PSV)', dlExpiry: addD(today, int(90, 900)), badgeNo: 'PSV-D-' + int(10000, 99999), badgeExpiry: addD(today, int(40, 330)), vehicleId: v.id, status: 'active', joined: addD(today, -int(60, 1400)) };
      crew.push(d); v.driverId = d.id;
      const c = { id: 'C' + String(++n).padStart(3, '0'), name: name(i % 5 === 1), role: 'conductor', phone: '0700 000 ' + String(600 + n).slice(-3), idNo: '3•••••' + int(10, 99), dlNo: '', dlClass: '', dlExpiry: '', badgeNo: 'PSV-C-' + int(10000, 99999), badgeExpiry: addD(today, int(40, 330)), vehicleId: v.id, status: 'active', joined: addD(today, -int(30, 1100)) };
      if (v.routeId !== 'RNK' || i === 22) { crew.push(c); v.conductorId = c.id; } else { n--; used.delete(c.name); }
    });
    // relief crew and compliance situations
    crew.push({ id: 'C' + String(++n).padStart(3, '0'), name: name(false), role: 'driver', phone: '0700 000 7' + String(n).slice(-2), idNo: '2•••••58', dlNo: 'DL-' + int(1000000, 9999999), dlClass: 'B, D1 (PSV)', dlExpiry: addD(today, 410), badgeNo: 'PSV-D-' + int(10000, 99999), badgeExpiry: addD(today, 200), vehicleId: '', status: 'active', joined: addD(today, -210) });
    crew[6].badgeExpiry = addD(today, 12); crew[19].badgeExpiry = addD(today, -6); crew[30].dlExpiry = addD(today, 25);

    // history
    const collections = [], fuel = [], trips = [], till = [];
    const start = addD(today, -57);
    const nowMin = (now - dayStart(today)) / 60000;
    vehicles.forEach((v, vi) => {
      const rt = ROUTES.find((x) => x.id === v.routeId); const prep = FL.prepRoute(rt);
      const restDow = vi % 7;
      for (let k = 0; k <= 57; k++) {
        const date = addD(start, k); const dow = new Date(date + 'T12:00:00').getDay();
        const isToday = date === today;
        let worked = dow !== restDow || (dow === 0 && vi % 2 === 0);
        if (v.status === 'garage' && k >= 55) worked = false;
        if (r() < 0.03) worked = false;
        const rec = { id: 'D' + v.id + date.replace(/-/g, ''), date, vehicleId: v.id, worked, trips: 0, pax: 0, km: 0, mpesa: 0, mpesaN: 0, cash: 0, fuelCash: 0, tillCharges: 0, status: 'cleared', shortfallCharged: false, engineMin: 0, movingMin: 0, idleMin: 0, maxSpeed: 0, speedEvents: 0, driverId: v.driverId, conductorId: v.conductorId };
        if (worked) {
          const baseTrips = rt.id === 'R237' ? 6 : rt.id === 'R110' ? 6 : rt.id === 'RNK' ? 2 : 8;
          const turnover = rt.id === 'R237' ? 1.7 : rt.id === 'R110' ? 1.5 : rt.id === 'RNK' ? 1.05 : 1.3;
          let t = Math.max(1, baseTrips + int(-1, 1));
          const fracDay = isToday ? Math.max(0, Math.min(1, (nowMin - 330) / (21 * 60 - 330))) : 1;
          t = Math.round(t * fracDay);
          const load = dow === 0 ? between(0.6, 0.85) : between(0.78, 0.98);
          const pax = Math.round(t * v.seats * load * turnover);
          const fareMul = rt.id === 'RNK' ? 1 : rt.id === 'R237' || rt.id === 'R110' ? between(0.78, 0.86) : between(0.86, 0.94); // short hops and off-peak fares are lower
          const revenue = Math.round(pax * rt.fare * fareMul / 10) * 10;
          const mShare = between(0.68, 0.86);
          rec.trips = t; rec.pax = pax; rec.km = Math.round(t * prep.km + (t ? int(4, 9) : 0));
          rec.mpesa = Math.round(revenue * mShare / 10) * 10; rec.mpesaN = Math.round(pax * mShare);
          const fareEach = Math.round(rt.fare * fareMul); rec.tillCharges = r2(rec.mpesaN * FL.tillCharge(fareEach));
          rec.cash = isToday ? 0 : Math.round((revenue - rec.mpesa) * (v.siphon ? between(0.55, 0.8) : between(0.95, 1)) / 10) * 10;
          rec.movingMin = Math.round(rec.km / (rt.id === 'RNK' ? 52 : 30) * 60);
          rec.idleMin = Math.round(t * between(5, 11) * (v.idler ? 2.1 : 1));
          rec.engineMin = rec.movingMin + rec.idleMin;
          rec.maxSpeed = Math.round(Math.max(...rt.path.map((p) => p[3] || 0)) * v.heavyFoot * between(1.0, 1.06));
          rec.speedEvents = rec.maxSpeed > settings.speedLimit ? int(1, 4) : 0;
          // fuel: one fill at the end of the day
          if (!isToday && rec.km) {
            const eff = between(0.95, 1.05) * (v.siphon && r() < 0.14 ? 0.74 : 1);
            const litres = r2(rec.km / (v.kmplNorm * eff));
            const price = dieselPrice(date); const amount = r2(litres * price);
            v.odo += 0; // odometer advanced below
            const company = !v.ownerId;
            fuel.push({ id: 'F' + v.id + date.replace(/-/g, ''), date, t: dayStart(date) + (20 * 60 + int(0, 90)) * 60000, vehicleId: v.id, litres, price, amount, odo: 0, station: pick(STATIONS), paidBy: company ? 'SACCO fuel account' : 'Cash from collections', driverId: v.driverId, receipt: 'ETR ' + int(100000, 999999), review: null });
            if (!company) rec.fuelCash = amount;
          }
          if (isToday) rec.status = 'open';
          else if (k === 56) rec.status = r() < 0.55 ? 'declared' : 'cleared';
        } else rec.status = 'off';
        collections.push(rec);
        // today's M-Pesa till feed
        if (isToday && worked && rec.mpesaN) {
          let left = rec.mpesa; const fareEach = Math.round(rt.fare * fareMul0(rt));
          const nTx = Math.min(rec.mpesaN, 120);
          for (let j = 0; j < nTx; j++) {
            const amt = j === nTx - 1 ? Math.max(rt.fare / 2, left) : Math.min(left, fareEach * (r() < 0.12 ? 2 : 1));
            left -= amt; const tt = dayStart(today) + (330 + (nowMin - 330) * (j + 1) / (nTx + 1)) * 60000;
            till.push({ id: 'TX' + v.id + j, code: P_code(r), t: tt, vehicleId: v.id, amount: Math.max(10, Math.round(amt / 10) * 10), phone: '0700 000 ' + String(int(100, 999)), name: pick(FIRST_M.concat(FIRST_F)) + ' ' + pick(LAST)[0] + '.' });
            if (left <= 0) break;
          }
          rec.mpesa = till.filter((x) => x.vehicleId === v.id).reduce((s, x) => s + x.amount, 0);
          rec.mpesaN = till.filter((x) => x.vehicleId === v.id).length;
        }
        // trips for the last 7 days
        if (worked && k >= 54 && rec.trips) {
          let paxLeft = rec.pax; const dur = Math.round(prep.min / v.heavyFoot);
          let tt = dayStart(date) + (330 + vi * 3) * 60000;
          for (let j = 0; j < rec.trips; j++) {
            const p = j === rec.trips - 1 ? paxLeft : Math.min(paxLeft, Math.round(rec.pax / rec.trips + int(-1, 1)));
            paxLeft -= p; const dep = tt; const arr = dep + dur * 60000;
            trips.push({ id: 'T' + v.id + date.replace(/-/g, '') + j, date, vehicleId: v.id, routeId: rt.id, dir: j % 2 ? 'in' : 'out', dep, arr, pax: Math.max(0, p), km: r2(prep.km), driverId: v.driverId });
            tt = arr + int(8, 15) * 60000;
          }
        }
      }
    });
    function fareMul0(rt) { return rt.id === 'RNK' ? 1 : rt.id === 'R237' || rt.id === 'R110' ? 0.82 : 0.9; }
    function P_code(rr) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'T'; for (let i = 0; i < 9; i++) s += A[Math.floor(rr() * A.length)]; return s; }

    // odometers: walk back from the current reading through each day's km
    vehicles.forEach((v) => {
      let odo = v.odo; const cols = collections.filter((c) => c.vehicleId === v.id).sort((a, b) => (a.date < b.date ? 1 : -1));
      cols.forEach((c) => { const f = fuel.find((x) => x.vehicleId === v.id && x.date === c.date); if (f) f.odo = odo; odo -= c.km; });
    });
    // target shortfalls: older ones charged to crew, recent ones waiting
    const crewLedger = [];
    collections.forEach((c) => {
      const v = vehicles.find((x) => x.id === c.vehicleId); if (!c.worked || c.status === 'open' || v.payModel !== 'target') return;
      const res = FL.dayResult(c, v, settings);
      if (res.shortfall > 0 && c.date < addD(today, -2)) { c.shortfallCharged = true; crewLedger.push({ id: 'CL' + c.id, date: c.date, crewId: c.driverId, kind: 'shortfall', amount: res.shortfall, ref: v.reg + ' ' + c.date, settled: c.date < addD(today, -10) }); }
    });

    // job cards
    const jobs = []; let jn = 380;
    const SERVICE_LINES = (big) => [{ kind: 'part', desc: 'Engine oil 15W-40', qty: big ? 12 : 7, unit: 780 }, { kind: 'part', desc: 'Oil filter', qty: 1, unit: big ? 2400 : 1350 }, { kind: 'part', desc: 'Diesel filter', qty: 1, unit: big ? 3100 : 1800 }, { kind: 'part', desc: 'Air filter', qty: 1, unit: big ? 4200 : 2300 }, { kind: 'labour', desc: 'Service labour', qty: 1, unit: big ? 3500 : 2000 }];
    vehicles.forEach((v, vi) => {
      const sDate = addD(today, -int(3, 50));
      const sj = { id: 'J' + (++jn), no: 'JC-' + jn, vehicleId: v.id, opened: sDate, closed: sDate, type: 'Service', complaint: '5,000 km service', odo: v.lastServiceKm, garageId: vi % 3 === 0 ? 'G2' : 'G4', lines: SERVICE_LINES(v.seats > 14), status: 'Completed', payer: v.ownerId ? 'owner' : 'sacco', approvedBy: 'Fleet manager', notes: '' };
      v.lastServiceDate = sDate; jobs.push(sj);
      if (vi % 4 === 1) { const d = addD(today, -int(5, 40)); jobs.push({ id: 'J' + (++jn), no: 'JC-' + jn, vehicleId: v.id, opened: d, closed: addD(d, 1), type: 'Repair', complaint: pick(['Front brake pads worn', 'Clutch slipping on hills', 'Shock absorbers leaking', 'Alternator not charging']), odo: v.odo - int(600, 3000), garageId: pick(['G1', 'G3']), lines: [{ kind: 'part', desc: 'Replacement parts', qty: 1, unit: int(4, 18) * 1000 }, { kind: 'labour', desc: 'Labour', qty: int(2, 5), unit: 800 }], status: 'Completed', payer: v.ownerId ? 'owner' : 'sacco', approvedBy: 'Fleet manager', notes: '' }); }
    });
    vehicles.forEach((v) => { v.lastServiceKm = Math.min(v.lastServiceKm, v.odo); });
    jobs.push({ id: 'J' + (++jn), no: 'JC-' + jn, vehicleId: vehicles[14].id, opened: addD(today, -2), closed: '', type: 'Accident repair', complaint: 'Rear panel and tail lamp damaged in a minor collision at Cabanas', odo: vehicles[14].odo, garageId: 'G2', lines: [{ kind: 'part', desc: 'Rear tail lamp assembly', qty: 1, unit: 9800 }, { kind: 'part', desc: 'Body filler and paint', qty: 1, unit: 7500 }, { kind: 'labour', desc: 'Panel beating and spraying', qty: 1, unit: 12000 }], status: 'Awaiting approval', payer: 'owner', approvedBy: '', notes: 'Insurer notified; excess applies.' });
    jobs.push({ id: 'J' + (++jn), no: 'JC-' + jn, vehicleId: vehicles[3].id, opened: today, closed: '', type: 'Tyres', complaint: 'Two front tyres below legal tread depth', odo: vehicles[3].odo, garageId: 'G3', lines: [{ kind: 'part', desc: 'Tyre 195R15C', qty: 2, unit: 11500 }, { kind: 'labour', desc: 'Fitting, balancing and alignment', qty: 1, unit: 1500 }], status: 'Open', payer: 'owner', approvedBy: '', notes: '' });
    jobs.push({ id: 'J' + (++jn), no: 'JC-' + jn, vehicleId: vehicles[22].id, opened: addD(today, -1), closed: '', type: 'Repair', complaint: 'Air conditioning not cooling', odo: vehicles[22].odo, garageId: 'G2', lines: [{ kind: 'part', desc: 'AC gas recharge', qty: 1, unit: 6500 }, { kind: 'labour', desc: 'Diagnosis', qty: 1, unit: 2500 }], status: 'In progress', payer: 'sacco', approvedBy: 'Fleet manager', notes: '' });

    // fines and incidents
    const fines = []; let fn = 0;
    const addFine = (o) => fines.push(Object.assign({ id: 'FN' + (++fn), ref: 'INC-' + String(2600 + fn), notes: '' }, o));
    addFine({ date: addD(today, -41), vehicleId: vehicles[2].id, crewId: vehicles[2].driverId, type: 'Traffic fine', offence: 'Exceeding limit by 11–15 km/h', amount: 3000, payer: 'driver', status: 'deducted', location: 'Thika Road, Ruiru' });
    addFine({ date: addD(today, -33), vehicleId: vehicles[6].id, crewId: vehicles[6].conductorId, type: 'Traffic fine', offence: 'Touting', amount: 3000, payer: 'conductor', status: 'paid', location: 'Railways stage' });
    addFine({ date: addD(today, -28), vehicleId: vehicles[12].id, crewId: vehicles[12].conductorId, type: 'Traffic fine', offence: 'Failure to wear badge and uniform', amount: 2000, payer: 'conductor', status: 'deducted', location: 'Ambassadeur stage' });
    addFine({ date: addD(today, -24), vehicleId: vehicles[17].id, crewId: vehicles[17].driverId, type: 'Traffic fine', offence: 'Picking or dropping passengers at an undesignated place', amount: 3000, payer: 'driver', status: 'paid', location: 'Karen shops' });
    addFine({ date: addD(today, -20), vehicleId: vehicles[9].id, crewId: vehicles[9].driverId, type: 'County fine', offence: 'Parking outside the designated terminus', amount: 2000, payer: 'owner', status: 'paid', location: 'CBD' });
    addFine({ date: addD(today, -16), vehicleId: vehicles[13].id, crewId: vehicles[13].driverId, type: 'Speeding (GPS)', offence: 'GPS speed 87 km/h in an 80 km/h vehicle', amount: 0, payer: 'driver', status: 'warning', location: 'Mombasa Road, Cabanas' });
    addFine({ date: addD(today, -12), vehicleId: vehicles[1].id, crewId: vehicles[1].driverId, type: 'Traffic fine', offence: 'Driver using a mobile phone while moving', amount: 2000, payer: 'driver', status: 'unpaid', location: 'Pangani' });
    addFine({ date: addD(today, -9), vehicleId: vehicles[0].id, crewId: vehicles[0].driverId, type: 'Passenger complaint', offence: 'Overcharging at night, fare refunded', amount: 0, payer: 'driver', status: 'warning', location: 'Thika Town stage' });
    addFine({ date: addD(today, -6), vehicleId: vehicles[20].id, crewId: vehicles[20].driverId, type: 'Traffic fine', offence: 'Operating without a valid road service licence', amount: 5000, payer: 'owner', status: 'unpaid', location: 'Ngong Road', notes: 'Licence renewal pending with NTSA.' });
    addFine({ date: addD(today, -2), vehicleId: vehicles[14].id, crewId: vehicles[14].driverId, type: 'Accident', offence: 'Minor collision, rear damage, no injuries', amount: 0, payer: 'owner', status: 'disputed', location: 'Mombasa Road, Cabanas', notes: 'Police abstract OB 41/26/12. Claim lodged with insurer.' });
    addFine({ date: addD(today, -1), vehicleId: vehicles[22].id, crewId: vehicles[22].driverId, type: 'Speeding (GPS)', offence: 'GPS speed 91 km/h in an 80 km/h vehicle', amount: 0, payer: 'driver', status: 'warning', location: 'Naivasha highway' });

    // speeding alerts recorded by the tracker today
    const alerts = [
      { id: 'A1', t: now - 95 * 60000, vehicleId: vehicles[2].id, crewId: vehicles[2].driverId, speed: 88, limit: 80, place: 'Juja', status: 'new' },
      { id: 'A2', t: now - 52 * 60000, vehicleId: vehicles[13].id, crewId: vehicles[13].driverId, speed: 84, limit: 80, place: 'JKIA turn-off', status: 'new' },
      { id: 'A3', t: now - 180 * 60000, vehicleId: vehicles[9].id, crewId: vehicles[9].driverId, speed: 86, limit: 80, place: 'Wilson Airport', status: 'warned' },
    ].filter((a) => a.t > new Date(today + 'T00:00:00').getTime());

    // inspections: daily pre-trip checks by drivers (last 7 days) and weekly defect inspections by a mechanic (reg. 7)
    const ITEMS = INSPECTION_ITEMS.map((x) => x[0]);
    const inspections = [];
    vehicles.forEach((v, vi) => {
      for (let k = 6; k >= 0; k--) { const date = addD(today, -k); const c = collections.find((x) => x.vehicleId === v.id && x.date === date); if (!c || !c.worked) continue; if (r() < 0.12) continue;
        const fail = r() < 0.04 ? pick(ITEMS) : null;
        inspections.push({ id: 'IN' + v.id + date.replace(/-/g, ''), kind: 'pretrip', date, t: dayStart(date) + int(320, 350) * 60000, vehicleId: v.id, by: v.driverId, odo: 0, defects: fail ? [{ k: fail, note: 'Reported at the stage' }] : [], result: fail ? 'fail' : 'pass', jobId: null }); }
      const lastWeekly = vi === 10 ? 11 : int(0, 6);
      for (let w = 0; w < 8; w++) { const date = addD(today, -(lastWeekly + w * 7)); inspections.push({ id: 'IW' + v.id + date.replace(/-/g, ''), kind: 'weekly', date, t: dayStart(date) + 10 * 3600000, vehicleId: v.id, by: 'SACCO workshop mechanic', odo: 0, defects: [], result: 'pass', jobId: null }); }
    });
    // a tracker that has stopped sending data
    vehicles.forEach((v) => { v.trackerLast = null; });
    vehicles[17].trackerLast = now - 185 * 60000;
    // one fare reversed by a passenger this morning
    const rv = till.find((x) => x.vehicleId === vehicles[0].id); if (rv) { rv.status = 'reversed'; rv.reversedAt = rv.t + 40 * 60000; const c0 = collections.find((x) => x.vehicleId === vehicles[0].id && x.date === today); c0.mpesa -= rv.amount; c0.mpesaN -= 1; }

    // fuel limits per vehicle (fuel-card style monthly caps)
    vehicles.forEach((v) => { v.fuelLimitL = v.seats > 14 ? 2000 : 950; v.fuelLimitKes = Math.round(v.fuelLimitL * 226 / 1000) * 1000; });
    vehicles[7].fuelLimitL = 340; vehicles[7].fuelLimitKes = 78000;
    // passenger manifests and second drivers for long-distance trips (NTSA directive, Nov 2026; PSV Regulations reg. 11)
    const relief = crew.find((c) => c.role === 'driver' && !c.vehicleId);
    trips.filter((t) => t.routeId === 'RNK').forEach((t, ti) => {
      t.driver2Id = relief ? relief.id : null; const v = vehicles.find((x) => x.id === t.vehicleId); const n = Math.min(t.pax, v.seats);
      const stops = ['Nairobi', 'Limuru', 'Naivasha', 'Gilgil', 'Nakuru']; const dirStops = t.dir === 'out' ? stops : stops.slice().reverse();
      t.manifest = Array.from({ length: n }, (_, k) => ({ seat: k + 1, name: pick(FIRST_M.concat(FIRST_F)) + ' ' + pick(LAST), phone: '0700 000 ' + String(int(100, 999)), from: dirStops[0], to: k % 7 === 3 ? dirStops[2] : dirStops[4], ticket: 'TK' + t.id.slice(-8) + String(k + 1).padStart(2, '0'), paid: k % 5 === 0 ? 'Cash' : 'M-Pesa ' + P_code(r) }));
    });
    const day0 = (s) => new Date(s + 'T00:00:00').getTime();
    // county seasonal tickets: paid for this month except one vehicle that missed the 5th
    vehicles.forEach((v, i) => { v.countyPaid = today.slice(0, 7); v.countyRef = 'NCC-SP-' + String(int(100000, 999999)); }); vehicles[5].countyPaid = addD(today.slice(0, 7) + '-01', -1).slice(0, 7);
    // one long-distance bus ran its busiest day without the relief driver
    const legs = {}; trips.filter((t) => t.routeId === 'RNK' && t.date < today).forEach((t) => { const k = t.date + '|' + t.vehicleId; (legs[k] = legs[k] || []).push(t); });
    const hrs = (ls) => ls.reduce((a, t) => a + (t.arr - t.dep) / 36e5, 0);
    const busiest = Object.values(legs).sort((x, y) => hrs(y) - hrs(x))[0];
    if (busiest) { busiest.sort((x, y) => x.dep - y.dep); const short = 8.4 - hrs(busiest); if (short > 0) busiest[busiest.length - 1].arr += Math.round(short * 36e5); busiest.forEach((t) => { t.driver2Id = null; }); }
    // fuel cards: per-fill cap at the tank size, fuelling hours 05:00 to 22:00; one card reported lost and stopped
    vehicles.forEach((v, i) => { v.fuelCard = { no: 'FC-' + String(4400 + i * 7), status: 'active', perFillL: v.tankL, hoursFrom: '05:00', hoursTo: '22:00' }; });
    const bigV = vehicles.filter((v) => !v.ownerId); const lost = bigV[bigV.length - 1]; lost.fuelCard.status = 'stopped'; const lastLost = fuel.filter((f) => f.vehicleId === lost.id).sort((a, b) => b.t - a.t)[0]; lost.fuelCard.stoppedAt = lastLost ? lastLost.t - 3 * 3600e3 : day0(addD(today, -1)); lost.fuelCard.stopNote = 'Card reported lost by the driver';
    const night = fuel.filter((f) => f.vehicleId === bigV[0].id && f.paidBy === 'SACCO fuel account').sort((a, b) => b.t - a.t)[0]; if (night) { night.t = day0(night.date) + (23 * 60 + 35) * 60000; }
    // work tickets: charters of SACCO buses and use of company vehicles, charged per km
    const workTickets = []; const bigs = vehicles.filter((v) => !v.ownerId);
    const WT = [['Charter', 'Kijiji Primary School', 'School trip to Nakuru National Park', 'Nakuru', 3], ['Charter', 'Neema Church Kariobangi', 'Youth camp transport', 'Naivasha', 6], ['Staff transport', 'SACCO office', 'Staff to the annual general meeting venue', 'Thika', 1], ['Charter', 'Upendo Women Group', 'Wedding guests', 'Machakos', 9], ['Charter', 'Mlango Kubwa Football Club', 'Away match', 'Kitengela', 13]];
    WT.forEach(([type, dept, purpose, dest, ago], i) => {
      const v = bigs[i % bigs.length]; const out = addD(today, -ago); const odoOut = v.odo - int(800, 4000); const kmT = int(140, 420);
      workTickets.push({ id: 'WT' + (i + 1), no: 'WT-' + String(1040 + i), type, dept, costCentre: type === 'Charter' ? 'Private hire' : 'Administration', purpose, dest, depart: out + 'T07:00', ret: out + 'T19:00', pax: int(20, 33), vehicleId: v.id, driverId: v.driverId, status: 'Closed', requestedBy: dept, approvedBy: 'Fleet manager', odoOut, odoIn: odoOut + kmT, fuelL: Math.round(kmT / 5.2), ratePerKm: type === 'Charter' ? 140 : 0, notes: '' });
    });
    workTickets.push({ id: 'WT6', no: 'WT-1045', type: 'Charter', dept: 'Baraka Self Help Group', costCentre: 'Private hire', purpose: 'Funeral transport', dest: 'Murang\'a', depart: addD(today, 2) + 'T06:30', ret: addD(today, 2) + 'T20:00', pax: 30, vehicleId: '', driverId: '', status: 'Requested', requestedBy: 'Baraka Self Help Group', approvedBy: '', odoOut: 0, odoIn: 0, fuelL: 0, ratePerKm: 140, notes: 'Deposit to be paid by M-Pesa before departure' });
    workTickets.push({ id: 'WT7', no: 'WT-1046', type: 'Staff transport', dept: 'SACCO office', costCentre: 'Administration', purpose: 'Collect new tyres from Industrial Area', dest: 'Industrial Area', depart: today + 'T09:00', ret: today + 'T13:00', pax: 2, vehicleId: bigs[0].id, driverId: bigs[0].driverId, status: 'Approved', requestedBy: 'Workshop', approvedBy: 'Fleet manager', odoOut: 0, odoIn: 0, fuelL: 0, ratePerKm: 0, notes: '' });

    // November statements, already paid
    const data = { workTickets, inspections, settings, routes: ROUTES.map((x) => ({ id: x.id, code: x.code, name: x.name, fare: x.fare, color: x.color, path: x.path })), members, vehicles, crew, garages: GARAGES, collections, fuel, trips, till, jobs, fines, alerts, crewLedger, statements: [], log: [] };
    const prevMonth = addD(today.slice(0, 8) + '01', -1).slice(0, 7);
    const from = prevMonth + '-01'; const to = addD(today.slice(0, 8) + '01', -1);
    if (from >= start) members.forEach((m, i) => {
      const lines = vehicles.filter((v) => v.ownerId === m.id).map((v) => FL.vehicleStatement(v, data, from, to));
      data.statements.push({ id: 'ST-' + prevMonth.replace('-', '') + '-' + m.id, no: 'OS/' + prevMonth.replace('-', '/') + '/' + String(i + 1).padStart(3, '0'), ownerId: m.id, from, to, lines, net: r2(FL.sum(lines, (l) => l.net)), status: 'paid', createdAt: to, approvedAt: to, paidAt: addD(to, 5), method: m.payout === 'bank' ? 'Bank transfer (EFT)' : 'M-Pesa B2C', payRef: m.payout === 'bank' ? 'EFT' + int(100000, 999999) : P_code(r) });
    });
    data.log.push({ t: now - 3600000, who: 'System', what: 'Demo data created' });
    return data;
  }
  function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  return { seed, ROUTES, dieselPrice, INSPECTION_ITEMS };
});
