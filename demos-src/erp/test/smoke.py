# Visits every menu route of a demo, records console errors and page errors.
import sys, json, asyncio
from playwright.async_api import async_playwright
slug = sys.argv[1]; routes = json.loads(sys.argv[2]); width = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': width, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(('pageerror', pg.url, str(e))))
        pg.on('console', lambda m: m.type == 'error' and errs.append(('console', pg.url, m.text)))
        await pg.goto(f'http://localhost:8766/{slug}/index.html')
        await pg.evaluate("localStorage.setItem('pentarch-one-v1-tour','1');localStorage.setItem('pentarch-books-v1-tour','1');localStorage.setItem('pentarch-crm-v1-tour','1')")
        await pg.wait_for_timeout(1500)
        for r in routes:
            n0 = len(errs)
            await pg.evaluate(f"location.hash = '#/{r}'")
            await pg.wait_for_timeout(250)
            body = await pg.inner_text('main')
            sw = await pg.evaluate("document.documentElement.scrollWidth")
            flag = '' if len(errs) == n0 else ' ERR'
            if sw > width + 1: flag += f' HSCROLL {sw}'
            if 'not found' in body.lower()[:200] or len(body) < 40: flag += ' EMPTY?'
            print(f'{r:40s} {len(body):6d}{flag}')
        for e in errs[:30]: print(e)
        await b.close()
asyncio.run(main())
