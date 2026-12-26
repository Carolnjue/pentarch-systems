// Run: node test-engine.mjs  — checks the engine against the real Nairobi geometry and the farm-export preset.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const PR = require('./pentarch-route-engine.js');
globalThis.window = {}; require('../../../demos/logistics/js/routes.js');
const edges = window.PC_ROUTES;
const nodes = { 'H-CBD': { name: 'CBD', lat: -1.2841, lng: 36.8255 }, 'H-IND': { name: 'Industrial Area', lat: -1.3045, lng: 36.856 }, kilimani: { name: 'Kilimani', lat: -1.2921, lng: 36.7866 }, karen: { name: 'Karen', lat: -1.3196, lng: 36.7085 }, ruiru: { name: 'Ruiru', lat: -1.1464, lng: 36.9606 }, NKR: { name: 'Nakuru', lat: -0.2863, lng: 36.07 } };
const e = PR.createEngine({ nodes, edges });
let r = e.roadRoute('H-CBD', 'kilimani', 'bike'); assert.equal(r.source, 'road'); assert.ok(r.km > 3 && r.km < 8, 'cbd-kilimani km ' + r.km);
r = e.roadRoute('karen', 'ruiru', 'bike'); assert.equal(r.source, 'road'); assert.equal(r.keys.length, 1, 'cross-zone pair is a direct road route'); console.log('karen→ruiru', r.km.toFixed(1), 'km', r.minutes.toFixed(0), 'min direct');
r = e.roadRoute('kilimani', 'NKR', 'truck'); assert.ok(r.keys.length >= 2, 'area to upcountry joins several road edges'); console.log('kilimani→NKR', r.km.toFixed(1), 'km via', r.keys.join(' + '));
r = e.roadRoute('H-IND', 'NKR', 'truck'); console.log('H-IND→NKR', r.km.toFixed(0), 'km', r.source);
const p = e.position(r.coords, 0.5); assert.ok(p.pos[0] < 0 && p.pos[1] > 36);
const w = PR.chargeableWeight({ weightKg: 1, dims: { l: 40, w: 30, h: 30 } }, PR.MODES.bike); assert.equal(w.basis, 'volumetric'); assert.equal(w.chargeable, 7.2);
// farm export
const fx = PR.createEngine(PR.PRESETS.farmExport);
const cargo = { weightKg: 2400, dims: { l: 120, w: 100, h: 160 }, pieces: 1, valueKES: 1800000 };
const opts = fx.compare([
  { label: 'Air via JKIA', stops: [{ node: 'farm-naivasha', mode: 'reefer' }, { node: 'JKIA', mode: 'air' }, { node: 'AMS' }] },
  { label: 'Sea via Mombasa', stops: [{ node: 'farm-naivasha', mode: 'reefer' }, { node: 'pack-nbo', mode: 'reefer' }, { node: 'MBA-port', mode: 'sea_reefer' }, { node: 'RTM' }] },
], cargo, { start: Date.UTC(2026, 11, 26, 6), maxHoursCold: 96 });
for (const o of opts) console.log(o.label, 'KES', o.plan.totals.cost.toLocaleString(), Math.round(o.plan.totals.hours), 'h', 'cold chain ok:', o.plan.coldChain.ok, o.cheapest ? '[cheapest]' : '', o.fastest ? '[fastest]' : '');
assert.ok(opts.find((o) => o.label.startsWith('Air')).fastest);
assert.equal(opts.find((o) => o.label.startsWith('Sea')).plan.coldChain.ok, false); // 24-day voyage exceeds a 96 h cut-flower limit
// rate card
e.setRateCard({ zoneOf: (n) => (n.startsWith('H-') ? 'CBD' : n === 'karen' ? 'West' : 'East'), matrix: { CBD: { CBD: 250, West: 350, East: 350 }, West: { West: 300, East: 450 }, East: { East: 300 } }, includedKm: 6, perKm: 25, includedKg: 2, perKg: 40, services: { sameday: { name: 'Same day', multiplier: 1, minutes: 240 }, express: { name: 'Express', multiplier: 1.6, minutes: 90 } }, insurancePct: 1, insuranceMin: 100, codPct: 2, codMin: 50, fuelPct: 0, vatPct: 16 });
const q = e.quote({ from: 'H-CBD', to: 'karen', parcel: { weightKg: 4 }, service: 'express', codAmount: 3500, declaredValue: 12000, insure: true });
console.log(q.lines.map((l) => l.label + ' ' + l.amount).join(' | '), '→ total', q.total);
assert.equal(q.total, q.subtotal + q.vat);
const seq = e.sequence('H-CBD', ['karen', 'kilimani', 'ruiru'], 'bike'); assert.equal(seq.order[0], 'kilimani');
console.log('all engine tests passed');
