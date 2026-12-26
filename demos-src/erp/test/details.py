import sys, json, asyncio
from playwright.async_api import async_playwright
slug, key, js, width = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': width, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(('pageerror', pg.url, str(e))))
        pg.on('console', lambda m: m.type == 'error' and errs.append(('console', pg.url, m.text)))
        await pg.goto(f'http://localhost:8766/{slug}/index.html'); await pg.evaluate(f"localStorage.setItem('{key}-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        routes = await pg.evaluate(js)
        for r in routes:
            n0 = len(errs); await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(250)
            body = await pg.inner_text('main'); sw = await pg.evaluate("document.documentElement.scrollWidth")
            flag = ('' if len(errs) == n0 else ' ERR') + (f' HSCROLL {sw}' if sw > width + 1 else '') + (' EMPTY?' if len(body) < 60 else '')
            print(f'{r:44s} {len(body):6d}{flag}')
        for e in errs[:20]: print(e)
        await b.close()
asyncio.run(main())
