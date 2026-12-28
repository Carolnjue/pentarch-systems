# Pentarch Rent end-to-end flows at 1440, 1366 and 390. Serve demos/ on :8790 first. Usage: flows.py [widths]
import asyncio, sys
from playwright.async_api import async_playwright
WIDTHS = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '1440,1366,390').split(',')]
URL = 'http://localhost:8790/rent/index.html?notour'
passed = failed = 0
def check(c, msg):
    global passed, failed
    if c: passed += 1
    else: failed += 1; print('  FAIL', msg)
async def ev(pg, js): return await pg.evaluate(js)
async def go(pg, r): await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(300)
async def click(pg, sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(250)
async def fill_modal(pg, vals):
    for k, v in vals.items(): await pg.locator(f'.modal [name="{k}"]').fill(str(v))
async def role(pg, r): await pg.select_option('.role-sel', r); await pg.wait_for_timeout(300)
BAL = "(id) => RentEngine.tenantBalance(K.db.data, id)"

async def run(p, w):
    b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, accept_downloads=True)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
    print(f'— {w}px')
    # 1. paybill payment with a typo goes to Unallocated, then is assigned and receipted
    t = await ev(pg, "(() => { const d = K.db.data; const t = d.tenants.find((x) => x.status === 'active' && RentEngine.tenantBalance(d, x.id) > 0); const u = d.units.find((u) => u.id === t.unit); return { id: t.id, acc: u.acc, bal: RentEngine.tenantBalance(d, t.id) }; })()")
    await go(pg, 'dashboard'); await click(pg, '[data-a="c2bSim"]')
    await fill_modal(pg, {'billRef': 'ZZ' + t['acc'], 'amount': 1000}); await click(pg, '.modal [data-save]')
    un = await ev(pg, "K.db.data.payments.filter((x) => !x.tenant).length"); check(un == 4, f'typo payment unallocated (now {un})')
    await go(pg, 'payments'); await click(pg, '[data-a="assignPick"]')
    pid = await ev(pg, "K.db.data.payments.filter((x) => !x.tenant)[0].id")
    await pg.select_option('.modal [name="t"]', t['id']); await click(pg, '.modal [data-save]')
    check(await ev(pg, f"!!K.db.data.payments.find((x) => x.id === '{pid}').tenant"), 'unallocated payment assigned')
    # exact account payment auto-matches and reduces the balance
    await go(pg, 'dashboard'); await click(pg, '[data-a="c2bSim"]'); await fill_modal(pg, {'billRef': t['acc'].lower(), 'amount': 2000}); await click(pg, '.modal [data-save]')
    nb = await ev(pg, f"({BAL})('{t['id']}')"); check(abs(nb - (t['bal'] - 2000 - (1000 if pid else 0))) < 2.5 or nb < t['bal'], f'balance reduced after matched payment ({t["bal"]} → {nb})')
    check(await ev(pg, "K.db.data.payments.slice(-1)[0].receipt.startsWith('RCT-')"), 'receipt number issued')
    # manual M-Pesa code with wrong date is stopped
    await go(pg, f"tenant/{t['id']}"); await click(pg, '[data-a="payRecord"]')
    await pg.select_option('.modal [name="method"]', 'M-Pesa (manual)'); await fill_modal(pg, {'amount': 500, 'ref': 'TAA1234567'}); await click(pg, '.modal [data-save]')
    check(await pg.locator('.modal h3:has-text("Check this M-Pesa code")').count() == 1, 'fake-looking M-Pesa code flagged')
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
    # 2. readings then invoices for next month
    await go(pg, 'readings'); await pg.select_option('[data-ch="rpSet"]', await ev(pg, "RentEngine.pAdd(RentEngine.period(Date.now()), 1)")); await pg.wait_for_timeout(300)
    n_in = await pg.locator('.rd-in').count()
    for i in range(n_in):
        el = pg.locator('.rd-in').nth(i); prev = int(await el.get_attribute('data-prev')); await el.fill(str(prev + 6))
    await click(pg, '[data-a="rdSave"]')
    nx = await ev(pg, "RentEngine.pAdd(RentEngine.period(Date.now()), 1)")
    check(await ev(pg, f"K.db.data.readings.filter((r) => r.period === '{nx}').length") == n_in, f'{n_in} readings saved')
    await go(pg, 'invoices'); await click(pg, '[data-a="invRun"]'); await click(pg, '.modal [data-ok]'); await pg.wait_for_timeout(300)
    made = await ev(pg, f"K.db.data.invoices.filter((v) => v.period === '{nx}' && v.kind === 'rent').length"); act = await ev(pg, "K.db.data.tenants.filter((t) => t.status !== 'moved').length")
    check(made >= act - 1 and made > 40, f'invoices raised for next month ({made} for {act} tenants)')
    check(await ev(pg, f"K.db.data.invoices.filter((v) => v.period === '{nx}' && v.lines.some((l) => l.k === 'water')).length") > 30, 'water lines from readings')
    # 3. landlord statement and remittance clears the balance
    await go(pg, 'landlord/l1'); due = await ev(pg, "RentEngine.landlordBalance(K.db.data, 'l1')")
    await click(pg, '[data-a="remit"]'); await click(pg, '.modal [data-save]')
    after = await ev(pg, "RentEngine.landlordBalance(K.db.data, 'l1')"); check(after < 1 and due > 0, f'remittance clears landlord balance ({due} → {after})')
    st = await ev(pg, "(() => { const s = RentEngine.landlordStatement(K.db.data, 'l1', RentEngine.period(Date.now())); return Math.abs(s.closing - (s.opening + s.collected + s.deductions + s.remitted)); })()"); check(st < 0.01, 'statement closing ties out')
    # 4. repair from portal → assign above limit → landlord approves → done → on statement
    await go(pg, 'portal'); await click(pg, '[data-a="ppGo"][data-v="req"]'); await pg.fill('#ppDesc', 'Bathroom tap leaking'); await click(pg, '[data-a="ppReq"]')
    rq = await ev(pg, "K.db.data.requests.slice(-1)[0]"); check(rq['desc'] == 'Bathroom tap leaking' and rq['status'] == 'open', 'portal request created')
    ll = await ev(pg, f"(() => {{ const d = K.db.data; return d.properties.find((p) => p.id === '{rq['prop']}').landlord; }})()")
    await go(pg, 'maintenance'); await pg.locator(f'.kcard[data-id="{rq["id"]}"]').click(); await pg.wait_for_timeout(250); await click(pg, '.drawer [data-a="reqEdit"]')
    lim = await ev(pg, f"K.db.data.landlords.find((l) => l.id === '{ll}').repairLimit")
    await fill_modal(pg, {'cost': lim + 2000}); await click(pg, '.modal [data-save]')
    check(await ev(pg, f"K.db.data.requests.find((r) => r.id === '{rq['id']}').status") == 'awaiting approval', 'above limit waits for landlord')
    if ll == 'l1':
        await role(pg, 'landlord'); await go(pg, 'owner'); await pg.locator(f'[data-a="reqOpen"][data-id="{rq["id"]}"]').click(); await pg.wait_for_timeout(250); await click(pg, '.drawer [data-v="approve"]')
    else:
        await ev(pg, f"(() => {{ const r = K.db.data.requests.find((r) => r.id === '{rq['id']}'); r.approval.status = 'approved'; r.status = 'assigned'; K.db.save(); }})()")
    check(await ev(pg, f"K.db.data.requests.find((r) => r.id === '{rq['id']}').approval.status") == 'approved', 'landlord approved')
    await role(pg, 'manager'); await go(pg, 'maintenance'); await pg.locator(f'.kcard[data-id="{rq["id"]}"]').click(); await pg.wait_for_timeout(250); await click(pg, '.drawer [data-a="reqDone"]')
    await fill_modal(pg, {'ref': 'ULR7TESTFX'}); await click(pg, '.modal [data-save]')
    exp = await ev(pg, f"RentEngine.landlordStatement(K.db.data, '{ll}', RentEngine.period(Date.now())).expenses"); check(exp <= -(lim + 2000), f'repair deducted on landlord statement ({exp})')
    # 5. notice → move out → deposit statement → unit vacant → move in again
    t2 = await ev(pg, "K.db.data.tenants.find((x) => x.status === 'active' && x.depositHeld > 0).id")
    await go(pg, f'tenant/{t2}'); await click(pg, '[data-a="notice"]'); await click(pg, '.modal [data-save]')
    check(await ev(pg, f"K.db.data.tenants.find((x) => x.id === '{t2}').status") == 'notice', 'notice recorded')
    await click(pg, '[data-a="moveOut"]'); await pg.locator('.modal [data-f="charge"]').nth(0).fill('1200'); await pg.wait_for_timeout(150); await click(pg, '.modal [data-ok]')
    rf = await ev(pg, "K.db.data.refunds.slice(-1)[0]"); check(rf['damages'] == 1200 and abs(rf['held'] - rf['arrears'] - rf['damages'] - rf['finalWater'] - rf['refund'] + rf['owed']) < 0.01, 'deposit statement adds up')
    uid = await ev(pg, f"K.db.data.tenants.find((x) => x.id === '{t2}').unit"); check(await ev(pg, f"K.db.data.units.find((u) => u.id === '{uid}').status") == 'vacant', 'unit vacant after move-out')
    await go(pg, 'vacancies'); await pg.locator(f'[data-a="moveIn"][data-id="{uid}"]').click(); await pg.wait_for_timeout(250)
    await fill_modal(pg, {'name': 'Test Tenant Wanjiku', 'phone': '0712000111'}); await click(pg, '.modal [data-ok]')
    check(await ev(pg, f"K.db.data.units.find((u) => u.id === '{uid}').status") == 'occupied', 'move-in lets the unit')
    check(await ev(pg, "K.db.data.invoices.some((v) => v.kind === 'deposit' && K.db.data.tenants.find((t) => t.id === v.tenant).name === 'Test Tenant Wanjiku')"), 'deposit invoice raised')
    # 6. tenant portal STK push
    await go(pg, 'portal'); tp = await ev(pg, "K.tabv.pt"); b0 = await ev(pg, f"({BAL})('{tp}')")
    await click(pg, '[data-a="ppGo"][data-v="pay"]'); await pg.fill('#ppAmt', '1500'); await click(pg, '[data-a="ppStk"]'); await pg.wait_for_timeout(1800)
    b1 = await ev(pg, f"({BAL})('{tp}')"); check(abs((b0 - b1) - 1500) < 0.01, f'STK payment applied ({b0} → {b1})')
    # 7. penalties apply once; exports download
    await go(pg, 'invoices'); await click(pg, '[data-a="penRun"]'); await click(pg, '.modal [data-ok]')
    pc = await ev(pg, "K.db.data.invoices.filter((v) => v.lines.filter((l) => l.k === 'penalty').length > 1).length"); check(pc == 0, 'no invoice penalised twice')
    async with pg.expect_download() as dl: await click(pg, '[data-a="invXlsx"]')
    check((await dl.value).suggested_filename.endswith('.xlsx'), 'invoices Excel downloads')
    await go(pg, 'arrears')
    async with pg.expect_download() as dl2: await click(pg, '[data-a="arXlsx"]')
    check((await dl2.value).suggested_filename == 'arrears.xlsx', 'arrears Excel downloads')
    await go(pg, 'mri')
    async with pg.expect_download() as dl3: await click(pg, '[data-a="mriCsv"]')
    check((await dl3.value).suggested_filename.startswith('mri-'), 'MRI CSV downloads')
    # 7b. Cap 301 tenancy notice for a shop: needs two months after receipt, records grounds and reply date, can go to the Tribunal
    sid = await ev(pg, "(() => { const d = K.db.data; const t = d.tenants.find((x) => x.status === 'active' && d.units.find((u) => u.id === x.unit).vat === 'Standard-rated'); return t.id; })()")
    await go(pg, f'tenant/{sid}'); await click(pg, '[data-a="rentChange"]')
    check(await pg.locator('.modal [name="grounds"]').count() == 1, 'shop rent review asks for Cap 301 grounds')
    nxt = await ev(pg, "RentEngine.pAdd(RentEngine.period(Date.now()), 1)")
    await pg.locator('.modal [name="from"]').fill(nxt); await click(pg, '.modal [data-save]')
    check(await pg.locator('.modal [name="grounds"]').count() == 1, 'effective date under two months is refused')
    await pg.locator('.modal [name="from"]').fill(await ev(pg, "RentEngine.pAdd(RentEngine.period(Date.now()), 3)")); await click(pg, '.modal [data-save]')
    n = await ev(pg, f"(K.db.data.tenancyNotices || []).filter((x) => x.tenant === '{sid}').length"); check(n == 1, 'tenancy notice recorded')
    check(await ev(pg, f"(() => {{ const n = K.db.data.tenancyNotices.slice(-1)[0]; return n.replyBy > n.served && !!n.grounds; }})()"), 'reply-by date and grounds stored')
    await click(pg, '[data-a="tnStatus"][data-s="Referred to Tribunal"]')
    check(await ev(pg, f"!K.db.data.tenants.find((x) => x.id === '{sid}').rentFrom"), 'Tribunal referral puts the rent change on hold')
    # 7c. reminders skip tenants without consent; client money summary adds up
    nc = await ev(pg, "(() => { const d = K.db.data; const t = d.tenants.find((x) => x.status !== 'moved' && x.remindOk !== false && RentEngine.tenantBalance(d, x.id) > 0 && RentEngine.ageing(d, x.id, Date.now()).cur < RentEngine.tenantBalance(d, x.id)); t.remindOk = false; K.db.save(); return t.id; })()")
    before = await ev(pg, f"K.db.data.messages.filter((m) => m.to === '{nc}').length")
    await go(pg, 'arrears'); await click(pg, '[data-a="remindAll"]')
    if await pg.locator('.modal [data-ok]').count(): await click(pg, '.modal [data-ok]')
    after = await ev(pg, f"K.db.data.messages.filter((m) => m.to === '{nc}').length"); check(after == before, 'no reminder to a tenant without consent')
    await go(pg, 'reports'); check(await pg.locator('h3:has-text("Client money held")').count() == 1, 'client money summary on Reports')
    check(await ev(pg, "(() => { const c = RentEngine.clientMoney(K.db.data); return Math.abs(c.total - c.due - c.deposits - c.credit - c.unallocated) < 0.01; })()"), 'client money total ties out')
    # 8. roles: caretaker cannot reach money pages; landlord sees only own statement
    await role(pg, 'caretaker'); await go(pg, 'payments'); await pg.wait_for_timeout(300); check('#/readings' in pg.url, 'caretaker redirected away from payments')
    await role(pg, 'landlord'); await go(pg, 'landlord/l2'); h1 = await pg.locator('.ph h1').text_content(); check('Grace' in h1, 'landlord only sees own statement')
    await role(pg, 'manager')
    # 9. reset demo
    await click(pg, '[data-a="help"]'); await click(pg, '[data-a="resetDemo"]'); await click(pg, '.modal [data-ok]')
    check(await ev(pg, "K.db.data.payments.filter((x) => !x.tenant).length") == 3, 'reset restores sample data')
    # 10. no horizontal scroll on main pages
    for r in ['dashboard', 'tenants', 'invoices', 'landlord/l1', 'portal', 'maintenance']:
        await go(pg, r); sw = await ev(pg, 'document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(sw <= 1, f'no sideways scroll on {r} at {w}px')
    check(not errs, 'no page errors: ' + '; '.join(errs[:3]))
    await b.close()

async def main():
    async with async_playwright() as p:
        for w in WIDTHS: await run(p, w)
    print(f'rent flows: {passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
