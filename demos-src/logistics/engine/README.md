# Pentarch Route Engine

Routing, multi-modal leg planning, ETA and costing for Pentarch Systems logistics products. It has one file and no dependencies: `pentarch-route-engine.js`.

Two products use it:
- **Pentarch Courier** (`demos/logistics`) uses it for last-mile bike/van routes on real Nairobi roads, hub shuttles, upcountry linehaul, rate-card quotes and rider assignment.
- **The DSS farm-export product** uses it for farm → packhouse → airport/port → buyer itineraries by van, reefer truck, air freight or sea reefer, with cold-chain checks and cost and CO₂ comparison.

Load it in the browser with `<script src="js/engine.js"></script>`, which exposes `window.PentarchRoute`. In Node, use `require('./pentarch-route-engine.js')`.

Build: `node ../build.mjs` copies the file to `demos/logistics/js/engine.js`. Test: `node test-engine.mjs`.

## How it fits with the FarmGate perishables engine

The farm team ships its own engine, `demos-src/farm-ops/engine/logistics.js` (`window.FarmLogistics`). The two engines have separate jobs and do not overlap.

| Question | Engine |
|---|---|
| Which mode should this fresh-produce load use (air, sea reefer, SGR + sea, sea–air, reefer truck, van)? What is its shelf-life margin, cold-chain risk, container fill and landed cost? | **FarmLogistics.analyse()** |
| Which road does the truck or rider take? How many road km and minutes is it? Where is the vehicle now on the map? Which driver is nearest? In what order should the drops go? What does the courier rate card charge? | **PentarchRoute** (this engine) |

To connect them in a farm product:
1. Call `FarmLogistics.analyse()` to choose the option, then `FarmLogistics.plan()` to get its timed legs.
2. For each road leg, call `engine.roadRoute(from, to, 'reefer' | 'van')` to replace the leg's straight-line km and hours with real road distance, real ETA and geometry for the live map. Animate it with `engine.position(coords, f)`.
3. Use `engine.assign()` to pick the truck and `engine.sequence()` for multi-farm pickups.

`PentarchRoute.plan()` and `PRESETS.farmExport` stay as a simple multi-modal costing fallback for products without the perishables model. Shelf-life scoring and the cold-chain decision belong to FarmLogistics.

## Concepts

| Term | Meaning |
|---|---|
| **node** | A place: `{ name, lat, lng, kind? }`. Examples are hubs, delivery areas, farms, JKIA and Mombasa port. |
| **edge** | Real road geometry between two nodes, keyed `'A>B'`: `{ d: metres, t: seconds, c: [[lat,lng],…] }`. The Nairobi set is generated from OpenStreetMap via OSRM by `build-routes.mjs`. The cross-zone and hub-to-hub pairs are added offline by `build-crossroutes.mjs` along the same road geometry (`src: 'graph'`). |
| **link** | A non-road lane (air, sea or a contracted linehaul): `{ from, to, mode, km?, hours?, both? }`. |
| **mode** | A vehicle type with speed, cost and capacity. Built in: `bike`, `van`, `truck`, `reefer`, `air`, `sea_reefer`. Every field can be overridden. |

## API

### `PentarchRoute.createEngine(config) → engine`

`config` has these fields:
- `nodes`
- `edges`
- `links`
- `modes`: overrides, e.g. `{ reefer: { costPerKm: 190 } }`
- `rateCard`: optional, used by `quote()`

### Routing

- `engine.roadRoute(from, to, mode = 'van')` returns `{ km, minutes, coords, keys, source }`. Results are memoised per from, to and mode; adding nodes or edges clears the memo.
  - It finds the fastest path over the edge graph with Dijkstra, joining several edges where needed (e.g. Karen → CBD → Ruiru).
  - With no graph path, it returns a straight line × `mode.circuity`, and `source` is `'estimate'`.
  - Minutes are scaled per mode: OSRM free-flow × 1.05 for bikes, × 1.45 for vans in Nairobi traffic, and × 1.15 otherwise.
- `engine.distance(from, to, mode)` returns road km.
- `engine.nearest(pointOrId, filter)` returns the closest node, `{ id, km }`.
- `engine.position(coords, fraction)` returns `{ pos:[lat,lng], bearing, km }`, the point that far along a path. Cumulative distances are memoised, so it is cheap to call on every animation frame.
- `engine.sequence(start, stops, mode)` returns `{ order, minutes }`. It orders a rider's drops by nearest neighbour, then improves the order with 2-opt.

