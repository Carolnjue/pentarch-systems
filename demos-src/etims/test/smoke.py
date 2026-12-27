# Visits every route at a width, reports page errors, horizontal scroll and empty pages.
import sys, asyncio
from playwright.async_api import async_playwright
BASE = 'http://localhost:8791/etims/index.html'
ROUTES = ['', 'import', 'invoices', 'queue', 'credit-notes', 'purchases', 'purchases?tab=match', 'items', 'customers', 'stock', 'vat', 'device', 'device?tab=outages', 'device?tab=log', 'clients', 'settings', 'invoices/new', 'checks', 'purchases?tab=suppliers']
async def main(width):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': width, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(BASE); await pg.evaluate("localStorage.clear(); localStorage.setItem('pentarch-etims-v1-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1200)
        for r in ROUTES:
            n0 = len(errs); await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(300)
            body = await pg.inner_text('main'); sw = await pg.evaluate('document.documentElement.scrollWidth')
            flag = (' ERR' if len(errs) > n0 else '') + (f' HSCROLL {sw}' if sw > width + 1 else '') + (' EMPTY' if len(body) < 60 else '')
            print(f'{r:24s} {len(body):6d}{flag}')
        inv = await pg.evaluate("window.pentarchDemo.store.all('invoices').find(i=>i.status==='signed').id")
        await pg.evaluate(f"location.hash='#/invoices/{inv}'"); await pg.wait_for_timeout(300); print('detail', len(await pg.inner_text('main')))
        for e in errs[:20]: print('  !', e[:300])
        await b.close()
asyncio.run(main(int(sys.argv[1]) if len(sys.argv) > 1 else 1440))
