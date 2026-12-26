import sys, asyncio
from playwright.async_api import async_playwright
slug, out = sys.argv[1], sys.argv[2]; routes = sys.argv[3].split(',')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:8765/{slug}/index.html#/settings'); await pg.wait_for_timeout(1500)
        await pg.evaluate("Object.keys(localStorage).forEach(k=>{ if(!k.endsWith('-tour')&&!k.endsWith('-theme')) localStorage.setItem(k+'-tour','1') })")
        await pg.reload(); await pg.wait_for_timeout(1200)
        for r in routes:
            name = r.replace('?view=','-').split('?')[0].replace('/','-')
            await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(2600)
            sw = await pg.evaluate("document.documentElement.scrollWidth")
            if sw > 391: print('HSCROLL', r, sw)
            await pg.screenshot(path=f'{out}/{name}-390.png', full_page=True)
        # open menu
        await pg.evaluate("location.hash='#/overview'"); await pg.wait_for_timeout(1500)
        await pg.click('#menuBtn'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{out}/menu-390.png')
        print('errors', errs)
        await b.close()
asyncio.run(main())
