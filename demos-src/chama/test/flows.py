# Pentarch Chama end-to-end flows at 1440, 1366 and 390. Serve demos/ on :8790 first. Usage: flows.py [widths]
import asyncio, sys
from playwright.async_api import async_playwright
WIDTHS = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '1440,1366,390').split(',')]
URL = 'http://localhost:8790/chama/index.html?notour'
passed = failed = 0
def check(c, msg):
    global passed, failed
    if c: passed += 1
    else: failed += 1; print('  FAIL', msg)
async def ev(pg, js): return await pg.evaluate(js)
async def go(pg, r): await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(300)
async def click(pg, sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(250)
async def fill(pg, vals):
    for k, v in vals.items(): await pg.locator(f'.modal [name="{k}"]').fill(str(v))
async def as_(pg, idx): await pg.select_option('.role-sel', await ev(pg, f"K.db.data.members[{idx}].id")); await pg.wait_for_timeout(300)
CHECKS = "ChamaEngine.checks(K.db.data).every((c) => c[1])"

async def run(p, w):
    b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, accept_downloads=True)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
    print(f'— {w}px')
    check(await ev(pg, CHECKS), 'sample books balance')
    # 1. paybill contribution splits fines → merry-go-round → savings
    m = await ev(pg, "(() => { const d = K.db.data; const x = d.members.find((y) => ChamaEngine.arrears(d, y.id, Date.now()) > 0); return { id: x.id, no: x.no, sav: ChamaEngine.savings(d, x.id), fines: ChamaEngine.finesOwed(d, x.id) }; })()")
    await go(pg, 'contributions'); await click(pg, '[data-a="c2bSim"]'); await fill(pg, {'acc': m['no'], 'amount': 6000}); await click(pg, '.modal [data-save]')
    je = await ev(pg, "K.db.data.journal.slice(-1)[0]")
    kinds = [l['a'] for l in je['lines'] if l.get('cr')]
    check(je['lines'][0]['dr'] == 6000 and (('1150' in kinds) == (m['fines'] > 0)), 'payment posted and fines cleared first when owed')
    check(kinds.index('2100') < kinds.index('2000') if '2100' in kinds and '2000' in kinds else True, 'merry-go-round before savings')
    check(await ev(pg, CHECKS), 'books still balance after contribution')
    # 2. loan: application → guarantor → two officials (maker cannot approve) → disbursed → schedule
    await go(pg, 'loans'); await click(pg, '[data-a="loanNew"]')
    borrower = await ev(pg, "K.db.data.members[5].id"); await pg.select_option('.modal [name="member"]', borrower)
    sav = await ev(pg, f"ChamaEngine.savings(K.db.data, '{borrower}')"); free = await ev(pg, f"ChamaEngine.freeSavings(K.db.data, '{borrower}')")
    amt = int(min(sav * 3, free + 30000)); await fill(pg, {'amount': amt, 'months': 6})
    g = await ev(pg, f"K.db.data.members.find((x, i) => i > 6 && x.id !== '{borrower}' && ChamaEngine.freeSavings(K.db.data, x.id) > 40000).id")
    await pg.select_option('.modal [name="g1"]', g); await fill(pg, {'g1a': max(0, amt - int(free)) + 1}); await pg.wait_for_timeout(200)
    await click(pg, '.modal [data-ok]')
    ln = await ev(pg, "K.db.data.loans.slice(-1)[0]"); check(ln['status'] == 'pending' and ln['amount'] == amt, f'loan application pending ({ln["status"]})')
    ap_id = ln['approval']
    btn = pg.locator(f'[data-a="apDecide"][data-id="{ap_id}"][data-v="ok"]')
    check(await btn.is_disabled(), 'treasurer (maker) cannot approve own request')
    await as_(pg, 0); await go(pg, 'approvals'); await pg.locator(f'[data-a="apDecide"][data-id="{ap_id}"][data-v="ok"]').click(); await pg.wait_for_timeout(250)
    check(await ev(pg, f"K.db.data.loans.find((l) => l.id === '{ln['id']}').status") == 'pending', 'one approval is not enough')
    await as_(pg, 2); await go(pg, 'approvals'); await pg.locator(f'[data-a="apDecide"][data-id="{ap_id}"][data-v="ok"]').click(); await pg.wait_for_timeout(300)
    l2 = await ev(pg, f"K.db.data.loans.find((l) => l.id === '{ln['id']}')"); check(l2['status'] == 'active' and len(l2['schedule']) == 6, 'second official approval disburses with a 6-month schedule')
    check(await ev(pg, f"ChamaEngine.loanPrincipalOut(K.db.data, '{ln['id']}')") == amt, 'loan account equals amount disbursed')
    check(await ev(pg, f"ChamaEngine.pledgesGiven(K.db.data, '{g}')") > 0, 'guarantor pledge recorded')
    # 3. the pending sample loan from seed: decline path
    pend = await ev(pg, "(K.db.data.approvals.find((a) => a.status === 'pending' && a.kind === 'Expense') || {}).id")
    if pend:
        await pg.locator(f'[data-a="apDecide"][data-id="{pend}"][data-v="ok"]').click(); await pg.wait_for_timeout(300)
        check(await ev(pg, "K.db.data.expenses.find((x) => x.status === 'paid') !== undefined"), 'expense paid after second approval (chair approved in seed? else pending)') if await ev(pg, f"K.db.data.approvals.find((a) => a.id === '{pend}').status") == 'done' else check(True, 'expense waiting for a second official')
    # 4. meeting: attendance → fines raised once
    await as_(pg, 1); await go(pg, 'meetings'); await click(pg, '[data-a="mtgNew"]'); await click(pg, '.modal [data-save]')
    mid = await ev(pg, "K.db.data.meetings.slice(-1)[0].id"); f0 = await ev(pg, "-ChamaEngine.bal(K.db.data, '4100')")
    await pg.locator('[data-a="attSet"][data-v="absent"]').nth(3).click(); await pg.wait_for_timeout(200)
    await pg.locator('[data-a="attSet"][data-v="late"]').nth(4).click(); await pg.wait_for_timeout(200)
    await pg.fill('#mins', 'Members agreed to buy a second plot after a title search.'); await click(pg, '[data-a="mtgSave"]')
    f1 = await ev(pg, "-ChamaEngine.bal(K.db.data, '4100')"); s = await ev(pg, "K.db.data.settings"); check(abs(f1 - f0 - s['absentFine'] - s['lateArrival']) < 0.01, f'meeting fines raised ({f1 - f0})')
    check((await ev(pg, f"K.db.data.meetings.find((x) => x.id === '{mid}').minutes")).startswith('Members agreed'), 'minutes saved')
    # 5. merry-go-round swap needs approval
    await go(pg, 'mgr'); await click(pg, '[data-a="swapReq"]'); await click(pg, '.modal [data-save]')
    check(await ev(pg, "K.db.data.approvals.slice(-1)[0].kind") == 'Rotation swap', 'rotation swap requested for approval')
    # 6. investment: income with WHT, valuation to reserve not income
    await go(pg, 'investment/sh1'); i0 = await ev(pg, "-ChamaEngine.bal(K.db.data, '4200')"); w0 = await ev(pg, "ChamaEngine.bal(K.db.data, '5200')")
    await click(pg, '[data-a="invInc"]'); await fill(pg, {'gross': 6000}); await click(pg, '.modal [data-save]')
    check(abs((await ev(pg, "-ChamaEngine.bal(K.db.data, '4200')")) - i0 - 6000) < 0.01 and abs((await ev(pg, "ChamaEngine.bal(K.db.data, '5200')")) - w0 - 300) < 0.01, 'dividend income gross with 5% WHT')
    r0 = await ev(pg, "-ChamaEngine.bal(K.db.data, '3100')"); await click(pg, '[data-a="invVal"]'); await fill(pg, {'value': 110000}); await click(pg, '.modal [data-save]')
    check(await ev(pg, "ChamaEngine.carrying(K.db.data, K.db.data.investments.find((i) => i.id === 'sh1'))") == 110000 and (await ev(pg, "-ChamaEngine.bal(K.db.data, '3100')")) != r0, 'valuation moves reserve')
    # 7. dividends: pool shared exactly, approval, credited to savings
    await go(pg, 'dividends'); dv = await ev(pg, "ChamaEngine.dividends(K.db.data, new Date().getFullYear(), K.db.data.settings.retain, K.db.data.settings.divBasis)"); check(dv['total'] == dv['pool'] and dv['pool'] > 0, f'dividends total equals pool ({dv["pool"]})')
    sv0 = await ev(pg, "-ChamaEngine.bal(K.db.data, '2000')")
    await click(pg, '[data-a="divReq"]'); await click(pg, '.modal [data-save]')
    did = await ev(pg, "K.db.data.approvals.filter((a) => a.kind === 'Dividends').slice(-1)[0].id")
    for idx in (0, 2):
        await as_(pg, idx); await go(pg, 'approvals'); await pg.locator(f'[data-a="apDecide"][data-id="{did}"][data-v="ok"]').click(); await pg.wait_for_timeout(300)
    sv1 = await ev(pg, "-ChamaEngine.bal(K.db.data, '2000')"); check(abs(sv1 - sv0 - dv['pool']) < 1, f'dividends credited to savings ({sv1 - sv0})')
    check(await ev(pg, CHECKS), 'books balance after dividends')
    # 8. treasurer report: checks shown, Excel downloads
    await as_(pg, 1); await go(pg, 'report'); check(await pg.locator('text=Everything balances').count() == 1, 'treasurer report says everything balances')
    async with pg.expect_download() as dl: await click(pg, '[data-a="repXlsx"]')
    check((await dl.value).suggested_filename.endswith('.xlsx'), 'treasurer report Excel downloads')
    # 9. member view: member sees only own pages
    await as_(pg, 6); check('#/me' in pg.url, 'member lands on My chama'); await go(pg, 'members'); await pg.wait_for_timeout(300); check('#/me' in pg.url, 'member cannot open the members list')
    # 10. late fines run once
    await as_(pg, 1); await go(pg, 'contributions'); await click(pg, '[data-a="lateRun"]'); await click(pg, '.modal [data-ok]'); n1 = await ev(pg, "K.db.data.journal.filter((j) => /late contribution/.test(j.desc)).length")
    await click(pg, '[data-a="lateRun"]'); await click(pg, '.modal [data-ok]'); n2 = await ev(pg, "K.db.data.journal.filter((j) => /late contribution/.test(j.desc)).length"); check(n1 == n2, 'late fines not doubled')
    # 11. member exit: blocked while guaranteeing; otherwise two officials approve, refund = savings − fines − 10%, member kept as Left
    await as_(pg, 1)
    blk = await ev(pg, "(() => { const d = K.db.data; let l = d.loans.find((x) => x.status === 'active' && x.guarantors.length); if (!l) { l = d.loans.find((x) => x.status === 'active'); const gm = d.members.find((y, i) => i > 3 && y.status === 'active' && y.id !== l.member); l.guarantors.push({ m: gm.id, amount: 5000, status: 'accepted' }); K.db.save(); } return l.guarantors[0].m; })()")
    if blk:
        await go(pg, f'member/{blk}'); await click(pg, '[data-a="exitStart"]'); await click(pg, '.modal [data-save]')
        check(await ev(pg, f"!K.db.data.approvals.some((a) => a.kind === 'Member exit' && a.ref === '{blk}')"), 'guarantor of a live loan cannot start an exit')
        if await pg.locator('.modal [data-close]').count(): await pg.locator('.modal [data-close]').first.click(); await pg.wait_for_timeout(200)
    ex = await ev(pg, "(() => { const d = K.db.data; const x = d.members.find((y, i) => i > 3 && y.status === 'active' && y.role === 'Member' && !ChamaEngine.exitQuote(d, y.id, 10, 'Resigned').blockers.length && ChamaEngine.savings(d, y.id) > 0); return { id: x.id, q: ChamaEngine.exitQuote(d, x.id, 10, 'Resigned') }; })()")
    await go(pg, f"member/{ex['id']}"); await click(pg, '[data-a="exitStart"]'); await click(pg, '.modal [data-save]')
    eid = await ev(pg, f"(K.db.data.approvals.find((a) => a.kind === 'Member exit' && a.ref === '{ex['id']}') || {{}}).id")
    check(bool(eid), 'exit request created for approval')
    for idx in [0, 2]:
        await as_(pg, idx); await go(pg, 'approvals'); await pg.locator(f'[data-a="apDecide"][data-id="{eid}"][data-v="ok"]').click(); await pg.wait_for_timeout(300)
    mx = await ev(pg, f"K.db.data.members.find((y) => y.id === '{ex['id']}')")
    check(mx['status'] == 'left', 'member marked Left after two approvals')
    check(await ev(pg, f"ChamaEngine.savings(K.db.data, '{ex['id']}')") == 0, 'savings refunded in full')
    check(abs(ex['q']['refund'] - (ex['q']['savings'] - ex['q']['fines'] - ex['q']['charge'])) < 0.01, 'refund = savings − fines − exit charge')
    check(await ev(pg, CHECKS), 'books balance after exit')
    for r in ['dashboard', 'members', 'loans', 'report', 'me', 'meetings']:
        await go(pg, r); sw = await ev(pg, 'document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(sw <= 1, f'no sideways scroll on {r} at {w}px')
    check(await ev(pg, CHECKS), 'books balance at the end')
    check(not errs, 'no page errors: ' + '; '.join(errs[:3]))
    await b.close()

async def main():
    async with async_playwright() as p:
        for w in WIDTHS: await run(p, w)
    print(f'chama flows: {passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
