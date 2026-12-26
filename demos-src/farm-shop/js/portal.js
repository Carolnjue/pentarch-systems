/* Buyer portal for overseas importers: orders, shipment milestones, temperature log, documents and claims.
   Pentarch FarmGate, by Pentarch Systems. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const ico = (n) => UI.ico(n); const E = (s) => SJ.esc(s);
  const FL = window.FarmLogistics;
  const SKEY = 'sj.buyer';
  const STAGES = ['enquiry', 'quoted', 'confirmed', 'documents', 'shipped', 'delivered'];
  const LBL = { enquiry: 'Enquiry', quoted: 'Quoted', confirmed: 'Confirmed', documents: 'Papers', shipped: 'In transit', delivered: 'Delivered' };
  let tab = (location.hash.slice(1) || 'orders'); let timers = [];
  const db = () => SJ.db;
  const session = () => { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } };
  const buyer = () => { const s = session(); return s ? db().customers.find((c) => c.id === s.customerId) : null; };
  const myOrders = (c) => db().orders.filter((o) => o.channel === 'export' && (o.customerId === c.id || (o.email && c.email && o.email.toLowerCase() === c.email.toLowerCase()))).sort((a, b) => new Date(b.created) - new Date(a.created));
  const shp = (o) => (o.shipment ? db().shipments.find((s) => s.id === o.shipment) : null);
  const inCur = (o, usd) => SJ.money(usd * db().fx.USD / db().fx[o.currency || 'USD'], o.currency || 'USD');
  const tz = (iso) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function signIn(email, ref) {
    ref = String(ref || '').trim().toUpperCase(); email = String(email || '').trim().toLowerCase();
    const o = db().orders.find((x) => x.channel === 'export' && (x.id.toUpperCase() === ref || String(x.proforma || '').toUpperCase() === ref));
    if (!o) return 'We could not find that order or pro-forma number. It looks like SJX-101 or PF-2026-0091.';
    const c = db().customers.find((x) => x.id === o.customerId) || {};
    const ok = [c.email, o.email].filter(Boolean).some((e) => e.toLowerCase() === email);
    if (!ok) return 'That email address is not the one on this order. Use the address the pro-forma was sent to.';
    let cust = c.id ? c : null;
    if (!cust) { cust = { id: 'E' + (400 + db().customers.length), type: 'export', name: o.customer, contact: o.contact, email: o.email, city: o.area, since: new Date().toISOString() }; db().customers.push(cust); o.customerId = cust.id; SJ.save(); }
    localStorage.setItem(SKEY, JSON.stringify({ customerId: cust.id, at: new Date().toISOString() })); return null;
  }

  function render() {
    timers.forEach(clearInterval); timers = [];
    const c = buyer(); const root = $('#portal');
    if (!c) return renderSignIn(root);
    const list = myOrders(c);
    $('#portal-hero-title').textContent = c.name;
    $('#portal-hero-sub').textContent = (c.contact ? c.contact + ' \u00b7 ' : '') + (c.city ? c.city + ', ' + (c.country || '') : '') + ' \u00b7 ' + list.length + ' order' + (list.length === 1 ? '' : 's');
    $('#portal-hero-actions').innerHTML = '<a class="btn btn-light btn-s" href="export.html?reorder=' + (list[0] ? list[0].id : '') + '#quote">' + ico('plus') + 'New pro-forma</a><button class="btn btn-line-light btn-s" id="signout">Sign out</button>';
    $('#signout').onclick = () => { localStorage.removeItem(SKEY); render(); };
    const tabs = [['orders', 'Orders'], ['tracking', 'Shipment tracking'], ['documents', 'Documents'], ['claims', 'Quality claims']];
    root.innerHTML = '<div class="ptabs" role="tablist">' + tabs.map(([k, t]) => '<button role="tab" data-tab="' + k + '" aria-selected="' + (k === tab) + '" class="' + (k === tab ? 'on' : '') + '">' + t + '</button>').join('') + '</div><div id="ptab"></div>';
    $$('.ptabs button', root).forEach((b) => (b.onclick = () => { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); render(); }));
    ({ orders, tracking, documents, claims })[tab in { orders: 1, tracking: 1, documents: 1, claims: 1 } ? tab : 'orders'](c, list, $('#ptab'));
  }

  function renderSignIn(root) {
    $('#portal-hero-title').textContent = 'Buyer portal';
    $('#portal-hero-sub').textContent = 'Track your shipments, see the temperature log and download every document for your customs broker.';
    $('#portal-hero-actions').innerHTML = '';
    const demo = db().orders.filter((o) => o.channel === 'export' && o.sample).reduce((a, o) => { if (!a.find((x) => x.customerId === o.customerId)) a.push(o); return a; }, []).map((o) => { const c = db().customers.find((x) => x.id === o.customerId) || {}; const lead = myOrders(c).find((x) => x.stage === 'shipped') || myOrders(c).find((x) => x.stage === 'quoted') || o; return { c, o: lead, note: lead.stage === 'shipped' ? 'shipment in the air' : lead.stage === 'quoted' ? 'quote waiting for approval' : 'papers in progress' }; });
    root.innerHTML = '<div class="two-col portal-in"><form class="panel" id="si"><span class="kicker">Sign in</span><h3>Your orders, in one place</h3><p class="muted">Use the email address on your pro-forma and any order or pro-forma number. In the live portal we send you a one-time code by email as well.</p><div class="form-grid"><div class="field full"><label for="si-email">Email</label><input class="input" id="si-email" type="email" autocomplete="email" required></div><div class="field full"><label for="si-ref">Order or pro-forma number</label><input class="input mono" id="si-ref" placeholder="SJX-101" required></div></div><p class="si-err" id="si-err" role="alert"></p><button class="btn btn-primary">Sign in</button></form>'
      + '<div class="panel"><span class="kicker">Demo buyers</span><h3>Try it as one of these importers</h3><div class="demo-buyers">' + demo.map((d) => '<button type="button" class="demo-b" data-e="' + E(d.c.email) + '" data-r="' + d.o.id + '"><b>' + E(d.c.name) + '</b><small>' + E(d.c.city + ', ' + d.c.country) + ' \u00b7 ' + d.o.id + ', ' + d.note + '</small>' + ico('arrow') + '</button>').join('') + '</div><p class="muted" style="font-size:.84rem;margin-top:14px">Sample importers with sample orders. A new importer gets access with the first pro-forma sent from the export page.</p></div></div>';
    $('#si').onsubmit = (e) => { e.preventDefault(); const err = signIn($('#si-email').value, $('#si-ref').value); $('#si-err').textContent = err || ''; if (!err) { tab = 'orders'; render(); window.scrollTo({ top: 0 }); } };
    $$('.demo-b').forEach((b) => (b.onclick = () => { $('#si-email').value = b.dataset.e; $('#si-ref').value = b.dataset.r; $('#si').requestSubmit(); }));
  }

  function stepper(o) {
    const i = o.stage === 'delivered' ? STAGES.length : STAGES.indexOf(o.stage);
    return '<ol class="pstep" aria-label="Order progress">' + STAGES.map((s, k) => '<li class="' + (k < i ? 'done' : k === i ? 'now' : '') + '"><i>' + (k < i ? ico('check') : k + 1) + '</i><span>' + LBL[s] + '</span></li>').join('') + '</ol>';
  }
  function orders(c, list, el) {
    if (!list.length) { el.innerHTML = '<div class="panel empty"><p>No orders yet.</p><a class="btn btn-primary" href="export.html#quote">Build a pro-forma</a></div>'; return; }
    el.innerHTML = list.map((o) => {
      const s = shp(o); const w = s ? XD.where(s) : null; const kg = o.lines.reduce((a, l) => a + l.qty, 0);
      const act = o.stage === 'quoted' ? '<button class="btn btn-primary btn-s" data-accept="' + o.id + '">' + ico('check') + 'Accept this quote</button>'
        : o.stage === 'enquiry' ? '<span class="pill">' + ico('clock') + 'We are pricing this. Reply within one working day.</span>' : '';
      return '<article class="porder"><div class="po-h"><div><span class="mono muted">' + o.id + (o.proforma ? ' \u00b7 ' + o.proforma : '') + '</span><h3>' + o.lines.map((l) => E(l.name)).join(', ') + '</h3><span class="muted">' + kg.toLocaleString('en-GB') + ' kg \u00b7 ' + o.incoterm + ' ' + E((FL.DESTS[o.dest] || {}).name || o.area) + ' \u00b7 needed by ' + SJ.fmtDate(o.ship.by) + '</span></div><div class="po-t"><b>' + inCur(o, o.totalUSD || o.subtotalUSD) + '</b><small class="muted">' + E(o.pay ? o.pay.status : '') + '</small></div></div>' + stepper(o)
        + (s && !w.done ? '<div class="po-live">' + ico(w.leg.mode === 'air' ? 'plane' : w.leg.mode === 'sea' ? 'ship' : 'truck') + '<span><b>' + (XD.milestones(s).filter((m) => m.done).slice(-1)[0] || {}).label + '</b><small>ETA ' + tz(XD.eta(s)) + ' (Nairobi time)</small></span><div class="meter"><i style="width:' + w.pct + '%"></i></div></div>' : '')
        + '<div class="po-a">' + act + (s ? '<button class="btn btn-ghost btn-s" data-track="' + o.id + '">' + ico('pin') + 'Track shipment</button>' : '') + '<button class="btn btn-ghost btn-s" data-docs="' + o.id + '">' + ico('doc') + 'Documents</button><a class="btn btn-ghost btn-s" href="export.html?reorder=' + o.id + '#quote">' + ico('refresh') + 'Order again</a></div></article>';
    }).join('');
    el.onclick = (e) => {
      const a = e.target.closest('[data-accept]'), t = e.target.closest('[data-track]'), d = e.target.closest('[data-docs]');
      if (a) { const o = db().orders.find((x) => x.id === a.dataset.accept); o.stage = 'confirmed'; o.pay.status = 'advance due'; o.acceptedAt = new Date().toISOString(); db().docs[o.id] = Object.assign({ licence: true, phi: true }, db().docs[o.id] || {}); SJ.save();
        UI.modal('<span class="kicker">Quote accepted</span><h3>' + o.id + ' is confirmed</h3><p class="muted">Thank you. Please pay the 50% advance of <b>' + inCur(o, (o.totalUSD || o.subtotalUSD) / 2) + '</b> so we can book space. The balance is due against copies of the shipping documents. Bank details are on the commercial invoice; a letter of credit works too.</p><p class="muted">We start harvest planning for your order today and post every step here.</p><button class="btn btn-primary" data-mclose>Close</button>'); render(); }
      if (t) { tab = 'tracking'; history.replaceState(null, '', '#tracking'); render(); setTimeout(() => { const sel = $('#trk-o'); if (sel) { sel.value = t.dataset.track; sel.dispatchEvent(new Event('change')); } }, 30); }
      if (d) { tab = 'documents'; history.replaceState(null, '', '#documents'); render(); setTimeout(() => { const r = $('[data-doc-order="' + d.dataset.docs + '"]'); if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); }
    };
  }

  function tracking(c, list, el) {
    const withS = list.filter(shp);
    if (!withS.length) { el.innerHTML = '<div class="panel empty"><p>Nothing has shipped yet. Tracking appears here as soon as your order leaves the farm.</p></div>'; return; }
    const pick = withS.find((o) => o.stage === 'shipped') || withS[0];
    el.innerHTML = '<div class="trk-bar"><label for="trk-o" class="muted">Shipment</label><select class="input" id="trk-o">' + withS.map((o) => '<option value="' + o.id + '"' + (o === pick ? ' selected' : '') + '>' + o.id + ' \u00b7 ' + shp(o).label + ' to ' + E(shp(o).destName) + ' \u00b7 ' + LBL[o.stage] + '</option>').join('') + '</select></div><div id="trk"></div>';
    const draw = () => {
      timers.forEach(clearInterval); timers = [];
      const o = db().orders.find((x) => x.id === $('#trk-o').value); const s = shp(o); const ms = XD.milestones(s); const w = XD.where(s); const t = XD.temps(s);
      $('#trk').innerHTML = '<div class="trk-grid"><div><div class="pmap" id="pmap"></div><div class="panel" style="margin-top:16px"><div class="trk-h"><h3>Temperature log</h3><span class="tag-demo">demo logger</span></div>' + (t.stats ? XD.tempSVG(t) + '<div class="tstats"><div><small>Band</small><b>' + t.g.label + '</b></div><div><small>Min / max</small><b>' + t.stats.min.toFixed(1) + ' / ' + t.stats.max.toFixed(1) + ' \u00b0C</b></div><div><small>Mean</small><b>' + t.stats.mean.toFixed(1) + ' \u00b0C</b></div><div><small>Outside band</small><b class="' + (t.stats.outCount ? 'warn' : '') + '">' + (t.stats.outCount ? t.stats.outMinutes + ' min' : 'None') + '</b></div></div>' + (t.stats.outCount ? '<p class="muted" style="font-size:.84rem">Short rises above the band are on uncooled steps such as the ramp and tarmac. They are logged honestly so your QA team can judge them; core temperature of pre-cooled produce rises far less than air temperature.</p>' : '') + '<div class="po-a"><button class="btn btn-ghost btn-s" id="t-pdf">' + ico('doc') + 'Temperature report (PDF)</button><button class="btn btn-ghost btn-s" id="t-csv">' + ico('doc') + 'Raw readings (CSV)</button></div>' : '<p class="muted">The logger starts when the shipment leaves the farm.</p>') + '</div></div>'
        + '<div><div class="panel"><span class="mono muted">' + s.id + ' \u00b7 ' + o.id + '</span><h3 style="margin:4px 0">' + s.label + ' to ' + E(s.destName) + '</h3><span class="muted">' + s.kg.toLocaleString('en-GB') + ' kg \u00b7 ' + s.units + '</span><div class="eta"><small>' + (w.done ? 'Delivered' : 'Estimated delivery') + '</small><b>' + tz(XD.eta(s)) + '</b><small>Nairobi time (EAT)</small></div><div class="meter"><i style="width:' + w.pct + '%"></i></div></div>'
        + '<div class="panel" style="margin-top:16px"><h3>Where it is</h3>' + (function () { const sg = XD.stage(s); return '<ol class="pstg">' + sg.steps.map((x, i) => '<li class="' + (i < sg.i || sg.done ? 'done' : i === sg.i ? 'now' : '') + '"><i>' + (i < sg.i || sg.done ? ico('check') : i + 1) + '</i><b>' + E(x.label) + '</b><small>' + E(x.note) + '</small></li>').join('') + '</ol>'; })() + (s.booking ? '<p class="muted" style="margin:10px 0 0;font-size:.84rem">Booked with ' + E(s.booking.carrier) + ', ref <span class="mono">' + s.booking.ref + '</span> <span class="tag-demo">demo</span></p>' : '') + '</div>'
        + '<div class="panel" style="margin-top:16px"><h3>Updates for you</h3><ul class="pfeed">' + XD.feed(s).slice(0, 6).map((u) => '<li class="' + u.kind + '"><time>' + tz(u.at) + '</time>' + E(u.text) + '</li>').join('') + '</ul><p class="muted" style="margin:8px 0 0;font-size:.8rem">Every milestone below and every alert is emailed to ' + E(o.email || 'your contact address') + ' as it happens, in the live system.</p></div>'
        + '<div class="panel" style="margin-top:16px"><h3>Milestones</h3><ol class="timeline ms">' + ms.map((m) => '<li class="' + (m.done ? 'done' : m.next ? 'next' : '') + '"><span class="dot">' + ico(m.done ? 'check' : 'clock') + '</span><h4>' + E(m.label) + '</h4><time>' + tz(m.at) + (m.done ? '' : ' (planned)') + '</time>' + (m.where || m.note ? '<p>' + E([m.where, m.note].filter(Boolean).join(' \u00b7 ')) + '</p>' : '') + '</li>').join('') + '</ol></div></div></div>';
      if ($('#t-pdf')) { $('#t-pdf').onclick = () => XD.download('temp', o).then(() => UI.toast(ico('check') + 'Temperature report downloaded')); $('#t-csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([XD.tempCSV(s)], { type: 'text/csv' })); a.download = 'temperature-' + s.id + '.csv'; a.click(); }; }
      mapIt(s);
    };
    $('#trk-o').onchange = draw; draw();
  }
  function mapIt(s) {
    const el = $('#pmap'); if (!window.L || !el) return;
    const m = window.L.map(el, { worldCopyJump: true, scrollWheelZoom: false });
    let fails = 0; const tl = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '\u00a9 OpenStreetMap contributors' });
    tl.on('tileerror', () => { if (++fails === 4) el.classList.add('offline'); }); tl.addTo(m);
    const all = [];
    s.legs.forEach((l) => { const pts = XD.legPath(l, s); if (pts.length < 2) return; all.push(...pts); window.L.polyline(pts, { color: l.mode === 'air' ? '#1f5fae' : l.mode === 'sea' ? '#0f7d8c' : '#1f4a2c', weight: 3, dashArray: l.mode === 'air' ? '6 6' : null }).addTo(m); });
    const d = FL.DESTS[s.dest]; const ic = (cls, html) => window.L.divIcon({ className: cls, html, iconSize: [34, 34], iconAnchor: [17, 17] });
    window.L.marker(XD.farmLL(), { icon: ic('pm-farm', UI.ico('leaf')), title: 'Farm packhouse', keyboard: false }).bindTooltip('Farm packhouse').addTo(m);
    window.L.marker([d.lat, d.lng], { icon: ic('pm-dest', UI.ico('pin')), title: d.name, keyboard: false }).bindTooltip(d.name).addTo(m);
    if (all.length) m.fitBounds(window.L.latLngBounds(all).pad(0.1));
    let mk = null; const tick = () => { const w = XD.where(s); if (mk) m.removeLayer(mk); mk = window.L.marker(w.pos, { title: 'Shipment now', keyboard: false, icon: ic('pm-now', UI.ico(w.leg.mode === 'air' ? 'plane' : w.leg.mode === 'sea' ? 'ship' : 'truck')), zIndexOffset: 1000 }).bindTooltip(w.done ? 'Delivered' : 'Now').addTo(m); };
    tick(); timers.push(setInterval(tick, 5000));
  }

  function documents(c, list, el) {
    el.innerHTML = '<p class="po-cert"><b>GLOBALG.A.P.</b> Not certified yet. The farm is preparing for its first audit, so we supply buyers who accept non-certified produce. Every lot comes with its spray record and a residue test.</p><p class="muted" style="margin:0 0 16px">PDFs your customs broker and QA team need. Each document appears as soon as it is issued; until then you can see what it is waiting for.</p>' + list.map((o) => '<div class="panel pdocs" data-doc-order="' + o.id + '"><div class="trk-h"><h3>' + o.id + ' \u00b7 ' + E((FL.DESTS[o.dest] || {}).name || o.area) + '</h3><span class="pill">' + LBL[o.stage] + '</span></div><table class="table stack"><tbody>' + XD.docList(o).map((d) => '<tr><td class="c-img"><span class="doc-ic ' + (d.ok ? 'ok' : '') + '">' + ico(d.ok ? 'doc' : 'clock') + '</span></td><td><b>' + d.name + '</b><br><small class="muted">' + (d.ok ? 'Ready' : E(d.why)) + '</small></td><td class="num">' + (d.ok ? '<button class="btn btn-ghost btn-s" data-dl="' + d.id + '" data-o="' + o.id + '">' + ico('doc') + 'PDF</button>' : '<span class="muted">In preparation</span>') + '</td></tr>').join('') + '</tbody></table>' + (XD.docList(o).filter((d) => d.ok).length > 1 ? '<button class="btn btn-ghost btn-s" data-all="' + o.id + '" style="margin-top:12px">Download all ready documents</button>' : '') + '</div>').join('');
    el.onclick = (e) => {
      const b = e.target.closest('[data-dl]'); const all = e.target.closest('[data-all]');
      if (b) { const o = db().orders.find((x) => x.id === b.dataset.o); b.disabled = true; XD.download(b.dataset.dl, o).then((n) => UI.toast(ico('check') + 'Downloaded ' + n)).finally(() => { b.disabled = false; }); }
      if (all) { const o = db().orders.find((x) => x.id === all.dataset.all); XD.ensureLibs().then(() => { XD.docList(o).filter((d) => d.ok).forEach((d, i) => setTimeout(() => XD.download(d.id, o), i * 350)); UI.toast(ico('check') + 'Downloading the ready documents'); }); }
    };
  }

  function claims(c, list, el) {
    const mine = db().enquiries.filter((q) => q.kind === 'Quality claim' && q.customerId === c.id);
    el.innerHTML = '<div class="two-col"><form class="panel" id="cl"><span class="kicker">Arrival problem</span><h3>Tell us within 24 hours of arrival</h3><p class="muted">Send what you saw on arrival. We check the batch record, logger data and photos, and reply within one working day.</p><div class="form-grid"><div class="field"><label>Order</label><select class="input" name="o">' + list.filter((o) => ['shipped', 'delivered'].includes(o.stage)).map((o) => '<option>' + o.id + '</option>').join('') + '</select></div><div class="field"><label>Problem</label><select class="input" name="t"><option>Temperature or chilling damage</option><option>Short weight or missing cartons</option><option>Quality below spec</option><option>Documents incorrect</option><option>Late arrival</option></select></div><div class="field"><label>kg affected</label><input class="input" type="number" name="kg" min="0" value="0"></div><div class="field"><label>Batch code on the carton</label><input class="input mono" name="b" placeholder="SJ-"></div><div class="field full"><label>What you found</label><textarea class="input" name="n" required placeholder="Pulp temperature on arrival, photos taken, cartons affected"></textarea></div></div><button class="btn btn-primary" style="margin-top:14px">Send claim</button></form>'
      + '<div class="panel"><h3>Your claims</h3>' + (mine.length ? '<ul class="clist">' + mine.map((q) => '<li><b>' + E(q.detail.split(' \u00b7 ')[0]) + '</b><small class="muted">' + SJ.fmtDate(q.created) + ' \u00b7 ' + E(q.status) + '</small><span>' + E(q.detail) + '</span></li>').join('') + '</ul>' : '<p class="muted">No claims. Every shipment carries a logger and batch codes, so we can settle claims quickly when they happen.</p>') + '</div></div>';
    $('#cl').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); if (!f.get('o')) { UI.toast('Claims open once an order has shipped'); return; } db().enquiries.unshift({ id: 'CLM-' + Date.now().toString(36).toUpperCase(), kind: 'Quality claim', customerId: c.id, name: c.name, contact: c.contact, phone: c.email, detail: f.get('o') + ' \u00b7 ' + f.get('t') + ' \u00b7 ' + f.get('kg') + ' kg \u00b7 ' + (f.get('b') || 'no batch') + ' \u00b7 ' + f.get('n'), created: new Date().toISOString(), status: 'new' }); SJ.save(); UI.toast(ico('check') + 'Claim sent. We reply within one working day.'); render(); };
  }

  render();
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== tab) { tab = h; render(); } });
})();
