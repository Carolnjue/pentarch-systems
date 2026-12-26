/*
 * FarmRoads: road legs for the FarmGate demos, from the shared Pentarch Route Engine
 * (demos-src/logistics/engine/pentarch-route-engine.js) and Courier's OpenStreetMap road set
 * (window.PC_ROUTES: Nairobi hub-to-area roads and the Industrial Area linehaul to Mombasa, Nakuru,
 * Kisumu, Eldoret and Nyeri). The perishables scoring stays in FarmLogistics; this file only answers
 * "how far, how long and along which road".
 * Pentarch FarmGate, by Pentarch Systems.
 */
(function (root) {
  'use strict';
  const PR = root.PentarchRoute;
  if (!PR) { root.FarmRoads = null; return; }

  const NODES = {
    'H-CBD': { name: 'Nairobi CBD', lat: -1.2841, lng: 36.8255 }, 'H-IND': { name: 'Industrial Area', lat: -1.3045, lng: 36.8560 },
    'H-WST': { name: 'Westlands hub', lat: -1.2649, lng: 36.8040 }, 'H-RYS': { name: 'Roysambu hub', lat: -1.2186, lng: 36.8869 },
    kilimani: { name: 'Kilimani', lat: -1.2921, lng: 36.7866 }, kileleshwa: { name: 'Kileleshwa', lat: -1.2803, lng: 36.7837 }, lavington: { name: 'Lavington', lat: -1.2776, lng: 36.7690 },
    westlands: { name: 'Westlands', lat: -1.2655, lng: 36.8109 }, parklands: { name: 'Parklands', lat: -1.2618, lng: 36.8199 }, upperhill: { name: 'Upper Hill', lat: -1.2985, lng: 36.8148 },
    karen: { name: 'Karen', lat: -1.3196, lng: 36.7085 }, gigiri: { name: 'Gigiri', lat: -1.2336, lng: 36.8052 }, ruaka: { name: 'Ruaka', lat: -1.2055, lng: 36.7783 },
    eastleigh: { name: 'Eastleigh', lat: -1.2736, lng: 36.8504 }, donholm: { name: 'Donholm', lat: -1.2965, lng: 36.8888 }, embakasi: { name: 'Embakasi', lat: -1.3209, lng: 36.9030 },
    kasarani: { name: 'Kasarani', lat: -1.2219, lng: 36.8986 }, roysambu: { name: 'Roysambu', lat: -1.2188, lng: 36.8853 }, ruiru: { name: 'Ruiru', lat: -1.1464, lng: 36.9606 },
    southb: { name: 'South B', lat: -1.3108, lng: 36.8370 }, southc: { name: 'South C', lat: -1.3186, lng: 36.8253 }, langata: { name: 'Lang\u2019ata', lat: -1.3365, lng: 36.7726 },
    rongai: { name: 'Rongai', lat: -1.3963, lng: 36.7437 }, syokimau: { name: 'Syokimau', lat: -1.3611, lng: 36.9433 }, kitengela: { name: 'Kitengela', lat: -1.4747, lng: 36.9606 },
    MSA: { name: 'Mombasa', lat: -4.0617, lng: 39.6700 }, NKR: { name: 'Nakuru', lat: -0.2863, lng: 36.0700 }, KSM: { name: 'Kisumu', lat: -0.1022, lng: 34.7617 },
    ELD: { name: 'Eldoret', lat: 0.5143, lng: 35.2698 }, NYR: { name: 'Nyeri', lat: -0.4201, lng: 36.9476 },
    jkia: { name: 'JKIA cargo village', lat: -1.3192, lng: 36.9278 }, icd: { name: 'Nairobi ICD (SGR)', lat: -1.3268, lng: 36.8836 }, utawala: { name: 'Utawala', lat: -1.2905, lng: 36.9670 },
  };
  // The farm reaches Nairobi along Mombasa Road. Until its real position is set, the first mile is an
  // estimate (straight line x circuity) to the Industrial Area hub, then real roads from there.
  const ENTRY = 'H-IND';
  // Our destination keys -> road nodes
  const ALIAS = { 'NBO-WST': 'westlands', 'NBO-KRN': 'karen', 'NBO-CBD': 'H-CBD', 'NBO-SYK': 'syokimau', MSA: 'MSA', NKR: 'NKR', KSM: 'KSM', msa: 'MSA', jkia: 'jkia', icd: 'icd' };

  let eng = null, farmAt = null;
  function engine(farm) {
    const f = farm || { lat: -1.52, lng: 37.26 };
    if (eng && farmAt && farmAt.lat === f.lat && farmAt.lng === f.lng) return eng;
    eng = PR.createEngine({ nodes: Object.assign({ farm: { name: 'Farm packhouse', lat: f.lat, lng: f.lng, kind: 'farm' } }, NODES), edges: root.PC_ROUTES || {} });
    farmAt = f; return eng;
  }
  const node = (k) => ALIAS[k] || (NODES[k] ? k : null);
  const km2 = (a, b) => PR.haversine([a.lat, a.lng], [b.lat, b.lng]);

  // road(from, to, mode): { km, hours, coords, source: 'road' | 'mixed' | 'estimate' }
  function road(from, to, mode, farm) {
    const e = engine(farm); const m = mode === 'van' ? 'van' : mode === 'moto' ? 'bike' : 'reefer';
    const a = from === 'farm' ? 'farm' : node(from); const b = to === 'farm' ? 'farm' : node(to);
    if (!a || !b) return null;
    const viaHub = (x) => x !== 'farm' && x !== 'jkia' && x !== 'icd' && x !== 'utawala';
    const parts = [];
    if (a === 'farm' && viaHub(b)) { parts.push(e.roadRoute('farm', ENTRY, m)); if (b !== ENTRY) parts.push(e.roadRoute(ENTRY, b, m)); }
    else parts.push(e.roadRoute(a, b, m));
    const km = parts.reduce((s, p) => s + p.km, 0), minutes = parts.reduce((s, p) => s + p.minutes, 0);
    const coords = parts.flatMap((p, i) => (i ? p.coords.slice(1) : p.coords));
    const src = parts.every((p) => p.source === 'road') ? 'road' : parts.some((p) => p.source === 'road') ? 'mixed' : 'estimate';
    return { km, hours: minutes / 60, coords, source: src };
  }
  // Best drop order for a delivery round (nearest neighbour + 2-opt from the shared engine).
  // stops: [{ id?: road node, ll: [lat, lng] }]. Returns indices in drop order and the total minutes.
  function sequence(stops, farm) {
    const e = engine(farm); const ids = stops.map((s, i) => { const id = 'stop-' + i; e.addNode(id, { name: id, lat: s.ll[0], lng: s.ll[1] }); return s.id && NODES[s.id] ? s.id + '#' + i : id; });
    ids.forEach((x, i) => { if (x.includes('#')) e.addNode(x, NODES[x.split('#')[0]]); });
    // a stop that sits on a known road node routes over real roads; '#i' keeps duplicates apart
    const r = e.sequence(ENTRY, ids.map((x) => (x.includes('#') ? x.split('#')[0] : x)), 'van');
    const used = new Set(); return { order: r.order.map((nid) => { const i = ids.findIndex((x, k) => !used.has(k) && (x === nid || x.split('#')[0] === nid)); used.add(i); return i; }), minutes: r.minutes };
  }
  // Road path through a list of stops, using real roads between Nairobi nodes where the set has them.
  function path(points, farm) {
    const e = engine(farm); let out = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const na = a.id ? a.id : null, nb = b.id ? b.id : null;
      let seg;
      if (na && nb) { const r = road(na, nb, 'van', farm); seg = r ? r.coords : [a.ll, b.ll]; }
      else seg = [a.ll, b.ll];
      out = out.concat(i > 1 ? seg.slice(1) : seg);
    }
    return out;
  }
  root.FarmRoads = { engine, road, sequence, path, nodeFor: node, NODES, ENTRY, version: PR.version };
})(typeof globalThis !== 'undefined' ? globalThis : this);
