import sys, asyncio
from playwright.async_api import async_playwright
BASE = 'http://localhost:8791/payroll/index.html'
ROUTES = ['', 'runs', 'returns', 'remittances', 'p9', 'employees', 'leave', 'attendance', 'loans', 'me', 'rules', 'settings']
async def main(width):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': width, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(BASE); await pg.evaluate("localStorage.clear(); localStorage.setItem('pentarch-payroll-v1-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1200)
        for r in ROUTES + ['runs/' + str(await pg.evaluate("window.pentarchDemo.store.all('payruns').at(-1).id")), 'employees/' + str(await pg.evaluate("window.pentarchDemo.store.all('employees')[5].id"))]:
            n0 = len(errs); await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(300)
            body = await pg.inner_text('main'); sw = await pg.evaluate('document.documentElement.scrollWidth')
            print(f"{r:22s} {len(body):6d}{' ERR' if len(errs) > n0 else ''}{f' HSCROLL {sw}' if sw > width + 1 else ''}{' EMPTY' if len(body) < 60 else ''}")
        for e in errs[:20]: print('  !', e[:300])
        await b.close()
asyncio.run(main(int(sys.argv[1]) if len(sys.argv) > 1 else 1440))
