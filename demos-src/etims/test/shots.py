# Screenshots for the product library at 1440, 1366 and 390 px into demos/etims/shots/.
import re
from playwright.sync_api import sync_playwright
OUT = '/home/claude/pentarch-systems/demos/etims/shots'
names = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(1440, 900), (1366, 768), (390, 844)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1 if w > 500 else 2)
        pg.goto('http://localhost:8791/etims/index.html'); pg.evaluate("localStorage.clear(); localStorage.setItem('pentarch-etims-v1-tour','1')"); pg.reload(); pg.wait_for_timeout(1000)
        def shot(name, route=None, before=None):
            if route is not None: pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_timeout(400)
            if before: before(); pg.wait_for_timeout(350)
            pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); pg.screenshot(path=f'{OUT}/{name}-{w}.png'); names.append(f'{name}-{w}.png')
        shot('overview', '')
        shot('import-check', 'import', lambda: (pg.get_by_role('button', name=re.compile('Use the sample QuickBooks')).click(), pg.get_by_role('button', name=re.compile('Check rows')).click()))
        shot('queue', 'queue')
        sid = pg.evaluate("window.pentarchDemo.store.all('invoices').filter(i=>i.status==='signed' && i.lines.length>1).at(-1).id")
        shot('signed-invoice', f'invoices/{sid}')
        shot('invoice-print', None, lambda: pg.get_by_role('button', name='A4').click())
        pg.keyboard.press('Escape')
        shot('invoices', 'invoices')
        shot('supplier-invoices', 'purchases')
        shot('books-matching', 'purchases?tab=match')
        shot('item-register', 'items')
        shot('stock', 'stock')
        shot('vat3', 'vat')
        shot('outage-log', 'device?tab=outages')
        shot('request-log', 'device?tab=log')
        shot('supplier-compliance', 'purchases?tab=suppliers')
        shot('checks', 'checks')
        shot('device', 'device')
        xid = pg.evaluate("(() => { const s = window.pentarchDemo.store, op = window.pentarchDemo.op; const x = s.all('invoices').find(i => i.status==='signed' && op.isExportSale(s, i) && !i.exportEntry); return x ? x.id : null; })()")
        if xid: shot('export-held', f'invoices/{xid}')
        shot('clients', 'clients')
        pg.close()
    b.close()
print('\n'.join(sorted(set(names))))
