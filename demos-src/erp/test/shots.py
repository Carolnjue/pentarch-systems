# Screenshots of key screens at 1440 and 390. Args: slug key out_dir routes_js
import sys, asyncio
from playwright.async_api import async_playwright
slug, key, out, js = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
only = sys.argv[5].split(',') if len(sys.argv) > 5 else None
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            if only and str(w) not in only: continue
            pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1 if w > 500 else 2)
            await pg.goto(f'http://localhost:8766/{slug}/index.html'); await pg.evaluate(f"localStorage.setItem('{key}-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
            shots = await pg.evaluate(js)
            for name, route in shots:
                await pg.evaluate(f"location.hash = '#/{route}'"); await pg.wait_for_timeout(450)
                await pg.screenshot(path=f'{out}/{name}-{w}.png', full_page=False)
            await pg.close()
        await b.close()
asyncio.run(main())
