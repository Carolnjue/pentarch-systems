import sys, asyncio
from playwright.async_api import async_playwright
async def main():
    w = int(sys.argv[1]); routes = sys.argv[2].split(','); out = sys.argv[3]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844})
        await pg.goto('http://localhost:8791/payroll/index.html'); await pg.evaluate("localStorage.setItem('pentarch-payroll-v1-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1000)
        for r in routes:
            if r.startswith('js:'): await pg.evaluate(r[3:]); await pg.wait_for_timeout(500); continue
            await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(500)
            await pg.screenshot(path=f"{out}/{(r or 'home').replace('/','_').replace('?','_')}-{w}.png", full_page=len(sys.argv) > 4)
        await b.close()
asyncio.run(main())
