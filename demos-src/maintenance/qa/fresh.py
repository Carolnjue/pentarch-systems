import asyncio, sys
from playwright.async_api import async_playwright
slug=sys.argv[1]; routes=sys.argv[2].split(',')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for r in routes:
            for w in (1440, 390):
                pg = await b.new_page(viewport={'width':w,'height':900}); errs=[]
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(f'http://localhost:8765/{slug}/index.html#/{r}'); await pg.wait_for_timeout(2200)
                sw = await pg.evaluate("document.documentElement.scrollWidth")
                if errs or sw > w+1: print(r, w, errs, 'scrollW', sw)
                await pg.close()
        print('checked', len(routes)*2)
        await b.close()
asyncio.run(main())
