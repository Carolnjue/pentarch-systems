# Opens the main dialogs at 390×844 and 1366×768 and runs the same layout checks inside them.
import asyncio, sys, json, re
from playwright.async_api import async_playwright
sys.path.insert(0, '/home/claude/pentarch-systems/demos-src/erp/test')
src = open('/home/claude/pentarch-systems/demos-src/erp/test/layout_audit.py').read()
CHECK = re.search(r'CHECK = r"""(.*?)"""', src, re.S).group(1)
S = 'window.pentarchDemo.store'
CASES = {
  'erp': [("accounting/invoices/' + " + S + ".find('invoices', i => i.type === 'out' && i.state === 'posted' && window.pentarchDemo.op.invoiceResidual(i) > 0).id + '", 'Register payment'),
          ("accounting/invoices/' + " + S + ".find('invoices', i => i.type === 'out' && i.state === 'posted' && window.pentarchDemo.op.invoiceResidual(i) > 0).id + '", 'Request M-Pesa'),
          ('sales/customers', 'Import'), ('sales/customers', 'New customer'), ('inventory/products', 'New product'), ('pos/till', 'Open'), ('accounting/fx', 'Closing rates'),
          ("accounting/invoices/' + " + S + ".find('invoices', i => i.type === 'out' && i.state === 'posted').id + '", 'Print')],
  'books': [('', 'Money in'), ('', 'Money out'), ('bank', 'Import statement'), ('recurring', 'New schedule'), ('reports', 'Print / PDF'), ('contacts', 'New contact')],
  'crm': [("deals/' + " + S + ".find('deals', d => d.status === 'open').id + '", 'WhatsApp'), ("deals/' + " + S + ".find('deals', d => d.status === 'open').id + '", 'Activity'), ('leads', 'New lead'), ('deals', 'New deal')],
}
KEY = {'erp': 'pentarch-one-v1', 'books': 'pentarch-books-v1', 'crm': 'pentarch-crm-v1'}
async def main():
    total = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for app, cases in CASES.items():
            for vw, vh in [(390, 844), (1366, 768)]:
                pg = await b.new_page(viewport={'width': vw, 'height': vh})
                await pg.goto(f'http://localhost:8766/{app}/index.html'); await pg.evaluate(f"localStorage.setItem('{KEY[app]}-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1800)
                for route, btn in cases:
                    await pg.evaluate(f"location.hash = '#/{route}'"); await pg.wait_for_timeout(400)
                    loc = pg.locator(f'main button:has-text("{btn}"), .page button:has-text("{btn}"), button:has-text("{btn}")').first
                    if not await loc.count(): print('MISSING', app, vw, route[:40], btn); continue
                    await loc.click(); await pg.wait_for_timeout(500)
                    m = pg.locator('.modal').first
                    if not await m.count(): print('NO MODAL', app, vw, btn); continue
                    res = await pg.evaluate(CHECK)
                    fit = await pg.evaluate("(() => { const r = document.querySelector('.modal').getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; })()")
                    if not fit: res.append({'k': 'modal-off-screen'})
                    for o in res: print(app, vw, btn, o); total += 1
                    await pg.screenshot(path=f'/tmp/la/modal-{app}-{vw}-{re.sub("[^a-z]+", "-", btn.lower())}.png')
                    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
                    if await pg.locator('.modal').count(): await pg.locator('.modal button:has-text("Cancel"), .modal button:has-text("Close"), .modal [aria-label=Close]').first.click(); await pg.wait_for_timeout(200)
                await pg.close()
        await b.close()
    print('TOTAL', total)
asyncio.run(main())
