/* Pentarch FarmGate: farm and logistics modules. By Pentarch Systems. */
(function () {
  'use strict';
  const O = window.OPS; const FL = window.FarmLogistics;
  const { $, $$, ico, E, M, DAY, db, today0, sameDay, badge, cap, toast, drawer, closeDrawer, modal, closeModal, printHTML, xlsx, headerRow, docHead, kgOfLine, orderKg, daysLeft, ROOMS, roomTemps, progress, spark } = O;
  let timers = [];
  window.addEventListener('hashchange', () => { timers.forEach(clearInterval); timers = []; });

  // ---------- demand ----------
  function demandFor(date) {
    const out = {}; const add = (id, kg) => { out[id] = (out[id] || 0) + kg; };
    db().orders.filter((o) => o.channel !== 'export' && o.stage !== 'cancelled' && o.slot && sameDay(o.slot.date, date)).forEach((o) => o.lines.forEach((l) => {
      const b = SJ.box(l.id); if (b) b.items.forEach((it) => add(it, b.kg / b.items.length * l.qty)); else if (SJ.product(l.id)) add(l.id, kgOfLine(l));
    }));
    const dt = new Date(date);
    db().subs.filter((s) => s.status === 'active' && s.day === dt.getDay() && !s.skip.some((x) => sameDay(x, dt))).forEach((s) => { const b = SJ.box(s.box); b.items.filter((i) => !s.dislikes.includes(i)).forEach((it) => add(it, b.kg / b.items.length)); });
    return out;
  }
  function plannedFor(date, pid) { return db().harvest.filter((h) => h.product === pid && sameDay(h.date, date)).reduce((s, h) => s + h.kg, 0); }

  // ---------- HARVEST PLAN ----------
  function harvest(v) {
    const days = Array.from({ length: 7 }, (_, i) => new Date(today0().getTime() + i * DAY));
    const dem = days.map(demandFor);
    let short = 0;
    const rows = SJ.PRODUCTS.map((p) => '<tr><td data-l="Crop"><b>' + p.name + '</b><span class="sub">' + E(p.grown) + '</span></td>' + days.map((d, i) => {
      const pl = plannedFor(d, p.id); const de = Math.round(dem[i][p.id] || 0); const gap = pl - de; if (gap < 0) short++;
      return '<td data-l="' + SJ.fmtDay(d) + '" class="num" style="' + (gap < 0 ? 'background:var(--red-soft)' : de ? 'background:var(--pri-soft)' : '') + '"><input class="t-input" style="width:64px" data-p="' + p.id + '" data-d="' + d.toISOString() + '" value="' + pl + '" aria-label="Planned kg"><span class="sub">' + (de ? 'need ' + de : '\u2013') + (gap < 0 ? ' \u00b7 short ' + (-gap) : '') + '</span></td>';
    }).join('') + '</tr>').join('');
    v.innerHTML = '<div class="ph"><div><h2>Harvest plan against orders</h2><p>Planned cut (kg) for the next seven days against confirmed orders and active box subscriptions. Red cells are short: raise the cut, swap the crop in boxes or buy in from a partner grower.</p></div><div class="btns"><a class="btn" href="#packhouse">' + ico('box') + 'Pick lists</a></div></div>'
      + '<div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><small>Planned, 7 days</small><b>' + days.reduce((s, d) => s + SJ.PRODUCTS.reduce((t, p) => t + plannedFor(d, p.id), 0), 0).toLocaleString('en-GB') + ' kg</b></div><div class="kpi"><small>Ordered, 7 days</small><b>' + Math.round(dem.reduce((s, x) => s + Object.values(x).reduce((a, b) => a + b, 0), 0)).toLocaleString('en-GB') + ' kg</b></div><div class="kpi"><small>Short cells</small><b style="color:' + (short ? 'var(--red)' : 'inherit') + '">' + short + '</b></div><div class="kpi"><small>Active boxes</small><b>' + db().subs.filter((s) => s.status === 'active').length + '</b></div></div>'
      + '<div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Crop</th>' + days.map((d) => '<th class="num">' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }) + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></div><p class="muted" style="font-size:.82rem">Type a new planned figure and press Tab; it saves straight away.</p>';
    v.querySelector('tbody').addEventListener('change', (e) => {
      const i = e.target.closest('[data-p]'); if (!i) return; const H = db().harvest;
      for (let k = H.length - 1; k >= 0; k--) if (H[k].product === i.dataset.p && sameDay(H[k].date, i.dataset.d)) H.splice(k, 1);
      const kg = Math.max(0, +i.value || 0); if (kg) H.push({ date: i.dataset.d, product: i.dataset.p, kg }); SJ.save(); toast(ico('check') + 'Plan updated'); harvest(v);
    });
  }

  // ---------- PACKHOUSE ----------
  function packhouse(v, p) {
    const opts = [today0()].concat(SJ.nextDeliveryDays(4).map((x) => x.date)).filter((d, i, a) => a.findIndex((x) => sameDay(x, d)) === i);
    const sel = p.get('d') ? new Date(p.get('d')) : opts.find((d) => Object.keys(demandFor(d)).length) || opts[0];
    const dem = demandFor(sel);
    const stock = db().batches.filter((b) => b.status === 'in stock');
    const pick = Object.entries(dem).map(([pid, kg]) => {
      const bs = stock.filter((b) => b.product === pid).sort((a, b) => new Date(a.harvested) - new Date(b.harvested)); let need = kg; const use = [];
      bs.forEach((b) => { if (need <= 0) return; const t = Math.min(b.onHand, need); if (t > 0) { use.push(b.code + ' (' + Math.round(t) + ' kg)'); need -= t; } });
      return { p: SJ.product(pid), kg, use, short: Math.max(0, need) };
    }).sort((a, b) => a.p.name.localeCompare(b.p.name));
    const ords = db().orders.filter((o) => o.channel !== 'export' && o.stage !== 'cancelled' && o.slot && sameDay(o.slot.date, sel));
    const pickHTML = '<table class="t stack"><thead><tr><th>Crop</th><th class="num">kg to pick</th><th>Take from (oldest first)</th><th class="num">Cut fresh</th></tr></thead><tbody>' + (pick.map((x) => '<tr><td data-l="Crop"><b>' + x.p.name + '</b></td><td data-l="kg" class="num">' + Math.round(x.kg) + '</td><td data-l="Batches" class="mono" style="font-size:.78rem">' + (x.use.join(', ') || '\u2013') + '</td><td data-l="Cut fresh" class="num">' + (x.short ? '<span class="b a">' + Math.round(x.short) + ' kg</span>' : '\u2013') + '</td></tr>').join('') || '<tr><td colspan="4" class="empty">Nothing ordered for this day yet.</td></tr>') + '</tbody></table>';
    const inStock = stock.slice().sort((a, b) => a.code.localeCompare(b.code));
    v.innerHTML = '<div class="ph"><div><h2>Packhouse</h2><p>Pick list for the delivery day, grading intake and per-order packing lists with crate labels.</p></div><div class="btns"><select class="in" id="ph-d" aria-label="Delivery day">' + opts.map((d) => '<option value="' + d.toISOString() + '"' + (sameDay(d, sel) ? ' selected' : '') + '>' + SJ.fmtDay(d) + '</option>').join('') + '</select><button class="btn" id="ph-print">' + ico('print') + 'Print pick list</button></div></div>'
      + '<div class="cols c2"><div class="card"><div class="hd"><h3>Pick list \u00b7 ' + SJ.fmtDay(sel) + '</h3><span class="muted">' + ords.length + ' orders' + (db().subs.some((s) => s.status === 'active' && s.day === sel.getDay()) ? ' + boxes' : '') + '</span></div><div class="bd flush tbl-wrap">' + pickHTML + '</div></div>'
      + '<div class="card"><div class="hd"><h3>Grading intake</h3></div><div class="bd"><form id="gr" class="fg"><div class="f full"><label>Batch</label><select class="in" name="b">' + inStock.map((b) => '<option value="' + b.code + '">' + b.code + ' \u00b7 ' + SJ.product(b.product).name + '</option>').join('') + '</select></div><div class="f"><label>Field weight, kg</label><input class="in" type="number" name="kg" value="120" min="0"></div><div class="f"><label>Grade A, kg</label><input class="in" type="number" name="a" value="96" min="0"></div><div class="f"><label>Grade B, kg</label><input class="in" type="number" name="bb" value="18" min="0"></div><div class="f"><label>Rejects, kg</label><input class="in" type="number" name="r" value="6" min="0"></div><div class="full"><button class="btn pri">Record grading</button></div></form>'
      + '<div style="margin-top:14px">' + (db().gradingLog.slice(0, 4).map((g) => '<div style="display:flex;justify-content:space-between;font-size:.84rem;padding:6px 0;border-bottom:1px solid var(--line)"><span class="mono">' + g.code + '</span><span>A ' + g.a + ' \u00b7 B ' + g.b + ' \u00b7 rej ' + g.r + ' kg</span></div>').join('') || '<small class="muted">Graded lots appear here.</small>') + '</div></div></div></div>'
      + '<div class="card" style="margin-top:16px"><div class="hd"><h3>Packing lists</h3><button class="btn s" id="ph-labels">' + ico('qr') + 'Crate labels</button></div><div class="alist">' + (ords.map((o) => '<div class="it wrap"><span class="mono muted" style="width:80px">' + o.id + '</span><span style="flex:1"><b>' + E(o.customer) + '</b><small>' + E(o.area || '') + ' \u00b7 ' + E(o.slot.window) + ' \u00b7 ' + o.lines.length + ' lines, ' + Math.round(orderKg(o)) + ' kg</small></span>' + badge(o.stage) + '<button class="btn s" data-pl="' + o.id + '">' + ico('print') + 'Packing list</button>' + (['new', 'confirmed', 'picking'].includes(o.stage) ? '<button class="btn s" data-pk="' + o.id + '">Mark packed</button>' : '') + '</div>').join('') || '<div class="empty">No orders for this day.</div>') + '</div></div>';
    $('#ph-d').onchange = (e) => (location.hash = '#packhouse?d=' + encodeURIComponent(e.target.value));
    $('#ph-print').onclick = () => printHTML('<div class="pdoc">' + docHead('Pick list', SJ.fmtDay(sel)) + pickHTML.replace(/class="t stack"/, '') + '</div>');
    $('#gr').onsubmit = (e) => {
      e.preventDefault(); const f = new FormData(e.target); const b = SJ.batch(f.get('b')); const a = +f.get('a') || 0, bb = +f.get('bb') || 0, r = +f.get('r') || 0, kg = +f.get('kg') || a + bb + r;
      if (a + bb + r > kg) { toast('Grades add up to more than the field weight'); return; }
      b.kgHarvested = kg; b.gradeA = kg ? a / kg : 0; b.onHand = (b.onHand || 0) + a; db().gradingLog.unshift({ code: b.code, a, b: bb, r, at: new Date().toISOString() }); SJ.save(); toast(ico('check') + 'Graded ' + b.code + ': ' + a + ' kg to the cold room'); packhouse(v, p);
    };
    v.addEventListener('click', (e) => {
      const pl = e.target.closest('[data-pl]'); const pk = e.target.closest('[data-pk]');
      if (pl) { const o = db().orders.find((x) => x.id === pl.dataset.pl); printHTML('<div class="pdoc">' + docHead('Packing list', o.id, SJ.fmtDay(o.slot.date) + ', ' + o.slot.window) + '<p><b>' + E(o.customer) + '</b> \u00b7 ' + E(o.area || '') + ' \u00b7 ' + E(o.phone || '') + '</p><table><thead><tr><th>Item</th><th class="r">Qty</th><th>Unit</th><th>Batch</th><th>Packed</th></tr></thead><tbody>' + o.lines.map((l) => { const b = SJ.product(l.id) ? SJ.latestBatch(l.id) : null; return '<tr><td>' + E(l.name) + '</td><td class="r">' + l.qty + '</td><td>' + E(l.unit || '') + '</td><td class="mono">' + (b ? b.code : 'see box card') + '</td><td>\u2610</td></tr>'; }).join('') + '</tbody></table><p style="margin-top:20px">Packed by: ____________ Checked by: ____________ Crates: ____</p></div>'); }
      if (pk) { const o = db().orders.find((x) => x.id === pk.dataset.pk); o.stage = 'packed'; SJ.save(); toast(ico('check') + o.id + ' packed'); packhouse(v, p); }
    });
    $('#ph-labels').onclick = () => {
      const base = location.href.replace(/farm-ops\/.*$/, 'farm-shop/trace.html?b=');
      printHTML('<div class="pdoc">' + docHead('Crate labels', SJ.fmtDay(sel)) + '<div class="labels">' + ords.flatMap((o) => o.lines.filter((l) => SJ.product(l.id)).map((l) => { const b = SJ.latestBatch(l.id); return '<div class="lbl"><div><b>' + E(db().config.brand) + '</b><br>' + E(l.name) + '<br>' + l.qty + ' ' + E(l.unit || '') + '<br><span class="mono">' + b.code + '</span><br>' + E(o.id) + ' \u00b7 ' + E(o.customer) + '</div>' + UI.qrSvg(base + b.code, 2) + '</div>'; })).join('') + '</div></div>');
    };
  }

  // ---------- COLD ROOM ----------
  let crRoom = 'all';
  function roomOf(b) { const c = SJ.product(b.product).crop; const g = FL.CROPS[c].group; return ROOMS.find((r) => (r.crops || []).includes(c)) || ROOMS.find((r) => r.groups.includes(g) && !(r.not || []).includes(c)); }
  function coldroom(v, p) {
    const stock = db().batches.filter((b) => b.status === 'in stock');
    v.innerHTML = '<div class="ph"><div><h2>Cold room</h2><p>Stock by batch, first expiry first out. Days left count down from the planning shelf life of each crop at its storage temperature.</p></div><div class="btns"><button class="btn" id="cr-xl">' + ico('doc') + 'Excel</button></div></div>'
      + '<div class="cols c4" style="margin-bottom:16px">' + ROOMS.map((r) => { const t = roomTemps(r); const kg = stock.filter((b) => roomOf(b) === r).reduce((s, b) => s + b.onHand, 0); return '<div class="card"><div class="hd"><h3>' + r.name + '</h3><b>' + t[t.length - 1].toFixed(1) + ' \u00b0C</b></div><div class="bd">' + spark(t, '#2e8a50') + '<div style="display:flex;justify-content:space-between;font-size:.8rem" class="muted"><span>' + r.range + ' \u00b7 last 24 h</span><span>' + kg.toLocaleString('en-GB') + ' kg</span></div></div></div>'; }).join('') + '</div>'
      + '<div class="bar"><div class="seg" id="cr-r"><button data-r="all">All rooms</button>' + ROOMS.map((r) => '<button data-r="' + r.id + '">' + r.name.split(' \u00b7 ')[0] + '</button>').join('') + '<button data-r="soon">Expiring \u2264 2 days</button></div></div>'
      + '<div class="card"><div class="tbl-wrap"><table class="t stack"><thead><tr><th>Batch</th><th>Crop</th><th>Room</th><th class="num">On hand</th><th>Harvested</th><th>Shelf life left</th><th></th></tr></thead><tbody id="cr-b"></tbody></table></div></div>';
    const render = () => {
      let list = stock.slice();
      if (crRoom === 'soon') list = list.filter((b) => daysLeft(b) <= 2); else if (crRoom !== 'all') list = list.filter((b) => roomOf(b).id === crRoom);
      list.sort((a, b) => daysLeft(a) - daysLeft(b));
      $('#cr-b').innerHTML = list.map((b) => { const pr = SJ.product(b.product); const c = FL.CROPS[pr.crop]; const dl = daysLeft(b); const pct = Math.max(0, Math.min(100, dl / c.plan * 100)); return '<tr><td data-l="Batch"><a class="mono" href="#coldroom" data-b="' + b.code + '">' + b.code + '</a></td><td data-l="Crop"><b>' + pr.name + '</b><span class="sub">' + c.t + '</span></td><td data-l="Room">' + roomOf(b).name.split(' \u00b7 ')[0] + '</td><td data-l="On hand" class="num">' + b.onHand + ' kg</td><td data-l="Harvested">' + SJ.fmtDate(b.harvested, { day: 'numeric', month: 'short' }) + '</td><td data-l="Left"><div style="display:flex;gap:8px;align-items:center"><div class="meter ' + (dl <= 1 ? 'r' : dl <= 3 ? 'a' : '') + '" style="flex:1"><i style="width:' + pct + '%"></i></div><b style="min-width:52px;text-align:right">' + (dl <= 0 ? 'Today' : dl + ' d') + '</b></div></td><td class="num"><button class="btn s" data-act="sold" data-c="' + b.code + '">Sold out</button> <button class="btn s" data-act="b" data-c="' + b.code + '">Grade B</button> <button class="btn s danger" data-act="off" data-c="' + b.code + '">Write off</button></td></tr>'; }).join('') || '<tr><td colspan="7" class="empty">Nothing here.</td></tr>';
      $$('#cr-r button').forEach((x) => x.classList.toggle('on', x.dataset.r === crRoom));
    };
    $('#cr-r').onclick = (e) => { const b = e.target.closest('button'); if (b) { crRoom = b.dataset.r; render(); } };
    v.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); const l = e.target.closest('[data-b]');
      if (l) { e.preventDefault(); openBatch(l.dataset.b); }
      if (!a) return; const b = SJ.batch(a.dataset.c);
      if (a.dataset.act === 'sold') { b.status = 'sold'; b.onHand = 0; toast(b.code + ' marked sold out'); }
      if (a.dataset.act === 'off') { if (!confirm('Write off ' + b.onHand + ' kg of ' + b.code + '?')) return; b.status = 'written off'; b.writtenOff = b.onHand; b.onHand = 0; toast(b.code + ' written off'); }
      if (a.dataset.act === 'b') { b.status = 'grade B'; toast(b.code + ' moved to grade B for processors and staff sales'); }
      SJ.save(); coldroom(v, p); O.counts();
    });
    $('#cr-xl').onclick = () => xlsx((wb) => {
      const ws = wb.addWorksheet('Cold room');
      headerRow(ws, [{ header: 'Batch', key: 'c', width: 20 }, { header: 'Crop', key: 'p', width: 22 }, { header: 'Room', key: 'r', width: 10 }, { header: 'On hand kg', key: 'k', width: 12 }, { header: 'Harvested', key: 'h', width: 13 }, { header: 'Plan shelf days', key: 's', width: 15 }, { header: 'Days left', key: 'd', width: 11 }, { header: 'Action', key: 'a', width: 16 }, { header: 'Value KES', key: 'v', width: 13 }]);
      stock.forEach((b, i) => { const r = i + 2; const pr = SJ.product(b.product); ws.addRow({ c: b.code, p: pr.name, r: roomOf(b).id, k: b.onHand, h: new Date(b.harvested), s: FL.CROPS[pr.crop].plan, d: { formula: 'F' + r + '-(TODAY()-INT(E' + r + '))' }, a: { formula: 'IF(G' + r + '<=1,"Sell or grade B",IF(G' + r + '<=3,"Sell first","OK"))' }, v: { formula: 'D' + r + '*' + pr.ws } }); });
      ws.getColumn('h').numFmt = 'dd mmm yyyy'; ws.getColumn('v').numFmt = '#,##0';
      const n = stock.length + 1; const t = ws.addRow({ p: 'Total', k: { formula: 'SUM(D2:D' + n + ')' }, v: { formula: 'SUM(I2:I' + n + ')' } }); t.font = { bold: true };
    }, 'farmgate-cold-room.xlsx');
    render();
    if (p.get('b')) openBatch(p.get('b'));
  }
  function openBatch(code) {
    const b = SJ.batch(code); if (!b) return; const pr = SJ.product(b.product); const c = FL.CROPS[pr.crop];
    const url = location.href.replace(/farm-ops\/.*$/, 'farm-shop/trace.html?b=' + b.code);
    drawer('<div><span class="mono muted">' + b.code + '</span><h3>' + pr.name + '</h3></div>', '<div style="display:grid;grid-template-columns:1fr 110px;gap:16px;align-items:center"><dl class="kv"><dt>Plot</dt><dd>' + E(b.plot) + '</dd><dt>Planted</dt><dd>' + SJ.fmtDate(b.planted) + '</dd><dt>Harvested</dt><dd>' + SJ.fmtDate(b.harvested) + ', ' + b.kgHarvested + ' kg</dd><dt>Grade A</dt><dd>' + Math.round(b.gradeA * 100) + '%</dd><dt>On hand</dt><dd>' + b.onHand + ' kg \u00b7 ' + b.status + '</dd><dt>Store at</dt><dd>' + c.t + ', RH ' + c.rh + '</dd><dt>Shelf life left</dt><dd>' + daysLeft(b) + ' days</dd><dt>Water</dt><dd>' + b.waterL.toLocaleString('en-GB') + ' L, ' + b.solarKWh + ' kWh solar</dd></dl>' + UI.qrSvg(url, 3).replace('<svg', '<svg style="width:110px;height:110px"') + '</div><div class="card"><div class="hd"><h3>Spray log</h3></div><div class="bd flush"><table class="t"><thead><tr><th>Product</th><th>Applied</th><th class="num">PHI</th><th class="num">Gap</th></tr></thead><tbody>' + b.sprays.map((s) => { const g = Math.round((new Date(b.harvested) - new Date(s.date)) / DAY); return '<tr><td>' + E(s.product) + '</td><td>' + SJ.fmtDate(s.date) + '</td><td class="num">' + s.phiDays + ' d</td><td class="num">' + g + ' d ' + (g >= s.phiDays ? '<span class="b g nodot">OK</span>' : '<span class="b r nodot">Hold</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>', '<a class="btn pri" href="' + url + '" target="_blank" rel="noopener">Open the public trace page</a>');
  }
  O.openBatch = openBatch;

  // ---------- EXPORT DOCUMENTS ----------
  const DOCS = [
    ['licence', 'AFA\u2013HCD export licence on file', 'Annual licence (KES 10,000). Add the licence number in Settings once issued.', true],
    ['phi', 'Pre-harvest intervals respected', 'Checked automatically against the spray log of every batch in the shipment.', true],
    ['mrl', 'Residue (MRL) test result', 'Accredited lab result for the lot. EU buyers increasingly ask for one per lot after the 2024 interceptions.', true],
    ['phyto', 'KEPHIS phytosanitary certificate', 'KES 500 + KES 0.50 per kg. Issued within 14 days of dispatch; ePhyto where the importing country accepts it.', true],
    ['origin', 'Certificate of origin', 'Issued by KNCCI or KEBS; AfCFTA certificate for African buyers.', true],
    ['invoice', 'Commercial invoice', 'HS codes, Incoterm and values matching the pro-forma.', true],
    ['packing', 'Packing list', 'Cartons, net and gross weights, batch codes.', true],
    ['awb', 'Airway bill or bill of lading', 'From the airline or shipping line, matching the invoice.', true],
    ['prenotify', 'Importer pre-notification', 'UK: IPAFFS/PEACH at least 4 working hours before landing by air. EU: CHED-PP in TRACES. Done by the importer; we send them the documents.', false],
    ['gap', 'GLOBALG.A.P. certificate', 'Not certified yet. Supply only buyers who accept non-certified produce until the farm is audited.', false],
  ];
  function docs(v, p) {
    const list = db().orders.filter((o) => o.channel === 'export' && o.stage !== 'cancelled');
    const sel = list.find((o) => o.id === p.get('o')) || list.find((o) => ['confirmed', 'documents'].includes(o.stage)) || list[0];
    if (!sel) { v.innerHTML = '<div class="empty">No export orders yet. Importers can request a pro-forma from the shop\u2019s export page.</div>'; return; }
    const st = db().docs[sel.id] = db().docs[sel.id] || {};
    st.phi = true; // automatic check
    const req = DOCS.filter((d) => d[3]); const done = req.filter((d) => st[d[0]]).length;
    const air = !['FOB', 'CIF'].includes(sel.incoterm);
    v.innerHTML = '<div class="ph"><div><h2>Export documents</h2><p>Everything a consignment needs before it leaves the farm, tracked per order, with templates you can print or save as PDF.</p></div></div>'
      + '<div class="cols c2"><div class="card"><div class="hd"><div><span class="mono muted">' + sel.id + '</span><h3>' + E(sel.customer) + '</h3></div><div style="text-align:right">' + badge(sel.stage) + '<div class="muted" style="font-size:.78rem">' + sel.incoterm + ' \u00b7 ' + Math.round(orderKg(sel)).toLocaleString('en-GB') + ' kg \u00b7 ships by ' + SJ.fmtDate(sel.ship.by) + '</div></div></div>'
      + '<div class="bd" style="border-bottom:1px solid var(--line)"><div style="display:flex;justify-content:space-between;font-size:.84rem;margin-bottom:6px"><span>' + done + ' of ' + req.length + ' required documents ready</span><b>' + Math.round(done / req.length * 100) + '%</b></div><div class="meter"><i style="width:' + done / req.length * 100 + '%"></i></div></div>'
      + DOCS.map(([k, t, h, r]) => '<div class="doc"><span class="chk ' + (st[k] ? 'on' : '') + '" data-k="' + k + '" role="checkbox" aria-checked="' + !!st[k] + '" aria-label="' + E(k === 'awb' ? (air ? 'Airway bill' : 'Bill of lading') : t) + '" tabindex="0">' + (st[k] ? ico('check') : '') + '</span><div><b>' + (k === 'awb' ? (air ? 'Airway bill' : 'Bill of lading') : t) + '</b>' + (r ? '' : ' <span class="b nodot">' + (k === 'gap' ? 'not certified' : 'importer') + '</span>') + '<small class="muted" style="display:block">' + h + (k === 'phyto' && typeof st.phyto === 'string' ? ' <b class="mono">' + st.phyto + '</b>' : '') + '</small></div><div class="btns">' + ({ phyto: '<button class="btn s" data-t="phyto">Application data</button>', invoice: '<button class="btn s" data-t="invoice">Template</button>', packing: '<button class="btn s" data-t="packing">Template</button>', awb: '<button class="btn s" data-t="sli">Shipper\u2019s instructions</button>', origin: '<button class="btn s" data-t="origin">Application data</button>' }[k] || '') + '</div></div>').join('')
      + '<div class="bd" style="border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><b>Buyer portal</b><span class="muted" style="font-size:.82rem">' + XD.docList(sel).filter((x) => x.ok).length + ' of 7 documents visible to ' + E(sel.customer) + '</span></div><div class="btns">' + XD.docList(sel).map((x) => '<button class="btn s" data-pdf="' + x.id + '"' + (x.ok ? '' : ' disabled title="' + E(x.why) + '"') + '>' + ico('doc') + x.name.replace(' record', '').replace(' details', '') + '</button>').join('') + '</div></div>' + '<div class="bd btns" style="border-top:1px solid var(--line)">' + (['shipped', 'delivered'].includes(sel.stage) ? '<span class="b g">' + cap(sel.stage) + '</span>' : '<button class="btn pri" id="d-done"' + (done < req.length ? ' disabled' : '') + '>Documents complete, mark as shipped</button>') + '<a class="btn" href="#analyser?order=' + sel.id + '">' + ico('globe') + 'Choose transport</a></div></div>'
      + '<div class="card"><div class="hd"><h3>Export orders</h3></div><div class="alist">' + list.map((o) => { const s2 = db().docs[o.id] || {}; const n = req.filter((d) => s2[d[0]] || d[0] === 'phi').length; return '<a href="#docs?o=' + o.id + '" style="' + (o === sel ? 'background:var(--pri-soft)' : '') + '"><span style="flex:1"><b>' + o.id + ' \u00b7 ' + E(o.customer) + '</b><small>' + E(o.area) + ' \u00b7 ' + o.incoterm + '</small></span><span class="muted" style="font-size:.78rem">' + n + '/' + req.length + '</span>' + badge(o.stage) + '</a>'; }).join('') + '</div></div></div>';
    v.querySelectorAll('.chk').forEach((c) => { const tog = () => { const k = c.dataset.k; if (k === 'phi') { toast('Checked automatically from the spray log'); return; } if (k === 'phyto' && !st.phyto) { st.phyto = 'KEPHIS/PC/' + new Date().getFullYear() + '/' + (48000 + Math.floor(Math.random() * 900)); toast(ico('check') + 'Certificate ' + st.phyto + ' recorded (demo)'); } else st[k] = !st[k]; if (sel.stage === 'confirmed' && Object.keys(st).length > 2) sel.stage = 'documents'; SJ.save(); docs(v, p); O.counts(); }; c.onclick = tog; c.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }; });
    if ($('#d-done')) $('#d-done').onclick = () => { sel.stage = 'shipped'; SJ.save(); toast(ico('check') + sel.id + ' marked shipped'); docs(v, p); O.counts(); };
    v.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => template(b.dataset.t, sel)));
    v.querySelectorAll('[data-pdf]').forEach((b) => (b.onclick = () => XD.download(b.dataset.pdf, sel).then((n) => toast(ico('check') + 'Downloaded ' + n))));
  }
  const HS = { cabbage: '0704.90', capsicum: '0709.60', cucumber: '0707.00', courgette: '0709.93', beans: '0708.20', snowpeas: '0708.10', carrots: '0706.10', onion: '0703.10', avocado: '0804.40' };
  const CTN = { cabbage: 20, capsicum: 5, cucumber: 6, courgette: 5, beans: 4, snowpeas: 3, carrots: 10, onion: 25, avocado: 4 };
  function template(kind, o) {
    const d = FL.DESTS[o.dest] || {}; const fx = db().fx;
    const rows = o.lines.map((l) => ({ l, ctn: Math.ceil(l.qty / (CTN[l.id] || 5)), net: l.qty, gross: Math.round(l.qty * 1.08), b: (window.XD && XD.lotFor) ? XD.lotFor(o, l.id) : SJ.latestBatch(l.id) }));
    const buyer = '<p><b>Consignee</b><br>' + E(o.customer) + '<br>' + E(o.area) + (o.email ? '<br>' + E(o.email) : '') + '</p>';
    let body = '';
    if (kind === 'invoice') body = docHead('Commercial invoice', 'CI-' + o.id, 'Incoterm ' + o.incoterm + ' (Incoterms 2020)') + buyer + '<table><thead><tr><th>Description</th><th>HS</th><th class="r">Net kg</th><th class="r">US$/kg</th><th class="r">Amount US$</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + E(r.l.name) + ', fresh, Kenya origin</td><td>' + (HS[r.l.id] || '') + '</td><td class="r">' + r.net.toLocaleString('en-GB') + '</td><td class="r">' + (r.l.priceUSD || 0).toFixed(2) + '</td><td class="r">' + (r.net * (r.l.priceUSD || 0)).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</td></tr>').join('') + '<tr><td colspan="4"><b>Total goods value</b></td><td class="r"><b>' + (o.subtotalUSD || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</b></td></tr></tbody></table><p style="font-size:.78rem;color:#69736d">We certify this invoice is true and correct and the goods are of Kenyan origin. Payment terms: ' + E(o.pay.method) + '.</p>';
    if (kind === 'packing') body = docHead('Packing list', 'PL-' + o.id, 'Ship by ' + SJ.fmtDate(o.ship.by)) + buyer + '<table><thead><tr><th>Product</th><th>Batch</th><th class="r">Cartons</th><th class="r">Net kg</th><th class="r">Gross kg</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + E(r.l.name) + '</td><td class="mono">' + (r.b ? r.b.code : '') + '</td><td class="r">' + r.ctn + '</td><td class="r">' + r.net.toLocaleString('en-GB') + '</td><td class="r">' + r.gross.toLocaleString('en-GB') + '</td></tr>').join('') + '<tr><td colspan="2"><b>Totals</b></td><td class="r"><b>' + rows.reduce((s, r) => s + r.ctn, 0) + '</b></td><td class="r"><b>' + rows.reduce((s, r) => s + r.net, 0).toLocaleString('en-GB') + '</b></td><td class="r"><b>' + rows.reduce((s, r) => s + r.gross, 0).toLocaleString('en-GB') + '</b></td></tr></tbody></table>';
    if (kind === 'phyto') body = docHead('Phytosanitary certificate: application data', o.id, 'For submission to KEPHIS through KenTrade') + '<table><tbody><tr><th>Exporter</th><td>' + E(db().config.brand) + ', ' + E(db().config.collection) + '</td></tr><tr><th>Consignee</th><td>' + E(o.customer) + ', ' + E(o.area) + '</td></tr><tr><th>Place of origin</th><td>' + E(db().config.farmLocation) + ', Kenya</td></tr><tr><th>Point of exit</th><td>' + (['FOB', 'CIF'].includes(o.incoterm) ? 'Port of Mombasa' : 'JKIA, Nairobi') + '</td></tr><tr><th>Means of conveyance</th><td>' + (['FOB', 'CIF'].includes(o.incoterm) ? 'Sea, refrigerated container' : 'Air') + '</td></tr><tr><th>Point of entry</th><td>' + E(['FOB', 'CIF'].includes(o.incoterm) ? d.port || '' : d.airport || '') + '</td></tr></tbody></table><table><thead><tr><th>Botanical name / product</th><th>Batch</th><th class="r">Cartons</th><th class="r">Net kg</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + E(r.l.name) + '</td><td class="mono">' + (r.b ? r.b.code : '') + '</td><td class="r">' + r.ctn + '</td><td class="r">' + r.net + '</td></tr>').join('') + '</tbody></table><p style="font-size:.78rem;color:#69736d">Fee estimate: KES ' + Math.max(100, 500 + 0.5 * rows.reduce((s, r) => s + r.net, 0)).toLocaleString('en-GB') + ' (KES 500 per certificate plus KES 0.50 per kg).</p>';
    if (kind === 'origin') body = docHead('Certificate of origin: application data', o.id) + '<table><tbody><tr><th>Exporter</th><td>' + E(db().config.brand) + '</td></tr><tr><th>Consignee</th><td>' + E(o.customer) + '</td></tr><tr><th>Country of origin</th><td>Kenya</td></tr><tr><th>Destination</th><td>' + E(d.name || o.area) + '</td></tr><tr><th>Goods</th><td>' + rows.map((r) => E(r.l.name) + ' (HS ' + (HS[r.l.id] || '') + '), ' + r.net + ' kg').join('; ') + '</td></tr><tr><th>Invoice</th><td>CI-' + o.id + '</td></tr></tbody></table>';
    if (kind === 'sli') body = docHead(['FOB', 'CIF'].includes(o.incoterm) ? 'Booking instructions: bill of lading' : 'Shipper\u2019s letter of instruction: airway bill', o.id) + '<table><tbody><tr><th>Shipper</th><td>' + E(db().config.brand) + ', ' + E(db().config.collection) + ', ' + E(db().config.phone) + '</td></tr><tr><th>Consignee</th><td>' + E(o.customer) + ', ' + E(o.area) + '</td></tr><tr><th>From / to</th><td>' + (['FOB', 'CIF'].includes(o.incoterm) ? 'Mombasa \u2192 ' + E(d.port || '') : 'NBO \u2192 ' + E(d.airport || '')) + '</td></tr><tr><th>Goods</th><td>Fresh vegetables, perishable (PER). ' + rows.reduce((s, r) => s + r.ctn, 0) + ' cartons, gross ' + rows.reduce((s, r) => s + r.gross, 0).toLocaleString('en-GB') + ' kg</td></tr><tr><th>Temperature</th><td>Keep at ' + [...new Set(o.lines.map((l) => FL.CROPS[SJ.product(l.id).crop].t))].join(' / ') + '. Do not freeze.</td></tr><tr><th>Freight</th><td>' + (['CPT', 'CIF'].includes(o.incoterm) ? 'Prepaid' : 'Collect') + '</td></tr><tr><th>Documents attached</th><td>Phytosanitary certificate, certificate of origin, commercial invoice, packing list</td></tr></tbody></table>';
    modal('Template', '<div class="pdoc" id="tpl">' + body + '</div>', '<button class="btn" data-mx>Close</button><button class="btn pri" id="tpl-p">' + ico('print') + 'Print or save as PDF</button>', true);
    $$('#mdl [data-mx]').forEach((b) => (b.onclick = closeModal));
    $('#tpl-p').onclick = () => printHTML($('#tpl').outerHTML);
  }

  // ---------- MAP helpers ----------
  const AREA = { kilimani: [-1.2921, 36.7866], karen: [-1.3196, 36.7085], syokimau: [-1.3611, 36.9433], westlands: [-1.2655, 36.8109], lavington: [-1.2776, 36.769], runda: [-1.218, 36.81], parklands: [-1.2618, 36.8199], ruaka: [-1.2055, 36.7783], 'south c': [-1.3186, 36.8253], 'south b': [-1.3108, 36.837], kileleshwa: [-1.2803, 36.7837], utawala: [-1.2905, 36.967], gigiri: [-1.2336, 36.8052], 'upper hill': [-1.2985, 36.8148], embakasi: [-1.3209, 36.903], kitengela: [-1.4747, 36.9606], rongai: [-1.3963, 36.7437], ruiru: [-1.1464, 36.9606], kasarani: [-1.2219, 36.8986], "lang'ata": [-1.3365, 36.7726] };
  const coordOf = (area, i) => { const k = String(area || '').toLowerCase().split(',')[0].trim(); return AREA[k] || [-1.2841 + ((i * 37) % 9 - 4) * 0.008, 36.8255 + ((i * 53) % 9 - 4) * 0.01]; };
  const farmLL = () => [db().config.lat || FL.HUBS.farm.lat, db().config.lng || FL.HUBS.farm.lng];
  function mkMap(el) {
    const m = window.L.map(el, { zoomControl: true, attributionControl: true, worldCopyJump: true });
    let fails = 0; const tl = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '\u00a9 OpenStreetMap contributors' });
    tl.on('tileerror', () => { fails++; if (fails === 4) { el.style.background = 'repeating-linear-gradient(45deg,#eef2ee,#eef2ee 12px,#e6ebe6 12px,#e6ebe6 24px)'; const n = document.createElement('div'); n.className = 'leaflet-bottom leaflet-left'; n.innerHTML = '<div class="leaflet-control" style="background:#fff;padding:4px 8px;border-radius:6px;font-size:11px">Map tiles offline. Routes and positions still shown.</div>'; el.appendChild(n); } });
    tl.addTo(m); return m;
  }
  const divI = (cls, html) => window.L.divIcon({ className: cls, html, iconSize: [34, 34], iconAnchor: [17, 17] }); // 34 px: big enough to tap
  function along(pts, f) { // point at fraction f along polyline
    const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let t = f * tot; for (let i = 0; i < seg.length; i++) { if (t <= seg[i]) { const k = seg[i] ? t / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } t -= seg[i]; }
    return pts[pts.length - 1];
  }
  const kmOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) { const R = 6371, dLa = (pts[i][0] - pts[i - 1][0]) * Math.PI / 180, dLo = (pts[i][1] - pts[i - 1][1]) * Math.PI / 180; const a = Math.sin(dLa / 2) ** 2 + Math.cos(pts[i - 1][0] * Math.PI / 180) * Math.cos(pts[i][0] * Math.PI / 180) * Math.sin(dLo / 2) ** 2; s += 2 * R * Math.asin(Math.sqrt(a)); } return s; };

  // ---------- DISPATCH ----------
  function dispatch(v, p) {
    const tab = p.get('tab') || 'local';
    v.innerHTML = '<div class="ph"><div><h2>Dispatch and tracking</h2><p>Nairobi delivery rounds with drivers, proof of delivery and a live van position, and export shipments tracked leg by leg with temperature logs. <span class="tag-demo">demo GPS</span></p></div><div class="seg" id="dp-t"><button data-t="local">Delivery rounds</button><button data-t="export">Export shipments</button><button data-t="board">Shipments board</button></div></div><div id="dp"></div>';
    $$('#dp-t button').forEach((b) => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => (location.hash = '#dispatch?tab=' + b.dataset.t); });
    if (tab === 'export') exportTrack($('#dp'), p); else if (tab === 'board') shipBoard($('#dp'), p); else rounds($('#dp'), p);
  }
  function rounds(v, p) {
    const opts = [today0()].concat(SJ.nextDeliveryDays(4).map((x) => x.date)).filter((d, i, a) => a.findIndex((x) => sameDay(x, d)) === i);
    const hasDrops = (d) => db().orders.some((o) => o.channel !== 'export' && o.stage !== 'cancelled' && o.slot && sameDay(o.slot.date, d));
    const sel = p.get('d') ? new Date(p.get('d')) : opts.find(hasDrops) || opts[0];
    const key = sel.toISOString().slice(0, 10);
    const ords = db().orders.filter((o) => o.channel !== 'export' && o.stage !== 'cancelled' && o.slot && sameDay(o.slot.date, sel));
    const R = db().rounds[key] = db().rounds[key] || {};
    const groups = {}; ords.forEach((o) => { const z = o.channel === 'b2b' ? 'trade' : (o.zone || 'a'); (groups[z] = groups[z] || []).push(o); });
    const zName = { trade: 'Trade dock run (6am\u20138am)', a: 'Zone A round', b: 'Zone B round', c: 'Zone C round', col: 'Collections at Utawala' };
    Object.keys(groups).forEach((z, i) => { R[z] = R[z] || { driver: db().drivers[i % 3].id, vehicle: db().vehicles[z === 'trade' ? 0 : 1].id, startedAt: null, pod: {} }; });
    if (sameDay(sel, new Date()) && !SJ.db.roundsDemoStarted) { const z0 = Object.keys(groups).find((z) => z !== 'col'); if (z0 && !R[z0].startedAt) { R[z0].startedAt = new Date(Date.now() - 40 * 60e3).toISOString(); } SJ.db.roundsDemoStarted = true; }
    SJ.save();
    const zones = Object.keys(groups);
    let active = p.get('z') && groups[p.get('z')] ? p.get('z') : zones.find((z) => R[z].startedAt) || zones[0];
    v.innerHTML = '<div class="bar"><select class="in" id="rd-d" aria-label="Delivery day">' + opts.map((d) => '<option value="' + d.toISOString() + '"' + (sameDay(d, sel) ? ' selected' : '') + '>' + SJ.fmtDay(d) + '</option>').join('') + '</select><span class="muted">' + ords.length + ' drops in ' + zones.length + ' rounds</span></div>'
      + (zones.length ? '<div class="cols c2"><div><div class="map tall" id="rd-map"></div></div><div style="display:grid;gap:12px;align-content:start" id="rd-list"></div></div>' : '<div class="card"><div class="empty">No deliveries on this day. Pick another day above.</div></div>');
    $('#rd-d').onchange = (e) => (location.hash = '#dispatch?tab=local&d=' + encodeURIComponent(e.target.value));
    if (!zones.length) return;
    // Drop order: sequenced once per round, so the list, the map pins and the driver's route agree.
    const nodeOf = (o) => { if (o.zone === 'col') return 'utawala'; const k = String(o.area || '').toLowerCase().split(',')[0].replace(/[^a-z]/g, ''); return window.FarmRoads && FarmRoads.NODES[k] ? k : null; };
    const stopsOf = (g) => g.map((o) => ({ o, id: nodeOf(o), ll: o.zone === 'col' ? AREA.utawala : coordOf(o.area, (+String(o.id).replace(/\D/g, '') || 0) % 7) }));
    zones.forEach((z) => {
      const stops = stopsOf(groups[z]); const farm = farmLL(); let order;
      if (window.FarmRoads) { const sq = FarmRoads.sequence(stops.map((x) => ({ id: x.id, ll: x.ll })), { lat: farm[0], lng: farm[1] }); order = sq.order.map((i) => stops[i]); }
      else { let cur = [-1.335, 36.895]; const rem = stops.slice(); order = []; while (rem.length) { rem.sort((a, b) => Math.hypot(a.ll[0] - cur[0], a.ll[1] - cur[1]) - Math.hypot(b.ll[0] - cur[0], b.ll[1] - cur[1])); const n = rem.shift(); order.push(n); cur = n.ll; } }
      groups[z] = order.map((x) => x.o);
    });
    const drawList = () => {
      $('#rd-list').innerHTML = zones.map((z) => { const r = R[z]; const g = groups[z]; const done = g.filter((o) => r.pod[o.id]).length; return '<div class="card" style="' + (z === active ? 'border-color:var(--pri-2);box-shadow:0 0 0 1px var(--pri-2) inset' : '') + '"><div class="hd" style="cursor:pointer" data-z="' + z + '"><div><h3>' + zName[z] + '</h3><small class="muted">' + g.length + (g.length === 1 ? ' drop' : ' drops') + ' \u00b7 ' + done + ' delivered</small></div>' + (r.startedAt ? (done === g.length ? '<span class="b g">Complete</span>' : '<span class="b bl">On the road</span>') : '<span class="b">Not started</span>') + '</div>'
        + (z === active ? '<div class="bd" style="display:grid;gap:10px"><div class="fg" style="grid-template-columns:1fr"><div class="f"><label>Driver</label><select class="in" data-dv="' + z + '">' + db().drivers.map((d) => '<option value="' + d.id + '"' + (d.id === r.driver ? ' selected' : '') + '>' + d.name + '</option>').join('') + '</select></div><div class="f"><label>Vehicle</label><select class="in" data-vh="' + z + '">' + db().vehicles.map((d) => '<option value="' + d.id + '"' + (d.id === r.vehicle ? ' selected' : '') + '>' + d.plate + ' \u00b7 ' + d.kind + '</option>').join('') + '</select></div></div>'
        + '<ol class="tl">' + g.map((o, i) => '<li class="' + (r.pod[o.id] ? 'done' : '') + '"><i></i><div style="display:flex;justify-content:space-between;gap:8px"><span><b>' + (i + 1) + '. ' + E(o.customer) + '</b><small>' + E(o.area) + ' \u00b7 ' + E(o.slot.window) + ' \u00b7 ' + o.id + '</small>' + (r.pod[o.id] ? '<small style="display:block">Received by ' + E(r.pod[o.id].by) + ' at ' + new Date(r.pod[o.id].at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '</small>' : '') + '<span class="btns" style="margin-top:6px"><a class="btn s" href="tel:' + String(o.phone || '').replace(/\s/g, '') + '">' + ico('phone') + 'Call</a><a class="btn s" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + (o.zone === 'col' ? AREA.utawala : coordOf(o.area, i)).join(',') + '">' + ico('pin') + 'Directions</a></span></span>' + (!r.pod[o.id] && r.startedAt ? '<button class="btn s" data-pod="' + o.id + '">Delivered</button>' : '') + '</div></li>').join('') + '</ol>'
        + '<div class="btns">' + (!r.startedAt ? '<button class="btn pri" data-start="' + z + '">' + ico('truck') + 'Start round</button>' : '') + '<button class="btn" data-sms="' + z + '">' + ico('phone') + 'SMS customers</button></div></div>' : '') + '</div>'; }).join('');
    };
    const map = mkMap($('#rd-map')); let van = null; let layer = window.L.layerGroup().addTo(map);
    const drawMap = () => {
      layer.clearLayers(); const g = groups[active]; const r = R[active];
      const farm = farmLL(); const pts = [farm, [-1.45, 37.06], [-1.385, 36.955], [-1.335, 36.895]];
      const order = stopsOf(g);
      // Farm to Industrial Area along Mombasa Road (estimated until the farm is set), then real roads between drops.
      let path = pts.concat([[-1.3045, 36.856]]); let prev = 'H-IND';
      order.forEach((x) => { const r = window.FarmRoads && x.id ? FarmRoads.road(prev, x.id, 'van') : null; path = path.concat(r && r.coords.length > 1 ? r.coords.slice(1) : [x.ll]); if (x.id) prev = x.id; });
      window.L.polyline(path, { color: '#1d6a3a', weight: 4, opacity: .8 }).addTo(layer);
      window.L.marker(farm, { icon: divI('farm-ico', UI.ico('leaf'), 28), title: 'Farm packhouse', alt: 'Farm packhouse', keyboard: false }).bindTooltip('Farm packhouse (location to confirm)').addTo(layer);
      order.forEach((x, i) => window.L.marker(x.ll, { icon: divI('pin-ico' + (r.pod[x.o.id] ? ' done' : ''), String(i + 1), 24), title: 'Drop ' + (i + 1) + ': ' + x.o.customer, keyboard: false }).bindTooltip(E(x.o.customer) + ' \u00b7 ' + E(x.o.area)).addTo(layer));
      map.fitBounds(window.L.latLngBounds(path).pad(0.12));
      if (!map._sjNote) { const n = window.L.control({ position: 'bottomleft' }); n.onAdd = () => { const d0 = document.createElement('div'); d0.className = 'leaflet-control'; d0.style.cssText = 'background:#fff;padding:4px 8px;border-radius:6px;font-size:11px;color:#3c4540'; d0.textContent = 'Farm pin is a placeholder until the location is confirmed (Settings).'; return d0; }; n.addTo(map); map._sjNote = 1; }
      const tick = () => {
        if (van) { layer.removeLayer(van); van = null; }
        if (!r.startedAt) return;
        const km = kmOf(path); const mins = km / 32 * 60 + order.length * 8; const f = Math.min(1, (Date.now() - new Date(r.startedAt)) / (mins * 60e3));
        const pos = along(path, f); const vh = db().vehicles.find((x) => x.id === r.vehicle); const dr = db().drivers.find((x) => x.id === r.driver);
        van = window.L.marker(pos, { icon: divI('van-ico', UI.ico('truck'), 30), zIndexOffset: 1000, title: 'Van position', alt: 'Van position', keyboard: false }).bindTooltip(dr.name + ' \u00b7 ' + vh.plate + ' \u00b7 ' + (f >= 1 ? 'round finished' : Math.round(f * 100) + '% of route'), { permanent: false }).addTo(layer);
      };
      tick(); timers.push(setInterval(tick, 3000));
    };
    drawList(); drawMap();
    $('#rd-list').onclick = (e) => {
      const z = e.target.closest('[data-z]'); const st = e.target.closest('[data-start]'); const pod = e.target.closest('[data-pod]'); const sms = e.target.closest('[data-sms]');
      if (st) { R[st.dataset.start].startedAt = new Date().toISOString(); groups[st.dataset.start].forEach((o) => { if (['new', 'confirmed', 'picking', 'packed'].includes(o.stage)) o.stage = 'dispatched'; }); SJ.save(); toast(ico('truck') + 'Round started. Customers get an SMS with the driver\u2019s name.'); }
      else if (pod) { const by = prompt('Received by (name)', db().orders.find((o) => o.id === pod.dataset.pod).customer.split(' ')[0]); if (by == null) return; R[active].pod[pod.dataset.pod] = { by, at: new Date().toISOString() }; const o = db().orders.find((x) => x.id === pod.dataset.pod); o.stage = 'delivered'; if (!o.invoice && o.channel === 'local') O.makeInvoice(o); SJ.save(); toast(ico('check') + o.id + ' delivered'); }
      else if (sms) { const g = groups[sms.dataset.sms]; const dr = db().drivers.find((x) => x.id === R[sms.dataset.sms].driver); modal('SMS to ' + g.length + ' customers <span class="tag-demo">demo</span>', '<p class="muted">Sent through an Africa\u2019s Talking-style gateway in the live system.</p><div style="background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:.9rem">' + E(db().config.brand) + ': your order is on its way with ' + E(dr.name) + ' (' + E(dr.phone) + '). Expected ' + E(g[0].slot.window) + '. Reply STOP to opt out.</div><ul style="margin:14px 0 0;padding-left:18px;font-size:.86rem">' + g.map((o) => '<li>' + E(o.customer) + ', ' + E(o.phone || '') + '</li>').join('') + '</ul>', '<button class="btn pri" data-mx>Send</button>'); $$('#mdl [data-mx]').forEach((b) => (b.onclick = () => { closeModal(); toast(ico('check') + 'SMS sent to ' + g.length + ' customers (demo)'); })); return; }
      else if (z) { active = z.dataset.z; timers.forEach(clearInterval); timers = []; }
      else return;
      drawList(); drawMap();
    };
    $('#rd-list').onchange = (e) => { const dv = e.target.closest('[data-dv]'); const vh = e.target.closest('[data-vh]'); if (dv) R[dv.dataset.dv].driver = dv.value; if (vh) R[vh.dataset.vh].vehicle = vh.value; SJ.save(); toast('Round updated'); drawMap(); };
  }
  const SEA = {
    suez: [[-4.06, 39.67], [-1.5, 44], [11.8, 51.5], [12.6, 43.5], [20, 38.5], [27.5, 34], [30.2, 32.55], [31.5, 32.3], [33.5, 28], [36.5, 15], [37.3, 10.5], [36.0, -5.6], [37, -9.5], [43.5, -9.8], [48.6, -5.5], [50.2, 0]],
    cape: [[-4.06, 39.67], [-12, 45], [-25.5, 35.5], [-34.9, 20], [-34.4, 18.3], [-20, 8], [0, -5], [15, -19], [28, -15], [36, -10.5], [43.5, -9.8], [48.6, -5.5], [50.2, 0]],
    gulf: [[-4.06, 39.67], [-1.5, 44], [11.8, 51.5], [14, 55], [22.5, 60], [25.4, 56.8]],
    asia: [[-4.06, 39.67], [-1.5, 47], [5.5, 70]],
  };
  function seaPath(dest) {
    const d = FL.DESTS[dest]; const R = FL.merge(FL.DEFAULT_RATES, db().rateOverrides);
    if (d.region === 'europe') return (R.reroutingActive ? SEA.cape : SEA.suez).concat([[d.lat, d.lng]]);
    if (d.region === 'gulf') return SEA.gulf.concat([[d.lat, d.lng]]);
    if (dest === 'BOM') return SEA.asia.concat([[18.95, 72.85]]);
    return SEA.asia.concat([[5.8, 80.5], [6, 95], [1.26, 103.8]]).concat(dest === 'CAN' ? [[10, 110], [22.6, 113.7]] : []);
  }
  function legPath(l, s) {
    const P = (k) => (FL.HUBS[k] ? (k === 'farm' ? farmLL() : [FL.HUBS[k].lat, FL.HUBS[k].lng]) : FL.DESTS[k] ? [FL.DESTS[k].lat, FL.DESTS[k].lng] : null);
    if (l.mode === 'sea') { if (l.to === 'dxb') return SEA.gulf.concat([[25.01, 55.06]]); return seaPath(s.dest); }
    if (l.mode === 'air') { const a = P(l.from), b = P(l.to); const out = []; for (let i = 0; i <= 20; i++) { const f = i / 20; out.push([a[0] + (b[0] - a[0]) * f + Math.sin(f * Math.PI) * 4, a[1] + (b[1] - a[1]) * f]); } return out; }
    if (l.mode === 'rail') return [[-1.3268, 36.8836], [-1.7, 37.3], [-2.5, 38.0], [-3.4, 38.6], [-4.0, 39.6]];
    if (l.from === 'farm' && l.to === 'msa') return [farmLL(), [-2.3, 37.9], [-3.4, 38.6], [-4.04, 39.66]];
    if (l.from === 'port') { const d = FL.DESTS[s.dest]; return [[d.lat - 0.3, d.lng - 0.3], [d.lat, d.lng]]; }
    const a = P(l.from), b = P(l.to); return a && b ? [a, b] : [];
  }
  // Every export shipment by stage, with its exceptions.
  function shipBoard(v, p) {
    const list = db().shipments.slice().sort((a, b) => new Date(XD.eta(a)) - new Date(XD.eta(b)));
    if (!list.length) { v.innerHTML = '<div class="card"><div class="empty">No shipments yet. Use the logistics analyser to choose a route and dispatch.<br><a class="btn pri" style="margin-top:12px" href="#analyser">Open the analyser</a></div></div>'; return; }
    const only = p.get('x') === '1';
    const rows = list.map((s) => { const o = s.orderId ? db().orders.find((x) => x.id === s.orderId) : null; return { s, o, st: XD.stage(s), ex: XD.exceptions(s, o) }; });
    const nEx = rows.filter((r) => r.ex.length).length;
    const cols = ['Farm', 'Pack-house', 'JKIA or Mombasa', 'In transit', 'Delivered'];
    const when = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const XB = { temp: ['r', 'Temperature'], late: ['a', 'Late'], docs: ['a', 'Documents'], booking: ['a', 'Booking'] };
    v.innerHTML = '<div class="bar"><span class="muted">' + list.length + ' shipments \u00b7 ' + rows.filter((r) => !r.st.done).length + ' open \u00b7 <b style="color:' + (nEx ? 'var(--red, #b42318)' : 'inherit') + '">' + nEx + ' with exceptions</b></span><label class="ck" style="margin-left:auto"><input type="checkbox" id="sb-x"' + (only ? ' checked' : '') + '> Exceptions only</label></div>'
      + '<div class="sboard">' + cols.map((c, i) => { const rs = rows.filter((r) => r.st.i === i && (!only || r.ex.length)); return '<section class="sbc' + (rs.length ? '' : ' empty') + '" aria-label="' + c + '"><h3>' + c + ' <span class="n">' + rs.length + '</span></h3>' + (rs.length ? rs.map((r) => '<a class="sbk' + (r.ex.length ? ' ex' : '') + '" href="#dispatch?tab=export&s=' + r.s.id + '"><span class="mono muted">' + r.s.id + (r.s.orderId ? ' \u00b7 ' + r.s.orderId : '') + '</span><b>' + E(r.s.destName) + '</b><small>' + E(r.o ? r.o.customer : 'No order linked') + '</small><small>' + r.s.label + ' \u00b7 ' + r.s.kg.toLocaleString('en-GB') + ' kg</small><small>' + (r.st.done ? 'Delivered ' : 'ETA ') + when(XD.eta(r.s)) + '</small>' + (r.s.booking ? '<small>' + E(r.s.booking.carrier) + ' \u00b7 ' + r.s.booking.ref + '</small>' : '') + (r.ex.length ? '<span class="xb">' + r.ex.map((x) => '<span class="b ' + XB[x.kind][0] + '" title="' + E(x.text) + '">' + XB[x.kind][1] + '</span>').join('') + '</span><small class="xt">' + E(r.ex[0].text) + '</small>' : '') + '</a>').join('') : '<p class="muted sbe">None</p>') + '</section>'; }).join('') + '</div>';
    $('#sb-x').onchange = (e) => (location.hash = '#dispatch?tab=board' + (e.target.checked ? '&x=1' : ''));
  }
  function exportTrack(v, p) {
    const list = db().shipments.slice().sort((a, b) => new Date(b.created) - new Date(a.created));
    if (!list.length) { v.innerHTML = '<div class="card"><div class="empty">No shipments yet. Use the logistics analyser to choose a route and dispatch.<br><a class="btn pri" style="margin-top:12px" href="#analyser">Open the analyser</a></div></div>'; return; }
    const s = list.find((x) => x.id === p.get('s')) || list[0]; const pr = progress(s);
    const tel = FL.telemetry(s.legs, s.group, s.seed, Date.now()); const g = FL.GROUPS[s.group]; const ord = s.orderId ? db().orders.find((o) => o.id === s.orderId) : null;
    const exc = tel.filter((t) => t.c > g.max + 2).length;
    const W = 600, H = 150, mn = Math.min(g.min - 2, ...tel.map((t) => t.c)), mx = Math.max(g.max + 4, ...tel.map((t) => t.c));
    const y = (c) => H - 10 - (c - mn) / (mx - mn) * (H - 20);
    const tchart = tel.length > 1 ? '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="width:100%;height:' + H + 'px"><rect x="0" y="' + y(g.max) + '" width="' + W + '" height="' + (y(g.min) - y(g.max)) + '" fill="var(--pri-soft)"/><polyline fill="none" stroke="#1d6a3a" stroke-width="1.8" points="' + tel.map((t, i) => (i / (tel.length - 1) * W).toFixed(1) + ',' + y(t.c).toFixed(1)).join(' ') + '"/>' + tel.filter((t) => t.c > g.max + 2).map((t) => '<circle cx="' + (tel.indexOf(t) / (tel.length - 1) * W).toFixed(1) + '" cy="' + y(t.c).toFixed(1) + '" r="3" fill="var(--red)"/>').join('') + '</svg><div style="display:flex;justify-content:space-between;font-size:.76rem" class="muted"><span>Band: ' + g.label + '</span><span>' + (exc ? exc + ' readings outside band (+2 \u00b0C)' : 'No excursions') + '</span></div>' : '<div class="empty">Logger starts when the shipment leaves the farm.</div>';
    const now = Date.now();
    const sg = XD.stage(s), al = XD.alerts(s), ups = XD.feed(s), exs = XD.exceptions(s, ord);
    const when = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const stageBar = '<div class="card stg" aria-label="Shipment stages"><ol>' + sg.steps.map((x, i) => '<li class="' + (i < sg.i || sg.done ? 'done' : i === sg.i ? 'now' : '') + '"><i>' + (i < sg.i || sg.done ? ico('check') : i + 1) + '</i><b>' + E(x.label) + '</b><small>' + E(x.note) + '</small><small class="muted">' + when(x.at) + (i > sg.i && !sg.done ? ' (planned)' : '') + '</small></li>').join('') + '</ol></div>';
    const alertCard = '<div class="card"><div class="hd"><h3>Reefer alerts</h3><span class="muted">above ' + (g.max + 2) + ' \u00b0C</span></div><div class="bd">' + (al.length ? '<ul class="alerts">' + al.map((x) => '<li><b>' + x.peak.toFixed(1) + ' \u00b0C</b> for about ' + x.minutes + ' min on the ' + E(x.mode) + ' leg<small>' + when(x.start) + '</small></li>').join('') + '</ul>' : '<p class="muted" style="margin:0">No readings above the alert line so far.</p>') + '</div></div>';
    const upCard = '<div class="card"><div class="hd"><h3>Buyer notifications</h3><span class="muted">sent to the buyer portal</span></div><div class="bd"><ul class="feed">' + (ups.length ? ups.slice(0, 6).map((u) => '<li class="' + u.kind + '"><small>' + when(u.at) + '</small>' + E(u.text) + '</li>').join('') : '<li>Nothing sent yet.</li>') + '</ul></div></div>';
    v.innerHTML = stageBar + '<div class="cols c2"><div><div class="map" id="ex-map"></div><div class="card" style="margin-top:16px"><div class="hd"><h3>Temperature log</h3><span class="btns"><span class="muted">' + tel.length + ' readings</span> <span class="tag-demo">demo logger</span>' + (ord && tel.length ? '<button class="btn s" id="ex-tpdf">' + ico('doc') + 'PDF report</button>' : '') + '</span></div><div class="bd">' + tchart + '</div></div></div>'
      + '<div style="display:grid;gap:12px;align-content:start"><div class="card"><div class="hd"><div><span class="mono muted">' + s.id + (s.orderId ? ' \u00b7 ' + s.orderId : '') + '</span><h3>' + E(s.destName) + '</h3></div>' + (sg.done ? '<span class="b g">Delivered</span>' : '<span class="b ' + (sg.i >= 2 ? 'bl' : 'a') + '">' + ['Booked', 'At the pack-house', (sg.steps[2].label === 'On the road' ? 'On the road' : 'At ' + sg.steps[2].label), 'In transit'][sg.i] + '</span>') + '</div><div class="bd"><dl class="kv"><dt>Mode</dt><dd>' + s.label + ' \u00b7 ' + s.units + '</dd>' + (s.booking ? '<dt>Booking</dt><dd>' + E(s.booking.carrier) + ' \u00b7 <span class="mono">' + s.booking.ref + '</span> <span class="tag-demo">demo</span></dd>' : '') + '<dt>Load</dt><dd>' + s.kg.toLocaleString('en-GB') + ' kg \u00b7 ' + s.crops.map((c) => FL.CROPS[c.id].name).join(', ') + '</dd><dt>Cost</dt><dd>' + M(s.costKES) + '</dd><dt>Now</dt><dd>' + pr.now + '</dd><dt>ETA</dt><dd>' + new Date(s.legs[s.legs.length - 1].end).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</dd></dl><div class="meter" style="margin-top:12px"><i style="width:' + pr.pct + '%"></i></div></div></div>'
      + (exs.length ? '<div class="card exc"><div class="hd"><h3>Exceptions</h3><span class="b r">' + exs.length + '</span></div><div class="bd"><ul class="alerts">' + exs.map((x) => '<li>' + E(x.text) + '</li>').join('') + '</ul></div></div>' : '') + alertCard + upCard
      + '<div class="card"><div class="hd"><h3>Milestones</h3><span class="muted">shared with the buyer portal</span></div><div class="bd"><ol class="tl">' + XD.milestones(s).map((m) => '<li class="' + (m.done ? 'done' : m.next ? 'now' : '') + '"><i></i><b>' + E(m.label) + '</b><small>' + new Date(m.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (m.done ? '' : ' (planned)') + (m.where ? ' \u00b7 ' + E(m.where) : '') + '</small></li>').join('') + '</ol></div></div>' + '<div class="card"><div class="hd"><h3>Legs</h3></div><div class="bd"><ol class="tl">' + s.legs.map((l) => { const st = now > new Date(l.end) ? 'done' : now >= new Date(l.start) ? 'now' : ''; const nm = (k) => (FL.HUBS[k] ? FL.HUBS[k].name : FL.DESTS[k] ? FL.DESTS[k].name : k === 'port' ? 'Destination port' : k); return '<li class="' + st + '"><i></i><b>' + ({ reefer: 'Refrigerated truck', air: 'Flight', sea: 'Sea reefer', rail: 'SGR reefer wagon', handling: 'Cold-store handling', port: 'Port handling', van: 'Van', moto: 'Courier' })[l.mode] + '</b><small>' + nm(l.from) + (l.from !== l.to ? ' \u2192 ' + nm(l.to) : '') + ' \u00b7 ' + new Date(l.start).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (l.note ? '<br>' + E(l.note) : '') + '</small></li>'; }).join('') + '</ol></div></div>'
      + '<div class="card"><div class="hd"><h3>All shipments</h3></div><div class="alist">' + list.map((x) => '<a href="#dispatch?tab=export&s=' + x.id + '" style="' + (x === s ? 'background:var(--pri-soft)' : '') + '"><span style="flex:1"><b>' + x.id + ' \u00b7 ' + E(x.destName) + '</b><small>' + x.label + ' \u00b7 ' + progress(x).now + '</small></span></a>').join('') + '</div></div></div></div>';
    if ($('#ex-tpdf')) $('#ex-tpdf').onclick = () => XD.download('temp', ord).then((n) => toast(ico('check') + 'Downloaded ' + n));
    const map = mkMap($('#ex-map')); const all = [];
    s.legs.forEach((l) => { const pts = XD.legPath(l, s); if (pts.length < 2) return; all.push(...pts); window.L.polyline(pts, { color: l.mode === 'air' ? '#1f5fae' : l.mode === 'sea' ? '#0f7d8c' : '#1d6a3a', weight: 3, dashArray: l.mode === 'air' ? '6 6' : null, opacity: .85 }).addTo(map); });
    window.L.marker(farmLL(), { icon: divI('farm-ico', UI.ico('leaf'), 28), title: 'Farm packhouse', alt: 'Farm packhouse', keyboard: false }).bindTooltip('Farm packhouse').addTo(map);
    const d = FL.DESTS[s.dest]; window.L.marker([d.lat, d.lng], { icon: divI('pin-ico done', '\u2691', 24) }).bindTooltip(d.name).addTo(map);
    if (all.length) map.fitBounds(window.L.latLngBounds(all).pad(0.1));
    let mk = null; const tick = () => { const p2 = progress(s); if (mk) map.removeLayer(mk); const w = XD.where(s); const leg = w.leg; mk = window.L.marker(w.pos, { icon: divI('van-ico', UI.ico(leg.mode === 'air' ? 'plane' : leg.mode === 'sea' ? 'ship' : 'truck'), 30), zIndexOffset: 1000, title: 'Shipment position: ' + p2.now, alt: 'Shipment position', keyboard: false }).bindTooltip(p2.now).addTo(map); };
    tick(); timers.push(setInterval(tick, 5000));
  }

  // ---------- LOGISTICS ANALYSER ----------
  let aLast = null;
  function analyser(v, p) {
    const d = db(); const ord = p.get('order') ? d.orders.find((o) => o.id === p.get('order')) : null;
    let mix = ord ? ord.lines.filter((l) => SJ.product(l.id)).map((l) => ({ id: SJ.product(l.id).crop, kg: Math.round(kgOfLine(l)) })) : [{ id: 'beans', kg: 800 }, { id: 'snowpeas', kg: 400 }];
    const dest = ord ? (ord.dest || 'NBO-WST') : 'AMS';
    const deadline = ord && ord.ship ? Math.max(1, Math.round((new Date(ord.ship.by) - Date.now()) / DAY)) : 4;
    const regions = [['Nairobi and Kenya', ['local', 'kenya']], ['Europe', ['europe']], ['Middle East', ['gulf']], ['Asia', ['asia']]];
    const cropOpts = Object.entries(FL.CROPS).map(([k, c]) => '<option value="' + k + '">' + c.name + '</option>').join('');
    v.innerHTML = '<div class="ph"><div><h2>Logistics analyser</h2><p>Compares every way to move this load: van, refrigerated truck, air from JKIA, sea reefer by road or SGR to Mombasa, and sea\u2013air through Dubai. It weighs cost per kg, transit time, cold-chain risk, shelf life left on arrival and CO2, then recommends one.</p></div><div class="btns"><a class="btn" href="#settings">' + ico('tool') + 'Rate card</a></div></div>'
      + '<div class="cols an-grid"><div class="card" style="align-self:start"><div class="hd"><h3>Shipment</h3>' + (ord ? '<span class="mono muted">' + ord.id + '</span>' : '') + '</div><div class="bd"><form id="an" style="display:grid;gap:12px">'
      + '<div class="f"><label>Destination</label><select class="in" name="dest">' + regions.map(([n, rs]) => '<optgroup label="' + n + '">' + Object.entries(FL.DESTS).filter(([, x]) => rs.includes(x.region)).map(([k, x]) => '<option value="' + k + '"' + (k === dest ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</optgroup>').join('') + '</select></div>'
      + '<div class="f"><label>Crops and kg</label><div class="crop-rows" id="an-mix"></div><button class="btn s" type="button" id="an-add" style="width:max-content;margin-top:6px">' + ico('plus') + 'Add crop</button></div>'
      + '<div class="fg"><div class="f"><label>Volume, m\u00b3 (optional)</label><input class="in" name="vol" type="number" step="0.1" min="0" placeholder="auto"></div><div class="f"><label>Deadline, days</label><input class="in" name="dl" type="number" min="1" value="' + deadline + '"></div></div>'
      + '<div class="f"><label>Priority</label><select class="in" name="pri">' + Object.entries(FL.PRIORITIES).map(([k, x]) => '<option value="' + k + '">' + x.label + '</option>').join('') + '</select></div>'
      + '<div class="f"><label>Link to order (optional)</label><select class="in" name="ord"><option value="">None</option>' + d.orders.filter((o) => !['delivered', 'cancelled'].includes(o.stage)).map((o) => '<option value="' + o.id + '"' + (ord && o.id === ord.id ? ' selected' : '') + '>' + o.id + ' \u00b7 ' + E(o.customer) + '</option>').join('') + '</select></div>'
      + '<button class="btn pri">' + ico('globe') + 'Compare options</button></form></div></div><div id="an-out"></div></div>';
    const mixEl = $('#an-mix');
    const drawMix = () => { mixEl.innerHTML = mix.map((m, i) => '<div class="crop-row"><select class="in" data-i="' + i + '" data-f="id" aria-label="Crop">' + cropOpts.replace('value="' + m.id + '"', 'value="' + m.id + '" selected') + '</select><input class="in" type="number" min="0" data-i="' + i + '" data-f="kg" value="' + m.kg + '" aria-label="kg"><button class="ib" type="button" data-rm="' + i + '" aria-label="Remove">' + ico('x') + '</button></div>').join(''); };
    drawMix();
    mixEl.oninput = mixEl.onchange = (e) => { const t = e.target; if (t.dataset.i == null) return; mix[+t.dataset.i][t.dataset.f] = t.dataset.f === 'kg' ? +t.value || 0 : t.value; };
    mixEl.onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b && mix.length > 1) { mix.splice(+b.dataset.rm, 1); drawMix(); } };
    $('#an-add').onclick = () => { mix.push({ id: 'cabbage', kg: 200 }); drawMix(); };
    $('#an').onsubmit = (e) => { e.preventDefault(); run(); };
    // Linking an order loads its destination, crops and deadline.
    $('#an [name=ord]').onchange = (e) => (location.hash = '#analyser' + (e.target.value ? '?order=' + e.target.value : ''));
    const run = () => {
      const f = $('#an'); const kg = mix.reduce((s, m) => s + (+m.kg || 0), 0);
      if (!kg) { toast('Enter at least one crop with a weight'); return; }
      const res = FL.analyse({ destination: f.dest.value, weightKg: kg, volumeM3: +f.vol.value || 0, crops: mix.filter((m) => m.kg > 0), deadlineDays: +f.dl.value || null, priority: f.pri.value }, d.rateOverrides, SJ.roadOpts());
      aLast = { res, orderId: f.ord.value || null };
      const b = res.best; const fx = res.rates.fx.USD;
      const metric = (lbl, val, sub) => '<div class="m"><small>' + lbl + '</small><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
      const ring = (sc) => '<svg class="ring" viewBox="0 0 42 42"><circle cx="21" cy="21" r="17" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="21" cy="21" r="17" fill="none" stroke="' + (sc >= 60 ? 'var(--pri-2)' : sc >= 35 ? '#d99a1e' : 'var(--red)') + '" stroke-width="4" stroke-dasharray="' + (sc / 100 * 106.8).toFixed(1) + ' 200" transform="rotate(-90 21 21)" stroke-linecap="round"/><text x="21" y="25" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">' + sc + '</text></svg>';
      const legLbl = { reefer: 'Reefer truck', air: 'Air', sea: 'Sea', rail: 'SGR rail', handling: 'Cold store', port: 'Port', van: 'Van', moto: 'Courier' };
      $('#an-out').innerHTML = (b ? '<div class="card" style="margin-bottom:12px;border-color:var(--pri-2)"><div class="bd" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="b g nodot" style="height:26px">Recommended</span><div style="flex:1;min-width:240px"><h3 style="font-size:1.15rem">' + b.label + ' to ' + E(res.dest.name) + '</h3><span class="muted">' + M(b.costKES) + ' all in (' + M(b.costPerKgKES) + ' per kg, about US$' + (b.costPerKgKES / fx).toFixed(2) + '), ' + b.transitDays.toFixed(1) + ' days door to door, ' + Math.max(0, b.shelfMarginDays).toFixed(1) + ' spare days of shelf life on arrival. Priority: ' + res.priority.toLowerCase() + '.</span></div><button class="btn pri" data-go="' + res.options.indexOf(b) + '">' + ico('truck') + 'Dispatch with this option</button></div></div>' : '')
        + (res.warnings.length ? '<div class="card" style="margin-bottom:12px"><div class="alist">' + res.warnings.map((w) => '<div class="it"><span class="ic a">' + ico('help') + '</span><span>' + E(w) + '</span></div>').join('') + '</div></div>' : '')
        + '<div class="opts">' + res.options.map((o, i) => '<div class="opt' + (o === b ? ' best' : '') + (!o.viable || !o.onTime ? ' bad' : '') + '"><div class="nm"><b>' + ico(o.mode.includes('sea') ? 'ship' : o.mode === 'air' ? 'plane' : 'truck') + o.label + '</b><small>' + o.units + '</small></div>'
          + metric('Cost per kg', M(o.costPerKgKES), 'US$' + (o.costPerKgKES / fx).toFixed(2)) + metric('Total', M(o.costKES)) + metric('Transit', o.transitDays < 1 ? Math.round(o.transitDays * 24) + ' h' : o.transitDays.toFixed(1) + ' d') + metric('Cold-chain risk', o.risk + '/100', o.risk < 25 ? 'low' : o.risk < 50 ? 'medium' : 'high') + metric('Shelf life left', (o.shelfMarginDays >= 0 ? '+' : '') + o.shelfMarginDays.toFixed(1) + ' d', 'after buyer\u2019s ' + (res.dest.region === 'local' ? 2 : res.rates.buyerShelfDays) + ' d') + metric('CO2', (o.co2Kg >= 1000 ? (o.co2Kg / 1000).toFixed(1) + ' t' : Math.round(o.co2Kg) + ' kg'), o.co2PerKg.toFixed(2) + ' kg per kg')
          + '<div class="score">' + ring(o.score) + (o.viable && o.onTime ? '<button class="btn s" data-go="' + i + '">Dispatch</button>' : '') + '</div>'
          + (o.issues.length || o.riskNotes.length ? '<div class="issues">' + o.issues.map((x) => '<span class="b r nodot">' + E(x) + '</span>').join('') + o.riskNotes.map((x) => '<span class="b nodot">' + E(x) + '</span>').join('') + '</div>' : '')
          + '<div class="legs">' + o.legs.map((l) => '<span' + (l.src === 'road' || l.src === 'mixed' ? ' title="Road distance and time from the Pentarch Route Engine (OpenStreetMap roads)"' : '') + '>' + legLbl[l.mode] + (l.km ? ' ' + Math.round(l.km).toLocaleString('en-GB') + ' km' : '') + (l.src === 'road' || l.src === 'mixed' ? ' <b style="color:var(--pri)">road</b>' : '') + ' \u00b7 ' + (l.hours >= 48 ? Math.round(l.hours / 24) + ' d' : Math.round(l.hours) + ' h') + (l.costKES ? ' \u00b7 ' + M(l.costKES) : '') + '</span>').join(ico('right')) + (o.paperKES ? '<span>Documents \u00b7 ' + M(o.paperKES) + '</span>' : '') + '</div></div>').join('') + '</div>'
        + '<div class="btns" style="margin-top:12px"><button class="btn" id="an-xl">' + ico('doc') + 'Export comparison (Excel)</button><small class="muted">Road legs: ' + (res.roads === 'rate card' ? 'rate-card distances' : 'Pentarch Route Engine on OpenStreetMap roads (first mile from the farm estimated until its location is set)') + '. Chargeable air weight ' + Math.round(res.chargeableKg).toLocaleString('en-GB') + ' kg. Rates are indicative; see Settings.</small></div>';
      $$('#an-out [data-go]').forEach((btn) => (btn.onclick = () => dispatchOpt(res.options[+btn.dataset.go])));
      $('#an-xl').onclick = () => xlsx((wb) => {
        const ws = wb.addWorksheet('Comparison');
        headerRow(ws, [{ header: 'Option', key: 'o', width: 28 }, { header: 'Total KES', key: 't', width: 14 }, { header: 'Weight kg', key: 'w', width: 11 }, { header: 'KES per kg', key: 'k', width: 12 }, { header: 'US$ per kg', key: 'u', width: 12 }, { header: 'Transit days', key: 'd', width: 12 }, { header: 'Risk /100', key: 'r', width: 10 }, { header: 'Shelf margin days', key: 's', width: 16 }, { header: 'CO2 kg', key: 'c', width: 11 }, { header: 'Score', key: 'sc', width: 8 }, { header: 'Viable?', key: 'v', width: 9 }, { header: 'vs cheapest', key: 'x', width: 12 }]);
        const n = res.options.length + 1;
        res.options.forEach((o, i) => { const r = i + 2; ws.addRow({ o: o.label, t: o.costKES, w: res.input.weightKg, k: { formula: 'B' + r + '/C' + r }, u: { formula: 'D' + r + '/' + fx }, d: +o.transitDays.toFixed(2), r: o.risk, s: +o.shelfMarginDays.toFixed(1), c: Math.round(o.co2Kg), sc: o.score, v: { formula: 'IF(H' + r + '>=0,"Yes","No")' }, x: { formula: 'D' + r + '/MIN($D$2:$D$' + n + ')-1' } }); });
        ws.getColumn('t').numFmt = '#,##0'; ws.getColumn('k').numFmt = '#,##0'; ws.getColumn('u').numFmt = '0.00'; ws.getColumn('x').numFmt = '0%';
        ws.addRow({}); ws.addRow({ o: 'Destination: ' + res.dest.name }); ws.addRow({ o: 'Crops: ' + res.input.crops.map((c) => FL.CROPS[c.id].name + ' ' + c.kg + ' kg').join(', ') });
      }, 'farmgate-logistics-comparison.xlsx');
    };
    run();
  }
  function dispatchOpt(opt) {
    const { res, orderId } = aLast;
    const start = new Date(Date.now() + 2 * 3600e3); start.setMinutes(0, 0, 0);
    const legs0 = FL.plan(opt, start.toISOString()); const main = legs0.find((l) => l.mode === 'air' || l.mode === 'sea'); const kind = main ? main.mode : 'road';
    const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    // Step 1: book the carrier or forwarder
    modal('Dispatch: ' + opt.label, '<ol class="steps"><li class="on">1. Book</li><li>2. Documents</li></ol><dl class="kv"><dt>Destination</dt><dd>' + E(res.dest.name) + '</dd><dt>Load</dt><dd>' + res.input.weightKg.toLocaleString('en-GB') + ' kg, ' + opt.units + '</dd><dt>Freight cost</dt><dd>' + M(opt.costKES) + '</dd><dt>Transit</dt><dd>' + opt.transitDays.toFixed(1) + ' days</dd></dl>'
      + '<div class="fg" style="margin-top:14px"><div class="f"><label for="dp-car">' + (kind === 'air' ? 'Air forwarder or airline' : kind === 'sea' ? 'Sea forwarder or shipping line' : 'Haulier') + '</label><select class="in" id="dp-car">' + SJ.CARRIERS[kind].map((c) => '<option>' + c + '</option>').join('') + '</select></div><div class="f"><label for="dp-start">Leaves the farm</label><input class="in" type="datetime-local" id="dp-start" value="' + local(start) + '"></div><div class="f"><label>Order</label><input class="in" value="' + (orderId || 'Not linked') + '" disabled aria-label="Order"></div></div>'
      + '<p class="muted" style="font-size:.84rem">Sends the booking request and creates a tracked shipment with a leg-by-leg plan and a reefer logger. <span class="tag-demo">demo booking</span></p>', '<button class="btn" data-mx>Cancel</button><button class="btn pri" id="dp-go">Book and create shipment</button>');
    $('#dp-go').onclick = () => {
      const st = new Date($('#dp-start').value).toISOString();
      const s = O.makeShipment(opt, res, orderId, st, $('#dp-car').value); db().shipments.unshift(s);
      const o = orderId && db().orders.find((x) => x.id === orderId); if (o) { o.shipment = s.id; if (o.channel === 'export' && ['confirmed', 'documents', 'quoted', 'enquiry'].includes(o.stage)) o.stage = 'documents'; }
      SJ.save(); toast(ico('check') + 'Booked with ' + s.booking.carrier + ', ' + s.booking.ref);
      // Step 2: the document pack
      const sea = s.booking.kind === 'sea';
      const docs = [['proforma', 'Pro-forma invoice', 'Prices, Incoterm and payment terms for the buyer'], ['packing', 'Packing list', 'Cartons, net and gross weights, lot codes'], ['phytocheck', 'Phyto request checklist', 'What KEPHIS needs before the inspection'], ['awb', sea ? 'Bill of lading (placeholder)' : 'Airway bill (placeholder)', 'Filled in until the ' + (sea ? 'shipping line' : 'airline') + ' issues it']];
      modal('Documents for ' + s.id, '<ol class="steps"><li class="done">1. Booked</li><li class="on">2. Documents</li></ol><div class="bk"><span><b>' + E(s.booking.carrier) + '</b> \u00b7 ref <span class="mono">' + s.booking.ref + '</span></span><small>Cut-off ' + new Date(s.booking.cutoff).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' \u00b7 leaves the farm ' + new Date(s.legs[0].start).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</small></div>'
        + (o ? '<div class="dlist">' + docs.map(([k, t, h]) => '<div class="doc"><span class="di">' + ico('doc') + '</span><div style="flex:1"><b>' + t + '</b><small>' + h + '</small></div><button class="btn s" data-dl="' + k + '">PDF</button></div>').join('') + '</div>'
          : '<p class="muted">This shipment is not linked to an export order, so there is no buyer or price list for the documents. Link it from the order to generate the pack.</p>'),
        '<button class="btn" data-mx>Close</button><a class="btn pri" href="#dispatch?tab=export&s=' + s.id + '" id="dp-track">Open tracking</a>');
      $$('#mdl [data-dl]').forEach((b) => (b.onclick = () => { b.disabled = true; XD.download(b.dataset.dl, o).then((n) => toast(ico('check') + 'Downloaded ' + n)).finally(() => { b.disabled = false; }); }));
      $('#dp-track').onclick = () => closeModal();
    };
  }


  Object.assign(O.mods, { harvest, packhouse, coldroom, docs, dispatch, analyser });
  O.start();
})();
