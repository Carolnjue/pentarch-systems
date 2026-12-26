import sys, asyncio
from playwright.async_api import async_playwright
slug = sys.argv[1]; routes = sys.argv[2].split(',')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':1440,'height':900})
        errs = []
        pg.on('console', lambda m: errs.append(('console', m.text)) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
        await pg.goto(f'http://localhost:8765/{slug}/index.html#/overview')
        await pg.wait_for_timeout(2500)
        for r in routes:
            await pg.evaluate(f"location.hash='#/{r}'")
            await pg.wait_for_timeout(1200)
            t = await pg.evaluate("document.querySelector('#main').innerText.slice(0,80).replace(/\\n/g,' | ')")
            print(r, '→', t)
        for e in errs: print('ERR', e)
        await b.close()
asyncio.run(main())
