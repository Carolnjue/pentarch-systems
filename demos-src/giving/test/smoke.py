# Loads every route at 1440 and 390, collects console/page errors, saves screenshots to /tmp/<slug>/.
import sys, asyncio
from playwright.async_api import async_playwright
slug = sys.argv[1]; routes = sys.argv[2].split(',')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        for w, h in [(1440, 900), (390, 844)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
            pg.on('console', lambda m: m.type == 'error' and errs.append(('console', m.text)))
            await pg.goto(f'http://localhost:8765/{slug}/?notour#/home'); await pg.wait_for_timeout(500)
            for r in routes:
                await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(250)
                sw = await pg.evaluate('document.documentElement.scrollWidth')
                if sw > w + 1: errs.append(('sideways', r, w, sw))
                await pg.screenshot(path=f'/tmp/{slug}/{r.replace("/","_") or "home"}-{w}.png', full_page=False)
            await pg.close()
        await b.close()
        print('\n'.join(map(str, errs)) or 'no errors')
asyncio.run(main())
