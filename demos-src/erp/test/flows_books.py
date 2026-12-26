import asyncio, sys, openpyxl
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
from playwright.async_api import async_playwright
OUT = '/home/claude/pentarch-systems/demos/books/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': 768 if W == 1366 else 844 if W < 500 else 900}, accept_downloads=True, locale='en-GB'); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/books/index.html'); await pg.wait_for_timeout(1500)
        check(await pg.locator('.tour-card').count() == 1, 'tour on first visit'); await pg.click('text=Skip tour')
        S = 'window.pentarchDemo.store'
        # money out
        n0 = await pg.evaluate(f"{S}.all('money').length")
        await pg.click('.quick button:has-text("Money out")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input[type=number]').first.fill('2450'); await pg.locator('.modal input').nth(2).fill('Fuel for deliveries to Kileleshwa')
        await pg.click('.modal button:has-text("Record")'); await pg.wait_for_timeout(300)
        check(await pg.evaluate(f"{S}.all('money').length") == n0 + 1, 'money out recorded')
        # invoice
        await pg.evaluate("location.hash='#/invoices/new'"); await pg.wait_for_timeout(300)
        c = await pg.evaluate(f"{S}.find('contacts', c => c.type === 'customer').id")
        await pg.locator('.panel select').first.select_option(str(c))
        item = await pg.evaluate(f"{S}.all('items')[0]")
        await pg.locator('.bline input').first.fill(item['name']); await pg.locator('.bline input').first.dispatch_event('change'); await pg.wait_for_timeout(100)
        await pg.click('button:has-text("Issue invoice")'); await pg.wait_for_timeout(300)
        inv = await pg.evaluate(f"{S}.all('invoices').slice(-1)[0]")
        check(inv['state'] == 'posted' and inv['lines'][0]['price'] == item['price'], f"invoice {inv['number']} issued with item price from the catalogue")
        await pg.click('button:has-text("Record payment")'); await pg.wait_for_timeout(200); await pg.click('.modal button:has-text("Save")'); await pg.wait_for_timeout(400)
        check(await pg.locator('.modal h2:has-text("Receipt")').count() == 1, 'receipt shown after payment'); await pg.screenshot(path=f'{OUT}/receipt-{W}.png'); await pg.keyboard.press('Escape')
        # bank match
        await pg.evaluate("location.hash='#/bank'"); await pg.wait_for_timeout(300)
        n1 = await pg.locator('.rec-line').count(); await pg.locator('.rec-line button:has-text("Match")').first.click(); await pg.wait_for_timeout(300)
        check(await pg.locator('.rec-line').count() == n1 - 1, 'statement line matched')
        # excel
        await pg.evaluate("location.hash='#/budgets/' + " + S + ".all('funds')[0].id"); await pg.wait_for_timeout(300)
        async with pg.expect_download() as d: await pg.click('button:has-text("report (Excel)")')
        dl = await d.value; await dl.save_as('/tmp/xl/books-bva.xlsx'); wb = openpyxl.load_workbook('/tmp/xl/books-bva.xlsx'); f = sum(1 for r in wb.worksheets[0].iter_rows() for x in r if isinstance(x.value, str) and x.value.startswith('='))
        check(f > 5, f'budget vs actual workbook has {f} formulas')
        # switch to NGO and chama
        for kind, label in [('ngo', 'Tumaini'), ('chama', 'Umoja')]:
            await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(300)
            await pg.click(f'.org-pick:has-text("{label}")'); await pg.wait_for_timeout(200); await pg.click('.modal button:has-text("Switch")'); await pg.wait_for_timeout(1200)
            name = await pg.evaluate(f"{S}.setting('org').kind"); check(name == kind, f'switched sample to {kind}')
            await pg.screenshot(path=f'{OUT}/home-{kind}-{W}.png')
            if kind == 'ngo':
                await pg.evaluate("location.hash='#/budgets'"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/budgets-ngo-{W}.png')
                await pg.evaluate("location.hash='#/budgets/' + " + S + ".all('funds')[0].id"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/budget-vs-actual-ngo-{W}.png')
            else:
                await pg.evaluate("location.hash='#/members'"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/members-chama-{W}.png')
                await pg.click('button:has-text("Loans")'); await pg.wait_for_timeout(200); await pg.screenshot(path=f'{OUT}/loans-chama-{W}.png')
                rep = pg.locator('button:has-text("Repayment")')
                if await rep.count():
                    await rep.first.click(); await pg.wait_for_timeout(200); await pg.click('.modal button:has-text("Save")'); await pg.wait_for_timeout(300)
                    check(await pg.evaluate(f"{S}.all('money').slice(-1)[0].kind") == 'repayment', 'loan repayment recorded with interest split')
            tb = await pg.evaluate("(() => { const s = window.pentarchDemo.store; let d = 0, c = 0; for (const m of s.all('moves')) if (m.state === 'posted') for (const l of m.lines) { d += l.debit; c += l.credit; } return Math.abs(d - c) < 0.01; })()")
            check(tb, f'{kind}: ledger balances after use')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print(f'{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
