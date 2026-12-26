# FarmGate logistics engine

One file, no dependencies: `logistics.js`. In the browser it exposes `window.FarmLogistics`; in Node, `require('./logistics.js')`. The build copies it to `demos/farm-*/js/logistics.js`.

## What it does
`FarmLogistics.analyse(input, rateOverrides)` compares every way to move a fresh-produce load and recommends one.

- **Input:** `{ destination, weightKg, volumeM3?, crops: [{ id, kg }], deadlineDays?, priority? }`. `destination` is a key of `DESTS`: Nairobi areas, Kenyan towns, Europe, the Gulf or Asia. `priority` is one of `balanced`, `cheapest`, `fastest`, `freshest` or `greenest`.
- **Options compared:**
  - ambient van, refrigerated truck and motorbike courier for local loads;
  - air from JKIA, sea reefer by road to Mombasa, SGR rail plus sea, and sea–air through Dubai for export loads.
- **Each option returns:**
  - cost: total in KES, KES per kg, and freight and paperwork separately;
  - transit time in days;
  - cold-chain risk (0–100) with reasons;
  - shelf-life margin in days, using the crop with the shortest life in the mix;
  - CO2 in kg;
  - a score (0–100);
  - issues, such as "misses the deadline" or "fills 7% of a reefer";
  - the legs.
- **Output:** `best` (the highest-scoring option that is viable and on time) and `warnings`, such as mixed temperature groups or vessels rerouting round the Cape.

Other functions:
- `FarmLogistics.plan(option, startISO)` turns an option into timed legs for dispatch.
- `FarmLogistics.telemetry(legs, group, seed, upTo)` gives a demo temperature log.

## Data
- `CROPS` holds shelf-life ranges, the planning shelf life, storage temperature and temperature group (A 0–2 °C, B 5–10 °C, C 12–15 °C, D dry).
- `DEFAULT_RATES` is the rate card: air US$ per kg by region, sea US$ per 40 ft reefer, sea days, road and SGR rates, KEPHIS fees and DESNZ CO2 factors.
- `rateOverrides` lets the app change any of these values without editing the file.

Sources and estimates are listed in `out/farm/research.md`.

## Road legs from the Pentarch Route Engine
`analyse(input, overrides, { road })` takes an optional road provider. The apps pass `SJ.roadOpts()`, which wraps `farm-shared/js/roads.js` (FarmRoads). FarmRoads builds a Pentarch Route Engine (`demos-src/logistics/engine/pentarch-route-engine.js`) over Courier's OpenStreetMap road set (`demos/logistics/js/routes.js`).

- **Real roads:** Nairobi hub-to-area roads and the Industrial Area linehaul to Mombasa, Nakuru and Kisumu come from that road set.
- **The farm's first mile:** this is estimated (straight line times circuity) until the farm's position is set.
- **On each leg:** road legs carry `km`, `hours`, `coords` and `src` (`road`, `mixed`, `estimate` or `rate card`). The maps draw these coordinates.
- **Delivery rounds:** drops are sequenced with the engine's nearest-neighbour plus 2-opt.
- **What stays here:** the perishables scoring (shelf life, temperature groups, container fill, chargeable weight).

Both copies are made at build time (`farm-shared/build.mjs`), so any fix to the shared engine flows through on the next build.

Quick test: `node -e "const L=require('./logistics.js');console.log(L.analyse({destination:'AMS',weightKg:18000,crops:[{id:'avocado',kg:18000}]}).best.label)"`. The expected output is `SGR rail + sea reefer`.
