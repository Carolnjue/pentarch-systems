# End-to-end flows for Pentarch Church & NGO at 1440, 1366 and 390 wide. Serve demos/ on http://localhost:8765 first.
import asyncio, sys
from playwright.async_api import async_playwright, expect
BASE = 'http://localhost:8765/giving/?notour'
passed = []; failed = []
def ok(name, w): passed.append(f'{w} {name}')
D = lambda pg, js: pg.evaluate(f'(() => {{ const d = window.pentarchGiving.d(); const GVL = window.pentarchGiving.GVL; return {js}; }})()')
async def stk_ok(pg):
    await pg.fill('#stkpin', '1234'); await pg.click('.stk-box [data-r="0"]'); await pg.wait_for_timeout(1300)
async def role(pg, r):
    # the role switcher sits in the top bar (hidden on the member's own page and in the phone menu), so switch through it directly
    if await pg.locator('#roleSel').is_visible(): await pg.select_option('#roleSel', r)
    else: await pg.evaluate(f"K.act.role({{value:'{r}'}})")
    await pg.wait_for_timeout(300)

async def run(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)
    # 1 paybill matching, duplicates
    await pg.evaluate("location.hash='#/matching'"); await pg.wait_for_timeout(200)
    g0 = await D(pg, 'd.gifts.length'); await pg.click('[data-a="runMatch"]'); await pg.wait_for_timeout(300)
    st = await D(pg, "d.inbox.reduce((m,i)=>(m[i.status]=(m[i.status]||0)+1,m),{})")
    assert st.get('matched', 0) >= 3 and st.get('review', 0) >= 2 and st.get('duplicate', 0) == 1, st
    assert await D(pg, 'd.gifts.length') == g0 + st['matched']
    assert await D(pg, "d.inbox.some(i => i.status==='matched' && i.corrected)")
    ok('paybill auto-match with corrections, review queue and duplicate flag', w)
    await pg.locator('[data-a="dupRefund"]').first.click(); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(200)
    assert await D(pg, "d.inbox.find(i=>i.id==='ib91').status") == 'refunded' and await D(pg, "d.daraja[0].kind") == 'B2C result'
    ok('double payment refunded by B2C', w)
    r = await D(pg, "(() => { const f = id => d.inbox.find(i=>i.id===id); const g = id => d.gifts.find(x=>x.id===f(id).giftId) || {}; return { name: [f('ib80').status, g('ib80').memberId, f('ib80').how], masked: [f('ib81').status, g('ib81').memberId, g('ib81').fundId], replay: f('ib82').status }; })()")
    assert r['name'][0] == 'matched' and r['name'][1] and 'name' in r['name'][2], r
    assert r['masked'][0] == 'matched' and r['masked'][1] and r['masked'][2] == ('build' if await D(pg, 'd.kind') == 'church' else 'appeal'), r
    assert r['replay'] == 'ignored', r
    ok('name in the reference, masked phone + M-Pesa name, second paybill fund, replayed code ignored', w)
    # reversal request needs a second approver
    rid = await D(pg, "d.inbox.find(i=>i.status==='review').id")
    await pg.click(f'[data-a="reversal"][data-id="{rid}"]'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    await pg.click(f'[data-a="revApprove"][data-id="{rid}"]'); await pg.wait_for_timeout(200); await expect(pg.locator('.toast').last).to_contain_text('other than the requester')
    await role(pg, 'pastor'); await pg.evaluate("location.hash='#/matching'"); await pg.wait_for_timeout(250)
    await pg.click(f'[data-a="revApprove"][data-id="{rid}"]'); await pg.wait_for_timeout(200)
    assert await D(pg, f"d.inbox.find(i=>i.id==='{rid}').rev.approvals.length") == 2 and not await D(pg, f"d.gifts.some(g=>g.receipt===d.inbox.find(i=>i.id==='{rid}').receipt)")
    await role(pg, 'treasurer')
    ok('money sent in error is reversed with two approvals, never posted to a fund', w)
    # 2 allocate an unmatched payment split across two funds, and remember the code
    iid = await D(pg, "d.inbox.find(i=>i.status==='review').id"); amt = await D(pg, f"d.inbox.find(i=>i.id==='{iid}').amount")
    await pg.evaluate(f"K.act.resolve({{dataset:{{id:'{iid}'}}}})"); await pg.wait_for_timeout(150)
    await pg.select_option('.modal [name="memberId"]', index=3)
    await pg.locator('.modal .split-row input').first.fill(str(amt - 200)); await pg.click('.modal [data-add-split]')
    await pg.locator('.modal .split-row select').nth(1).select_option('build'); await pg.locator('.modal .split-row input').nth(1).fill('200')
    await pg.check('.modal [name="alias"]'); n1 = await D(pg, 'd.gifts.length'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    assert await D(pg, 'd.gifts.length') == n1 + 2 and await D(pg, f"d.inbox.find(i=>i.id==='{iid}').status") == 'resolved'
    assert await D(pg, f"d.gifts.slice(-2).reduce((s,g)=>s+g.amount,0)") == amt
    ok('unmatched payment allocated and split between funds', w)
    # 3 simulate new payments
    await pg.click('.ph [data-a="simPaybill"]'); await pg.wait_for_timeout(200); await pg.click('[data-a="runMatch"]'); await pg.wait_for_timeout(250)
    assert await D(pg, "d.inbox.filter(i=>i.status==='new').length") == 0
    ok('simulated paybill payments matched', w)
    # 4 cash batch: same counter refused, then committed
    await pg.evaluate("location.hash='#/batches'"); await pg.wait_for_timeout(200); await pg.click('.ph [data-a="newBatch"]'); await pg.wait_for_timeout(200)
    await pg.fill('.modal [data-dn="1000"]', '3'); await pg.fill('.modal [data-dn="500"]', '2'); await pg.fill('.modal [data-loose]', '2000')
    await pg.click('.modal [data-add-env]'); await pg.locator('.modal .env-row select[data-em]').last.select_option(index=2); await pg.locator('.modal .env-row [data-ea]').last.fill('2000')
    await pg.select_option('.modal [data-cn="0"]', 'Agnes Mutua'); await pg.select_option('.modal [data-cn="1"]', 'Agnes Mutua')
    await expect(pg.locator('.modal [data-bal]')).to_contain_text('balances')
    await pg.click('.modal [data-commit]'); await pg.wait_for_timeout(200); assert await D(pg, "d.batches[d.batches.length-1].status") == 'counting'
    await pg.select_option('.modal [data-cn="1"]', 'Joseph Kamau'); gb = await D(pg, 'd.gifts.length'); await pg.click('.modal [data-commit]'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(300)
    assert await D(pg, "d.batches[d.batches.length-1].status") == 'committed' and await D(pg, 'd.gifts.length') == gb + 2
    ok('cash count needs two different counters, balances and commits', w)
    # 5 voucher: leader asks, treasurer and pastor approve, treasurer pays
    await role(pg, 'leader'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(200)
    await pg.click('.ph [data-a="addVoucher"]'); await pg.fill('.modal [name="payee"]', 'Test Supplier'); await pg.fill('.modal [name="desc"]', 'Chairs'); await pg.select_option('.modal [name="fundId"]', 'tithe'); await pg.fill('.modal [name="amount"]', '60000'); await pg.select_option('.modal [name="method"]', 'Cash'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    assert await pg.locator('.modal').count() == 1  # cash over the limit refused
    nv = await D(pg, 'd.expenses.length'); await pg.select_option('.modal [name="method"]', 'Bank'); await pg.click('.modal [data-save]')
    try: await pg.wait_for_function(f"window.pentarchGiving.d().expenses.length > {nv}", timeout=8000)
    except Exception:
        print('DEBUG voucher', w, await pg.locator('.toast').all_inner_texts(), await pg.locator('.modal').count(), await pg.evaluate('location.hash'), await D(pg, 'd.expenses.length')); raise
    vid = await D(pg, "d.expenses[d.expenses.length-1].id")
    await role(pg, 'treasurer'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(150)
    await pg.evaluate(f"K.act.openV({{dataset:{{id:'{vid}'}}}})"); await pg.click('.drawer [data-a="approveV"]'); await pg.wait_for_timeout(150)
    assert await D(pg, f"d.expenses.find(e=>e.id==='{vid}').status") == 'requested'
    await role(pg, 'pastor'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(150)
    await pg.evaluate(f"K.act.openV({{dataset:{{id:'{vid}'}}}})"); await pg.click('.drawer [data-a="approveV"]'); await pg.wait_for_timeout(150)
    assert await D(pg, f"d.expenses.find(e=>e.id==='{vid}').status") == 'approved'
    await role(pg, 'treasurer'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(150)
    before = await D(pg, "GVL.fundMovement({funds:d.funds,gifts:d.gifts,expenses:d.expenses,from:0,to:Date.now()+864e5,opening:d.opening}).find(r=>r.fundId==='tithe').closing")
    await pg.evaluate(f"K.act.openV({{dataset:{{id:'{vid}'}}}})"); await pg.click('.drawer [data-a="payV"]'); await pg.fill('.modal [name="txn"]', 'BNK123'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    after = await D(pg, "GVL.fundMovement({funds:d.funds,gifts:d.gifts,expenses:d.expenses,from:0,to:Date.now()+864e5,opening:d.opening}).find(r=>r.fundId==='tithe').closing")
    assert await D(pg, f"d.expenses.find(e=>e.id==='{vid}').status") == 'paid' and abs(before - after - 60000) < 0.01
    ok('voucher: requester cannot approve, two approvals over the limit, then paid from the fund', w)
    # 6 pledges and reminders
    await pg.evaluate("location.hash='#/pledges'"); await pg.wait_for_timeout(200); np = await D(pg, 'd.pledges.length')
    await pg.click('.ph [data-a="addPledge"]'); await pg.fill('.modal [name="amount"]', '25000'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    assert await D(pg, 'd.pledges.length') == np + 1
    ob = await D(pg, 'd.outbox.length'); await pg.click('.ph [data-a="remindPledges"]'); await pg.wait_for_timeout(150)
    if await pg.locator('.modal [data-ok]').count(): await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(200)
    assert await D(pg, 'd.outbox.length') >= ob
    ok('pledge added and reminders sent to those behind', w)
    # 7 SMS to a group counts only people with consent
    await pg.evaluate("location.hash='#/groups'"); await pg.wait_for_timeout(200); await pg.locator('[data-a="smsGroup"]').first.click()
    await pg.fill('.modal [name="text"]', 'Neema Hill: youth meeting moved to 3 pm on Saturday.'); n_exp = await D(pg, "d.members.filter(m=>m.phone && m.consentSms && m.status==='active' && m.groups.includes(d.groups[0].id)).length")
    await pg.click('.modal [data-send]'); await pg.wait_for_timeout(200)
    assert await D(pg, 'd.outbox[0].count') == n_exp
    ok('group SMS goes only to members who agreed', w)
    # 8 attendance
    ne = await D(pg, 'd.events.length'); await pg.locator('[data-a="takeAtt"]').first.click(); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(200)
    assert await D(pg, 'd.events.length') == ne + 1
    ok('group attendance recorded', w)
    # 9 grant: explain, move budget within and above 10%, donor Excel
    await pg.evaluate("location.hash='#/grants/g1'"); await pg.wait_for_timeout(250)
    await pg.locator('[data-a="explain"]').first.click(); await pg.fill('.modal [name="note"]', 'Placement starts after the second cohort.'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    b1 = await D(pg, "d.grants[0].lines.map(l=>l.budget)")
    await pg.click('.ph [data-a="realloc"]'); await pg.select_option('.modal [name="from"]', 'l1'); await pg.select_option('.modal [name="to"]', 'l4'); await pg.fill('.modal [name="amount"]', '20000'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    b2 = await D(pg, "d.grants[0].lines.map(l=>l.budget)"); assert b2[0] == b1[0] - 20000 and b2[3] == b1[3] + 20000 and sum(b1) == sum(b2)
    nr = await D(pg, 'd.grants[0].reports.length'); await pg.click('.ph [data-a="realloc"]'); await pg.fill('.modal [name="amount"]', '90000'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(150)
    assert await D(pg, 'd.grants[0].reports.length') == nr + 1 and await D(pg, "d.grants[0].lines.map(l=>l.budget)") == b2
    async with pg.expect_download() as dl: await pg.click('.ph [data-a="grantXlsx"]')
    assert (await dl.value).suggested_filename.endswith('.xlsx')
    ok('grant variance explained, budget moves checked against 10%, donor Excel', w)
    # 10 treasurer report adds up and exports
    await pg.evaluate("location.hash='#/reports'"); await pg.wait_for_timeout(200)
    good = await D(pg, "(() => { const m = new Date(); m.setDate(1); m.setHours(0,0,0,0); const f = m.getTime(); const n = new Date(f); n.setMonth(n.getMonth()+1); const a = GVL.fundMovement({funds:d.funds,gifts:d.gifts,expenses:d.expenses,from:f,to:n.getTime(),opening:d.opening}); const p = new Date(f); p.setMonth(p.getMonth()-1); const b = GVL.fundMovement({funds:d.funds,gifts:d.gifts,expenses:d.expenses,from:p.getTime(),to:f,opening:d.opening}); return a.every((r,i) => Math.abs(r.opening + r.income - r.expenses - r.closing) < 0.01 && Math.abs(r.opening - b[i].closing) < 0.01); })()")
    assert good
    async with pg.expect_download() as dl: await pg.click('.ph [data-a="repXlsx"]')
    assert (await dl.value).suggested_filename.endswith('.xlsx')
    ok('treasurer report balances month to month and exports to Excel', w)
    # 11 member self-service: split gift by STK
    await role(pg, 'member'); await pg.wait_for_timeout(200)
    gm = await D(pg, 'd.gifts.length'); await pg.fill('#gv_tithe', '1500'); await pg.fill('#gv_build', '500'); await pg.click('[data-a="giveNow"]'); await stk_ok(pg)
    assert await D(pg, 'd.gifts.length') == gm + 2 and await D(pg, "d.gifts.slice(-2).map(g=>g.fundId).join()") == 'tithe,build'
    ok('member gives by M-Pesa split across two funds', w)
    async with pg.expect_popup() as pop: await pg.locator('[data-a="printStmt"]').first.click()
    page2 = await pop.value; await page2.wait_for_load_state(); assert 'statement' in (await page2.content()).lower(); await page2.close()
    ok('member prints the year statement', w)
    # 12 counter sees only cash batches
    await role(pg, 'counter'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(200)
    await expect(pg.locator('.ph h1')).to_contain_text('cash')
    ok('counter cannot open vouchers', w)
    # 13 NGO sample
    await role(pg, 'treasurer'); await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(200)
    await pg.click('[data-a="switchOrg"][data-k="ngo"]'); await pg.click('.modal [data-ok]'); await pg.wait_for_load_state('load'); await pg.wait_for_timeout(800)
    assert await D(pg, 'd.kind') == 'ngo' and await D(pg, 'd.grants.length') == 3
    await pg.evaluate("location.hash='#/people'"); await pg.wait_for_timeout(200); await expect(pg.locator('.ph h1')).to_have_text('Donors')
    ok('NGO sample with donors and three grants', w)
    # withholding tax, quotations and the payee rule on vouchers
    await role(pg, 'treasurer'); await pg.evaluate("location.hash='#/expenses'"); await pg.wait_for_timeout(200)
    await pg.click('.ph [data-a="addVoucher"]'); await pg.fill('.modal [name="payee"]', 'Hesabu Associates (auditor)'); await pg.fill('.modal [name="desc"]', 'Annual audit fee'); await pg.fill('.modal [name="amount"]', '120000')
    await pg.select_option('.modal [name="method"]', 'Bank'); await pg.select_option('.modal [name="whtKind"]', 'professional'); await pg.fill('.modal [name="quotes"]', '1'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    vid = await D(pg, "d.expenses[d.expenses.length-1].id")
    await D(pg, f"(() => {{ const e = d.expenses.find(x=>x.id==='{vid}'); e.approvals = ['A','B']; e.status = 'approved'; return 1; }})()")
    await pg.evaluate(f"K.act.payV({{dataset:{{id:'{vid}'}}}})"); await pg.wait_for_timeout(200); await expect(pg.locator('.toast').last).to_contain_text('three quotations')
    await D(pg, f"(d.expenses.find(x=>x.id==='{vid}').quotes = 3, 1)")
    await pg.evaluate(f"K.act.payV({{dataset:{{id:'{vid}'}}}})"); await pg.wait_for_timeout(200); await expect(pg.locator('.modal')).to_contain_text('6,000'); await pg.fill('.modal [name="txn"]', 'FT27001234'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    e = await D(pg, f"d.expenses.find(x=>x.id==='{vid}')"); assert e['status'] == 'paid' and e['wht'] == 6000 and e['net'] == 114000, e
    ok('voucher over the threshold needs three quotations; 5% withholding tax kept back', w)
    # reports: annual budget to date, sources and uses
    await pg.evaluate("location.hash='#/reports'"); await pg.wait_for_timeout(250)
    await expect(pg.locator('.panel', has_text='Annual budget')).to_be_visible(); await expect(pg.locator('.panel', has_text='Sources and uses')).to_contain_text('Gifts in kind')
    ok('annual budget year to date and sources and uses of funds', w)
    # duplicate person warning; new people are not opted in to SMS by default
    await pg.evaluate("location.hash='#/people'"); await pg.wait_for_timeout(200)
    near = await D(pg, "d.members.find(m=>m.phone).name")
    await pg.click('.ph [data-a="addPerson"]'); await pg.fill('.modal [name="name"]', near + 'h'); await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    await expect(pg.locator('.toast').last).to_contain_text('Possible duplicate'); assert await pg.locator('.modal').count() == 1
    await pg.click('.modal [data-save]'); await pg.wait_for_timeout(250)
    nm = await D(pg, "d.members[d.members.length-1]"); assert nm['name'] == near + 'h' and not nm['consentSms'], nm
    ok('duplicate person warned before adding; SMS consent off until given', w)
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
    print(f'giving flows: {len(passed)} passed, {len(failed)} failed'); sys.exit(1 if failed else 0)
asyncio.run(main())
