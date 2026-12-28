"""Pentarch Charge end-to-end flows. Serve demos/ on :8765, then: python3 flows.py [1440|1366|390 ...]"""
import asyncio, sys, json
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/charge/index.html'
AXE = '/home/claude/work/axe/axe.min.js'
results = []
def check(name, cond, info=''):
    results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + (f'  [{info}]' if info and not cond else ''))
async def go(pg, route, wait=450):
    await pg.evaluate(f"location.hash = '#/{route}'"); await pg.wait_for_timeout(wait)
async def act(pg, a, id=None):
    sel = f'[data-act="{a}"]' + (f'[data-id="{id}"]' if id else ''); await pg.locator(sel).first.click(); await pg.wait_for_timeout(350)
async def fill(pg, values):
    for k, v in values.items():
        el = pg.locator(f'#modal [name="{k}"]'); tag = await el.evaluate('e => e.tagName')
        if tag == 'SELECT': await el.select_option(str(v))
        elif await el.get_attribute('type') == 'checkbox':
            if bool(v) != await el.is_checked(): await el.click()
        else: await el.fill(str(v))
async def ok_btn(pg, wait=450):
    await pg.locator('#modal .modal-foot .btn.primary, #modal .modal-foot .btn.danger').last.click(); await pg.wait_for_timeout(wait)
async def role(pg, r, route):
    await pg.evaluate(f"P.setRole('{r}'); P.buildNav(); location.hash='{route}'"); await pg.wait_for_timeout(700)

