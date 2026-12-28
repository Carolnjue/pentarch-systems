# End-to-end flows for Pentarch Shop. Serve the demos folder on http://localhost:8765 first.
# python3 flows.py   -> runs every flow at 1440, 1366 and 390 and prints PASS/FAIL per step.
import asyncio, sys
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/shop/index.html?notour=1'
results = []

def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + (('  — ' + str(detail)) if not cond and detail else ''))

async def fresh(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(500)
    await pg.evaluate("localStorage.removeItem('pentarch-shop'); sessionStorage.clear()")
    await pg.reload(); await pg.wait_for_timeout(700)
    return ctx, pg, errs

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(700)

async def db(pg, js):
    return await pg.evaluate(f"() => {{ const d = K.db.data; return {js}; }}")

async def buy_mpesa(pg, w):
    tag = f'[{w}] '
    await go(pg, '#/p/p01')
    # first available colour/size
    await pg.locator('[data-a=pickS]:not([disabled])').first.click(); await pg.wait_for_timeout(250)
    await pg.locator('[data-a=add]').first.click(); await pg.wait_for_timeout(300)
    cart = await pg.evaluate("JSON.parse(sessionStorage.getItem('pentarch-shop-cart')||'[]')")
    check(tag + 'shop: size chosen and item added to cart', len(cart) == 1, cart)
    await go(pg, '#/checkout')
    await pg.fill('[name=phone]', '0712345341'); await pg.fill('[name=name]', 'Achieng Test')
    await pg.select_option('[name=zone]', index=0)
    await pg.wait_for_timeout(300)
    lm = pg.locator('[name=landmark]')
    if await lm.count(): await lm.fill('Kileleshwa, near the church')
    consent = await pg.locator('[name=consent]').is_checked()
    check(tag + 'shop: marketing consent box starts unticked', not consent)
    # discount code
    await pg.fill('[name=code]', 'KARIBU10'); await pg.locator('[data-a=coCode]').click(); await pg.wait_for_timeout(400)
    txt = await pg.locator('.sumbox').inner_text()
    check(tag + 'shop: KARIBU10 shows a discount line in the review box', 'Discount (KARIBU10)' in txt, txt[:200])
    lm = pg.locator('[name=landmark]')
    if await lm.count() and not await lm.input_value(): await lm.fill('Kileleshwa, near the church')
    n0 = await db(pg, 'd.orders.length')
    await pg.locator('[data-a=pay]').click(); await pg.wait_for_timeout(1200)
    m = pg.locator('.modal')
    check(tag + 'shop: STK prompt dialog opens', await m.count() == 1)
    await m.locator('[data-o="1032"]').click(); await pg.wait_for_timeout(300)
    t = await m.inner_text()
    check(tag + 'shop: cancelled prompt shows code 1032 and paybill fallback', '1032' in t and 'Paybill' in t, t[:200])
    await m.locator('[data-o=ok]').click(); await pg.wait_for_timeout(1500)
    n1 = await db(pg, 'd.orders.length')
    check(tag + 'shop: paying creates one order', n1 == n0 + 1, (n0, n1))
    o = await db(pg, 'd.orders.reduce((a, b) => (a.t > b.t ? a : b))')
    check(tag + 'shop: order is paid with an M-Pesa receipt and total = items − discount + delivery',
          o['payStatus'] == 'paid' and o.get('receipt') and o['total'] == sum(l['price'] * l['qty'] for l in o['lines']) - o['discount'] + o['delivery'], o)
    check(tag + 'shop: buyer lands on the order page', ('#/order/' + o['no']) in pg.url, pg.url)
    return o['no']

async def admin_fulfil(pg, no, w):
    tag = f'[{w}] '
    await go(pg, '#/a-orders'); await pg.wait_for_timeout(600)
    await pg.evaluate(f"K.act.oOpen({{dataset:{{id:'{no}'}}}})"); await pg.wait_for_timeout(500)
    dr = pg.locator('.drawer')
    check(tag + 'shop admin: order drawer opens', await dr.count() == 1)
    await dr.locator('[data-a=oConfirm]').click(); await pg.wait_for_timeout(500)
    if await pg.locator('.modal [data-ok]').count():
        await pg.locator('.modal [name=called]').check(); await pg.locator('.modal [data-ok]').click(); await pg.wait_for_timeout(400)
    check(tag + 'shop admin: order confirmed', await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil") == 'confirmed')
    await pg.locator('.drawer [data-a=oPack]').click(); await pg.wait_for_timeout(400)
    await pg.locator('.modal [data-ok]').click(); await pg.wait_for_timeout(300)
    check(tag + 'shop admin: packing refuses until every item is ticked', await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil") == 'confirmed')
    for cb in await pg.locator('.modal input[type=checkbox]').all(): await cb.check()
    await pg.locator('.modal [data-ok]').click(); await pg.wait_for_timeout(400)
    check(tag + 'shop admin: order packed', await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil") == 'packed')
    await pg.locator('.drawer [data-a=oDispatch]').click(); await pg.wait_for_timeout(400)
    sel = pg.locator('.modal select[name=rider]')
    if await sel.count(): await sel.select_option(index=1 if await sel.locator('option').count() > 1 else 0)
    wb = pg.locator('.modal [name=waybill]')
    if await wb.count(): await wb.fill('UE-448812')
    await pg.locator('.modal [data-save]').click(); await pg.wait_for_timeout(400)
    st = await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil")
    check(tag + 'shop admin: dispatched', st in ('out', 'courier'), st)
    code = await db(pg, f"d.orders.find(o=>o.no==='{no}').deliveryCode")
    await pg.locator('.drawer [data-a=oDeliver]').click(); await pg.wait_for_timeout(400)
    await pg.fill('.modal [name=code]', '0000' if code != '0000' else '1111'); await pg.locator('.modal [data-save]').click(); await pg.wait_for_timeout(300)
    check(tag + 'shop admin: wrong delivery code is refused', await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil") != 'delivered')
    await pg.fill('.modal [name=code]', code); await pg.locator('.modal [data-save]').click(); await pg.wait_for_timeout(500)
    check(tag + 'shop admin: right code marks delivered', await db(pg, f"d.orders.find(o=>o.no==='{no}').fulfil") == 'delivered')

async def cod_order(pg, w):
    tag = f'[{w}] '
    await go(pg, '#/p/p01')
    await pg.locator('[data-a=pickS]:not([disabled])').first.click(); await pg.wait_for_timeout(200)
    await pg.locator('[data-a=add]').first.click(); await pg.wait_for_timeout(300)
    await go(pg, '#/checkout')
    await pg.fill('[name=phone]', '0700000341'); await pg.fill('[name=name]', 'Kamau Test')
    await pg.select_option('[name=zone]', index=0); await pg.wait_for_timeout(300)
    lm = pg.locator('[name=landmark]')
    if await lm.count(): await lm.fill('Kilimani, Argwings Kodhek Rd')
    cod = pg.locator('input[name=pay][value=cod]')
    enabled = await cod.is_enabled()
    check(tag + 'shop: pay on delivery offered in a COD zone', enabled)
    if not enabled: return
    await cod.check(); await pg.wait_for_timeout(400)
    lm = pg.locator('[name=landmark]')
    if await lm.count() and not await lm.input_value(): await lm.fill('Kilimani, Argwings Kodhek Rd')
    n0 = await db(pg, 'd.orders.length')
    await pg.locator('[data-a=pay]').click(); await pg.wait_for_timeout(1200)
    if await pg.locator('.modal [data-o=ok]').count():
        await pg.locator('.modal [data-o=ok]').click(); await pg.wait_for_timeout(1500)
    o = await db(pg, 'd.orders.reduce((a, b) => (a.t > b.t ? a : b))')
    check(tag + 'shop: COD order placed with payment pending on delivery', await db(pg, 'd.orders.length') == n0 + 1 and o['pay'] == 'cod' and o['payStatus'] == 'pending', o.get('payStatus'))

async def exports(pg, w):
    tag = f'[{w}] '
    await go(pg, '#/a-catalogue'); await pg.wait_for_timeout(600)
    async with pg.expect_download() as dl:
        await pg.locator('[data-a=catMeta]').first.click()
    d = await dl.value; p = await d.path(); txt = open(p, encoding='utf-8-sig').read()
    head = txt.splitlines()[0]
    check(tag + 'shop: Meta catalogue CSV has the required columns', all(c in head for c in ['id', 'title', 'availability', 'condition', 'price', 'link', 'image_link']), head)
    check(tag + 'shop: catalogue CSV prices are in KES', ' KES' in txt, txt[:200])
    await go(pg, '#/a-reports'); await pg.wait_for_timeout(600)
    async with pg.expect_download() as dl:
        await pg.locator('[data-a=rpCsv]').first.click()
    d = await dl.value
    check(tag + 'shop: sales report CSV downloads', d.suggested_filename.endswith('.csv'), d.suggested_filename)

async def main():
    widths = [(1440, 900), (1366, 768), (390, 844)]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in widths:
            ctx, pg, errs = await fresh(b, w, h)
            no = await buy_mpesa(pg, w)
            await admin_fulfil(pg, no, w)
            await go(pg, '#/')
            await cod_order(pg, w)
            if w == 1440: await exports(pg, w)
            check(f'[{w}] shop: no page errors', not errs, errs[:3])
            await ctx.close()
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\nSHOP FLOWS: {len(results) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
