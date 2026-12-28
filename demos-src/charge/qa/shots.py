"""Screenshots for the library page into demos/charge/shots/ at 1440, 1366 and 390."""
import asyncio, os
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'demos', 'charge', 'shots')
SETS = {1440: ['overview', 'live', 'stations', 'station/S06', 'batteries', 'sessions', 'riders', 'rider/R121', 'tickets', 'compliance', 'station/S03?tab=compliance', 'accounts', 'account/FA1', 'account/FA1?tab=invoices', 'settlements', 'settlement/SE-202611-H2', 'reports', 'reports?tab=energy', 'reports?tab=opendata', 'settings', 'app/R015', 'app/R124', 'tech/T3', 'host/H2'],
        1366: ['overview', 'live', 'batteries', 'compliance', 'accounts', 'settlements', 'reports'],
        390: ['overview', 'live', 'batteries', 'compliance', 'account/FA1', 'settlement/SE-202611-H2', 'app/R015', 'app/R007', 'app/R124', 'tech/T3', 'host/H2']}
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, routes in SETS.items():
            pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, device_scale_factor=1 if w > 500 else 2)
            await pg.goto('http://localhost:8765/charge/index.html'); await pg.evaluate('localStorage.clear()')
            for r in routes:
                role = 'rider:' + r.split('/')[1] if r.startswith('app/') else 'tech:T3' if r.startswith('tech') else 'host:H2' if r.startswith('host') or (r.startswith('settlement/') and False) else 'operator'
                await pg.evaluate(f"localStorage.setItem('pentarch-charge:role','{role}')")
                await pg.goto('http://localhost:8765/charge/index.html#/' + r); await pg.reload(); await pg.wait_for_timeout(2600 if r in ('overview', 'stations') else 1000)
                name = r.replace('/', '-').replace('?tab=', '-').replace('SE-202611-H2', 'november')
                await pg.screenshot(path=os.path.join(OUT, f'{name}-{w}.png'))
            await pg.evaluate("localStorage.setItem('pentarch-charge:role','operator')")
            await pg.close()
        await b.close()
asyncio.run(main())
