# Loads every route for every role and reports console errors. Usage: smoke.py <slug> <routes-js>
import sys, asyncio, json
from playwright.async_api import async_playwright
slug = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto(f'http://localhost:8790/{slug}/index.html?notour'); await pg.wait_for_timeout(1200)
        routes = await pg.evaluate(sys.argv[2])
        for role, rs in routes.items():
            if role != '-': await pg.select_option('.role-sel', role); await pg.wait_for_timeout(250)
            for r in rs:
                n = len(errs); await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(250)
                h1 = await pg.evaluate("(document.querySelector('.ph h1')||{}).textContent||''")
                if len(errs) > n or not h1: print(role, r, 'H1:', h1[:40], errs[n:])
        print('done; errors:', len(errs)); await b.close()
asyncio.run(main())
