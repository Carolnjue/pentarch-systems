# Pentarch Maintain: source

The demo has no bundler. The files in `demos/maintenance/js/*.js` and `css/*.css` are the source and run as they are.

Runtime files:
- `core.js`: shared runtime kit (store, router, tables, Excel, tour).
- `data.js`: reference lists and the seeded plant.
- `logic.js`: the work-order state machine, escalation, PM scheduler, parts-order flow, calibration evaluation and KPIs.
- `field.js`: asset hierarchy helpers, the offline outbox (queue, virtual work-order state, timestamped replay on sync) and the IoT meter and sensor feed simulation.
- `docs.js`: job card, QR tags, calibration certificate, PO and Excel.
- `screens-work.js`: overview, work orders, QR report and technician app.
- `screens-assets.js`: assets, PM and calibration.
- `screens-stores.js`: parts, orders, team, alerts, reports and settings.
- `app.js`: boot.

Other files:
- `build-icons.mjs` builds the icon sprite.
- `qa/` holds the Playwright scripts. Serve `demos/` on port 8765 first.

Offline: `sw.js` caches the app shell, and `manifest.webmanifest` with `img/icon-*.png` makes the technician app installable. After adding or renaming files, run `sh demos-src/maintenance/build-sw.sh` to refresh the cached file list.
