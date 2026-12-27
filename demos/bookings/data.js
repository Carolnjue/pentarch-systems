/* Pentarch Bookings — sample businesses. Five fictional Kenyan businesses; every person and number is made up. */
(function () {
  const { rng, D, H, M, sod } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Halima', 'Tony', 'Joy', 'Kelvin', 'Sharon', 'Abdi', 'Grace', 'Peter', 'Akinyi', 'Mark', 'Nekesa', 'Hassan', 'Lilian', 'George', 'Zawadi', 'Allan', 'Chebet', 'Duncan', 'Esther', 'Omar', 'Ruth'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Ali', 'Mohamed', 'Onyango', 'Wairimu', 'Kimani', 'Langat', 'Omondi'];
  const wk = (a, b, sat, sun) => ({ 0: sun ? [sun] : [], 1: [[a, b]], 2: [[a, b]], 3: [[a, b]], 4: [[a, b]], 5: [[a, b]], 6: sat ? [sat] : [] });
  const lunch = { 1: [[780, 840]], 2: [[780, 840]], 3: [[780, 840]], 4: [[780, 840]], 5: [[780, 840]] };
  const P = {
    salon: { name: 'Kito Hair & Beauty', area: 'Kilimani, Nairobi', noun: 'stylist', staffWord: 'Stylists', clientWord: 'Clients', icon: 'scissors',
      staff: [['Akinyi Otieno', 'Senior stylist', '#5b3cc4'], ['Wambui Kariuki', 'Braider', '#c0392b'], ['Halima Ali', 'Nail technician', '#14784a'], ['Joy Mutua', 'Stylist', '#9b5c00']],
      hours: wk(480, 1140, [480, 1140], [600, 960]),
      services: [['Wash and blow-dry', 'Hair', 60, 0, 1500, ['pct', 30], [0, 3]], ['Silk press', 'Hair', 90, 15, 3500, ['pct', 30], [0, 3]], ['Knotless braids (mid-back)', 'Braids', 300, 15, 7000, ['fixed', 2000], [1]], ['Cornrows', 'Braids', 120, 15, 2500, ['pct', 30], [1, 3]], ['Loc retwist', 'Hair', 120, 15, 3000, ['pct', 30], [0, 1]], ['Gel manicure', 'Nails', 60, 0, 1800, ['none', 0], [2]], ['Acrylic full set', 'Nails', 90, 15, 3500, ['pct', 30], [2]], ['Pedicure', 'Nails', 60, 0, 2000, ['none', 0], [2]]],
      resources: [] },
    clinic: { name: 'Afya Bora Family Clinic', area: 'Ruaka, Kiambu', noun: 'clinician', staffWord: 'Clinicians', clientWord: 'Patients', icon: 'stethoscope',
      staff: [['Dr Peter Kimani', 'General practitioner', '#2a6fdb'], ['Dr Esther Wekesa', 'Dentist', '#5b3cc4'], ['Grace Langat', 'Physiotherapist', '#14784a']],
      hours: wk(480, 1020, [540, 780]), breaks: lunch,
      services: [['GP consultation', 'General', 20, 10, 1500, ['fixed', 500], [0]], ['Child wellness visit', 'General', 30, 0, 1500, ['fixed', 500], [0]], ['Dental check-up', 'Dental', 30, 10, 2000, ['fixed', 500], [1]], ['Scaling and polishing', 'Dental', 45, 15, 4500, ['pct', 25], [1]], ['Tooth filling', 'Dental', 60, 15, 6000, ['pct', 25], [1]], ['Physiotherapy session', 'Physio', 45, 15, 3000, ['fixed', 1000], [2]]],
      resources: [['Dental chair', 1, [2, 3, 4]]] },
    consultant: { name: 'Mizani Tax & Advisory', area: 'Upper Hill, Nairobi', noun: 'consultant', staffWord: 'Consultants', clientWord: 'Clients', icon: 'briefcase',
      staff: [['Omar Mohamed, CPA(K)', 'Tax partner', '#0d6a7d'], ['Lilian Wairimu', 'Tax associate', '#5b3cc4']],
      hours: wk(510, 1020), breaks: lunch,
      services: [['Tax health check (30 min)', 'Tax', 30, 15, 3000, ['pct', 50], [0, 1]], ['Income tax return review', 'Tax', 60, 15, 6000, ['pct', 50], [0, 1]], ['eTIMS set-up session', 'Compliance', 60, 15, 5000, ['pct', 50], [1]], ['Business advisory (1 hour)', 'Advisory', 60, 15, 10000, ['pct', 50], [0]], ['Online call (30 min)', 'Advisory', 30, 0, 2500, ['pct', 100], [0, 1]]],
      resources: [['Meeting room', 1, [1, 2, 3]]] },
    garage: { name: 'Gearbox Auto Care', area: 'Industrial Area, Nairobi', noun: 'mechanic', staffWord: 'Mechanics', clientWord: 'Customers', icon: 'car',
      staff: [['Moses Kilonzo', 'Lead mechanic', '#c0392b'], ['Duncan Korir', 'Mechanic', '#2a6fdb'], ['Abdi Hassan', 'Tyres and alignment', '#9b5c00']],
      hours: wk(480, 1050, [480, 840]), breaks: lunch,
      services: [['Minor service', 'Service', 90, 15, 6500, ['fixed', 1000], [0, 1]], ['Major service', 'Service', 240, 30, 18000, ['fixed', 3000], [0]], ['Engine diagnostics', 'Repairs', 60, 15, 3500, ['fixed', 1000], [0, 1]], ['Brake pads (front)', 'Repairs', 90, 15, 7500, ['fixed', 1500], [0, 1]], ['Wheel alignment and balancing', 'Tyres', 45, 15, 3000, ['none', 0], [2]], ['Pre-purchase inspection', 'Repairs', 60, 15, 4000, ['fixed', 1000], [0]]],
      resources: [['Service bay', 2, [0, 1, 2, 3, 5]], ['Alignment rig', 1, [4]]] },
    tutor: { name: 'Lugha Language & Music Studio', area: 'Lavington, Nairobi', noun: 'tutor', staffWord: 'Tutors', clientWord: 'Learners', icon: 'graduation-cap', note: 'Lessons for adults and university students',
      staff: [['Ruth Nduta', 'French tutor', '#5b3cc4'], ['George Onyango', 'Piano and guitar', '#14784a'], ['Zawadi Omondi', 'CPA revision tutor', '#9b5c00']],
      hours: wk(600, 1230, [540, 1020]),
      services: [['French conversation (1 hour)', 'Languages', 60, 0, 2000, ['pct', 50], [0]], ['DELF exam preparation', 'Languages', 90, 0, 3000, ['pct', 50], [0]], ['Piano lesson (45 min)', 'Music', 45, 15, 1800, ['pct', 50], [1]], ['Guitar lesson (45 min)', 'Music', 45, 15, 1800, ['pct', 50], [1]], ['CPA revision (90 min)', 'Professional', 90, 0, 2500, ['pct', 50], [2]]],
      resources: [['Piano room', 1, [2]]] },
  };
  // Kenya public holidays (Public Holidays Act). Eid dates follow the moon and are confirmed by gazette notice; election day 10 Aug 2027 is expected.
  const HOLIDAYS = [['2026-12-25', 'Christmas Day'], ['2026-12-26', 'Boxing Day'], ['2027-01-01', "New Year's Day"], ['2027-03-10', 'Idd-ul-Fitr (provisional)'], ['2027-03-26', 'Good Friday'], ['2027-03-29', 'Easter Monday'], ['2027-05-01', 'Labour Day'], ['2027-05-17', 'Idd-ul-Azha (provisional)'], ['2027-06-01', 'Madaraka Day'], ['2027-08-10', 'General election (expected)'], ['2027-10-11', 'Mazingira Day (for Sun 10 Oct)'], ['2027-10-20', 'Mashujaa Day'], ['2027-12-13', 'Jamhuri Day (for Sun 12 Dec)'], ['2027-12-25', 'Christmas Day'], ['2027-12-27', 'Boxing Day (expected, for Sun 26 Dec)']];
  window.BK_HOLIDAYS = HOLIDAYS;
  window.BK_TYPES = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.name]));
  window.BK_SEED = function (type) {
    type = type || 'salon'; const p = P[type]; const r = rng(type.length * 977 + 31);
    const now = Date.now(), today = sod(now); const MK = K.masker([]);
    const staff = p.staff.map(([name, role, colour], i) => ({ id: 's' + (i + 1), name, role, colour, hours: JSON.parse(JSON.stringify(p.hours)), breaks: JSON.parse(JSON.stringify(p.breaks || {})), off: [] }));
    if (staff[1]) staff[1].off.push({ from: today + 3 * D, to: today + 5 * D, reason: 'Annual leave' });
    const resources = (p.resources || []).map(([name, count], i) => ({ id: 'r' + (i + 1), name, count }));
    const services = p.services.map(([name, cat, dur, buffer, price, [kind, value], sIdx], i) => ({ id: 'v' + (i + 1), name, cat, dur, buffer, price, deposit: { kind, value }, staff: sIdx.map((j) => 's' + (j + 1)), resource: null, online: true }));
    const closed = HOLIDAYS.map(([iso, name]) => ({ day: new Date(iso + 'T00:00').getTime(), name, kind: 'Public holiday' }));
    if (type === 'salon') { const kb = services.find((v) => /Knotless/.test(v.name)); if (kb) { kb.name = 'Knotless braids'; kb.from = true; kb.variants = [{ id: 'sh', name: 'Shoulder length', dur: 240, price: 5000 }, { id: 'mb', name: 'Mid-back', dur: 300, price: 7000 }, { id: 'wa', name: 'Waist length', dur: 360, price: 9000 }]; } const sp = services.find((v) => v.name === 'Silk press'); if (sp) sp.staffMins = { s4: 105 }; if (staff[1]) staff[1].dailyCap = 3; }
    if (type === 'tutor' && services[0]) services[0].repeatable = true;
    if (type === 'clinic') services.forEach((v) => (v.payers = true));
    (p.resources || []).forEach(([, , vIdx], i) => vIdx.forEach((j) => { if (services[j]) services[j].resource = 'r' + (i + 1); }));
    const clients = Array.from({ length: 70 }, (_, i) => { const f = r.pick(FIRST), l = r.pick(LAST); return { id: 'c' + (i + 1), name: f + ' ' + l, phone: MK('07' + String(10000000 + i * 1234567 % 89999999)), email: r.chance(0.6) ? (f + '.' + l).toLowerCase() + '@mail.example' : '', noShows: 0, lateCancels: 0, notes: '', vehicle: type === 'garage' ? `K${'CDB'[i % 3]}${'ABCDEFGHJKLMNPQRSTUVWXYZ'[i % 24]} ${100 + ((i * 37) % 899)}${'ABCDEFGHJKLMNP'[i % 14]}` : '', since: today - r.int(20, 400) * D }; });
    const policy = { onePerService: true, alwaysRefund: type === 'clinic', depositMode: 'stk', minNotice: 2, maxAdvance: 30, step: 15, holdMins: 30, freeCancelHours: 24, lateCancelKeepsDeposit: true, noShowKeepsDeposit: true, maxReschedules: 2, rescheduleCutoffHours: 12, strictAfterNoShows: 2, blockAfterNoShows: 3, deskNeedsDeposit: false };
    const bookings = []; let seq = 2000;
    const mref = () => { let s = 'SL'; for (let i = 0; i < 8; i++) s += 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'[Math.floor(r() * 34)]; return s; };
    const make = (svc, st, start, client, status, extra = {}) => {
      const payer = svc.payers ? (r.chance(0.35) ? 'sha' : r.chance(0.15) ? 'insurer' : 'cash') : 'cash'; const dep = BKL.depositFor(svc, client, policy, payer, extra.variantId); const dur = BKL.durFor(svc, st.id, extra.variantId); const created = Math.min(start - r.int(2, 9 * 24) * H, now - 10 * M);
      const b = { id: 'b' + (++seq), ref: 'BK-' + seq, clientId: client.id, serviceId: svc.id, staffId: st.id, resourceId: svc.resource, start, end: start + dur * M, buffer: svc.buffer, price: BKL.priceFor(svc, extra.variantId), payer, status, source: r.chance(0.62) ? 'online' : 'desk', created, reschedules: 0, deposit: { due: dep.amount, paid: dep.amount && r.chance(0.92) ? dep.amount : 0, receipt: '', refunded: 0, forfeited: 0 }, payment: null, sent: {}, history: [{ t: created, what: 'Booked' }], notes: '', ...extra };
      if (type === 'garage') b.vehicle = { plate: client.vehicle, model: r.pick(['Toyota Fielder', 'Toyota Probox', 'Mazda Demio', 'Nissan X-Trail', 'Subaru Forester', 'Honda Fit', 'Toyota Prado']), mileage: r.int(40, 260) * 1000 };
      if (status === 'confirmed' && start > now && r.chance(0.55)) b.clientConfirmed = start - 30 * H < now ? now - r.int(1, 20) * H : 0;
      if (b.deposit.paid) { b.deposit.receipt = mref(); b.history.push({ t: created + 2 * M, what: 'Deposit ' + K.kes(b.deposit.paid) + ' paid by M-Pesa' }); }
      bookings.push(b); return b;
    };
    for (let day = today - 21 * D; day <= today + 14 * D; day += D) {
      const busy = day < today ? 0.62 : day === today ? 0.66 : Math.max(0.15, 0.6 - (day - today) / D * 0.03);
      services.forEach(() => {}); // keep order stable
      staff.forEach((st) => {
        let guard = 0;
        for (;;) {
          if (++guard > 14) break;
          const svcs = services.filter((v) => v.staff.includes(st.id)); const svc = r.pick(svcs);
          const vid = svc.variants ? r.pick(svc.variants).id : ''; const free = BKL.slots({ service: svc, staffId: st.id, day, staffList: staff, bookings, resources, policy, now: day - D, closed, variantId: vid });
          if (!free.length) break;
          const used = bookings.filter((b) => b.staffId === st.id && sod(b.start) === day).reduce((s, b) => s + b.end - b.start + (b.buffer || 0) * M, 0);
          const work = BKL.windows(st, day).reduce((s, [a, b]) => s + b - a, 0); if (!work || used / work > (type === 'salon' && st.id === 's2' && day > today + D ? busy * 0.35 : busy)) break;
          const slot = free[Math.floor(r() * free.length)]; const c = clients[Math.floor(r() * clients.length)];
          const end = slot.start + svc.dur * M;
          let status = 'confirmed';
          if (end < now) status = r.chance(0.07) ? 'no_show' : r.chance(0.09) ? 'cancelled' : 'completed';
          else if (slot.start < now) status = 'arrived';
          const b = make(svc, st, slot.start, c, status, vid ? { variantId: vid } : {});
          if (status === 'completed') { const bal = BKL.balanceDue(b); b.payment = bal > 0 ? { amount: bal, method: r.chance(0.8) ? 'M-Pesa' : 'Cash', receipt: mref(), t: end } : null; b.history.push({ t: slot.start - 5 * M, what: 'Checked in' }, { t: end, what: 'Completed' + (bal > 0 ? ', balance ' + K.kes(bal) + ' paid' : '') }); }
          if (status === 'no_show') { c.noShows++; b.deposit.forfeited = b.deposit.paid; b.history.push({ t: slot.start + 30 * M, what: 'Marked no-show' + (b.deposit.paid ? ', deposit kept' : '') }); }
          if (status === 'cancelled') { const late = r.chance(0.35); b.late = late; if (late) { c.lateCancels++; b.deposit.forfeited = b.deposit.paid; } else b.deposit.refunded = b.deposit.paid; b.history.push({ t: slot.start - (late ? 5 : 40) * H, what: late ? 'Cancelled late, deposit kept' : 'Cancelled, deposit refunded' }); }
          if (status === 'arrived') b.history.push({ t: slot.start - 4 * M, what: 'Checked in' });
          if (status === 'confirmed' && slot.start - now < 24 * H && b.created < slot.start - 24 * H) b.sent[24] = true;
        }
      });
    }
    // one booking awaiting deposit (held), and the reminder state of the next day
    const fut = bookings.filter((b) => b.status === 'confirmed' && b.start > now + 26 * H && b.deposit.due);
    if (fut[0]) { fut[0].status = 'held'; fut[0].deposit.paid = 0; fut[0].deposit.receipt = ''; fut[0].holdUntil = now + 22 * M; fut[0].source = 'online'; fut[0].created = now - 8 * M; fut[0].history = [{ t: now - 8 * M, what: 'Booked online — waiting for the M-Pesa deposit' }]; }
    const repeat = clients[4]; repeat.noShows = Math.max(repeat.noShows, 2); repeat.notes = 'Two missed appointments: full prepayment applies.';
    const blocked = clients[9]; blocked.noShows = Math.max(blocked.noShows, 3); blocked.notes = 'Online booking blocked after three no-shows. Book at the desk only.';
    const svcA = services[0], svcB = services[1] || services[0];
    const waitlist = [
      { id: 'w1', clientId: clients[12].id, serviceId: svcA.id, staffId: svcA.staff[0], from: today + 1 * D, to: today + 3 * D, part: 'any', created: now - 2 * D, status: 'waiting', offers: [] },
      { id: 'w2', clientId: clients[17].id, serviceId: svcA.id, staffId: 'any', from: today, to: today + 6 * D, part: 'evening', created: now - 1 * D, status: 'waiting', offers: [] },
      { id: 'w3', clientId: clients[21].id, serviceId: svcB.id, staffId: 'any', from: today + 1 * D, to: today + 10 * D, part: 'morning', created: now - 5 * H, status: 'waiting', offers: [] },
    ];
    if (type === 'tutor') { const sv = services[0], st = staff[0], c = clients[30]; const first = sod(now) + ((8 - new Date(now).getDay()) % 7 || 7) * D + 17 * H; const sr = BKL.series({ start: first, weeks: 6, check: (t) => (BKL.closedOn(t, closed) ? 'Closed: ' + BKL.closedOn(t, closed).name : !BKL.fits({ service: sv, staff: st, start: t, bookings, resources, now }) ? 'Taken' : '') }); sr.ok.forEach((t, i) => make(sv, st, t, c, 'confirmed', { seriesId: 'sr1', seriesN: (i + 1) + ' of ' + sr.ok.length, source: 'desk' })); }
    const rules = [{ id: 'rm1', hours: 24, channel: 'SMS', on: true }, { id: 'rm2', hours: 2, channel: 'WhatsApp', on: true }];
    const tpl = { confirm: type === 'clinic' ? 'Hi {{name}}, your appointment at {{biz}} is booked for {{when}}. Ref {{ref}}. Change or cancel: pentarch.bookings/m/{{ref}}' : 'Hi {{name}}, your {{service}} at {{biz}} is booked for {{when}} with {{staff}}. Ref {{ref}}. Change or cancel: pentarch.bookings/m/{{ref}}', reminder: type === 'clinic' ? 'Reminder: your appointment at {{biz}} {{when}}. Reply 1 to confirm, 2 to change. pentarch.bookings/m/{{ref}}' : 'Reminder: {{service}} at {{biz}} {{when}}. Reply 1 to confirm, 2 to change. pentarch.bookings/m/{{ref}}', status: 'Hi {{name}}, {{biz}}: your {{vehicle}} is {{status}}. Ref {{ref}}.', waitlist: 'A slot opened: {{service}} {{when}} at {{biz}}. First to claim gets it: pentarch.bookings/w/{{id}}' };
    return { type, biz: { name: p.name, area: p.area, noun: p.noun, staffWord: p.staffWord, clientWord: p.clientWord, icon: p.icon, note: p.note || '', kraPin: 'P051•••••72Q', till: '5123••', vatRegistered: type === 'consultant', etimsPrefix: 'KRAMW01740', privacy: type === 'clinic' ? 'Afya Bora Family Clinic keeps your name, phone and the type of visit to manage your appointment. Health details are recorded only by your clinician, in your file at the clinic. You can ask for a copy or to have your booking details removed.' : 'We keep your name and phone number to manage your bookings and send reminders. We do not send marketing without your consent. Ask us for a copy of your details or to remove them.', odpc: type === 'clinic' ? 'ODPC certificate no. DC-•••-2025 (demo)' : '' }, staff, services, resources, clients, bookings, waitlist, policy, rules, tpl, closed, smsRate: 0.5, waRate: 0.52, outbox: [], daraja: [], activity: [{ id: 'a1', t: now - 3 * H, msg: 'Reminders sent for tomorrow\u2019s bookings', kind: 'ok' }], seq: seq + 10 };
  };
})();
