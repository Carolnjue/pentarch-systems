import asyncio, sys
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
OUT = '/home/claude/pentarch-systems/demos/books/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
S = 'window.pentarchDemo.store'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': W, 'height': 768 if W == 1366 else 900}, device_scale_factor=1 if W > 500 else 2); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/books/index.html'); await pg.evaluate("localStorage.clear(); indexedDB.deleteDatabase('pentarch-books-v1'); localStorage.setItem('pentarch-books-v1-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1600)
        async def nav(r, t=400): await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(t)
        await nav('recurring'); await pg.screenshot(path=f'{OUT}/recurring-{W}.png')
        check(await pg.evaluate(f"{S}.all('recurring').length") == 1, 'a recurring maintenance schedule in the business sample')
        # make an invoice recurring
        inv = await pg.evaluate(f"{S}.find('invoices', i => i.type === 'out' && !i.recurringId && i.state === 'posted').id")
        await nav(f'invoices/{inv}'); await pg.click('button:has-text("Make recurring")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input').first.fill('Monthly site supplies'); await pg.click('.modal button:has-text("Start schedule")'); await pg.wait_for_timeout(400)
        check(await pg.evaluate(f"{S}.all('recurring').length") == 2, 'invoice turned into a monthly schedule')
        n = await pg.evaluate(f"{S}.all('invoices').length"); await nav('recurring'); await pg.click('button:has-text("Run due now")'); await pg.wait_for_timeout(300)
        check(await pg.evaluate(f"{S}.all('invoices').length") == n, 'running again bills nothing twice')
        # viewer cannot record
        await (pg.click('button[aria-label=Menu]') if W < 900 else asyncio.sleep(0)); await pg.wait_for_timeout(150); await pg.locator('.us-btn').first.click(); await pg.wait_for_timeout(150); await pg.locator('.us-menu button', has_text='Ndungu').first.click(); await pg.wait_for_timeout(300)
        n0 = await pg.evaluate(f"{S}.all('money').length")
        await nav(''); await pg.click('.quick button:has-text("Money out")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input[type=number]').first.fill('500'); await pg.locator('.modal input').nth(2).fill('Test'); await pg.click('.modal button:has-text("Record")'); await pg.wait_for_timeout(400)
        check(await pg.evaluate(f"{S}.all('money').length") == n0, 'view-only user is refused and nothing is saved')
        await pg.screenshot(path=f'{OUT}/view-only-refused-{W}.png')
        await (pg.click('button[aria-label=Menu]') if W < 900 else asyncio.sleep(0)); await pg.wait_for_timeout(150); await pg.locator('.us-btn').first.click(); await pg.wait_for_timeout(150); await pg.locator('.us-menu button', has_text='Grace').first.click(); await pg.wait_for_timeout(300)
        await pg.click('.quick button:has-text("Money out")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input[type=number]').first.fill('500'); await pg.locator('.modal input').nth(2).fill('Boda delivery'); await pg.click('.modal button:has-text("Record")'); await pg.wait_for_timeout(400)
        check(await pg.evaluate(f"{S}.all('money').length") == n0 + 1, 'bookkeeper records money out')
        await nav('audit'); txt = await pg.inner_text('main')
        check('Grace Atieno Ouma' in txt and 'Recorded in the cashbook' in txt and 'Ndungu' in txt, 'audit log shows who did what, including the refused user signing in')
        await pg.screenshot(path=f'{OUT}/audit-log-{W}.png')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print(f'{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
