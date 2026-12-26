/* Pentarch PayGo — pay-as-you-go solar: KYC, plans, M-Pesa payments, device tokens, arrears, agents, PAR. */
(function () {
  'use strict';
  const S = window.SOLAR, $ = K.$, esc = K.esc, I = K.icon;
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => { let a = hash(String(seed)); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const TODAY = () => K.iso();
  const MOD = 1e9;
  /* Counter-based token, in the spirit of OpenPAYGO Token: the device and server share a secret and a counter. */
  const tokBase = (secret, c) => hash(secret + ':' + c + ':pss') % MOD;
  const makeToken = (dev, days) => { dev.counter = (dev.counter || 0) + 1; const t = (tokBase(dev.secret, dev.counter) + days) % MOD; return String(t).padStart(9, '0'); };
  const fmtTok = (t) => t.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
  function checkToken(dev, tok) { tok = String(tok).replace(/\D/g, ''); if (tok.length !== 9) return null; const n = +tok; for (let c = (dev.devCounter || 0) + 1; c <= (dev.devCounter || 0) + 8; c++) { const d = (n - tokBase(dev.secret, c) + MOD) % MOD; if (d >= 1 && d <= 999) return { c, days: d }; } return null; }

  /* ---------- account maths ---------- */
  const plan = (id) => K.find('plans', id);
  const cust = (id) => K.find('customers', id);
  const acc = (id) => K.find('accounts', id);
  function state(a) {
    const p = plan(a.plan); const left = Math.max(0, p.price - a.paid);
    if (a.status === 'Repossessed') return { st: 'Repossessed', arrears: 0, left, credit: 0, p };
    if (left <= 0) return { st: 'Paid off', arrears: 0, left: 0, credit: 999, p };
    const credit = K.daysBetween(TODAY(), a.expiry);
    const arrears = credit < 0 ? -credit : 0;
    return { st: credit >= 0 ? 'Active' : 'Locked', arrears, credit, left, p, overdueAmt: arrears * p.daily };
  }
  function applyPayment(a, amount, method, receipt, agent) {
    const s = state(a); const p = s.p;
    const total = amount + (a.carry || 0);
    let days = Math.floor(total / p.daily); a.carry = total - days * p.daily;
    a.paid += amount;
    const start = a.expiry < TODAY() ? TODAY() : a.expiry;
    const dev = K.find('devices', a.device);
    let tok, unlock = false;
    if (a.paid >= p.price) { unlock = true; days = 999; a.status = 'Paid off'; a.expiry = K.iso(K.addDays(TODAY(), 3650)); tok = makeToken(dev, 999); }
    else { days = Math.min(days, 998); a.expiry = K.iso(K.addDays(start, days)); a.status = 'Active'; tok = days ? makeToken(dev, days) : null; }
    const pay = { id: K.uid('PM'), acc: a.id, amount, method, receipt, agent: agent || '', at: Date.now(), days, token: tok };
    K.db.payments.unshift(pay);
    if (tok) K.db.tokens.unshift({ id: K.uid('TK'), acc: a.id, device: dev.id, token: tok, days, at: Date.now(), counter: dev.counter, unlock });
    if (agent) { const ag = K.find('agents', agent); if (ag) ag.earned = (ag.earned || 0) + amount * ag.comm; }
    const c = cust(a.cust);
    K.sms(c.phone, tok ? `${K.db.company.name}: received ${K.kes(amount)} for ${a.id}. ${unlock ? 'Your system is now fully yours. Unlock code' : `Token for ${days} day${days > 1 ? 's' : ''}`}: ${fmtTok(tok)}. ${unlock ? '' : 'Credit to ' + K.date(a.expiry) + '.'}` : `${K.db.company.name}: received ${K.kes(amount)} for ${a.id}. Pay ${K.kes(p.daily - a.carry)} more for the next day.`);
    K.save();
    return pay;
  }

  /* ---------- seed ---------- */
  function seed() {
    const R = rng('payg-seed');
    const plans = [
      { id: 'PL1', name: 'Taa Tatu', product: 'Solar home kit: 3 lights, phone charging, radio', price: 9800, deposit: 1000, daily: 25, term: 365, grace: 0 },
      { id: 'PL2', name: 'Nyumbani TV', product: 'Home kit with 32" solar TV and 4 lights', price: 42000, deposit: 4000, daily: 85, term: 450, grace: 2 },
      { id: 'PL3', name: 'Biashara 1 kWh', product: '1 kWh lithium power box for a kiosk or salon', price: 78000, deposit: 8000, daily: 160, term: 450, grace: 2 },
      { id: 'PL4', name: 'Nyumbani 3 kWh', product: '3 kW inverter, 2.56 kWh LiFePO4, 4 × 550 W panels', price: 265000, deposit: 30000, daily: 520, term: 450, grace: 3 },
      { id: 'PL5', name: 'Pampu ya Jua', product: '750 W DC solar surface pump kit for irrigation', price: 96000, deposit: 10000, daily: 200, term: 450, grace: 3 }
    ];
    const agents = [
      { id: 'AG1', name: 'Peter Wambua', phone: '07•• ••• 452', area: 'Kangundo', comm: 0.04, float: 12000, earned: 0 },
      { id: 'AG2', name: 'Lucy Nduta', phone: '07•• ••• 019', area: 'Ruai', comm: 0.04, float: 8000, earned: 0 },
      { id: 'AG3', name: 'Hassan Abdi', phone: '07•• ••• 776', area: 'Wote', comm: 0.05, float: 6000, earned: 0 },
      { id: 'AG4', name: 'Esther Chepkoech', phone: '07•• ••• 318', area: 'Matuu', comm: 0.04, float: 9000, earned: 0 }
    ];
    const areas = ['Kangundo', 'Ruai', 'Wote', 'Matuu', 'Joska', 'Kamulu', 'Kitui town', 'Isinya'];
    const customers = [], accounts = [], devices = [], payments = [], tokens = [];
    for (let i = 0; i < 42; i++) {
      const area = areas[i % areas.length]; const pl = S.places.find((p) => p.area === area) || S.places[0];
      const ag = agents[i % agents.length];
      const c = { id: 'CU' + String(1001 + i), name: S.person(i + 11), phone: S.phone(), idNo: String(20000000 + Math.floor(R() * 19999999)), gender: i % 2 ? 'Female' : 'Male', area, county: pl.county, lat: pl.lat + (R() - 0.5) * 0.05, lng: pl.lng + (R() - 0.5) * 0.05, nok: S.person(i + 29) + ' · ' + S.phone(), occupation: ['Farmer', 'Shopkeeper', 'Boda boda rider', 'Teacher', 'Tailor', 'Mama mboga', 'Salon owner'][i % 7], income: [8000, 15000, 25000, 40000][i % 4], kyc: i > 38 ? 'Pending' : i === 37 ? 'Rejected' : 'Verified', agent: ag.id, joined: '', photo: null, score: 0 };
      c.score = Math.round(420 + R() * 380);
      customers.push(c);
      if (c.kyc !== 'Verified') continue;
      const p = plans[i % 5 === 4 ? 4 : i % 7 === 3 ? 3 : i % 3 === 2 ? 2 : i % 6 === 0 ? 0 : i % 2 ? 1 : 0];
      const startAgo = i % 6 === 0 && p.id === 'PL1' ? 400 + Math.floor(R() * 60) : 20 + Math.floor(R() * 320);
      const stopAt = i % 4 === 1 ? K.addDays(new Date(), -(3 + Math.floor(R() * 75))) : new Date();
      const start = K.addDays(new Date(), -startAgo); c.joined = K.iso(start);
      const dev = { id: 'DV' + String(70001 + i), serial: (p.id === 'PL4' ? 'PSS-H3-' : p.id === 'PL5' ? 'PSS-PM-' : 'PSS-K' + p.id.slice(2) + '-') + String(hash('d' + i)).slice(0, 6), model: p.name, secret: 'k' + hash('sec' + i).toString(16), counter: 0, devCounter: 0, acc: '' };
      const a = { id: 'AC' + String(5001 + i), cust: c.id, plan: p.id, device: dev.id, start: K.iso(start), paid: 0, carry: 0, expiry: K.iso(start), status: 'Active', agent: ag.id };
      dev.acc = a.id; devices.push(dev); accounts.push(a);
      const rel = i % 9 === 0 ? 0.35 : i % 5 === 0 ? 0.65 : 0.92;
      // deposit
      const pushPay = (d, amt, method) => { const tot = amt + a.carry; const days = Math.floor(tot / p.daily); a.carry = tot - days * p.daily; a.paid += amt; const from = a.expiry < K.iso(d) ? K.iso(d) : a.expiry; a.expiry = K.iso(K.addDays(from, days)); dev.counter++; dev.devCounter = dev.counter; const tok = String((tokBase(dev.secret, dev.counter) + Math.min(days, 998)) % MOD).padStart(9, '0'); const at = d.getTime() + 9 * 3600e3 + Math.floor(R() * 9 * 3600e3); payments.push({ id: 'PM' + hash(a.id + at).toString(36).toUpperCase().slice(0, 6), acc: a.id, amount: amt, method, receipt: K.mpesaRef(), agent: method === 'Agent cash' ? ag.id : '', at, days, token: tok }); tokens.push({ id: 'TK' + hash('t' + a.id + at).toString(36).slice(0, 6), acc: a.id, device: dev.id, token: tok, days, at, counter: dev.counter }); if (method === 'Agent cash') ag.earned += amt * ag.comm; };
      pushPay(start, p.deposit + p.daily * 7, 'M-Pesa Paybill');
      let d = K.addDays(start, 7);
      while (d < stopAt) {
        if (R() < rel) { const n = [3, 7, 7, 14, 30][Math.floor(R() * 5)]; pushPay(d, n * p.daily, R() < 0.2 ? 'Agent cash' : 'M-Pesa Paybill'); d = K.addDays(d, n - (R() < 0.3 ? 1 : 0)); }
        else d = K.addDays(d, 3 + Math.floor(R() * 12));
        if (a.paid >= p.price) { a.status = 'Paid off'; a.expiry = K.iso(K.addDays(new Date(), 3650)); break; }
      }
      if (i === 21) a.status = 'Repossessed';
    }
    payments.sort((x, y) => y.at - x.at); tokens.sort((x, y) => y.at - x.at);
    return { company: { name: 'Dynamic Smart Systems', phone: '0712 936 685', paybill: '000000', address: 'Genesis House, Utawala, Nairobi, Kenya' }, plans, agents, customers, accounts, devices, payments, tokens, sms: [], settings: { reminderDays: 1, lockGrace: true }, meta: { seq: { cu: 1042, ac: 5042 } } };
  }

  /* ---------- dashboard ---------- */
  function par(days) { const book = K.db.accounts.map((a) => ({ a, s: state(a) })).filter((x) => x.s.st === 'Active' || x.s.st === 'Locked'); const tot = K.sum(book, (x) => x.s.left); const risk = K.sum(book.filter((x) => x.s.arrears > days), (x) => x.s.left); return { tot, risk, r: tot ? risk / tot : 0 }; }
  function dash(el) {
    const A = K.db.accounts.map((a) => ({ a, s: state(a) }));
    const today = K.db.payments.filter((p) => K.iso(p.at) === TODAY());
    const m30 = K.db.payments.filter((p) => p.at > Date.now() - 30 * 864e5);
    const due30 = K.sum(A.filter((x) => x.s.st === 'Active' || x.s.st === 'Locked'), (x) => x.s.p.daily * 30);
    el.innerHTML = K.ph('Portfolio', 'Pay-as-you-go solar accounts, collections and risk.', `<button class="btn" data-do="pay">${I('smartphone')}Record M-Pesa payment</button><a class="btn pri" href="#customers" id="t-kyc">${I('plus')}New customer</a>`) +
      (K.db.company.paybill === '000000' ? `<div class="note warn" style="margin-bottom:14px"><b>Add your M-Pesa Paybill number in Settings.</b> It appears in every payment reminder and token SMS. <a href="#settings">Open Settings</a></div>` : '') +
      K.kpis([{ l: 'Collected today', icon: 'banknote', v: K.kes(K.sum(today, (p) => p.amount)), d: `${today.length} payments` }, { l: 'Active accounts', icon: 'user-check', v: A.filter((x) => x.s.st === 'Active').length, d: `${A.filter((x) => x.s.st === 'Paid off').length} paid off` }, { l: 'Locked now', icon: 'lock', v: A.filter((x) => x.s.st === 'Locked').length, dc: 'dn', d: 'credit ran out' }, { l: 'PAR 30', icon: 'triangle-alert', v: K.pct(par(30).r), d: K.kes(par(30).risk) + ' at risk' }, { l: 'Collection rate (30 days)', icon: 'trending-up', v: K.pct(Math.min(1.2, K.sum(m30, (p) => p.amount) / (due30 || 1)), 0), d: 'collected ÷ expected' }]) +
      `<div class="grid g-2-1">${K.card('Collections, last 30 days', '<div class="chart-box"><canvas id="c1"></canvas></div>')}${K.card('Portfolio by status', '<div class="chart-box"><canvas id="c2"></canvas></div>')}</div>
      <div class="grid g2" style="margin-top:16px">${K.card('Latest payments', '<div id="lp"></div>', { acts: '<a class="btn sm" href="#payments">All</a>' })}${K.card('Locked longest', '<div id="ll"></div>', { acts: '<a class="btn sm" href="#arrears">Collections</a>' })}</div>`;
    const days = Array.from({ length: 30 }, (_, i) => K.iso(K.addDays(new Date(), i - 29)));
    K.chart($('#c1', el), { type: 'bar', data: { labels: days.map((d) => +d.slice(8)), datasets: [{ data: days.map((d) => K.sum(K.db.payments.filter((p) => K.iso(p.at) === d), (p) => p.amount)), backgroundColor: '#0f2554', borderRadius: 2 }] }, options: { scales: { y: { ticks: { callback: (v) => K.n(v / 1000) + 'k' } } } } });
    const sts = ['Active', 'Locked', 'Paid off', 'Repossessed'];
    K.chart($('#c2', el), { type: 'doughnut', data: { labels: sts, datasets: [{ data: sts.map((s) => A.filter((x) => x.s.st === s).length), backgroundColor: ['#0b7a3e', '#c0262d', '#0f2554', '#8a94a3'], borderWidth: 0 }] }, options: { cutout: '64%', plugins: { legend: { display: true, position: 'bottom' } } } });
    $('#lp', el).innerHTML = K.db.payments.slice(0, 6).map((p) => { const a = acc(p.acc); return `<div class="between" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><span class="cell-main">${esc(cust(a.cust).name)}</span><br><span class="cell-sub">${esc(p.method)} · ${K.dt(p.at)}</span></span><span class="num">${K.kes(p.amount)}</span></div>`; }).join('');
    $('#ll', el).innerHTML = A.filter((x) => x.s.st === 'Locked').sort((a, b) => b.s.arrears - a.s.arrears).slice(0, 6).map((x) => `<a class="between" href="#account/${x.a.id}" style="padding:6px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none"><span><span class="cell-main">${esc(cust(x.a.cust).name)}</span><br><span class="cell-sub">${x.a.id} · ${esc(x.s.p.name)}</span></span>${K.badge(x.s.arrears + ' days', x.s.arrears > 30 ? 'bad' : 'warn')}</a>`).join('') || '<div class="empty">No locked accounts</div>';
    K.bind(el, { pay: () => recordPayment() });
  }

  /* ---------- customers / KYC ---------- */
  const KC = { Verified: 'good', Pending: 'warn', Rejected: 'bad' };
  function customers(el) {
    el.innerHTML = K.ph('Customers and KYC', 'Know-your-customer records, checked before any device leaves the store.', `<button class="btn" data-do="csv">${I('download')}CSV</button><button class="btn pri" data-do="new">${I('plus')}New customer</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'cu', rows: () => K.db.customers, search: ['name', 'phone', 'idNo', 'area', 'id'], placeholder: 'Search name, phone, ID number', filters: [{ k: 'kyc', l: 'KYC', opts: ['Verified', 'Pending', 'Rejected'] }, { k: 'agent', l: 'Agent', opts: K.db.agents.map((a) => [a.id, a.name]) }, { k: 'area', l: 'Area', opts: [...new Set(K.db.customers.map((c) => c.area))] }],
      cols: [{ k: 'name', l: 'Customer', v: (c) => `<div class="cell-main">${esc(c.name)}</div><div class="cell-sub">${c.id} · ${esc(K.phone(c.phone))}</div>` }, { k: 'idNo', l: 'National ID', v: (c) => `<span class="mono">${esc(c.idNo.slice(0, 2))}••••${esc(c.idNo.slice(-2))}</span>` }, { k: 'area', l: 'Area', v: (c) => `${esc(c.area)}<div class="cell-sub">${esc(c.county)}</div>` }, { k: 'score', l: 'Score', r: 1, v: (c) => `<span class="num" style="color:${c.score < 550 ? 'var(--bad)' : c.score < 650 ? 'var(--warn)' : 'var(--good)'}">${c.score}</span>` }, { k: 'kyc', l: 'KYC', v: (c) => K.badge(c.kyc, KC[c.kyc]) }],
      onRow: (c) => K.go('customer/' + c.id) });
    K.bind(el, { new: () => editCustomer(), csv: () => K.csv('dss-payg-customers.csv', [['ID', 'Name', 'Phone', 'Area', 'County', 'Occupation', 'Score', 'KYC', 'Agent'], ...K.db.customers.map((c) => [c.id, c.name, c.phone, c.area, c.county, c.occupation, c.score, c.kyc, (K.find('agents', c.agent) || {}).name])]) });
  }
  const CF = [{ k: 'name', l: 'Full name (as on ID)', req: 1 }, { k: 'idNo', l: 'National ID number', req: 1, pattern: '\\d{7,9}' }, { k: 'phone', l: 'M-Pesa phone number', type: 'tel', req: 1 }, { k: 'gender', l: 'Gender', type: 'select', opts: ['Female', 'Male', 'Prefer not to say'] }, { k: 'area', l: 'Village / area', req: 1 }, { k: 'county', l: 'County', type: 'select', opts: S.counties.map((c) => c.name) }, { k: 'occupation', l: 'Occupation' }, { k: 'income', l: 'Monthly income (KES)', type: 'number' }, { k: 'nok', l: 'Next of kin and phone', full: 1 }, { k: 'agent', l: 'Signed up by agent', type: 'select', opts: [] }];
  async function editCustomer(c) {
    CF.find((f) => f.k === 'agent').opts = K.db.agents.map((a) => [a.id, a.name]);
    const isNew = !c;
    const v = await K.form({ title: isNew ? 'New customer' : 'Edit ' + c.name, fields: CF, values: c || { county: 'Machakos' }, validate: (v) => (!/^\d{7,9}$/.test(v.idNo) ? 'National ID must be 7–9 digits' : !(K.masked(v.phone) && c && v.phone === c.phone) && !/^0[17]\d{8}$/.test(v.phone.replace(/\s/g, '')) ? 'Enter a phone like 0700 000 678' : K.db.customers.some((x) => x.idNo === v.idNo && (!c || x.id !== c.id)) ? 'A customer with this ID number already exists' : null) });
    if (!v) return;
    if (isNew) { c = Object.assign({ id: 'CU' + (K.db.meta.seq.cu = (K.db.meta.seq.cu || 1042) + 1), kyc: 'Pending', joined: '', photo: null, score: 0, lat: -1.29, lng: 37.34 }, v); c.score = 480 + (hash(c.idNo) % 300) + Math.min(80, Math.round((c.income || 0) / 1000)); K.db.customers.unshift(c); }
    else Object.assign(c, v);
    K.save(); K.toast(isNew ? 'Customer created. Add the ID photo and verify KYC.' : 'Saved'); K.go('customer/' + c.id);
  }
  function customerView(el, [id]) {
    const c = cust(id); if (!c) { el.innerHTML = '<div class="empty"><b>Customer not found</b></div>'; return; }
    const accs = K.db.accounts.filter((a) => a.cust === c.id);
    el.innerHTML = `<div class="ph"><div><div class="row"><h1>${esc(c.name)}</h1>${K.badge('KYC ' + c.kyc, KC[c.kyc])}</div><p>${c.id} · ${esc(K.phone(c.phone))} · ${esc(c.area)}, ${esc(c.county)}</p></div><div class="acts"><button class="btn" data-do="edit">${I('pencil')}Edit</button>${c.kyc !== 'Verified' ? `<button class="btn" data-do="rej">${I('user-x')}Reject</button><button class="btn pri" data-do="ver">${I('user-check')}Verify KYC</button>` : `<button class="btn pri" data-do="sell">${I('plus')}New PAYG account</button>`}</div></div>
      <div class="grid g-1-2"><div class="stack">${K.card('KYC record', `<dl class="dl"><dt>National ID</dt><dd class="mono">${esc(c.idNo)}</dd><dt>Gender</dt><dd>${esc(c.gender)}</dd><dt>Occupation</dt><dd>${esc(c.occupation || '—')}</dd><dt>Income</dt><dd>${c.income ? K.kes(c.income) + ' a month' : '—'}</dd><dt>Next of kin</dt><dd>${esc(c.nok || '—')}</dd><dt>Agent</dt><dd>${esc((K.find('agents', c.agent) || {}).name || '—')}</dd></dl>`)}
      ${K.card('ID photo', c.photo ? `<img src="${c.photo}" alt="ID photo" style="width:100%;border-radius:6px;border:1px solid var(--line)">` : '<p class="muted">Front of the national ID, taken by the agent.</p>', { acts: `<label class="btn sm">${I('camera')}${c.photo ? 'Replace' : 'Add photo'}<input type="file" accept="image/*" capture="environment" hidden id="idp"></label>` })}
      ${K.card('Credit check ' + K.demo, `<div class="between"><div><div style="font-size:28px;font-weight:650" class="num">${c.score}</div><div class="muted small">score out of 850</div></div>${K.badge(c.score >= 650 ? 'Low risk' : c.score >= 550 ? 'Medium risk' : 'High risk', c.score >= 650 ? 'good' : c.score >= 550 ? 'warn' : 'bad')}</div><div class="bar ${c.score >= 650 ? 'good' : c.score >= 550 ? 'warn' : 'bad'}" style="margin-top:10px"><i style="width:${(c.score / 850) * 100}%"></i></div><p class="small muted" style="margin-top:8px">From M-Pesa statement turnover, income and repayment history. High-risk customers start on smaller kits.</p>`)}</div>
      <div class="stack">${K.card('PAYG accounts', '<div id="ac"></div>')}${K.card('Location', '<div class="map" id="cm" style="height:240px"></div>')}</div></div>`;
    K.table({ el: $('#ac', el), id: 'cac', rows: () => accs, empty: c.kyc === 'Verified' ? 'No accounts yet' : 'Verify KYC to open an account', cols: [{ k: 'id', l: 'Account', v: (a) => `<span class="cell-main">${a.id}</span><div class="cell-sub">${esc(plan(a.plan).name)}</div>` }, { k: 'paid', l: 'Paid', r: 1, v: (a) => `<span class="num">${K.kes(a.paid)}</span>` }, { k: 'st', l: 'Status', v: (a) => stBadge(state(a)) }], onRow: (a) => K.go('account/' + a.id) });
    const m = K.trackMap(K.map($('#cm', el), { center: [c.lat, c.lng], zoom: 12 })); if (m) L.marker([c.lat, c.lng], { icon: K.pin('#0f2554') }).addTo(m);
    $('#idp', el).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; c.photo = await K.readPhoto(f, 720); K.save(); K.route(); };
    K.bind(el, {
      edit: () => editCustomer(c),
      ver: () => { if (!c.photo) return K.toast('Add the ID photo before verifying', 'warn'); c.kyc = 'Verified'; K.save(); K.sms(c.phone, `${K.db.company.name}: welcome. Your account ${c.id} is verified. Your agent will set up your solar system.`); K.route(); },
      rej: async () => { if (await K.confirm(`Reject KYC for ${esc(c.name)}?`, { ok: 'Reject', danger: true })) { c.kyc = 'Rejected'; K.save(); K.route(); } },
      sell: () => newAccount(c)
    });
  }
  async function newAccount(c) {
    const free = K.db.plans;
    const v = await K.form({ title: 'New PAYG account for ' + c.name, fields: [{ k: 'plan', l: 'Plan', type: 'select', full: 1, opts: free.map((p) => [p.id, `${p.name}: ${p.product} · deposit ${K.kes(p.deposit)} + ${K.kes(p.daily)}/day`]) }, { k: 'serial', l: 'Device serial (scan the box label)', req: 1, full: 1, placeholder: 'e.g. PSS-K2-48211' }, { k: 'agent', l: 'Agent', type: 'select', opts: K.db.agents.map((a) => [a.id, a.name]) }], values: { agent: c.agent, serial: 'PSS-K-' + String(Date.now()).slice(-6) } });
    if (!v) return;
    if (K.db.devices.some((d) => d.serial === v.serial)) return K.toast('That device serial is already on another account', 'warn');
    const p = plan(v.plan);
    if (c.score < 550 && p.price > 50000) { if (!(await K.confirm(`${esc(c.name)} is high risk (score ${c.score}). Open a ${K.kes(p.price)} plan anyway?`, { ok: 'Open anyway' }))) return; }
    const dev = { id: K.uid('DV'), serial: v.serial, model: p.name, secret: 'k' + hash(v.serial + Date.now()).toString(16), counter: 0, devCounter: 0, acc: '' };
    const a = { id: 'AC' + (K.db.meta.seq.ac = (K.db.meta.seq.ac || 5042) + 1), cust: c.id, plan: p.id, device: dev.id, start: TODAY(), paid: 0, carry: 0, expiry: TODAY(), status: 'Locked', agent: v.agent };
    dev.acc = a.id; K.db.devices.unshift(dev); K.db.accounts.unshift(a); c.joined = c.joined || TODAY(); K.save();
    K.toast(`${a.id} opened. Collect the ${K.kes(p.deposit)} deposit to activate.`);
    K.go('account/' + a.id);
    setTimeout(() => collect(a, p.deposit + p.daily * 7), 300);
  }

  /* ---------- accounts ---------- */
  const stBadge = (s) => K.badge(s.st === 'Locked' ? `Locked · ${s.arrears} d` : s.st, { Active: 'good', Locked: 'bad', 'Paid off': 'info', Repossessed: '' }[s.st]);
  function accounts(el) {
    el.innerHTML = K.ph('Accounts', 'Every device on a payment plan.', `<button class="btn" data-do="xl">${I('file-spreadsheet')}Excel</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'ac', rows: () => K.db.accounts, search: (a) => a.id + ' ' + cust(a.cust).name + ' ' + K.find('devices', a.device).serial + ' ' + cust(a.cust).phone, placeholder: 'Search account, name, phone or device serial', filters: [{ k: 'st', l: 'Status', opts: ['Active', 'Locked', 'Paid off', 'Repossessed'], v: (a) => state(a).st }, { k: 'plan', l: 'Plan', opts: K.db.plans.map((p) => [p.id, p.name]) }, { k: 'agent', l: 'Agent', opts: K.db.agents.map((a) => [a.id, a.name]) }],
      cols: [{ k: 'id', l: 'Account', v: (a) => `<div class="cell-main">${esc(cust(a.cust).name)}</div><div class="cell-sub">${a.id} · ${esc(K.find('devices', a.device).serial)}</div>` }, { k: 'plan', l: 'Plan', v: (a) => esc(plan(a.plan).name) }, { k: 'paid', l: 'Paid', r: 1, v: (a) => { const s = state(a); return `<span class="num">${K.kes(a.paid)}</span><div class="bar good" style="margin-top:4px"><i style="width:${Math.min(100, (a.paid / s.p.price) * 100)}%"></i></div>`; }, s: (a) => a.paid / plan(a.plan).price }, { k: 'left', l: 'Balance', r: 1, v: (a) => `<span class="num">${K.kes(state(a).left)}</span>`, s: (a) => state(a).left }, { k: 'exp', l: 'Credit until', v: (a) => { const s = state(a); return s.st === 'Paid off' ? '—' : K.date(a.expiry); }, s: (a) => a.expiry }, { k: 'st', l: 'Status', v: (a) => stBadge(state(a)), s: (a) => state(a).arrears }],
      onRow: (a) => K.go('account/' + a.id) });
    K.bind(el, { xl: () => exportBook() });
  }
  function accountView(el, [id]) {
    const a = acc(id); if (!a) { el.innerHTML = '<div class="empty"><b>Account not found</b></div>'; return; }
    const s = state(a), c = cust(a.cust), dev = K.find('devices', a.device), p = s.p;
    const pays = K.db.payments.filter((x) => x.acc === a.id), toks = K.db.tokens.filter((x) => x.acc === a.id);
    el.innerHTML = `<div class="ph"><div><div class="row"><h1>${esc(c.name)}</h1>${stBadge(s)}</div><p>${a.id} · <a href="#customer/${c.id}">${c.id}</a> · ${esc(p.name)} · device <span class="mono">${esc(dev.serial)}</span></p></div><div class="acts"><button class="btn" data-do="rem">${I('message-square')}Reminder</button><button class="btn" data-do="free">${I('key-round')}Free days</button>${s.st !== 'Repossessed' && s.st !== 'Paid off' ? `<button class="btn danger" data-do="repo">${I('ban')}Repossess</button>` : ''}<button class="btn pri" data-do="pay">${I('smartphone')}Collect via M-Pesa</button></div></div>
      ${K.kpis([{ l: 'Paid so far', v: K.kes(a.paid), d: K.pct(a.paid / p.price, 0) + ' of ' + K.kes(p.price) }, { l: 'Balance', v: K.kes(s.left) }, { l: s.st === 'Locked' ? 'In arrears' : 'Credit left', v: s.st === 'Paid off' ? 'Owned' : s.st === 'Locked' ? s.arrears + '<small>days</small>' : s.credit + '<small>days</small>', d: s.st === 'Locked' ? K.kes(s.overdueAmt) + ' overdue' : 'to ' + K.date(a.expiry), dc: s.st === 'Locked' ? 'dn' : '' }, { l: 'Daily rate', v: K.kes(p.daily), d: a.carry ? `${K.kes(a.carry)} carried forward` : '' }, { l: 'Expected payoff', v: s.left ? K.date(K.addDays(new Date(), Math.ceil(s.left / p.daily))) : '—' }])}
      <div class="grid g2">${K.card('Payments', '<div id="py"></div>')}${K.card('Tokens issued', '<div id="tk"></div>', { acts: `<a class="btn sm" href="#device/${dev.id}">${I('grid-3x3')}Device keypad</a>` })}</div>`;
    K.table({ el: $('#py', el), id: 'apy', rows: () => pays, pageSize: 8, empty: 'No payments yet', cols: [{ k: 'at', l: 'Date', v: (x) => K.dt(x.at) }, { k: 'method', l: 'Method', v: (x) => `${esc(x.method)}<div class="cell-sub mono">${esc(x.receipt)}</div>` }, { k: 'amount', l: 'Amount', r: 1, v: (x) => `<span class="num">${K.kes(x.amount)}</span>` }, { k: 'days', l: 'Days', r: 1, v: (x) => (x.days >= 999 ? 'Unlock' : x.days) }] });
    K.table({ el: $('#tk', el), id: 'atk', rows: () => toks, pageSize: 8, empty: 'No tokens yet', cols: [{ k: 'token', l: 'Token', v: (x) => `<span class="mono cell-main">${fmtTok(x.token)}</span>` }, { k: 'days', l: 'Days', r: 1, v: (x) => (x.days >= 999 ? 'Permanent unlock' : x.days) }, { k: 'at', l: 'Issued', v: (x) => `<span class="muted">${K.dt(x.at)}</span>` }] });
    K.bind(el, {
      pay: () => collect(a), rem: () => { K.sms(c.phone, `${K.db.company.name}: your ${p.name} ${s.st === 'Locked' ? `has been off for ${s.arrears} days` : `credit ends on ${K.date(a.expiry)}`}. Pay via M-Pesa Paybill ${K.db.company.paybill}, account ${a.id}. ${K.kes(p.daily)} a day.`); },
      free: async () => { const v = await K.form({ title: 'Give free days', fields: [{ k: 'days', l: 'Days', type: 'number', req: 1, min: 1, max: 30 }, { k: 'why', l: 'Reason', type: 'select', opts: ['Device fault (downtime)', 'Customer care goodwill', 'Promotion'] }] }); if (!v) return; const start = a.expiry < TODAY() ? TODAY() : a.expiry; a.expiry = K.iso(K.addDays(start, v.days)); a.status = 'Active'; const tok = makeToken(dev, v.days); K.db.tokens.unshift({ id: K.uid('TK'), acc: a.id, device: dev.id, token: tok, days: v.days, at: Date.now(), counter: dev.counter, note: v.why }); K.sms(c.phone, `${K.db.company.name}: ${v.days} free days on ${a.id} (${v.why.toLowerCase()}). Token ${fmtTok(tok)}.`); K.save(); K.route(); },
      repo: async () => { if (await K.confirm(`Mark ${a.id} as repossessed? The device returns to the store for refurbishment.`, { ok: 'Repossess', danger: true })) { a.status = 'Repossessed'; K.save(); K.route(); } }
    });
  }
  async function collect(a, suggest) {
    const s = state(a), c = cust(a.cust), p = s.p;
    const v = await K.form({ title: 'Collect payment', submit: 'Continue', fields: [{ k: 'amount', l: 'Amount (KES)', type: 'number', req: 1, min: 1 }, { k: 'how', l: 'Channel', type: 'select', opts: [['stk', 'M-Pesa prompt to customer phone (STK push)'], ['agent', 'Cash collected by agent']] }], values: { amount: suggest || Math.max(p.daily * 7, s.overdueAmt || 0) }, intro: `${esc(c.name)} · ${a.id} · ${K.kes(p.daily)} a day${s.st === 'Locked' ? ` · ${K.kes(s.overdueAmt)} overdue` : ''}` });
    if (!v) return;
    if (v.how === 'agent') { const pay = applyPayment(a, v.amount, 'Agent cash', 'CASH-' + K.uid(), a.agent); showToken(pay); return K.route(); }
    const r = await K.stk({ phone: c.phone, amount: v.amount, account: a.id, paybill: K.db.company.paybill });
    if (!r.ok) return;
    const pay = applyPayment(a, v.amount, 'M-Pesa STK', r.receipt); showToken(pay); K.route();
  }
  function showToken(pay) {
    if (!pay.token) return K.toast('Payment saved. Not enough for a full day yet.', 'info');
    const d = K.dialog({ title: 'Token generated', body: `<div style="text-align:center;padding:10px 0"><div class="muted small">${pay.days >= 999 ? 'Permanent unlock code' : `${pay.days} day${pay.days > 1 ? 's' : ''} of power`}</div><div class="mono" style="font-size:30px;font-weight:600;letter-spacing:.06em;margin:8px 0">${fmtTok(pay.token)}</div><div class="small muted">Sent by SMS to the customer ${K.demo}. They enter it on the device keypad.</div></div>`, foot: `<a class="btn" href="#device/${acc(pay.acc).device}">${I('grid-3x3')}Try it on the keypad</a><button class="btn pri" data-x2>Done</button>` });
    $('[data-x2]', d.el).onclick = () => d.close(); $('a', d.el).onclick = () => d.close();
  }
  async function recordPayment() {
    const v = await K.form({ title: 'Record M-Pesa Paybill payment', submit: 'Apply payment', intro: `Payments to Paybill ${K.db.company.paybill} normally arrive automatically by C2B callback ${K.demo}. Use this when a customer paid with the wrong account number.`, fields: [{ k: 'acc', l: 'Account number', type: 'select', full: 1, opts: K.db.accounts.filter((a) => ['Active', 'Locked'].includes(state(a).st)).map((a) => [a.id, `${a.id} · ${cust(a.cust).name}`]) }, { k: 'amount', l: 'Amount (KES)', type: 'number', req: 1 }, { k: 'receipt', l: 'M-Pesa receipt', req: 1, def: K.mpesaRef() }] });
    if (!v) return; const pay = applyPayment(acc(v.acc), v.amount, 'M-Pesa Paybill', v.receipt); showToken(pay); K.route();
  }

  /* ---------- payments ---------- */
  function payments(el) {
    el.innerHTML = K.ph('Payments', 'M-Pesa and agent collections.', `<button class="btn" data-do="csv">${I('download')}CSV</button><button class="btn pri" data-do="rec">${I('plus')}Record payment</button>`) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'pm', rows: () => K.db.payments, search: (p) => p.receipt + ' ' + p.acc + ' ' + cust(acc(p.acc).cust).name, placeholder: 'Search receipt, account or name', filters: [{ k: 'method', l: 'Channel', opts: ['M-Pesa Paybill', 'M-Pesa STK', 'Agent cash'] }, { k: 'when', l: 'When', opts: ['Today', 'Last 7 days', 'Last 30 days'], v: (p) => { const d = (Date.now() - p.at) / 864e5; return K.iso(p.at) === TODAY() ? 'Today' : d < 7 ? 'Last 7 days' : d < 30 ? 'Last 30 days' : 'Older'; } }], sort: 'at', dir: -1, pageSize: 15,
      cols: [{ k: 'at', l: 'Date', v: (p) => K.dt(p.at) }, { k: 'acc', l: 'Customer', v: (p) => `<div class="cell-main">${esc(cust(acc(p.acc).cust).name)}</div><div class="cell-sub">${p.acc}</div>` }, { k: 'method', l: 'Channel', v: (p) => `${esc(p.method)}<div class="cell-sub mono">${esc(p.receipt)}</div>` }, { k: 'amount', l: 'Amount', r: 1, v: (p) => `<span class="num">${K.kes(p.amount)}</span>` }, { k: 'days', l: 'Days bought', r: 1, v: (p) => (p.days >= 999 ? 'Unlock' : p.days) }],
      foot: (rows) => `<tr><td colspan="3">Total of ${rows.length} payments</td><td class="r num" data-l="Total">${K.kes(K.sum(rows, (p) => p.amount))}</td><td></td></tr>`, onRow: (p) => K.go('account/' + p.acc) });
    K.bind(el, { rec: () => recordPayment(), csv: () => K.csv('dss-payg-payments.csv', [['Date', 'Account', 'Customer', 'Channel', 'Receipt', 'Amount', 'Days'], ...K.db.payments.map((p) => [K.dt(p.at), p.acc, cust(acc(p.acc).cust).name, p.method, p.receipt, p.amount, p.days])]) });
  }

  /* ---------- devices & keypad ---------- */
  function devices(el) {
    el.innerHTML = K.ph('Devices and tokens', 'Each device holds a secret key and a counter. A token adds days of credit; only the next few tokens are accepted.') + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'dv', rows: () => K.db.devices, search: ['serial', 'acc', 'model'], placeholder: 'Search serial or account', cols: [{ k: 'serial', l: 'Device', v: (d) => `<div class="cell-main mono">${esc(d.serial)}</div><div class="cell-sub">${esc(d.model)}</div>` }, { k: 'acc', l: 'Account', v: (d) => (d.acc ? `${d.acc}<div class="cell-sub">${esc(cust(acc(d.acc).cust).name)}</div>` : '<span class="muted">In store</span>') }, { k: 'counter', l: 'Server counter', r: 1 }, { k: 'devCounter', l: 'Device counter', r: 1, v: (d) => `<span class="num" style="${d.counter - d.devCounter > 3 ? 'color:var(--warn)' : ''}">${d.devCounter}</span>` }, { k: 'st', l: 'State', v: (d) => (d.acc ? stBadge(state(acc(d.acc))) : '') }], onRow: (d) => K.go('device/' + d.id) });
  }
  function deviceView(el, [id]) {
    const d = K.find('devices', id); if (!d) { el.innerHTML = '<div class="empty"><b>Device not found</b></div>'; return; }
    const a = d.acc ? acc(d.acc) : null; const s = a ? state(a) : null;
    const devExpiry = () => d.localExpiry || (a ? a.expiry : TODAY());
    const on = () => (s && s.st === 'Paid off') || d.unlocked || devExpiry() >= TODAY();
    el.innerHTML = K.ph('Device keypad ' + K.demo, `${esc(d.serial)} · ${esc(d.model)}${a ? ' · ' + a.id : ''}`) + `<div class="grid g-1-2"><div class="kp-wrap"><div class="kp"><div class="scr ${on() ? 'on' : 'off'}" id="scr"></div><div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div><div class="small" style="color:#9aa4b2;text-align:center;margin-top:8px">* clears · # enters</div></div></div>
      <div class="stack">${K.card('How tokens work', `<p>When a payment arrives, the server raises the device's counter and makes a 9-digit token from the device's secret key, the counter and the number of days. The device checks the next few counters and adds the days if one matches.</p><p class="muted">A token can be used once, works only on its own device and needs no internet on the device: the customer types it from the SMS. This follows the same counter-based approach as OpenPAYGO Token.</p>`)}${K.card('Latest tokens for this device', K.db.tokens.filter((t) => t.device === d.id).slice(0, 5).map((t) => `<div class="between" style="padding:5px 0;border-bottom:1px solid var(--line)"><span class="mono">${fmtTok(t.token)}</span><span class="muted small">${t.days >= 999 ? 'unlock' : t.days + ' d'} · #${t.counter}${t.counter <= d.devCounter ? ' · used' : ''}</span></div>`).join('') || '<p class="muted">None yet</p>', { acts: a ? `<a class="btn sm" href="#account/${a.id}">Account</a>` : '' })}</div></div>`;
    let buf = '';
    const scr = $('#scr', el);
    const paint = (msg) => { scr.className = 'scr ' + (on() ? 'on' : 'off'); scr.innerHTML = `<div class="st">${on() ? (d.unlocked || (s && s.st === 'Paid off') ? 'UNLOCKED' : 'ON · ' + Math.max(0, K.daysBetween(TODAY(), devExpiry())) + ' DAYS') : 'LOCKED · PAY TO USE'}</div><div class="in">${msg || (buf ? buf.replace(/(\d{3})(?=\d)/g, '$1 ') : '— — —')}</div>`; };
    paint();
    $('.keys', el).onclick = (e) => {
      const k = e.target.closest('[data-k]'); if (!k) return; const v = k.dataset.k;
      if (v === '*') { buf = ''; return paint(); }
      if (v === '#') { const r = checkToken(d, buf); buf = ''; if (!r) { paint('INVALID CODE'); return setTimeout(() => paint(), 1400); } d.devCounter = r.c; if (r.days >= 999) d.unlocked = true; else { const base = devExpiry() > TODAY() ? devExpiry() : TODAY(); d.localExpiry = K.iso(K.addDays(base, r.days)); } K.save(); paint(r.days >= 999 ? 'UNLOCKED FOR GOOD' : `+${r.days} DAYS ADDED`); return setTimeout(() => paint(), 1600); }
      if (buf.length < 9) buf += v; paint();
    };
  }

  /* ---------- arrears & collections ---------- */
  function arrears(el) {
    const rows = K.db.accounts.map((a) => Object.assign({ id: a.id, a }, state(a))).filter((x) => x.st === 'Locked' || (x.st === 'Active' && x.credit <= 2));
    el.innerHTML = K.ph('Arrears and collections', 'Accounts that are locked or about to run out, with the agent who should visit.', `<button class="btn" data-do="bulk">${I('message-square')}SMS all in this list</button>`) +
      K.kpis([{ l: 'Ending in 2 days', v: rows.filter((x) => x.st === 'Active').length }, { l: 'Locked 1–7 days', v: rows.filter((x) => x.arrears >= 1 && x.arrears <= 7).length }, { l: 'Locked 8–30 days', v: rows.filter((x) => x.arrears > 7 && x.arrears <= 30).length }, { l: 'Locked over 30 days', v: rows.filter((x) => x.arrears > 30).length, dc: 'dn', d: 'consider repossession' }]) + '<div id="tbl"></div>';
    K.table({ el: $('#tbl', el), id: 'ar', rows: () => rows, sort: 'arrears', dir: -1, search: (x) => x.a.id + ' ' + cust(x.a.cust).name, filters: [{ k: 'agent', l: 'Agent', opts: K.db.agents.map((a) => [a.id, a.name]), v: (x) => x.a.agent }, { k: 'b', l: 'Bucket', opts: ['Ending soon', '1–7', '8–30', '31+'], v: (x) => (x.st === 'Active' ? 'Ending soon' : x.arrears <= 7 ? '1–7' : x.arrears <= 30 ? '8–30' : '31+') }],
      cols: [{ k: 'n', l: 'Customer', v: (x) => `<div class="cell-main">${esc(cust(x.a.cust).name)}</div><div class="cell-sub">${x.a.id} · ${esc(K.phone(cust(x.a.cust).phone))}</div>`, s: (x) => cust(x.a.cust).name }, { k: 'arrears', l: 'Days', r: 1, v: (x) => (x.st === 'Active' ? `<span class="muted">${x.credit} left</span>` : `<b class="num" style="color:var(--bad)">${x.arrears}</b>`), s: (x) => x.arrears - x.credit / 100 }, { k: 'od', l: 'Overdue', r: 1, v: (x) => `<span class="num">${K.kes(x.overdueAmt || 0)}</span>` }, { k: 'left', l: 'Balance', r: 1, v: (x) => `<span class="num">${K.kes(x.left)}</span>` }, { k: 'ag', l: 'Agent', v: (x) => esc((K.find('agents', x.a.agent) || {}).name) }],
      actions: () => `<button class="btn sm" data-act="sms">SMS</button><button class="btn sm" data-act="pay">Collect</button>`, onAction: (act, x) => { const c = cust(x.a.cust); if (act === 'sms') K.sms(c.phone, `${K.db.company.name}: ${x.st === 'Locked' ? `your ${x.p.name} has been off for ${x.arrears} days` : `your credit ends on ${K.date(x.a.expiry)}`}. Paybill ${K.db.company.paybill}, account ${x.a.id}.`); else collect(x.a); }, onRow: (x) => K.go('account/' + x.a.id) });
    K.bind(el, { bulk: async () => { if (await K.confirm(`Send a reminder SMS to ${rows.length} customers?`, { ok: 'Send' })) { rows.forEach((x) => (K.db.sms = K.db.sms || []).unshift({ id: K.uid('S'), at: Date.now(), to: cust(x.a.cust).phone, text: `${K.db.company.name}: pay via Paybill ${K.db.company.paybill}, account ${x.a.id}.`, status: 'Delivered' })); K.save(); K.toast(`${rows.length} reminders sent ${K.demo}`, 'info'); } } });
  }

  /* ---------- agents ---------- */
  function agents(el, [id]) {
    const sel = K.find('agents', id) || K.db.agents[0];
    el.innerHTML = K.ph('Agents', 'Field sales and collection agents, their book and commission.', `<button class="btn pri" data-do="add">${I('plus')}Add agent</button>`) + `<div class="grid g-2-1"><div id="tbl"></div><div><div class="phone" style="height:700px"><div class="scr" id="ap"></div></div></div></div>`;
    const stats = (ag) => { const accs = K.db.accounts.filter((a) => a.agent === ag.id); const m = K.db.payments.filter((p) => accs.some((a) => a.id === p.acc) && p.at > Date.now() - 30 * 864e5); return { accs, locked: accs.filter((a) => state(a).st === 'Locked').length, coll: K.sum(m, (p) => p.amount) }; };
    K.table({ el: $('#tbl', el), id: 'ag', rows: () => K.db.agents, cols: [{ k: 'name', l: 'Agent', v: (a) => `<div class="cell-main">${esc(a.name)}</div><div class="cell-sub">${esc(a.area)} · ${esc(a.phone)}</div>` }, { k: 'b', l: 'Accounts', r: 1, v: (a) => stats(a).accs.length }, { k: 'l', l: 'Locked', r: 1, v: (a) => stats(a).locked }, { k: 'c', l: 'Collected 30 d', r: 1, v: (a) => `<span class="num">${K.kes(stats(a).coll)}</span>` }, { k: 'earned', l: 'Commission', r: 1, v: (a) => `<span class="num">${K.kes(a.earned)}</span>` }], actions: (a) => `<button class="btn sm" data-act="view">Phone view</button><button class="btn sm" data-act="payc">Pay commission</button>`,
      onAction: async (act, a) => { if (act === 'view') return K.go('agents/' + a.id); if (!a.earned) return K.toast('Nothing to pay', 'info'); const r = await K.confirm(`Pay ${K.kes(a.earned)} commission to ${esc(a.name)} by M-Pesa B2C ${K.demo}?`, { ok: 'Pay' }); if (r) { K.sms(a.phone, `${K.db.company.name}: commission of ${K.kes(a.earned)} sent to your M-Pesa. Ref ${K.mpesaRef()}.`); a.earned = 0; K.save(); K.route(); } } });
    const st = stats(sel);
    const todo = st.accs.map((a) => ({ a, s: state(a) })).filter((x) => x.s.st === 'Locked' || (x.s.st === 'Active' && x.s.credit <= 2)).sort((x, y) => y.s.arrears - x.s.arrears);
    $('#ap', el).innerHTML = `<div style="background:#0f2554;color:#fff;padding:16px"><div class="small" style="opacity:.8">Pentarch PayGo · Agent</div><b style="font-size:17px">${esc(sel.name)}</b><div class="between" style="margin-top:12px"><div><div class="small" style="opacity:.75">Commission due</div><div style="font-size:22px;font-weight:700">${K.kes(sel.earned)}</div></div><div style="text-align:right"><div class="small" style="opacity:.75">Collected 30 days</div><div style="font-weight:650">${K.kes(st.coll)}</div></div></div></div>
      <div style="padding:12px" class="stack"><div class="row"><button class="btn pri" style="flex:1;justify-content:center" data-do="sign">${I('user-check')}Sign up customer</button><button class="btn" style="flex:1;justify-content:center" data-do="cash">${I('banknote')}Take cash</button></div><b>Visit today (${todo.length})</b>${todo.slice(0, 8).map((x) => `<div class="card"><div class="bd" style="padding:10px 12px"><div class="between"><b>${esc(cust(x.a.cust).name)}</b>${stBadge(x.s)}</div><div class="cell-sub">${esc(cust(x.a.cust).area)} · ${esc(x.s.p.name)}</div><div class="row" style="margin-top:8px"><a class="btn sm" href="tel:${esc(cust(x.a.cust).phone)}">${I('phone')}Call</a><button class="btn sm" data-do="col" data-arg="${x.a.id}">Collect</button></div></div></div>`).join('') || '<div class="empty">Nobody to visit. Well done.</div>'}</div>`;
    K.bind(el, { add: async () => { const v = await K.form({ title: 'Add agent', fields: [{ k: 'name', l: 'Name', req: 1 }, { k: 'phone', l: 'Phone', req: 1 }, { k: 'area', l: 'Area', req: 1 }, { k: 'comm', l: 'Commission on collections (0–1)', type: 'number', step: 0.005, def: 0.04 }] }); if (v) { K.db.agents.push(Object.assign({ id: K.uid('AG'), float: 0, earned: 0 }, v)); K.save(); K.route(); } }, sign: () => editCustomer(), col: (id) => collect(acc(id)), cash: async () => { const v = await K.form({ title: 'Cash collection', fields: [{ k: 'acc', l: 'Account', type: 'select', full: 1, opts: st.accs.filter((a) => ['Active', 'Locked'].includes(state(a).st)).map((a) => [a.id, `${a.id} · ${cust(a.cust).name}`]) }, { k: 'amount', l: 'Amount (KES)', type: 'number', req: 1 }] }); if (v) { showToken(applyPayment(acc(v.acc), v.amount, 'Agent cash', 'CASH-' + K.uid(), sel.id)); K.route(); } } });
  }

  /* ---------- plans ---------- */
  function plans(el) {
    el.innerHTML = K.ph('Plans', 'Products sold on pay-as-you-go, with deposit and daily rate.', `<button class="btn pri" data-do="add">${I('plus')}New plan</button>`) + '<div id="tbl"></div>';
    const PF = [{ k: 'name', l: 'Plan name', req: 1 }, { k: 'product', l: 'What the customer gets', req: 1, full: 1 }, { k: 'price', l: 'Total PAYG price (KES)', type: 'number', req: 1 }, { k: 'deposit', l: 'Deposit (KES)', type: 'number', req: 1 }, { k: 'daily', l: 'Daily rate (KES)', type: 'number', req: 1 }, { k: 'grace', l: 'Grace days before lock', type: 'number' }];
    K.table({ el: $('#tbl', el), id: 'pl', rows: () => K.db.plans, cols: [{ k: 'name', l: 'Plan', v: (p) => `<div class="cell-main">${esc(p.name)}</div><div class="cell-sub">${esc(p.product)}</div>` }, { k: 'price', l: 'Price', r: 1, v: (p) => `<span class="num">${K.kes(p.price)}</span>` }, { k: 'deposit', l: 'Deposit', r: 1, v: (p) => `<span class="num">${K.kes(p.deposit)}</span>` }, { k: 'daily', l: 'Per day', r: 1, v: (p) => `<span class="num">${K.kes(p.daily)}</span>` }, { k: 'term', l: 'Term at full pay', r: 1, v: (p) => `${Math.ceil((p.price - p.deposit) / p.daily)} days` }, { k: 'n', l: 'Accounts', r: 1, v: (p) => K.db.accounts.filter((a) => a.plan === p.id).length }], actions: () => `<button class="btn sm ghost icon" data-act="e" aria-label="Edit">${I('pencil')}</button><button class="btn sm ghost icon" data-act="d" aria-label="Delete">${I('trash-2')}</button>`,
      onAction: async (a, p) => { if (a === 'e') { const v = await K.form({ title: 'Edit ' + p.name, fields: PF, values: p }); if (v) { Object.assign(p, v); K.save(); K.route(); } } else { if (K.db.accounts.some((x) => x.plan === p.id)) return K.toast('Plan has accounts and cannot be deleted', 'warn'); if (await K.confirm(`Delete ${esc(p.name)}?`, { ok: 'Delete', danger: true })) { K.remove('plans', p.id); K.route(); } } } });
    K.bind(el, { add: async () => { const v = await K.form({ title: 'New plan', fields: PF }); if (v) { K.db.plans.push(Object.assign({ id: K.uid('PL'), term: 450 }, v)); K.save(); K.route(); } } });
  }

  /* ---------- reports ---------- */
  function reports(el) {
    const book = K.db.accounts.map((a) => ({ a, s: state(a) })).filter((x) => x.s.st === 'Active' || x.s.st === 'Locked');
    const buckets = [['Current', (x) => x.s.arrears === 0], ['1–7 days', (x) => x.s.arrears >= 1 && x.s.arrears <= 7], ['8–30 days', (x) => x.s.arrears >= 8 && x.s.arrears <= 30], ['31–60 days', (x) => x.s.arrears >= 31 && x.s.arrears <= 60], ['61–90 days', (x) => x.s.arrears >= 61 && x.s.arrears <= 90], ['Over 90 days', (x) => x.s.arrears > 90]];
    const tot = K.sum(book, (x) => x.s.left);
    el.innerHTML = K.ph('Portfolio reports', 'Portfolio at risk, ageing and collections, ready for lenders and investors.', `<button class="btn pri" data-do="xl">${I('file-spreadsheet')}PAR workbook</button>`) +
      K.kpis([1, 7, 30, 60, 90].map((d) => ({ l: `PAR ${d}`, v: K.pct(par(d).r), d: K.kes(par(d).risk) }))) +
      `<div class="grid g2">${K.card('Ageing of outstanding balance', `<div class="tbl-wrap flat" style="border:0"><table class="t resp"><thead><tr><th>Bucket</th><th class="r">Accounts</th><th class="r">Balance</th><th class="r">Share</th></tr></thead><tbody>${buckets.map(([l, f]) => { const r = book.filter(f); const b = K.sum(r, (x) => x.s.left); return `<tr><td class="first">${l}</td><td class="r num" data-l="Accounts">${r.length}</td><td class="r num" data-l="Balance">${K.kes(b)}</td><td class="r num" data-l="Share">${K.pct(tot ? b / tot : 0)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td>Total</td><td class="r num" data-l="Accounts">${book.length}</td><td class="r num" data-l="Balance">${K.kes(tot)}</td><td class="r" data-l="">100%</td></tr></tfoot></table></div>`, { bd: false })}${K.card('Monthly collections', '<div class="chart-box"><canvas id="cm"></canvas></div>')}</div>`;
    const ms = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return [d.getFullYear(), d.getMonth()]; });
    K.chart($('#cm', el), { type: 'bar', data: { labels: ms.map(([y, m]) => K.MON[m]), datasets: [{ data: ms.map(([y, m]) => K.sum(K.db.payments.filter((p) => { const d = new Date(p.at); return d.getFullYear() === y && d.getMonth() === m; }), (p) => p.amount)), backgroundColor: '#0f2554', borderRadius: 3 }] }, options: { scales: { y: { ticks: { callback: (v) => K.n(v / 1000) + 'k' } } } } });
    K.bind(el, { xl: () => exportBook() });
  }
  function exportBook() {
    const rows = K.db.accounts.map((a) => { const s = state(a); return [a.id, cust(a.cust).name, plan(a.plan).name, (K.find('agents', a.agent) || {}).name || '', a.start, s.p.price, a.paid, { f: 'MAX(0,F{r}-G{r})' }, s.st, s.arrears, { f: 'IF(AND(I{r}<>"Paid off",I{r}<>"Repossessed",J{r}>30),H{r},0)' }, { f: 'IF(J{r}=0,"Current",IF(J{r}<=7,"1-7",IF(J{r}<=30,"8-30",IF(J{r}<=60,"31-60",IF(J{r}<=90,"61-90","90+")))))' }]; });
    const n = rows.length;
    K.xlsx(`dss-payg-portfolio-${K.iso()}.xlsx`, [
      { name: 'Accounts', title: 'PAYG portfolio · account level', cols: [{ h: 'Account', w: 10 }, { h: 'Customer', w: 24 }, { h: 'Plan', w: 16 }, { h: 'Agent', w: 18 }, { h: 'Start', w: 11 }, { h: 'Price', w: 11, fmt: 'kes' }, { h: 'Paid', w: 11, fmt: 'kes' }, { h: 'Outstanding', w: 12, fmt: 'kes' }, { h: 'Status', w: 11 }, { h: 'Days in arrears', w: 10, fmt: 'int' }, { h: 'At risk (PAR30)', w: 13, fmt: 'kes' }, { h: 'Bucket', w: 9 }], rows, totals: { 5: 'SUM', 6: 'SUM', 7: 'SUM', 10: 'SUM' } },
      { name: 'PAR', title: 'Portfolio at risk', cols: [{ h: 'Measure', w: 30 }, { h: 'Days', w: 8, fmt: 'int' }, { h: 'Balance at risk', w: 16, fmt: 'kes' }, { h: 'Outstanding (live book)', w: 20, fmt: 'kes' }, { h: 'PAR %', w: 10, fmt: 'pct' }],
        rows: [1, 7, 30, 60, 90].map((d) => [`PAR ${d}`, d, { f: `SUMIFS(Accounts!H5:H${n + 4},Accounts!J5:J${n + 4},">"&B{r},Accounts!I5:I${n + 4},"Locked")` }, { f: `SUMIFS(Accounts!H5:H${n + 4},Accounts!I5:I${n + 4},"Active")+SUMIFS(Accounts!H5:H${n + 4},Accounts!I5:I${n + 4},"Locked")` }, { f: 'IF(D{r}=0,0,C{r}/D{r})' }]),
        notes: ['PAR n = outstanding balance of live accounts more than n days in arrears ÷ outstanding balance of all live (Active + Locked) accounts.'] },
      { name: 'Ageing', title: 'Ageing by bucket', cols: [{ h: 'Bucket', w: 14 }, { h: 'Accounts', w: 10, fmt: 'int' }, { h: 'Outstanding', w: 14, fmt: 'kes' }, { h: 'Share', w: 9, fmt: 'pct' }], rows: ['Current', '1-7', '8-30', '31-60', '61-90', '90+'].map((b) => [b, { f: `COUNTIFS(Accounts!L5:L${n + 4},A{r},Accounts!I5:I${n + 4},"<>Paid off",Accounts!I5:I${n + 4},"<>Repossessed")` }, { f: `SUMIFS(Accounts!H5:H${n + 4},Accounts!L5:L${n + 4},A{r},Accounts!I5:I${n + 4},"<>Repossessed")` }, { f: 'IF(SUM(C$5:C$10)=0,0,C{r}/SUM(C$5:C$10))' }]), totals: { 1: 'SUM', 2: 'SUM' } },
      { name: 'Payments', title: 'Payments', cols: [{ h: 'Date', w: 18 }, { h: 'Account', w: 10 }, { h: 'Channel', w: 16 }, { h: 'Receipt', w: 14 }, { h: 'Amount', w: 11, fmt: 'kes' }, { h: 'Days', w: 7, fmt: 'int' }], rows: K.db.payments.map((p) => [K.dt(p.at), p.acc, p.method, p.receipt, p.amount, p.days]), totals: { 4: 'SUM' } }
    ]);
  }

  function settings(el) {
    const c = K.db.company; const F = [{ k: 'name', l: 'Company name', req: 1 }, { k: 'phone', l: 'Customer care phone', req: 1 }, { k: 'paybill', l: 'M-Pesa Paybill number', req: 1, hint: 'Customers pay to this Paybill with their account number (e.g. AC5001).' }, { k: 'address', l: 'Address', full: 1 }];
    el.innerHTML = K.ph('Settings', 'Company details used in SMS, tokens and receipts.') + K.card('Company and M-Pesa', `<form class="fgrid" id="cf">${F.map((f) => K.fieldHTML(f, c[f.k])).join('')}</form>`, { foot: '<button class="btn pri" data-do="s">Save</button>' }) + `<div style="margin-top:16px">${K.card('Messages sent ' + K.demo, '<div id="sm"></div>')}</div>`;
    K.table({ el: $('#sm', el), id: 'sm', rows: () => K.db.sms || [], search: ['to', 'text'], empty: 'No messages yet', cols: [{ k: 'to', l: 'To', v: (x) => esc(K.phone(x.to)) }, { k: 'text', l: 'Message', v: (x) => `<span class="small">${esc(x.text)}</span>` }, { k: 'at', l: 'Sent', v: (x) => `<span class="muted">${K.dt(x.at)}</span>` }] });
    K.bind(el, { s: () => { const v = K.readFields($('#cf', el), F); if (!/^\d{5,7}$/.test(v.paybill)) return K.toast('Paybill numbers are 5 to 7 digits', 'warn'); Object.assign(c, v); K.save(); K.toast('Saved'); } });
  }
  K.app({
    key: 'solar-payg', name: 'Pentarch PayGo', short: 'PayGo', tagline: 'sells solar on daily payments: KYC, M-Pesa, device tokens, collections and portfolio risk.', seed, home: 'portfolio',
    nav: [{ grp: '', items: [{ id: 'portfolio', label: 'Portfolio', icon: 'layout-dashboard' }, { id: 'customers', label: 'Customers and KYC', icon: 'id-card', count: () => K.db.customers.filter((c) => c.kyc === 'Pending').length }, { id: 'accounts', label: 'Accounts', icon: 'wallet' }, { id: 'payments', label: 'Payments', icon: 'banknote' }] }, { grp: 'Field', items: [{ id: 'arrears', label: 'Arrears', icon: 'triangle-alert', count: () => K.db.accounts.filter((a) => state(a).st === 'Locked').length }, { id: 'agents', label: 'Agents', icon: 'users' }, { id: 'devices', label: 'Devices and tokens', icon: 'key-round' }] }, { grp: 'Set-up', items: [{ id: 'plans', label: 'Plans', icon: 'package' }, { id: 'reports', label: 'Reports', icon: 'chart-column' }, { id: 'settings', label: 'Settings', icon: 'settings' }] }],
    navOf: { customer: 'customers', account: 'accounts', device: 'devices' },
    routes: { portfolio: dash, customers, customer: customerView, accounts, account: accountView, payments, devices, device: deviceView, arrears, agents, plans, reports, settings },
    tour: [
      { sel: '.kpis', title: 'Your book at a glance', text: 'Collections today, active and locked devices, PAR 30 and the collection rate.', go: '#portfolio' },
      { sel: '#t-kyc', title: 'KYC first', text: 'Customers are verified with their national ID, photo and a credit check before a device is released.' },
      { sel: '[data-do=pay]', title: 'Collect by M-Pesa', text: 'Send an M-Pesa prompt to the customer. When it is paid, a token for the days bought is generated and sent by SMS.', go: '#account/AC5001' },
      { sel: '.kp', title: 'Try a token', text: 'The device keypad accepts the 9-digit code and adds the days. No internet needed on the device.', go: '#device/DV70001' },
      { sel: '#tbl', title: 'Arrears and agents', text: 'Locked and soon-ending accounts, grouped for agents to visit and collect.', go: '#arrears' },
      { sel: '[data-do=xl]', title: 'PAR for lenders', text: 'Export PAR 1 to 90, ageing and payments to Excel with SUMIFS formulas.', go: '#reports' }
    ]
  });
})();
