"""Opens every Pentarch Fleet screen and reports console errors. Serve demos/ on :8765 first."""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/fleet/index.html'
ROUTES = ['crew?tab=hours', 'fines', 'fuel', 'overview', 'collections', 'map', 'vehicles', 'vehicle/V01', 'vehicle/V01?tab=collections', 'vehicle/V01?tab=fuel', 'vehicle/V01?tab=maintenance', 'vehicle/V01?tab=fines',
          'crew', 'crew/C001', 'compliance', 'trips', 'trips?tab=routes', 'fuel', 'fuel?flag=1', 'maintenance', 'maintenance?tab=jobs', 'fines', 'statements', 'owners', 'reports',
          'reports?tab=cost', 'reports?tab=idle', 'reports?tab=targets', 'reports?tab=levies', 'settings', 'owner/M01']
async def main():
    w = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': w, 'height': 900})
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'tile' not in m.text and 'ERR_' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto(BASE + '#/overview'); await pg.wait_for_timeout(1500)
        for r in ROUTES:
            await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(500)
            h1 = await pg.evaluate("(document.querySelector('#main h1')||{}).textContent||'NO H1'")
            ov = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            print(f'{r:32} {h1[:50]:50} overflow={ov}')
        await pg.evaluate("localStorage.setItem('pentarch-fleet:role','driver:C001')"); await pg.goto(BASE + '#/driver/C001'); await pg.wait_for_timeout(800)
        print('driver', await pg.evaluate("document.querySelector('#main h1').textContent"))
        await pg.evaluate("localStorage.setItem('pentarch-fleet:role','manager')")
        for e in errs: print('ERR', e)
        print('errors:', len(errs))
        await b.close()
asyncio.run(main())
