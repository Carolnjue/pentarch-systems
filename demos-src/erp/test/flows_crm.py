import asyncio, openpyxl, sys
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
from playwright.async_api import async_playwright
OUT = '/home/claude/pentarch-systems/demos/crm/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': 768 if W == 1366 else 844 if W < 500 else 900}, accept_downloads=True, locale='en-GB'); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/crm/index.html'); await pg.wait_for_timeout(1500)
        check(await pg.locator('.tour-card').count() == 1, 'tour on first visit'); await pg.click('text=Skip tour')
        S = 'window.pentarchDemo.store'
        # lead -> convert
        await pg.evaluate("location.hash='#/leads'"); await pg.wait_for_timeout(300)
        n0 = await pg.evaluate(f"{S}.all('deals').length")
        await pg.locator('td button.btn.primary:has-text("Convert"), .ml-right button.btn.primary:has-text("Convert")').first.click(); await pg.wait_for_timeout(400)
        check(await pg.evaluate(f"{S}.all('deals').length") == n0 + 1 and '#/deals/' in pg.url, 'lead converted to a deal with contact and organisation')
        # whatsapp from deal with template
        await pg.click('.act-bar button:has-text("WhatsApp")'); await pg.wait_for_timeout(200)
        await pg.click('.modal button:has-text("First contact")'); await pg.wait_for_timeout(100)
        body = await pg.locator('.modal textarea').input_value(); check('Mvule Interiors' in body and '{' not in body, 'template filled with names')
        await pg.click('.modal button:has-text("Send and log")'); await pg.wait_for_timeout(300)
        check(await pg.locator('.timeline2 li').count() >= 1, 'message logged on the timeline')
        # schedule activity
        await pg.click('.act-bar button:has-text("Activity")'); await pg.wait_for_timeout(200)
        await pg.locator('.modal input').first.fill('Call to confirm user numbers'); await pg.click('.modal button:has-text("Save")'); await pg.wait_for_timeout(300)
        check(await pg.locator('ul.acts li').count() >= 1, 'activity scheduled with reminder')
        # quote and send
        await pg.click('button:has-text("Quote")'); await pg.wait_for_timeout(300)
        await pg.click('button:has-text("Add a product")'); await pg.wait_for_timeout(100)
        pid = await pg.evaluate(f"{S}.all('products')[3].id"); await pg.locator('.qline select').first.select_option(str(pid))
        await pg.locator('.qline input[type=number]').first.fill('10'); await pg.wait_for_timeout(100)
        await pg.click('button:has-text("Send by WhatsApp")'); await pg.wait_for_timeout(300)
        q = await pg.evaluate(f"{S}.all('quotes').slice(-1)[0]"); check(q['status'] == 'sent' and q['lines'][0]['qty'] == 10, f"quote {q['number']} sent")
        await pg.screenshot(path=f'{OUT}/quote-sent-{W}.png')
        await pg.click('button:has-text("Accepted")'); await pg.wait_for_timeout(300)
        d = await pg.evaluate(f"{S}.get('deals', {q['dealId']}).status"); check(d == 'won', 'accepting the quote wins the deal')
        # drag on pipeline
        await pg.evaluate("location.hash='#/deals'"); await pg.wait_for_timeout(400)
        did = await pg.evaluate(f"{S}.where('deals', d => d.status === 'open' && d.stage === 'lead-in')[0]?.id")
        if W >= 900:
            card = pg.locator(f'.kcol .kcard[data-id="{did}"]'); target = pg.locator('.kcol').nth(2)
            await card.scroll_into_view_if_needed(); a = await card.bounding_box(); t = await target.bounding_box()
            await pg.mouse.move(a['x'] + a['width'] / 2, a['y'] + 20); await pg.mouse.down()
            await pg.mouse.move(a['x'] + a['width'] / 2 + 8, a['y'] + 24, steps=4)  # start the drag on this card
            await pg.mouse.move(t['x'] + t['width'] / 2, t['y'] + 80, steps=12); await pg.mouse.up(); await pg.wait_for_timeout(300)
        else:  # phone: stage tabs, and a move-to menu on each card
            check(await pg.locator('.kb-tabs .chip').count() == 5 and await pg.locator('.kcol').count() == 0, 'phone pipeline shows stage tabs instead of a sideways board')
            await pg.locator(f'.kb-mlist .kcard[data-id="{did}"] select').select_option('demo'); await pg.wait_for_timeout(300)
        st = await pg.evaluate(f"{S}.get('deals', {did}).stage"); check(st == 'demo', f'deal moved along the pipeline ({st})')
        await pg.screenshot(path=f'{OUT}/pipeline-moved-{W}.png')
        # inbox
        await pg.evaluate("location.hash='#/inbox'"); await pg.wait_for_timeout(300); await pg.locator('.threads li').nth(1).click(); await pg.wait_for_timeout(300)
        check(await pg.locator('.bubble').count() >= 1, 'inbox conversation opens')
        # excel
        await pg.evaluate("location.hash='#/targets'"); await pg.wait_for_timeout(300)
        async with pg.expect_download() as dl: await pg.click('button:has-text("Excel")')
        f = await dl.value; await f.save_as('/tmp/xl/crm-targets.xlsx'); wb = openpyxl.load_workbook('/tmp/xl/crm-targets.xlsx'); n = sum(1 for r in wb.worksheets[0].iter_rows() for x in r if isinstance(x.value, str) and x.value.startswith('='))
        check(n > 10, f'targets workbook has {n} formulas')
        # view as agent
        await pg.evaluate("location.hash='#/'"); await pg.wait_for_timeout(200)
        uid = await pg.evaluate(f"{S}.all('users')[2].id"); await pg.select_option('.viewas', str(uid)); await pg.wait_for_timeout(300)
        h = await pg.inner_text('h1'); check('Faith' in h, f'view as agent switches the dashboard ({h})'); await pg.select_option('.viewas', 'all')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print(f'{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
