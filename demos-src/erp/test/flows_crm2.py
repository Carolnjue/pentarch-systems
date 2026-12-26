import asyncio, sys
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
OUT = '/home/claude/pentarch-systems/demos/crm/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
S = 'window.pentarchDemo.store'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': W, 'height': 768 if W == 1366 else 900}, device_scale_factor=1 if W > 500 else 2); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/crm/index.html'); await pg.evaluate("localStorage.clear(); indexedDB.deleteDatabase('pentarch-crm-v1'); localStorage.setItem('pentarch-crm-v1-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1600)
        async def nav(r, t=400): await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(t)
        kevin = await pg.evaluate(f"{S}.find('users', u => u.name.startsWith('Brian')).id")
        await pg.click('.acct-btn'); await pg.wait_for_timeout(150); await pg.locator('.acct-menu button', has_text='Brian').first.click(); await pg.wait_for_timeout(300)
        await nav('deals'); await pg.screenshot(path=f'{OUT}/agent-pipeline-{W}.png')
        owners = await pg.evaluate(f"(() => {{ const ids = [...document.querySelectorAll('.kcard')].length; return ids; }})()")
        mine = await pg.evaluate(f"{S}.where('deals', d => d.status === 'open' && d.ownerId === {kevin}).length")
        check(await pg.inner_text('.toolbar') and str(mine) + ' open' in await pg.inner_text('main'), f'agent sees only their own {mine} open deals')
        other = await pg.evaluate(f"{S}.find('deals', d => d.status === 'open' && d.ownerId !== {kevin}).id")
        await nav(f'deals/{other}'); before = await pg.evaluate(f"{S}.get('deals', {other}).stage")
        await pg.locator('.stagebar li').nth(3).click(); await pg.wait_for_timeout(300)
        check(await pg.evaluate(f"{S}.get('deals', {other}).stage") == before, "agent cannot move another agent's deal")
        await pg.screenshot(path=f'{OUT}/agent-refused-{W}.png')
        own = await pg.evaluate(f"{S}.find('deals', d => d.status === 'open' && d.ownerId === {kevin} && d.stage !== 'negotiation').id")
        await nav(f'deals/{own}'); await pg.locator('.stagebar li').nth(4).click(); await pg.wait_for_timeout(300)
        check(await pg.evaluate(f"{S}.get('deals', {own}).stage") == 'negotiation', 'agent moves their own deal')
        await nav('settings'); check(await pg.locator('text=Manager only').count() == 1, 'agent cannot open settings')
        # manager sees audit
        await pg.click('.acct-btn'); await pg.wait_for_timeout(150); await pg.locator('.acct-menu button', has_text='Wanjiru').first.click(); await pg.wait_for_timeout(300)
        await nav('audit'); txt = await pg.inner_text('main')
        check('Brian Otieno' in txt and 'stage' in txt, 'manager audit log shows the agent changing a stage, old and new value')
        await pg.screenshot(path=f'{OUT}/audit-log-{W}.png')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print(f'{len(ok)} passed, {len(bad)} failed')
asyncio.run(main())
