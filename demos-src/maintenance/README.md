# Pentarch Maintain: source

The demo has no bundler. The files in `demos/maintenance/js/*.js` and `css/*.css` are the source and run as they are.

Runtime files:
- `core.js`: shared runtime kit (store, router, tables, Excel, tour).
- `data.js`: reference lists and the seeded plant.
- `logic.js`: the work-order state machine, escalation, PM scheduler, parts-order flow, calibration evaluation and KPIs.
- `docs.js`: job card, QR tags, calibration certificate, PO and Excel.
- `screens-work.js`: overview, work orders, QR report and technician app.
- `screens-assets.js`: assets, PM and calibration.
- `screens-stores.js`: parts, orders, team, alerts, reports and settings.
- `app.js`: boot.

Other files:
- `build-icons.mjs` builds the icon sprite.
- `qa/` holds the Playwright scripts. Serve `demos/` on port 8765 first.