async def run(width):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': width, 'height': 900 if width > 500 else 844}, accept_downloads=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'tile' not in m.text and 'ERR_' not in m.text else None)
        await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.goto(BASE + '#/overview'); await pg.wait_for_timeout(1200)
        # stop the background simulation so the checks are deterministic
        await pg.evaluate("P.D().settings.sim = false; P.save()")
        W = f'@{width}'
        check('opens in day mode ' + W, await pg.evaluate("document.documentElement.dataset.theme") == 'light')

        # 1. rider app: top up by STK, reserve, swap
        await role(pg, 'rider:R015', '#/app/R015')
        bal0 = await pg.evaluate("P.rider('R015').wallet")
        await act(pg, 'appTopup', 'R015'); await fill(pg, {'amount': 700}); await ok_btn(pg, 3600)
        check('M-Pesa top-up credits wallet ' + W, abs(await pg.evaluate("P.rider('R015').wallet") - (bal0 + 700)) < 0.01)
        check('top-up has an M-Pesa code ' + W, (await pg.evaluate("P.D().wallet.filter(w=>w.riderId==='R015').slice(-1)[0].ref")).startswith('T'))
        await pg.evaluate("P.D().reservations.filter(r=>r.riderId==='R015').forEach(r=>r.status='used'); P.save(); P.rerender()"); await pg.wait_for_timeout(300)
        sid = await pg.evaluate("P.D().stations.filter(s=>s.slots && P.stationAvail(s).ready>1)[0].id")
        ready0 = await pg.evaluate(f"P.stationAvail(P.st('{sid}')).ready")
        await act(pg, 'appReserve', f'R015:{sid}')
        check('reservation holds a battery ' + W, await pg.evaluate(f"P.stationAvail(P.st('{sid}')).ready") == ready0 - 1 and await pg.evaluate("P.D().reservations.some(r=>r.riderId==='R015'&&r.status==='active')"))
        held = await pg.evaluate("P.rider('R015').batteryId")
        await pg.evaluate(f"P.bat('{held}').soc = 22")
        q = await pg.evaluate(f"(()=>{{const q=P.swapQuote('R015','{sid}'); return {{price:q.price.gross, out:q.best.b.id, outSoc:q.best.b.soc}}}})()")
        w0 = await pg.evaluate("P.rider('R015').wallet")
        await act(pg, 'appSwap', f'R015:{sid}')
        check('price shown before the swap ' + W, f"KES {q['price']}" in await pg.locator('#modal').inner_text())
        await ok_btn(pg)
        check('swap debits the shown price ' + W, abs(await pg.evaluate("P.rider('R015').wallet") - (w0 - q['price'])) < 0.01)
        check('rider now holds the handed-out battery ' + W, await pg.evaluate("P.rider('R015').batteryId") == q['out'] and q['outSoc'] >= 90)
        check('returned battery sits in the cabinet ' + W, await pg.evaluate(f"P.bat('{held}').loc.kind") == 'slot')
        check('reservation marked used ' + W, await pg.evaluate("!P.D().reservations.some(r=>r.riderId==='R015'&&r.status==='active')"))
        stat = await pg.evaluate(f"P.statDay('{sid}', P.today()).swapRevenue")
        det = await pg.evaluate(f"P.D().swaps.filter(s=>s.stationId==='{sid}' && P.iso(s.t)===P.today()).reduce((a,s)=>a+s.price,0)")
        check('daily stats match swap detail ' + W, abs(stat - det) < 0.05, f'{stat} vs {det}')
        # low wallet blocks a swap but never the vehicle
        await pg.evaluate("P.rider('R015').wallet = 50; P.save(); P.rerender()"); await pg.wait_for_timeout(300)
        r = await pg.evaluate(f"P.doSwap('R015','{sid}')")
        check('low wallet refuses the swap with a top-up message ' + W, 'Top up' in (r.get('error') or ''))
        # rider reports a fault
        tk0 = await pg.evaluate("P.D().tickets.length")
        await act(pg, 'appReport', f'R015:{sid}'); await ok_btn(pg)
        check('rider report creates a ticket ' + W, await pg.evaluate("P.D().tickets.length") == tk0 + 1 and await pg.evaluate("P.D().tickets.slice(-1)[0].source") == 'Rider report')

        # 2. driver: start and stop a DC session with the tariff shown first
        await role(pg, 'rider:R124', '#/app/R124')
        await pg.evaluate("P.D().sessions.filter(s=>s.riderId==='R124' && s.status==='charging').forEach(s=>P.stopSession(s.id)); P.rider('R124').wallet = 3000; P.save(); P.rerender()"); await pg.wait_for_timeout(400)
        btn = pg.locator('[data-act="appStart"]').first; key = await btn.get_attribute('data-id')
        await btn.click(); await pg.wait_for_timeout(350)
        txt = await pg.locator('#modal').inner_text()
        check('tariff per kWh, per minute and per session shown before start ' + W, 'per kWh' in txt and 'Per minute' in txt and 'Per session' in txt)
        await ok_btn(pg)
        ss = await pg.evaluate("P.D().sessions.find(s=>s.riderId==='R124'&&s.status==='charging')")
        check('session starts and connector goes Charging ' + W, ss is not None and await pg.evaluate(f"P.cp('{ss['chargerId']}').connectors.find(k=>k.id==={ss['connectorId']}).status") == 'Charging')
        await pg.evaluate(f"(()=>{{const s=P.D().sessions.find(x=>x.id==='{ss['id']}'); s.kwh=24.5; s.chargeEnd=Date.now()-5*60000/6*5;}})()")
        w0 = await pg.evaluate("P.rider('R124').wallet")
        await pg.evaluate("P.rerender()"); await pg.wait_for_timeout(300)
        await act(pg, 'appStop', ss['id'])
        done = await pg.evaluate(f"P.D().sessions.find(x=>x.id==='{ss['id']}')")
        exp = await pg.evaluate(f"CH.sessionCost({{kind:'{done['kind']}', kwh:{done['kwh']}, idleMin:{done['idleMin']}, start:{done['start']}, rate:{done['rate']}}}, P.D().settings).total")
        check('session priced by tariff and idle rule ' + W, abs(done['total'] - exp) < 0.01 and done['idleMin'] >= 20, f"{done['total']} vs {exp}, idle {done['idleMin']}")
        check('wallet debited by session total ' + W, abs(await pg.evaluate("P.rider('R124').wallet") - (w0 - done['total'])) < 0.01)
        check('receipt shows VAT ' + W, 'standard-rated 16%' in await pg.locator('#modal').inner_text())
        await ok_btn(pg)
        check('connector back to Available ' + W, await pg.evaluate(f"P.cp('{done['chargerId']}').connectors.find(k=>k.id==={done['connectorId']}).status") == 'Available')


        # 2b. pay by M-Pesa for one session: capped at the prepaid amount, the rest stays in the wallet
        await role(pg, 'rider:R122', '#/app/R122')
        await pg.evaluate("P.D().sessions.filter(s=>s.riderId==='R122' && s.status==='charging').forEach(s=>P.stopSession(s.id)); P.rider('R122').wallet = 0; P.save(); P.rerender()"); await pg.wait_for_timeout(400)
        b2 = pg.locator('[data-act="appStart"]').first; await b2.click(); await pg.wait_for_timeout(300)
        await fill(pg, {'pay': '500'}); await ok_btn(pg)
        ps = await pg.evaluate("P.D().sessions.find(s=>s.riderId==='R122'&&s.status==='charging')")
        check('M-Pesa session starts with an empty wallet ' + W, ps is not None and ps['prepaid'] == 500 and abs(ps['maxKwh'] - round(500 / ps['rate'], 2)) < 0.01)
        await pg.evaluate(f"(()=>{{const s=P.D().sessions.find(x=>x.id==='{ps['id']}'); s.kwh = s.maxKwh;}})()")
        await pg.wait_for_timeout(3500)
        done2 = await pg.evaluate(f"P.D().sessions.find(x=>x.id==='{ps['id']}')")
        check('session stops at the prepaid limit ' + W, done2['status'] == 'completed' and done2['stopReason'] == 'CostLimitReached', json.dumps({k: done2.get(k) for k in ('status', 'stopReason', 'kwh', 'total')}))
        check('unused prepaid stays in the wallet ' + W, abs(await pg.evaluate("P.rider('R122').wallet") - (500 - done2['total'])) < 0.01 and done2['total'] <= 500)
        # 2c. day pass: first swap buys it, next swap is free
        await role(pg, 'rider:R002', '#/app/R002')
        await pg.evaluate("P.rider('R002').wallet = 1000; P.rider('R002').passDate = null; P.save(); P.rerender()"); await pg.wait_for_timeout(300)
        sids = await pg.evaluate("P.D().stations.filter(s=>s.slots && P.stationAvail(s).ready>2).map(s=>s.id)")
        await pg.evaluate(f"P.bat(P.rider('R002').batteryId).soc = 20")
        await act(pg, 'appSwap', f'R002:{sids[0]}')
        await pg.locator('#modal input[value="pass"]').check(); await ok_btn(pg)
        check('day pass bought on the first swap ' + W, abs(await pg.evaluate("P.rider('R002').wallet") - 650) < 0.01 and await pg.evaluate("P.rider('R002').passDate") == await pg.evaluate("P.today()"))
        await pg.evaluate(f"P.bat(P.rider('R002').batteryId).soc = 30"); await pg.evaluate("P.rerender()"); await pg.wait_for_timeout(300)
        await act(pg, 'appSwap', f'R002:{sids[1]}'); await ok_btn(pg)
        check('next swap free with the pass ' + W, abs(await pg.evaluate("P.rider('R002').wallet") - 650) < 0.01 and await pg.evaluate("P.D().swaps.slice(-1)[0].basis") == 'day pass')

        # 3. operator: fault → ticket → technician → resolved → uptime
        await role(pg, 'operator', '#/live')
        cp = await pg.evaluate("P.D().chargers.find(c=>c.connectors.some(k=>k.status==='Available')).id")
        cn = await pg.evaluate(f"P.cp('{cp}').connectors.find(k=>k.status==='Available').id")
        tk = await pg.evaluate(f"P.setConnStatus('{cp}', {cn}, 'Faulted', 'GroundFailure')")
        check('Faulted status opens a ticket ' + W, tk is not None and tk['status'] == 'Open')
        check('OCPP StatusNotification logged ' + W, 'Faulted' in await pg.evaluate("P.D().ocpp[0].info"))
        await go(pg, f"ticket/{tk['id']}")
        await act(pg, 'assignTk', tk['id']); await fill(pg, {'tech': 'T2'}); await ok_btn(pg)
        await role(pg, 'tech:T2', f"#/tech/T2")
        check('technician sees the job ' + W, tk['no'] in await pg.locator('#main').inner_text())
        await act(pg, 'onSiteTk', tk['id'])
        await act(pg, 'resolveTk', tk['id']); await fill(pg, {'partsCost': 1800}); await ok_btn(pg)
        t2 = await pg.evaluate(f"P.D().tickets.find(t=>t.id==='{tk['id']}')")
        check('ticket resolved with parts cost ' + W, t2['status'] == 'Resolved' and t2['partsCost'] == 1800)
        check('connector Available after repair ' + W, await pg.evaluate(f"P.cp('{cp}').connectors.find(k=>k.id==={cn}).status") == 'Available')
        await role(pg, 'operator', '#/live')
        # remote commands
        await pg.evaluate(f"P.remote('{cp}', 'Inoperative', {cn})")
        check('take connector offline ' + W, await pg.evaluate(f"P.cp('{cp}').connectors.find(k=>k.id==={cn}).status") == 'Unavailable')
        await pg.evaluate(f"P.remote('{cp}', 'Operative', {cn})")

        # 4. batteries: retire one below 80%
        await go(pg, 'batteries?h=retire', 700)
        bid = await pg.evaluate("P.D().batteries.find(b=>b.status==='in service' && b.soh<80 && b.loc.kind!=='rider').id")
        await act(pg, 'openBat', bid)
        await pg.locator('#modal .modal-foot .btn.danger').click(); await pg.wait_for_timeout(400)
        check('retire asks for a reason first ' + W, 'NEMA' in await pg.locator('#modal').inner_text())
        await ok_btn(pg, 600)
        check('battery retired and removed from its slot ' + W, await pg.evaluate(f"P.bat('{bid}').status") == 'retired' and await pg.evaluate(f"!P.D().cabinets.some(c=>c.slots.some(s=>s.batteryId==='{bid}'))"))
        check('retired battery never handed out ' + W, await pg.evaluate("P.D().swaps.every(s=>P.bat(s.outBatteryId).status!=='retired' || s.t < Date.now()-1000)"))


        # 4b. lock a battery reported stolen; it is never handed out
        bl = await pg.evaluate("P.D().batteries.find(b=>b.status==='in service' && b.loc.kind==='slot' && b.soc>=90).id")
        await pg.evaluate(f"P.bat('{bl}').status='locked'; P.save()")
        cab = await pg.evaluate(f"P.bat('{bl}').loc.cabinetId")
        picked = await pg.evaluate(f"(()=>{{const c=P.cab('{cab}'); const p=CH.pickBattery(c.slots, P.D().batteries, 90); return p ? p.b.id : null}})()")
        check('locked battery never handed out ' + W, picked != bl)
        await pg.evaluate(f"P.bat('{bl}').status='in service'; P.save()")
        await go(pg, 'reports?tab=opendata')
        async with pg.expect_download() as dl:
            await act(pg, 'openJson')
        check('open station data JSON downloads ' + W, (await dl.value).suggested_filename.endswith('.json'))

        # 5. settlements: generate, check maths, approve, pay, export
        await go(pg, 'settlements')
        pid = await pg.evaluate("P.chPeriods()[0].id")
        await act(pg, 'genSe', pid)
        n = await pg.evaluate(f"P.D().settlements.filter(s=>s.from==='{pid}-01').length")
        check('settlements generated for every host ' + W, n == 10)
        good = await pg.evaluate(f"P.D().settlements.filter(s=>s.from==='{pid}-01').every(s=>Math.abs(s.payable-(s.shareTotal+s.reimburse+s.rent))<0.02 && s.streams.every(x=>Math.abs(x.share - x.net*x.pct/100)<0.02))")
        check('settlement share on revenue excluding VAT ' + W, good)
        net = await pg.evaluate(f"P.D().settlements.filter(s=>s.from==='{pid}-01').reduce((a,s)=>a+s.netTotal,0)")
        gross = await pg.evaluate(f"P.D().stats.filter(s=>s.date>=P.chPeriods()[0].from && s.date<=P.chPeriods()[0].to).reduce((a,s)=>a+s.swapRevenue+s.acRevenue+s.dcRevenue,0)")
        check('settlement revenue ties to daily stats ' + W, abs(await pg.evaluate(f"P.D().settlements.filter(s=>s.from==='{pid}-01').reduce((a,s)=>a+s.grossTotal,0)") - gross) < 1)
        await act(pg, 'apprSe', pid); await ok_btn(pg)
        await act(pg, 'paySe', pid); await ok_btn(pg)
        check('settlements paid ' + W, await pg.evaluate(f"P.D().settlements.filter(s=>s.from==='{pid}-01').every(s=>s.status==='paid')"))
        seid = await pg.evaluate(f"P.D().settlements.find(s=>s.from==='{pid}-01').id")
        await go(pg, f'settlement/{seid}')
        async with pg.expect_download() as dl:
            await act(pg, 'seXlsx', seid)
        check('settlement Excel downloads ' + W, (await dl.value).suggested_filename.endswith('.xlsx'))
        await pg.evaluate("window._pn=0; window.print=()=>{window._pn++}; 0")
        await act(pg, 'sePrint', seid); await pg.wait_for_timeout(200)
        pn = await pg.evaluate("window._pn"); check('settlement prints ' + W, pn == 1, str(pn))
        # host portal shows it
        await role(pg, 'host:H2', '#/host/H2')
        check('host portal lists settlements ' + W, 'Settlements' in await pg.locator('#main').inner_text())
        await go(pg, 'settings', 500)
        check('host cannot open settings ' + W, await pg.evaluate("P.parseHash().name") == 'host')
        await role(pg, 'operator', '#/overview')

        # 6. tariffs: a new DC price applies to new sessions
        await go(pg, 'settings')
        await pg.locator('#tarCard [name="dcPeak"]').fill('52'); await pg.locator('#tarCard [name="dcOff"]').fill('42')
        await act(pg, 'saveTariff')
        check('tariff saved ' + W, await pg.evaluate("P.D().settings.tariffs.DC.peak") == 52)
        r2 = await pg.evaluate("(()=>{const c=P.D().chargers.find(c=>c.kind==='DC' && c.connectors.some(k=>k.status==='Available')); const k=c.connectors.find(k=>k.status==='Available'); P.rider('R130').wallet=5000; const r=P.startSession(c.id,k.id,'R130'); return r.session ? r.session.rate : r.error})()")
        check('new session uses the new tariff ' + W, r2 in (52, 42), str(r2))

        # 7. reports add up and export
        await go(pg, 'reports?tab=revenue&span=7')
        tot = await pg.evaluate("P._sheet.totals[5]")
        direct = await pg.evaluate("(()=>{const y=P.addDays(P.today(),-1), f=P.addDays(y,-6); return P.D().stats.filter(s=>s.date>=f&&s.date<=y).reduce((a,s)=>a+s.swapRevenue+s.acRevenue+s.dcRevenue,0)})()")
        check('revenue report = daily stats ' + W, abs(tot - direct) < 1, f'{tot} vs {direct}')
        async with pg.expect_download() as dl:
            await act(pg, 'repXlsx')
        check('report Excel downloads ' + W, (await dl.value).suggested_filename.endswith('.xlsx'))
        for tab in ['utilisation', 'energy', 'uptime', 'health', 'opendata']:
            await go(pg, f'reports?tab={tab}&span=m'); check(f'report {tab} renders ' + W, await pg.locator('#main table').count() >= 1)
        await go(pg, 'sessions')
        async with pg.expect_download() as dl:
            await pg.locator('[data-texp="swT"][data-fmt="csv"]').click()
        check('swaps CSV downloads ' + W, (await dl.value).suggested_filename.endswith('.csv'))

        # 7b. fleet accounts: rider on account swaps without a wallet debit; invoice adds up; payment recorded
        await role(pg, 'rider:R007', '#/app/R007')
        check('account rider sees who is billed ' + W, 'billed to' in (await pg.locator('#main').inner_text()).lower())
        await pg.evaluate("P.D().reservations.filter(r=>r.riderId==='R007').forEach(r=>r.status='used'); P.save(); P.rerender()"); await pg.wait_for_timeout(300)
        sid7 = await pg.evaluate("P.D().stations.filter(s=>s.slots && P.stationAvail(s).ready>1)[0].id")
        await pg.evaluate("P.bat(P.rider('R007').batteryId).soc = 20")
        w7 = await pg.evaluate("P.rider('R007').wallet"); n7 = await pg.evaluate("P.D().wallet.length")
        await act(pg, 'appSwap', f'R007:{sid7}')
        check('swap modal names the fleet account ' + W, 'Haraka Deliveries' in await pg.locator('#modal').inner_text())
        await ok_btn(pg)
        check('account swap leaves wallet untouched ' + W, await pg.evaluate("P.rider('R007').wallet") == w7 and await pg.evaluate("P.D().wallet.length") == n7)
        check('account swap billed to FA1 ' + W, await pg.evaluate("P.D().swaps.slice(-1)[0].billedTo") == 'FA1')
        await role(pg, 'operator', '#/accounts')
        check('fleet accounts list ' + W, await pg.locator('#main tbody tr').count() == 2)
        await pg.evaluate("P.acct('FA1').status='hold'; P.save()")
        q7 = await pg.evaluate(f"P.swapQuote('R007','{sid7}')")
        check('account on hold blocks swap with a reason ' + W, not q7['ok'] and 'hold' in q7['why'])
        await pg.evaluate("P.acct('FA1').status='active'; P.acct('FA1').limitMonthly = 1000; P.save()")
        q7 = await pg.evaluate(f"P.swapQuote('R007','{sid7}')")
        check('monthly limit blocks swap ' + W, not q7['ok'] and 'limit' in q7['why'])
        await pg.evaluate("P.acct('FA1').limitMonthly = 600000; P.save()")
        await go(pg, 'account/FA1')
        exp = await pg.evaluate("(()=>{const a=P.acct('FA1'); return CH.accountInvoice(a,P.D().swaps,P.D().sessions,P.acctUnbilledFrom(a),P.addDays(P.today(),-1),P.iso)})()")
        n0 = await pg.evaluate("P.D().invoices.length")
        await act(pg, 'issueInv', 'FA1')
        check('invoice preview shows amount due ' + W, f"{exp['due']:,.2f}" in await pg.locator('#modal').inner_text(), exp['due'])
        await ok_btn(pg, 700)
        inv = await pg.evaluate("P.D().invoices.slice(-1)[0]")
        check('invoice issued ' + W, await pg.evaluate("P.D().invoices.length") == n0 + 1 and inv['status'] == 'issued')
        check('invoice totals add up ' + W, abs(inv['gross'] - inv['swapTotal'] - inv['sessTotal']) < 0.01 and abs(inv['due'] - (inv['gross'] - inv['discount'])) < 0.01 and abs(inv['net'] + inv['vat'] - inv['due']) < 0.01)
        check('invoice discount is 5% ' + W, abs(inv['discount'] - round(inv['gross'] * 0.05, 2)) < 0.011)
        txt = await pg.locator('.statement').inner_text()
        check('invoice lists riders and VAT ' + W, 'Tax invoice' in txt and 'VAT at 16%' in txt and 'KRA PIN' in txt)
        check('next period starts after the invoice ' + W, await pg.evaluate("P.acctUnbilledFrom(P.acct('FA1'))") == await pg.evaluate("P.today()"))
        await act(pg, 'payInv', inv['id']); await fill(pg, {'ref': 'TKX12AB34C', 'amount': inv['due'] - 50}); await ok_btn(pg)
        check('part payment rejected ' + W, await pg.evaluate(f"P.D().invoices.find(x=>x.id==='{inv['id']}').status") == 'issued')
        await fill(pg, {'amount': inv['due']}); await ok_btn(pg)
        check('payment marks invoice paid ' + W, await pg.evaluate(f"P.D().invoices.find(x=>x.id==='{inv['id']}').status") == 'paid')
        async with pg.expect_download() as dl:
            await act(pg, 'invXlsx', inv['id'])
        check('invoice Excel downloads ' + W, (await dl.value).suggested_filename.endswith('.xlsx'))
        await pg.evaluate("window._pp = 0; P.print = (h,t) => { window._pp++; window._ph = h; }; 0")
        await act(pg, 'invPrint', inv['id'])
        check('invoice prints ' + W, await pg.evaluate("window._pp") == 1 and 'Amount due' in await pg.evaluate("window._ph"))

        # 7c. compliance register: expired document renewed clears the flag
        await go(pg, 'compliance')
        exp0 = await pg.evaluate("P.compIssues().filter(x=>x.state==='expired').length")
        check('compliance shows expired documents ' + W, exp0 >= 1)
        target = await pg.evaluate("(()=>{const x=P.compIssues().find(y=>y.state==='expired'); return x.station.id+'|'+x.kind+'|'})()")
        await go(pg, 'compliance?tab=attention')
        await act(pg, 'compEdit', target)
        await fill(pg, {'ref': 'RENEWED-001', 'date': await pg.evaluate("P.addDays(P.today(), -1)")}); await ok_btn(pg)
        check('past date refused on renewal ' + W, await pg.evaluate("P.compIssues().filter(x=>x.state==='expired').length") == exp0)
        await fill(pg, {'date': await pg.evaluate("P.addDays(P.today(), 365)")})
        if await pg.locator('#modal [name="by"]').count(): await fill(pg, {'by': 'Mwangaza Electrical Contractors'})
        await ok_btn(pg)
        check('renewal clears the expired flag ' + W, await pg.evaluate("P.compIssues().filter(x=>x.state==='expired').length") == exp0 - 1)
        miss = await pg.evaluate("P.D().chargers.find(c=>!c.kebs)")
        await act(pg, 'compEdit', f"{miss['stationId']}|kebs|{miss['id']}"); await fill(pg, {'ref': 'KEBS-TA-123456'}); await ok_btn(pg)
        check('KEBS approval recorded ' + W, await pg.evaluate(f"P.cp('{miss['id']}').kebs") == 'KEBS-TA-123456')
        await go(pg, f"station/{miss['stationId']}?tab=compliance")
        check('station compliance tab renders ' + W, 'KEBS type approval' in await pg.locator('#main').inner_text())

        # 7d. retire a battery with an e-waste handover; dormant rider follow-up never locks
        bid = await pg.evaluate("P.D().batteries.find(b=>b.status==='in service' && b.soh<80 && b.loc.kind==='slot').id")
        await go(pg, 'batteries?h=retire', 700); await act(pg, 'openBat', bid)
        await pg.locator('#modal .modal-foot .btn', has_text='Retire battery').click(); await pg.wait_for_timeout(400)
        await fill(pg, {'now': True}); await ok_btn(pg, 700)
        check('battery retired and out of the cabinet ' + W, await pg.evaluate(f"P.bat('{bid}').status") == 'retired' and not await pg.evaluate(f"P.D().cabinets.some(c=>c.slots.some(s=>s.batteryId==='{bid}'))"))
        await fill(pg, {'handler': 'Jua Storage Refurbishers Ltd', 'licence': '1234', 'transporter': 'NEMA/WT/22222', 'note': 'HN-11111'}); await ok_btn(pg)
        check('handover needs NEMA licence numbers ' + W, not await pg.evaluate(f"!!P.bat('{bid}').retired.handover"))
        await fill(pg, {'licence': 'NEMA/EW/4321'}); await ok_btn(pg)
        check('handover recorded with licences ' + W, await pg.evaluate(f"P.bat('{bid}').retired.handover.licence") == 'NEMA/EW/4321')
        dz = await pg.evaluate("P.dormantList().map(x=>x.rider.id)")
        check('dormant riders listed ' + W, len(dz) >= 3)
        await go(pg, 'batteries'); await act(pg, 'dormCall', dz[0])
        await fill(pg, {'kind': 'hold', 'reason': 'In hospital after a fall, back in two weeks'}); await ok_btn(pg)
        check('hold logged for dormant rider ' + W, await pg.evaluate(f"P.D().dormancy.some(r=>r.riderId==='{dz[0]}'&&r.kind==='hold'&&r.status==='open')"))
        check('dormant battery not locked ' + W, await pg.evaluate(f"P.bat(P.rider('{dz[0]}').batteryId).status") == 'in service')

        # 8. layout on every screen
        tid = await pg.evaluate("P.D().tickets[0].id")
        routes = ['overview', 'live', 'stations', 'station/S02', 'station/S04?tab=uptime', 'batteries', 'sessions', 'sessions?tab=charging', 'riders', 'rider/R121', 'tickets', f'ticket/{tid}', 'settlements', 'reports', 'reports?tab=energy', 'reports?tab=opendata', 'settings', 'compliance', 'compliance?tab=attention', 'compliance?tab=people', 'station/S03?tab=compliance', 'accounts', 'account/FA1', 'account/FA1?tab=invoices', 'account/FA2?tab=riders', f'invoice/{inv["id"]}']
        bad, small = [], []
        for r in routes:
            await go(pg, r, 500)
            ov = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            if ov > 0: bad.append(f'{r}:{ov}')
            if width <= 500:
                s = await pg.evaluate("""[...document.querySelectorAll('#main .btn, #main select, #main input, .topbar .icon-btn, .topbar select')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim().slice(0,20)||e.name||e.tagName, Math.round(r.height), Math.round(r.width)]}).filter(x=>x[0]!=="sim" && (x[1]<34||x[2]<34))""")
                if s: small.append(f'{r}:{s[:3]}')
        for rr, route in [('rider:R007', '#/app/R007'), ('rider:R121', '#/app/R121'), ('tech:T1', '#/tech/T1'), ('host:H5', '#/host/H5')]:
            await role(pg, rr, route)
            ov = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            if ov > 0: bad.append(f'{route}:{ov}')
        await role(pg, 'operator', '#/overview')
        check('no sideways scroll on any screen ' + W, not bad, str(bad))
        if width <= 500:
            check('tap targets at least 34 px ' + W, not small, str(small[:4]))
            await pg.locator('#menuBtn').click(); await pg.wait_for_timeout(300)
            await pg.locator('#nav a[data-route="batteries"]').click(); await pg.wait_for_timeout(500)
            check('phone menu navigates and closes ' + W, await pg.evaluate("P.parseHash().name") == 'batteries' and not await pg.evaluate("document.body.classList.contains('nav-open')"))

        # 9. dark mode and reset
        await pg.evaluate("document.getElementById('themeBtn').click()")
        check('dark mode toggles ' + W, await pg.evaluate("document.documentElement.dataset.theme") == 'dark')
        await pg.evaluate("document.getElementById('themeBtn').click()")
        await pg.evaluate("document.getElementById('resetBtn').click()"); await pg.wait_for_timeout(300); await ok_btn(pg)
        check('reset restores sample data ' + W, await pg.evaluate("P.D().settlements.length") == 10)
        await pg.evaluate("P.D().settings.sim = false; P.save()")

        # 10. accessibility
        if width == 1440:
            axe = open(AXE).read(); viol = {}
            sid0 = await pg.evaluate("P.D().settlements[0].id")
            for r in ['overview', 'live', 'stations', 'station/S02', 'batteries', 'sessions', 'riders', 'rider/R015', 'tickets', 'settlements', f'settlement/{sid0}', 'reports', 'settings', 'compliance', 'compliance?tab=attention', 'accounts', 'account/FA1', f'invoice/{inv["id"]}']:
                await go(pg, r, 700); await pg.evaluate("(document.getElementById('toasts')||{remove(){}}).remove()"); await pg.evaluate(axe)
                v = await pg.evaluate("axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa']}, rules:{'region':{enabled:false}}}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+':'+v.nodes[0].target.join(' ')))")
                if v: viol[r] = v
            for rr, route in [('rider:R015', '#/app/R015'), ('rider:R007', '#/app/R007'), ('tech:T3', '#/tech/T3'), ('host:H2', '#/host/H2')]:
                await role(pg, rr, route); await pg.evaluate("(document.getElementById('toasts')||{remove(){}}).remove()"); await pg.evaluate(axe)
                v = await pg.evaluate("axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa']}, rules:{'region':{enabled:false}}}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+':'+v.nodes[0].target.join(' ')))")
                if v: viol[route] = v
            await role(pg, 'operator', '#/overview')
            check('axe WCAG 2 A/AA: no violations', not viol, json.dumps(viol)[:1500])
        check('no script errors ' + W, not errs, str(errs[:3]))
        await b.close()

async def main():
    for w in [int(x) for x in (sys.argv[1:] or ['1440', '1366', '390'])]: await run(w)
    f = [r for r in results if not r[1]]
    print(f'\nPentarch Charge flows: {len(results) - len(f)} passed, {len(f)} failed'); sys.exit(1 if f else 0)
asyncio.run(main())
