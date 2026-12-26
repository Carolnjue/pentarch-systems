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

## Relation to Pentarch Route Engine
`demos-src/logistics/engine/pentarch-route-engine.js` (Courier) is a separate engine that handles real road geometry, ETAs and rider assignment. This engine handles the decision about which mode to use for perishables, based on shelf life, temperature groups, container fill, Incoterm-relevant costs and air chargeable weight. The two could be merged later: use PentarchRoute for road legs and geometry, and keep the perishables scoring here.

Quick test: `node -e "const L=require('./logistics.js');console.log(L.analyse({destination:'AMS',weightKg:18000,crops:[{id:'avocado',kg:18000}]}).best.label)"`. The expected output is `SGR rail + sea reefer`.
