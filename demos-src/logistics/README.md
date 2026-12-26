# Pentarch Courier: source

The demo has no bundler. The files in `demos/logistics/js/*.js` and `css/*.css` are the source and run as they are.

| File | Contents |
|---|---|
| `engine/` | Pentarch Route Engine: routing, ETA, costing and multi-modal plans. Its README documents the API and how it fits with the FarmGate perishables engine. |
| `build.mjs` | Copies the engine to `demos/logistics/js/engine.js`. Run `node demos-src/logistics/build.mjs`. |
| `build-routes.mjs` | Regenerates the real Nairobi road geometry (`js/routes.js`) from OSRM. It needs network access once. |
| `build-crossroutes.mjs` | Works offline. It adds the cross-zone area-to-area and hub-to-hub pairs (marked `src:"graph"`) by routing over a road graph merged from the cached OSRM geometry, plus a listed corridor (Lang'ata Road, Karen to Galleria). There are no straight-line legs. It prints circuity statistics. Run it after `build-routes.mjs`. |
| `build-icons.mjs` | Builds the Lucide icon sprite. |
| `qa/` | Playwright scripts used for testing and screenshots. Serve `demos/` on port 8765 first (`python3 -m http.server 8765`). |

Runtime files in `demos/logistics/js`:
- `core.js`: store, router, tables, Excel, tour.
- `data.js`: network, rate card and seed.
- `sim.js`: dispatch, trips, hub sorting, proof of delivery and COD.
- `map.js`: Leaflet.
- `offline.js`: the rider app's offline outbox. Actions are queued with their real time and replayed with `PC.withTime` on reconnect; events and proof of delivery get an `offline` flag.
- `pay.js`: rider earnings, M-Pesa B2C payouts and customer ratings. It also adds ratings and pay history to the seed.
- `screens-merchant.js`: the business portal (`#/merchant/<account>/<tab>`).
- `screens-routes.js`: the route planner (`#/routes`) and zones with surge pricing (`#/zones`).
- `docs.js`: labels, waybills, invoices and Excel.
- `screens-*.js`: the screens.
- `app.js`: boot.

Offline shell: `sw.js`, `manifest.webmanifest` and `img/icon-*.png`. After adding or renaming files, run `sh demos-src/build-sw.sh logistics`.
