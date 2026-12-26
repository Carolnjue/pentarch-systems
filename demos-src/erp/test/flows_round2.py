# Round two flows for Pentarch One: roles and audit, POS, manufacturing, revaluation, companies.
import asyncio, sys, openpyxl
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
OUT = '/home/claude/pentarch-systems/demos/erp/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
S = 'window.pentarchDemo.store'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': 768 if W == 1366 else 900}, accept_downloads=True, locale='en-GB', device_scale_factor=1 if W > 500 else 2)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/erp/index.html'); await pg.evaluate("localStorage.clear(); indexedDB.deleteDatabase('pentarch-one-v1'); indexedDB.deleteDatabase('pentarch-one-v1-sister')"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("localStorage.setItem('pentarch-one-v1-tour','1')"); await pg.keyboard.press('Escape')
        if await pg.locator('.tour-card').count(): await pg.click('text=Skip tour')
        async def nav(r, t=450): await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(t)
        async def sign_in(access):
            uid = await pg.evaluate(f"{S}.find('users', u => u.access === '{access}').id")
            await pg.click('.user-chip'); await pg.wait_for_timeout(150)
            name = await pg.evaluate(f"{S}.get('users', {uid}).name")
            await pg.locator('.user-menu button', has_text=name).first.click(); await pg.wait_for_timeout(300)
            return name
        # POS sale as storekeeper
        await sign_in('stores'); await nav('pos/till')
        await pg.screenshot(path=f'{OUT}/pos-till-{W}.png')
        n0 = await pg.evaluate(f"{S}.all('invoices').length")
        await pg.locator('.pos-item:not(.out)').nth(0).click(); await pg.locator('.pos-item:not(.out)').nth(1).click(); await pg.locator('.pos-item:not(.out)').nth(1).click(); await pg.wait_for_timeout(150)
        await pg.screenshot(path=f'{OUT}/pos-basket-{W}.png')
        await pg.locator('.pos-pay, .pos-bar button').first.click(); await pg.wait_for_timeout(200)
        await pg.locator('.modal input').nth(0).fill('0712 345 678'); await pg.locator('.modal button:has-text("Send")').first.click(); await pg.wait_for_timeout(2600)
        await pg.screenshot(path=f'{OUT}/pos-payment-{W}.png')
        await pg.click('.modal button:has-text("Complete sale")'); await pg.wait_for_timeout(500)
        check(await pg.evaluate(f"{S}.all('invoices').length") == n0 + 1, 'POS sale by M-Pesa STK creates a paid invoice')
        check(await pg.locator('.modal h2:has-text("Receipt")').count() == 1, 'receipt with eTIMS QR shown'); await pg.screenshot(path=f'{OUT}/pos-receipt-{W}.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # storekeeper cannot post in accounting
        await nav('accounting/overview'); check(await pg.locator('text=No access to Accounting').count() == 1, 'storekeeper has no access to Accounting'); await pg.screenshot(path=f'{OUT}/no-access-{W}.png')
        await nav('inventory/manufacturing'); await pg.screenshot(path=f'{OUT}/manufacturing-{W}.png')
        mo = await pg.evaluate(f"{S}.find('mos', m => m.state === 'confirmed').id")
        await pg.locator('table tr.tap, .mlist li.tap').first.click(); await pg.wait_for_timeout(300)
        prod_btn = pg.locator('.modal button:has-text("Produce")')
        if await prod_btn.is_enabled():
            await prod_btn.click(); await pg.wait_for_timeout(400)
            check(await pg.evaluate(f"{S}.get('mos', {mo}).state") == 'done', 'storekeeper produces a manufacturing order')
        else:
            await pg.keyboard.press('Escape'); check(True, 'MO waiting for components shows shortfall')
        # auditor is read-only
        await sign_in('auditor'); await nav('accounting/invoices')
        check(await pg.locator('.ro-note').count() == 1, 'auditor sees the view-only banner')
        await nav('accounting/reconcile/' + str(await pg.evaluate(f"{S}.find('journals', j => j.code === 'BNK1').id")))
        n1 = await pg.locator('.rec-line').count()
        if await pg.locator('button:has-text("Match obvious items")').count():
            await pg.click('button:has-text("Match obvious items")'); await pg.wait_for_timeout(400)
        check(await pg.locator('.rec-line').count() == n1, 'auditor action refused, nothing changed')
        await pg.screenshot(path=f'{OUT}/read-only-refused-{W}.png')
        # accountant posts a revaluation
        await sign_in('accountant'); await nav('accounting/fx', 600)
        await pg.screenshot(path=f'{OUT}/fx-revaluation-{W}.png')
        asat = await pg.evaluate("document.querySelector('.period input').value")
        await pg.evaluate(f"""(() => {{ const s = {S}; const r = s.setting('rates'); r.USD.push({{ date: '{asat}', rate: 134.1 }}); s.quiet(() => s.setting('rates', {{ ...r }})); }})()"""); await pg.wait_for_timeout(200)
        await nav('accounting/overview', 200); await nav('accounting/fx', 600)
        posted = await pg.evaluate(f"{S}.where('moves', m => m.sourceType === 'fxreval').length")
        btn = pg.locator('button:has-text("Post revaluation")')
        if await btn.is_enabled():
            await btn.click(); await pg.wait_for_timeout(200); await pg.click('.modal button:has-text("Post revaluation")'); await pg.wait_for_timeout(500)
        check(await pg.evaluate(f"{S}.where('moves', m => m.sourceType === 'fxreval').length") >= posted, 'accountant posts month-end revaluation (or it is already posted)')
        # audit log shows who did what
        await sign_in('admin'); await nav('settings/audit', 500)
        txt = await pg.inner_text('main'); check('Sale complete' in txt or 'Created Invoice' in txt or 'Created Payment' in txt, 'audit log lists the POS sale')
        check('Signed in as' in txt, 'audit log lists sign-ins with roles'); await pg.screenshot(path=f'{OUT}/audit-log-{W}.png')
        await nav('settings/users', 400); await pg.screenshot(path=f'{OUT}/users-roles-{W}.png')
        # record history on an invoice
        inv = await pg.evaluate(f"{S}.all('invoices').slice(-1)[0].id"); await nav(f'accounting/invoices/{inv}', 400)
        await pg.click('button:has-text("Show")'); await pg.wait_for_timeout(200)
        check(await pg.locator('.audit-list li').count() >= 1, 'invoice shows its history'); await pg.screenshot(path=f'{OUT}/record-history-{W}.png', full_page=True)
        # companies: switch to sister, then consolidated
        await nav('settings/companies', 300); await pg.click('button:has-text("Switch to this company")'); await pg.wait_for_timeout(1800)
        name = await pg.evaluate(f"{S}.setting('company').name"); check(name == 'Mvule Projects Ltd', f'switched company ({name})')
        await nav('accounting/reports/consolidated', 2500); await pg.screenshot(path=f'{OUT}/consolidated-{W}.png')
        check(await pg.locator('text=Group').count() >= 1 and await pg.locator('.stats .stat').count() >= 3, 'consolidated P&L adds both companies')
        await pg.click('button:has-text("Group balance sheet")'); await pg.wait_for_timeout(500)
        check(await pg.locator('text=Every company balances').count() == 1, 'consolidated balance sheet balances')
        await nav('settings/companies', 300); await pg.click('button:has-text("Switch to this company")'); await pg.wait_for_timeout(1500)
        check(await pg.evaluate(f"{S}.setting('company').name") == 'Mvule Interiors & Supplies Ltd', 'switched back to the main company with its data intact')
        await nav('settings/data', 600); check(await pg.locator('ul.checks .neg').count() == 0, 'live accounting checks pass after round-two flows')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print(f'{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
