"""Opens every Pentarch Charge screen and reports script errors. Serve demos/ on :8765 first."""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/charge/index.html'
ROUTES = ['overview', 'live', 'stations', 'station/S02', 'station/S02?tab=activity', 'station/S02?tab=host', 'station/S02?tab=uptime', 'station/S04', 'batteries', 'sessions', 'sessions?tab=charging', 'riders', 'rider/R015', 'rider/R121', 'tickets', 'settlements', 'reports', 'reports?tab=revenue', 'reports?tab=energy', 'reports?tab=uptime', 'reports?tab=health', 'settings', 'compliance', 'compliance?tab=attention', 'compliance?tab=people', 'station/S03?tab=compliance', 'station/S06', 'accounts', 'account/FA1', 'account/FA1?tab=invoices', 'account/FA2?tab=riders', 'rider/R007']
async def main():
    w = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900})
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'tile' not in m.text and 'ERR_' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto(BASE + '#/overview'); await pg.wait_for_timeout(1500)
        tid = await pg.evaluate("P.D().tickets[P.D().tickets.length-1].id"); sid = await pg.evaluate("P.D().settlements[0].id")
        for r in ROUTES + [f'ticket/{tid}', f'settlement/{sid}']:
            await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(500)
            h1 = await pg.evaluate("(document.querySelector('#main h1')||{}).textContent||'NO H1'")
            ov = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            print(f'{r:30} {h1[:50]:50} overflow={ov}')
        for role, route in [('rider:R015', 'app/R015'), ('rider:R007', 'app/R007'), ('rider:R121', 'app/R121'), ('tech:T3', 'tech/T3'), ('host:H2', 'host/H2')]:
            await pg.evaluate(f"localStorage.setItem('pentarch-charge:role','{role}')"); await pg.goto(BASE + '#/' + route); await pg.reload(); await pg.wait_for_timeout(800)
            print(route, await pg.evaluate("document.querySelector('#main h1').textContent"), await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"))
        await pg.evaluate("localStorage.setItem('pentarch-charge:role','operator')")
        for e in errs: print('ERR', e)
        print('errors:', len(errs)); await b.close()
asyncio.run(main())
