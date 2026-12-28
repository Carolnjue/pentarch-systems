# Pentarch Fleet: source

No bundler. The files in `demos/fleet/js` and `css` are the source and run as they are.

| File | Contents |
|---|---|
| `js/core.js` | Store (localStorage), router, tables with search, filters, Excel/CSV export, modals, print, SVG charts |
| `js/logic.js` | Business rules, also loaded by the Node checks: day results, levies, owner statements, M-Pesa till charges, fuel checks, documents, speeding fine bands, cost per km, idle time, payroll, driver score, inspections, GPS simulation |
| `js/data.js` | Sample SACCO with 58 days of history (all names fictional) |
| `js/app.js`, `sim.js`, `screens-*.js`, `boot.js` | Navigation and roles, simulated tracker and till feeds, screens |

Commands (serve `demos/` on port 8765 first: `python3 -m http.server 8765`):
- `node demos-src/fleet/test/check-fleet.mjs`: maths and sample-data checks
- `python3 demos-src/fleet/test/flows.py 1440 1366 390`: end-to-end flows, layout, tap targets, axe
- `python3 demos-src/fleet/qa/shots.py` then `python3 demos-src/fleet/make_product_json.py`: screenshots and product.json
- `sh demos-src/fleet/icons.sh`: rebuild the icon sprite; `sh demos-src/fleet/build-sw.sh`: refresh the offline file list

Research behind the features: `/home/claude/research/new-systems/fleet.md`.
