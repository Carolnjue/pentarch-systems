/* Pentarch Rent — sample data for a fictional Nairobi letting agency. Six months of history up to today. */
(function () {
  const E = window.RentEngine;
  window.RENT_SEED = function () {
    const r = K.rng(2718); const now = Date.now(); const D = 864e5;
    const cur = E.period(now); const months = [-5, -4, -3, -2, -1, 0].map((i) => E.pAdd(cur, i));
    const MK = K.masker([]);
    const ph = () => MK('07' + String(r.int(10000000, 99999999)));
    let seq = 0; const id = (p) => p + (++seq).toString(36);
    const settings = { agency: 'Mlango Homes Letting Agency', sub: 'Letting & management · Nairobi', paybill: '4 088 221', sender: 'MLANGOHOMES', mriRate: 7.5, ahlRate: 1.5, mriFloor: 288000, mriCeiling: 15000000, mriAgent: false, agencyVatReg: true, phoneFallback: false, reminderBefore: 3, reminderAfter: 3,
      tpl: { before: 'Dear {{first}}, your {{month}} rent invoice for {{unit}} is KES {{amount}}, due {{due}}. Pay via M-Pesa Paybill {{paybill}}, account {{acc}}.', after: 'Dear {{first}}, your balance for {{unit}} is KES {{balance}}, overdue since {{due}}. Please pay via Paybill {{paybill}}, account {{acc}}, or call us to agree a date.', receipt: 'Received KES {{amount}} for {{unit}} ({{ref}}). Receipt {{receipt}}. Balance KES {{balance}}. Thank you.' } };
    const staff = [
      { id: 's1', name: 'Esther Njeri', role: 'manager', title: 'Agency manager' },
      { id: 's2', name: 'Brian Ochieng', role: 'accountant', title: 'Accounts' },
      { id: 's3', name: 'Peter Mwangi', role: 'caretaker', title: 'Caretaker · Riverside Court', prop: 'p1' },
      { id: 's4', name: 'Daniel Kiprotich', role: 'caretaker', title: 'Caretaker · Baraka Flats', prop: 'p2' },
      { id: 's5', name: 'Mercy Atieno', role: 'caretaker', title: 'Caretaker · Neema Apartments', prop: 'p3' },
    ];
    const fundis = [{ id: 'f1', name: 'Simon Njoroge', trade: 'Plumber', phone: ph() }, { id: 'f2', name: 'Ali Juma', trade: 'Electrician', phone: ph() }, { id: 'f3', name: 'Kioko Mutua', trade: 'Carpenter and painter', phone: ph() }];
    const landlords = [
      { id: 'l1', name: 'Grace Wairimu Kamau', phone: ph(), pin: 'A00•••••12K', bank: 'Equity Bank · ••••4471', commission: 10, commissionCom: 7.5, mri: true, vatReg: false, repairLimit: 10000, opening: 0 },
      { id: 'l2', name: 'Joseph Otieno Ouma', phone: ph(), pin: 'A00•••••88P', bank: 'KCB · ••••0193', commission: 8, commissionCom: 7.5, mri: true, vatReg: true, repairLimit: 15000, opening: 0 },
      { id: 'l3', name: 'Fatuma Ali Hassan', phone: ph(), pin: 'A01•••••30M', bank: 'Co-operative Bank · ••••5520', commission: 10, commissionCom: 7.5, mri: true, vatReg: false, repairLimit: 8000, opening: 0 },
    ];
    const properties = [
      { id: 'p1', code: 'RC', name: 'Riverside Court', location: 'Kahawa West, off Kamiti Road', landlord: 'l1', waterRate: 135, waterMin: 0, caretaker: 's3', blocks: ['A', 'B', 'C'] },
      { id: 'p2', code: 'BF', name: 'Baraka Flats', location: 'Ruaka, off Limuru Road', landlord: 'l2', waterRate: 165, waterMin: 0, caretaker: 's4', blocks: ['A', 'B', 'S'] },
      { id: 'p3', code: 'NA', name: 'Neema Apartments', location: 'Kitengela, Yukos', landlord: 'l3', waterRate: 140, waterMin: 0, caretaker: 's5', blocks: ['A', 'B'] },
    ];
    const TYPES = { bed: ['Bedsitter', 7500, 500], b1: ['1 bedroom', 9500, 700], b2: ['2 bedroom', 14000, 1000], b1r: ['1 bedroom', 11000, 900], b2r: ['2 bedroom', 16000, 1200], shop: ['Shop', 18000, 1500], b1k: ['1 bedroom', 8500, 500], b2k: ['2 bedroom', 13000, 800] };
    const plan = { p1: [['A', 'bed', 8], ['B', 'b1', 8], ['C', 'b2', 8]], p2: [['A', 'b1r', 8], ['B', 'b2r', 8], ['S', 'shop', 2]], p3: [['A', 'b1k', 6], ['B', 'b2k', 6]] };
    const units = [];
    properties.forEach((p) => plan[p.id].forEach(([blk, t, n]) => { for (let i = 1; i <= n; i++) { const [label, rent, svc] = TYPES[t]; const no = blk + i; units.push({ id: id('u'), prop: p.id, block: blk, no, code: p.code + '-' + no, acc: p.code + no, type: label, rent, service: t === 'shop' ? 0 : svc, garbage: t === 'shop' ? 500 : 200, security: p.id === 'p2' ? 300 : 0, power: 0, deposit: rent, waterDeposit: t === 'shop' ? 0 : 2000, vat: t === 'shop' ? 'Standard-rated' : 'Exempt', status: 'occupied', meter: 100 + r.int(0, 600) }); } }));
    const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Kerubo', 'Allan', 'Mwende', 'George', 'Nafula', 'Joy', 'Kipchumba', 'Ann', 'Tabitha', 'Lucy', 'Sharon', 'Purity', 'Daniel', 'Beatrice', 'Hellen', 'Nicholas', 'Esther', 'Rose', 'Patrick', 'Lilian', 'Stephen', 'Irene', 'Martin', 'Agnes', 'Kennedy', 'Winnie', 'Paul', 'Doris', 'Abdi', 'Halima', 'Omar'];
    const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Gitau', 'Wafula', 'Ndungu', 'Maina', 'Owino', 'Kiptoo', 'Musyoka', 'Nduta', 'Akinyi', 'Mohamed', 'Langat', 'Ruto', 'Omondi'];
    const SHOPS = ['Baraka Mini-Mart', 'Ruaka Smart Salon'];
    const vacantIdx = new Set([5, 14, 31, 47]); // 4 units vacant today
    const tenants = []; let si = 0;
    units.forEach((u, i) => {
      if (vacantIdx.has(i)) { u.status = 'vacant'; u.vacantSince = now - r.int(6, 52) * D; return; }
      const start = E.pStart(E.pAdd(cur, -r.int(7, 40))) + r.int(0, 3) * D; const isShop = u.type === 'Shop';
      const nm = isShop ? SHOPS[si++] : FIRST[(i * 7) % FIRST.length] + ' ' + LAST[(i * 11 + 3) % LAST.length];
      const beh = isShop ? 'punctual' : r.pick(['punctual', 'punctual', 'punctual', 'punctual', 'punctual', 'late', 'late', 'partial', 'punctual', 'chronic']);
      tenants.push({ id: id('t'), name: nm, contact: isShop ? FIRST[(i * 5) % FIRST.length] + ' ' + LAST[(i * 3) % LAST.length] : '', phone: ph(), wa: r.chance(0.7), remindOk: i % 11 !== 3, consentAt: start, idNo: '2•••••' + r.int(10, 99), kra: isShop ? 'P05•••••' + r.int(10, 99) + 'Q' : '', unit: u.id, rent: u.rent, dueDay: 5, graceDays: isShop ? 5 : 5, penalty: isShop ? { type: 'pct', value: 5 } : { type: 'fixed', value: 500 }, prorate: true, leaseStart: start, leaseEnd: isShop ? start + 3 * 365 * D : start + 365 * D, status: 'active', depositHeld: u.deposit, waterDepositHeld: u.waterDeposit, credit: 0, beh, emergency: FIRST[(i * 13) % FIRST.length] + ' (sister) ' + ph() });
    });
    const d = { _seededAt: now, settings, staff, fundis, landlords, properties, units, tenants, readings: [], invoices: [], payments: [], creditUses: [], expenses: [], remittances: [], requests: [], inspections: [], refunds: [], messages: [], activity: [], notices: [], approvals: [], seq: { inv: 4100, rcpt: 8800, req: 230, insp: 60, rem: 140 } };
    const invNo = () => 'INV-' + ++d.seq.inv; const rcNo = () => 'RCT-' + ++d.seq.rcpt;
    // one tenant moved out two months ago with a settled deposit; their unit is now let again
    const pay = (t, amount, at, how = 'account number', method = 'M-Pesa') => { const u = units.find((x) => x.id === t.unit); const p = { id: id('p'), ref: method === 'M-Pesa' ? E.mpesaCode(at, r) : method === 'Bank' ? 'EFT' + r.int(100000, 999999) : 'CASH-' + r.int(1000, 9999), t: at, amount, method, billRef: u.acc, payer: t.contact || t.name, phone: t.phone, receipt: rcNo() }; d.payments.push(p); E.applyPayment(d, p, t, how); return p; };
    months.forEach((p, mi) => {
      const ps = E.pStart(p); const last = mi === months.length - 1;
      // meter readings around the 25th of the previous month, entered by the caretaker
      units.forEach((u) => { if (u.waterDeposit === 0) return; const used = u.status === 'vacant' ? 0 : r.int(4, u.type === 'Bedsitter' ? 7 : u.type === '1 bedroom' ? 10 : 15); d.readings.push({ id: id('r'), unit: u.id, period: p, prev: u.meter, curr: u.meter + used, by: properties.find((x) => x.id === u.prop).caretaker, t: ps - 5 * D }); u.meter += used; });
      E.runInvoices(d, p, () => ({ id: id('i'), no: invNo() }));
      d.invoices.filter((v) => v.period === p).forEach((v) => { v.sent = true; });
      const planned = [];
      tenants.forEach((t) => {
        const v = d.invoices.find((x) => x.tenant === t.id && x.period === p); if (!v) return; const due = E.invOpen(v); if (due <= 0) return;
        let day; let amt = due;
        if (t.beh === 'punctual') day = r.int(1, 5);
        else if (t.beh === 'late') day = r.int(8, 19);
        else if (t.beh === 'partial') { day = r.int(3, 9); amt = Math.round((E.tenantBalance(d, t.id) * 0.7) / 100) * 100; if (r.chance(0.4)) amt = E.tenantBalance(d, t.id); }
        else { day = r.int(10, 26); amt = Math.round((due * (0.55 + r() * 0.3)) / 100) * 100; }
        const at = ps + (day - 1) * D + r.int(7, 21) * 36e5;
        if (amt > 0 && at < now) planned.push([t, amt, at]);
      });
      const pen = ps + 10 * D + 8 * 36e5; // penalties run the morning after the grace period
      const doPay = ([t, amt, at]) => { const u = units.find((x) => x.id === t.unit); const tidy = r.chance(0.08); const p2 = pay(t, Math.min(amt, Math.max(E.tenantBalance(d, t.id), amt)), at, tidy ? 'account number (tidied “' + u.acc.toLowerCase() + '”)' : 'account number', r.chance(0.07) ? 'Bank' : 'M-Pesa'); if (tidy) p2.billRef = u.acc.toLowerCase(); };
      planned.filter((x) => x[2] < pen).sort((a, b) => a[2] - b[2]).forEach(doPay);
      if (pen < now) E.runPenalties(d, pen);
      planned.filter((x) => x[2] >= pen).sort((a, b) => a[2] - b[2]).forEach(doPay);
      // remittance to each landlord on the 12th for the balance due then
      if (ps + 11 * D < now) landlords.forEach((ll) => { const bal = E.sum(E.landlordEntries(d, ll.id).filter((e) => e.t < ps + 11 * D), (e) => e.amount); if (bal > 0) d.remittances.push({ id: id('rm'), no: 'REM-' + ++d.seq.rem, landlord: ll.id, period: E.pAdd(p, -0), amount: Math.floor(bal), method: 'Bank transfer', ref: 'EFT' + r.int(100000, 999999), t: ps + 11 * D + 10 * 36e5, by: 's2' }); });
    });
    // repairs over the period, some charged to landlords (paid) and one to a tenant
    const REPAIRS = [['Plumbing', 'Kitchen sink blocked', 1800, 'f1'], ['Electrical', 'Bathroom light socket sparking', 2500, 'f2'], ['Plumbing', 'Leaking toilet cistern', 3200, 'f1'], ['Carpentry', 'Bedroom door lock broken', 1500, 'f3'], ['Electrical', 'Corridor lights not working (block B)', 6400, 'f2'], ['Plumbing', 'Water tank float valve replaced', 12500, 'f1'], ['Painting', 'Stairwell repainting', 18000, 'f3'], ['Plumbing', 'Shower mixer leaking', 2900, 'f1'], ['Security', 'Gate motor service', 7800, 'f2']];
    const occ = tenants.slice();
    REPAIRS.forEach(([cat, desc, cost, f], i) => {
      const t = occ[(i * 5 + 2) % occ.length]; const u = units.find((x) => x.id === t.unit); const opened = now - r.int(3, 150) * D; const common = /corridor|stairwell|tank|gate/i.test(desc);
      const done = i < 6; const ll = landlords.find((l) => l.id === properties.find((p) => p.id === u.prop).landlord);
      const rq = { id: id('q'), no: 'REQ-' + ++d.seq.req, unit: common ? null : u.id, prop: u.prop, tenant: common ? null : t.id, cat, desc, priority: /spark|leak/i.test(desc) ? 'Urgent' : 'Normal', status: done ? 'done' : i === 6 ? 'awaiting approval' : i === 7 ? 'in progress' : 'assigned', assignee: f, opened, cost, chargeTo: i === 3 ? 'tenant' : 'landlord', via: common ? 'Caretaker' : r.pick(['Tenant portal', 'Tenant portal', 'Phone', 'Caretaker']), log: [{ t: opened, msg: 'Request opened' }, { t: opened + 3 * 36e5, msg: 'Assigned to ' + fundis.find((x) => x.id === f).name }] };
      if (cost > ll.repairLimit) rq.approval = { needed: true, landlord: ll.id, status: done ? 'approved' : 'pending', at: done ? opened + D : 0 };
      if (done) { rq.closed = opened + r.int(1, 4) * D; rq.log.push({ t: rq.closed, msg: 'Completed · cost KES ' + cost.toLocaleString('en-GB') }); d.expenses.push({ id: id('x'), prop: u.prop, landlord: ll.id, tenant: rq.chargeTo === 'tenant' ? t.id : null, desc: desc + ' (' + rq.no + ')', amount: cost, date: rq.closed, chargeTo: rq.chargeTo, paid: rq.chargeTo === 'landlord', paidAt: rq.closed, ref: 'Fundi ' + fundis.find((x) => x.id === f).name, request: rq.id, billed: false }); }
      d.requests.push(rq);
    });
    // open requests raised this week
    [['Plumbing', 'No water in the kitchen tap since morning', 'Urgent'], ['Electrical', 'Prepaid meter shows “Check”', 'Normal'], ['General', 'Window pane cracked in the sitting room', 'Normal']].forEach(([cat, desc, pr], i) => { const t = occ[(i * 9 + 4) % occ.length]; const u = units.find((x) => x.id === t.unit); d.requests.push({ id: id('q'), no: 'REQ-' + ++d.seq.req, unit: u.id, prop: u.prop, tenant: t.id, cat, desc, priority: pr, status: 'open', assignee: '', opened: now - r.int(2, 60) * 36e5, cost: 0, chargeTo: 'landlord', via: 'Tenant portal', log: [{ t: now - 3 * 36e5, msg: 'Request opened from the tenant portal' }] }); });
    // one tenant on notice to vacate at month end
    const nt = tenants.find((t) => t.beh === 'late'); nt.status = 'notice'; nt.noticeDate = now - 12 * D; nt.moveOutDate = E.pEnd(cur); units.find((u) => u.id === nt.unit).status = 'notice';
    d.notices.push({ id: id('n'), tenant: nt.id, given: nt.noticeDate, date: nt.moveOutDate, reason: 'Relocating for work' });
    // past move-out with deposit refund (unit A5 at Riverside then vacant)
    const vu = units[5]; const past = { id: id('t'), name: 'Kelvin Wekesa', phone: ph(), wa: true, idNo: '2•••••41', unit: vu.id, rent: vu.rent, dueDay: 5, graceDays: 5, penalty: { type: 'fixed', value: 500 }, leaseStart: E.pStart(E.pAdd(cur, -14)), leaseEnd: 0, status: 'moved', moveOutDate: vu.vacantSince, depositHeld: 0, waterDepositHeld: 0, credit: 0 };
    tenants.push(past);
    d.inspections.push({ id: id('in'), no: 'INS-' + ++d.seq.insp, unit: vu.id, tenant: past.id, kind: 'move-out', date: vu.vacantSince, by: 's3', items: [{ room: 'Sitting room', item: 'Walls and paint', cond: 'Fair', note: 'Normal wear', charge: 0 }, { room: 'Kitchen', item: 'Sink and tap', cond: 'Good', note: '', charge: 0 }, { room: 'Bathroom', item: 'Shower head', cond: 'Damaged', note: 'Broken, replaced', charge: 850 }, { room: 'Door', item: 'Keys returned', cond: 'Good', note: '2 of 2', charge: 0 }] });
    d.refunds.push({ id: id('rf'), tenant: past.id, unit: vu.id, t: vu.vacantSince + D, held: 9500, arrears: 0, damages: 850, finalWater: 450, refund: 8200, owed: 0, paid: true, method: 'M-Pesa B2C', ref: E.mpesaCode(vu.vacantSince + D, r) });
    // unallocated paybill payments this month
    const mkU = (billRef, amount, payer, ago) => { const at = now - ago; d.payments.push({ id: id('p'), ref: E.mpesaCode(at, r), t: at, amount, method: 'M-Pesa', billRef, payer, phone: ph(), tenant: null, allocs: [], receipt: '' }); };
    mkU('BF B7', 16000, 'Nicholas Owino', 26 * 36e5); mkU('A2', 9500, 'Irene Chebet', 50 * 36e5); mkU('RENT DEC', 7500, 'Martin Kiptoo', 4 * 36e5);
    // messages
    tenants.filter((t) => t.status !== 'moved' && E.tenantBalance(d, t.id) > 0).slice(0, 8).forEach((t, i) => { const u = units.find((x) => x.id === t.unit); d.messages.push({ id: id('m'), t: now - (i + 1) * 5 * 36e5, to: t.id, ch: t.wa ? 'WhatsApp' : 'SMS', kind: 'Arrears reminder', text: K.fill(settings.tpl.after, { first: t.name.split(' ')[0], unit: u.code, balance: K.num(E.tenantBalance(d, t.id)), due: K.date(E.dueDate(cur, 5)), paybill: settings.paybill, acc: u.acc }), status: 'Delivered' }); });
    d.activity.unshift({ id: id('a'), t: now - 2 * 36e5, msg: 'December invoices sent by SMS to ' + d.invoices.filter((v) => v.period === cur).length + ' tenants', kind: 'info' });
    // sort payments newest first for display
    d.payments.sort((a, b) => a.t - b.t);
    return d;
  };
})();
