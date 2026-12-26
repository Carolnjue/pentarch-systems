/* Pentarch ISP — sample data for a fictional Nairobi fibre and fixed-wireless ISP. Removable via Help → Reset or Settings. */
(function () {
  const { rng, D, H, M, sod } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Kerubo', 'Peter', 'Chebet', 'Allan', 'Mwende', 'George', 'Nafula', 'Joy', 'Kipchumba', 'Ann', 'Otieno', 'Tabitha', 'Kamau', 'Lucy', 'Mutua', 'Sharon', 'Omondi', 'Grace', 'Hassan', 'Halima', 'Abdi', 'Esther', 'Joseph', 'Purity', 'Daniel', 'Caroline', 'James', 'Beatrice', 'Simon'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Gitau', 'Atieno', 'Mohamed', 'Wafula', 'Ndungu', 'Maina', 'Owino', 'Kiptoo', 'Nduta', 'Musyoka'];
  const BIZ = ['Riverside Dental Clinic', 'Mama Mboga Wholesalers', 'Jitegemee Sacco office', 'Faraja Pharmacy', 'Bidii Hardware', 'Neema Academy', 'Taji Auto Spares', 'Upendo Guest House', 'Kilele Agrovet', 'Sifa Salon & Spa', 'Bahati Supermarket', 'Imani Medical Centre'];
  window.ISP_SEED = function () {
    const r = rng(4242); const now = Date.now(); const today = sod(now);
    const MK = K.masker(["07•• ••• 021", "07•• ••• 108", "07•• ••• 119", "07•• ••• 220", "07•• ••• 337", "07•• ••• 451", "07•• ••• 462", "07•• ••• 802"]); // seeded subscribers get masked numbers (see kit.js)
    const zones = [
      { id: 'z1', name: 'Kasarani', lat: -1.2219, lng: 36.8996, area: 'Kasarani, Mwiki, Sunton' },
      { id: 'z2', name: 'Ruaka', lat: -1.2083, lng: 36.7766, area: 'Ruaka, Ndenderu, Banana' },
      { id: 'z3', name: 'Kitengela', lat: -1.473, lng: 36.96, area: 'Kitengela, Yukos, New Valley' },
      { id: 'z4', name: 'Syokimau', lat: -1.36, lng: 36.937, area: 'Syokimau, Katani, Gateway Mall area' },
      { id: 'z5', name: 'Utawala', lat: -1.2851, lng: 36.9671, area: 'Utawala, Githunguri, Benedicta' },
      { id: 'z6', name: 'Rongai', lat: -1.3964, lng: 36.7593, area: 'Ongata Rongai, Tuala, Kware' },
      { id: 'z7', name: 'Kahawa West', lat: -1.185, lng: 36.896, area: 'Kahawa West, Jacaranda, Kamiti Rd' },
      { id: 'z8', name: 'Embakasi', lat: -1.315, lng: 36.893, area: 'Pipeline, Fedha, Tassia' },
    ];
    const pops = zones.map((z, i) => ({ id: 'pop' + (i + 1), zone: z.id, name: `${z.name.toUpperCase().replace(/\s/g, '-')}-OLT-01`, type: i === 2 || i === 5 ? 'OLT + PtMP sector' : 'GPON OLT', lat: z.lat + 0.002, lng: z.lng - 0.002, ports: 16, used: 0 }));
    const plans = [
      { id: 'pl1', name: 'Home Lite', speed: 10, price: 1500, type: 'Fibre', kind: 'Home', burst: 15, fup: 150, fupSpeed: 3, nightFree: true },
      { id: 'pl2', name: 'Home Plus', speed: 20, price: 2500, type: 'Fibre', kind: 'Home', burst: 30, fup: 400, fupSpeed: 6, nightFree: true },
      { id: 'pl3', name: 'Home Max', speed: 40, price: 3500, type: 'Fibre', kind: 'Home', burst: 60, fup: 0, fupSpeed: 10 },
      { id: 'pl4', name: 'Home Ultra', speed: 80, price: 5000, type: 'Fibre', kind: 'Home', burst: 120, fup: 0, fupSpeed: 20 },
      { id: 'pl5', name: 'Air 6', speed: 6, price: 1200, type: 'Fixed wireless', kind: 'Home', burst: 8, fup: 80, fupSpeed: 2, nightFree: false },
      { id: 'pl6', name: 'Biashara 50', speed: 50, price: 7500, type: 'Fibre', kind: 'Business', burst: 75, fup: 0, fupSpeed: 10 },
      { id: 'pl7', name: 'Biashara 100 Dedicated', speed: 100, price: 14000, type: 'Fibre', kind: 'Business', burst: 100, fup: 0, fupSpeed: 20 },
    ];
    const techs = [
      { id: 'tc1', name: 'Kelvin Otieno', phone: '07•• ••• 108', zones: ['z1', 'z7'] },
      { id: 'tc2', name: 'Moses Kiprotich', phone: '07•• ••• 021', zones: ['z3', 'z4'] },
      { id: 'tc3', name: 'Ann Wairimu', phone: '07•• ••• 337', zones: ['z5', 'z8'] },
      { id: 'tc4', name: 'Hassan Abdi', phone: '07•• ••• 462', zones: ['z2', 'z6'] },
    ];
    const ESTATES = { z1: ['Sunton Court', 'Mwiki Gardens', 'Clay City', 'Seasons Apts'], z2: ['Ruaka Heights', 'Joyland Court', 'Ndenderu Villas', 'Banana Hill Flats'], z3: ['Yukos Estate', 'New Valley Homes', 'Milimani Court', 'Muigai Inn area'], z4: ['Katani Gardens', 'Syokimau Villas', 'Airport View Estate', 'Gateway Court'], z5: ['Benedicta Gardens', 'Utawala Greens', 'Githunguri Flats', 'Mihang\'o Court'], z6: ['Tuala Gardens', 'Kware Heights', 'Nkoroi Villas', 'Rimpa Court'], z7: ['Jacaranda Flats', 'Kamiti Rd Court', 'Kahawa West Ph 2', 'Githurai View'], z8: ['Fedha Estate', 'Tassia II', 'Pipeline Court', 'Nyayo Embakasi'] };
    const ROADS = { z1: 'off Thika Rd', z2: 'off Limuru Rd', z3: 'off Namanga Rd', z4: 'off Mombasa Rd', z5: 'off Eastern Bypass', z6: 'off Magadi Rd', z7: 'off Kamiti Rd', z8: 'off Outer Ring Rd' };
    const ONU = ['Huawei HG8145V5', 'ZTE F670L', 'Huawei EG8145X6', 'Nokia G-140W-F'], RTR = ['TP-Link Archer C6', 'Tenda AC10', 'TP-Link Deco X20', 'Mercusys MR70X'];
    const ser = (p) => p + Array.from({ length: 8 }, () => '0123456789ABCDEF'[r.int(0, 15)]).join('');
    const customers = []; const invoices = []; const payments = [];
    const months = []; for (let i = 5; i >= 0; i--) { const dt = new Date(today); dt.setDate(1); dt.setMonth(dt.getMonth() - i); months.push(dt.getTime()); }
    let accNo = 1000, invN = 1;
    const mref = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'SL'; for (let i = 0; i < 8; i++) s += A[r.int(0, A.length - 1)]; return s; };
    for (let i = 0; i < 360; i++) {
      const z = zones[Math.floor(Math.pow(r(), 1.15) * zones.length)];
      const biz = r.chance(0.08); const first = r.pick(FIRST), last = r.pick(LAST);
      const plan = biz ? (r.chance(0.7) ? plans[5] : plans[6]) : (z.id === 'z3' || z.id === 'z6') && r.chance(0.35) ? plans[4] : plans[[0, 0, 1, 1, 1, 2, 2, 3][r.int(0, 7)]];
      const installed = now - r.int(20, 900) * D;
      const behaviour = r(); // payer type
      const ei = r.int(0, 3); // estate within the zone; customers sit around their estate
      const c = {
        id: 'c' + (i + 1), acc: 'TF' + ++accNo, name: biz ? r.pick(BIZ) : first + ' ' + last, contact: biz ? first + ' ' + last : '', kind: biz ? 'Business' : 'Home',
        phones: [MK(r.pick(['0712', '0722', '0733', '0741', '0757', '0768', '0790', '0110', '0701', '0729', '0745']) + r.int(100000, 999999))], email: biz ? '' : (first + '.' + last).toLowerCase() + r.int(1, 99) + '@gmail.com',
        zone: z.id, lat: +(z.lat + [-1, 1, -1, 1][ei] * 0.0075 + (r() - 0.5) * 0.009).toFixed(5), lng: +(z.lng + [-1, -1, 1, 1][ei] * 0.0075 + (r() - 0.5) * 0.009).toFixed(5),
        address: `${r.pick(['House', 'Apt', 'Unit', 'Shop'])} ${r.pick(['A', 'B', 'C', 'D'])}${r.int(1, 40)}, ${ESTATES[z.id][ei]}, ${ROADS[z.id]}`,
        plan: plan.id, status: 'active', installed, pppoe: { user: '', pass: '' }, ip: '', pop: 'pop' + z.id.slice(1),
        equip: plan.type === 'Fixed wireless' ? [{ type: 'CPE', model: r.pick(['Ubiquiti LiteBeam 5AC Gen2', 'Mikrotik SXTsq 5 ac']), serial: ser('UB') }, { type: 'Router', model: r.pick(RTR), serial: ser('TP') }] : [{ type: 'ONU', model: r.pick(ONU), serial: ser('HWTC') }, { type: 'Router', model: r.pick(RTR), serial: ser('TP') }],
        wa: r.chance(0.86), waGroup: false, points: 0, tags: [], notes: '', churned: 0, beh: behaviour, ref: '',
      };
      if (r.chance(0.18)) c.phones.push(MK(r.pick(['0711', '0720', '0739', '0115']) + r.int(100000, 999999)));
      c.pppoe.user = c.acc.toLowerCase() + '@tandaza'; c.pppoe.pass = Math.random().toString(36).slice(2, 10);
      c.ip = plan.id === 'pl7' ? `102.217.${r.int(40, 47)}.${r.int(2, 250)}` : `100.64.${Number(z.id.slice(1)) * 4 + r.int(0, 3)}.${r.int(2, 254)}`;
      c.waGroup = c.wa && r.chance(0.9);
      customers.push(c);
      // invoices for each month since install
      months.forEach((m, mi) => {
        if (m + 27 * D < installed) return;
        const issued = m; const due = m + 5 * D;
        const inv = { id: 'i' + invN, no: `INV-${new Date(m).getFullYear().toString().slice(2)}${K.pad(new Date(m).getMonth() + 1)}-${K.pad(invN++, 4)}`, cust: c.id, period: `${new Date(m).getFullYear()}-${K.pad(new Date(m).getMonth() + 1)}`, issued, due, amount: plan.price, paid: 0 };
        invoices.push(inv);
        // payment behaviour: most pay; a few run late; a small group stops paying
        const last = mi === months.length - 1, prev = mi === months.length - 2;
        let pays = 1;
        if (behaviour > 0.93) pays = last || prev ? 0 : 1;
        else if (last) pays = r.chance(behaviour < 0.75 ? 0.93 : 0.72) ? 1 : 0;
        if (pays) { let t = due + r.int(-5, behaviour < 0.62 ? 1 : 9) * D + r.int(7, 21) * H + r.int(0, 59) * M; if (t > now) t = now - r.int(1, 30) * H; if (t < issued) t = issued + r.int(2, 30) * H; const byPhone = r.chance(0.1); payments.push({ id: 'pm' + payments.length, t, ref: mref(), amount: plan.price, phone: c.phones[0], billRef: byPhone ? r.pick(['wifi', 'internet', c.name.split(' ')[0].toLowerCase(), '']) : c.acc, cust: c.id, method: 'M-Pesa Paybill', match: byPhone ? 'phone' : 'account' }); inv.paid = plan.price; }
      });
    }
    // ZuriNet Hotspots buys business fibre for its Kitengela Bus Park Wi-Fi site (see Pentarch Hotspot)
    { const z = zones[2]; const c = { id: 'c' + (customers.length + 1), acc: 'TF' + ++accNo, name: 'ZuriNet Hotspots', contact: 'Joyce Wanjiru', kind: 'Business', phones: ['07•• ••• 220'], email: 'ops@zurinet.co.ke', zone: z.id, lat: -1.474, lng: 36.959, address: 'Kitengela Bus Park, off Namanga Rd', plan: 'pl6', status: 'active', installed: now - 400 * D, pppoe: { user: '', pass: 'zu' + r.int(100000, 999999) }, ip: '102.217.44.18', pop: 'pop3', equip: [{ type: 'ONU', model: 'Huawei EG8145X6', serial: ser('HWTC') }, { type: 'Router', model: 'MikroTik hAP ac³ (hotspot)', serial: 'HF31P0AB27' }], wa: true, waGroup: true, points: 0, tags: ['Reseller ISP'], notes: 'Hotspot backhaul for ZuriNet Kitengela Bus Park', churned: 0, beh: 0.1, ref: '' }; c.pppoe.user = c.acc.toLowerCase() + '@tandaza'; customers.push(c); months.forEach((m) => { const inv = { id: 'i' + invN, no: `INV-${new Date(m).getFullYear().toString().slice(2)}${K.pad(new Date(m).getMonth() + 1)}-${K.pad(invN++, 4)}`, cust: c.id, period: `${new Date(m).getFullYear()}-${K.pad(new Date(m).getMonth() + 1)}`, issued: m, due: m + 5 * D, amount: 7500, paid: 7500 }; invoices.push(inv); payments.push({ id: 'pm' + payments.length, t: Math.min(now - H, m + 3 * D + 10 * H), ref: mref(), amount: 7500, phone: '07•• ••• 220', billRef: c.acc, cust: c.id, method: 'M-Pesa Paybill', match: 'account' }); }); }
    // churned customers (disconnected) in recent months
    customers.filter((c) => c.beh > 0.965).forEach((c, i) => { c.status = 'disconnected'; c.churned = now - r.int(3, 120) * D; c.notes = r.pick(['Moved to Nakuru', 'Switched provider', 'Relocated: no coverage at new address', 'Cost: moved to mobile data']); });
    // disconnected accounts: no invoices after churn; earlier ones were settled or written off
    const gone = new Set(customers.filter((c) => c.status === 'disconnected').map((c) => c.id));
    for (let k = invoices.length - 1; k >= 0; k--) { const v = invoices[k]; if (!gone.has(v.cust)) continue; const c = customers.find((x) => x.id === v.cust); if (v.issued > c.churned) invoices.splice(k, 1); else v.paid = v.amount; }
    // suspensions: overdue beyond grace
    const bal = {}; invoices.forEach((v) => (bal[v.cust] = (bal[v.cust] || 0) + v.amount - v.paid));
    customers.forEach((c) => { if (c.status !== 'active') return; const od = invoices.filter((v) => v.cust === c.id && v.paid < v.amount && v.due + 5 * D < now); if (od.length && c.beh < 0.93 && r.chance(0.22)) { c.notes = 'Promise to pay expired ' + K.date(now - D); return; } if (od.length) { c.status = 'suspended'; c.suspendedAt = Math.max(...od.map((v) => v.due + 5 * D)) + 2 * H; if (c.suspendedAt > now) c.suspendedAt = now - 3 * H; } });
    // a few pending installs
    // unmatched C2B payments
    payments.push({ id: 'pmu1', t: now - 2 * H - 14 * M, ref: mref(), amount: 2500, phone: '07•• ••• 802', billRef: 'TF1O7', cust: '', method: 'M-Pesa Paybill', match: '' });
    payments.push({ id: 'pmu2', t: now - 26 * H, ref: mref(), amount: 1500, phone: '07•• ••• 119', billRef: 'house b4', cust: '', method: 'M-Pesa Paybill', match: '' });
    payments.push({ id: 'pmu3', t: now - 3 * D, ref: mref(), amount: 3000, phone: '07•• ••• 451', billRef: 'Wanjiku', cust: '', method: 'M-Pesa Paybill', match: '' });
    { const bl = {}; invoices.forEach((v) => (bl[v.cust] = (bl[v.cust] || 0) + v.amount - v.paid)); const sus = customers.filter((c) => c.status === 'suspended' && c.kind === 'Home');
      const a = sus[1], b = sus[4]; const p2 = payments.find((x) => x.id === 'pmu2'), p3 = payments.find((x) => x.id === 'pmu3');
      if (a) { p2.billRef = a.address.split(',')[1].trim().toLowerCase(); p2.amount = bl[a.id]; }
      if (b) { p3.billRef = b.name.split(' ')[1]; p3.amount = bl[b.id]; } }
    payments.sort((a, b) => a.t - b.t);
    // apply payments to invoice paid amounts already set; points: 1 per KES 100 paid
    payments.forEach((p) => { const c = customers.find((x) => x.id === p.cust); if (c) c.points += Math.floor(p.amount / 100); });
    // leads
    const SRC = ['Facebook ad', 'Referral', 'Walk-in', 'WhatsApp', 'Website', 'Flyer', 'Estate caretaker'];
    const leads = [];
    const stages = ['new', 'new', 'new', 'new', 'survey', 'survey', 'survey', 'surveyed', 'surveyed', 'install', 'install', 'install', 'won', 'won', 'won', 'won', 'lost', 'lost'];
    stages.forEach((st, i) => { const z = r.pick(zones); const f = r.pick(FIRST), l = r.pick(LAST); const t = now - r.int(1, 18) * D - r.int(0, 10) * H; const tech = techs.find((x) => x.zones.includes(z.id)) || techs[0];
      leads.push({ id: 'ld' + (i + 1), name: f + ' ' + l, phone: MK(r.pick(['0712', '0722', '0741', '0757', '0790', '0110']) + r.int(100000, 999999)), zone: z.id, address: `${r.pick(ESTATES[z.id])}, ${ROADS[z.id]}`, lat: +(z.lat + (r() - 0.5) * 0.03).toFixed(5), lng: +(z.lng + (r() - 0.5) * 0.03).toFixed(5), plan: r.pick(['pl1', 'pl2', 'pl2', 'pl3', 'pl5']), source: r.pick(SRC), stage: st, created: t,
        survey: st === 'new' ? null : { tech: tech.id, date: st === 'survey' ? today + r.int(0, 3) * D + r.int(9, 16) * H : t + 2 * D, result: st === 'survey' ? '' : st === 'lost' && i % 2 ? 'Not feasible' : 'Feasible', fat: st === 'survey' ? '' : `FAT-${z.name.slice(0, 3).toUpperCase()}-${r.int(10, 60)}`, dist: st === 'survey' ? '' : r.int(40, 260), notes: st === 'lost' && i % 2 ? 'No free port on nearest FAT; next splitter 600 m away' : st === 'survey' ? '' : 'Clear path along perimeter wall; needs 2 poles' },
        lostReason: st === 'lost' ? (i % 2 ? 'No coverage' : 'Chose competitor on price') : '', ref: st !== 'new' && r.chance(0.3) ? customers[r.int(0, 200)].id : '' }); });
    // jobs
    const jobs = [];
    leads.filter((l) => l.stage === 'install').forEach((l, i) => jobs.push({ id: 'jb' + (jobs.length + 1), type: 'Installation', lead: l.id, cust: '', tech: (techs.find((x) => x.zones.includes(l.zone)) || techs[0]).id, date: today + i * D + (9 + i) * H, status: i === 0 ? 'in progress' : 'scheduled', notes: 'Drop cable from ' + (l.survey ? l.survey.fat : 'FAT') + ', ' + (l.survey ? l.survey.dist : 120) + ' m', materials: '' }));
    [['Repair', 'LOS red light on ONU'], ['Repair', 'Slow speeds in evening'], ['Relocation', 'Moving from B12 to C4 same estate'], ['Repair', 'Router reset, Wi-Fi password lost']].forEach(([type, notes], i) => { const c = customers[r.int(0, 300)]; jobs.push({ id: 'jb' + (jobs.length + 1), type, lead: '', cust: c.id, tech: (techs.find((x) => x.zones.includes(c.zone)) || techs[0]).id, date: today + (i < 2 ? 0 : 1) * D + (10 + i * 2) * H, status: i === 0 ? 'en route' : 'scheduled', notes, materials: '' }); });
    leads.filter((l) => l.stage === 'won').forEach((l, i) => jobs.push({ id: 'jb' + (jobs.length + 1), type: 'Installation', lead: l.id, cust: '', tech: (techs.find((x) => x.zones.includes(l.zone)) || techs[0]).id, date: now - (i + 2) * D, status: 'done', notes: 'Installed and tested', materials: 'ONU, 1 × router, 120 m drop cable' }));
    // tickets
    const CATS = [['No internet', 'P1'], ['Slow speed', 'P2'], ['Intermittent connection', 'P2'], ['Billing query', 'P3'], ['Relocation request', 'P3'], ['Router / Wi-Fi password', 'P3'], ['Upgrade request', 'P3'], ['LOS light on ONU', 'P1']];
    const tickets = [];
    for (let i = 0; i < 46; i++) {
      const c = customers[r.int(0, customers.length - 1)]; const [cat, pr] = r.pick(CATS); const created = now - (i < 9 ? r.int(10, 400) * M : r.int(1, 25) * D + r.int(0, 600) * M);
      const open = i < 12; const resp = created + r.int(4, pr === 'P1' ? 50 : 150) * M; const res = open ? 0 : resp + r.int(30, pr === 'P1' ? 300 : 1600) * M;
      tickets.push({ id: 'tk' + (i + 1), no: 'TK-' + (5210 - i), cust: c.id, subject: cat + (r.chance(0.4) ? ' since ' + r.pick(['morning', 'yesterday', 'last night', '2 days']) : ''), cat, pr, status: open ? (i % 4 === 3 ? 'pending' : 'open') : 'resolved', created, firstResp: open && i % 3 === 0 ? 0 : Math.min(resp, now), resolved: res, assignee: r.pick(techs).id, channel: r.pick(['Call', 'WhatsApp', 'SMS', 'Portal']), csat: open ? 0 : r.pick([5, 5, 4, 4, 4, 3, 5, 2]),
        comments: [{ t: created, by: 'customer', text: r.pick(['Internet has been off since morning, the light is red.', 'Speeds are very slow in the evening, cannot stream.', 'I paid on Paybill but my account is still suspended.', 'Please help me change my Wi-Fi password.', 'Connection keeps dropping every few minutes.', 'I want to upgrade to 40 Mbps.']) }] });
    }
    tickets.forEach((t) => { if (t.firstResp) t.comments.push({ t: t.firstResp, by: 'agent', text: 'Thanks, we are checking your line now. We will update you shortly.' }); if (t.resolved) t.comments.push({ t: t.resolved, by: 'agent', text: 'Issue fixed on our side. Please confirm you are back online.' }); });
    // outages
    const outages = [
      { id: 'ou1', zones: ['z3'], cause: 'Fibre cut on Namanga Rd (road works near Kitengela mall)', start: now - 95 * M, eta: now + 2 * H, status: 'active', updates: [{ t: now - 90 * M, text: 'Team dispatched. Splicing expected by 4 pm.' }], sent: { sms: 0, wa: 0 } },
      { id: 'ou2', zones: ['z8'], cause: 'Power outage at Fedha POP; generator failed to start', start: now - 3 * D - 4 * H, eta: now - 3 * D - 2 * H, status: 'resolved', end: now - 3 * D - 1.5 * H, updates: [{ t: now - 3 * D - 3 * H, text: 'Generator technician on site.' }], sent: { sms: 41, wa: 2 }, credit: 0 },
    ];
    // automation
    const rules = [
      { id: 'ru1', event: 'Invoice issued', when: 0, ch: 'SMS', on: true, tpl: 'Tandaza Fibre: your {{month}} invoice of KES {{amount}} is ready. Pay via Paybill {{paybill}}, Account {{acc}} by {{due}}.' },
      { id: 'ru2', event: 'Payment reminder', when: -3, ch: 'WhatsApp', on: true, tpl: 'Hi {{first}}, a reminder that KES {{balance}} is due on {{due}}. Paybill {{paybill}}, Account {{acc}}. Ignore if already paid.' },
      { id: 'ru3', event: 'Due today', when: 0, ch: 'SMS', on: true, tpl: 'Tandaza: KES {{balance}} is due today. Paybill {{paybill}} Acc {{acc}}. Service pauses after {{grace}} days.' },
      { id: 'ru4', event: 'Overdue', when: 2, ch: 'Both', on: true, tpl: 'Tandaza: your account {{acc}} is KES {{balance}} overdue. Pay by {{suspend}} to avoid suspension.' },
      { id: 'ru5', event: 'Suspended', when: 0, ch: 'SMS', on: true, tpl: 'Tandaza: internet paused on {{acc}} for KES {{balance}} unpaid. Pay via Paybill {{paybill}} and you reconnect automatically within 2 minutes.' },
      { id: 'ru6', event: 'Payment received', when: 0, ch: 'SMS', on: true, tpl: 'Tandaza: KES {{amount}} received ({{ref}}). Balance KES {{balance}}. Thank you, {{first}}.' },
      { id: 'ru7', event: 'Reconnected', when: 0, ch: 'SMS', on: true, tpl: 'Tandaza: welcome back {{first}}, your {{plan}} is active again.' },
      { id: 'ru8', event: 'Welcome', when: 0, ch: 'WhatsApp', on: true, tpl: 'Karibu Tandaza Fibre, {{first}}! Account {{acc}}, plan {{plan}}. Support: 0709 455 100 or reply here.' },
      { id: 'ru9', event: 'Outage notice', when: 0, ch: 'Both', on: true, tpl: 'Tandaza: service interruption in {{zone}}: {{cause}}. Expected back by {{eta}}. Sorry for the inconvenience.' },
    ];
    const waGroups = zones.map((z) => ({ zone: z.id, name: `Tandaza ${z.name} Updates`, autoAdd: z.id !== 'z7', admins: 2, created: now - r.int(100, 400) * D }));
    const broadcasts = [
      { id: 'bc1', t: today + D + 9 * H, groups: zones.map((z) => z.id), text: 'Happy holidays from Tandaza! Our support line runs 8 am–8 pm through the festive season.', status: 'scheduled', ch: 'WhatsApp' },
      { id: 'bc2', t: now - 4 * D, groups: ['z1', 'z7'], text: 'Planned maintenance tonight 1–3 am on the Kasarani OLT. Short drops expected.', status: 'sent', ch: 'WhatsApp' },
    ];
    const campaigns = [
      { id: 'cp1', name: 'Overdue 3+ days: reminder call', audience: 'overdue3', lang: 'Kiswahili + English', time: '18:30', days: 'Mon–Sat', script: 'Habari, hii ni Tandaza Fibre. Akaunti yako ina deni la shilingi {{balance}}. Bonyeza moja kulipa sasa kupitia M-Pesa, au mbili kuongea na mhudumu.', status: 'ready', runs: [{ t: now - D, called: 38, answered: 24, paid: 9, promised: 7, transfer: 3 }] },
      { id: 'cp2', name: 'Suspended 7+ days: win back', audience: 'suspended7', lang: 'English', time: '11:00', days: 'Sat', script: 'Hello, this is Tandaza Fibre. We miss you. Pay {{balance}} shillings and get one week free. Press 1 to receive the payment prompt.', status: 'paused', runs: [] },
    ];
    const ivr = { greeting: 'Karibu Tandaza Fibre. For English press 1, kwa Kiswahili bonyeza 2.', nodes: [
      { key: '1', label: 'Billing and payments', action: 'balance', prompt: 'Your balance is read out, then you can receive an M-Pesa prompt.' },
      { key: '2', label: 'Technical support', action: 'queue', target: 'Support queue', prompt: 'If your ONU shows a red light, press 1 to report a line fault.' },
      { key: '3', label: 'New connection', action: 'queue', target: 'Sales', prompt: 'Connecting you to our sales team.' },
      { key: '4', label: 'Outage information', action: 'outage', prompt: 'Reads active outages in your zone.' },
      { key: '0', label: 'Speak to an agent', action: 'queue', target: 'Helpline (Msaada Support)', prompt: 'Transferring you to the helpline on 0709 455 100.' },
    ] };
    const offers = [
      { id: 'of1', code: 'KARIBU50', desc: '50% off the first month for new home connections', type: 'pct', value: 50, uses: 14, max: 100, active: true, expires: today + 20 * D },
      { id: 'of2', code: 'UPGRADE1', desc: 'Upgrade to the next speed tier free for one month', type: 'upgrade', value: 1, uses: 31, max: 0, active: true, expires: today + 40 * D },
      { id: 'of3', code: 'BIASHARAFREE', desc: 'Installation fee waived for business plans', type: 'install', value: 3500, uses: 4, max: 20, active: false, expires: today - 3 * D },
    ];
    const referrals = leads.filter((l) => l.ref).map((l, i) => ({ id: 'rf' + (i + 1), referrer: l.ref, lead: l.id, name: l.name, status: l.stage === 'won' ? (i % 2 ? 'rewarded' : 'installed') : 'pending', reward: 500, t: l.created }));
    const sms = [];
    const waLog = []; const wl = (key, type, text, t, cust) => waLog.push({ id: 'wl' + waLog.length, t, key, type, text, cust: cust || '' });
    customers.filter((c) => c.wa && c.waGroup && c.installed > now - 30 * D).forEach((c) => wl(c.zone, 'join', `${c.name} added (invite link sent)`, c.installed + 2 * H, c.id));
    customers.filter((c) => c.status === 'disconnected').forEach((c) => { if (c.waGroup) wl(c.zone, 'leave', `${c.name} removed: account disconnected`, c.churned + 6 * H, c.id); c.waGroup = false; });
    wl('z1', 'message', 'Tandaza: planned maintenance in Kasarani tonight 1–3 am on the Kasarani OLT. Short drops expected.', now - 4 * D, '');
    wl('z7', 'message', 'Tandaza: planned maintenance in Kahawa West tonight 1–3 am. Short drops expected.', now - 4 * D, '');
    wl('z8', 'message', 'Tandaza: service interruption in Embakasi. Cause: power outage at Fedha POP. Expected back by 8:30 am.', now - 3 * D - 4 * H, '');
    wl('z8', 'message', 'Tandaza: service in Embakasi is back. If you are still offline, restart your router.', now - 3 * D - 1.5 * H, '');
    wl('z3', 'message', 'Tandaza: service interruption in Kitengela. Cause: fibre cut on Namanga Rd. Expected back this afternoon. No need to report it.', now - 90 * M, '');
    waLog.sort((a, b) => b.t - a.t);
    const nm = (c) => (c.kind === 'Business' && c.contact ? c.contact : c.name).split(' ')[0];
    payments.filter((p) => p.cust && p.t > now - 12 * D).forEach((p) => { const c = customers.find((x) => x.id === p.cust); sms.push({ id: 'ms' + sms.length, t: p.t + 9000, cust: c.id, to: c.phones[0], ch: 'SMS', ev: 'Payment received', text: `Tandaza: KES ${K.num(p.amount)} received (${p.ref}). Balance KES 0. Thank you, ${nm(c)}.`, status: 'Delivered' }); });
    customers.filter((c) => c.status === 'suspended' && c.suspendedAt > now - 25 * D).forEach((c) => { sms.push({ id: 'ms' + sms.length, t: c.suspendedAt, cust: c.id, to: c.phones[0], ch: 'SMS', ev: 'Suspended', text: `Tandaza: internet paused on ${c.acc} for unpaid balance. Pay via Paybill 4092170 and you reconnect automatically within 2 minutes.`, status: r.chance(0.95) ? 'Delivered' : 'Failed' }); sms.push({ id: 'ms' + sms.length, t: c.suspendedAt - 3 * D, cust: c.id, to: c.phones[0], ch: c.wa ? 'WhatsApp' : 'SMS', ev: 'Overdue', text: `Tandaza: your account ${c.acc} is overdue. Pay by ${K.date(c.suspendedAt)} to avoid suspension.`, status: 'Delivered' }); });
    sms.sort((a, b) => b.t - a.t);
    return {
      settings: { company: 'Tandaza Fibre Ltd', short: 'Tandaza', paybill: '4092170', support: '0709 455 100', ivrLine: '0709 811 400', grace: 5, autoSuspend: true, autoReconnect: true, installFee: 3500, vat: 16, kraPin: 'P051987620K', sender: 'TANDAZA', invoiceDay: 1, dueDays: 5 },
      sla: { P1: { resp: 30, res: 240, name: 'Critical: no service' }, P2: { resp: 60, res: 480, name: 'Degraded service' }, P3: { resp: 240, res: 1440, name: 'Request or query' } },
      loyalty: { per: 100, redeemAt: 500, value: 500, tenure: 50 },
      zones, pops, plans, techs, customers, invoices, payments, leads, jobs, tickets, outages, rules, waGroups, broadcasts, waLog, campaigns, ivr, offers, referrals, messages: sms, callLog: [], activity: [],
    };
  };
})();
