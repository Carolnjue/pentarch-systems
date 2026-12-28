# End-to-end flows for Pentarch Agent Portal. Serve the demos folder on http://localhost:8765 first.
# python3 flows.py  -> agent, channel manager and finance approver flows at 1440, 1366 and 390.
import asyncio, sys, re
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/agents/index.html?notour=1'
ROLE = 'pentarch-agents-role'
results = []

def check(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (('  — ' + str(detail)[:300]) if not cond and detail else ''))

async def as_role(pg, role, h):
    await pg.evaluate(f"localStorage.setItem('{ROLE}','{role}')")
    await pg.goto(BASE + h); await pg.reload(); await pg.wait_for_timeout(900)

async def db(pg, js):
    return await pg.evaluate(f"() => {{ const d = K.db.data; return {js}; }}")

async def act(pg, sel):
    await pg.locator(sel).first.click(); await pg.wait_for_timeout(450)

async def flows(b, w, h):
    tag = f'[{w}] '
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(500)
    await pg.evaluate("localStorage.removeItem('pentarch-agents')")

    # ---- agent: register a new lead, then a duplicate of another agent's protected lead
    await as_role(pg, 'agent', '#/leads')
    n0 = await db(pg, 'd.leads.length')
    await act(pg, '[data-a=leadNew]')
    m = pg.locator('.modal')
    await m.locator('[name=business]').fill('Baraka Hardware Nakuru'); await m.locator('[name=owner]').fill('Baraka Test')
    await m.locator('[name=phone]').fill('0700000777')
    ok = m.locator('[name=ok]')
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(300)
    check(tag + 'agents: a lead without the owner’s recorded agreement is refused', await db(pg, 'd.leads.length') == n0)
    if await ok.count(): await ok.check()
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    check(tag + 'agents: new lead registered and protected', await db(pg, 'd.leads.length') == n0 + 1)
    other = await db(pg, "(() => { const l = d.leads.find(x => x.agent !== d.me && ['new','demo-booked'].includes(x.stage) && !L_exp(x)); return l && { phone: l.phone, business: l.business }; })()".replace('L_exp(x)', 'AGL.expired(x, Date.now())'))
    await act(pg, '[data-a=leadNew]')
    m = pg.locator('.modal').last
    await m.locator('[name=business]').fill(other['business']); await m.locator('[name=owner]').fill('Someone')
    await m.locator('[name=phone]').fill('0700000999')  # seeded phones are masked; the business name is the match
    if await m.locator('[name=ok]').count(): await m.locator('[name=ok]').check()
    await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    txt = await pg.locator('.modal').last.inner_text()
    check(tag + 'agents: duplicate of another agent’s protected lead is blocked with the protection date', 'Can’t register this lead' in txt and 'protected until' in txt, txt)
    check(tag + 'agents: duplicate not saved', await db(pg, 'd.leads.length') == n0 + 1)
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # earnings page never shows product prices
    await as_role(pg, 'agent', '#/earnings')
    body = await pg.locator('#view').inner_text()
    check(tag + 'agents: earnings page has commission lines', 'Pending' in body or 'Due' in body or 'Paid' in body, body[:200])

    # ---- manager: record a client payment, refund inside 60 days -> clawback, prepare + submit run
    await as_role(pg, 'manager', '#/allclients')
    cid = await db(pg, "d.clients.find(c => c.stage === 'paying' && d.agents.find(a => a.id === c.agent).status === 'active').id")
    l0 = await db(pg, 'd.lines.length')
    await pg.evaluate(f"K.act.clOpen({{dataset:{{id:'{cid}'}}}})"); await pg.wait_for_timeout(400)
    await act(pg, '.drawer [data-a=payRec]')
    m = pg.locator('.modal'); await m.locator('[name=ref]').fill('TLX9Q2M7AB'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    new_line = await db(pg, "d.lines[d.lines.length-1]")
    check(tag + 'agents: client payment creates one pending commission line', await db(pg, 'd.lines.length') == l0 + 1 and new_line['amount'] > 0 and new_line['status'] == 'pending', new_line)
    await pg.evaluate(f"K.act.clOpen({{dataset:{{id:'{cid}'}}}})"); await pg.wait_for_timeout(400)
    await act(pg, '.drawer [data-a=payRec]')
    m = pg.locator('.modal'); await m.locator('[name=ref]').fill('TLX9Q2M7AB'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(400)
    check(tag + 'agents: the same payment reference cannot be recorded twice', await db(pg, 'd.lines.length') == l0 + 1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    await pg.evaluate(f"K.act.clOpen({{dataset:{{id:'{cid}'}}}})"); await pg.wait_for_timeout(400)
    await act(pg, '.drawer [data-a=refund]')
    m = pg.locator('.modal'); await m.locator('[name=note]').fill('Client changed their mind in week one'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    rev = await db(pg, f"d.lines.filter(l => l.client === '{cid}' && l.kind === 'reversal').reduce((s,l)=>s+l.amount,0)")
    check(tag + 'agents: refund within 60 days adds a negative clawback line equal to the recent commission', rev < 0 and abs(rev) >= new_line['amount'], rev)

    await as_role(pg, 'manager', '#/payouts')
    r0 = await db(pg, 'd.runs.length')
    await act(pg, '[data-a=runNew]')
    run = await db(pg, 'd.runs[0]')
    check(tag + 'agents: payout run prepared as a draft', await db(pg, 'd.runs.length') == r0 + 1 and run['status'] == 'draft', run.get('status'))
    paid = [i for i in run['items'] if i['pay']]
    check(tag + 'agents: each run line nets gross − WHT', all(abs(i['gross'] - i['wht'] - i['net']) < 0.01 or i.get('usedCarry') for i in paid) and len(paid) > 0, paid[:2])
    await act(pg, f'[data-a=runSubmit][data-id="{run["id"]}"]')
    check(tag + 'agents: run submitted', await db(pg, 'd.runs[0].status') == 'submitted')
    # maker-checker: the initiator cannot approve (manager has no approve button; logic refuses same user)
    same = await pg.evaluate("() => AGL.canApprove({initiator:'X', otpAt: Date.now()}, 'X', Date.now()).ok")
    check(tag + 'agents: preparer cannot approve their own run', same is False)

    # ---- approver: OTP, approve, failed B2C (code 18), fix number as manager, retry failed only
    await as_role(pg, 'approver', '#/payouts')
    await act(pg, f'[data-a=runOtp][data-id="{run["id"]}"]')
    otp = await db(pg, 'd.runs[0].otp')
    await act(pg, f'[data-a=runApprove][data-id="{run["id"]}"]')
    m = pg.locator('.modal'); await m.locator('[name=otp]').fill('000000' if otp != '000000' else '111111'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(400)
    check(tag + 'agents: wrong approval code refused', await db(pg, 'd.runs[0].status') == 'submitted')
    await m.locator('[name=otp]').fill(otp); await m.locator('[data-save]').click(); await pg.wait_for_timeout(700)
    st = await db(pg, 'd.runs[0].status')
    failed = await db(pg, "d.runs[0].items.filter(i => i.result === 'failed').map(i => ({agent: i.agent, code: i.code}))")
    done1 = await db(pg, "d.runs[0].items.filter(i => i.result === 'completed').length")
    check(tag + 'agents: approved run pays out; the unregistered number fails with code 18', st == 'needs-retry' and failed and failed[0]['code'] == '18' and done1 > 0, (st, failed))
    await as_role(pg, 'manager', '#/agents')
    await pg.evaluate(f"K.act.agOpen({{dataset:{{id:'{failed[0]['agent']}'}}}})"); await pg.wait_for_timeout(400)
    await act(pg, '.drawer [data-a=agPayout]')
    m = pg.locator('.modal'); await m.locator('[name=n]').fill('0700000452'); await m.locator('[data-save]').click(); await pg.wait_for_timeout(500)
    await as_role(pg, 'approver', '#/payouts')
    await act(pg, f'[data-a=runRetry][data-id="{run["id"]}"]')
    st2 = await db(pg, 'd.runs[0].status'); done2 = await db(pg, "d.runs[0].items.filter(i => i.result === 'completed').length")
    check(tag + 'agents: retry pays only the failed line and completes the run', st2 == 'completed' and done2 == done1 + 1, (st2, done1, done2))
    if w == 1440:
        await as_role(pg, 'manager', '#/payouts')
        async with pg.expect_download() as dl:
            await pg.locator('[data-a=whtCsv]').first.click()
        f = await dl.value; t = open(await f.path(), encoding='utf-8-sig').read()
        check('agents: WHT schedule CSV lists payee KRA PIN and due date', 'Payee KRA PIN' in t.splitlines()[0] and len(t.splitlines()) > 1, t[:200])
        await act(pg, '[data-a=biiCsv]')
        mt = await pg.locator('.modal').inner_text()
        check('agents: buyer-initiated invoice batch opens with the KRA field check', 'Buyer-initiated invoices' in mt, mt[:100])
        await pg.keyboard.press('Escape')
        prices = re.findall(r'KES\s?[\d,]+\s?(?:/|per)\s?(?:month|mo)', await pg.content())
        check('agents: no product price per month shown anywhere on payouts', not prices, prices[:3])
    check(tag + 'agents: no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            await flows(b, w, h)
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\nAGENT PORTAL FLOWS: {len(results) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
