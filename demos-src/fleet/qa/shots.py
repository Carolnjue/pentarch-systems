"""Screenshots for the library page into demos/fleet/shots/ at 1440, 1366 and 390."""
import asyncio, os
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'demos', 'fleet', 'shots')
SETS = {1440: ['overview', 'collections', 'map', 'vehicles', 'vehicle/V06', 'compliance', 'fuel', 'maintenance', 'job/J414', 'fines', 'statements', 'statement/ST-202611-M01', 'reports', 'reports?tab=cost', 'reports?tab=idle', 'owner/M01', 'driver/C001', 'trips', 'worktickets', 'workticket/WT1', 'crew?tab=hours', 'settings'],
        1366: ['overview', 'collections', 'map', 'compliance', 'crew?tab=hours', 'statements', 'reports'],
        390: ['overview', 'collections', 'map', 'compliance', 'fuel', 'crew?tab=hours', 'worktickets', 'statement/ST-202611-M01', 'owner/M01', 'driver/C001']}
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, routes in SETS.items():
            pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, device_scale_factor=1 if w > 500 else 2)
            await pg.goto('http://localhost:8765/fleet/index.html'); await pg.evaluate('localStorage.clear()')
            for r in routes:
                role = 'driver:C001' if r.startswith('driver') else 'owner:M01' if r.startswith('owner') else 'manager'
                await pg.evaluate(f"localStorage.setItem('pentarch-fleet:role','{role}')")
                await pg.goto('http://localhost:8765/fleet/index.html#/' + r); await pg.reload(); await pg.wait_for_timeout(2600 if 'map' in r or r == 'overview' else 900)
                name = r.replace('/', '-').replace('?tab=', '-').replace('ST-202611-M01', 'november')
                await pg.screenshot(path=os.path.join(OUT, f'{name}-{w}.png'))
            await pg.evaluate("localStorage.setItem('pentarch-fleet:role','manager')")
            await pg.close()
        await b.close()
asyncio.run(main())
