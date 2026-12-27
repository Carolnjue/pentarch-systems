/* Pentarch Events & Tickets — sample data. A fictional Nairobi promoter; every person, venue and number is made up. */
(function () {
  const { rng, D, H, M, sod } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Halima', 'Tony', 'Joy', 'Kelvin', 'Sharon', 'Abdi', 'Grace', 'Peter', 'Akinyi', 'Mark', 'Nekesa', 'Hassan', 'Lilian', 'George', 'Zawadi', 'Allan', 'Chebet', 'Duncan', 'Esther', 'Omar', 'Ruth'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Ali', 'Mohamed', 'Onyango', 'Wairimu', 'Kimani', 'Langat', 'Omondi', 'Nduta', 'Mbugua', 'Jeptoo', 'Gitau', 'Adhiambo'];
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  window.EV_SEED = function () {
    const r = rng(2712);
    const now = Date.now(), today = sod(now);
    const MK = K.masker([]);
    const used = new Set();
    const code = () => { for (;;) { let s = ''; for (let i = 0; i < 8; i++) s += ALPHA[Math.floor(r() * ALPHA.length)]; s = s.slice(0, 4) + '-' + s.slice(4); if (!used.has(s)) { used.add(s); return s; } } };
    const mref = () => { let s = 'SL'; for (let i = 0; i < 8; i++) s += 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'[Math.floor(r() * 34)]; return s; };
    const person = () => { const f = r.pick(FIRST), l = r.pick(LAST); const optIn = r.chance(0.38); return { name: f + ' ' + l, phone: MK('07' + r.int(10000000, 99999999)), email: (f + '.' + l).toLowerCase() + '@mail.example', optIn, optAt: 0 }; };

    const settings = { org: 'Sauti Live Productions', city: 'Nairobi', kraPin: 'P052•••••41K', paybill: '4170••', account: 'Event code', payoutTo: 'Mwangaza Bank ••4410 (Westlands branch)', vatRegistered: true, feeMode: 'absorb', bookingFee: 50, smsRate: 0.5, tariff: EVL.TARIFF.map((x) => x.slice()), compLimit: 40, reservePct: 30, scanRate: 500, settleHours: 72, perPhone: 10, retainMonths: 24, promoSender: '20••• (shortcode)', etimsPrefix: 'KRAMW01720', senderId: 'SAUTILIVE', smsTpl: 'Hi {{name}}, your {{event}} ticket: {{link}} Show the QR at the gate. Code {{code}}. Buy only from {{org}}.', emailTpl: 'Your tickets for {{event}} are attached. Doors open {{doors}} at {{venue}}.', refundTerms: 'Cancelled event: full refund to your M-Pesa number, booking fee included. Postponed event: your ticket stays valid for the new date, or ask for a refund within 7 days of the new date being announced. Your rights under the Consumer Protection Act are not affected.', dayTpl: 'Today: {{event}}. Doors {{doors}}. Use the {{gate}}. Open your ticket link before you reach the gate and turn the screen brightness up. {{org}}' };

    const events = [
      { id: 'e1', slug: 'mvule-nights', name: 'Mvule Nights: Benga Revival', kind: 'Concert', venue: 'Mvule Gardens', area: 'Karen, Nairobi', start: today + 12 * D + 19 * H, end: today + 12 * D + 23.5 * H, doors: today + 12 * D + 17 * H, capacity: 1200, status: 'on sale', age: '18+', levyPct: 5, perPhone: 10, blurb: 'Six benga bands, one garden stage. Food stalls from 5 pm, live sets from 7 pm until late.', gates: [{ id: 'g1', name: 'Main gate', types: ['t1', 't2', 't3', 't13', 't14'] }, { id: 'g2', name: 'VIP gate', types: ['t4', 't5'] }], checklist: [['Venue contract signed', true], ['Outdoor night concert noise permit — Nairobi KSh 100,000 per event', true], ['County entertainment levy (5% of ticket sales) — set aside on the payout statement', false], ['Music licence (MCSK / KAMP / PRISK)', false], ['Police notification (3–14 days before, if your event needs it — confirm locally)', false], ['Security and first aid booked', true]] },
      { id: 'e2', slug: 'pwani-alumni-gala', name: 'Pwani Alumni Gala Dinner', kind: 'Gala dinner', venue: 'Jahazi Hall', area: 'Westlands, Nairobi', start: today + 19 * H, end: today + 23 * H, doors: today + 18 * H, capacity: 300, status: 'on sale', age: 'All ages', levyPct: 5, perPhone: 20, blurb: 'Annual dinner and scholarship fundraiser. Dress code: black tie or kitenge formal.', gates: [{ id: 'g3', name: 'Front door', types: ['t6', 't7', 't8', 't9'] }], checklist: [['Venue contract signed', true], ['Catering numbers confirmed', true], ['Seating plan printed', false]] },
      { id: 'e3', slug: 'rift-trail-10k', name: 'Rift Valley Trail Run 10K', kind: 'Sports', venue: 'Kedong Ridge Start Line', area: 'Naivasha', start: today - 23 * D + 7 * H, end: today - 23 * D + 12 * H, doors: today - 23 * D + 5.5 * H, capacity: 700, status: 'ended', age: '16+', levyPct: 0, blurb: '10 km trail run with a 5 km fun run. Race pack, medal and timing chip included.', gates: [{ id: 'g4', name: 'Race pack tent', types: ['t10', 't11', 't12'] }], checklist: [['County permit', true], ['Medical team', true]] },
    ];
    const types = [
      { id: 't1', eventId: 'e1', name: 'Early bird', price: 1500, admits: 1, qty: 250, salesStart: today - 40 * D, salesEnd: today - 5 * D, maxPerOrder: 6, note: 'Ends when 250 are sold or 5 days after launch week' },
      { id: 't2', eventId: 'e1', name: 'Regular', price: 2000, admits: 1, qty: 700, salesStart: today - 40 * D, salesEnd: today + 12 * D + 20 * H, maxPerOrder: 10, groupMin: 5, groupPct: 10, note: '10% off when you buy 5 or more' },
      { id: 't3', eventId: 'e1', name: 'Group of 4', price: 7000, admits: 4, qty: 40, salesStart: today - 40 * D, salesEnd: today + 12 * D, maxPerOrder: 3, note: 'Four admissions for the price of three and a half' },
      { id: 't4', eventId: 'e1', name: 'VIP', price: 4500, admits: 1, qty: 120, salesStart: today - 40 * D, salesEnd: today + 12 * D + 20 * H, maxPerOrder: 6, note: 'Raised deck, own bar and VIP gate' },
      { id: 't13', eventId: 'e1', name: 'Couple', price: 3600, admits: 2, qty: 80, salesStart: today - 20 * D, salesEnd: today + 12 * D + 20 * H, maxPerOrder: 2, note: 'Two admissions; two QR codes' },
      { id: 't14', eventId: 'e1', name: 'Final release', price: 2500, admits: 1, qty: 150, salesStart: today - 40 * D, salesEnd: today + 12 * D + 20 * H, maxPerOrder: 6, after: 't2', note: 'Goes on sale when Regular sells out' },
      { id: 't5', eventId: 'e1', name: 'Complimentary', price: 0, admits: 1, qty: 60, hidden: true, note: 'Artists, sponsors and media. Issued from the guest list.' },
      { id: 't6', eventId: 'e2', name: 'Single seat', price: 6500, admits: 1, qty: 150, salesStart: today - 30 * D, salesEnd: today + 17 * H, maxPerOrder: 4 },
      { id: 't7', eventId: 'e2', name: 'Table of 10', price: 60000, admits: 10, qty: 12, salesStart: today - 30 * D, salesEnd: today + 12 * H, maxPerOrder: 2, note: 'Reserved table, ten seats' },
      { id: 't8', eventId: 'e2', name: 'Student', price: 3500, admits: 1, qty: 30, salesStart: today - 30 * D, salesEnd: today + 17 * H, maxPerOrder: 1, note: 'Bring a valid student ID', idCheck: 'Student ticket — check student ID' },
      { id: 't9', eventId: 'e2', name: 'Complimentary', price: 0, admits: 1, qty: 20, hidden: true },
      { id: 't10', eventId: 'e3', name: '10K entry', price: 2500, admits: 1, qty: 450, salesStart: today - 70 * D, salesEnd: today - 24 * D, maxPerOrder: 6 },
      { id: 't11', eventId: 'e3', name: '5K fun run', price: 1500, admits: 1, qty: 250, salesStart: today - 70 * D, salesEnd: today - 24 * D, maxPerOrder: 6 },
      { id: 't12', eventId: 'e3', name: 'Complimentary', price: 0, admits: 1, qty: 20, hidden: true },
    ];
    const promos = [
      { id: 'p1', eventId: 'e1', code: 'BENGA10', kind: 'pct', value: 10, types: ['t2', 't4'], maxUses: 150, start: today - 30 * D, end: today + 10 * D, active: true, promoter: '', commissionPct: 0 },
      { id: 'p2', eventId: 'e1', code: 'DJKAMA', kind: 'pct', value: 5, types: [], maxUses: 0, start: today - 35 * D, end: today + 12 * D, active: true, promoter: 'DJ Kama (promoter)', commissionPct: 8 },
      { id: 'p3', eventId: 'e1', code: 'CAMPUS', kind: 'amt', value: 300, types: ['t2'], maxUses: 80, start: today - 20 * D, end: today + 12 * D, active: true, promoter: 'Campus ambassadors', commissionPct: 5 },
      { id: 'p4', eventId: 'e2', code: 'CLASSOF09', kind: 'amt', value: 1000, types: ['t6'], maxUses: 40, start: today - 30 * D, end: today + 16 * H, active: true, promoter: '', commissionPct: 0 },
      { id: 'p5', eventId: 'e3', code: 'RUNCLUB', kind: 'pct', value: 15, types: [], maxUses: 60, start: today - 70 * D, end: today - 24 * D, active: true, promoter: 'Ridge Runners Club', commissionPct: 0 },
    ];

    const orders = [], tickets = [], guests = [], scans = [], payouts = [], outbox = [], daraja = [], activity = [];
    let n = 1000;
    const mkOrder = (ev, t, cart, codeStr, channel = 'online', buyer = person()) => {
      const q = EVL.quote({ event: ev, types, tickets, orders, promos, cart, code: codeStr, now: t, settings });
      if (q.errors.length) return null;
      const o = { id: 'o' + (++n), ref: 'SLP-' + n, eventId: ev.id, buyer, lines: q.lines.map((l) => ({ typeId: l.typeId, units: l.units, unit: l.unit, admits: l.admits })), subtotal: q.subtotal, groupDiscount: q.groupDiscount, promoId: q.promo ? q.promo.id : '', promoDiscount: q.promoDiscount, fee: q.fee, total: q.total, vat: q.vat, channel, status: 'paid', t, mpesa: q.total ? { receipt: mref(), phone: buyer.phone } : null, sent: { sms: true, email: !!buyer.email } };
      orders.push(o);
      q.lines.forEach((l) => { for (let i = 0; i < l.admits; i++) tickets.push({ id: 'k' + tickets.length, code: code(), orderId: o.id, eventId: ev.id, typeId: l.typeId, holder: i === 0 ? buyer.name : buyer.name + ' (guest ' + (i + 1) + ')', status: 'valid', checkin: null }); });
      if (q.total) { outbox.push({ t: t + 20e3, to: buyer.phone, channel: 'SMS', text: `Hi ${buyer.name.split(' ')[0]}, your ${ev.name} ticket${q.admits > 1 ? 's' : ''}: pentarch.events/t/${o.ref} Code ${tickets[tickets.length - 1].code}.`, parts: 1, eventId: ev.id }); }
      return o;
    };
    // e3 — past trail run, sold well, fully paid out, most runners checked in
    const e3 = events[2];
    for (let i = 0; i < 330; i++) { const t = today - 70 * D + (i / 330) * 46 * D + r.int(7, 21) * H; mkOrder(e3, t, r.chance(0.68) ? { t10: r.pick([1, 1, 1, 2, 2, 3]) } : { t11: r.pick([1, 1, 2, 3, 4]) }, r.chance(0.12) ? 'RUNCLUB' : ''); }
    tickets.filter((k) => k.eventId === 'e3').forEach((k) => { if (r.chance(0.91)) k.checkin = { t: e3.doors + r.int(0, 100) * M, gate: 'g4', device: r.pick(['Tent tablet 1', 'Tent tablet 2']) }; });
    // e1 — concert in 12 days, early bird closed, regular and VIP selling
    const e1 = events[0];
    for (let i = 0; i < 360; i++) {
      const t = today - 40 * D + (i / 360) * 40 * D + r.int(7, 22) * H; if (t > now - 20 * M) continue;
      const early = t < today - 5 * D && r.chance(0.55);
      const cart = early ? { t1: r.pick([1, 2, 2, 3, 4]) } : t > today - 20 * D && r.chance(0.07) ? { t13: 1 } : r.chance(0.1) ? { t3: 1 } : r.chance(0.16) ? { t4: r.pick([1, 2, 2, 4]) } : { t2: r.pick([1, 1, 2, 2, 3, 5]) };
      const c = r.chance(0.09) ? 'DJKAMA' : r.chance(0.08) && cart.t2 ? 'CAMPUS' : r.chance(0.07) ? 'BENGA10' : '';
      mkOrder(e1, t, cart, c);
    }
    // e2 — gala tonight
    const e2 = events[1];
    for (let i = 0; i < 70; i++) { const t = today - 30 * D + i * 0.42 * D + r.int(8, 20) * H; if (t > now - 30 * M) continue; mkOrder(e2, t, r.chance(0.12) ? { t7: 1 } : r.chance(0.12) ? { t8: 1 } : { t6: r.pick([1, 2, 2, 3]) }, r.chance(0.18) ? 'CLASSOF09' : ''); }

    orders.forEach((o) => { if (o.buyer.optIn) { o.buyer.optAt = o.t; o.buyer.optSrc = 'Checkout box'; } if (settings.vatRegistered && o.total) o.etims = settings.etimsPrefix + String(o.id.slice(1)).padStart(8, '0'); });
    // refunds (one per live event)
    const refund = (o, why, t) => { o.status = 'refunded'; o.refund = { t, amount: o.total, reason: why, receipt: mref(), parts: [o.total] }; tickets.filter((k) => k.orderId === o.id).forEach((k) => (k.status = 'void')); };
    const o1 = orders.find((o) => o.eventId === 'e1' && o.total > 3000 && o.lines.length === 1 && o.lines[0].typeId === 't2'); if (o1) refund(o1, 'Paid twice by mistake — duplicate order', o1.t + 2 * H);
    const o2 = orders.find((o) => o.eventId === 'e3' && o.total > 2000); if (o2) refund(o2, 'Runner injured — refund approved by race director', o2.t + 6 * D);

    // guest list and comps
    const comp = (ev, typeId, g) => { const o = { id: 'o' + (++n), ref: 'SLP-' + n, eventId: ev.id, buyer: { name: g.name, phone: g.phone, email: '' }, lines: [{ typeId, units: 1 + g.plus, unit: 0, admits: 1 + g.plus }], subtotal: 0, groupDiscount: 0, promoId: '', promoDiscount: 0, fee: 0, total: 0, vat: 0, channel: 'comp', status: 'paid', t: g.t, mpesa: null, sent: { sms: true, email: false }, guestId: g.id }; orders.push(o); for (let i = 0; i <= g.plus; i++) tickets.push({ id: 'k' + tickets.length, code: code(), orderId: o.id, eventId: ev.id, typeId, holder: i ? g.name + ' +' + i : g.name, status: 'valid', checkin: null }); };
    [['Nyota Benga Band', 'Artist', 3, 'Performing band — crew passes'], ['Maji Safi Water', 'Sponsor', 4, 'Gold sponsor allocation'], ['Radio Mvuto', 'Media', 1, 'Coverage and interviews'], ['Lilian Wairimu', 'Artist', 1, 'Guest vocalist'], ['Duncan Korir', 'Staff', 0, 'Stage manager']].forEach(([name, list, plus, reason], i) => { const g = { id: 'gl' + i, eventId: 'e1', name, list, plus, reason, phone: MK('07' + r.int(10000000, 99999999)), issuedBy: 'Wanjiru Kamau', t: today - (10 - i) * D }; guests.push(g); comp(e1, 't5', g); });
    [['Class of 2009 committee', 'Organiser', 2, 'Committee seats'], ['Dr Halima Ali', 'Guest of honour', 1, 'Keynote speaker']].forEach(([name, list, plus, reason], i) => { const g = { id: 'gm' + i, eventId: 'e2', name, list, plus, reason, phone: MK('07' + r.int(10000000, 99999999)), issuedBy: 'Wanjiru Kamau', t: today - 3 * D }; guests.push(g); comp(e2, 't9', g); });

    // payouts: e3 settled in full after the event; e1 has one early withdrawal
    const st3 = EVL.statement({ eventId: 'e3', orders, payouts, sms: outbox.filter((m) => m.eventId === 'e3').length, settings });
    payouts.push({ id: 'po1', eventId: 'e3', t: e3.end + 1 * D, amount: st3.balance, to: settings.payoutTo, ref: 'TT' + n + 'KQ', note: 'Final settlement', by: 'Wanjiru Kamau' });
    const st1 = EVL.statement({ eventId: 'e1', orders, payouts, sms: outbox.filter((m) => m.eventId === 'e1').length, settings });
    payouts.push({ id: 'po2', eventId: 'e1', t: today - 6 * D, amount: Math.floor(st1.net * 0.4 / 1000) * 1000, to: settings.payoutTo, ref: 'TT' + (n + 7) + 'BX', note: 'Advance for stage and sound deposit', by: 'Wanjiru Kamau' });

    // gate history for e3
    tickets.filter((k) => k.checkin).forEach((k) => scans.push({ t: k.checkin.t, eventId: k.eventId, code: k.code, gate: k.checkin.gate, device: k.checkin.device, result: 'ok', mode: 'online' }));
    const d3 = tickets.filter((k) => k.eventId === 'e3' && k.checkin).slice(0, 3);
    d3.forEach((k) => scans.push({ t: k.checkin.t + r.int(5, 40) * M, eventId: 'e3', code: k.code, gate: 'g4', device: 'Tent tablet 2', result: 'dup', mode: 'online' }));
    const incidents = [{ id: 'i1', t: e3.doors + 50 * M, eventId: 'e3', gate: 'g4', code: d3[0] ? d3[0].code : '', note: 'Second runner showed a screenshot of the same QR. Original holder confirmed by ID; second person sent to buy a new entry.', by: 'Moses Kilonzo' }];

    daraja.push(...orders.filter((o) => o.mpesa).slice(-14).map((o) => ({ t: o.t, kind: 'STK callback', ref: o.ref, code: 0, desc: 'The service request is processed successfully.', receipt: o.mpesa.receipt, amount: o.total })));
    activity.push({ id: 'a1', t: now - 2 * H, msg: 'Early-bird sales for Mvule Nights closed automatically', kind: 'info' }, { id: 'a2', t: now - 6 * D, msg: 'Advance payout of ' + K.kes(payouts[1].amount) + ' sent for Mvule Nights', kind: 'ok' });

    const devices = [{ id: 'dv1', name: 'Gate phone 1', eventId: 'e1', gate: 'g1', offline: false, list: null, queue: [] }, { id: 'dv2', name: 'Gate phone 2', eventId: 'e2', gate: 'g3', offline: false, list: null, queue: [] }];
    const team = [{ name: 'Wanjiru Kamau', role: 'Owner', phone: MK('0722000118') }, { name: 'Moses Kilonzo', role: 'Gate supervisor', phone: MK('0733000224') }, { name: 'Esther Barasa', role: 'Gate staff', phone: MK('0711000356') }, { name: 'Kelvin Omondi', role: 'Finance', phone: MK('0700000417') }];
    return { settings, events, types, promos, orders, tickets, guests, scans, payouts, outbox, daraja, activity, incidents, devices, team, seq: n + 20 };
  };
})();