### Assignment

`engine.assign({ pickup, weightKg }, vehicles)` ranks vehicles best-first.
- Each vehicle is `{ id, node, mode, loadKg, jobs, online }`.
- The score is road ETA to the pickup, plus 9 min per job already held, plus a large penalty if the parcel will not fit the vehicle.
- Each result has `etaMinutes`, `km`, `fits` and `score` added.

### Costing

- `engine.chargeableWeight(parcel, mode)` returns `{ actual, volumetric, chargeable, basis }`.
  - Volumetric weight is L×W×H ÷ `mode.volDivisor` (5000 for courier, 6000 for air).
  - The result is multiplied by `pieces`.
- `engine.legCost({ mode, km }, cargo)` returns `{ cost, units, detail, co2Kg, chargeableKg }`. The formula depends on the mode:
  - **Road:** `fixed + km × costPerKm`, prorated by the share of capacity used. If `cargo.fullLoad`, it is charged per full vehicle instead.
  - **Air:** `fixed + chargeable kg × perKg`.
  - **Sea reefer:** per 40 ft container.
- `engine.quote(req)` prices a courier parcel from the rate card.
  - `req` is `{ from, to, parcel, service, codAmount, declaredValue, insure, fragile, discountPct, surge }`. `surge` is optional, `{ multiplier, label }`, and the app works it out from its zone and time rules.
  - It returns `{ lines, subtotal, vat, total, km, chargeableKg, etaMinutes, zoneFrom, zoneTo, service }`.
  - The price is built in this order:
    1. zone matrix base;
    2. km over `includedKm` × `perKm`;
    3. chargeable kg over `includedKg` × `perKg`;
    4. service multiplier, then surge multiplier (if any);
    5. fuel surcharge %, fragile fee, insurance % (with a minimum), COD fee % (with a minimum) and account discount;
    6. VAT.
  - Destinations listed in `rateCard.upcountry[nodeId]` use `{ base, perKg, hours }` instead.

### Multi-modal planning (farm export)

```js
const fx = PentarchRoute.createEngine(PentarchRoute.PRESETS.farmExport);
const plan = fx.plan(
  [{ node: 'farm-naivasha', mode: 'reefer' }, { node: 'JKIA', mode: 'air' }, { node: 'AMS' }],
  { weightKg: 2400, dims: { l: 120, w: 100, h: 160 } },
  { start: Date.now(), maxHoursCold: 96, handlingH: 1 }
);
// plan.legs[i]: { from, to, mode, km, hours, cost, costDetail, co2Kg, depart, arrive, coords, reefer }
// plan.totals:  { km, hours, cost, co2Kg }   plan.eta (ms)   plan.coldChain: { ok, hours, limit, brokenAt }
```

How `plan()` works:
- Each stop names the mode used to reach the next stop.
- Hours include each mode's `dwellH` (airport cut-off, port dwell), plus `handlingH` between legs.
- The cold chain fails if any leg is not temperature-controlled, or if the door-to-door hours exceed `maxHoursCold`.

`fx.compare([{ label, stops }, …], cargo, opts)` runs `plan()` for each option. It sorts them by cost and flags `cheapest`, `fastest` and `greenest`.

The preset `PRESETS.farmExport` has these nodes:
- farms: Naivasha, Murang'a and Meru;
- a Mombasa Road packhouse;
- JKIA and Mombasa port;
- destinations: Amsterdam, Dubai, Rotterdam and Jebel Ali.

It also has air and sea lanes with typical transit hours. To extend it, use `addNode`, `addLink` and `addEdges`.

### Default mode table (KES, editable)

| mode | speed km/h | KES/km | fixed | per kg | capacity | reefer |
|---|---|---|---|---|---|---|
| bike | 24 | 22 | 80 | – | 20 kg | no |
| van | 28 | 48 | 400 | – | 900 kg | no |
| truck | 55 | 130 | 2,500 | – | 10 t | no |
| reefer | 50 | 175 | 4,000 | – | 8 t | yes |
| air | 750 | – | 9,500 | 265 | 20 t | yes |
| sea_reefer | 30 | – | 410,000 / container | – | 26 t | yes |

These rates are planning defaults, not quotes. Each operator sets its own rates in the product's settings.
