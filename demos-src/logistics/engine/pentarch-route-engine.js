/*!
 * Pentarch Route Engine v1.0 — routing, multi-modal leg planning, ETA and costing.
 * Shared by Pentarch Courier (last mile, linehaul) and the DSS farm-export product
 * (van, reefer truck, air freight, sea reefer).  by Pentarch Systems
 *
 * Plain ES2018, no dependencies. Works in the browser (window.PentarchRoute) and in Node (require / import).
 * See README.md in this folder for the full API.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PentarchRoute = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ geometry */
  const R = 6371.0088; // km
  const rad = (d) => (d * Math.PI) / 180;
  /** Great-circle distance in km between [lat,lng] pairs. */
  function haversine(a, b) {
    const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /** Length of a polyline in km. */
  function pathLength(coords) {
    let d = 0;
    for (let i = 1; i < coords.length; i++) d += haversine(coords[i - 1], coords[i]);
    return d;
  }
  /**
   * Point at fraction f (0–1) along a polyline, plus bearing in degrees.
   * Pass a precomputed cumulative array (from cumulative()) for speed when animating.
   */
  function cumulative(coords) {
    const c = [0];
    for (let i = 1; i < coords.length; i++) c.push(c[i - 1] + haversine(coords[i - 1], coords[i]));
    return c;
  }
  function along(coords, f, cum) {
    if (!coords || !coords.length) return null;
    if (coords.length === 1) return { pos: coords[0], bearing: 0 };
    cum = cum || cumulative(coords);
    const total = cum[cum.length - 1];
    const target = Math.max(0, Math.min(1, f)) * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] < target) lo = mid; else hi = mid; }
    const seg = cum[hi] - cum[lo] || 1e-9;
    const t = (target - cum[lo]) / seg;
    const a = coords[lo], b = coords[hi];
    const pos = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
    const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
    const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    return { pos, bearing, km: target };
  }

  /* ------------------------------------------------------------------ modes */
  /**
   * Transport modes. Rates are KES (2026 Kenyan market levels, editable).
   *  speedKmh   average door speed incl. stops      costPerKm  variable cost (fuel, wear, driver)
   *  fixed      per-leg fixed cost (loading, handling) minCharge  floor for a leg
   *  capKg/capM3 vehicle capacity                   volDivisor cm³ per kg for volumetric weight (0 = ignore)
   *  perKg      weight-based charge (air/sea freight) circuity   road km / straight km when no road geometry
   *  dwellH     fixed hours added per leg (customs, cut-off, port dwell)  reefer  temperature controlled
   *  co2PerTkm  kg CO2e per tonne-km (for reporting)
   */
  const MODES = {
    bike:        { name: 'Motorbike',      speedKmh: 24,  costPerKm: 22,  fixed: 80,    minCharge: 200,   capKg: 20,    capM3: 0.12, volDivisor: 5000, perKg: 0,   circuity: 1.32, dwellH: 0,    reefer: false, co2PerTkm: 0.9 },
    van:         { name: 'Van',            speedKmh: 28,  costPerKm: 48,  fixed: 400,   minCharge: 1200,  capKg: 900,   capM3: 6,    volDivisor: 5000, perKg: 0,   circuity: 1.32, dwellH: 0,    reefer: false, co2PerTkm: 0.45 },
    truck:       { name: 'Truck (10 t)',   speedKmh: 55,  costPerKm: 130, fixed: 2500,  minCharge: 12000, capKg: 10000, capM3: 40,   volDivisor: 4000, perKg: 0,   circuity: 1.25, dwellH: 0.5,  reefer: false, co2PerTkm: 0.11 },
    reefer:      { name: 'Reefer truck',   speedKmh: 50,  costPerKm: 175, fixed: 4000,  minCharge: 18000, capKg: 8000,  capM3: 33,   volDivisor: 4000, perKg: 0,   circuity: 1.25, dwellH: 0.5,  reefer: true,  co2PerTkm: 0.16 },
    air:         { name: 'Air freight',    speedKmh: 750, costPerKm: 0,   fixed: 9500,  minCharge: 15000, capKg: 20000, capM3: 120,  volDivisor: 6000, perKg: 265, circuity: 1.08, dwellH: 6,    reefer: true,  co2PerTkm: 0.6 },
    sea_reefer:  { name: 'Sea reefer (40 ft)', speedKmh: 30, costPerKm: 0, fixed: 410000, minCharge: 410000, capKg: 26000, capM3: 67, volDivisor: 0, perKg: 0,   circuity: 1.2,  dwellH: 72,   reefer: true,  co2PerTkm: 0.015 },
  };

  /* ------------------------------------------------------------------ weight */
  /** Chargeable weight: max(actual, volumetric). dims in cm. */
  function chargeableWeight(parcel, mode) {
    const m = typeof mode === 'string' ? MODES[mode] : mode;
    const actual = Number(parcel.weightKg || 0) * (parcel.pieces || 1);
    const d = parcel.dims || {};
    const vol = m && m.volDivisor && d.l && d.w && d.h ? ((d.l * d.w * d.h) / m.volDivisor) * (parcel.pieces || 1) : 0;
    return { actual: round(actual, 2), volumetric: round(vol, 2), chargeable: round(Math.max(actual, vol), 2), basis: vol > actual ? 'volumetric' : 'actual' };
  }

  /* ------------------------------------------------------------------ engine */
  /**
   * createEngine(config)
   *  nodes:  { id: { name, lat, lng, kind?, zone? } }   places the network knows (hubs, areas, farms, airports, ports)
   *  edges:  { 'A>B': { d: metres, t: seconds, c: [[lat,lng],...] } }   real road geometry (e.g. OSRM export). Optional.
   *  links:  [{ from, to, mode, km?, hours?, both? }]   non-road legs (air lanes, sea lanes, linehaul contracts)
   *  modes:  overrides/extra modes merged into MODES
   *  rateCard: optional courier rate card (see quote())
   */
  function createEngine(config = {}) {
    const nodes = Object.assign({}, config.nodes || {});
    const edges = Object.assign({}, config.edges || {});
    const modes = Object.assign({}, MODES);
    for (const [k, v] of Object.entries(config.modes || {})) modes[k] = Object.assign({}, MODES[k] || {}, v);
    const links = (config.links || []).slice();
    let rateCard = config.rateCard || null;
    const cumCache = new Map();

    const pt = (id) => { const n = typeof id === 'string' ? nodes[id] : id; if (!n) throw new Error('Unknown node ' + id); return [n.lat, n.lng]; };

    // Road graph adjacency from edges
    let adj = null;
    function buildAdj() {
      adj = {};
      for (const [k, e] of Object.entries(edges)) {
        const [a, b] = k.split('>');
        (adj[a] = adj[a] || []).push({ to: b, key: k, t: e.t, d: e.d });
      }
    }
    buildAdj();

    /**
     * roadRoute(from, to) — fastest road path between two nodes using the edge graph (Dijkstra on time).
     * Falls back to a straight line × circuity when the graph has no path.
     * Returns { from, to, km, minutes, coords, keys:[edge keys], source:'road'|'estimate' }
     */
    const routeMemo = new Map();
    function roadRoute(from, to, modeKey = 'van') {
      const mk = from + '>' + to + '>' + modeKey; const hit = routeMemo.get(mk); if (hit) return hit;
      const r = roadRoute0(from, to, modeKey); routeMemo.set(mk, r); return r;
    }
    function roadRoute0(from, to, modeKey) {
      const m = modes[modeKey] || modes.van;
      if (from === to) { const p = pt(from); return { from, to, km: 0, minutes: 0, coords: [p], keys: [], source: 'road' }; }
      if (edges[from + '>' + to]) { const e = edges[from + '>' + to]; return { from, to, km: e.d / 1000, minutes: scaleMinutes(e.t / 60, m), coords: e.c, keys: [from + '>' + to], source: 'road' }; }
      if (adj[from]) {
        const dist = { [from]: 0 }, prev = {}, done = new Set();
        const q = [[0, from]];
        while (q.length) {
          q.sort((x, y) => x[0] - y[0]);
          const [dcur, u] = q.shift();
          if (done.has(u)) continue; done.add(u);
          if (u === to) break;
          for (const e of adj[u] || []) {
            const nd = dcur + e.t;
            if (dist[e.to] === undefined || nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = { u, key: e.key }; q.push([nd, e.to]); }
          }
        }
        if (dist[to] !== undefined) {
          const keys = []; let cur = to;
          while (cur !== from) { keys.unshift(prev[cur].key); cur = prev[cur].u; }
          let coords = [], d = 0, t = 0;
          keys.forEach((k, i) => { const e = edges[k]; coords = coords.concat(i ? e.c.slice(1) : e.c); d += e.d; t += e.t; });
          return { from, to, km: d / 1000, minutes: scaleMinutes(t / 60, m), coords, keys, source: 'road' };
        }
      }
      const a = pt(from), b = pt(to);
      const km = haversine(a, b) * m.circuity;
      return { from, to, km, minutes: (km / m.speedKmh) * 60, coords: [a, b], keys: [], source: 'estimate' };
    }
    // OSRM durations are car free-flow; adjust to the mode's realistic urban speed.
    function scaleMinutes(osrmMin, m) {
      if (m === modes.bike) return osrmMin * 1.05; // bikes filter through traffic
      if (m === modes.van) return osrmMin * 1.45; // Nairobi van traffic factor
      return osrmMin * 1.15;
    }

    /** distance(from, to, mode) → km by road where geometry exists, else estimate. */
    const distance = (from, to, mode) => roadRoute(from, to, mode).km;

    /** nearest(point, filterFn) → { id, km } nearest node (straight line). point is node id or [lat,lng]. */
    function nearest(point, filter = () => true) {
      const p = typeof point === 'string' ? pt(point) : point; let best = null;
      for (const [id, n] of Object.entries(nodes)) {
        if (!filter(n, id)) continue; const d = haversine(p, [n.lat, n.lng]);
        if (!best || d < best.km) best = { id, km: d };
      }
      return best;
    }

    /**
     * legCost(leg, cargo) — cost of moving cargo over one leg with one mode.
     * leg: { mode, km }  cargo: { weightKg, dims?, pieces?, valueKES?, fullLoad? }
     * Road modes: fixed + km × costPerKm, prorated by share of capacity unless fullLoad.
     * Air: fixed + chargeable kg × perKg.  Sea reefer: per container (fixed) × containers.
     */
    function legCost(leg, cargo = {}) {
      const m = modes[leg.mode]; const w = chargeableWeight(cargo, m);
      let cost, units = 1, detail;
      if (leg.mode === 'air') { cost = m.fixed + w.chargeable * m.perKg; detail = `${w.chargeable} kg × KES ${m.perKg} + handling`; }
      else if (leg.mode === 'sea_reefer') { units = Math.max(1, Math.ceil(w.chargeable / m.capKg)); cost = m.fixed * units; detail = `${units} × 40 ft reefer`; }
      else {
        const full = m.fixed + leg.km * m.costPerKm;
        const share = cargo.fullLoad ? 1 : Math.min(1, Math.max(w.chargeable / m.capKg, 0.04));
        units = cargo.fullLoad ? Math.max(1, Math.ceil(w.chargeable / m.capKg)) : 1;
        cost = cargo.fullLoad ? full * units : full * share;
        detail = cargo.fullLoad ? `${units} × full ${m.name.toLowerCase()} (${round(leg.km, 1)} km)` : `${Math.round(share * 100)}% of a ${m.name.toLowerCase()} over ${round(leg.km, 1)} km`;
      }
      cost = Math.max(m.minCharge * (cargo.fullLoad ? units : 1) * (cargo.fullLoad ? 1 : 0.25), cost);
      const co2 = (w.chargeable / 1000) * leg.km * m.co2PerTkm;
      return { cost: Math.round(cost), units, detail, co2Kg: round(co2, 1), chargeableKg: w.chargeable };
    }

    /**
     * plan(stops, cargo, opts) — multi-modal itinerary.
     * stops: [{ node, mode }]  — each stop names the mode used to REACH the next stop, e.g.
     *   [{node:'farm-naivasha',mode:'reefer'},{node:'JKIA',mode:'air'},{node:'AMS'}]
     * opts: { start: ms epoch, maxHoursCold?: number (cold-chain limit), handlingH?: hours between legs }
     * Returns { legs:[{from,to,mode,km,hours,cost,co2Kg,depart,arrive,coords,source}], totals:{km,hours,cost,co2Kg}, eta, coldChain:{ok,hours,limit} }
     */
    function plan(stops, cargo = {}, opts = {}) {
      const start = opts.start || Date.now(); const handling = opts.handlingH == null ? 1 : opts.handlingH;
      let clock = start; const legs = [];
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i], b = stops[i + 1]; const m = modes[a.mode]; if (!m) throw new Error('Unknown mode ' + a.mode);
        const link = links.find((l) => l.mode === a.mode && ((l.from === a.node && l.to === b.node) || (l.both && l.from === b.node && l.to === a.node)));
        let km, hours, coords, source;
        if (link) { km = link.km || haversine(pt(a.node), pt(b.node)) * m.circuity; hours = link.hours != null ? link.hours : km / m.speedKmh; coords = [pt(a.node), pt(b.node)]; source = 'lane'; }
        else if (['air', 'sea_reefer'].includes(a.mode)) { km = haversine(pt(a.node), pt(b.node)) * m.circuity; hours = km / m.speedKmh; coords = [pt(a.node), pt(b.node)]; source = 'estimate'; }
        else { const r = roadRoute(a.node, b.node, a.mode); km = r.km; hours = r.minutes / 60; coords = r.coords; source = r.source; }
        hours += m.dwellH;
        const c = legCost({ mode: a.mode, km }, cargo);
        const depart = clock + (i ? handling * 3600e3 : 0); const arrive = depart + hours * 3600e3; clock = arrive;
        legs.push({ from: a.node, to: b.node, mode: a.mode, modeName: m.name, km: round(km, 1), hours: round(hours, 2), cost: c.cost, costDetail: c.detail, co2Kg: c.co2Kg, depart, arrive, coords, source, reefer: m.reefer });
      }
      const totals = legs.reduce((s, l) => ({ km: s.km + l.km, hours: s.hours + l.hours, cost: s.cost + l.cost, co2Kg: s.co2Kg + l.co2Kg }), { km: 0, hours: 0, cost: 0, co2Kg: 0 });
      totals.km = round(totals.km, 1); totals.co2Kg = round(totals.co2Kg, 1);
      const eta = legs.length ? legs[legs.length - 1].arrive : start;
      const coldHours = (eta - start) / 3600e3;
      const allReefer = legs.every((l) => l.reefer);
      const coldChain = opts.maxHoursCold ? { ok: allReefer && coldHours <= opts.maxHoursCold, hours: round(coldHours, 1), limit: opts.maxHoursCold, brokenAt: legs.find((l) => !l.reefer) ? legs.find((l) => !l.reefer).from : null } : null;
      return { legs, totals, eta, coldChain };
    }

    /**
     * compare(options, cargo, opts) — run plan() for several itineraries and rank them.
     * options: [{ label, stops }] → sorted list with { label, plan, cheapest, fastest, greenest }.
     */
    function compare(options, cargo, opts) {
      const res = options.map((o) => ({ label: o.label, plan: plan(o.stops, cargo, opts) }));
      const by = (f) => res.reduce((b, r) => (f(r) < f(b) ? r : b), res[0]);
      const ch = by((r) => r.plan.totals.cost), fa = by((r) => r.plan.eta), gr = by((r) => r.plan.totals.co2Kg);
      res.forEach((r) => { r.cheapest = r === ch; r.fastest = r === fa; r.greenest = r === gr; });
      return res.sort((x, y) => x.plan.totals.cost - y.plan.totals.cost);
    }

    /* ---------------------------------------------- courier rate card pricing */
    /**
     * quote(req) — customer price for a parcel using the rate card (zone + distance + weight).
     * req: { from, to, parcel:{weightKg,dims,pieces}, service, codAmount, declaredValue, insure, fragile, discountPct, surge? {multiplier,label} }
     * rateCard: { zoneOf:(nodeId)=>zone, matrix:{zoneA:{zoneB:KES}}, includedKm, perKm, includedKg, perKg,
     *             services:{key:{name, multiplier, minutes}}, insurancePct, insuranceMin, codPct, codMin,
     *             fragileFee, fuelPct, vatPct, upcountry:{nodeId:{base, perKg, hours}} }
     * Returns { lines:[{label, amount}], subtotal, vat, total, km, chargeableKg, etaMinutes, zoneFrom, zoneTo }
     */
    function quote(req, card = rateCard) {
      if (!card) throw new Error('No rate card');
      const svc = card.services[req.service] || Object.values(card.services)[0];
      const parcel = req.parcel || {}; const w = chargeableWeight(parcel, modes.bike);
      const lines = []; const zf = card.zoneOf(req.from), zt = card.zoneOf(req.to);
      let km = 0, eta = svc.minutes;
      const up = card.upcountry && card.upcountry[req.to];
      if (up) {
        km = roadRoute(req.hubFrom || req.from, req.to, 'truck').km;
        lines.push({ key: 'base', label: `Upcountry base · ${nodes[req.to] ? nodes[req.to].name : req.to}`, amount: up.base });
        const extraKg = Math.max(0, w.chargeable - card.includedKg);
        if (extraKg) lines.push({ key: 'weight', label: `Extra weight ${round(extraKg, 1)} kg × KES ${up.perKg} (first ${card.includedKg} kg included)`, amount: Math.round(extraKg * up.perKg) });
        eta = up.hours * 60;
      } else {
        const base = (card.matrix[zf] && card.matrix[zf][zt]) || card.matrix[zt]?.[zf] || 0;
        lines.push({ key: 'base', label: `Zone ${zf} → ${zt}`, amount: base });
        km = roadRoute(req.from, req.to, 'bike').km;
        const extraKm = Math.max(0, km - card.includedKm);
        if (extraKm > 0.05) lines.push({ key: 'distance', label: `Extra distance ${round(extraKm, 1)} km × KES ${card.perKm} (first ${card.includedKm} km included)`, amount: Math.round(extraKm * card.perKm) });
        const extraKg = Math.max(0, w.chargeable - card.includedKg);
        if (extraKg > 0) lines.push({ key: 'weight', label: `Extra weight ${round(extraKg, 1)} kg × KES ${card.perKg}${w.basis === 'volumetric' ? ', volumetric' : ''} (first ${card.includedKg} kg included)`, amount: Math.round(extraKg * card.perKg) });
      }
      let freight = lines.reduce((s, l) => s + l.amount, 0);
      if (svc.multiplier !== 1) { const add = Math.round(freight * (svc.multiplier - 1)); lines.push({ key: 'service', label: `${svc.name} service × ${svc.multiplier}`, amount: add }); freight += add; }
      if (req.surge && req.surge.multiplier > 1) { const add = Math.round(freight * (req.surge.multiplier - 1)); lines.push({ key: 'surge', label: req.surge.label || `Surge × ${req.surge.multiplier}`, amount: add }); freight += add; }
      if (card.fuelPct) lines.push({ key: 'fuel', label: `Fuel surcharge ${card.fuelPct}%`, amount: Math.round((freight * card.fuelPct) / 100) });
      if (req.fragile && card.fragileFee) lines.push({ key: 'fragile', label: 'Fragile handling', amount: card.fragileFee });
      if (req.insure && req.declaredValue > 0) lines.push({ key: 'insurance', label: `Insurance ${card.insurancePct}% of KES ${Number(req.declaredValue).toLocaleString('en-KE')}`, amount: Math.max(card.insuranceMin, Math.round((req.declaredValue * card.insurancePct) / 100)) });
      if (req.codAmount > 0) lines.push({ key: 'cod', label: `Cash-on-delivery fee ${card.codPct}%`, amount: Math.max(card.codMin, Math.round((req.codAmount * card.codPct) / 100)) });
      if (req.discountPct) { const sub = lines.reduce((s, l) => s + l.amount, 0); lines.push({ key: 'discount', label: `Account discount ${req.discountPct}%`, amount: -Math.round((sub * req.discountPct) / 100) }); }
      const subtotal = lines.reduce((s, l) => s + l.amount, 0);
      const vat = Math.round((subtotal * (card.vatPct || 0)) / 100);
      return { lines, subtotal, vat, total: subtotal + vat, km: round(km, 1), chargeableKg: w.chargeable, weightBasis: w.basis, etaMinutes: eta, zoneFrom: zf, zoneTo: zt, service: svc.name };
    }

    /**
     * assign(job, vehicles, opts) — rank vehicles for a job by road ETA to the pickup and current load.
     * job: { pickup: nodeId, weightKg }  vehicles: [{ id, node, mode, loadKg, jobs, online }]
     * Returns vehicles sorted best-first with { etaMinutes, km, score, fits }.
     */
    function assign(job, vehicles, opts = {}) {
      const loadPenalty = opts.loadPenalty == null ? 9 : opts.loadPenalty;
      return vehicles.filter((v) => v.online !== false).map((v) => {
        const r = roadRoute(v.node, job.pickup, v.mode || 'bike'); const m = modes[v.mode || 'bike'];
        const fits = (v.loadKg || 0) + (job.weightKg || 0) <= m.capKg;
        return Object.assign({}, v, { etaMinutes: round(r.minutes, 1), km: round(r.km, 1), fits, score: r.minutes + (v.jobs || 0) * loadPenalty + (fits ? 0 : 999) });
      }).sort((a, b) => a.score - b.score);
    }

    /** sequence(start, stops) — nearest-neighbour stop order then 2-opt improvement (by road minutes). */
    function sequence(start, stops, mode = 'bike') {
      const left = stops.slice(); const order = []; let cur = start;
      while (left.length) { let bi = 0, bt = Infinity; left.forEach((s, i) => { const t = roadRoute(cur, s, mode).minutes; if (t < bt) { bt = t; bi = i; } }); cur = left.splice(bi, 1)[0]; order.push(cur); }
      const cost = (o) => o.reduce((s, n, i) => s + roadRoute(i ? o[i - 1] : start, n, mode).minutes, 0);
      let improved = true, best = order, bestC = cost(order);
      while (improved) { improved = false; for (let i = 0; i < best.length - 1; i++) for (let k = i + 1; k < best.length; k++) { const c = best.slice(0, i).concat(best.slice(i, k + 1).reverse(), best.slice(k + 1)); const cc = cost(c); if (cc < bestC - 0.01) { best = c; bestC = cc; improved = true; } } }
      return { order: best, minutes: round(bestC, 1) };
    }

    /** cachedCum(coords) — memoised cumulative distances for animation along a path. */
    function cachedCum(coords) { let c = cumCache.get(coords); if (!c) { c = cumulative(coords); cumCache.set(coords, c); } return c; }
    const position = (coords, f) => along(coords, f, cachedCum(coords));

    return {
      nodes, edges, modes, links,
      addNode(id, n) { nodes[id] = n; routeMemo.clear(); }, removeNode(id) { delete nodes[id]; routeMemo.clear(); },
      addEdges(obj) { Object.assign(edges, obj); buildAdj(); routeMemo.clear(); },
      addLink(l) { links.push(l); },
      setRateCard(c) { rateCard = c; }, get rateCard() { return rateCard; },
      roadRoute, distance, nearest, legCost, plan, compare, quote, assign, sequence, position,
      chargeableWeight: (p, m) => chargeableWeight(p, modes[m] || m),
    };
  }

  function round(n, dp = 0) { const f = Math.pow(10, dp); return Math.round(n * f) / f; }

  /* ------------------------------------------------------------------ presets */
  /** Ready-made network for DSS farm export (Kenya horticulture & avocado). */
  const PRESETS = {
    farmExport: {
      nodes: {
        'farm-naivasha': { name: 'Naivasha flower farm', lat: -0.7167, lng: 36.4333, kind: 'farm' },
        'farm-muranga': { name: "Murang'a avocado aggregation", lat: -0.7210, lng: 37.1526, kind: 'farm' },
        'farm-meru': { name: 'Meru avocado farms', lat: 0.0470, lng: 37.6490, kind: 'farm' },
        'pack-nbo': { name: 'Packhouse, Mombasa Road', lat: -1.3333, lng: 36.8904, kind: 'packhouse' },
        'JKIA': { name: 'JKIA cargo terminal', lat: -1.3192, lng: 36.9278, kind: 'airport' },
        'MBA-port': { name: 'Port of Mombasa (Kilindini)', lat: -4.0435, lng: 39.6557, kind: 'port' },
        'AMS': { name: 'Amsterdam Schiphol', lat: 52.3105, lng: 4.7683, kind: 'airport' },
        'DXB': { name: 'Dubai DWC', lat: 24.8960, lng: 55.1614, kind: 'airport' },
        'RTM': { name: 'Port of Rotterdam', lat: 51.9500, lng: 4.1400, kind: 'port' },
        'JEA': { name: 'Jebel Ali port', lat: 25.0110, lng: 55.0610, kind: 'port' },
      },
      links: [
        { from: 'JKIA', to: 'AMS', mode: 'air', km: 6650, hours: 8.5 },
        { from: 'JKIA', to: 'DXB', mode: 'air', km: 3540, hours: 5 },
        { from: 'MBA-port', to: 'RTM', mode: 'sea_reefer', km: 11900, hours: 24 * 24 },
        { from: 'MBA-port', to: 'JEA', mode: 'sea_reefer', km: 4400, hours: 24 * 9 },
        { from: 'pack-nbo', to: 'MBA-port', mode: 'reefer', km: 485, hours: 10 },
        { from: 'farm-naivasha', to: 'pack-nbo', mode: 'reefer', km: 98, hours: 2.5 },
        { from: 'farm-naivasha', to: 'JKIA', mode: 'reefer', km: 105, hours: 2.7 },
        { from: 'farm-muranga', to: 'pack-nbo', mode: 'reefer', km: 95, hours: 2.4 },
        { from: 'farm-meru', to: 'pack-nbo', mode: 'reefer', km: 230, hours: 5 },
        { from: 'pack-nbo', to: 'JKIA', mode: 'van', km: 8, hours: 0.5 },
        { from: 'pack-nbo', to: 'JKIA', mode: 'reefer', km: 8, hours: 0.5 },
      ],
    },
  };

  return { version: '1.0.0', MODES, PRESETS, createEngine, haversine, pathLength, cumulative, along, chargeableWeight };
});
