import sys, asyncio
from playwright.async_api import async_playwright
slug, outdir, width = sys.argv[1], sys.argv[2], int(sys.argv[3]); routes = sys.argv[4].split(',')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':width,'height':900 if width>500 else 844}, device_scale_factor=1)
        pg = await ctx.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:8765/{slug}/index.html#/settings')
        await pg.evaluate("Object.keys(localStorage).filter(k=>k.endsWith('-v1')).forEach(k=>localStorage.setItem(k+'-tour','1'))"); await pg.reload()
        await pg.wait_for_timeout(1500)
        for r in routes:
            name = r.replace('/','-').replace('?','-').replace('=','-')
            await pg.evaluate(f"location.hash='#/{r}'")
            await pg.wait_for_timeout(3500)
            full = width < 500 or r in ('reports','parcels','accounts','rates','book')
            await pg.screenshot(path=f'{outdir}/{name}-{width}.png', full_page=full)
        print('errors', errs)
        await b.close()
asyncio.run(main())
