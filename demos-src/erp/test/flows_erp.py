# End-to-end flows in Pentarch One through the UI, plus Excel export checks.
import asyncio, sys, os, openpyxl
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
OUT = '/home/claude/pentarch-systems/demos/erp/shots'
ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': 768 if W == 1366 else 900}, accept_downloads=True, locale='en-GB')
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/erp/index.html'); await pg.wait_for_timeout(1500)
        # tour shows on first visit
        check(await pg.locator('.tour-card').count() == 1, 'tour opens on first visit')
        await pg.click('text=Skip tour'); await pg.wait_for_timeout(200)
        check(await pg.locator('.tour-card').count() == 0, 'tour can be skipped')
        S = "window.pentarchDemo.store"
        # --- quotation to cash ---
        await pg.evaluate("location.hash='#/sales/quotations/new'"); await pg.wait_for_timeout(300)
        cust = await pg.evaluate(f"{S}.find('partners', p => p.name.startsWith('Kijani')).id")
        await pg.locator('.panel select').first.select_option(str(cust))
        await pg.click('text=Add a line'); await pg.wait_for_timeout(100)
        led = await pg.evaluate(f"{S}.find('products', p => p.sku === 'LED-6048').id")
        sel = pg.locator('table.lines select, .mline select').first
        await sel.select_option(str(led)); await pg.wait_for_timeout(100)
        qty = pg.locator('table.lines input[type=number], .mline input[type=number]').first
        await qty.fill('12'); await pg.wait_for_timeout(100)
        await pg.click('button:has-text("Confirm order")'); await pg.wait_for_timeout(400)
        so = await pg.evaluate(f"{S}.all('saleOrders').slice(-1)[0]")
        check(so['state'] == 'sale' and so['lines'][0]['qty'] == 12, f"quotation {so['name']} confirmed as order")
        await pg.click('a.smart:has-text("Delivery")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Validate")'); await pg.wait_for_timeout(400)
        pk = await pg.evaluate(f"{S}.get('pickings', {so['pickingIds'][0]}).state")
        check(pk == 'done', 'delivery validated')
        await pg.evaluate(f"location.hash='#/sales/orders/{so['id']}'"); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Create invoice")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Confirm")'); await pg.wait_for_timeout(400)
        inv = await pg.evaluate(f"{S}.all('invoices').slice(-1)[0]")
        check(inv['state'] == 'posted' and inv.get('etims'), f"invoice {inv['name']} posted and eTIMS-signed (demo)")
        await pg.screenshot(path=f'{OUT}/flow-invoice-posted-{W}.png')
        await pg.click('button:has-text("M-Pesa request")'); await pg.wait_for_timeout(200)
        await pg.click('button:has-text("Send STK push")'); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=f'{OUT}/flow-stk-push-{W}.png')
        await pg.wait_for_timeout(3000)
        await pg.click('.modal button:has-text("Done")'); await pg.wait_for_timeout(300)
        st = await pg.evaluate(f"(() => {{ const i = {S}.all('invoices').slice(-1)[0]; return i.payments.length }})()")
        check(st == 1, 'STK push payment posted to the invoice')
        # --- purchase: RFQ -> PO -> receipt -> bill -> pay ---
        await pg.evaluate("location.hash='#/purchase/rfqs/new'"); await pg.wait_for_timeout(300)
        ven = await pg.evaluate(f"{S}.find('partners', p => p.name.startsWith('Rangi')).id")
        await pg.locator('.panel select').first.select_option(str(ven))
        await pg.click('text=Add a line')
        pnt = await pg.evaluate(f"{S}.find('products', p => p.sku === 'PNT-VS20').id")
        await pg.locator('table.lines select, .mline select').first.select_option(str(pnt))
        await pg.locator('table.lines input[type=number], .mline input[type=number]').first.fill('20')
        await pg.click('button:has-text("Confirm order")'); await pg.wait_for_timeout(400)
        await pg.click('a:has-text("Receive products")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Validate")'); await pg.wait_for_timeout(300)
        po = await pg.evaluate(f"{S}.all('purchaseOrders').slice(-1)[0]")
        await pg.evaluate(f"location.hash='#/purchase/orders/{po['id']}'"); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Create bill")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input').nth(0).fill('RB-55120'); await pg.locator('.modal input').nth(1).fill('KRACU0100123456/77')
        await pg.click('.modal button:has-text("Create bill")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Confirm")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Register payment")'); await pg.wait_for_timeout(200)
        await pg.click('.modal button:has-text("Register payment")'); await pg.wait_for_timeout(300)
        bill = await pg.evaluate(f"(() => {{ const i = {S}.all('invoices').slice(-1)[0]; return [i.type, i.state, i.payments.length, i.etimsRef] }})()")
        check(bill[0] == 'in' and bill[1] == 'posted' and bill[2] == 1, 'purchase bill created from receipt, posted and paid')
        # --- reconciliation ---
        await pg.evaluate("location.hash='#/accounting/reconcile/' + " + S + ".find('journals', j => j.code === 'MPESA').id"); await pg.wait_for_timeout(300)
        n0 = await pg.locator('.rec-line').count()
        await pg.click('button:has-text("Match obvious items")'); await pg.wait_for_timeout(500)
        n1 = await pg.locator('.rec-line').count()
        check(n1 < n0, f'auto-match reconciled {n0 - n1} M-Pesa lines')
        if n1:
            await pg.locator('.rec-line button:has-text("Clear to an account")').first.click(); await pg.wait_for_timeout(200)
            await pg.click('.modal button:has-text("Save")'); await pg.wait_for_timeout(300)
            check(await pg.locator('.rec-line').count() < n1, 'statement line cleared to an account')
        # --- checks page ---
        await pg.evaluate("location.hash='#/settings/data'"); await pg.wait_for_timeout(500)
        fails = await pg.locator('ul.checks .neg').count()
        check(fails == 0, 'all live accounting checks pass after the flows')
        await pg.screenshot(path=f'{OUT}/checks-after-flows-{W}.png')
        # --- Excel exports ---
        os.makedirs('/tmp/xl', exist_ok=True)
        for route, btn, name in [('accounting/reports/tb', 'Excel', 'tb'), ('accounting/reports/pl', 'Excel', 'pl'), ('payroll/runs/' + str(await pg.evaluate(f"{S}.all('payruns').slice(-1)[0].id")), 'Excel', 'payroll'), ('accounting/tax', 'VAT3 workbook', 'vat'), ('accounting/invoices', 'Excel', 'invoices'), ('inventory/valuation', 'Excel', 'valuation'), ('payroll/p10', 'Excel', 'p10'), ('projects/costing', 'Excel', 'costing')]:
            await pg.evaluate(f"location.hash='#/{route}'"); await pg.wait_for_timeout(400)
            async with pg.expect_download() as d:
                await pg.locator(f'.ph-actions button:has-text("{btn}")').first.click()
            dl = await d.value; path = f'/tmp/xl/{name}.xlsx'; await dl.save_as(path)
            wb = openpyxl.load_workbook(path); ws = wb.worksheets[0]
            forms = sum(1 for row in ws.iter_rows() for c in row if isinstance(c.value, str) and c.value.startswith('='))
            check(forms > 0, f'{name}.xlsx has {forms} live formulas')
        check(not errs, f'no page errors ({errs[:2]})')
        await b.close()
    print(f'\n{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
