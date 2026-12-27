# Product screenshots for the library page: each state at 1440x900, 1366x768 and 390x844, saved to demos/<slug>/shots/<name>-<width>.png.
# Usage: python3 shots.py <slug> '<name>|<js>' ...   (serve demos/ on http://localhost:8765 first; states run in order on fresh demo data)
import asyncio, sys, os
from playwright.async_api import async_playwright
SLUG = sys.argv[1]; STATES = [a.split('|', 1) for a in sys.argv[2:]]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'demos', SLUG, 'shots')
async def main():
    os.makedirs(OUT, exist_ok=True); names = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1 if w > 400 else 2)
            await pg.goto(f'http://localhost:8765/{SLUG}/?notour'); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)
            for name, js in STATES:
                await pg.evaluate(js); await pg.wait_for_timeout(700)
                await pg.evaluate('window.scrollTo(0,0)'); f = f'{name}-{w}.png'
                await pg.screenshot(path=os.path.join(OUT, f)); names.append(f)
            await pg.close()
        await b.close()
    print('\n'.join(names))
asyncio.run(main())
