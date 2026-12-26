/*
 * Export documents, shipment milestones and temperature reports, shared by the buyer portal
 * (farm-shop/buyer.html) and the back office (farm-ops). PDFs are built with jsPDF + autoTable in Onest.
 * Pentarch FarmGate, by Pentarch Systems.
 */
(function () {
  'use strict';
  const FL = () => window.FarmLogistics;
  const HS = { cabbage: '0704.90', capsicum: '0709.60', cucumber: '0707.00', courgette: '0709.93', beans: '0708.20', snowpeas: '0708.10', carrots: '0706.10', onion: '0703.10', avocado: '0804.40' };
  const CTN = { cabbage: 20, capsicum: 5, cucumber: 6, courgette: 5, beans: 4, snowpeas: 3, carrots: 10, onion: 25, avocado: 4 };
  const PACK = { cabbage: '20 kg mesh bag', capsicum: '5 kg carton', cucumber: '6 kg carton', courgette: '5 kg carton', beans: '4 kg carton', snowpeas: '3 kg carton', carrots: '10 kg carton', onion: '25 kg mesh bag', avocado: '4 kg carton' };
  // Sea or air: the booked shipment decides once there is one; before that, the Incoterm.
  const isSea = (o) => { const s = o && o.shipment && window.SJ ? SJ.db.shipments.find((x) => x.id === o.shipment) : null; if (s) return s.legs.some((l) => l.mode === 'sea'); return ['FOB', 'CIF'].includes(o.incoterm); };
  const place = (k, s) => { const L = FL(); if (k === 'port' && s) { const d = L.DESTS[s.dest]; return d ? d.port : 'Destination port'; } return L.HUBS[k] ? L.HUBS[k].name : L.DESTS[k] ? L.DESTS[k].name : k; };

  // ---------- milestones ----------
  function milestones(s) {
    const L = FL(); const R = L.merge(L.DEFAULT_RATES, (window.SJ && SJ.db.rateOverrides) || {});
    const legs = s.legs; const at = (t) => new Date(t).getTime(); const out = [];
    const add = (label, t, where, note) => out.push({ label, at: new Date(t).toISOString(), where, note: note || '' });
    const d = L.DESTS[s.dest] || {};
    legs.forEach((l, i) => {
      if (i === 0) add('Left the farm packhouse', l.start, 'Farm', 'Pre-cooled, loaded at ' + ({ A: '1', B: '7', C: '13', D: '2' }[s.group] || '2') + ' \u00b0C');
      if (l.mode === 'reefer' && l.to === 'jkia') add('Arrived at JKIA cold store', l.end, 'JKIA, Nairobi');
      if (l.mode === 'handling' && l.from === 'jkia') add('Accepted by the airline, built up on pallets', at(l.end) - 2 * 3600e3, 'JKIA, Nairobi', 'Airway bill issued');
      if (l.mode === 'air') { const fh = l.from === 'dxb' ? 7 : (R.airFlightHours[s.region || d.region] || 8); add('Departed ' + (l.from === 'dxb' ? 'Dubai' : 'Nairobi'), l.start, l.from === 'dxb' ? 'DXB' : 'NBO'); add('Landed at ' + (d.airport || 'destination'), at(l.start) + fh * 3600e3, d.airport || ''); add('Cleared customs and delivered', l.end, d.name || '', 'Phyto and documents checked at the border'); }
      if (l.mode === 'rail') { add('Departed Nairobi ICD by SGR reefer wagon', l.start, 'Nairobi ICD'); add('Arrived at Mombasa', l.end, 'Mombasa'); }
      if (l.mode === 'reefer' && l.to === 'msa') add('Gated in at Mombasa port, reefer plugged in', l.end, 'Mombasa');
      if (l.mode === 'port' && l.from === 'msa') add('Loaded on the vessel', l.end, 'Mombasa', 'Bill of lading issued');
      if (l.mode === 'sea') add(l.to === 'dxb' ? 'Discharged at Jebel Ali' : 'Arrived at ' + (d.port || 'port'), l.end, l.to === 'dxb' ? 'Jebel Ali' : d.port || '');
      if (l.mode === 'handling' && l.from === 'dxb') add('Re-palletised in a Dubai cold store', l.end, 'Dubai');
      if (l.mode === 'reefer' && l.from === 'port') add('Delivered to the buyer\u2019s cold store', l.end, d.name || '');
      if ((l.mode === 'reefer' || l.mode === 'van') && i === 0 && legs.length === 1) add('Delivered', l.end, place(l.to));
    });
    const now = Date.now();
    out.sort((a, b) => at(a.at) - at(b.at));
    out.forEach((m) => { m.done = at(m.at) <= now; });
    const next = out.find((m) => !m.done); if (next) next.next = true;
    return out;
  }
  function eta(s) { return s.legs[s.legs.length - 1].end; }

  // ---------- stage, alerts, updates and exceptions (shared by FarmGate and the buyer portal) ----------
  // Five stops on the map timeline: farm, pack-house, JKIA or Mombasa, in transit, destination.
  function stage(s, now) {
    now = now || Date.now(); const L = s.legs; const t0 = +new Date(L[0].start), tEnd = +new Date(L[L.length - 1].end);
    const m = L.find((l) => l.mode === 'air' || l.mode === 'sea'); const tMain = m ? +new Date(m.start) : t0;
    const d = FL().DESTS[s.dest] || {};
    const hub = m ? (m.mode === 'air' ? 'JKIA' : 'Mombasa port') : 'On the road';
    const steps = [
      { key: 'farm', label: 'Farm', note: 'Harvested and graded', at: t0 - 10 * 3600e3 },
      { key: 'pack', label: 'Pack-house', note: 'Pre-cooled and packed', at: t0 - 3 * 3600e3 },
      { key: 'hub', label: hub, note: m ? (m.mode === 'air' ? 'Cold store, airline acceptance' : 'Gated in, reefer plugged in') : 'Reefer truck', at: t0 },
      { key: 'transit', label: 'In transit', note: m ? (m.mode === 'air' ? 'On the flight' : 'On the vessel') : 'On the road', at: tMain },
      { key: 'dest', label: d.name ? d.name.split(',')[0] : 'Destination', note: 'Buyer\u2019s cold store', at: tEnd },
    ];
    let i = now >= tEnd ? 4 : (m && now >= tMain) ? 3 : now >= t0 ? 2 : now >= t0 - 3 * 3600e3 ? 1 : 0;
    return { i, steps, done: i === 4 };
  }
  // Reefer alerts: runs of readings more than 2 degrees above the top of the crop's band (the same rule as the temperature report).
  function alerts(s, upTo) {
    const t = temps(s, upTo); if (!t.series.length) return [];
    const lim = t.g.max + 2; const out = []; let cur = null;
    // Readings back in range for under 40 minutes do not close an alert: one ramp exposure is one alert.
    t.series.forEach((x) => { if (x.c > lim) { if (cur && new Date(x.t) - new Date(cur.end) <= 40 * 6e4) { cur.end = x.t; cur.peak = Math.max(cur.peak, x.c); } else { cur = { start: x.t, end: x.t, peak: x.c, leg: x.leg }; out.push(cur); } } });
    return out.map((a) => Object.assign(a, { limit: t.g.max, minutes: Math.max(10, Math.round((new Date(a.end) - new Date(a.start)) / 6e4) + 10), mode: (s.legs[a.leg - 1] || {}).mode || '' }));
  }
  // What the buyer is told: booking, each milestone as it happens, and every temperature alert.
  function updates(s, now) {
    now = now || Date.now(); const out = [];
    if (s.booking) out.push({ at: s.booking.at || s.created, kind: 'booking', text: 'Space booked with ' + s.booking.carrier + ', ref ' + s.booking.ref + '. Cut-off ' + new Date(s.booking.cutoff).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' });
    milestones(s).filter((m) => m.done).forEach((m) => out.push({ at: m.at, kind: 'milestone', text: m.label + (m.where ? ', ' + m.where : '') + '.' }));
    alerts(s, now).forEach((a) => out.push({ at: a.start, kind: 'alert', text: 'Temperature reached ' + a.peak.toFixed(1) + ' \u00b0C on the ' + ({ air: 'flight', sea: 'voyage', reefer: 'reefer truck', handling: 'handling', rail: 'rail', port: 'port' }[a.mode] || a.mode) + ' leg (band up to ' + a.limit + ' \u00b0C) for about ' + a.minutes + ' min, then came back into range.' }));
    return out.filter((u) => new Date(u.at) <= now).sort((a, b) => new Date(b.at) - new Date(a.at));
  }
  // The notification log without repeating the milestone timeline: booking, alerts and the latest milestone.
  function feed(s, now) { const u = updates(s, now); const last = u.find((x) => x.kind === 'milestone'); return u.filter((x) => x.kind !== 'milestone' || x === last); }
  function exceptions(s, o, now) {
    now = now || Date.now(); const out = []; const st = stage(s, now);
    const al = alerts(s, now); if (al.length) out.push({ kind: 'temp', text: al.length + ' temperature alert' + (al.length > 1 ? 's' : '') + ', peak ' + Math.max(...al.map((a) => a.peak)).toFixed(1) + ' \u00b0C' });
    if (o && o.ship && o.ship.by && new Date(eta(s)) > new Date(new Date(o.ship.by).setHours(23, 59, 0, 0))) out.push({ kind: 'late', text: 'Arrives after the buyer\u2019s required date (' + new Date(o.ship.by).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ')' });
    if (o && st.i < 3) { const miss = docList(o).filter((d) => ['invoice', 'packing', 'phyto', 'origin'].includes(d.id) && !d.ok); if (miss.length && now > new Date(s.legs[0].start) - 24 * 3600e3) out.push({ kind: 'docs', text: 'Documents outstanding: ' + miss.map((d) => d.name.replace(/ (record|details)$/, '').toLowerCase()).join(', ') }); }
    if (!s.booking) out.push({ kind: 'booking', text: 'No carrier booked' });
    return out;
  }

  // ---------- temperatures ----------
  function temps(s, upTo) {
    const L = FL(); const g = L.GROUPS[s.group] || L.GROUPS.A;
    const series = L.telemetry(s.legs, s.group, s.seed, upTo || Date.now());
    if (!series.length) return { series, g, stats: null };
    const vals = series.map((x) => x.c); const step = series.length > 1 ? (new Date(series[1].t) - new Date(series[0].t)) / 6e4 : 0;
    const out = series.filter((x) => x.c > g.max + 2 || x.c < g.min - 1);
    return { series, g, stats: { min: Math.min(...vals), max: Math.max(...vals), mean: vals.reduce((a, b) => a + b, 0) / vals.length, outCount: out.length, outMinutes: Math.round(out.length * step), readings: series.length } };
  }
  function tempSVG(t, h) {
    h = h || 150; const W = 600; if (!t.series.length) return '';
    const mn = Math.min(t.g.min - 2, t.stats.min), mx = Math.max(t.g.max + 4, t.stats.max); const y = (c) => h - 10 - (c - mn) / (mx - mn) * (h - 20);
    const pts = t.series.map((p, i) => (i / Math.max(1, t.series.length - 1) * W).toFixed(1) + ',' + y(p.c).toFixed(1)).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'px" role="img" aria-label="Temperature log"><rect x="0" y="' + y(t.g.max) + '" width="' + W + '" height="' + (y(t.g.min) - y(t.g.max)) + '" fill="#e6f2ea"/><polyline fill="none" stroke="#1d6a3a" stroke-width="1.8" points="' + pts + '"/>' + t.series.map((p, i) => (p.c > t.g.max + 2 ? '<circle cx="' + (i / Math.max(1, t.series.length - 1) * W).toFixed(1) + '" cy="' + y(p.c).toFixed(1) + '" r="3" fill="#b42318"/>' : '')).join('') + '</svg>';
  }

  // ---------- documents available to the buyer ----------
  function docList(o) {
    const st = (SJ.db.docs || {})[o.id] || {}; const s = o.shipment ? SJ.db.shipments.find((x) => x.id === o.shipment) : null;
    const started = s && new Date(s.legs[0].start) <= Date.now();
    return [
      { id: 'proforma', name: 'Pro-forma invoice', ok: true, why: '' },
      { id: 'invoice', name: 'Commercial invoice', ok: !!st.invoice, why: 'Issued when the goods are packed' },
      { id: 'packing', name: 'Packing list', ok: !!st.packing, why: 'Issued when the goods are packed' },
      { id: 'phyto', name: 'Phytosanitary certificate record', ok: typeof st.phyto === 'string', why: 'Issued by KEPHIS within 14 days of dispatch' },
      { id: 'origin', name: 'Certificate of origin details', ok: !!st.origin, why: 'Issued by the chamber of commerce before dispatch' },
      { id: 'awb', name: isSea(o) ? 'Bill of lading details' : 'Airway bill details', ok: !!st.awb && !!s, why: isSea(o) ? 'Issued when the vessel sails' : 'Issued when the airline accepts the cargo' },
      { id: 'spray', name: 'Spray and harvest-interval record', ok: true, why: '' },
      { id: 'mrl', name: 'Residue (MRL) test record', ok: !!st.mrl, why: 'Lab sample taken at harvest; result usually back in 3 to 5 working days' },
      { id: 'temp', name: 'Temperature log report', ok: !!started, why: 'Starts when the shipment leaves the farm' },
    ];
  }


  // ---------- route geometry for maps ----------
  const SEA = {
    suez: [[-4.06, 39.67], [-1.5, 44], [11.8, 51.5], [12.6, 43.5], [20, 38.5], [27.5, 34], [30.2, 32.55], [31.5, 32.3], [33.5, 28], [36.5, 15], [37.3, 10.5], [36.0, -5.6], [37, -9.5], [43.5, -9.8], [48.6, -5.5], [50.2, 0]],
    cape: [[-4.06, 39.67], [-12, 45], [-25.5, 35.5], [-34.9, 20], [-34.4, 18.3], [-20, 8], [0, -5], [15, -19], [28, -15], [36, -10.5], [43.5, -9.8], [48.6, -5.5], [50.2, 0]],
    gulf: [[-4.06, 39.67], [-1.5, 44], [11.8, 51.5], [14, 55], [22.5, 60], [25.4, 56.8]],
    asia: [[-4.06, 39.67], [-1.5, 47], [5.5, 70]],
  };
  function farmLL() { const c = SJ.db.config; return [c.lat || FL().HUBS.farm.lat, c.lng || FL().HUBS.farm.lng]; }
  function seaPath(dest) {
    const L = FL(); const d = L.DESTS[dest]; const R = L.merge(L.DEFAULT_RATES, SJ.db.rateOverrides || {});
    if (d.region === 'europe') return (R.reroutingActive ? SEA.cape : SEA.suez).concat([[d.lat, d.lng]]);
    if (d.region === 'gulf') return SEA.gulf.concat([[d.lat, d.lng]]);
    if (dest === 'BOM') return SEA.asia.concat([[18.95, 72.85]]);
    return SEA.asia.concat([[5.8, 80.5], [6, 95], [1.26, 103.8]]).concat(dest === 'CAN' ? [[10, 110], [22.6, 113.7]] : []);
  }
  function legPath(l, s) {
    const L = FL(); const P = (k) => (k === 'farm' ? farmLL() : L.HUBS[k] ? [L.HUBS[k].lat, L.HUBS[k].lng] : L.DESTS[k] ? [L.DESTS[k].lat, L.DESTS[k].lng] : null);
    if (l.coords && l.coords.length > 1) return l.coords;
    if (l.mode === 'sea') return l.to === 'dxb' ? SEA.gulf.concat([[25.01, 55.06]]) : seaPath(s.dest);
    if (l.mode === 'air') { const a = P(l.from), b = P(l.to); const out = []; for (let i = 0; i <= 24; i++) { const f = i / 24; out.push([a[0] + (b[0] - a[0]) * f + Math.sin(f * Math.PI) * 4, a[1] + (b[1] - a[1]) * f]); } return out; }
    if (l.mode === 'rail') return [[-1.3268, 36.8836], [-1.7, 37.3], [-2.5, 38.0], [-3.4, 38.6], [-4.0, 39.6]];
    if (l.from === 'farm' && l.to === 'msa') return [farmLL(), [-2.3, 37.9], [-3.4, 38.6], [-4.04, 39.66]];
    if (l.from === 'port') { const d = L.DESTS[s.dest]; return [[d.lat - 0.3, d.lng - 0.3], [d.lat, d.lng]]; }
    const a = P(l.from), b = P(l.to); return a && b ? [a, b] : [];
  }
  function along(pts, f) {
    const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let t = f * tot; for (let i = 0; i < seg.length; i++) { if (t <= seg[i]) { const k = seg[i] ? t / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } t -= seg[i]; }
    return pts[pts.length - 1];
  }
  // where the shipment is now: { leg, f, pos, done, pct }
  function where(s) {
    const now = Date.now(); const t0 = new Date(s.legs[0].start).getTime(), t1 = new Date(s.legs[s.legs.length - 1].end).getTime();
    const leg = s.legs.find((l) => now >= new Date(l.start) && now <= new Date(l.end)) || (now > t1 ? s.legs[s.legs.length - 1] : s.legs[0]);
    let f = now > t1 ? 1 : now < t0 ? 0 : (now - new Date(leg.start)) / (new Date(leg.end) - new Date(leg.start));
    if (leg.mode === 'air' && now <= t1) { const L = FL(); const R = L.merge(L.DEFAULT_RATES, SJ.db.rateOverrides || {}); const fh = leg.from === 'dxb' ? 7 : (R.airFlightHours[s.region] || 8); f = Math.min(1, (now - new Date(leg.start)) / (fh * 3600e3)); }
    const pts = legPath(leg, s);
    return { leg, f, pos: pts.length ? along(pts, Math.max(0, Math.min(1, f))) : farmLL(), done: now > t1, started: now >= t0, pct: Math.max(0, Math.min(100, (now - t0) / (t1 - t0) * 100)) };
  }

  // ---------- PDF ----------
  let fontReady = false;
  function newDoc() {
    const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    if (window.ONEST_TTF) {
      doc.addFileToVFS('Onest-Regular.ttf', ONEST_TTF.r); doc.addFont('Onest-Regular.ttf', 'Onest', 'normal');
      doc.addFileToVFS('Onest-SemiBold.ttf', ONEST_TTF.b); doc.addFont('Onest-SemiBold.ttf', 'Onest', 'bold');
      doc.setFont('Onest', 'normal'); fontReady = true;
    }
    return doc;
  }
  const F = (doc, w) => doc.setFont(fontReady ? 'Onest' : 'times', w || 'normal');
  const money = (v, c) => SJ.money(v, c);
  function head(doc, title, num, sub) {
    const c = SJ.db.config; const W = 210;
    doc.setFillColor(18, 48, 28); doc.rect(0, 0, W, 4, 'F');
    F(doc, 'bold'); doc.setFontSize(16); doc.setTextColor(31, 74, 44); doc.text(c.brand, 15, 18);
    F(doc); doc.setFontSize(8.5); doc.setTextColor(90, 101, 94);
    doc.text([c.collection, c.phone + '  \u00b7  ' + c.email, 'KRA PIN: on file  \u00b7  AFA export licence: on file'], 15, 24);
    F(doc, 'bold'); doc.setFontSize(15); doc.setTextColor(22, 27, 24); doc.text(title, W - 15, 18, { align: 'right' });
    F(doc); doc.setFontSize(9); doc.setTextColor(90, 101, 94); doc.text([num, sub || SJ.fmtDate(new Date())].filter(Boolean), W - 15, 24, { align: 'right' });
    doc.setDrawColor(29, 106, 58); doc.setLineWidth(0.6); doc.line(15, 36, W - 15, 36);
    return 44;
  }
  function parties(doc, o, y) {
    const d = FL().DESTS[o.dest] || {};
    F(doc, 'bold'); doc.setFontSize(9); doc.setTextColor(22, 27, 24); doc.text('Buyer / consignee', 15, y); doc.text('Terms', 110, y);
    F(doc); doc.setTextColor(60, 69, 64);
    doc.text([o.customer, o.contact || '', o.email || '', o.area || ''].filter(Boolean), 15, y + 5);
    doc.text(['Incoterm: ' + o.incoterm + ' ' + (o.incoterm === 'FCA' ? 'JKIA, Nairobi' : o.incoterm === 'FOB' ? 'Mombasa' : o.incoterm === 'CPT' ? (d.airport || '') : (d.port || '')) + ' (Incoterms 2020)', 'Destination: ' + (d.name || o.area), 'Required by: ' + SJ.fmtDate(o.ship.by), 'Payment: ' + (o.pay ? o.pay.method : ''), 'Currency: ' + o.currency], 110, y + 5);
    return y + 32;
  }
  function foot(doc, note) {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); F(doc); doc.setFontSize(7.5); doc.setTextColor(140, 149, 142); if (note) doc.text(doc.splitTextToSize(note, 180), 15, 278); doc.text(SJ.db.config.brand + '  \u00b7  Page ' + i + ' of ' + n, 195, 290, { align: 'right' }); }
  }
  const table = (doc, y, head, body, extra) => { doc.autoTable(Object.assign({ startY: y, head: [head], body, theme: 'grid', styles: { font: fontReady ? 'Onest' : 'times', fontSize: 8.5, cellPadding: 2.2, lineColor: [210, 216, 211], textColor: [22, 27, 24] }, headStyles: { fillColor: [230, 242, 234], textColor: [19, 74, 40], fontStyle: 'bold' }, margin: { left: 15, right: 15 } }, extra || {})); return doc.lastAutoTable.finalY + 6; };
  // The lot an order shipped from: harvested before the shipment left. Older orders get their lot record rebuilt and saved, so the code still traces.
  function lotFor(o, pid) {
    const s = o.shipment ? SJ.db.shipments.find((x) => x.id === o.shipment) : null; if (!s) return SJ.latestBatch(pid);
    const t0 = new Date(s.legs[0].start).getTime();
    const prior = SJ.db.batches.filter((b) => b.product === pid && new Date(b.harvested).getTime() <= t0).sort((a, b) => new Date(b.harvested) - new Date(a.harvested))[0];
    if (prior && t0 - new Date(prior.harvested).getTime() < 4 * 864e5) return prior;
    const tpl = SJ.latestBatch(pid); if (!tpl) return null;
    const h = new Date(t0 - 20 * 3600e3); const shift = h.getTime() - new Date(tpl.harvested).getTime(); const p = SJ.product(pid);
    const code = 'SJ-' + SJ.ymd(h) + '-' + p.code;
    let b = SJ.db.batches.find((x) => x.code === code);
    if (!b) {
      const mv = (d) => SJ.iso(new Date(new Date(d).getTime() + shift));
      b = Object.assign({}, tpl, { code, harvested: SJ.iso(h), planted: mv(tpl.planted), coldIn: mv(tpl.coldIn), sprays: tpl.sprays.map((x) => Object.assign({}, x, { date: mv(x.date) })), status: 'sold' });
      SJ.db.batches.push(b); SJ.save();
    }
    return b;
  }
  function rows(o) { return o.lines.map((l) => ({ l, ctn: Math.ceil(l.qty / (CTN[l.id] || 5)), net: l.qty, gross: Math.round(l.qty * 1.08), b: lotFor(o, l.id) })); }

  function pdf(kind, o) {
    const fx = SJ.db.fx; const cur = o.currency || 'USD'; const v = (usd) => money(usd * fx.USD / fx[cur], cur);
    const s = o.shipment ? SJ.db.shipments.find((x) => x.id === o.shipment) : null; const st = (SJ.db.docs || {})[o.id] || {};
    const doc = newDoc(); let y; let name = kind + '-' + o.id + '.pdf';
    const R = rows(o);
    if (kind === 'proforma' || kind === 'invoice') {
      y = head(doc, kind === 'proforma' ? 'Pro-forma invoice' : 'Commercial invoice', kind === 'proforma' ? (o.proforma || 'PF-' + o.id) : 'CI-' + o.id, kind === 'proforma' ? 'Issued ' + SJ.fmtDate(o.created) : 'Issued ' + SJ.fmtDate(s ? s.legs[0].start : new Date()));
      y = parties(doc, o, y);
      const fr = (o.totalUSD || 0) - (o.subtotalUSD || 0);
      y = table(doc, y, ['Product', 'HS code', 'Packing', 'Net kg', 'Price/kg', 'Amount'], R.map((r) => [r.l.name + ', fresh, Kenya origin', HS[r.l.id] || '', PACK[r.l.id] || '', r.net.toLocaleString('en-GB'), v(r.l.priceUSD || 0), v(r.net * (r.l.priceUSD || 0))]).concat(fr > 0 ? [[{ content: o.incoterm === 'CPT' ? 'Air freight to destination airport, and export documents' : o.incoterm === 'CIF' ? 'Sea freight and insurance to destination port, and export documents' : 'Delivery to the point of loading, and export documents', colSpan: 5 }, v(fr)]] : []).concat([[{ content: 'Total ' + o.incoterm, colSpan: 5, styles: { fontStyle: 'bold' } }, { content: v(o.totalUSD || o.subtotalUSD), styles: { fontStyle: 'bold' } }]]), { columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64);
      doc.text(doc.splitTextToSize(kind === 'proforma' ? 'Valid for 7 days from issue. Prices exclude import duties and taxes at destination. Documents supplied: phytosanitary certificate, certificate of origin, commercial invoice, packing list and ' + (isSea(o) ? 'bill of lading' : 'airway bill') + '. Exchange rate used: 1 ' + cur + ' = KES ' + fx[cur] + '.' : 'We certify that this invoice is true and correct and that the goods are of Kenyan origin. Payment: ' + (o.pay ? o.pay.method : '') + '.', 180), 15, y);
    }
    if (kind === 'packing') {
      y = head(doc, 'Packing list', 'PL-' + o.id, 'Packed ' + SJ.fmtDate(s ? s.legs[0].start : new Date())); y = parties(doc, o, y);
      y = table(doc, y, ['Product', 'Batch', 'Packing', 'Cartons', 'Net kg', 'Gross kg'], R.map((r) => [r.l.name, r.b ? r.b.code : '', PACK[r.l.id] || '', r.ctn, r.net.toLocaleString('en-GB'), r.gross.toLocaleString('en-GB')]).concat([[{ content: 'Totals', colSpan: 3, styles: { fontStyle: 'bold' } }, R.reduce((a, r) => a + r.ctn, 0), R.reduce((a, r) => a + r.net, 0).toLocaleString('en-GB'), R.reduce((a, r) => a + r.gross, 0).toLocaleString('en-GB')]]), { columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64); doc.text('Keep at ' + [...new Set(o.lines.map((l) => FL().CROPS[SJ.product(l.id).crop].t))].join(' / ') + '. Do not freeze. Batch codes trace to the field record at the exporter.', 15, y);
    }
    if (kind === 'phyto') {
      y = head(doc, 'Phytosanitary certificate record', st.phyto || '', 'Issuing authority: KEPHIS');
      y = table(doc, y, ['Field', 'Detail'], [['Certificate number', st.phyto || 'Pending'], ['Exporter', SJ.db.config.brand + ', ' + SJ.db.config.collection], ['Consignee', o.customer + ', ' + o.area], ['Place of origin', SJ.db.config.farmLocation + ', Kenya'], ['Point of exit', isSea(o) ? 'Port of Mombasa' : 'JKIA, Nairobi'], ['Means of conveyance', isSea(o) ? 'Sea, refrigerated container' : 'Air'], ['Products', R.map((r) => r.l.name + ' (' + r.net + ' kg, ' + r.ctn + ' cartons)').join('; ')]], { columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } } });
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64); doc.text(doc.splitTextToSize('This is a record of the certificate for your files. The signed certificate travels with the consignment, and an ePhyto copy is sent through the IPPC hub where your country accepts it.', 180), 15, y);
    }
    if (kind === 'origin') {
      y = head(doc, 'Certificate of origin: details', 'CO-' + o.id);
      table(doc, y, ['Field', 'Detail'], [['Exporter', SJ.db.config.brand], ['Consignee', o.customer], ['Country of origin', 'Kenya'], ['Destination', (FL().DESTS[o.dest] || {}).name || o.area], ['Goods', R.map((r) => r.l.name + ' (HS ' + (HS[r.l.id] || '') + '), ' + r.net + ' kg').join('; ')], ['Invoice', 'CI-' + o.id], ['Issued by', 'Kenya National Chamber of Commerce and Industry']], { columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } } });
    }
    if (kind === 'phytocheck') {
      y = head(doc, 'Phytosanitary request checklist', 'PC-' + o.id, 'For the KEPHIS inspection request');
      y = table(doc, y, ['Check', 'Detail', 'Done'], [
        ['Exporter registered', 'AFA\u2013HCD export licence and KEPHIS exporter registration current', st.licence ? 'Yes' : 'To do'],
        ['Pack-house', 'Packed at the registered pack-house; lot codes on every carton', 'Yes'],
        ['Pre-harvest intervals', 'Spray log shows every interval met for the lots in this order', st.phi ? 'Yes' : 'To do'],
        ['Residue test', 'Lab sample per lot taken at harvest', st.mrl ? 'Yes' : 'To do'],
        ['Importing country rules', ((FL().DESTS[o.dest] || {}).region === 'europe' ? 'EU: plant health certificate; check the pest list for each crop' : 'Check the importing country\u2019s plant health requirements'), 'Check'],
        ['Inspection booked', 'Request through KenTrade at least 24 hours before dispatch; ePhyto where accepted', typeof st.phyto === 'string' ? 'Yes' : 'To do'],
        ['Goods', R.map((r) => r.l.name + ' (HS ' + (HS[r.l.id] || '') + '), ' + r.net + ' kg').join('; '), ''],
      ]);
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64); doc.text(doc.splitTextToSize('Working checklist for the inspection request. The certificate itself is issued by KEPHIS. Demo data.', 180), 15, y);
    }
    if (kind === 'awb') {
      const d = FL().DESTS[o.dest] || {};
      y = head(doc, isSea(o) ? 'Bill of lading details' : 'Airway bill details', (isSea(o) ? 'BL-' : 'AWB ') + (s ? s.id.replace('SHP-', '706-') + '4' + o.id.slice(-3) : o.id));
      table(doc, y, ['Field', 'Detail'], [['Status', 'Placeholder until the ' + (isSea(o) ? 'shipping line' : 'airline') + ' issues the document'], ['Booking', s && s.booking ? s.booking.carrier + ', ref ' + s.booking.ref + ' (demo)' : 'Not booked yet'], ['Shipper', SJ.db.config.brand + ', ' + SJ.db.config.collection], ['Consignee', o.customer + ', ' + o.area], ['Routing', isSea(o) ? 'Mombasa \u2192 ' + (d.port || '') : 'NBO \u2192 ' + (d.airport || '')], ['Departure', s ? new Date((s.legs.find((l) => l.mode === 'air' || l.mode === 'sea') || s.legs[0]).start).toLocaleString('en-GB') : 'To be confirmed'], ['Goods', 'Fresh vegetables, perishable (PER). ' + R.reduce((a, r) => a + r.ctn, 0) + ' pieces, gross ' + R.reduce((a, r) => a + r.gross, 0).toLocaleString('en-GB') + ' kg'], ['Handling', 'Keep at ' + [...new Set(o.lines.map((l) => FL().CROPS[SJ.product(l.id).crop].t))].join(' / ') + '. Do not freeze.'], ['Freight', ['CPT', 'CIF'].includes(o.incoterm) ? 'Prepaid' : 'Collect']], { columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } } });
    }
    if (kind === 'spray') {
      y = head(doc, 'Spray and harvest-interval record', 'SR-' + o.id, 'Lots in this order');
      R.forEach((r) => {
        const b = r.b; if (!b) return;
        F(doc, 'bold'); doc.setFontSize(9.5); doc.setTextColor(22, 27, 24); doc.text(r.l.name + '  \u00b7  lot ' + b.code + '  \u00b7  ' + b.plot + ', harvested ' + SJ.fmtDate(b.harvested), 15, y); y += 3;
        y = table(doc, y, ['Product applied', 'Applied', 'Pre-harvest interval', 'Days to harvest', 'Interval met'], (b.sprays || []).map((x) => { const g = Math.round((new Date(b.harvested) - new Date(x.date)) / 864e5); return [x.product, SJ.fmtDate(x.date), x.phiDays + ' days', g + ' days', g >= x.phiDays ? 'Yes' : 'No']; }));
      });
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64); doc.text(doc.splitTextToSize('Taken from the farm spray log, which records every application against the plot and lot. Only products registered with the Pest Control Products Board are used. GLOBALG.A.P.: not certified yet; the farm is preparing for its first audit. Demo data.', 180), 15, y);
    }
    if (kind === 'mrl') {
      y = head(doc, 'Residue (MRL) test record', 'MRL-' + o.id, 'Sample per lot at harvest');
      y = table(doc, y, ['Lot', 'Product', 'Sampled', 'Lab report', 'Scope', 'Result against EU MRLs'], R.filter((r) => r.b).map((r, i) => [r.b.code, r.l.name, SJ.fmtDate(r.b.harvested), (st.mrlRef || 'LR-' + o.id.slice(-3)) + '-' + (i + 1), 'Multi-residue screen', 'No exceedance']));
      F(doc); doc.setFontSize(8.5); doc.setTextColor(60, 69, 64); doc.text(doc.splitTextToSize('Summary for your QA file. Limits checked against Regulation (EC) No 396/2005. The signed laboratory report for each lot is sent with this record on request. Demo data.', 180), 15, y);
    }
    if (kind === 'temp' && s) {
      const t = temps(s); y = head(doc, 'Temperature log report', s.id + ' \u00b7 ' + o.id, (s.label || '') + ' to ' + s.destName);
      y = table(doc, y, ['Readings', 'Band', 'Minimum', 'Maximum', 'Mean', 'Outside band'], [[t.stats.readings, t.g.label, t.stats.min.toFixed(1) + ' \u00b0C', t.stats.max.toFixed(1) + ' \u00b0C', t.stats.mean.toFixed(1) + ' \u00b0C', t.stats.outCount ? t.stats.outMinutes + ' min (' + t.stats.outCount + ' readings)' : 'None']]);
      // chart
      const X = 15, Wc = 180, H = 55; const mn = Math.min(t.g.min - 2, t.stats.min), mx = Math.max(t.g.max + 4, t.stats.max); const yy = (c) => y + H - (c - mn) / (mx - mn) * H;
      doc.setFillColor(230, 242, 234); doc.rect(X, yy(t.g.max), Wc, yy(t.g.min) - yy(t.g.max), 'F'); doc.setDrawColor(201, 211, 195); doc.rect(X, y, Wc, H);
      doc.setDrawColor(29, 106, 58); doc.setLineWidth(0.35);
      t.series.forEach((p, i) => { if (!i) return; const a = t.series[i - 1]; doc.line(X + (i - 1) / (t.series.length - 1) * Wc, yy(a.c), X + i / (t.series.length - 1) * Wc, yy(p.c)); });
      doc.setFillColor(180, 35, 24); t.series.forEach((p, i) => { if (p.c > t.g.max + 2) doc.circle(X + i / (t.series.length - 1) * Wc, yy(p.c), 0.7, 'F'); });
      F(doc); doc.setFontSize(7.5); doc.setTextColor(105, 115, 109); doc.text(mx.toFixed(0) + ' \u00b0C', X - 1, y + 2, { align: 'right' }); doc.text(mn.toFixed(0) + ' \u00b0C', X - 1, y + H, { align: 'right' });
      y += H + 8;
      table(doc, y, ['Time (EAT)', 'Leg', '\u00b0C'], t.series.filter((_, i) => i % Math.ceil(t.series.length / 24) === 0).map((p) => [new Date(p.t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), (s.legs[p.leg - 1] || {}).mode || '', p.c.toFixed(1)]), { columnStyles: { 2: { halign: 'right' } } });
    }
    foot(doc, kind === 'temp' ? 'Logger readings every ' + Math.round((new Date(s.legs[s.legs.length - 1].end) - new Date(s.legs[0].start)) / 160 / 6e4) + ' minutes or more. Demo logger data.' : '');
    return { doc, name };
  }
  // jsPDF, autoTable and the Onest font load on first use, so pages stay light.
  const loadScript = (src) => new Promise((ok, no) => { if (document.querySelector('script[src="' + src + '"]')) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
  let libs = null;
  function ensureLibs() { if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable && window.ONEST_TTF) return Promise.resolve(); libs = libs || loadScript('vendor/jspdf.umd.min.js').then(() => Promise.all([loadScript('vendor/jspdf.plugin.autotable.min.js'), loadScript('vendor/onest-pdf.js')])); return libs; }
  function download(kind, o) { return ensureLibs().then(() => { const r = pdf(kind, o); r.doc.save(r.name); return r.name; }); }
  function tempCSV(s) { const t = temps(s); return 'time_eat,leg,mode,temp_c\n' + t.series.map((p) => new Date(p.t).toISOString() + ',' + p.leg + ',' + ((s.legs[p.leg - 1] || {}).mode || '') + ',' + p.c).join('\n'); }

  window.XD = { stage, alerts, updates, feed, exceptions, ensureLibs, HS, CTN, PACK, SEA, legPath, along, where, farmLL, milestones, eta, temps, tempSVG, docList, lotFor, pdf, download, tempCSV, place };
})();
