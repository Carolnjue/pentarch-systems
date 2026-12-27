# End-to-end flows for Pentarch Events & Tickets at 1440, 1366 and 390 wide.
# Serve demos/ on http://localhost:8765 first. Each width starts from fresh demo data.
import asyncio, sys
from playwright.async_api import async_playwright, expect
BASE = 'http://localhost:8765/events/?notour'
passed = []; failed = []
def ok(name, w): passed.append(f'{w} {name}')

async def fresh(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(500)
    return ctx, pg, errs
D = lambda pg, js: pg.evaluate(f'(() => {{ const d = window.pentarchEvents.d(); return {js}; }})()')
async def until(pg, js, timeout=4000):
    await pg.wait_for_function(f'(() => {{ const d = window.pentarchEvents.d(); return !!({js}); }})()', timeout=timeout)
async def stk_ok(pg):
    await pg.fill('#stkpin', '1234'); await pg.click('.stk-box [data-r="0"]'); await pg.wait_for_timeout(1300)

async def run(b, w, h):
    ctx, pg, errs = await fresh(b, w, h)
    # 1 buyer: 5 regular (group discount) + promo, pay by STK
    n0 = await D(pg, 'd.orders.length')
    await pg.evaluate("location.hash='#/e/mvule-nights'"); await pg.wait_for_timeout(300)
    plus = pg.locator('[data-a="qty"][data-t="t2"][data-d="1"]')
    for _ in range(5): await plus.click(); await pg.wait_for_timeout(60)
    await expect(pg.locator('.pub-buy')).to_contain_text('Group discount')
    await pg.fill('#pcode', 'BENGA10'); await pg.click('[data-a="applyCode"]'); await pg.wait_for_timeout(200)
    await expect(pg.locator('.pub-buy')).to_contain_text('Code BENGA10')
    await pg.fill('#b_name', 'Test Buyer'); await pg.fill('#b_phone', '0712345678'); await pg.fill('#b_email', 'buyer@mail.example')
    await pg.click('[data-a="checkout"]'); await stk_ok(pg)
    await expect(pg.locator('.pub-done')).to_contain_text("Payment received")
    assert await pg.locator('.etk').count() == 5
    o = await D(pg, 'd.orders[d.orders.length-1]')
    assert o['total'] == 8100 and o['groupDiscount'] == 1000 and o['promoDiscount'] == 900 and o['mpesa']['receipt'], o
    assert await D(pg, 'd.orders.length') == n0 + 1
    ok('buyer checkout with group discount, promo and STK', w)
    # 2 STK cancelled: no order
    await pg.click('[data-a="moreTix"]'); await pg.locator('[data-a="qty"][data-t="t4"][data-d="1"]').click()
    await pg.fill('#b_name', 'Second Buyer'); await pg.fill('#b_phone', '0712000111')
    await pg.click('[data-a="checkout"]'); await pg.click('.stk-box [data-r="1032"]'); await pg.wait_for_timeout(1200)
    assert await D(pg, 'd.orders.length') == n0 + 1
    assert await D(pg, "d.daraja[0].code") == 1032
    ok('cancelled M-Pesa prompt creates no order', w)
    # 3 gate: admit, duplicate, wrong gate
    await pg.click('[data-a="asOwner"]'); await pg.evaluate("location.hash='#/gate'"); await pg.wait_for_timeout(300)
    code = o and await D(pg, f"d.tickets.find(t => t.orderId === '{o['id']}').code")
    await pg.fill('#gcode', code); await pg.click('[data-a="gCheck"]'); await expect(pg.locator('.gres')).to_contain_text('Admit')
    await pg.fill('#gcode', code); await pg.click('[data-a="gCheck"]'); await expect(pg.locator('.gres')).to_contain_text('Already used')
    await pg.click('[data-a="gSample"]:has-text("Other gate")'); await expect(pg.locator('.gres')).to_contain_text('Wrong gate')
    await pg.click('[data-a="gSample"]:has-text("Fake")'); await expect(pg.locator('.gres')).to_contain_text('Not valid')
    ok('gate scan admit, duplicate, wrong gate, fake', w)
    # 4 offline + sync conflict
    await pg.click('[data-a="gDownload"]'); await pg.click('[data-a="gOffline"]'); await pg.wait_for_timeout(150)
    await pg.click('[data-a="gSample"]:has-text("Valid")'); await expect(pg.locator('.gres')).to_contain_text('Admit')
    await pg.click('[data-a="gOther"]'); await pg.wait_for_timeout(150)
    await pg.click('[data-a="gCheck"]'); await expect(pg.locator('.gres')).to_contain_text('Admit')
    await pg.click('[data-a="gOnline"]'); await pg.click('[data-a="gSync"]')
    await expect(pg.locator('.modal')).to_contain_text('admitted twice'); await pg.click('.modal [data-close]')
    assert await D(pg, "d.incidents[0].by") == 'Sync'
    ok('offline scanning, sync and double-admission report', w)
    # 5 guest list comp
    await pg.evaluate("location.hash='#/event/e1'"); await pg.wait_for_timeout(200)
    await pg.click('[data-a="tab"][data-v="guests"]'); await pg.click('[data-a="addGuest"]')
    await pg.fill('[name="name"]', 'Guest Tester'); await pg.fill('[name="phone"]', '0722111222'); await pg.fill('[name="plus"]', '1'); await pg.fill('[name="reason"]', 'Photographer'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    try: await until(pg, "d.tickets.filter(t => t.holder.startsWith('Guest Tester')).length === 2")
    except Exception:
        await pg.screenshot(path=f'/tmp/ev-guest-{w}.png'); print('DEBUG guest', w, await pg.locator('.modal').all_inner_texts(), await pg.locator('.toast').all_inner_texts()); raise
    ok('guest list issues complimentary tickets', w)
    # 6 refund
    ref_id = await D(pg, "d.orders.find(o => o.eventId==='e1' && o.status==='paid' && o.total>0 && !d.tickets.some(t=>t.orderId===o.id && t.checkin)).id")
    before = await pg.evaluate("window.pentarchEvents.EVL.statement({eventId:'e1',orders:window.pentarchEvents.d().orders,payouts:window.pentarchEvents.d().payouts,sms:0,settings:window.pentarchEvents.d().settings}).refunds")
    await pg.evaluate("location.hash='#/orders'"); await pg.wait_for_timeout(200)
    await pg.evaluate(f"K.act.openOrder({{dataset:{{id:'{ref_id}'}}}})"); await pg.click('.drawer [data-a="refund"]'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    assert await D(pg, f"d.tickets.filter(t => t.orderId==='{ref_id}').every(t => t.status==='void')")
    after = await pg.evaluate("window.pentarchEvents.EVL.statement({eventId:'e1',orders:window.pentarchEvents.d().orders,payouts:window.pentarchEvents.d().payouts,sms:0,settings:window.pentarchEvents.d().settings}).refunds")
    assert after > before
    ok('refund voids tickets and shows on the statement', w)
    # 7 payout request and approval, exports
    await pg.evaluate("location.hash='#/payouts'"); await pg.wait_for_timeout(200)
    await pg.click('[data-a="requestPayout"][data-id="e1"]'); await pg.fill('[name="amount"]', '10000'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    await pg.click('[data-a="approvePayout"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(200)
    assert await D(pg, "d.payouts[d.payouts.length-1].status") == 'sent'
    async with pg.expect_download() as dl: await pg.click('[data-a="payXlsx"]')
    assert (await dl.value).suggested_filename.endswith('.xlsx')
    async with pg.expect_download() as dl: await pg.click('[data-a="payCsv"]')
    p = await (await dl.value).path(); txt = open(p, encoding='utf-8-sig').read(); assert 'Balance owed' in txt and 'Mvule Nights' in txt
    ok('payout request, approval, Excel and CSV', w)
    # 8 attendee CSV
    await pg.evaluate("location.hash='#/event/e2'"); await pg.wait_for_timeout(200); await pg.click('[data-a="tab"][data-v="attendees"]')
    async with pg.expect_download() as dl: await pg.click('[data-a="attCsv"]')
    lines = open(await (await dl.value).path(), encoding='utf-8-sig').read().strip().split('\n')
    assert len(lines) - 1 == await D(pg, "d.tickets.filter(t=>t.eventId==='e2').length")
    ok('attendee CSV has every ticket', w)
    # 9 new event: draft, publish
    await pg.evaluate("location.hash='#/events'"); await expect(pg.locator('.ph h1')).to_have_text('Events'); await pg.wait_for_timeout(200); await pg.click('.ph [data-a="newEvent"]')
    await pg.fill('.modal [name="name"]', 'Test Comedy Night'); await pg.fill('.modal [name="venue"]', 'Test Hall'); await pg.fill('.modal [name="area"]', 'Thika'); await pg.click('.modal [data-save]')
    try: await pg.wait_for_function("location.hash.startsWith('#/event/e')", timeout=5000)
    except Exception:
        await pg.screenshot(path=f'/tmp/ev-fail-{w}.png'); print('DEBUG', w, await pg.evaluate('location.hash'), await pg.locator('.modal').all_inner_texts(), await pg.locator('.toast').all_inner_texts(), errs); raise
    await expect(pg.locator('.ph')).to_contain_text('Draft'); await pg.click('[data-a="publish"]'); await pg.wait_for_timeout(200)
    assert await D(pg, "d.events[d.events.length-1].status") == 'on sale'
    ok('create, then publish an event', w)
    # 10 promo code add + duplicate rejected
    await pg.click('[data-a="tab"][data-v="promos"]'); await pg.click('[data-a="addPromo"]'); await pg.fill('[name="code"]', 'FIRST50'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    await pg.click('[data-a="addPromo"]'); await pg.fill('[name="code"]', 'first50'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    assert await pg.locator('.modal').count() == 1; await pg.click('.modal [data-close]')
    ok('promo code added; duplicate refused', w)
    # 12 per-phone limit stops bulk buying
    await pg.evaluate("location.hash='#/e/mvule-nights'"); await pg.wait_for_timeout(300)
    if await pg.locator('[data-a="moreTix"]').count(): await pg.click('[data-a="moreTix"]')
    plus = pg.locator('[data-a="qty"][data-t="t2"][data-d="1"]')
    for _ in range(6): await plus.click(); await pg.wait_for_timeout(50)
    await pg.fill('#b_name', 'Test Buyer'); await pg.fill('#b_phone', '0712345678')
    n1 = await D(pg, 'd.orders.length'); await pg.click('[data-a="checkout"]'); await pg.wait_for_timeout(300)
    await expect(pg.locator('.toast').last).to_contain_text('already has 5 tickets')
    assert await pg.locator('.stk-box').count() == 0 and await D(pg, 'd.orders.length') == n1
    ok('per-phone limit refuses a sixth-plus batch before the M-Pesa prompt', w)
    # 13 transfer: new code, old code refused at the gate
    tid = await D(pg, f"d.tickets.find(t => t.orderId === '{o['id']}' && t.status==='valid' && !t.checkin).id")
    old = await D(pg, f"d.tickets.find(t => t.id === '{tid}').code")
    await pg.click('.demobar [data-a="asOwner"]'); await pg.evaluate(f"K.act.openOrder({{dataset:{{id:'{o['id']}'}}}})"); await pg.wait_for_timeout(200)
    await pg.click(f'.drawer [data-a="transfer"][data-id="{tid}"]'); await pg.fill('.modal [name="name"]', 'New Holder'); await pg.fill('.modal [name="phone"]', '0733444555'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    new = await D(pg, f"d.tickets.find(t => t.transferredFrom === '{old}')")
    assert new and new['holder'] == 'New Holder' and new['code'] != old
    assert await D(pg, f"d.tickets.find(t => t.code === '{old}').status") == 'void'
    await pg.evaluate("location.hash='#/gate'"); await pg.wait_for_timeout(250)
    await pg.select_option('[data-ch="gEvent"]', 'e1'); await pg.wait_for_timeout(200)
    await pg.fill('#gcode', old); await pg.click('[data-a="gCheck"]'); await expect(pg.locator('.gres')).to_contain_text('Cancelled ticket')
    await pg.fill('#gcode', new['code']); await pg.click('[data-a="gCheck"]'); await expect(pg.locator('.gres')).to_contain_text('Admit')
    ok('ticket transfer issues a new code and voids the old one', w)
    # 14 door sale at the gala: STK, admitted at once
    await pg.select_option('[data-ch="gEvent"]', 'e2'); await pg.wait_for_timeout(200)
    await pg.fill('#d_name', 'Door Buyer'); await pg.fill('#d_phone', '0700000901'); await pg.fill('#d_qty', '2')
    await pg.click('[data-a="doorSale"]'); await stk_ok(pg)
    do = await D(pg, "d.orders[d.orders.length-1]")
    assert do['channel'] == 'door' and do['mpesa']['receipt']
    assert await D(pg, f"d.tickets.filter(t => t.orderId === '{do['id']}' && t.checkin).length") == 2
    await expect(pg.locator('.gres')).to_contain_text('Admit')
    ok('door sale by M-Pesa admits the buyer at once', w)
    # 15 postpone: SMS to buyers, banner on the public page
    await pg.evaluate("location.hash='#/event/e1'"); await pg.wait_for_timeout(250)
    out0 = await D(pg, 'd.outbox.length'); start0 = await D(pg, "d.events.find(e=>e.id==='e1').start")
    await pg.click('.ph [data-a="postpone"]'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    ev = await D(pg, "d.events.find(e=>e.id==='e1')")
    assert ev['postponed'] and ev['start'] > start0 and await D(pg, 'd.outbox.length') == out0 + ev['postponed']['sent'] and ev['postponed']['sent'] > 100
    await pg.evaluate("location.hash='#/e/mvule-nights'"); await pg.wait_for_timeout(300); await expect(pg.locator('.pub-hero')).to_contain_text('New date')
    await expect(pg.locator('.pub-terms')).to_contain_text('full refund'); await pg.click('.demobar [data-a="asOwner"]')
    ok('postpone moves the date, texts every buyer and shows on the public page', w)
    # 16 bulk refund of one ticket type
    vip0 = await D(pg, "d.tickets.filter(t=>t.typeId==='t4' && t.status==='valid').length")
    ref0 = await pg.evaluate("(() => { const P = window.pentarchEvents; return P.EVL.statement({eventId:'e1',orders:P.d().orders,payouts:[],sms:0,settings:P.d().settings}).refunds; })()")
    await pg.evaluate("location.hash='#/event/e1'"); await pg.wait_for_timeout(250)
    await pg.click('.ph [data-a="bulkRefund"]'); await pg.select_option('.modal [name="scope"]', 't4'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(400)
    assert vip0 > 0 and await D(pg, "d.tickets.filter(t=>t.typeId==='t4' && t.status==='valid' && !t.checkin).length") == 0
    ref1 = await pg.evaluate("(() => { const P = window.pentarchEvents; return P.EVL.statement({eventId:'e1',orders:P.d().orders,payouts:[],sms:0,settings:P.d().settings}).refunds; })()")
    assert ref1 > ref0 + 4000 * 0.5 * vip0
    ok('bulk refund of every VIP ticket, refunds on the statement', w)
    # 17 announcement only to opted-in buyers; STOP removes
    await pg.evaluate("location.hash='#/messages'"); await pg.wait_for_timeout(200); await pg.click('[data-a="tab"][data-v="ann"]'); await pg.wait_for_timeout(150)
    p0 = await D(pg, "d.outbox.filter(m=>m.kind==='Promotional').length")
    await pg.click('.ph [data-a="announce"]'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    sent = await D(pg, "d.outbox.filter(m=>m.kind==='Promotional').length") - p0
    optin = await D(pg, "new Set(d.orders.filter(o=>o.eventId==='e1' && o.buyer.optIn && o.channel!=='comp').map(o=>o.buyer.phone)).size")
    allb = await D(pg, "new Set(d.orders.filter(o=>o.eventId==='e1' && o.channel!=='comp').map(o=>o.buyer.phone)).size")
    assert sent == optin and 0 < sent < allb, (sent, optin, allb)
    assert await D(pg, "d.outbox.find(m=>m.kind==='Promotional').text.includes('STOP')")
    await pg.locator('[data-a="simStop"]').first.click(); await pg.wait_for_timeout(200)
    assert await D(pg, "d.orders.some(o=>o.buyer.stop)")
    ok('announcement goes to opted-in buyers only, with STOP', w)
    # 18 find my tickets
    await pg.evaluate("location.hash='#/find'"); await pg.wait_for_timeout(250)
    await pg.fill('#f_ref', o['ref']); await pg.fill('#f_ph', '678'); await pg.click('[data-a="findTix"]'); await pg.wait_for_timeout(200)
    await expect(pg.locator('#findres')).to_contain_text('Tickets sent again')
    await pg.fill('#f_ph', '000'); await pg.click('[data-a="findTix"]'); await expect(pg.locator('#findres')).to_contain_text('No order matches')
    await pg.click('.demobar [data-a="asOwner"]')
    ok('find my tickets needs the order and the paying phone', w)
    # 19 payouts show reserve and levy; available below balance
    await pg.evaluate("location.hash='#/payouts'"); await pg.wait_for_timeout(250)
    await expect(pg.locator('.panel', has_text='Mvule Nights').first).to_contain_text('Refund reserve')
    await expect(pg.locator('.panel', has_text='Mvule Nights').first).to_contain_text('County levy')
    st = await pg.evaluate("(() => { const P = window.pentarchEvents, d = P.d(); const e = d.events.find(x=>x.id==='e1'); return P.EVL.statement({eventId:'e1',orders:d.orders,payouts:d.payouts.filter(p=>p.status!=='pending'),sms:0,settings:d.settings,event:e,now:Date.now()}); })()")
    assert st['reserve'] > 0 and st['available'] < st['balance']
    ok('payout statement holds a refund reserve and shows the county levy', w)
    # 11 gate-staff role sees scanner only
    await pg.evaluate("location.hash='#/home'"); await pg.wait_for_timeout(150); await pg.select_option('#roleSel', 'gate'); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='#/payouts'"); await pg.wait_for_timeout(200); await expect(pg.locator('.gate')).to_be_visible()
    ok('gate staff cannot open payouts', w)
    if errs: failed.append(f'{w} page errors: {errs}')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            try: await run(b, w, h)
            except Exception as e: failed.append(f'{w}: {type(e).__name__}: {str(e)[:400]}')
        await b.close()
    print('\n'.join(passed)); print('\n'.join('FAIL ' + f for f in failed))
    print(f'events flows: {len(passed)} passed, {len(failed)} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
