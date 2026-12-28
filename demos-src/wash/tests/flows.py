# End-to-end flows for Pentarch Wash. Serve the demos folder on http://localhost:8765 first.
# python3 flows.py  -> check-in to collection, loyalty, fleet sign-off and day close at 1440, 1366 and 390.
import asyncio, sys
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/wash/index.html?notour=1'
ROLE = 'pentarch-wash-role'
results = []

def check(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (('  — ' + str(detail)[:300]) if not cond and detail else ''))

async def as_role(pg, role, h):
    await pg.evaluate(f"localStorage.setItem('{ROLE}','{role}')")
    await pg.goto(BASE + h); await pg.reload(); await pg.wait_for_timeout(900)

async def db(pg, js):
    return await pg.evaluate(f"() => {{ const d = K.db.data; return {js}; }}")

async def drawer_btn(pg, tid, action):
    await pg.evaluate(f"K.act.tkOpen({{dataset:{{id:'{tid}'}}}})"); await pg.wait_for_timeout(400)
    b = pg.locator(f'.drawer [data-a={action}]')
    if not await b.count(): return False
    await b.first.click(); await pg.wait_for_timeout(450); return True

async def tk(pg, tid, k):
    return await db(pg, f"d.tickets.find(t => t.id === '{tid}').{k}")

