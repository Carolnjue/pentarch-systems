/* Pentarch Agent Portal — sample programme data. People, businesses and numbers are fictional; commission amounts are demo figures, not Pentarch prices. */
window.AG_SEED = function () {
  const r = K.rng(9031), D = 864e5, now = Date.now(), mask = K.masker(), L = AGL;
  const products = [
    { id: 'pos', name: 'Pentarch POS', who: 'Dukas, minimarts, hardware and agrovet shops', does: 'Sells offline, M-Pesa, credit book, shifts, stock and branches', base: 1550, bonus: 3000 },
    { id: 'medicore', name: 'Pentarch MediCore', who: 'Pharmacies, clinics and small hospitals', does: 'Pharmacy, clinic and hospital workflows that keep working offline', base: 3900, bonus: 5000 },
    { id: 'isp', name: 'Pentarch ISP', who: 'Small internet providers', does: 'Subscriber billing, network map, field jobs and support tickets', base: 2650, bonus: 1000 },
    { id: 'hotspot', name: 'Pentarch Hotspot', who: 'Cafés, hostels, estates and shops offering Wi-Fi', does: 'Pay-to-browse Wi-Fi with M-Pesa and vouchers', base: 1150, bonus: 1000 },
    { id: 'books', name: 'Pentarch Books', who: 'Small businesses and their accountants', does: 'Invoices, expenses and clean exports for the accountant', base: 980, bonus: 1000 },
    { id: 'solar', name: 'Pentarch Solar', who: 'Solar installers and resellers', does: 'Sizing, quotes, installations and monitoring', base: 2200, bonus: 1000 },
  ];
  const counties = ['Nairobi', 'Kiambu', 'Nakuru', 'Mombasa', 'Kisumu', 'Uasin Gishu', 'Machakos', 'Kakamega', 'Nyeri', 'Meru', 'Kajiado'];
  const A = (id, name, county, town, level, occ, joined, extra) => Object.assign({ id, name, county, town, level, occupation: occ, joined, status: 'active', phone: mask('07' + r.int(10000000, 99999999)), idNo: '2' + r.int(1000000, 9999999), pin: 'A00' + r.int(1000000, 9999999) + 'X', kyc: { idMatch: 'match', mpesaName: name.toUpperCase(), verifiedAt: joined + 2 * D }, payout: { method: 'mpesa', number: '' }, code: name.split(' ')[0].toUpperCase() + county.slice(0, 3).toUpperCase(), cert: { passedAt: joined + 5 * D, score: 0.8 }, onboarding: { call: joined + 3 * D, shadow: 2 }, agreement: 'v2.1 (1 Nov 2026)', lastActive: now - r.int(0, 9) * D }, extra || {});
  const agents = [
    A('a1', 'Brian Otieno', 'Nakuru', 'Nakuru town', 'agent', 'Computer shop attendant', now - 120 * D),
    A('a2', 'Wanjiru Kamau', 'Nairobi', 'Kasarani', 'senior', 'Freelance accountant', now - 330 * D),
    A('a3', 'Hassan Ali', 'Mombasa', 'Nyali', 'senior', 'IT support', now - 290 * D),
    A('a4', 'Grace Chebet', 'Uasin Gishu', 'Eldoret', 'agent', 'Pharmaceutical rep', now - 160 * D),
    A('a5', 'Peter Mutua', 'Machakos', 'Machakos town', 'agent', 'Teacher (part-time)', now - 95 * D),
    A('a6', 'Faith Wekesa', 'Kakamega', 'Kakamega town', 'agent', 'Cyber café owner', now - 70 * D),
    A('a7', 'Tumaini Tech Solutions', 'Kisumu', 'Kisumu CBD', 'reseller', 'IT shop (registered business)', now - 400 * D, { idNo: '', pin: 'P05' + r.int(1000000, 9999999) + 'K', business: { type: 'PVT', no: 'PVT-' + r.int(10000000, 99999999) }, payout: { method: 'paybill', number: '000 000 (demo) acc. TUMAINI' }, code: 'TUMAINI' }),
    A('a8', 'Kevin Njoroge', 'Kiambu', 'Ruiru', 'agent', 'Solar installer', now - 140 * D),
    A('a9', 'Mercy Achieng', 'Nairobi', 'Westlands', 'agent', 'Sales executive', now - 110 * D),
    A('a10', 'Daniel Kiprotich', 'Nakuru', 'Naivasha', 'agent', 'Agrovet owner', now - 85 * D),
    A('a11', 'Lucy Wairimu', 'Nyeri', 'Nyeri town', 'agent', 'Bookkeeper', now - 60 * D, { cert: { passedAt: 0, score: 0 } }),
    A('a12', 'Samuel Mwiti', 'Meru', 'Meru town', 'agent', 'Phone repair shop', now - 48 * D),
    A('a13', 'Joyce Nduta', 'Kajiado', 'Kitengela', 'agent', 'Hardware shop owner', now - 200 * D, { status: 'suspended', suspendReason: 'Shared demo log-ins with a client — under review' }),
    A('a14', 'Ochieng Omondi', 'Nakuru', 'Gilgil', 'agent', 'Driver and part-time sales', now - 33 * D, { lastActive: now - 19 * D }),
  ];
  agents[0].payout.number = agents[0].phone; agents.forEach((a) => { if (a.payout.method === 'mpesa') a.payout.number = a.phone; });
  agents[5].payout.number = '07•• ••• 000'; agents[5].payout.badNumber = true; // will fail in B2C (not on M-Pesa)
  agents[13].cert = { passedAt: 0, score: 0 }; agents[13].onboarding = { call: now - 30 * D, shadow: 0 };
  const applications = [
    { id: 'ap1', t: now - 20 * 36e5, name: 'Esther Moraa', county: 'Kisumu', town: 'Kondele', occupation: 'Pharmacy technician', phone: mask('0722' + r.int(100000, 999999)), idNo: '3' + r.int(1000000, 9999999), pin: 'A01' + r.int(1000000, 9999999) + 'M', kin: 'Moraa N. (sister)', referral: 'Saw a Pentarch MediCore post', kyc: 'match', mpesaName: 'ESTHER MORAA', status: 'new' },
    { id: 'ap2', t: now - 31 * 36e5, name: 'John Kariuki', county: 'Nyeri', town: 'Karatina', occupation: 'Shopkeeper', phone: mask('0711' + r.int(100000, 999999)), idNo: '2' + r.int(1000000, 9999999), pin: 'A00' + r.int(1000000, 9999999) + 'Q', kin: 'Kariuki W. (wife)', referral: 'Met an agent at a trade fair', kyc: 'partial', kycNote: 'Date of birth differs from the register', mpesaName: 'JOHN KARIUKI', status: 'new' },
    { id: 'ap3', t: now - 54 * 36e5, name: 'Highland Computers', county: 'Nakuru', town: 'Molo', occupation: 'Computer shop (BN)', phone: mask('0733' + r.int(100000, 999999)), idNo: '', pin: 'P05' + r.int(1000000, 9999999) + 'B', business: { type: 'BN', no: 'BN-' + r.int(100000, 999999) }, kin: '', referral: 'Website form', kyc: 'match', mpesaName: 'HIGHLAND COMPUTERS', status: 'new', reseller: true },
    { id: 'ap4', t: now - 9 * D, name: 'Ken Barasa', county: 'Kakamega', town: 'Mumias', occupation: 'Student', phone: mask('0700' + r.int(100000, 999999)), idNo: '3' + r.int(1000000, 9999999), pin: '', kin: '', referral: '', kyc: 'nomatch', mpesaName: '—', status: 'rejected', reason: 'ID details did not match the register and no KRA PIN given. You can apply again with a KRA PIN.' },
  ];
  const biz = ['Mama Ngina Minimart', 'Upendo Pharmacy', 'Baraka Hardware', 'Lake View Clinic', 'Fresh Mart Duka', 'Sunrise Agrovet', 'Kijiji Net Wi-Fi', 'Tumaini Wholesalers', 'Salama Chemist', 'Greenleaf Café', 'Riverside Hostel', 'Mlimani Hardware', 'Neema Beauty Shop', 'Pwani Fibre', 'Rafiki Electronics', 'Jirani Minimart', 'Imani Medical Centre', 'Kilele Solar', 'Afya Bora Pharmacy', 'Kona Butchery', 'Jua Kali Spares', 'Bahari Café', 'Hope Dental', 'Zamzam Supermarket', 'Faraja Clinic', 'Mwangaza Solar', 'Sokoni Agrovet', 'Nyota Cyber', 'Tausi Boutique', 'Kipepeo Hostel', 'Simba Wholesalers', 'Mvua Hardware', 'Lulu Chemist', 'Ushindi Minimart'];
  const owners = ['Mary Wambui', 'Joseph Kimani', 'Fatuma Said', 'James Ouma', 'Rose Akinyi', 'Paul Kiptoo', 'Agnes Mumbua', 'David Kibet', 'Esther Nyambura', 'Moses Barasa', 'Jane Atieno', 'Simon Gitau'];
  const clients = [], lines = [], leads = [];
  const prodFor = (a) => (a.occupation.match(/harma/) ? 'medicore' : a.occupation.match(/olar/) ? 'solar' : a.occupation.match(/IT|ompute|yber/) ? r.pick(['isp', 'hotspot', 'pos']) : a.occupation.match(/ccount|ookkeep/) ? r.pick(['books', 'pos']) : r.pick(['pos', 'pos', 'hotspot', 'books', 'medicore']));
  let bi = 0;
  const activeAgents = agents.filter((a) => a.id !== 'a14');
  activeAgents.forEach((a) => {
    const n = a.id === 'a7' ? 5 : a.level === 'senior' ? 4 : a.id === 'a1' ? 3 : r.int(0, 3);
    for (let i = 0; i < n; i++) {
      const pid = prodFor(a); const p = products.find((x) => x.id === pid) || products[0];
      const startDaysAgo = Math.min((now - a.joined) / D - 10, r.int(20, a.level === 'agent' ? 110 : 380));
      const start = now - Math.max(15, Math.round(startDaysAgo)) * D;
      const c = { id: 'cl' + clients.length, business: biz[bi++ % biz.length], owner: r.pick(owners), phone: mask('07' + r.int(10000000, 99999999)), county: a.county, product: p.id, agent: a.id, started: start, stage: 'paying', payments: [], refundAt: 0 };
      // free first month (trial), then monthly payments
      c.payments.push({ ref: 'PAY-' + c.id + '-0', t: start, kind: 'trial', trial: true, monthIndex: 0 });
      c.payments.push({ ref: 'PAY-' + c.id + '-S', t: start + 31 * D, kind: 'setup', product: p.id, monthIndex: 0 });
      let m = 1; for (let t = start + 31 * D; t < now - 2 * D; t += 30 * D) { if (a.id === 'a6' && m > 1) break; c.payments.push({ ref: 'PAY-' + c.id + '-' + m, t: t + r.int(0, 2) * D, kind: 'software', base: p.base, monthIndex: m }); m++; }
      if (m - 1 > 12 && a.level === 'agent') c.stage = 'capped';
      if (c.payments.length <= 2) c.stage = 'trial';
      clients.push(c);
    }
  });
  // one refunded client within 60 days (clawback) and one cancelled later
  const refundC = clients.find((c) => c.agent === 'a9' && c.payments.length >= 3) || clients.find((c) => c.agent !== 'a1' && c.payments.length >= 3);
  // build commission lines
  const bonusTable = Object.fromEntries(products.map((p) => [p.id, p.bonus]));
  clients.forEach((c) => { const a = agents.find((x) => x.id === c.agent); c.payments.forEach((pm) => { if (pm.trial) return; const amt = L.commissionFor(Object.assign({}, pm, { product: c.product }), a.level, bonusTable); if (!amt) return; lines.push({ id: 'l' + lines.length, agent: a.id, client: c.id, product: c.product, kind: pm.kind, monthIndex: pm.monthIndex, clearedAt: pm.t, due: L.dueDate(pm.t), amount: amt, status: 'pending', ref: pm.ref, rule: `${L.LEVELS[a.level].name} · ${pm.kind === 'setup' ? 'set-up bonus' : Math.round(L.rateFor(a.level, pm.monthIndex) * 100) + '% of paid month ' + pm.monthIndex + ' (excl. VAT)'}`, ruleVer: 'v2.1' }); }); });
  if (refundC) { refundC.refundAt = now - 5 * D; refundC.stage = 'cancelled'; refundC.refundNote = 'Client asked for a refund — system did not suit their stock size'; lines.filter((l) => l.client === refundC.id && now - 5 * D - l.clearedAt <= 60 * D).forEach((l) => lines.push({ id: 'l' + lines.length, agent: l.agent, client: l.client, product: l.product, kind: 'reversal', monthIndex: l.monthIndex, clearedAt: now - 5 * D, due: now - 5 * D, amount: L.clawback(l, now - 5 * D), status: 'pending', ref: 'REF-' + l.ref, rule: 'Clawback — client refunded within 60 days (reverses ' + l.id + ')', reverses: l.id, ruleVer: 'v2.1' })); }
  // fraud hold: client paying from the agent's own number
  const hold = lines.find((l) => l.agent === 'a12' && l.amount > 0); if (hold) { hold.status = 'held'; hold.holdReason = 'Client payment came from the agent’s own M-Pesa number — under review'; }
  // past payout runs (two months) mark lines paid
  const runs = [];
  const monthStart = (k) => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - k); return d.getTime(); };
  [2, 1].forEach((k) => { const cutoff = monthStart(k - 1) - 1; const rid = 'run' + k; const per = {}; lines.filter((l) => l.status === 'pending' && l.due <= cutoff && l.amount !== 0).forEach((l) => { (per[l.agent] = per[l.agent] || []).push(l); });
    const items = []; Object.entries(per).forEach(([aid, ls]) => { const st = L.statement(ls.map((l) => ({ amount: l.amount, status: 'due' })), 0, 0.05, 1000); if (!st.pay) return; ls.forEach((l) => { l.status = 'paid'; l.runId = rid; }); const ag = agents.find((x) => x.id === aid); items.push({ agent: aid, lines: ls.map((l) => l.id), earned: st.earned, reversals: st.reversals, carried: 0, gross: st.gross, wht: st.wht, net: st.net, method: ag.payout.method, result: 'completed', receipt: 'UA' + Math.random().toString(36).slice(2, 10).toUpperCase(), name: ag.kyc.mpesaName, invoice: 'approved' }); });
    const d = new Date(monthStart(k - 1)); d.setDate(10); runs.push({ id: rid, period: new Date(monthStart(k)).toLocaleString('en-GB', { month: 'long', year: 'numeric' }), cutoff, created: d.getTime() - 2 * D, initiator: 'Njeri Wahome', approver: 'Daniel Ruto', approvedAt: d.getTime(), status: 'completed', items, otpAt: 0 }); });
  // leads
  const stages = ['new', 'contacted', 'demo-booked', 'demo-done', 'trial', 'won', 'lost'];
  const leadBiz = ['Kito Hardware', 'Angaza Pharmacy', 'Shamba Agrovet', 'Mji Minimart', 'Vitu Electronics', 'Kesho Clinic', 'Kilimo Supplies', 'Haraka Wi-Fi', 'Tumaini Chemist', 'Bidii Wholesale', 'Ndoto Salon', 'Mwamba Hardware', 'Upeo Clinic', 'Jamii Minimart', 'Karibu Café', 'Pendo Pharmacy', 'Ujamaa Duka', 'Fahari Hostel', 'Neno Bookshop', 'Mapato Agrovet', 'Chui Hardware', 'Taji Supermarket', 'Mbegu Agrovet', 'Kiota Hostel', 'Furaha Chemist', 'Amani Minimart'];
  activeAgents.filter((a) => a.status === 'active' && a.cert.passedAt).forEach((a, ai) => { const n = a.id === 'a1' ? 7 : r.int(1, 4); for (let i = 0; i < n; i++) { const st = a.id === 'a1' ? stages[i % stages.length] : r.pick(stages); const created = now - r.int(2, 70) * D; leads.push({ id: 'ld' + leads.length, agent: a.id, business: leadBiz[(ai * 3 + i) % leadBiz.length] + (i > 3 ? ' ' + a.town.split(' ')[0] : ''), owner: r.pick(owners), phone: mask('07' + r.int(10000000, 99999999)), email: '', county: a.county, product: prodFor(a), stage: st, created, lastActivity: st === 'won' || st === 'lost' ? created + 10 * D : a.id === 'a1' && i === 1 ? now - 27 * D : created + r.int(0, Math.min(25, (now - created) / D)) * D, source: r.pick(['link', 'code', 'walk-in', 'referral']), consent: { how: r.pick(['In person', 'Phone call', 'WhatsApp message']), at: created, by: a.name }, dnc: false, demos: st.match(/demo|trial|won/) ? [{ id: 'dm' + leads.length, at: created + 4 * D, place: r.pick(['At the shop', 'Video call']), state: st === 'demo-booked' ? 'booked' : 'done', outcome: st === 'demo-booked' ? '' : 'Interested — asked for a trial' }] : [], lostReason: st === 'lost' ? r.pick(['Uses a free app', 'Too busy to switch now', 'Closed the shop']) : '' }); } });
  // an expired lead back in the pool
  const ex = leads.find((l) => l.agent === 'a10' && !['won', 'lost'].includes(l.stage)); if (ex) ex.lastActivity = now - 34 * D;
  const queries = [{ id: 'q1', agent: 'a4', line: (lines.find((l) => l.agent === 'a4') || {}).id, t: now - 3 * D, text: 'I think I am missing the set-up bonus for Salama Chemist — they paid on the 2nd.', status: 'open', replies: [] }];
  return {
    me: 'a1', products, counties, agents, applications, clients, lines, leads, runs, queries,
    settings: { wht: 0.05, minPayout: 1000, payDay: 10, agreement: 'v2.1 (1 Nov 2026)', showLeaderboard: true, manager: { name: 'Njeri Wahome', phone: '0700 000 512' }, finance: ['Njeri Wahome', 'Daniel Ruto'], holidays: ['2026-12-25', '2026-12-26', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-06-01', '2027-08-10', '2027-10-11', '2027-10-20', '2027-12-13', '2027-12-25', '2027-12-27'], payer: { name: 'Pentarch Systems', pin: 'P000000999Z' } },
    activity: [], notices: [],
  };
};
