# Round five: reports tie out on screen, VAT wording, and the pipeline-to-invoice handoff from Pentarch CRM to Pentarch One.
import asyncio, sys, re
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
H = 768 if W == 1366 else 844 if W < 500 else 900
SH = '/home/claude/pentarch-systems/demos/{}/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
S = 'window.pentarchDemo.store'
num = lambda t: float(re.sub(r'[^0-9.\-]', '', t.replace('(', '-').replace(')', '')) or 0)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': H}, locale='en-GB', device_scale_factor=1 if W > 500 else 2)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/crm/index.html')
        await pg.evaluate("localStorage.clear(); ['pentarch-crm-v1', 'pentarch-one-v1', 'pentarch-one-v1-sister', 'pentarch-books-v1'].forEach((k) => indexedDB.deleteDatabase(k)); ['pentarch-crm-v1', 'pentarch-one-v1', 'pentarch-books-v1'].forEach((k) => localStorage.setItem(k + '-tour', '1'))")
        await pg.reload(); await pg.wait_for_timeout(2000)
        async def nav(r, t=500): await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(t)
        # ---- CRM: accept a quote, which wins the deal and sends it to One
        info = await pg.evaluate(f"(() => {{ const s = {S}; const q = s.find('quotes', (x) => x.status === 'sent' && s.get('deals', x.dealId)?.status === 'open' && !s.get('deals', x.dealId).oneQuoteId); const d = s.get('deals', q.dealId); return {{ q: q.id, number: q.number, deal: d.id, title: d.title, company: s.get('companies', d.companyId).name, lines: q.lines.length }}; }})()")
        await nav(f"quotes/{info['q']}"); await pg.click('button:has-text("Accepted")'); await pg.wait_for_timeout(500)
        check(await pg.evaluate(f"{S}.get('deals', {info['deal']}).status") == 'won', f"accepting quote {info['number']} wins the deal")
        check(await pg.evaluate("JSON.parse(localStorage.getItem('pentarch-suite-handoff') || '[]').length") == 1, 'the won deal is queued for Pentarch One')
        await nav(f"deals/{info['deal']}")
        check(await pg.locator('.one-link:has-text("Sent to Pentarch One")').count() == 1, 'the deal says it was sent to Pentarch One')
        # ---- One: the quotation is waiting, with the CRM note
        await pg.goto('http://localhost:8766/erp/index.html'); await pg.wait_for_timeout(2200)
        so = await pg.evaluate(f"(() => {{ const o = {S}.find('saleOrders', (x) => x.crm); return o ? {{ id: o.id, name: o.name, customer: {S}.get('partners', o.partnerId).name, lines: o.lines.length }} : null; }})()")
        check(so and so['customer'] == info['company'] and so['lines'] == info['lines'], f"One creates quotation {so and so['name']} for {info['company']} with the {info['lines']} quote lines")
        await nav(f"sales/quotations/{so['id']}", 700)
        check(await pg.locator('.note:has-text("won by")').count() == 1, 'the quotation shows it came from the CRM deal, with a link back')
        await pg.screenshot(path=f"{SH.format('erp')}/handoff-quotation-{W}.png")
        await pg.locator('button:has-text("Confirm order")').first.click(); await pg.wait_for_timeout(500)
        if await pg.locator('.modal button:has-text("Approve and confirm")').count(): await pg.click('.modal button:has-text("Approve and confirm")'); await pg.wait_for_timeout(500)
        check(await pg.evaluate(f"{S}.get('saleOrders', {so['id']}).state") == 'sale', 'accounts confirm the order')
        if await pg.locator('a.smart:has-text("Delivery")').count():  # deliver the stocked goods first; invoicing follows deliveries
            await pg.locator('a.smart:has-text("Delivery")').first.click(); await pg.wait_for_timeout(600)
            await pg.locator('button:has-text("Validate")').first.click(); await pg.wait_for_timeout(500)
            if await pg.locator('.modal-foot button.primary').count(): await pg.locator('.modal-foot button.primary').first.click(); await pg.wait_for_timeout(500)
            check(await pg.evaluate(f"{S}.get('pickings', {S}.get('saleOrders', {so['id']}).pickingIds[0]).state") == 'done', 'the store validates the delivery')
            await nav(f"sales/orders/{so['id']}", 600)
        await pg.locator('button:has-text("Create invoice")').first.click(); await pg.wait_for_timeout(600)
        await pg.locator('button:has-text("Confirm")').first.click(); await pg.wait_for_timeout(600)
        inv = await pg.evaluate(f"(() => {{ const i = {S}.find('invoices', (x) => x.saleOrderId === {so['id']}); return i ? {{ name: i.name, state: i.state, etims: !!i.etims }} : null; }})()")
        check(inv and inv['state'] == 'posted' and inv['etims'], f"the invoice {inv and inv['name']} is posted and signed on eTIMS")
        await pg.wait_for_timeout(300)
        # ---- short stock: deliver what is there and keep the rest on a backorder
        pk = await pg.evaluate(f"""(() => {{ const s = {S}, o = window.pentarchDemo.op; const wh = s.all('warehouses')[0].id; const p = s.find('products', (x) => x.type === 'product' && o.onHand(s, x.id, wh) > 2); const have = o.onHand(s, p.id, wh);
          const c = s.find('partners', (x) => x.customer && !x.cash); const so = s.insert('saleOrders', {{ name: s.seq('Q', 5), partnerId: c.id, date: '2026-12-26', validUntil: '2027-01-25', state: 'draft', currency: 'KES', warehouseId: s.all('warehouses')[0].id, salespersonId: null, lines: [{{ productId: p.id, desc: p.name, qty: have + 5, price: p.salePrice, discount: 0, taxCode: 'VAT16' }}], pickingIds: [], invoiceIds: [] }});
          o.confirmSale(s, so.id, '2026-12-26', {{ override: true, by: 'test' }}); return {{ pk: s.get('saleOrders', so.id).pickingIds[0], have, so: so.id }}; }})()""")
        await nav(f"inventory/transfers/{pk['pk']}", 600); await pg.locator('button:has-text("Validate")').first.click(); await pg.wait_for_timeout(400)
        check(await pg.locator('.modal:has-text("Not enough stock")').count() == 1, 'short stock offers to deliver what is in stock')
        await pg.screenshot(path=f"{SH.format('erp')}/backorder-offer-{W}.png")
        await pg.click('.modal button:has-text("Deliver what is in stock")'); await pg.wait_for_timeout(600)
        bo = await pg.evaluate(f"(() => {{ const s = {S}; const p = s.get('pickings', {pk['pk']}); const b = p.backorderId && s.get('pickings', p.backorderId); return {{ state: p.state, done: p.lines[0].qty, bo: b ? b.lines[0].qty : 0, inOrder: s.get('saleOrders', {pk['so']}).pickingIds.length }}; }})()")
        check(bo['state'] == 'done' and abs(bo['done'] - pk['have']) < 1e-6 and abs(bo['bo'] - 5) < 1e-6 and bo['inOrder'] == 2, f"{pk['have']} delivered now, 5 left on a backorder on the same order")
        # ---- back in CRM: the deal shows the order and invoice
        await pg.goto(f"http://localhost:8766/crm/index.html#/deals/{info['deal']}"); await pg.wait_for_timeout(1800)
        panel = await pg.inner_text('.one-link')
        check('Invoiced' in panel and inv['name'] in panel, f'the CRM deal shows the order and invoice {inv["name"]}')
        await pg.locator('.one-link').scroll_into_view_if_needed(); await pg.screenshot(path=f"{SH.format('crm')}/handoff-deal-{W}.png")
        # ---- One: reports tie out on screen
        await pg.goto('http://localhost:8766/erp/index.html#/accounting/reports/pl'); await pg.wait_for_timeout(1800)
        net = await pg.evaluate("(() => { const tr = [...document.querySelectorAll('tr')].find((r) => /Net profit before tax/.test(r.textContent)); return tr ? tr.querySelectorAll('td')[1].textContent : null; })()")
        await nav('accounting/reports/bs', 900)
        cye = await pg.evaluate("(() => { const tr = [...document.querySelectorAll('tr')].find((r) => /Current year earnings/.test(r.textContent)); return tr ? tr.querySelectorAll('td')[1].textContent : null; })()")
        check(net and cye and abs(num(net) - num(cye)) < 1, f'P&L net profit ({net}) = current year earnings on the balance sheet ({cye})')
        check(await pg.locator('text=Balanced: assets').count() >= 1, 'balance sheet shows it balances')
        await nav('accounting/reports/tb', 900); check(await pg.locator('text=Balanced. Period debits').count() >= 1, 'trial balance shows it balances')
        # ---- VAT wording on purchases
        await nav('accounting/bills/new', 700); await pg.locator('button:has-text("Add a line")').first.click(); await pg.wait_for_timeout(300)
        opts = await pg.evaluate("[...document.querySelectorAll('select')].flatMap((s) => [...s.options].map((o) => o.text)).filter((t) => /VAT|rated|Exempt/.test(t))")
        check(any('Zero-rated' in o for o in opts) and any(o.startswith('Exempt') for o in opts) and any('not VAT-registered' in o for o in opts) and not any(o.strip() == 'No VAT' for o in opts), f'purchase VAT choices read Zero-rated, Exempt and No VAT: supplier not VAT-registered')
        await nav('accounting/tax', 700)
        t = await pg.inner_text('main'); check('Zero-rated purchases' in t and 'Exempt purchases' in t and 'not VAT-registered' in t and 'Zero rated' not in t, 'VAT return lists zero-rated, exempt and non-registered purchases separately')
        # ---- Books: same story balances on screen and VAT choices
        await pg.goto('http://localhost:8766/books/index.html#/reports'); await pg.wait_for_timeout(2500)
        await pg.click('button[role=tab]:has-text("Balance sheet")'); await pg.wait_for_timeout(400)
        bt = await pg.inner_text('main'); check('Profit for the year' in bt and 'Surplus this year' not in bt, 'Books balance sheet uses business wording (Profit for the year)')
        await nav('bills/new', 700)
        bo = await pg.evaluate("[...document.querySelectorAll('select')].flatMap((s) => [...s.options].map((o) => o.text))")
        check('Exempt' in bo and 'Zero-rated' in bo and any('not VAT-registered' in o for o in bo) and 'No VAT' not in bo, 'Books bill VAT choices use Zero-rated, Exempt and non-registered')
        for app in ('crm', 'erp', 'books'):
            await pg.goto(f'http://localhost:8766/{app}/index.html'); await pg.wait_for_timeout(1200)
            check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{app}: no sideways scrolling')
        check(not errs, f'no page errors {errs[:3]}')
        await b.close()
asyncio.run(main()); print(f'{len(ok)} passed, {len(bad)} failed')