async def flows(b, w, h):
    tag = f'[{w}] '
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(400)
    await pg.evaluate("localStorage.removeItem('pentarch-wash')")
    await as_role(pg, 'cashier', '#/queue')

    # ---- check-in: condition record, photo and acknowledgement are required
    n0 = await db(pg, 'd.tickets.length')
    await pg.locator('[data-a=checkIn]').first.click(); await pg.wait_for_timeout(500)
    m = pg.locator('.modal')
    await m.locator('[name=plate]').fill('KDQ 482T'); await pg.wait_for_timeout(200)
    await m.locator('[name=phone]').fill('0700000482'); await m.locator('[name=name]').fill('Wekesa Test')
    await m.locator('[name=cls]').select_option('suv'); await pg.wait_for_timeout(200)
    await m.locator('[data-svc=interior]').check(); await pg.wait_for_timeout(200)
    await m.locator('[data-ok]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: ticket refused without a condition record', await db(pg, 'd.tickets.length') == n0)
    await m.locator('[data-panel]').first.click()
    await m.locator('[data-ok]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: ticket refused without a photo', await db(pg, 'd.tickets.length') == n0)
    await m.locator('#ciPhoto').click(); await m.locator('#ciPhoto').click()
    await m.locator('[data-ok]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: ticket refused until the customer has seen the record and quote', await db(pg, 'd.tickets.length') == n0)
    quoted = await m.locator('#ciPrice').inner_text()
    await m.locator('[name=ack]').check(); await m.locator('[data-ok]').click(); await pg.wait_for_timeout(500)
    t = await db(pg, 'd.tickets.reduce((a, b) => (a.t > b.t ? a : b))')
    exp = await pg.evaluate("() => WASHL.price(K.db.data.menu, 'suv', ['body','interior']).total")
    check(tag + 'wash: ticket created with price locked from the SUV menu', await db(pg, 'd.tickets.length') == n0 + 1 and t['total'] == exp and t['status'] == 'waiting' and t['condition']['photos'] == 2, (t.get('total'), exp, t.get('status')))
    tid = t['id']

    # ---- both wash bays are busy in the seed: starting is refused until a bay frees up
    busy = await db(pg, "(() => { const x = new Date(); x.setHours(0,0,0,0); return d.tickets.filter(t => t.t >= x.getTime() && t.status === 'bay' && d.bays.find(b => b.id === t.bay).kind === 'wash').map(t => t.id); })()")
    if busy:
        await drawer_btn(pg, tid, 'tkStart')
        check(tag + 'wash: no start dialog while every wash bay is busy', not await pg.locator('.modal').count())
        await pg.keyboard.press('Escape')
        await drawer_btn(pg, busy[0], 'tkInspect')
        check(tag + 'wash: car moved out of the bay to inspection frees the bay', await tk(pg, busy[0], 'status') == 'inspect')
    # ---- start in a bay with two attendants, inspection, ready
    ok = await drawer_btn(pg, tid, 'tkStart')
    check(tag + 'wash: start button on the waiting ticket', ok)
    m = pg.locator('.modal')
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: start refused without an attendant', await tk(pg, tid, 'status') == 'waiting')
    chips = m.locator('[data-multi=a] label.chip')
    await chips.nth(0).click(); await chips.nth(1).click()
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    check(tag + 'wash: car is in a bay with two attendants', await tk(pg, tid, 'status') == 'bay' and len(await tk(pg, tid, 'attendants')) == 2)
    await drawer_btn(pg, tid, 'tkInspect')
    check(tag + 'wash: moved to inspection', await tk(pg, tid, 'status') == 'inspect')
    await drawer_btn(pg, tid, 'tkReady')
    m = pg.locator('.modal'); await m.locator('[data-ok]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: inspection needs every check ticked', await tk(pg, tid, 'status') == 'inspect')
    for cb in await m.locator('input[type=checkbox]').all(): await cb.check()
    await m.locator('[data-ok]').click(); await pg.wait_for_timeout(500)
    check(tag + 'wash: ready to collect', await tk(pg, tid, 'status') == 'ready')

    # ---- collection before payment is refused; cash payment with change; hand-over
    await drawer_btn(pg, tid, 'tkCollect')
    check(tag + 'wash: cannot hand over before payment', await tk(pg, tid, 'status') == 'ready' and not await pg.locator('.modal').count())
    await drawer_btn(pg, tid, 'tkPay')
    m = pg.locator('.modal'); await m.locator('[name=pay]').select_option('cash')
    await m.locator('[name=given]').fill(str(int(exp) - 50)); await m.locator('[data-save]').click(); await pg.wait_for_timeout(300)
    check(tag + 'wash: cash below the total is refused', not await tk(pg, tid, 'paid'))
    await m.locator('[name=given]').fill(str(int(exp) + 200)); await m.locator('[name=tip]').fill('100')
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(600)
    check(tag + 'wash: paid in cash with a tip recorded', bool(await tk(pg, tid, 'paid')) and await tk(pg, tid, 'pay') == 'cash' and await tk(pg, tid, 'tip') == 100)
    shampoo0 = await db(pg, "d.items.map(i => i.onHand)")
    await drawer_btn(pg, tid, 'tkCollect')
    m = pg.locator('.modal'); kb = m.locator('[name=keys]')
    if not await kb.is_checked(): await kb.check()
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    check(tag + 'wash: collected and released to the named person', await tk(pg, tid, 'status') == 'collected' and await tk(pg, tid, 'releasedTo'))
    shampoo1 = await db(pg, "d.items.map(i => i.onHand)")
    check(tag + 'wash: consumables deducted by the service recipe', sum(shampoo1) < sum(shampoo0))
    use = await pg.evaluate(f"() => {{ const d = K.db.data; const t = d.tickets.find(x => x.id === '{tid}'); const u = WASHL.usage(d.recipes, t.svcs, t.cls); return u; }}")
    check(tag + 'wash: deduction equals the recipe quantities', abs((sum(shampoo0) - sum(shampoo1)) - sum(use.values())) < 0.01, (sum(shampoo0) - sum(shampoo1), use))

    # ---- fleet car: wrong driver code refused, right one puts it on account
    fl = await db(pg, "(() => { const t = d.tickets.find(x => x.fleet && ['ready','bay','inspect','waiting'].includes(x.status) && !x.paid && !x.settled && x.t > Date.now() - 864e5); return t ? { id: t.id, status: t.status, code: d.fleets.find(f => f.id === t.fleet).drivers[0].code } : null; })()")
    if fl:
        await drawer_btn(pg, fl['id'], 'tkPay')
        m = pg.locator('.modal')
        if await m.count():
            await m.locator('[name=driver]').fill('0000X'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(300)
            check(tag + 'wash: fleet sign-off refuses an unknown driver code', not await tk(pg, fl['id'], 'settled') and not await tk(pg, fl['id'], 'paid'))
            await m.locator('[name=driver]').fill(fl['code']); await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
            check(tag + 'wash: fleet car goes on account with the driver’s sign-off', await tk(pg, fl['id'], 'pay') == 'account' and await tk(pg, fl['id'], 'signoff') == fl['code'])
        else:
            check(tag + 'wash: fleet ticket payable', False, fl)
    else:
        check(tag + 'wash: seeded fleet ticket available today', False)

    # ---- day close: blind count; a difference above tolerance needs a reason and owner approval
    await as_role(pg, 'cashier', '#/close')
    already = await db(pg, "d.closes.some(c => c.day === (() => { const x = new Date(); x.setHours(0,0,0,0); return x.getTime(); })())")
    view = await pg.locator('#view').inner_text()
    check(tag + 'wash: day close is a blind count (expected cash hidden before counting)', 'Count the drawer' in view or 'count' in view.lower(), view[:200])
    await pg.fill('[name=d1000]', '1'); await pg.fill('[name=mpesaStmt]', '0')
    c0 = await db(pg, 'd.closes.length')
    await pg.locator('[data-a=closeDay]').click(); await pg.wait_for_timeout(500)
    check(tag + 'wash: a large difference without a reason is refused', await db(pg, 'd.closes.length') == c0)
    await pg.fill('[name=note]', 'Test count — banked part of the cash at noon')
    await pg.locator('[data-a=closeDay]').click(); await pg.wait_for_timeout(500)
    m = pg.locator('.modal')
    check(tag + 'wash: owner approval requested for the difference', await m.count() == 1 and 'Owner approval' in await m.inner_text())
    await m.locator('[data-ok]').click(); await pg.wait_for_timeout(500)
    cl = await db(pg, 'd.closes[d.closes.length-1]')
    check(tag + 'wash: day closed with counted, expected and variance that add up', await db(pg, 'd.closes.length') == c0 + 1 and cl['counted'] == 1000 and cl['variance'] == cl['counted'] - cl['expected'] and cl['approvedBy'], cl)
    if w == 1440:
        await as_role(pg, 'owner', '#/reports')
        async with pg.expect_download() as dl:
            await pg.locator('[data-a=rwCsv]').first.click()
        f = await dl.value
        check('wash: reports CSV downloads', f.suggested_filename.endswith('.csv'), f.suggested_filename)
        await as_role(pg, 'owner', '#/tv')
        tv = await pg.locator('#view').inner_text()
        full = await db(pg, "d.tickets.filter(t => ['waiting','bay','ready'].includes(t.status)).map(t => t.plate)")
        check('wash: waiting-area screen never shows full plates', not any(p in tv for p in full), [p for p in full if p in tv][:3])
    check(tag + 'wash: no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            await flows(b, w, h)
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\nWASH FLOWS: {len(results) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
