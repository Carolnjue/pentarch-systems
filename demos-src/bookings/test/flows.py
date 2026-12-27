# End-to-end flows for Pentarch Bookings at 1440, 1366 and 390 wide. Serve demos/ on http://localhost:8765 first.
import asyncio, sys
from playwright.async_api import async_playwright, expect
BASE = 'http://localhost:8765/bookings/?notour'
passed = []; failed = []
def ok(name, w): passed.append(f'{w} {name}')
D = lambda pg, js: pg.evaluate(f'(() => {{ const d = window.pentarchBookings.d(); const BKL = window.pentarchBookings.BKL; return {js}; }})()')
async def stk_ok(pg):
    await pg.fill('#stkpin', '1234'); await pg.click('.stk-box [data-r="0"]'); await pg.wait_for_timeout(1300)
async def pick_slot_public(pg):
    for i in range(1, 14):
        await pg.locator('[data-a="bpDay"]').nth(i).click(); await pg.wait_for_timeout(120)
        if await pg.locator('[data-a="bpSlot"]').count(): await pg.locator('[data-a="bpSlot"]').first.click(); return True
    return False

async def run(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(600)
    # 1 client books online with deposit
    await pg.click('.ph [data-a="asClient"]'); await pg.wait_for_timeout(200)
    await pg.locator('[data-a="bpSvc"]').first.click(); await pg.locator('[data-a="bpStaff"][data-id="any"]').click()
    assert await pick_slot_public(pg)
    await pg.fill('#bp_name', 'Online Client'); await pg.fill('#bp_phone', '0711222333'); await pg.click('[data-a="bpConfirm"]'); await stk_ok(pg)
    await expect(pg.locator('.gres')).to_contain_text("You're booked")
    bk = await D(pg, "d.bookings[d.bookings.length-1]")
    assert bk['status'] == 'confirmed' and bk['deposit']['paid'] == bk['deposit']['due'] > 0 and bk['source'] == 'online'
    assert await D(pg, "d.outbox[0].text.includes(d.bookings[d.bookings.length-1].ref)")
    async with pg.expect_download() as dl: await pg.click('[data-a="ics"]')
    assert 'BEGIN:VEVENT' in open(await (await dl.value).path()).read()
    ok('online booking with M-Pesa deposit, SMS and calendar file', w)
    # 2 failed deposit holds the slot, then the hold expires
    await pg.click('[data-a="bpAgain"]'); await pg.locator('[data-a="bpSvc"]').first.click(); await pg.locator('[data-a="bpStaff"][data-id="any"]').click(); assert await pick_slot_public(pg)
    await pg.fill('#bp_name', 'Slow Payer'); await pg.fill('#bp_phone', '0711999888'); await pg.click('[data-a="bpConfirm"]'); await pg.click('.modal summary'); await pg.click('.modal details [data-r="1037"]'); await pg.wait_for_timeout(900)
    held = await D(pg, "d.bookings[d.bookings.length-1]"); assert held['status'] == 'held' and held['holdUntil']
    await D(pg, "(d.bookings[d.bookings.length-1].holdUntil = Date.now() - 1000, 1)")
    await pg.click('[data-a="asOwner"]'); await pg.wait_for_timeout(300)
    assert await D(pg, "d.bookings[d.bookings.length-1].status") == 'cancelled'
    ok('unpaid hold is released after the hold time', w)
    # 3 desk booking for a new walk-in client
    await pg.click('.ph [data-a="newBooking"]'); await pg.fill('.modal [name="name"]', 'Walk In'); await pg.fill('.modal [name="phone"]', '0700111222')
    await pg.click('.modal [data-nb="pick"]'); await pg.wait_for_timeout(200)
    mods = pg.locator('.modal'); picker = mods.nth(1)
    tom = await D(pg, "new Date(Date.now()+864e5).toISOString().slice(0,10)")
    await picker.locator('[data-pk="day"]').fill(tom); await picker.locator('[data-pk="day"]').dispatch_event('change'); await pg.wait_for_timeout(200)
    await picker.locator('[data-pk-slot]').first.click(); await pg.wait_for_timeout(150)
    n0 = await D(pg, 'd.bookings.length'); await pg.click('.modal [data-nb="save"]'); await pg.wait_for_timeout(250)
    nb = await D(pg, "d.bookings[d.bookings.length-1]"); assert await D(pg, 'd.bookings.length') == n0 + 1 and nb['source'] == 'desk' and nb['status'] == 'confirmed'
    ok('desk booking for a walk-in', w)
    # 4 check in, complete, take balance in cash
    await pg.evaluate(f"K.act.checkIn({{dataset:{{id:'{nb['id']}'}}}})"); await pg.wait_for_timeout(150)
    await pg.evaluate(f"K.act.complete({{dataset:{{id:'{nb['id']}'}}}})"); await pg.select_option('.modal [name="method"]', 'Cash'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    done = await D(pg, f"d.bookings.find(b=>b.id==='{nb['id']}')"); assert done['status'] == 'completed' and done['payment']['method'] == 'Cash'
    assert await D(pg, f"BKL.balanceDue(d.bookings.find(b=>b.id==='{nb['id']}'))") == 0
    ok('check-in, complete and take the balance', w); await pg.evaluate('K.closeDrawer()')
    # 5 no-show keeps deposit and raises the count; two no-shows means full prepayment
    nid = await D(pg, "(() => { const b = d.bookings.find(b => b.status==='confirmed' && b.start > Date.now() + 864e5 && b.deposit.paid > 0); b.start = Date.now() - 36e5; b.end = Date.now() - 30*6e4; const c = d.clients.find(c=>c.id===b.clientId); c.noShows = 1; return b.id; })()")
    await pg.evaluate(f"K.act.openB({{dataset:{{id:'{nid}'}}}})"); await pg.click('.drawer [data-a="noShow"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(250)
    r = await D(pg, f"(() => {{ const b = d.bookings.find(b=>b.id==='{nid}'); const c = d.clients.find(c=>c.id===b.clientId); return [b.status, b.deposit.forfeited === b.deposit.paid, c.noShows, BKL.depositFor(d.services[0], c, d.policy).amount === d.services[0].price]; }})()")
    assert r == ['no_show', True, 2, True], r
    ok('no-show keeps the deposit and triggers full prepayment', w); await pg.evaluate('K.closeDrawer()')
    # 6 cancellation offers the slot to the waitlist; first to claim gets it
    bid = await D(pg, """(() => { const w = d.waitlist.find(x => x.id==='w1'); const v = d.services.find(s => s.id===w.serviceId); for (let day = w.from; day <= w.to; day += 864e5) { const s = BKL.slots({ service: v, staffId: w.staffId, day, staffList: d.staff, bookings: d.bookings, resources: d.resources, policy: d.policy, now: Date.now() }); if (s.length) { const c = d.clients[30]; const b = { id: 'bTEST', ref: 'BK-TEST', clientId: c.id, serviceId: v.id, staffId: s[0].staffId, resourceId: v.resource, start: s[0].start, end: s[0].start + v.dur*6e4, buffer: v.buffer, price: v.price, status: 'confirmed', source: 'desk', created: Date.now(), reschedules: 0, deposit: { due: 0, paid: 0, receipt: '', refunded: 0, forfeited: 0 }, payment: null, sent: {}, history: [] }; d.bookings.push(b); return b.id; } } return null; })()""")
    assert bid
    await pg.evaluate(f"K.act.openB({{dataset:{{id:'{bid}'}}}})"); await pg.click('.drawer [data-a="cancelB"]'); await pg.select_option('.modal [name="by"]', 'the business'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(300)
    assert await D(pg, "d.waitlist.find(x=>x.id==='w1').status") == 'offered'
    await pg.evaluate('K.closeDrawer()'); await pg.evaluate("location.hash='#/waitlist'"); await pg.wait_for_timeout(200)
    await pg.locator('[data-a="asClaim"]').first.click(); await pg.wait_for_timeout(200)
    await pg.click('[data-a="claim"]')
    if await pg.locator('#stkpin').count(): await stk_ok(pg)
    await expect(pg.locator('.gres')).to_contain_text("It's yours")
    assert await D(pg, "d.waitlist.find(x=>x.id==='w1').status") == 'booked'
    ok('cancellation offers the slot to the waitlist and a client claims it', w)
    # 7 client manages a booking: cancels early, deposit refunded
    await pg.evaluate("location.hash='#/manage'"); await pg.wait_for_timeout(200)
    ref, last = await D(pg, "(() => { const b = d.bookings.find(x => x.status==='confirmed' && x.start > Date.now() + 30*36e5 && x.deposit.paid > 0); return [b.ref, String(d.clients.find(c=>c.id===b.clientId).phone).slice(-3)]; })()")
    await pg.fill('#mg_ref', ref); await pg.fill('#mg_phone', last); await pg.click('[data-a="mgFind"]'); await pg.wait_for_timeout(150)
    await pg.click('[data-a="mgCancel"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(250)
    r = await D(pg, f"(() => {{ const b = d.bookings.find(x=>x.ref==='{ref}'); return [b.status, b.deposit.refunded === b.deposit.paid]; }})()"); assert r == ['cancelled', True], r
    ok('client cancels inside the free window and gets the deposit back', w)
    await pg.click('[data-a="asOwner"]'); await pg.wait_for_timeout(200)
    # 8 reminders
    await pg.evaluate("location.hash='#/reminders'"); await pg.wait_for_timeout(200)
    due = await D(pg, "BKL.remindersDue(d.bookings, d.rules.filter(r=>r.on), Date.now()).length")
    if due:
        await pg.click('[data-a="runRem"]'); await pg.wait_for_timeout(200)
    assert await D(pg, "BKL.remindersDue(d.bookings, d.rules.filter(r=>r.on), Date.now()).length") == 0
    ok(f'reminders sent ({due} due)', w)
    # 9 staff hours change availability
    await pg.evaluate("location.hash='#/staff'"); await pg.wait_for_timeout(200)
    await pg.locator('[data-a="editHours"]').first.click()
    for row in await pg.locator('.modal tr[data-dw]').all():
        if await row.locator('[data-f="on"]').is_checked(): await row.locator('[data-f="on"]').uncheck()
    await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    assert await D(pg, "BKL.slots({ service: d.services.find(v=>v.staff.length===1 && v.staff[0]==='s1') || d.services[0], staffId: 's1', day: BKL.sod(Date.now()+864e5), staffList: d.staff, bookings: d.bookings, resources: d.resources, policy: d.policy, now: Date.now() }).length") == 0
    ok('turning off working days removes booking times', w)
    # 10 reports CSV
    await pg.evaluate("location.hash='#/reports'"); await pg.wait_for_timeout(200)
    async with pg.expect_download() as dl: await pg.click('[data-a="repCsv"]')
    assert 'Revenue (KES)' in open(await (await dl.value).path(), encoding='utf-8-sig').read()
    ok('reports CSV', w)
    # 13 one upcoming online booking per phone per service
    await pg.evaluate("location.hash='#/home'"); await pg.wait_for_timeout(250); await pg.click('.ph [data-a="asClient"]'); await pg.wait_for_timeout(250)
    await pg.locator('[data-a="bpSvc"]').first.click(); await pg.locator('[data-a="bpStaff"][data-id="any"]').click(); assert await pick_slot_public(pg)
    n1 = await D(pg, 'd.bookings.length'); await pg.fill('#bp_name', 'Online Client'); await pg.fill('#bp_phone', '0711222333'); await pg.click('[data-a="bpConfirm"]'); await pg.wait_for_timeout(300)
    await expect(pg.locator('.toast').last).to_contain_text('already have an upcoming booking')
    nn = await D(pg, "d.bookings.length"); assert await pg.locator(".stk-box").count() == 0 and nn == n1, (n1, nn)
    ok('one upcoming online booking per phone for a service', w)
    # 14 braid length sets the slot length and price
    await pg.click('[data-a="bpBack"][data-to="svc"]'); await pg.wait_for_timeout(150)
    await pg.click('[data-a="bpSvc"][data-var="wa"]'); await pg.locator('[data-a="bpStaff"][data-id="any"]').click(); assert await pick_slot_public(pg)
    await pg.fill('#bp_name', 'Long Braids'); await pg.fill('#bp_phone', '0722333444'); await pg.click('[data-a="bpConfirm"]'); await stk_ok(pg)
    vb = await D(pg, "d.bookings[d.bookings.length-1]")
    assert vb['variantId'] == 'wa' and (vb['end'] - vb['start']) == 360 * 60000 and vb['price'] == 9000 and vb['deposit']['paid'] == 2000, vb
    ok('waist-length braids book six hours at the variant price', w)
    await pg.click('[data-a="asOwner"]'); await pg.wait_for_timeout(200)
    # 15 closed day: affected bookings listed, no times on the booking page
    day3 = await D(pg, "(() => { for (let i = 2; i < 10; i++) { const t = BKL.sod(Date.now() + i*864e5); if (!BKL.closedOn(t, d.closed) && d.bookings.some(b => BKL.sod(b.start)===t && b.status==='confirmed')) return t; } })()")
    iso = await pg.evaluate(f"(() => {{ const x = new Date({day3}); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }})()")
    await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(200); await pg.click('[data-a="addClosed"]'); await pg.fill('.modal [name="day"]', iso); await pg.fill('.modal [name="name"]', 'Staff training'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(500)
    await expect(pg.locator('.modal')).to_contain_text('bookings on that day'); await pg.click('.modal [data-close]')
    assert await D(pg, f"BKL.slots({{ service: d.services[0], staffId: 'any', day: {day3}, staffList: d.staff, bookings: d.bookings, resources: d.resources, policy: d.policy, now: Date.now(), closed: d.closed }}).length") == 0
    ok('closed day lists affected bookings and removes booking times', w)
    # 16 cannot cancel after the start time
    pid = await D(pg, "(() => { const b = d.bookings.find(b => b.status==='confirmed' && b.start > Date.now() + 864e5); b.start = Date.now() - 20*6e4; b.end = Date.now() + 40*6e4; return b.id; })()")
    await pg.evaluate(f"K.act.cancelB({{dataset:{{id:'{pid}'}}}})"); await pg.wait_for_timeout(200)
    await expect(pg.locator('.toast').last).to_contain_text('time has passed'); assert await D(pg, f"d.bookings.find(b=>b.id==='{pid}').status") == 'confirmed'
    ok('cancelling after the start time is refused', w)
    # 17 weekly series from the desk; cancel this and later weeks
    await pg.evaluate("location.hash='#/home'"); await pg.wait_for_timeout(200)
    await pg.click('.ph [data-a="newBooking"]'); await pg.fill('.modal [name="name"]', 'Weekly Client'); await pg.fill('.modal [name="phone"]', '0700333444'); await pg.select_option('.modal [name="repeat"]', '4')
    await pg.click('.modal [data-nb="pick"]'); await pg.wait_for_timeout(200); picker = pg.locator('.modal').nth(1)
    d8 = await D(pg, "new Date(Date.now()+8*864e5).toISOString().slice(0,10)")
    await picker.locator('[data-pk="day"]').fill(d8); await picker.locator('[data-pk="day"]').dispatch_event('change'); await pg.wait_for_timeout(200)
    await picker.locator('[data-pk-slot]').first.click(); await pg.wait_for_timeout(150); await pg.click('.modal [data-nb="save"]'); await pg.wait_for_timeout(400)
    sr = await D(pg, "(() => { const id = d.bookings[d.bookings.length-1].seriesId; const all = d.bookings.filter(b=>b.seriesId===id).sort((a,b)=>a.start-b.start); return [id, all.length, all.map(b=>b.id), new Set(all.map(b=> (b.start - all[0].start) % (7*864e5))).size]; })()")
    assert sr[0] and 2 <= sr[1] <= 4 and sr[3] == 1, sr
    await pg.evaluate(f"K.act.openB({{dataset:{{id:'{sr[2][1]}'}}}})"); await pg.click('.drawer [data-a="cancelSeries"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(300)
    st = await D(pg, f"{sr[2]}.map(id => d.bookings.find(b=>b.id===id).status)")
    assert st[0] == 'confirmed' and all(x == 'cancelled' for x in st[1:]), st
    ok('weekly series booked; this and later weeks cancelled', w); await pg.evaluate('K.closeDrawer()')
    # 18 client confirms by reply; unconfirmed list on Today
    await pg.evaluate("location.hash='#/home'"); await pg.wait_for_timeout(200)
    uid = await D(pg, "(() => { const b = d.bookings.find(b => b.status==='confirmed' && !b.clientConfirmed && b.start > Date.now()); return b.id; })()")
    await pg.evaluate(f"K.act.openB({{dataset:{{id:'{uid}'}}}})"); await pg.click('.drawer [data-a="simReply"]'); await pg.wait_for_timeout(200)
    assert await D(pg, f"!!d.bookings.find(b=>b.id==='{uid}').clientConfirmed"); await expect(pg.locator('.drawer')).to_contain_text('Confirmed by client')
    ok('client reply marks the booking confirmed', w); await pg.evaluate('K.closeDrawer()')
    # 19 no-shows by weekday report; client data copy and removal
    await pg.evaluate("location.hash='#/reports'"); await pg.wait_for_timeout(200); await expect(pg.locator('.panel', has_text='No-shows by weekday')).to_be_visible()
    cid = await D(pg, "d.clients.find(c => !d.bookings.some(b => b.clientId===c.id && b.start > Date.now() && ['held','confirmed'].includes(b.status))).id")
    await pg.evaluate(f"K.act.openC({{dataset:{{id:'{cid}'}}}})")
    async with pg.expect_download() as dl: await pg.click('.drawer [data-a="cData"]')
    assert '"bookings"' in open(await (await dl.value).path()).read()
    await pg.click('.drawer [data-a="cErase"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(200)
    assert await D(pg, f"d.clients.find(c=>c.id==='{cid}').phone") == ''
    ok('no-shows by weekday; client data downloaded and removed', w)
    # 11 staff role sees own diary only
    await pg.select_option('#roleSel', 'staff'); await pg.wait_for_timeout(200); await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(200)
    await expect(pg.locator('.ph h1')).to_have_text('Calendar')
    ok('staff member cannot open settings', w)
    # 12 switch to the garage sample: vehicle registration needed
    await pg.select_option('#roleSel', 'owner'); await pg.wait_for_timeout(150); await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(200)
    await pg.click('[data-a="switchType"][data-t="garage"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_load_state('load'); await pg.wait_for_timeout(700)
    assert await D(pg, 'd.type') == 'garage'
    await pg.click('.ph [data-a="asClient"]'); await pg.locator('[data-a="bpSvc"]').first.click(); await pg.locator('[data-a="bpStaff"][data-id="any"]').click(); assert await pick_slot_public(pg)
    await expect(pg.locator('#bp_veh')).to_be_visible()
    ok('garage sample asks for the vehicle registration', w)
    # 20 clinic sample: SHA patient books with no deposit; no-show refunds a paid deposit
    await pg.click('[data-a="asOwner"]'); await pg.wait_for_timeout(200); await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(200)
    await pg.click('[data-a="switchType"][data-t="clinic"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_load_state('load'); await pg.wait_for_timeout(700)
    assert await D(pg, 'd.type') == 'clinic'
    await pg.click('.ph [data-a="asClient"]'); await pg.locator('[data-a="bpSvc"]').first.click(); await pg.locator('[data-a="bpStaff"][data-id="any"]').click(); assert await pick_slot_public(pg)
    await pg.click('[data-a="bpPayer"][data-p="sha"]'); await pg.wait_for_timeout(150); await expect(pg.locator('.bp')).to_contain_text('SHA eligibility is confirmed at reception')
    await pg.fill('#bp_name', 'Sha Patient'); await pg.fill('#bp_phone', '0733555666'); await pg.click('[data-a="bpConfirm"]'); await pg.wait_for_timeout(400)
    assert await pg.locator('.stk-box').count() == 0
    cb = await D(pg, "d.bookings[d.bookings.length-1]"); assert cb['payer'] == 'sha' and cb['deposit']['due'] == 0 and cb['status'] == 'confirmed', cb
    assert 'GP' not in await D(pg, "d.outbox[0].text") and 'appointment' in await D(pg, "d.outbox[0].text")
    await pg.click('[data-a="asOwner"]'); await pg.wait_for_timeout(200)
    nid = await D(pg, "(() => { const b = d.bookings.find(b => b.status==='confirmed' && b.deposit.paid > 0 && b.start > Date.now()); b.start = Date.now() - 36e5; b.end = Date.now() - 40*6e4; return b.id; })()")
    await pg.evaluate(f"K.act.openB({{dataset:{{id:'{nid}'}}}})"); await pg.click('.drawer [data-a="noShow"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(250)
    r = await D(pg, f"(() => {{ const b = d.bookings.find(b=>b.id==='{nid}'); return [b.status, b.deposit.refunded === b.deposit.paid, b.deposit.forfeited || 0]; }})()")
    assert r == ['no_show', True, 0], r
    ok('clinic: SHA booking takes no deposit, reminders hide the service, no-show deposit refunded', w)
    if errs: failed.append(f'{w} page errors: {errs}')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            try: await run(b, w, h)
            except Exception as e: failed.append(f'{w}: {type(e).__name__}: {str(e)[:500]}')
        await b.close()
    print('\n'.join(passed)); print('\n'.join('FAIL ' + f for f in failed))
    print(f'bookings flows: {len(passed)} passed, {len(failed)} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
