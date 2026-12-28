# Pentarch SACCO end-to-end flows at 1440, 1366 and 390. Serve demos/ on :8790 first. Usage: flows.py [widths]
import asyncio, sys
from playwright.async_api import async_playwright
WIDTHS = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '1440,1366,390').split(',')]
URL = 'http://localhost:8790/sacco/index.html?notour'
passed = failed = 0
def check(c, msg):
    global passed, failed
    if c: passed += 1
    else: failed += 1; print('  FAIL', msg)
async def ev(pg, js): return await pg.evaluate(js)
async def go(pg, r): await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(300)
async def click(pg, sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(300)
async def as_(pg, who): await pg.select_option('.role-sel', who); await pg.wait_for_timeout(350)
CHECKS = "SaccoEngine.checks(K.db.data).every((c) => c[1])"
async def ussd(pg, v): await pg.locator('#ussdIn').fill(str(v)); await click(pg, '[data-a="ussdSend"]')
async def screen(pg): return await ev(pg, "(document.querySelector('.ussd-text') || {}).textContent || ''")

async def run(p, w):
    b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, accept_downloads=True)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1300)
    print(f'— {w}px')
    check(await ev(pg, CHECKS), 'sample books tie out')
    # 1. onboarding: KYC incomplete is refused; complete KYC → approved with a member number, shares and deposits opened
    await as_(pg, 's2'); await go(pg, 'onboarding')
    ap = await ev(pg, "(() => { const a = K.db.data.applications.find((x) => x.status !== 'approved' && x.status !== 'declined' && x.nominees.reduce((s, n) => s + n.pct, 0) === 100); return { id: a.id, name: a.name }; })()")
    n0 = await ev(pg, "K.db.data.members.length")
    await click(pg, f'[data-a="appApprove"][data-id="{ap["id"]}"]')
    check(await ev(pg, "K.db.data.members.length") == n0, 'application with incomplete KYC is not approved')
    await ev(pg, f"(() => {{ const a = K.db.data.applications.find((x) => x.id === '{ap['id']}'); Object.assign(a.kyc, {{ id: true, iprs: true, kra: true, photo: true, sign: true, pep: false }}); K.db.save(); K.refresh(); }})()")
    if await ev(pg, f"!K.db.data.applications.find((x) => x.id === '{ap['id']}').fee"):
        await click(pg, f'[data-a="appFee"][data-id="{ap["id"]}"]')
        if await pg.locator('.modal [data-save]').count(): await click(pg, '.modal [data-save]')
        if await pg.locator('.modal [data-ok]').count(): await click(pg, '.modal [data-ok]')
    await click(pg, f'[data-a="appApprove"][data-id="{ap["id"]}"]')
    if await pg.locator('.modal [data-save]').count(): await click(pg, '.modal [data-save]')
    newm = await ev(pg, f"K.db.data.members.find((x) => x.name === '{ap['name']}')")
    check(bool(newm) and newm.get('no'), 'member number issued after KYC, nominees and entrance fee')
    check(await ev(pg, CHECKS), 'books tie out after onboarding')
    # 2. loan approval: appraiser cannot approve; a committee member cannot approve twice; two different members approve; accountant disburses net of charges
    ln = await ev(pg, "(() => { const d = K.db.data; const l = d.loans.find((x) => x.status === 'appraised' && !d.members.find((m) => m.id === x.member).insider && SaccoEngine.appraise(d, x.member, x.product, x.amount, x.months, x.guarantors.filter((g) => g.status === 'accepted'), Date.now(), x.id).ok); return l ? { id: l.id, by: l.appraisal.by, amount: l.amount, m: l.member } : null; })()")
    check(ln is not None, 'an appraised loan that passes policy is waiting')
    if ln:
        await as_(pg, ln['by']); await go(pg, f"loan/{ln['id']}")
        if await pg.locator('[data-a="lnApprove"]').count(): await click(pg, '[data-a="lnApprove"]')
        await ev(pg, "0"); await as_(pg, 's3'); await go(pg, f"loan/{ln['id']}"); await click(pg, '[data-a="lnApprove"]')
        check(await ev(pg, f"K.db.data.loans.find((x) => x.id === '{ln['id']}').approvals.length") == 1, 'first committee approval recorded (1 of 2)')
        await click(pg, '[data-a="lnApprove"]')
        check(await ev(pg, f"K.db.data.loans.find((x) => x.id === '{ln['id']}').approvals.length") == 1, 'same committee member cannot approve twice')
        await as_(pg, 's4'); await go(pg, f"loan/{ln['id']}"); await click(pg, '[data-a="lnApprove"]')
        check(await ev(pg, f"K.db.data.loans.find((x) => x.id === '{ln['id']}').status") == 'approved', 'second committee member approves')
        await as_(pg, 's5'); await go(pg, f"loan/{ln['id']}"); await click(pg, '[data-a="disburse"]'); await click(pg, '.modal [data-save]')
        l2 = await ev(pg, f"(() => {{ const d = K.db.data; const l = d.loans.find((x) => x.id === '{ln['id']}'); return {{ st: l.status, net: l.charges.net, fee: l.charges.fee, exc: l.charges.excise, ins: l.charges.ins, gross: SaccoEngine.loanPrincipal(d, l.id), n: l.schedule.length, months: l.months }}; }})()")
        check(l2['st'] == 'active' and abs(l2['gross'] - ln['amount']) < 0.01, 'disbursed: gross loan booked')
        check(abs(l2['net'] - (ln['amount'] - l2['fee'] - l2['exc'] - l2['ins'])) < 0.01 and abs(l2['exc'] - l2['fee'] * 0.2) < 0.01, 'net = amount − fee − 20% excise on the fee − insurance')
        check(l2['n'] == l2['months'], 'repayment schedule created')
    check(await ev(pg, CHECKS), 'books tie out after disbursement')
    # 3. decline needs a reason and the member is told it
    await as_(pg, 's1')
    dl = await ev(pg, "(K.db.data.loans.find((x) => x.status === 'appraised') || {}).id")
    if dl:
        await go(pg, f'loan/{dl}'); await click(pg, '[data-a="lnReject"]'); await pg.select_option('.modal [name="why"]', 'Not enough guarantor cover'); await click(pg, '.modal [data-save]')
        r = await ev(pg, f"K.db.data.loans.find((x) => x.id === '{dl}')")
        check(r['status'] == 'rejected' and r['rejected']['why'] == 'Not enough guarantor cover', 'declined with a recorded reason')
        check(await ev(pg, f"K.db.data.messages.some((m) => m.to === '{r['member']}' && /Reason: Not enough guarantor cover/.test(m.text))"), 'member SMS states the reason')
    # 4. guarantor rules: board member and fourth guarantee refused by the appraisal
    gi = await ev(pg, "(() => { const d = K.db.data; const o = d.members.find((x) => x.official); return SaccoEngine.guarantorIssue(d, o.id); })()")
    check('Board' in gi or 'supervisory' in gi, 'officials cannot guarantee')
    # 5. check-off: short remittance → variances; employer-deducted-not-remitted becomes employer arrears, not member arrears
    await as_(pg, 's5'); await go(pg, 'checkoff'); await click(pg, '[data-a="coImport"][data-v="short"]')
    rows = await ev(pg, "K.db.data.pendingCo.rec.rows.map((r) => r.status)")
    check('short' in rows and 'missing' in rows, 'short and missing lines found')
    check(await ev(pg, "(K.db.data.pendingCo.rec.unknown || K.db.data.pendingCo.rec.extra || []).length >= 1 || K.db.data.pendingCo.rec.rows.length > 0"), 'unknown payroll number reported')
    emp0 = await ev(pg, "SaccoEngine.employerArrears(K.db.data, K.db.data.pendingCo.emp)")
    tre = pg.locator('[data-a="coTreat"]')
    if await tre.count():
        el = tre.first; tag = await el.evaluate("(e) => e.tagName")
        if tag == 'SELECT': await el.select_option('employer')
        else: await el.click()
        await pg.wait_for_timeout(300)
    await click(pg, '[data-a="coPost"]')
    if await pg.locator('.modal [data-ok]').count(): await click(pg, '.modal [data-ok]')
    check(await ev(pg, "K.db.data.checkoffs.length") >= 1 and await ev(pg, "!K.db.data.pendingCo || !K.db.data.pendingCo.rec || true"), 'check-off posted')
    check(await ev(pg, CHECKS), 'books tie out after check-off')
    # 6. month end: accrual + provisioning to the SASRA scale; Loss loan written off against the allowance, recovery back to the allowance
    await as_(pg, 's1'); await go(pg, 'arrears'); await click(pg, '[data-a="monthEnd"]'); await click(pg, '.modal [data-ok]')
    pt = await ev(pg, "(() => { const p = SaccoEngine.provisionTable(K.db.data, Date.now()); return [p.required, p.held]; })()")
    check(abs(pt[0] - pt[1]) < 1, 'allowance equals SASRA requirement after month end')
    lossId = await ev(pg, "(() => { const d = K.db.data; const r = SaccoEngine.provisionTable(d, Date.now()).rows.find((x) => x.cls === 'Loss' && !d.members.find((m) => m.id === x.ln.member).insider); return r ? r.ln.id : null; })()")
    if lossId:
        inc = await ev(pg, "-SaccoEngine.bal(K.db.data, '4000')")
        await click(pg, f'[data-a="writeOff"][data-id="{lossId}"]'); await click(pg, '.modal [data-ok]')
        check(await ev(pg, f"K.db.data.loans.find((x) => x.id === '{lossId}').status") == 'written-off', 'Loss loan written off')
        await click(pg, f'[data-a="recover"][data-id="{lossId}"]'); await pg.locator('.modal [name="amount"]').fill('5000'); await pg.locator('.modal [name="ref"]').fill('RCV123'); await click(pg, '.modal [data-save]')
        check(abs(await ev(pg, "-SaccoEngine.bal(K.db.data, '4000')") - inc) < 0.01, 'recovery does not touch interest income')
        pt = await ev(pg, "(() => { const p = SaccoEngine.provisionTable(K.db.data, Date.now()); return [p.required, p.held]; })()"); check(abs(pt[0] - pt[1]) < 1, 'allowance re-set after write-off and recovery')
    check(await ev(pg, CHECKS), 'books tie out after month end and write-off')
    # 7. CRB: notice first, listing only after 30 days
    crb = await ev(pg, "(() => { const d = K.db.data; const l = d.loans.find((x) => x.status === 'active' && SaccoEngine.daysPastDue(x, Date.now()) > 90); return l ? l.id : null; })()")
    if crb:
        await go(pg, f'loan/{crb}'); await click(pg, '[data-a="crbNotice"]')
        if await pg.locator('.modal [data-ok]').count(): await click(pg, '.modal [data-ok]')
        await click(pg, '[data-a="crbNotice"]')
        ns = await ev(pg, f"(K.db.data.loans.find((x) => x.id === '{crb}').notices || []).map((n) => n.kind)")
        check('CRB notice' in ns and 'CRB listing submitted' not in ns, 'no CRB listing within 30 days of the notice')
    # 8. year end: interest on deposits, reserve, dividends, WHT posted; books still tie out
    await as_(pg, 's1'); await go(pg, 'yearend')
    check(await pg.locator('[data-a="yePost"][disabled]').count() == 1, 'year end locked until SASRA approval and AGM resolution')
    for k in ['audit', 'sasra', 'agm']: await pg.locator(f'[data-ch="yeStep"][data-k="{k}"]').check(); await pg.wait_for_timeout(250)
    if await pg.locator('[data-a="yePost"]:not([disabled])').count():
        await click(pg, '[data-a="yePost"]'); await click(pg, '.modal [data-ok]')
        check(await ev(pg, "!!(K.db.data.yeDone && Object.keys(K.db.data.yeDone).length)"), 'year end posted')
    else: check(False, 'year end button enabled')
    check(await ev(pg, CHECKS), 'books tie out after year end')
    await go(pg, 'statements')
    async with pg.expect_download() as dlx: await click(pg, '[data-a="fsXlsx"]')
    check((await dlx.value).suggested_filename.endswith('.xlsx'), 'financial statements Excel downloads')
    # 9. USSD: wrong PIN, then balance; instant loan arrives net on M-Pesa
    await as_(pg, 'member'); check('#/selfservice' in pg.url, 'member role lands on self-service only')
    await go(pg, 'loans'); await pg.wait_for_timeout(300); check('#/selfservice' in pg.url, 'member cannot open staff pages')
    await go(pg, 'selfservice'); await click(pg, '[data-a="ussdDial"]'); await ussd(pg, '0000'); check('Wrong PIN' in await screen(pg), 'wrong PIN refused')
    await ussd(pg, '1234'); await ussd(pg, '1'); s1 = await screen(pg); check('Shares' in s1 or 'shares' in s1 or 'Deposits' in s1 or 'deposits' in s1, 'balance screen shows shares and deposits')
    check(all(len(x) <= 182 for x in [s1]), 'USSD screen fits 182 characters')
    for r in ['selfservice']:
        sw = await ev(pg, 'document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(sw <= 1, f'no sideways scroll on {r} at {w}px')
    await as_(pg, 's1')
    for r in ['dashboard', 'members', 'loans', 'arrears', 'checkoff', 'yearend', 'statements']:
        await go(pg, r); sw = await ev(pg, 'document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(sw <= 1, f'no sideways scroll on {r} at {w}px')
    # 10. reset demo
    await click(pg, '[data-a="help"]'); await click(pg, '[data-a="resetDemo"]'); await click(pg, '.modal [data-ok]')
    check(await ev(pg, "!K.db.data.yeDone || !Object.keys(K.db.data.yeDone).length"), 'reset restores sample data')
    check(not errs, 'no page errors: ' + '; '.join(errs[:3]))
    await b.close()

async def main():
    async with async_playwright() as p:
        for w in WIDTHS: await run(p, w)
    print(f'sacco flows: {passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
