# Pentarch Charge: source

No bundler. The files in `demos/charge/js` and `css` are the source and run as they are.

| File | Contents |
|---|---|
| `js/core.js` | Store (localStorage), router, tables with search, filters, Excel/CSV export, modals, print, SVG charts |
| `js/logic.js` | Pricing and rules, also loaded by the Node checks: VAT split, EPRA time-of-use, session and swap pricing, day pass, idle cap, battery pick and health, utilisation, uptime, host settlement, prepaid M-Pesa limit |
| `js/data.js` | Sample operator: 10 sites, 8 cabinets, 9 chargers, 214 batteries, 142 riders, 58 days of daily figures and 4 days of swaps and sessions (all names fictional) |
| `js/app.js`, `sim.js`, `screens-*.js`, `boot.js` | Navigation and roles, simulated OCPP chargers, cabinets, wallet and map, screens |

Commands (serve `demos/` on port 8765 first: `python3 -m http.server 8765`):
- `node demos-src/charge/test/check-charge.mjs`: maths and sample-data checks
- `python3 demos-src/charge/test/flows.py 1440 1366 390`: end-to-end flows, layout, tap targets, axe
- `python3 demos-src/charge/qa/shots.py` then `python3 demos-src/charge/make_product_json.py`: screenshots and product.json
- `sh demos-src/charge/icons.sh`: rebuild the icon sprite; `sh demos-src/charge/build-sw.sh`: refresh the offline file list

Research behind the features: `/home/claude/research/new-systems/charge.md`.
