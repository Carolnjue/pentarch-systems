/* Pentarch FarmGate back office: shell, helpers and core modules. By Pentarch Systems. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const ico = (n) => UI.ico(n);
  const E = (s) => SJ.esc(s);
  const M = (v, c) => SJ.money(v, c);
  const DAY = 864e5;
  const L = window.FarmLogistics;
  const db = () => SJ.db;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

  const STAGES = {
    local: ['new', 'confirmed', 'picking', 'packed', 'dispatched', 'delivered'],
    b2b: ['new', 'confirmed', 'picking', 'packed', 'dispatched', 'delivered'],
    export: ['enquiry', 'quoted', 'confirmed', 'documents', 'shipped', 'delivered'],
  };
  const STAGE_C = { new: 'bl', confirmed: 'v', picking: 'a', packed: 'a', dispatched: 'bl', delivered: 'g', cancelled: 'r', enquiry: 'bl', quoted: 'v', documents: 'a', shipped: 'bl' };
  const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const badge = (s, c) => '<span class="b ' + (c || STAGE_C[s] || '') + '">' + cap(s) + '</span>';
  const CHAN = { local: 'Shop', b2b: 'Trade', export: 'Export' };

  // ---------- seed for back-office-only records ----------
  function ensureSeed() {
    const d = db(); if (d.opsSeeded) return;
    d.batches.forEach((b, i) => { b.onHand = b.status === 'in stock' ? Math.round(b.kgHarvested * b.gradeA * (0.35 + (i % 5) / 10)) : 0; });
    d.drivers = [{ id: 'D1', name: 'Joseph Kioko', phone: '0723 418 220' }, { id: 'D2', name: 'Dennis Mwangi', phone: '0711 902 554' }, { id: 'D3', name: 'Faith Atieno', phone: '0740 336 118' }];
    d.vehicles = [{ id: 'V1', plate: 'KDK 412M', kind: '3 t refrigerated truck', cooled: true }, { id: 'V2', plate: 'KCZ 908A', kind: '800 kg insulated van', cooled: true }, { id: 'V3', plate: 'KMFB 271K', kind: 'Motorbike, cool box', cooled: false }];
    d.rounds = {};
    d.gradingLog = [];
    d.docs = {};
    // invoices for trade orders and delivered shop orders
    d.orders.filter((o) => o.channel === 'b2b' || (o.channel === 'local' && o.stage === 'delivered')).slice(0, 9).forEach((o, i) => makeInvoice(o, i));
    // one export already in documents, one shipped by air with live tracking
    const x = d.orders.find((o) => o.id === 'SJX-101');
    if (x) {
      x.stage = 'shipped';
      d.docs[x.id] = { licence: true, phi: true, mrl: true, phyto: 'KEPHIS/PC/2026/' + (48210 + 7), origin: true, invoice: true, packing: true, awb: true, prenotify: true, gap: false };
      const r = L.analyse({ destination: x.dest, weightKg: x.lines.reduce((s, l) => s + l.qty, 0), crops: x.lines.map((l) => ({ id: SJ.product(l.id).crop, kg: l.qty })) }, d.rateOverrides);
      const opt = r.options.find((o) => o.mode === 'air');
      d.shipments.push(makeShipment(opt, r, x.id, new Date(Date.now() - 9.5 * 3600e3).toISOString()));
    }
    const y = d.orders.find((o) => o.id === 'SJX-103');
    if (y) { y.stage = 'confirmed'; d.docs[y.id] = { licence: true, phi: true, mrl: false, origin: false }; }
    d.opsSeeded = true; SJ.save();
  }
  function makeInvoice(o, i) {
    const d = db(); const cust = d.customers.find((c) => c.id === o.customerId) || {};
    const terms = o.channel === 'b2b' ? (cust.terms || 30) : 0;
    const issued = new Date(new Date(o.created).getTime() + DAY);
    const id = 'INV-' + SJ.nextId('inv');
    const paid = o.channel === 'local' || (i != null && i % 3 === 1);
    const inv = { id, orderId: o.id, customerId: o.customerId, customer: o.customer, channel: o.channel, lines: o.lines.map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, price: l.price != null ? l.price : Math.round((l.priceUSD || 0) * d.fx.USD) })), delivery: o.delivery || 0, total: o.total, currency: 'KES', issued: issued.toISOString(), due: new Date(issued.getTime() + terms * DAY).toISOString(), terms, status: paid ? 'paid' : 'sent', paidRef: paid ? (o.pay && o.pay.ref) || 'Bank transfer' : null, etims: 'KRACU' + String(4400000000 + Math.floor(Math.random() * 99999999)).slice(0, 10) };
    if (o.id === 'SJ-' + (2401 + 16) || (o.pay && o.pay.status === 'overdue')) { inv.status = 'sent'; inv.issued = new Date(Date.now() - 38 * DAY).toISOString(); inv.due = new Date(Date.now() - 8 * DAY).toISOString(); }
    d.invoices.unshift(inv); o.invoice = id; return inv;
  }
  function invStatus(inv) { return inv.status === 'paid' ? 'paid' : new Date(inv.due) < today0() ? 'overdue' : inv.status; }
  function makeShipment(opt, res, orderId, startISO) {
    const legs = L.plan(opt, startISO);
    const g = res.crops.groups[0] || 'A';
    return { id: 'SHP-' + SJ.nextId('shp'), orderId: orderId || null, dest: res.input.destination, destName: res.dest.name, mode: opt.mode, label: opt.label, units: opt.units, kg: res.input.weightKg, crops: res.input.crops, group: g, costKES: opt.costKES, transitDays: opt.transitDays, legs, created: new Date().toISOString(), seed: Math.floor(Math.random() * 1000) + 3 };
  }

  // ---------- shared ui ----------
  let toastT;
  function toast(h) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.innerHTML = h; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  function drawer(head, body, foot) {
    const d = $('#drw'); d.innerHTML = '<div class="sc" data-x></div><div class="pn" role="dialog" aria-modal="true"><div class="dh">' + head + '<button class="ib" data-x aria-label="Close">' + ico('x') + '</button></div><div class="db">' + body + '</div>' + (foot ? '<div class="df">' + foot + '</div>' : '') + '</div>';
    d.classList.add('on'); $$('[data-x]', d).forEach((b) => (b.onclick = closeDrawer)); return d;
  }
  function closeDrawer() { $('#drw').classList.remove('on'); }
  function modal(title, body, foot, wide) {
    const m = $('#mdl'); m.innerHTML = '<div class="sc" data-mx></div><div class="bx' + (wide ? ' w' : '') + '" role="dialog" aria-modal="true"><div class="mh"><h3>' + title + '</h3><button class="ib" data-mx aria-label="Close">' + ico('x') + '</button></div><div class="mb">' + body + '</div>' + (foot ? '<div class="mf">' + foot + '</div>' : '') + '</div>';
    m.classList.add('on'); $$('[data-mx]', m).forEach((b) => (b.onclick = closeModal)); return m;
  }
  function closeModal() { $('#mdl').classList.remove('on'); }
  function printHTML(html) { let p = $('#print-area'); if (!p) { p = document.createElement('div'); p.id = 'print-area'; document.body.appendChild(p); } p.innerHTML = html; setTimeout(() => { window.print(); }, 60); }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function csv(rows, name) { download(new Blob([rows.map((r) => r.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n')], { type: 'text/csv' }), name); }
  async function xlsx(build, name) { const wb = new ExcelJS.Workbook(); wb.creator = 'Pentarch FarmGate'; wb.created = new Date(); build(wb); const buf = await wb.xlsx.writeBuffer(); download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name); toast(ico('check') + 'Downloaded ' + name); }
  function headerRow(ws, cols) { ws.columns = cols; const r = ws.getRow(1); r.font = { bold: true, color: { argb: 'FF134A28' } }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F2EA' } }; ws.views = [{ state: 'frozen', ySplit: 1 }]; }
  function docHead(title, num, extra) {
    const c = db().config;
    return '<div class="ph2"><div><b style="font-size:1.15rem;color:#1d6a3a">' + E(c.brand) + '</b><div style="font-size:.78rem;color:#69736d">' + E(c.collection) + '<br>' + E(c.phone) + ' \u00b7 ' + E(c.email) + '<br>KRA PIN: to be added \u00b7 AFA export licence: to be added</div></div><div style="text-align:right"><h2>' + title + '</h2><div class="mono">' + E(num) + '</div><div style="font-size:.78rem;color:#69736d">' + (extra || SJ.fmtDate(new Date())) + '</div></div></div>';
  }
  function kgOfLine(l) { const p = SJ.product(l.id); if (l.unit === 'kg' || !p) { const b = SJ.box(l.id); return b ? b.kg * l.qty : l.qty; } return p.kgPerUnit * l.qty; }
  function orderKg(o) { return o.lines.reduce((s, l) => s + kgOfLine(l), 0); }
  function orderDate(o) { return o.channel === 'export' ? (o.ship && o.ship.by) : (o.slot && o.slot.date); }

  // ---------- shell ----------
  const NAV = [
    ['Overview', [['dashboard', 'chart', 'Dashboard']]],
    ['Sales', [['orders', 'cart', 'Orders'], ['enquiries', 'mail', 'Enquiries'], ['customers', 'user', 'Customers'], ['invoices', 'doc', 'Invoices']]],
    ['Farm', [['harvest', 'seed', 'Harvest plan'], ['packhouse', 'box', 'Packhouse'], ['coldroom', 'snow', 'Cold room']]],
    ['Logistics', [['analyser', 'globe', 'Logistics analyser'], ['dispatch', 'truck', 'Dispatch and tracking'], ['docs', 'shield', 'Export documents']]],
    ['System', [['settings', 'tool', 'Settings']]],
  ];
  const TITLES = Object.fromEntries(NAV.flatMap(([, it]) => it.map((x) => [x[0], x[2]])));
  function shell() {
    const c = db().config;
    document.body.innerHTML = '<div class="app"><aside class="side" id="side"><a class="brand" href="#dashboard"><span class="wm-badge">FG</span><span><span class="wm">Pentarch <b>FarmGate</b></span></span></a>'
      + '<div class="farm-switch">' + ico('leaf') + '<div><b>' + E(c.brand) + '</b><small>' + E(c.farmLocation) + '</small></div></div>'
      + '<nav class="nav" id="nav">' + NAV.map(([g, items]) => '<div class="grp">' + g + '</div>' + items.map(([id, ic, t]) => '<a href="#' + id + '" data-r="' + id + '">' + ico(ic) + '<span>' + t + '</span><span class="n" data-n="' + id + '" hidden></span></a>').join('')).join('') + '</nav>'
      + '<div class="foot"><b>by Pentarch Systems</b><br>Demo data. <a href="#settings">Reset or export</a> \u00b7 <a href="#" data-help>Guided tour</a><br><a href="../farm-shop/index.html" target="_blank" rel="noopener">Open the shop</a></div></aside>'
      + '<div class="main"><header class="topbar"><button class="ib menu-t" id="menu-t" aria-label="Menu">' + ico('menu') + '</button><h1 id="ttl"></h1><span class="crumb" id="crumb"></span><span class="sp"></span>'
      + '<div class="gsearch"><svg class="ico" viewBox="0 0 24 24">' + UI.P.search + '</svg><input id="gs" placeholder="Search orders, customers, batches" aria-label="Search"><kbd>/</kbd><div class="gres" id="gres"></div></div>'
      + '<button class="ib" id="theme" title="Dark mode" aria-label="Toggle dark mode">' + ico('moon') + '</button><button class="ib" data-help title="Guided tour" aria-label="Guided tour">' + ico('help') + '</button></header><div class="content" id="view"></div></div></div><div class="drw" id="drw"></div><div class="mdl" id="mdl"></div>';
    $('#menu-t').onclick = () => $('#side').classList.toggle('on');
    $('#theme').onclick = () => { const dk = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dk ? 'dark' : ''; localStorage.setItem('fg.theme', dk ? 'dark' : 'light'); };
    $$('[data-help]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); localStorage.removeItem('sj.tour.ops'); location.hash = '#dashboard'; setTimeout(tour, 300); }));
    const gs = $('#gs'), gr = $('#gres');
    gs.addEventListener('input', () => {
      const q = gs.value.trim().toLowerCase(); if (q.length < 2) { gr.classList.remove('on'); return; }
      const res = [];
      db().orders.filter((o) => (o.id + ' ' + o.customer).toLowerCase().includes(q)).slice(0, 6).forEach((o) => res.push('<a href="#orders" data-open-order="' + o.id + '">' + ico('cart') + '<span>' + o.id + ' \u00b7 ' + E(o.customer) + '</span><small>' + CHAN[o.channel] + '</small></a>'));
      db().customers.filter((c) => (c.name + ' ' + (c.phone || '')).toLowerCase().includes(q)).slice(0, 5).forEach((c) => res.push('<a href="#customers" data-open-cust="' + c.id + '">' + ico('user') + '<span>' + E(c.name) + '</span><small>' + c.type + '</small></a>'));
      db().batches.filter((b) => b.code.toLowerCase().includes(q)).slice(0, 5).forEach((b) => res.push('<a href="#coldroom" data-open-batch="' + b.code + '">' + ico('qr') + '<span class="mono">' + b.code + '</span><small>' + SJ.product(b.product).name + '</small></a>'));
      gr.innerHTML = res.join('') || '<div class="empty">No matches</div>'; gr.classList.add('on');
    });
    gr.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; gr.classList.remove('on'); gs.value = ''; if (a.dataset.openOrder) setTimeout(() => OPS.openOrder(a.dataset.openOrder), 80); if (a.dataset.openCust) setTimeout(() => OPS.openCustomer(a.dataset.openCust), 80); if (a.dataset.openBatch) setTimeout(() => OPS.openBatch && OPS.openBatch(a.dataset.openBatch), 80); });
    document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); gs.focus(); } if (e.key === 'Escape') { closeDrawer(); closeModal(); gr.classList.remove('on'); } });
    document.addEventListener('click', (e) => { if (!e.target.closest('.gsearch')) gr.classList.remove('on'); });
  }
  function counts() {
    const d = db();
    const n = { enquiries: d.enquiries.filter((x) => x.status === 'new').length, orders: d.orders.filter((o) => ['new', 'enquiry'].includes(o.stage)).length, invoices: d.invoices.filter((i) => invStatus(i) === 'overdue').length, coldroom: d.batches.filter((b) => b.status === 'in stock' && daysLeft(b) <= 2).length, docs: d.orders.filter((o) => o.channel === 'export' && ['confirmed', 'documents'].includes(o.stage)).length };
    $$('[data-n]').forEach((e) => { const v = n[e.dataset.n]; e.hidden = !v; e.textContent = v || ''; });
  }
  function daysLeft(b) { const c = L.CROPS[SJ.product(b.product).crop]; return c.plan - SJ.daysSince(b.harvested); }

  function route() {
    const [r, q] = (location.hash.slice(1) || 'dashboard').split('?');
    const fn = OPS.mods[r] || OPS.mods.dashboard;
    $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === r));
    $('#ttl').textContent = TITLES[r] || 'Dashboard';
    $('#crumb').textContent = '\u00b7 ' + db().config.brand;
    $('#side').classList.remove('on'); closeDrawer(); closeModal();
    const params = new URLSearchParams(q || '');
    $('#view').innerHTML = ''; fn($('#view'), params); counts(); window.scrollTo(0, 0);
  }

  // ---------- charts ----------
  function barChart(series, labels, colors, h) {
    h = h || 220; const W = 640, pad = 34, bw = (W - pad) / labels.length;
    const tot = labels.map((_, i) => series.reduce((s, x) => s + x.v[i], 0)); const max = Math.max(1, ...tot) * 1.1;
    let g = ''; for (let k = 0; k <= 4; k++) { const y = 10 + (h - 40) * k / 4; const v = max * (1 - k / 4); g += '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (pad - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="var(--faint)">' + (v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)) + '</text>'; }
    labels.forEach((lb, i) => {
      let y = h - 30; series.forEach((s, j) => { const bh = (h - 40) * s.v[i] / max; y -= bh; g += '<rect x="' + (pad + i * bw + bw * 0.18) + '" y="' + y + '" width="' + bw * 0.64 + '" height="' + Math.max(0, bh) + '" rx="2" fill="' + colors[j] + '"><title>' + s.n + ' ' + lb + ': ' + M(s.v[i]) + '</title></rect>'; });
      if (i % Math.ceil(labels.length / 7) === 0) g += '<text x="' + (pad + i * bw + bw / 2) + '" y="' + (h - 12) + '" text-anchor="middle" font-size="10" fill="var(--faint)">' + lb + '</text>';
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Sales chart">' + g + '</svg>';
  }
  function spark(vals, color, lo, hi) {
    const W = 300, H = 60; const mn = lo != null ? lo : Math.min(...vals), mx = hi != null ? hi : Math.max(...vals);
    const pts = vals.map((v, i) => (i / (vals.length - 1) * W).toFixed(1) + ',' + (H - 4 - (v - mn) / ((mx - mn) || 1) * (H - 8)).toFixed(1)).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="width:100%;height:' + H + 'px"><polyline fill="none" stroke="' + (color || 'var(--pri-2)') + '" stroke-width="2" points="' + pts + '"/></svg>';
  }

  // ---------- DASHBOARD ----------
  function dashboard(v) {
    const d = db(); const now = today0();
    const days = Array.from({ length: 14 }, (_, i) => new Date(now.getTime() - (13 - i) * DAY));
    const isSale = (o) => !['cancelled', 'enquiry', 'quoted'].includes(o.stage);
    const ser = ['local', 'b2b'].map((ch) => ({ n: CHAN[ch], v: days.map((dd) => d.orders.filter((o) => o.channel === ch && isSale(o) && sameDay(o.created, dd)).reduce((s, o) => s + o.total, 0)) }));
    // fill sample history so the chart is not empty on day one
    const filler = (i, j) => ((i * 37 + j * 11) % 9 > 2 ? Math.round([4200, 9800, 0][j] * (0.6 + ((i * 13 + j * 7) % 10) / 12)) : 0);
    ser.forEach((s, j) => { s.v = s.v.map((x, i) => x || filler(i, j)); });
    const wk = (ch) => d.orders.filter((o) => (ch ? o.channel === ch : o.channel !== 'export') && isSale(o) && (now - new Date(o.created)) < 7 * DAY).reduce((s, o) => s + o.total, 0);
    const todayDrops = d.orders.filter((o) => o.channel !== 'export' && o.slot && sameDay(o.slot.date, new Date()) && o.stage !== 'cancelled');
    const stock = d.batches.filter((b) => b.status === 'in stock');
    const exp = stock.filter((b) => daysLeft(b) <= 2);
    const pipe = d.orders.filter((o) => o.channel === 'export' && !['delivered', 'cancelled'].includes(o.stage));
    const overdue = d.invoices.filter((i) => invStatus(i) === 'overdue');
    const att = [];
    overdue.forEach((i) => att.push(['r', 'doc', 'Invoice ' + i.id + ' is overdue', E(i.customer) + ' \u00b7 ' + M(i.total) + ' \u00b7 due ' + SJ.fmtDate(i.due), '#invoices']));
    exp.slice(0, 4).forEach((b) => att.push(['a', 'snow', SJ.product(b.product).name + ' batch has ' + Math.max(0, daysLeft(b)) + ' days of shelf life left', b.code + ' \u00b7 ' + b.onHand + ' kg in the cold room. Sell first or move to grade B.', '#coldroom']));
    d.orders.filter((o) => o.channel === 'export' && ['confirmed', 'documents'].includes(o.stage)).forEach((o) => att.push(['bl', 'shield', 'Export documents open for ' + o.id, E(o.customer) + ' \u00b7 ships by ' + SJ.fmtDate(o.ship.by), '#docs?o=' + o.id]));
    d.orders.filter((o) => o.stage === 'new' || o.stage === 'enquiry').slice(0, 3).forEach((o) => att.push(['g', 'cart', 'New ' + CHAN[o.channel].toLowerCase() + ' order ' + o.id, E(o.customer) + ' \u00b7 ' + M(o.total), '#orders?open=' + o.id]));
    const shp = d.shipments.filter((s) => new Date(s.legs[s.legs.length - 1].end) > Date.now());
    v.innerHTML = '<div class="ph"><div><h2>Good ' + (new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening') + '</h2><p>' + SJ.fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '. ' + todayDrops.length + ' deliveries today, ' + stock.length + ' batches in the cold room, ' + shp.length + ' shipment' + (shp.length === 1 ? '' : 's') + ' in transit.</p></div><div class="btns"><a class="btn" href="#analyser">' + ico('globe') + 'Analyse a shipment</a><button class="btn pri" id="new-o">' + ico('plus') + 'New order</button></div></div>'
      + '<div class="kpis"><div class="kpi"><small>' + ico('cart') + 'Sales, last 7 days</small><b>' + M(wk()) + '</b><span class="d">Shop ' + M(wk('local')) + ' \u00b7 Trade ' + M(wk('b2b')) + '</span></div>'
      + '<div class="kpi"><small>' + ico('globe') + 'Export pipeline</small><b>' + M(pipe.reduce((s, o) => s + o.total, 0)) + '</b><span class="d">' + pipe.length + ' open, ' + Math.round(pipe.reduce((s, o) => s + orderKg(o), 0)).toLocaleString('en-GB') + ' kg</span></div>'
      + '<div class="kpi"><small>' + ico('truck') + 'Deliveries today</small><b>' + todayDrops.length + '</b><span class="d">' + todayDrops.filter((o) => o.stage === 'delivered').length + ' done</span></div>'
      + '<div class="kpi"><small>' + ico('snow') + 'Cold room stock</small><b>' + stock.reduce((s, b) => s + b.onHand, 0).toLocaleString('en-GB') + ' kg</b><span class="d ' + (exp.length ? 'dn' : '') + '">' + exp.length + ' batches near expiry</span></div>'
      + '<div class="kpi"><small>' + ico('doc') + 'Unpaid invoices</small><b>' + M(d.invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.total, 0)) + '</b><span class="d ' + (overdue.length ? 'dn' : '') + '">' + overdue.length + ' overdue</span></div></div>'
      + '<div class="cols c2"><div class="card"><div class="hd"><h3>Shop and trade sales, last 14 days</h3><div class="legend"><span><i style="background:#2e8a50"></i>Shop</span><span><i style="background:#9fd0ae"></i>Trade</span></div></div><div class="bd">' + barChart(ser, days.map((x) => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })), ['#2e8a50', '#9fd0ae']) + '<small class="muted">Includes sample history. Export orders count once confirmed and sit in the pipeline figure above.</small></div></div>'
      + '<div class="card"><div class="hd"><h3>Needs attention</h3><span class="muted">' + att.length + '</span></div><div class="alist">' + (att.slice(0, 7).map((a) => '<a href="' + a[4] + '"><span class="ic ' + a[0] + '">' + ico(a[1]) + '</span><span><b>' + a[2] + '</b><small>' + a[3] + '</small></span></a>').join('') || '<div class="empty">All clear</div>') + '</div></div></div>'
      + '<div class="cols c2e" style="margin-top:16px"><div class="card"><div class="hd"><h3>Shipments in transit</h3><a class="btn s" href="#dispatch?tab=export">Open tracking</a></div><div class="alist">' + (shp.map((s) => { const p = progress(s); return '<a href="#dispatch?tab=export&s=' + s.id + '"><span class="ic bl">' + ico(s.mode.includes('sea') ? 'ship' : s.mode === 'air' ? 'plane' : 'truck') + '</span><span style="flex:1"><b>' + s.id + ' \u00b7 ' + E(s.destName) + '</b><small>' + s.label + ' \u00b7 ' + p.now + '</small><div class="meter" style="margin-top:6px"><i style="width:' + p.pct + '%"></i></div></span></a>'; }).join('') || '<div class="empty">Nothing in transit. Dispatch from the logistics analyser.</div>') + '</div></div>'
      + '<div class="card"><div class="hd"><h3>Cold rooms now</h3><a class="btn s" href="#coldroom">Stock</a></div><div class="bd" style="display:grid;gap:14px">' + ROOMS.map((r) => { const t = roomTemps(r); return '<div style="display:grid;grid-template-columns:150px 1fr 70px;gap:12px;align-items:center"><div><b>' + r.name + '</b><small class="muted" style="display:block">' + r.range + '</small></div>' + spark(t, '#2e8a50') + '<b style="text-align:right">' + t[t.length - 1].toFixed(1) + ' \u00b0C</b></div>'; }).join('') + '<small class="muted">Sensor feed simulated for the demo.</small></div></div></div>';
    $('#new-o').onclick = () => OPS.newOrder();
  }
  const ROOMS = [{ id: 'A', name: 'Room 1 \u00b7 greens', range: 'Set 1 \u00b0C (0\u20132)', set: 1, groups: ['A', 'D'] }, { id: 'B', name: 'Room 2 \u00b7 beans and peppers', range: 'Set 7 \u00b0C', set: 7, groups: ['B'] }, { id: 'C', name: 'Room 3 \u00b7 tomatoes', range: 'Set 13 \u00b0C', set: 13, groups: ['C'] }];
  function roomTemps(r) { const h = new Date().getHours(); return Array.from({ length: 48 }, (_, i) => r.set + Math.sin((i + h) / 4) * 0.45 + (((i * 7919 + r.set * 31) % 13) / 13 - 0.5) * 0.5 + (i === 30 && r.id === 'B' ? 1.6 : 0)); }
  function progress(s) {
    const t0 = new Date(s.legs[0].start).getTime(), t1 = new Date(s.legs[s.legs.length - 1].end).getTime(); const now = Date.now();
    const pct = Math.max(0, Math.min(100, (now - t0) / (t1 - t0) * 100));
    const leg = s.legs.find((l) => now >= new Date(l.start) && now <= new Date(l.end));
    const place = (k) => (L.HUBS[k] ? L.HUBS[k].name : L.DESTS[k] ? L.DESTS[k].name : k);
    const now_ = now < t0 ? 'Departs ' + new Date(t0).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : now > t1 ? 'Delivered ' + SJ.fmtDate(t1) : leg ? ({ reefer: 'On the road', air: 'In the air', sea: 'At sea', rail: 'On the SGR', handling: 'Handling at ' + place(leg.from), port: 'In port, ' + place(leg.from), van: 'On the road', moto: 'With the courier' })[leg.mode] + ' \u2192 ' + place(leg.to) : '';
    return { pct, now: now_, leg, done: now > t1 };
  }

  // ---------- ORDERS ----------
  let oState = { ch: 'local', view: 'board', q: '' };
  function orders(v, p) {
    if (p.get('open')) setTimeout(() => openOrder(p.get('open')), 60);
    const render = () => {
      const d = db(); const ch = oState.ch;
      let list = d.orders.filter((o) => ch === 'all' || o.channel === ch);
      if (oState.q) list = list.filter((o) => (o.id + ' ' + o.customer + ' ' + (o.area || '')).toLowerCase().includes(oState.q));
      const boardOK = ch !== 'all';
      const view = boardOK ? oState.view : 'table';
      let body;
      if (view === 'board') {
        body = '<div class="kan">' + STAGES[ch].map((s) => { const it = list.filter((o) => o.stage === s); return '<div class="lane"><div class="lh">' + cap(s) + ' <span>' + it.length + '</span></div><div class="lb">' + it.map((o) => '<div class="oc" data-o="' + o.id + '"><div class="r1"><span class="id">' + o.id + '</span>' + (o.pay && o.pay.status === 'paid' ? '<span class="b g nodot">Paid</span>' : o.pay && o.pay.status === 'overdue' ? '<span class="b r nodot">Overdue</span>' : '') + '</div><b>' + E(o.customer) + '</b><span class="muted" style="font-size:.8rem">' + E(o.area || '') + '</span><div class="r3"><span>' + (orderDate(o) ? SJ.fmtDay(orderDate(o)) : '') + (o.slot ? ' \u00b7 ' + o.slot.window.split(' ')[0] : o.incoterm ? ' \u00b7 ' + o.incoterm : '') + '</span><b style="margin:0;color:var(--ink)">' + M(o.total) + '</b></div></div>').join('') + '</div></div>'; }).join('') + '</div>';
      } else {
        body = '<div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Order</th><th>Channel</th><th>Customer</th><th>Date</th><th class="num">Weight</th><th class="num">Total</th><th>Payment</th><th>Stage</th></tr></thead><tbody>' + list.map((o) => '<tr class="click" data-o="' + o.id + '"><td data-l="Order" class="mono">' + o.id + '</td><td data-l="Channel"><span class="chan">' + CHAN[o.channel] + '</span></td><td data-l="Customer"><b>' + E(o.customer) + '</b><span class="sub">' + E(o.area || '') + '</span></td><td data-l="Date">' + (orderDate(o) ? SJ.fmtDay(orderDate(o)) : '') + '</td><td data-l="Weight" class="num">' + Math.round(orderKg(o)).toLocaleString('en-GB') + ' kg</td><td data-l="Total" class="num">' + M(o.total) + '</td><td data-l="Payment">' + E(o.pay ? o.pay.method : '') + '<span class="sub">' + E(o.pay ? o.pay.status : '') + '</span></td><td data-l="Stage">' + badge(o.stage) + '</td></tr>').join('') + '</tbody></table></div>' + (list.length ? '' : '<div class="empty">No orders match.</div>') + '</div>';
      }
      $('#o-body').innerHTML = body;
      $$('[data-o]', v).forEach((e) => (e.onclick = () => openOrder(e.dataset.o)));
      $$('#o-ch button').forEach((b) => b.classList.toggle('on', b.dataset.c === ch));
      $$('#o-view button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
      $('#o-view').style.display = boardOK ? '' : 'none';
    };
    v.innerHTML = '<div class="ph"><div><h2>Orders</h2><p>Shop orders and veg boxes, trade accounts and export enquiries in one pipeline. Orders placed in the shop arrive here straight away.</p></div><div class="btns"><button class="btn" id="o-xl">' + ico('doc') + 'Excel</button><button class="btn pri" id="o-new">' + ico('plus') + 'New order</button></div></div>'
      + '<div class="bar"><div class="seg" id="o-ch"><button data-c="local">Shop</button><button data-c="b2b">Trade</button><button data-c="export">Export</button><button data-c="all">All</button></div><div class="seg" id="o-view"><button data-v="board">Board</button><button data-v="table">Table</button></div><div class="search"><svg class="ico" viewBox="0 0 24 24">' + UI.P.search + '</svg><input class="in" id="o-q" placeholder="Search orders" value="' + E(oState.q) + '"></div></div><div id="o-body"></div>';
    $('#o-ch').onclick = (e) => { const b = e.target.closest('button'); if (b) { oState.ch = b.dataset.c; render(); } };
    $('#o-view').onclick = (e) => { const b = e.target.closest('button'); if (b) { oState.view = b.dataset.v; render(); } };
    $('#o-q').oninput = (e) => { oState.q = e.target.value.trim().toLowerCase(); render(); };
    $('#o-new').onclick = () => newOrder();
    $('#o-xl').onclick = () => exportOrders();
    OPS.refreshOrders = render; render();
  }
  function openOrder(id) {
    const o = db().orders.find((x) => x.id === id); if (!o) return;
    const st = STAGES[o.channel]; const i = st.indexOf(o.stage);
    const next = i >= 0 && i < st.length - 1 ? st[i + 1] : null;
    const lines = '<table class="t"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>' + o.lines.map((l) => { const pr = l.price != null ? l.price : (l.priceUSD || 0) * db().fx.USD; return '<tr><td>' + E(l.name) + '<span class="sub">' + E(l.unit || '') + '</span></td><td class="num">' + l.qty.toLocaleString('en-GB') + '</td><td class="num">' + M(pr) + '</td><td class="num">' + M(pr * l.qty) + '</td></tr>'; }).join('') + '</tbody><tfoot>' + (o.delivery ? '<tr><td colspan="3">Delivery</td><td class="num">' + M(o.delivery) + '</td></tr>' : '') + (o.freightUSD ? '<tr><td colspan="3">Freight and documents (' + o.incoterm + ')</td><td class="num">' + M((o.totalUSD - o.subtotalUSD) * db().fx.USD) + '</td></tr>' : '') + '<tr><td colspan="3">Total' + (o.channel === 'export' ? ' (' + o.incoterm + ', quoted in ' + o.currency + ')' : '') + '</td><td class="num">' + M(o.total) + (o.channel === 'export' ? '<span class="sub">' + M(o.total / db().fx[o.currency || 'USD'], o.currency) + '</span>' : '') + '</td></tr></tfoot></table>';
    const d = drawer('<div><span class="chan">' + CHAN[o.channel] + '</span> <span class="mono muted">' + o.id + '</span><h3 style="margin-top:4px">' + E(o.customer) + '</h3></div>',
      '<div><div class="stepper-st">' + st.map((s, k) => '<i class="' + (k <= i ? 'on' : '') + '"></i>').join('') + '</div><div style="display:flex;justify-content:space-between;margin-top:6px;font-size:.78rem" class="muted"><span>' + cap(st[0]) + '</span>' + badge(o.stage) + '<span>' + cap(st[st.length - 1]) + '</span></div></div>'
      + '<dl class="kv"><dt>Created</dt><dd>' + new Date(o.created).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</dd>'
      + (o.slot ? '<dt>Delivery</dt><dd>' + SJ.fmtDay(o.slot.date) + ', ' + E(o.slot.window) + '</dd>' : '') + (o.ship ? '<dt>Needed by</dt><dd>' + SJ.fmtDate(o.ship.by) + ' at ' + E((L.DESTS[o.dest] || {}).name || o.area) + '</dd><dt>Incoterm</dt><dd>' + o.incoterm + '</dd>' : '')
      + '<dt>Contact</dt><dd>' + E(o.phone || o.email || o.contact || '') + '</dd><dt>Area</dt><dd>' + E(o.area || '') + (o.address ? '<br><small class="muted">' + E(o.address) + '</small>' : '') + '</dd>'
      + '<dt>Payment</dt><dd>' + E(o.pay ? o.pay.method : '') + ' \u00b7 ' + E(o.pay ? o.pay.status : '') + (o.pay && o.pay.ref ? ' <span class="mono muted">' + o.pay.ref + '</span>' : '') + '</dd>'
      + (o.po ? '<dt>Customer PO</dt><dd class="mono">' + E(o.po) + '</dd>' : '') + (o.standing ? '<dt>Standing order</dt><dd>' + E(o.standing) + '</dd>' : '') + (o.proforma ? '<dt>Pro-forma</dt><dd class="mono">' + o.proforma + '</dd>' : '') + (o.invoice ? '<dt>Invoice</dt><dd><a href="#invoices?open=' + o.invoice + '">' + o.invoice + '</a></dd>' : '') + (o.notes ? '<dt>Notes</dt><dd>' + E(o.notes) + '</dd>' : '') + '<dt>Weight</dt><dd>' + Math.round(orderKg(o)).toLocaleString('en-GB') + ' kg</dd></dl>' + lines,
      (next && o.stage !== 'cancelled' ? '<button class="btn pri" data-a="next">Move to ' + next + '</button>' : '')
      + (o.channel === 'export' ? '<a class="btn" href="#docs?o=' + o.id + '">' + ico('shield') + 'Documents</a><a class="btn" href="#analyser?order=' + o.id + '">' + ico('globe') + 'Analyse logistics</a>' : '<button class="btn" data-a="note">' + ico('print') + 'Delivery note</button>')
      + (!o.invoice && o.stage !== 'cancelled' ? '<button class="btn" data-a="inv">' + ico('doc') + 'Create invoice</button>' : '')
      + (o.stage !== 'cancelled' && o.stage !== 'delivered' ? '<button class="btn danger" data-a="cancel">Cancel order</button>' : ''));
    d.querySelector('.df').onclick = (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'next') { o.stage = next; if (o.channel === 'local' && next === 'delivered' && !o.invoice) makeInvoice(o); SJ.save(); toast(ico('check') + o.id + ' moved to ' + next); }
      if (b.dataset.a === 'cancel') { if (!confirm('Cancel ' + o.id + '?')) return; o.stage = 'cancelled'; SJ.save(); toast(o.id + ' cancelled'); }
      if (b.dataset.a === 'inv') { const inv = makeInvoice(o); inv.status = 'draft'; SJ.save(); toast(ico('check') + inv.id + ' created as a draft'); }
      if (b.dataset.a === 'note') { printHTML(deliveryNote(o)); return; }
      OPS.refreshOrders && location.hash.startsWith('#orders') && OPS.refreshOrders(); counts(); openOrder(o.id);
    };
  }
  function deliveryNote(o) {
    return '<div class="pdoc">' + docHead('Delivery note', o.id, 'Delivery ' + (o.slot ? SJ.fmtDay(o.slot.date) + ', ' + o.slot.window : '')) + '<p><b>' + E(o.customer) + '</b><br>' + E(o.area || '') + (o.address ? '<br>' + E(o.address) : '') + '<br>' + E(o.phone || '') + (o.po ? '<br>PO: ' + E(o.po) : '') + '</p><table><thead><tr><th>Item</th><th>Batch</th><th class="r">Qty</th><th>Unit</th><th>Received</th></tr></thead><tbody>' + o.lines.map((l) => { const b = SJ.product(l.id) ? SJ.latestBatch(l.id) : null; return '<tr><td>' + E(l.name) + '</td><td class="mono">' + (b ? b.code : 'per box label') + '</td><td class="r">' + l.qty + '</td><td>' + E(l.unit || '') + '</td><td></td></tr>'; }).join('') + '</tbody></table><p style="margin-top:30px">Received in good condition by: ______________________ &nbsp; Time: ________ &nbsp; Signature: ______________</p></div>';
  }
  function newOrder() {
    const d = db();
    const prodOpts = SJ.PRODUCTS.map((p) => '<option value="' + p.id + '">' + p.name + '</option>').join('') + SJ.BOXES.map((b) => '<option value="' + b.id + '">' + b.name + '</option>').join('');
    const row = () => '<div class="crop-row" style="grid-template-columns:1fr 90px 34px"><select class="in" data-p>' + prodOpts + '</select><input class="in" type="number" min="1" value="1" data-q><button class="ib" type="button" data-rm aria-label="Remove line">' + ico('x') + '</button></div>';
    const m = modal('New order', '<form id="no" class="fg"><div class="f"><label>Channel</label><select class="in" name="ch"><option value="local">Shop / phone order</option><option value="b2b">Trade account</option></select></div><div class="f"><label>Customer</label><select class="in" name="cust"></select></div><div class="f"><label>Delivery day</label><select class="in" name="date">' + SJ.nextDeliveryDays(4).map((x) => '<option value="' + x.date.toISOString() + '">' + SJ.fmtDay(x.date) + '</option>').join('') + '<option value="' + today0().toISOString() + '">Today (special run)</option></select></div><div class="f"><label>Payment</label><select class="in" name="pay"><option>M-Pesa</option><option>Cash on delivery</option><option>Invoice on account</option></select></div><div class="f full"><label>Items <small class="muted">(units for shop items, kg for trade)</small></label><div class="crop-rows" id="no-lines">' + row() + row() + '</div><button class="btn s" type="button" id="no-add" style="margin-top:8px;width:max-content">' + ico('plus') + 'Add line</button></div><div class="f full"><label>Notes</label><input class="in" name="notes"></div></form>', '<button class="btn" data-mx>Cancel</button><button class="btn pri" id="no-save">Create order</button>');
    $$('[data-mx]', m).forEach((b) => (b.onclick = closeModal));
    const f = $('#no'); const fillC = () => { const ch = f.ch.value; f.cust.innerHTML = d.customers.filter((c) => c.type === (ch === 'b2b' ? 'b2b' : 'retail')).map((c) => '<option value="' + c.id + '">' + E(c.name) + '</option>').join(''); };
    f.ch.onchange = fillC; fillC();
    $('#no-add').onclick = () => $('#no-lines').insertAdjacentHTML('beforeend', row());
    $('#no-lines').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) b.parentElement.remove(); };
    $('#no-save').onclick = () => {
      const ch = f.ch.value; const c = d.customers.find((x) => x.id === f.cust.value);
      const lines = $$('#no-lines .crop-row').map((r) => { const id = $('[data-p]', r).value; const it = SJ.product(id) || SJ.box(id); const q = +$('[data-q]', r).value || 0; const tier = c && c.tier ? [1, 0.95, 0.9][c.tier - 1] : 1; return { id, name: it.name, qty: q, unit: ch === 'b2b' && SJ.product(id) ? 'kg' : (it.unit || it.who), price: ch === 'b2b' && SJ.product(id) ? Math.round(it.ws * tier) : it.price }; }).filter((l) => l.qty > 0);
      if (!lines.length) { toast('Add at least one line'); return; }
      const sub = lines.reduce((s, l) => s + l.qty * l.price, 0); const z = SJ.ZONES.find((x) => x.id === (c.zone || 'a')) || SJ.ZONES[1];
      const fee = ch === 'b2b' || sub >= SJ.FREE_DELIVERY_OVER ? 0 : z.fee;
      const o = { id: 'SJ-' + SJ.nextId('order'), channel: ch, customerId: c.id, customer: c.name, phone: c.phone, area: c.area, zone: c.zone, lines, subtotal: sub, delivery: fee, total: sub + fee, currency: 'KES', pay: { method: f.pay.value === 'Invoice on account' ? 'Invoice, ' + (c.terms || 14) + ' days' : f.pay.value, status: f.pay.value === 'M-Pesa' ? 'awaiting payment' : f.pay.value === 'Cash on delivery' ? 'cash on delivery' : 'on account' }, slot: { date: f.date.value, window: ch === 'b2b' ? '6am\u20138am (receiving dock)' : SJ.SLOTS[0] }, stage: 'new', created: new Date().toISOString(), notes: f.notes.value };
      d.orders.unshift(o); SJ.save(); closeModal(); toast(ico('check') + o.id + ' created'); if (location.hash.startsWith('#orders')) { oState.ch = ch; OPS.refreshOrders(); } counts(); openOrder(o.id);
    };
  }
  function exportOrders() {
    const d = db();
    xlsx((wb) => {
      const ws = wb.addWorksheet('Orders');
      headerRow(ws, [{ header: 'Order', key: 'id', width: 12 }, { header: 'Channel', key: 'ch', width: 10 }, { header: 'Customer', key: 'c', width: 30 }, { header: 'Created', key: 'cr', width: 12 }, { header: 'Stage', key: 's', width: 12 }, { header: 'Payment status', key: 'p', width: 16 }, { header: 'Weight kg', key: 'kg', width: 11 }, { header: 'Goods KES', key: 'g', width: 13 }, { header: 'Delivery KES', key: 'dl', width: 13 }, { header: 'Total KES', key: 't', width: 13 }, { header: 'Paid?', key: 'pd', width: 8 }, { header: 'Share of sales', key: 'sh', width: 13 }]);
      const rows = d.orders.filter((o) => o.stage !== 'cancelled'); const n = rows.length + 1;
      rows.forEach((o, i) => { const r = i + 2; ws.addRow({ id: o.id, ch: CHAN[o.channel], c: o.customer, cr: new Date(o.created), s: o.stage, p: o.pay ? o.pay.status : '', kg: Math.round(orderKg(o)), g: o.total - (o.delivery || 0), dl: o.delivery || 0, t: { formula: 'H' + r + '+I' + r }, pd: { formula: 'IF(F' + r + '="paid","Yes","No")' }, sh: { formula: 'J' + r + '/SUM($J$2:$J$' + n + ')' } }); });
      ws.getColumn('cr').numFmt = 'dd mmm yyyy'; ['g', 'dl', 't'].forEach((k) => (ws.getColumn(k).numFmt = '#,##0')); ws.getColumn('sh').numFmt = '0.0%';
      const tr = ws.addRow({ c: 'Total', kg: { formula: 'SUM(G2:G' + n + ')' }, g: { formula: 'SUM(H2:H' + n + ')' }, dl: { formula: 'SUM(I2:I' + n + ')' }, t: { formula: 'SUM(J2:J' + n + ')' } }); tr.font = { bold: true };
      const s = wb.addWorksheet('By channel');
      headerRow(s, [{ header: 'Channel', key: 'c', width: 14 }, { header: 'Orders', key: 'n', width: 10 }, { header: 'Sales KES', key: 'v', width: 16 }, { header: 'Share', key: 'p', width: 10 }]);
      ['Shop', 'Trade', 'Export'].forEach((c, i) => s.addRow({ c, n: { formula: 'COUNTIF(Orders!B:B,A' + (i + 2) + ')' }, v: { formula: 'SUMIFS(Orders!J:J,Orders!B:B,A' + (i + 2) + ')' }, p: { formula: 'C' + (i + 2) + '/SUM($C$2:$C$4)' } }));
      s.getColumn('v').numFmt = '#,##0'; s.getColumn('p').numFmt = '0.0%';
    }, 'farmgate-orders.xlsx');
  }


  // ---------- ENQUIRIES ----------
  function enquiries(v) {
    const render = () => {
      const d = db(); const list = d.enquiries;
      const as = d.assessments, bk = d.bookings;
      v.innerHTML = '<div class="ph"><div><h2>Enquiries</h2><p>Trade-account applications from the shop, and site-assessment and people bookings from the grow page. Call back within one working day.</p></div></div>'
        + '<div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><small>New</small><b>' + list.filter((x) => x.status === 'new').length + '</b></div><div class="kpi"><small>Site assessments</small><b>' + as.length + '</b></div><div class="kpi"><small>People bookings</small><b>' + bk.length + '</b><span class="d">' + M(bk.reduce((s, b) => s + (b.value || 0), 0)) + '</span></div><div class="kpi"><small>Trade applications</small><b>' + list.filter((x) => x.kind === 'Trade account').length + '</b></div></div>'
        + '<div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Received</th><th>Type</th><th>Name</th><th>Phone</th><th>Detail</th><th>Status</th><th></th></tr></thead><tbody>' + (list.map((x) => '<tr><td data-l="Received">' + new Date(x.created).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</td><td data-l="Type"><b>' + E(x.kind) + '</b></td><td data-l="Name">' + E(x.name) + (x.contact ? '<span class="sub">' + E(x.contact) + '</span>' : '') + '</td><td data-l="Phone">' + E(x.phone || '') + '</td><td data-l="Detail">' + E(x.detail || '') + '</td><td data-l="Status">' + badge(x.status === 'new' ? 'new' : x.status === 'contacted' ? 'confirmed' : 'delivered', x.status === 'new' ? 'bl' : x.status === 'contacted' ? 'v' : 'g').replace(/>[^<]+</, '>' + cap(x.status) + '<') + '</td><td class="num"><button class="btn s" data-e="contacted" data-id="' + x.id + '">Contacted</button> ' + (x.kind === 'Trade account' ? '<button class="btn s" data-e="convert" data-id="' + x.id + '">Open account</button> ' : '') + '<button class="btn s danger" data-e="del" data-id="' + x.id + '">Delete</button></td></tr>').join('') || '<tr><td colspan="7" class="empty">No enquiries yet. Apply for a trade account in the shop or book a site visit on the grow page to see one arrive.</td></tr>') + '</tbody></table></div></div>';
      v.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => {
        const x = d.enquiries.find((q) => q.id === b.dataset.id); if (!x) return;
        if (b.dataset.e === 'contacted') { x.status = 'contacted'; toast('Marked as contacted'); }
        if (b.dataset.e === 'del') { if (!confirm('Delete this enquiry?')) return; d.enquiries.splice(d.enquiries.indexOf(x), 1); }
        if (b.dataset.e === 'convert') { const c = { id: 'B' + (600 + d.customers.length), type: 'b2b', kind: (x.detail || '').split(',')[0], name: x.name, contact: x.contact, phone: x.phone, area: (x.detail || '').split(',').slice(-1)[0].trim(), terms: 14, tier: 1, since: new Date().toISOString() }; d.customers.unshift(c); x.status = 'converted'; toast(ico('check') + 'Trade account opened for ' + E(x.name) + ' on 14-day terms'); }
        SJ.save(); counts(); render();
      }));
    };
    render();
  }

  // ---------- CUSTOMERS ----------
  let cState = { t: 'all', q: '' };
  function customers(v, p) {
    if (p.get('open')) setTimeout(() => openCustomer(p.get('open')), 60);
    v.innerHTML = '<div class="ph"><div><h2>Customers</h2><p>Households, trade accounts and importers. Sample records are marked and can be deleted.</p></div><div class="btns"><button class="btn" id="c-csv">' + ico('doc') + 'CSV</button><button class="btn pri" id="c-new">' + ico('plus') + 'Add customer</button></div></div><div class="bar"><div class="seg" id="c-t"><button data-t="all">All</button><button data-t="retail">Households</button><button data-t="b2b">Trade</button><button data-t="export">Importers</button></div><div class="search"><svg class="ico" viewBox="0 0 24 24">' + UI.P.search + '</svg><input class="in" id="c-q" placeholder="Search name or phone"></div></div><div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Name</th><th>Type</th><th>Contact</th><th>Area</th><th class="num">Orders</th><th class="num">Lifetime value</th><th>Since</th></tr></thead><tbody id="c-b"></tbody></table></div></div>';
    const render = () => {
      let list = db().customers.filter((c) => cState.t === 'all' || c.type === cState.t);
      if (cState.q) list = list.filter((c) => (c.name + ' ' + (c.phone || '') + ' ' + (c.email || '')).toLowerCase().includes(cState.q));
      $('#c-b').innerHTML = list.map((c) => { const os = db().orders.filter((o) => o.customerId === c.id && o.stage !== 'cancelled'); return '<tr class="click" data-c="' + c.id + '"><td data-l="Name"><b>' + E(c.name) + '</b>' + (c.sample ? ' <span class="b nodot" style="height:18px">sample</span>' : '') + '<span class="sub">' + E(c.contact || c.email || '') + '</span></td><td data-l="Type">' + ({ retail: 'Household', b2b: 'Trade' + (c.kind ? ', ' + E(c.kind).toLowerCase() : ''), export: 'Importer' })[c.type] + (c.tier ? '<span class="sub">Tier ' + c.tier + ', ' + c.terms + ' days</span>' : '') + '</td><td data-l="Contact">' + E(c.phone || c.email || '') + '</td><td data-l="Area">' + E(c.area || c.city || '') + '</td><td data-l="Orders" class="num">' + os.length + '</td><td data-l="Value" class="num">' + M(os.reduce((s, o) => s + o.total, 0)) + '</td><td data-l="Since">' + SJ.fmtDate(c.since, { month: 'short', year: 'numeric' }) + '</td></tr>'; }).join('') || '<tr><td colspan="7" class="empty">No customers match.</td></tr>';
      $$('#c-t button').forEach((b) => b.classList.toggle('on', b.dataset.t === cState.t));
      $$('[data-c]', v).forEach((r) => (r.onclick = () => openCustomer(r.dataset.c)));
    };
    $('#c-t').onclick = (e) => { const b = e.target.closest('button'); if (b) { cState.t = b.dataset.t; render(); } };
    $('#c-q').oninput = (e) => { cState.q = e.target.value.trim().toLowerCase(); render(); };
    $('#c-new').onclick = () => editCustomer(null);
    $('#c-csv').onclick = () => csv([['ID', 'Name', 'Type', 'Phone', 'Email', 'Area', 'Terms (days)']].concat(db().customers.map((c) => [c.id, c.name, c.type, c.phone || '', c.email || '', c.area || c.city || '', c.terms || ''])), 'farmgate-customers.csv');
    OPS.refreshCustomers = render; render();
  }
  function openCustomer(id) {
    const c = db().customers.find((x) => x.id === id); if (!c) return;
    const os = db().orders.filter((o) => o.customerId === c.id);
    const subs = db().subs.filter((s) => s.customerId === c.id);
    const d = drawer('<div><span class="muted mono">' + c.id + '</span><h3>' + E(c.name) + '</h3></div>', '<dl class="kv"><dt>Type</dt><dd>' + ({ retail: 'Household', b2b: 'Trade account', export: 'Importer' })[c.type] + '</dd><dt>Phone</dt><dd>' + E(c.phone || '\u2013') + '</dd><dt>Email</dt><dd>' + E(c.email || '\u2013') + '</dd><dt>Area</dt><dd>' + E(c.area || (c.city ? c.city + ', ' + c.country : '\u2013')) + '</dd>' + (c.contact ? '<dt>Contact person</dt><dd>' + E(c.contact) + '</dd>' : '') + (c.terms ? '<dt>Terms</dt><dd>' + c.terms + ' days, tier ' + c.tier + '</dd>' : '') + '</dl>'
      + (subs.length ? '<div class="card"><div class="hd"><h3>Box subscriptions</h3></div><div class="alist">' + subs.map((s) => '<div class="it"><span class="ic g">' + ico('box') + '</span><span><b>' + SJ.box(s.box).name + ', ' + s.freq + '</b><small>' + s.status + (s.dislikes.length ? ' \u00b7 no ' + s.dislikes.map((x) => SJ.product(x).name.toLowerCase()).join(', ') : '') + '</small></span></div>').join('') + '</div></div>' : '')
      + '<div class="card"><div class="hd"><h3>Orders</h3><span class="muted">' + os.length + '</span></div><div class="alist">' + (os.map((o) => '<a href="#orders?open=' + o.id + '"><span class="mono muted">' + o.id + '</span><span style="flex:1">' + SJ.fmtDate(o.created) + '</span>' + badge(o.stage) + '<b>' + M(o.total) + '</b></a>').join('') || '<div class="empty">No orders yet</div>') + '</div></div>',
      '<button class="btn pri" data-a="edit">Edit</button><button class="btn danger" data-a="del">Delete</button>');
    d.querySelector('.df').onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'edit') editCustomer(c); if (b.dataset.a === 'del') { if (!confirm('Delete ' + c.name + '? Their past orders stay on record.')) return; db().customers.splice(db().customers.indexOf(c), 1); SJ.save(); closeDrawer(); OPS.refreshCustomers && OPS.refreshCustomers(); toast('Customer deleted'); } };
  }
  function editCustomer(c) {
    const isNew = !c; c = c || { type: 'retail' };
    const m = modal(isNew ? 'Add customer' : 'Edit ' + E(c.name), '<form id="cf" class="fg"><div class="f"><label>Name</label><input class="in" name="name" value="' + E(c.name || '') + '" required></div><div class="f"><label>Type</label><select class="in" name="type"><option value="retail">Household</option><option value="b2b">Trade account</option><option value="export">Importer</option></select></div><div class="f"><label>Phone</label><input class="in" name="phone" value="' + E(c.phone || '') + '"></div><div class="f"><label>Email</label><input class="in" name="email" value="' + E(c.email || '') + '"></div><div class="f"><label>Area or city</label><input class="in" name="area" value="' + E(c.area || c.city || '') + '"></div><div class="f"><label>Contact person</label><input class="in" name="contact" value="' + E(c.contact || '') + '"></div><div class="f"><label>Payment terms (days)</label><input class="in" type="number" name="terms" value="' + (c.terms || 0) + '"></div><div class="f"><label>Price tier</label><select class="in" name="tier"><option value="1">Tier 1</option><option value="2">Tier 2 (\u22125%)</option><option value="3">Tier 3 (\u221210%)</option></select></div></form>', '<button class="btn" data-mx>Cancel</button><button class="btn pri" id="cf-s">Save</button>');
    $$('[data-mx]', m).forEach((b) => (b.onclick = closeModal));
    const f = $('#cf'); f.type.value = c.type; f.tier.value = c.tier || 1;
    $('#cf-s').onclick = () => {
      if (!f.name.value.trim()) { f.name.focus(); return; }
      Object.assign(c, { name: f.name.value.trim(), type: f.type.value, phone: f.phone.value, email: f.email.value, area: f.area.value, contact: f.contact.value, terms: +f.terms.value || 0, tier: +f.tier.value });
      if (isNew) { c.id = (c.type === 'b2b' ? 'B' : c.type === 'export' ? 'E' : 'C') + (500 + db().customers.length); c.since = new Date().toISOString(); db().customers.unshift(c); }
      SJ.save(); closeModal(); OPS.refreshCustomers && OPS.refreshCustomers(); toast(ico('check') + 'Saved'); if (!isNew) openCustomer(c.id);
    };
  }

  // ---------- INVOICES ----------
  let iState = { s: 'all' };
  function invoices(v, p) {
    v.innerHTML = '<div class="ph"><div><h2>Invoices</h2><p>Created from orders. Fresh produce is VAT-exempt; invoices carry a KRA eTIMS control number once the integration is live <span class="tag-demo">demo</span>.</p></div><div class="btns"><button class="btn" id="i-xl">' + ico('doc') + 'Excel</button><button class="btn pri" id="i-new">' + ico('plus') + 'Invoice an order</button></div></div><div class="kpis" id="i-k" style="grid-template-columns:repeat(4,1fr)"></div><div class="bar"><div class="seg" id="i-s"><button data-s="all">All</button><button data-s="draft">Draft</button><button data-s="sent">Sent</button><button data-s="overdue">Overdue</button><button data-s="paid">Paid</button></div></div><div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Invoice</th><th>Customer</th><th>Order</th><th>Issued</th><th>Due</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody id="i-b"></tbody></table></div></div>';
    const render = () => {
      const all = db().invoices; const list = all.filter((i) => iState.s === 'all' || invStatus(i) === iState.s);
      const sum = (f) => all.filter(f).reduce((s, i) => s + i.total, 0);
      $('#i-k').innerHTML = '<div class="kpi"><small>Invoiced</small><b>' + M(sum(() => true)) + '</b></div><div class="kpi"><small>Paid</small><b>' + M(sum((i) => i.status === 'paid')) + '</b></div><div class="kpi"><small>Outstanding</small><b>' + M(sum((i) => i.status !== 'paid')) + '</b></div><div class="kpi"><small>Overdue</small><b style="color:var(--red)">' + M(sum((i) => invStatus(i) === 'overdue')) + '</b></div>';
      $('#i-b').innerHTML = list.map((i) => { const s = invStatus(i); return '<tr class="click" data-i="' + i.id + '"><td data-l="Invoice" class="mono">' + i.id + '</td><td data-l="Customer"><b>' + E(i.customer) + '</b><span class="sub">' + CHAN[i.channel] + '</span></td><td data-l="Order" class="mono">' + i.orderId + '</td><td data-l="Issued">' + SJ.fmtDate(i.issued) + '</td><td data-l="Due">' + SJ.fmtDate(i.due) + '</td><td data-l="Amount" class="num">' + M(i.total) + '</td><td data-l="Status">' + badge(s, { paid: 'g', overdue: 'r', sent: 'bl', draft: '' }[s]) + '</td></tr>'; }).join('') || '<tr><td colspan="7" class="empty">No invoices here.</td></tr>';
      $$('#i-s button').forEach((b) => b.classList.toggle('on', b.dataset.s === iState.s));
      $$('[data-i]', v).forEach((r) => (r.onclick = () => openInvoice(r.dataset.i)));
    };
    $('#i-s').onclick = (e) => { const b = e.target.closest('button'); if (b) { iState.s = b.dataset.s; render(); } };
    $('#i-new').onclick = () => {
      const opts = db().orders.filter((o) => !o.invoice && o.stage !== 'cancelled' && o.channel !== 'export');
      const m = modal('Invoice an order', opts.length ? '<div class="f"><label>Order</label><select class="in" id="io">' + opts.map((o) => '<option value="' + o.id + '">' + o.id + ' \u00b7 ' + E(o.customer) + ' \u00b7 ' + M(o.total) + '</option>').join('') + '</select></div>' : '<p class="muted">Every open order already has an invoice.</p>', opts.length ? '<button class="btn" data-mx>Cancel</button><button class="btn pri" id="io-s">Create draft</button>' : '<button class="btn" data-mx>Close</button>');
      $$('[data-mx]', m).forEach((b) => (b.onclick = closeModal));
      $('#io-s') && ($('#io-s').onclick = () => { const o = db().orders.find((x) => x.id === $('#io').value); const inv = makeInvoice(o); inv.status = 'draft'; SJ.save(); closeModal(); render(); openInvoice(inv.id); });
    };
    $('#i-xl').onclick = exportInvoices;
    OPS.refreshInv = render; render();
    if (p.get('open')) setTimeout(() => openInvoice(p.get('open')), 60);
  }
  function invoiceDoc(i) {
    const c = db().customers.find((x) => x.id === i.customerId) || {};
    return '<div class="pdoc">' + docHead('Tax invoice', i.id, 'Issued ' + SJ.fmtDate(i.issued) + '<br>Due ' + SJ.fmtDate(i.due)) + '<div style="display:flex;justify-content:space-between;gap:20px"><p><b>Bill to</b><br>' + E(i.customer) + '<br>' + E(c.area || c.city || '') + '<br>' + E(c.phone || c.email || '') + '</p><div style="text-align:right">' + UI.qrSvg('eTIMS ' + i.etims + ' ' + i.id, 2).replace('<svg', '<svg style="width:84px;height:84px"') + '<div class="mono" style="font-size:.7rem">CU ' + i.etims + ' (demo)</div></div></div><table><thead><tr><th>Description</th><th class="r">Qty</th><th>Unit</th><th class="r">Price</th><th>VAT</th><th class="r">Amount</th></tr></thead><tbody>' + i.lines.map((l) => '<tr><td>' + E(l.name) + '</td><td class="r">' + l.qty + '</td><td>' + E(l.unit || '') + '</td><td class="r">' + M(l.price) + '</td><td>Exempt</td><td class="r">' + M(l.price * l.qty) + '</td></tr>').join('') + (i.delivery ? '<tr><td colspan="5">Delivery</td><td class="r">' + M(i.delivery) + '</td></tr>' : '') + '<tr><td colspan="5"><b>Total due</b></td><td class="r"><b>' + M(i.total) + '</b></td></tr></tbody></table><p style="font-size:.78rem;color:#69736d;margin-top:12px">Fresh vegetables are VAT-exempt. Pay by M-Pesa Paybill (number to be added), account ' + i.id + ', or bank transfer. Terms: ' + (i.terms ? i.terms + ' days' : 'paid on order') + '.</p></div>';
  }
  function openInvoice(id) {
    const i = db().invoices.find((x) => x.id === id); if (!i) return; const s = invStatus(i);
    const d = drawer('<div><span class="mono muted">' + i.id + '</span><h3>' + E(i.customer) + '</h3>' + badge(s, { paid: 'g', overdue: 'r', sent: 'bl', draft: '' }[s]) + '</div>', invoiceDoc(i), (i.status === 'draft' ? '<button class="btn pri" data-a="send">Send by email and WhatsApp</button>' : '') + (i.status !== 'paid' ? '<button class="btn' + (i.status === 'draft' ? '' : ' pri') + '" data-a="paid">Record payment</button>' : '') + '<button class="btn" data-a="print">' + ico('print') + 'Print or PDF</button>');
    d.querySelector('.df').onclick = (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'print') return printHTML(invoiceDoc(i));
      if (b.dataset.a === 'send') { i.status = 'sent'; toast(ico('check') + 'Sent to ' + E(i.customer) + ' (demo)'); }
      if (b.dataset.a === 'paid') { const ref = prompt('M-Pesa or bank reference', 'S' + Math.random().toString(36).slice(2, 10).toUpperCase()); if (ref == null) return; i.status = 'paid'; i.paidRef = ref; i.paidAt = new Date().toISOString(); const o = db().orders.find((x) => x.id === i.orderId); if (o && o.pay) o.pay.status = 'paid'; toast(ico('check') + i.id + ' marked paid'); }
      SJ.save(); OPS.refreshInv && OPS.refreshInv(); counts(); openInvoice(i.id);
    };
  }
  function exportInvoices() {
    const d = db();
    xlsx((wb) => {
      const cs = wb.addWorksheet('Customers');
      headerRow(cs, [{ header: 'Customer', key: 'n', width: 32 }, { header: 'Terms (days)', key: 't', width: 12 }, { header: 'Type', key: 'y', width: 12 }]);
      d.customers.forEach((c) => cs.addRow({ n: c.name, t: c.terms || 0, y: c.type }));
      const ws = wb.addWorksheet('Invoices'); wb.worksheets.reverse && 0;
      headerRow(ws, [{ header: 'Invoice', key: 'id', width: 12 }, { header: 'Customer', key: 'c', width: 32 }, { header: 'Issued', key: 'is', width: 12 }, { header: 'Terms (days)', key: 'tm', width: 12 }, { header: 'Due', key: 'du', width: 12 }, { header: 'Amount KES', key: 'a', width: 14 }, { header: 'Paid KES', key: 'p', width: 14 }, { header: 'Balance KES', key: 'b', width: 14 }, { header: 'Status', key: 's', width: 12 }, { header: 'Days overdue', key: 'od', width: 13 }]);
      const n = d.invoices.length + 1;
      d.invoices.forEach((i, k) => { const r = k + 2; ws.addRow({ id: i.id, c: i.customer, is: new Date(i.issued), tm: { formula: 'IFERROR(VLOOKUP(B' + r + ',Customers!A:B,2,FALSE),0)' }, du: { formula: 'C' + r + '+D' + r }, a: i.total, p: i.status === 'paid' ? i.total : 0, b: { formula: 'F' + r + '-G' + r }, s: { formula: 'IF(H' + r + '=0,"Paid",IF(TODAY()>E' + r + ',"Overdue","Open"))' }, od: { formula: 'IF(I' + r + '="Overdue",TODAY()-E' + r + ',0)' } }); });
      ['is', 'du'].forEach((k) => (ws.getColumn(k).numFmt = 'dd mmm yyyy')); ['a', 'p', 'b'].forEach((k) => (ws.getColumn(k).numFmt = '#,##0'));
      const t = ws.addRow({ c: 'Totals', a: { formula: 'SUM(F2:F' + n + ')' }, p: { formula: 'SUM(G2:G' + n + ')' }, b: { formula: 'SUM(H2:H' + n + ')' } }); t.font = { bold: true };
      const s = wb.addWorksheet('Ageing');
      headerRow(s, [{ header: 'Status', key: 's', width: 14 }, { header: 'Balance KES', key: 'b', width: 16 }, { header: 'Share of invoiced', key: 'p', width: 18 }]);
      ['Open', 'Overdue', 'Paid'].forEach((x, k) => s.addRow({ s: x, b: { formula: x === 'Paid' ? 'SUMIFS(Invoices!G:G,Invoices!I:I,A' + (k + 2) + ')' : 'SUMIFS(Invoices!H:H,Invoices!I:I,A' + (k + 2) + ')' }, p: { formula: 'B' + (k + 2) + '/Invoices!F' + (n + 1) } }));
      s.getColumn('b').numFmt = '#,##0'; s.getColumn('p').numFmt = '0.0%';
    }, 'farmgate-invoices.xlsx');
  }

  // ---------- SETTINGS ----------
  function settings(v) {
    const d = db(); const c = d.config; const R = L.merge(L.DEFAULT_RATES, d.rateOverrides);
    const num = (k, val, label, step) => '<div class="f"><label>' + label + '</label><input class="in" type="number" step="' + (step || 'any') + '" data-r="' + k + '" value="' + val + '"></div>';
    v.innerHTML = '<div class="ph"><div><h2>Settings</h2><p>Business details, exchange rates and the logistics rate card. Changes apply across the shop and the back office.</p></div></div>'
      + '<div class="cols c2e"><div class="card"><div class="hd"><h3>Business</h3></div><div class="bd"><form class="fg" id="s-biz"><div class="f"><label>Trading name</label><input class="in" name="brand" value="' + E(c.brand) + '"></div><div class="f"><label>Phone (call and WhatsApp)</label><input class="in" name="phone" value="' + E(c.phone) + '"></div><div class="f"><label>Email</label><input class="in" name="email" value="' + E(c.email) + '"></div><div class="f"><label>Collection point</label><input class="in" name="collection" value="' + E(c.collection) + '"></div><div class="f full"><label>Farm location, as shown publicly</label><input class="in" name="farmLocation" value="' + E(c.farmLocation) + '"><small class="muted">Left unconfirmed on purpose until the owner signs it off.</small></div><div class="f"><label>Farm latitude (map)</label><input class="in" name="lat" type="number" step="0.0001" value="' + (c.lat || L.HUBS.farm.lat) + '"></div><div class="f"><label>Farm longitude (map)</label><input class="in" name="lng" type="number" step="0.0001" value="' + (c.lng || L.HUBS.farm.lng) + '"></div><div class="full"><button class="btn pri">Save business details</button></div></form></div></div>'
      + '<div class="card"><div class="hd"><h3>Exchange rates</h3><span class="muted">KES per unit, demo values</span></div><div class="bd"><form class="fg" id="s-fx">' + ['USD', 'EUR', 'AED', 'GBP'].map((k) => '<div class="f"><label>' + k + '</label><input class="in" type="number" step="0.01" name="' + k + '" value="' + d.fx[k] + '"></div>').join('') + '<div class="full"><button class="btn pri">Save rates</button></div></form></div></div></div>'
      + '<div class="card" style="margin-top:16px"><div class="hd"><h3>Logistics rate card</h3><div class="btns"><button class="btn s" id="s-def">Restore defaults</button></div></div><div class="bd"><p class="muted" style="margin-top:0">Indicative rates from published sources and our estimates; see the research notes. Update them from your forwarder\u2019s latest quotes.</p><form id="s-rates"><div class="fg3">'
      + num('airUSDPerKg.europe', R.airUSDPerKg.europe, 'Air to Europe, US$ per kg') + num('airUSDPerKg.gulf', R.airUSDPerKg.gulf, 'Air to the Gulf, US$ per kg') + num('airUSDPerKg.asia', R.airUSDPerKg.asia, 'Air to Asia, US$ per kg')
      + num('seaUSDPer40ft.europe', R.seaUSDPer40ft.europe, 'Sea reefer to Europe, US$ per 40 ft') + num('seaUSDPer40ft.gulf', R.seaUSDPer40ft.gulf, 'Sea reefer to the Gulf, US$ per 40 ft') + num('seaUSDPer40ft.asia', R.seaUSDPer40ft.asia, 'Sea reefer to Asia, US$ per 40 ft')
      + num('seaDays.europe', R.seaDays.europe, 'Sea days to Europe (via Suez)', 1) + num('seaDays.gulf', R.seaDays.gulf, 'Sea days to the Gulf', 1) + num('seaDays.asia', R.seaDays.asia, 'Sea days to Asia', 1)
      + num('reeferTruckBaseKES', R.reeferTruckBaseKES, 'Reefer truck, KES per trip') + num('reeferTruckPerKmKES', R.reeferTruckPerKmKES, 'Reefer truck, KES per km') + num('vanBaseKES', R.vanBaseKES, 'Van, KES per trip')
      + num('vanPerKmKES', R.vanPerKmKES, 'Van, KES per km') + num('roadToMombasaKESPer40ft', R.roadToMombasaKESPer40ft, 'Road to Mombasa, KES per 40 ft') + num('sgrToMombasaKESPer40ft', R.sgrToMombasaKESPer40ft, 'SGR to Mombasa, KES per 40 ft')
      + num('farmToNairobiKm', R.farmToNairobiKm, 'Farm to Nairobi, km', 1) + num('farmToMombasaKm', R.farmToMombasaKm, 'Farm to Mombasa, km', 1) + num('buyerShelfDays', R.buyerShelfDays, 'Shelf life the buyer needs on arrival, days', 1)
      + '</div><label style="display:flex;gap:8px;align-items:center;margin:14px 0"><input type="checkbox" data-r="reroutingActive"' + (R.reroutingActive ? ' checked' : '') + '> Vessels to Europe are rerouting round the Cape (adds ' + R.seaReroutingDays + ' days)</label><button class="btn pri">Save rate card</button></form></div></div>'
      + '<div class="card" style="margin-top:16px"><div class="hd"><h3>Demo data</h3></div><div class="bd btns"><button class="btn" id="s-json">' + ico('doc') + 'Export all data (JSON)</button><button class="btn" id="s-tour">' + ico('help') + 'Restart the guided tour</button><button class="btn danger" id="s-reset">' + ico('refresh') + 'Reset demo data</button></div></div>';
    $('#s-biz').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); ['brand', 'phone', 'email', 'collection', 'farmLocation'].forEach((k) => (c[k] = f.get(k))); c.lat = +f.get('lat'); c.lng = +f.get('lng'); SJ.save(); toast(ico('check') + 'Business details saved'); shell(); route(); };
    $('#s-fx').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); ['USD', 'EUR', 'AED', 'GBP'].forEach((k) => (d.fx[k] = +f.get(k) || d.fx[k])); d.rateOverrides.fx = Object.assign({}, d.rateOverrides.fx || {}, { USD: d.fx.USD, EUR: d.fx.EUR, AED: d.fx.AED, GBP: d.fx.GBP }); SJ.save(); toast(ico('check') + 'Exchange rates saved'); };
    $('#s-rates').onsubmit = (e) => {
      e.preventDefault(); const o = d.rateOverrides;
      $$('[data-r]', e.target).forEach((i) => { const k = i.dataset.r; const val = i.type === 'checkbox' ? i.checked : +i.value; if (k.includes('.')) { const [a, b] = k.split('.'); o[a] = Object.assign({}, L.DEFAULT_RATES[a], o[a] || {}, { [b]: val }); } else o[k] = val; });
      SJ.save(); toast(ico('check') + 'Rate card saved. The analyser uses it from now.');
    };
    $('#s-def').onclick = () => { if (!confirm('Restore the default rate card?')) return; d.rateOverrides = { fx: d.rateOverrides.fx }; SJ.save(); route(); toast('Defaults restored'); };
    $('#s-json').onclick = () => download(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), 'farmgate-data.json');
    $('#s-tour').onclick = () => { localStorage.removeItem('sj.tour.ops'); location.hash = '#dashboard'; setTimeout(tour, 300); };
    $('#s-reset').onclick = () => { if (!confirm('Reset all demo data? Orders, customers, invoices, shipments and settings go back to the sample set.')) return; SJ.reset(); ensureSeed(); toast('Demo data reset'); shell(); route(); };
  }

  function tour() {
    UI.tour([
      { t: 'Pentarch FarmGate back office', b: 'This runs the farm behind the shop: orders, harvest, packhouse, cold room, invoices, export papers and logistics. It is a working demo with sample data saved in this browser.' },
      { el: '#nav', t: 'Everything in one menu', b: 'Sales, the farm floor and logistics sit in separate groups. Badges show what needs action.' },
      { el: '.kpis', t: 'The day at a glance', b: 'Sales by channel, export pipeline, today\u2019s deliveries, cold-room stock and unpaid invoices.' },
      { el: '[data-r=analyser]', t: 'Logistics analyser', b: 'Compare van, reefer truck, air, sea reefer and combined routes on cost per kg, transit time, cold-chain risk, shelf life on arrival and CO2. Dispatch the best one in a click.' },
      { el: '[data-r=dispatch]', t: 'Dispatch and tracking', b: 'Delivery rounds on a live map, with proof of delivery, and export shipments tracked leg by leg with temperature logs.' },
      { el: '[data-r=docs]', t: 'Export documents', b: 'Phytosanitary certificate, certificate of origin, packing list and airway bill or bill of lading, tracked per shipment with printable templates.' },
      { el: '[data-r=settings]', t: 'Your rates, your data', b: 'Edit the freight rate card and exchange rates, export everything, or reset the demo. Restart this tour from the help button.' },
    ], 'sj.tour.ops');
  }

  window.OPS = { $, $$, ico, E, M, DAY, db, today0, sameDay, STAGES, badge, cap, CHAN, toast, drawer, closeDrawer, modal, closeModal, printHTML, download, csv, xlsx, headerRow, docHead, kgOfLine, orderKg, orderDate, daysLeft, ROOMS, roomTemps, progress, spark, makeShipment, makeInvoice, invStatus, counts, route, openOrder, openCustomer, newOrder,
    mods: { dashboard, orders, enquiries, customers, invoices, settings },
    start() { if (localStorage.getItem('fg.theme') === 'dark') document.documentElement.dataset.theme = 'dark'; SJ.load(); ensureSeed(); shell(); window.addEventListener('hashchange', route); route(); if (!localStorage.getItem('sj.tour.ops')) setTimeout(tour, 900); } };
})();
