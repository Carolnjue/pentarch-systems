"""Pentarch Fleet end-to-end flows. Serve demos/ on :8765, then: python3 flows.py [1440|1366|390 ...]"""
import asyncio, sys, json
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/fleet/index.html'
AXE = '/home/claude/work/axe/axe.min.js'
results = []

def check(name, cond, info=''):
    results.append((name, bool(cond), info))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{info}]' if info and not cond else ''))

async def go(pg, route, wait=450):
    await pg.evaluate(f"location.hash = '#/{route}'"); await pg.wait_for_timeout(wait)

async def click_act(pg, act, id=None):
    sel = f'[data-act="{act}"]' + (f'[data-id="{id}"]' if id else '')
    await pg.locator(sel).first.click(); await pg.wait_for_timeout(350)

async def modal_fill(pg, values):
    for k, v in values.items():
        el = pg.locator(f'#modal [name="{k}"]')
        tag = await el.evaluate('e => e.tagName')
        if tag == 'SELECT': await el.select_option(str(v))
        elif await el.get_attribute('type') == 'checkbox':
            if bool(v) != await el.is_checked(): await el.click()
        else: await el.fill(str(v))

async def modal_ok(pg, label=None):
    btns = pg.locator('#modal .modal-foot .btn.primary, #modal .modal-foot .btn.danger')
    await btns.last.click(); await pg.wait_for_timeout(450)

async def run(width):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': width, 'height': 900 if width > 500 else 844}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'tile' not in m.text and 'ERR_' not in m.text else None)
        await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.goto(BASE + '#/overview'); await pg.wait_for_timeout(1500)
        W = f'@{width}'
        check('opens in day mode ' + W, await pg.evaluate("document.documentElement.dataset.theme") == 'light')

        # 1. collections: declare today for a vehicle, then clear with shortfall charged
        today = await pg.evaluate('P.today()')
        vid = await pg.evaluate("P.D().vehicles.find(v => v.payModel==='target' && P.dayRec(v.id, P.today()) && P.dayRec(v.id, P.today()).worked && P.dayRec(v.id,P.today()).status==='open').id")
        cid = 'D' + vid + today.replace('-', '').replace('-', '')
        await go(pg, 'collections')
        mp = await pg.evaluate(f"P.dayRec('{vid}', P.today()).mpesa")
        last_odo = await pg.evaluate(f"Math.max(...P.D().fuel.filter(f=>f.vehicleId==='{vid}').map(f=>f.odo))")
        await click_act(pg, 'declare', cid)
        await modal_fill(pg, {'cash': 300, 'trips': 6, 'litres': 30, 'odo': last_odo + 260})
        await modal_ok(pg)
        rec = await pg.evaluate(f"P.dayRec('{vid}', P.today())")
        check('declare saves cash and fuel ' + W, rec['status'] == 'declared' and rec['cash'] == 300 and abs(rec['fuelCash'] - round(30 * 224.76, 2)) < 0.02, json.dumps({k: rec[k] for k in ('status', 'cash', 'fuelCash')}))
        res = await pg.evaluate(f"FL.dayResult(P.dayRec('{vid}', P.today()), P.veh('{vid}'), P.D().settings)")
        check('net = M-Pesa + cash - fuel ' + W, abs(res['net'] - (mp + 300 - 30 * 224.76)) < 0.05)
        ledger_before = await pg.evaluate("P.D().crewLedger.length")
        await click_act(pg, 'clearDay', cid)
        has_charge = await pg.locator('#modal [name="charge"]').count()
        await modal_ok(pg)
        rec = await pg.evaluate(f"P.dayRec('{vid}', P.today())")
        check('clear day ' + W, rec['status'] == 'cleared')
        if res['shortfall'] > 0:
            check('shortfall charged to driver ' + W, has_charge == 1 and rec['shortfallCharged'] and await pg.evaluate("P.D().crewLedger.length") == ledger_before + 1)
        # simulate a till payment
        await click_act(pg, 'simTill')
        await modal_fill(pg, {'v': vid, 'amount': 150})
        before = await pg.evaluate(f"P.dayRec('{vid}', P.today()).mpesa")
        await modal_ok(pg)
        check('till payment adds to M-Pesa ' + W, await pg.evaluate(f"P.dayRec('{vid}', P.today()).mpesa") == before + 150)

        # 2. compliance: renew the expired insurance
        await go(pg, 'compliance')
        exp_before = await pg.evaluate("P.complianceItems().filter(x=>x.st.k==='expired').length")
        vexp = await pg.evaluate("P.complianceItems().find(x=>x.st.k==='expired' && x.doc==='insurance').ref.id")
        await go(pg, f'vehicle/{vexp}')
        await click_act(pg, 'renewDoc', f'{vexp}:insurance')
        await modal_fill(pg, {'ref': 'PSV/77777/27'})
        await modal_ok(pg)
        check('insurance renewed clears an expired item ' + W, await pg.evaluate("P.complianceItems().filter(x=>x.st.k==='expired').length") == exp_before - 1)
        check('renewal stored ' + W, await pg.evaluate(f"P.veh('{vexp}').docs.insurance.ref") == 'PSV/77777/27')

        # 3. fuel: an over-norm fill is flagged and can be charged to the driver
        await go(pg, 'fuel')
        v3 = await pg.evaluate("P.D().vehicles.find(v=>v.status==='active' && v.seats===14).id")
        lo = await pg.evaluate(f"Math.max(...P.D().fuel.filter(f=>f.vehicleId==='{v3}').map(f=>f.odo))")
        await click_act(pg, 'newFuel')
        await modal_fill(pg, {'v': v3, 'litres': 40, 'odo': lo + 200})
        await modal_ok(pg)
        e = await pg.evaluate(f"P.D().fuel.filter(f=>f.vehicleId==='{v3}').sort((a,b)=>b.t-a.t)[0]")
        an = await pg.evaluate(f"FL.fuelAnalysis(P.D().fuel, P.veh('{v3}'), 15).find(a=>a.id==='{e['id']}')")
        check('over-norm fill flagged ' + W, any('more than' in f for f in an['flags']) and abs(an['excessL'] - (40 - 200 / (await pg.evaluate(f"P.veh('{v3}').kmplNorm")))) < 0.02, json.dumps(an))
        await pg.evaluate("document.querySelector('[data-tf=\"fuelT\"][data-k=\"flag\"]').value='open'; document.querySelector('[data-tf=\"fuelT\"][data-k=\"flag\"]').dispatchEvent(new Event('change',{bubbles:true}))")
        await pg.wait_for_timeout(300)
        await click_act(pg, 'reviewFuel', e['id'])
        await modal_fill(pg, {'status': 'Charged to driver'})
        await modal_ok(pg)
        check('fuel review charged ' + W, await pg.evaluate(f"P.D().fuel.find(f=>f.id==='{e['id']}').review.status") == 'Charged to driver')
        # odometer going backwards is refused
        await click_act(pg, 'newFuel')
        await modal_fill(pg, {'v': v3, 'litres': 20, 'odo': lo - 50})
        await modal_ok(pg)
        check('backwards odometer refused ' + W, await pg.locator('#modal').count() == 1)
        await pg.keyboard.press('Escape')

        # 4. job card through its workflow
        await go(pg, 'maintenance?tab=jobs')
        await click_act(pg, 'newJob')
        await modal_fill(pg, {'type': 'Repair', 'complaint': 'Brake pads worn on test', 'garageId': 'G2'})
        await modal_ok(pg)
        jid = await pg.evaluate("P.parseHash().args[0]")
        await click_act(pg, 'jobAddLine', jid); await modal_fill(pg, {'desc': 'Brake pads', 'qty': 1, 'unit': 4000}); await modal_ok(pg)
        await click_act(pg, 'jobAddLine', jid); await modal_fill(pg, {'desc': 'Labour', 'kind': 'labour', 'qty': 2, 'unit': 500}); await modal_ok(pg)
        for _ in range(4): await click_act(pg, 'jobNext', jid)
        j = await pg.evaluate(f"P.D().jobs.find(x=>x.id==='{jid}')")
        tot = await pg.evaluate(f"FL.jobTotals(P.D().jobs.find(x=>x.id==='{jid}'), P.D()).total")
        check('job card completed ' + W, j['status'] == 'Completed' and j['approvedBy'] == 'Fleet manager')
        check('job VAT 16% on a VAT-registered garage ' + W, abs(tot - 5000 * 1.16) < 0.01, str(tot))
        printed = await pg.evaluate("(()=>{let n=0; window.print=()=>{n++}; window._pn=()=>n; return 1})()")
        await click_act(pg, 'printJob', jid); await pg.wait_for_timeout(200)
        check('job card prints ' + W, await pg.evaluate("window._pn()") == 1 and 'Job card' in await pg.evaluate("document.getElementById('printArea').innerText"))


        # 4b. inspections: a failed pre-trip check opens a job card; weekly inspection clears the overdue item
        await go(pg, 'maintenance?tab=inspections')
        jobs0 = await pg.evaluate("P.D().jobs.length")
        v4 = await pg.evaluate("P.D().vehicles.find(v=>v.status==='active').id")
        await pg.evaluate(f"P.inspectModal('{v4}', 'pretrip')"); await pg.wait_for_timeout(300)
        await pg.locator('#ck_tyres').uncheck(); await pg.locator('[data-cn="tyres"]').fill('Front left bald')
        await modal_ok(pg)
        ins = await pg.evaluate("P.D().inspections.slice(-1)[0]")
        check('failed pre-trip check recorded ' + W, ins['result'] == 'fail' and ins['defects'][0]['k'] == 'tyres')
        check('defect opens a job card ' + W, await pg.evaluate("P.D().jobs.length") == jobs0 + 1 and ins['jobId'] is not None)
        vo = await pg.evaluate("P.complianceItems().find(x=>x.doc==='weekly' && x.st.k==='expired').ref.id")
        await go(pg, 'compliance')
        await pg.evaluate(f"(()=>{{const e=document.querySelector('[data-act=\"renewDoc\"][data-id=\"{vo}:weekly\"]') || Object.assign(document.getElementById('main').appendChild(document.createElement('button')), {{}}); if(!e.dataset.act){{e.dataset.act='renewDoc'; e.dataset.id='{vo}:weekly';}} e.click();}})()"); await pg.wait_for_timeout(300)
        await modal_ok(pg)
        check('weekly inspection clears the overdue item ' + W, await pg.evaluate(f"P.complianceItems().find(x=>x.id==='{vo}:weekly').st.k") == 'ok')

        # 4c. reversal comes off the day's takings
        tx = await pg.evaluate("P.D().till.find(t=>t.status!=='reversed' && P.iso(t.t)===P.today())")
        before = await pg.evaluate(f"P.dayRec('{tx['vehicleId']}', P.today()).mpesa")
        await go(pg, 'collections')
        await pg.evaluate(f"P.D().collections.find(c=>c.vehicleId==='{tx['vehicleId']}' && c.date===P.today()).status='cleared'; P.rerender()"); await pg.wait_for_timeout(300)
        await click_act(pg, 'tillList', 'D' + tx['vehicleId'] + today.replace('-', '').replace('-', ''))
        await pg.locator(f'[data-act="reverseTx"][data-id="{tx["id"]}"]').click(); await pg.wait_for_timeout(300)
        await modal_ok(pg)
        check('reversal reduces M-Pesa takings ' + W, await pg.evaluate(f"P.dayRec('{tx['vehicleId']}', P.today()).mpesa") == before - tx['amount'])

        # 4d. payroll for salaried crew
        await go(pg, 'crew?tab=payroll')
        prow = await pg.evaluate("P._payroll.rows[0]")
        exp = await pg.evaluate(f"FL.payslip({prow['days']} * {prow['wage']}, P._payroll.per.to).net")
        check('payroll net matches statutory calculation ' + W, abs(prow['net'] - exp) < 0.01 and prow['gross'] == prow['days'] * prow['wage'])
        async with pg.expect_download() as dl:
            await click_act(pg, 'payrollXlsx')
        check('payroll Excel downloads ' + W, (await dl.value).suggested_filename.endswith('.xlsx'))
        # tracker offline shows on the map list
        await go(pg, 'map', 900)
        check('offline tracker flagged ' + W, 'No data' in await pg.locator('#vehList').inner_text())

        # 5. speed alert handling
        await go(pg, 'map', 900)
        aid = await pg.evaluate("(P.D().alerts.find(a=>a.status==='new')||{}).id")
        if aid:
            await click_act(pg, 'alertWarn', aid)
            check('speed warning recorded ' + W, await pg.evaluate(f"P.D().alerts.find(a=>a.id==='{aid}').status") == 'warned')

        # 6. owner statements: generate, approve, pay, view, export
        await go(pg, 'statements')
        pid = await pg.evaluate("P.periods()[0].id")
        await click_act(pg, 'genStatements', pid)
        n = await pg.evaluate(f"P.D().statements.filter(s=>s.from==='{pid}-01').length")
        check('December statements generated ' + W, n == 9)
        ident = await pg.evaluate(f"P.D().statements.filter(s=>s.from==='{pid}-01').every(s=>Math.abs(s.net - s.lines.reduce((a,l)=>a+l.gross-l.fuel-l.crewPay+l.recovered-l.tillCharges-l.leviesTotal-l.maint-l.finesTotal,0))<0.1)")
        check('statement lines add up ' + W, ident)
        await click_act(pg, 'approveAll', pid); await modal_ok(pg)
        await click_act(pg, 'payAll', pid)
        await modal_ok(pg)
        check('payment refused without a second approver ' + W, await pg.locator('#modal').count() == 1)
        await pg.locator('#modal [name="second"]').select_option(index=1); await modal_ok(pg)
        st = await pg.evaluate(f"P.D().statements.filter(s=>s.from==='{pid}-01').map(s=>s.status)")
        check('statements paid ' + W, all(s == 'paid' for s in st), str(st))
        sid = await pg.evaluate(f"P.D().statements.find(s=>s.from==='{pid}-01').id")
        await go(pg, f'statement/{sid}')
        async with pg.expect_download() as dl:
            await click_act(pg, 'stExcel', sid)
        d = await dl.value
        check('statement Excel downloads ' + W, d.suggested_filename.endswith('.xlsx'))


        # 6b. work ticket: request → approve → out → close → charged per km
        await go(pg, 'worktickets')
        await click_act(pg, 'newWT')
        await modal_fill(pg, {'dept': 'Test Youth Group', 'purpose': 'Retreat', 'dest': 'Naivasha', 'pax': 25, 'ratePerKm': 150})
        await modal_ok(pg)
        wid = await pg.evaluate("P.parseHash().args[0]")
        await click_act(pg, 'approveWT', wid); await modal_ok(pg)
        wv = await pg.evaluate(f"P.D().workTickets.find(t=>t.id==='{wid}')")
        check('work ticket approved with a big enough vehicle ' + W, wv['status'] == 'Approved' and await pg.evaluate(f"P.veh('{wv['vehicleId']}').seats") >= 25)
        await click_act(pg, 'outWT', wid); await modal_fill(pg, {'odoOut': 100000}); await modal_ok(pg)
        await click_act(pg, 'closeWT', wid); await modal_fill(pg, {'odoIn': 100240, 'fuelL': 46}); await modal_ok(pg)
        ch = await pg.evaluate(f"FL.workTicketCharge(P.D().workTickets.find(t=>t.id==='{wid}'))")
        check('work ticket closed and charged per km ' + W, ch['km'] == 240 and ch['charge'] == 36000)
        # 6c. manifest: add a passenger to a long-distance trip
        await go(pg, 'trips')
        tid = await pg.evaluate("P.D().trips.find(t=>t.manifest && t.manifest.length < P.veh(t.vehicleId).seats).id")
        n0 = await pg.evaluate(f"P.D().trips.find(t=>t.id==='{tid}').manifest.length")
        await pg.evaluate(f"P.actionRun('manifest', '{tid}')"); await pg.wait_for_timeout(300)
        await modal_ok(pg, ); await pg.wait_for_timeout(200)
        await modal_fill(pg, {'name': 'Test Passenger', 'phone': '0712345678'}); await modal_ok(pg)
        check('passenger added to manifest ' + W, await pg.evaluate(f"P.D().trips.find(t=>t.id==='{tid}').manifest.length") == n0 + 1)
        await pg.keyboard.press('Escape')
        # 6d. fuel limit flagged
        await go(pg, 'fuel')
        check('vehicle over its monthly fuel limit flagged ' + W, await pg.evaluate("P.D().vehicles.some(v=>{const m=FL.fuelMonth(v,P.D().fuel,P.today().slice(0,7)); return m.overL||m.overKes})"))

        # 7. reports add up and export
        await go(pg, 'reports?tab=revenue&span=7')
        tot_ui = await pg.evaluate("P._sheet.totals[P._sheet.totals.length-1]")
        days = await pg.evaluate("P._sheet.head.slice(1,-1)")
        direct = await pg.evaluate(f"P.D().collections.filter(c=>{json.dumps(days)}.includes(c.date) && c.worked).reduce((a,c)=>a+c.mpesa+c.cash,0)")
        check('revenue report total = collections ' + W, abs(tot_ui - direct) < 0.5, f'{tot_ui} vs {direct}')
        async with pg.expect_download() as dl:
            await click_act(pg, 'repXlsx')
        check('report Excel downloads ' + W, (await dl.value).suggested_filename.endswith('.xlsx'))
        for tab in ['cost', 'idle', 'targets', 'levies', 'drivers', 'ntsa']:
            await go(pg, f'reports?tab={tab}&span=m')
            check(f'report {tab} renders ' + W, await pg.locator('#main table').count() >= 1)
        await go(pg, 'collections')
        async with pg.expect_download() as dl:
            await pg.locator('[data-texp="colT"][data-fmt="csv"]').click()
        check('collections CSV downloads ' + W, (await dl.value).suggested_filename.endswith('.csv'))

        # 8. roles: owner sees own statements only; driver app; clerk cannot open settings
        await pg.evaluate("P.setRole('owner:M01'); P.buildNav(); location.hash=P.roleHome()"); await pg.wait_for_timeout(700)
        check('owner portal opens ' + W, 'Welcome' in await pg.evaluate("document.querySelector('#main h1').textContent"))
        await go(pg, 'settings', 500)
        check('owner redirected away from settings ' + W, await pg.evaluate("P.parseHash().name") == 'owner')
        await pg.evaluate("P.setRole('driver:C001'); P.buildNav(); location.hash=P.roleHome()"); await pg.wait_for_timeout(700)
        check('crew app opens ' + W, await pg.locator('.phone').count() == 1)
        await pg.evaluate("P.setRole('clerk'); P.buildNav(); location.hash='#/settings'"); await pg.wait_for_timeout(600)
        check('clerk cannot open settings ' + W, await pg.evaluate("P.parseHash().name") == 'overview')
        await pg.evaluate("P.setRole('manager'); P.buildNav(); location.hash='#/overview'"); await pg.wait_for_timeout(600)

        # 8b. driving hours: the long-distance driver without relief is over 8 hours
        yday = await pg.evaluate("P.D().trips.find(t=>t.routeId==='RNK' && !t.driver2Id).date")
        await go(pg, f'crew?tab=hours&date={yday}', 600)
        br = await pg.evaluate(f"FL.driverHours(P.D().trips, '{yday}').filter(x=>x.state==='breach')")
        check('driver over 8 hours found ' + W, len(br) == 1 and br[0]['hours'] > 8, br)
        check('hours log shows the breach ' + W, 'Over 8 hours' in await pg.locator('#main').inner_text())
        check('overview flags the hours breach ' + W, await pg.evaluate("P.hoursBreaches().length") >= 1)
        await go(pg, 'overview', 600)
        check('overview lists hours breach ' + W, 'drove' in await pg.locator('#main').inner_text())

        # 8c. NTSA crash report from an accident
        fid = await pg.evaluate("P.crashOpen()[0].id")
        await go(pg, 'fines', 600); await click_act(pg, 'crashReport', fid)
        txt = await pg.locator('#modal').inner_text()
        check('crash report has driver licence, badge and maintenance ' + W, 'PSV badge' in txt and 'Driving licence' in txt and 'Maintenance record' in txt)
        await modal_fill(pg, {'injuries': 'None', 'ref': 'OB 41/26/12'}); await modal_ok(pg)
        check('accident marked reported to NTSA ' + W, await pg.evaluate(f"P.D().fines.find(f=>f.id==='{fid}').ntsa.ref") == 'OB 41/26/12')
        check('late report noted ' + W, await pg.evaluate(f"FL.crashReportDue(P.D().fines.find(f=>f.id==='{fid}'), Date.now()).late"))

        # 8d. fuel cards: stop a card, then a fill on it is flagged; fill at night is flagged
        vid = await pg.evaluate("P.D().vehicles.find(v=>!v.ownerId && v.fuelCard.status==='active').id")
        await go(pg, 'fuel', 600); await click_act(pg, 'cardEdit', vid)
        await modal_fill(pg, {'stop': True}); await modal_ok(pg)
        check('stopping a card needs a reason ' + W, await pg.evaluate(f"P.veh('{vid}').fuelCard.status") == 'active')
        await modal_fill(pg, {'note': 'Card lost at the stage'}); await modal_ok(pg)
        check('card stopped ' + W, await pg.evaluate(f"P.veh('{vid}').fuelCard.status") == 'stopped')
        odo = await pg.evaluate(f"Math.max(...P.D().fuel.filter(f=>f.vehicleId==='{vid}').map(f=>f.odo)) + 500")
        await click_act(pg, 'newFuel'); await modal_fill(pg, {'v': vid, 'litres': 95, 'odo': odo, 'paidBy': 'SACCO fuel account'}); await modal_ok(pg)
        fl = await pg.evaluate(f"(()=>{{const v=P.veh('{vid}'); const e=P.D().fuel.slice(-1)[0]; return FL.fuelAnalysis(P.D().fuel, v, 15).find(x=>x.id===e.id).flags}})()")
        check('fill on stopped card flagged ' + W, 'Fill on a stopped card' in fl, fl)
        check('night card fill flagged in seed ' + W, await pg.evaluate("P.D().vehicles.some(v=>FL.fuelAnalysis(P.D().fuel, v, 15).some(a=>a.flags.some(f=>f.startsWith('Outside fuelling hours'))))"))
        await click_act(pg, 'cardEdit', vid); await modal_ok(pg)
        check('card reissued ' + W, await pg.evaluate(f"P.veh('{vid}').fuelCard.status") == 'active' and await pg.evaluate(f"P.veh('{vid}').fuelCard.prev.length") == 1)

        # 8e. work ticket clash: a vehicle cannot be on two tickets at once
        await pg.evaluate("(()=>{const d=P.D(); const v=d.vehicles.filter(x=>!x.ownerId)[0]; const day=P.addDays(P.today(),5); d.workTickets.push({id:'WTX1',no:'WT-1090',type:'Charter',dept:'Test',costCentre:'Private hire',purpose:'Clash test',dest:'Thika',depart:day+'T07:00',ret:day+'T18:00',pax:20,vehicleId:v.id,driverId:v.driverId,status:'Approved',requestedBy:'Test',approvedBy:'Fleet manager',odoOut:0,odoIn:0,fuelL:0,ratePerKm:140,notes:''}); d.workTickets.push({id:'WTX2',no:'WT-1091',type:'Charter',dept:'Test 2',costCentre:'Private hire',purpose:'Overlap',dest:'Limuru',depart:day+'T12:00',ret:day+'T20:00',pax:20,vehicleId:'',driverId:'',status:'Requested',requestedBy:'Test 2',approvedBy:'',odoOut:0,odoIn:0,fuelL:0,ratePerKm:140,notes:''}); P.save(); window._cv=v.id; })()")
        await go(pg, 'workticket/WTX2', 600); await click_act(pg, 'approveWT', 'WTX2')
        cv = await pg.evaluate("window._cv")
        await modal_fill(pg, {'v': cv}); await modal_ok(pg)
        check('clashing vehicle refused ' + W, await pg.evaluate("P.D().workTickets.find(t=>t.id==='WTX2').status") == 'Requested')
        other = await pg.evaluate(f"P.D().vehicles.find(v=>v.seats>=20 && v.id!=='{cv}' && v.status!=='garage').id")
        await modal_fill(pg, {'v': other}); await modal_ok(pg)
        check('free vehicle approved ' + W, await pg.evaluate("P.D().workTickets.find(t=>t.id==='WTX2').status") == 'Approved')

        # 8f. county seasonal ticket: unpaid vehicle recorded as paid
        cv2 = await pg.evaluate("P.D().vehicles.find(v=>FL.countyTicket(v,P.today(),5).k!=='ok').id")
        await go(pg, 'compliance', 600); await pg.evaluate(f"(()=>{{const e=document.getElementById('main').appendChild(document.createElement('button')); e.dataset.act='renewDoc'; e.dataset.id='{cv2}:county'; e.click();}})()"); await pg.wait_for_timeout(350)
        check('county ticket shows the seat-band rate ' + W, 'KES' in await pg.locator('#modal').inner_text())
        await modal_fill(pg, {'ref': 'NCC-SP-777001'}); await modal_ok(pg)
        check('county ticket recorded ' + W, await pg.evaluate(f"FL.countyTicket(P.veh('{cv2}'),P.today(),5).k") == 'ok')
        check('statement levy uses the seat band ' + W, await pg.evaluate("(()=>{const v=P.D().vehicles.find(x=>x.seats===14); const l=P.D().settings.levies.find(x=>x.basis==='band'); return FL.levyAmount(l,v,20,31,31,0)})()") == 3650)
        fid2 = await pg.evaluate("P.D().fines.find(f=>f.type==='Accident').id")
        await go(pg, 'fines', 600); await click_act(pg, 'crashReport', fid2)
        check('crash report carries insurer evidence ' + W, 'Licensed seats' in await pg.locator('#modal').inner_text() and 'Speed alerts that day' in await pg.locator('#modal').inner_text())
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)

        # 9. layout: no sideways scroll, tap targets, on every screen
        routes = ['overview', 'collections', 'map', 'vehicles', 'vehicle/V01', 'crew', 'crew?tab=payroll', 'crew?tab=hours', 'crew/C001', 'maintenance?tab=inspections', 'reports?tab=drivers', 'reports?tab=ntsa', 'worktickets', 'workticket/WT1', 'compliance', 'trips', 'trips?tab=routes', 'fuel', 'maintenance', 'maintenance?tab=jobs', 'fines', 'statements', 'owners', 'reports', 'reports?tab=cost', 'settings', 'owner/M02']
        bad = []; small = []
        for r in routes:
            await go(pg, r, 500)
            ov = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            if ov > 0: bad.append(f'{r}:{ov}')
            if width <= 500:
                s = await pg.evaluate("""[...document.querySelectorAll('#main .btn, #main select, #main input, .topbar .icon-btn, .topbar select')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim().slice(0,20)||e.name||e.tagName, Math.round(r.height), Math.round(r.width)]}).filter(x=>x[1]<34||x[2]<34)""")
                if s: small.append(f'{r}:{s[:3]}')
        check('no sideways scroll on any screen ' + W, not bad, str(bad))
        if width <= 500:
            check('tap targets at least 34 px ' + W, not small, str(small[:4]))
            await pg.locator('#menuBtn').click(); await pg.wait_for_timeout(300)
            check('phone menu opens ' + W, await pg.evaluate("document.body.classList.contains('nav-open')"))
            await pg.locator('#nav a[data-route="fuel"]').click(); await pg.wait_for_timeout(500)
            check('phone menu navigates and closes ' + W, await pg.evaluate("P.parseHash().name") == 'fuel' and not await pg.evaluate("document.body.classList.contains('nav-open')"))

        # 10. dark mode toggle and reset
        await pg.locator('#themeBtn').click() if width > 900 else await pg.evaluate("document.getElementById('themeBtn').click()")
        check('dark mode toggles ' + W, await pg.evaluate("document.documentElement.dataset.theme") == 'dark')
        await pg.evaluate("document.getElementById('themeBtn').click()")
        await pg.evaluate("document.getElementById('resetBtn').click()"); await pg.wait_for_timeout(300); await modal_ok(pg)
        check('reset restores sample data ' + W, await pg.evaluate("P.D().statements.length") == 9)

        # 11. accessibility (axe) on the main screens
        if width == 1440:
            axe = open(AXE).read()
            viol = {}
            for r in ['crew?tab=hours', 'fines', 'overview', 'collections', 'vehicles', 'vehicle/V01', 'compliance', 'fuel', 'maintenance', 'statements', 'statement/ST-202611-M01', 'reports', 'settings', 'owner/M01', 'map']:
                await go(pg, r, 700)
                await pg.evaluate("(document.getElementById('toasts')||{remove(){}}).remove()"); await pg.evaluate(axe)
                v = await pg.evaluate("axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa']}, rules:{'region':{enabled:false}}}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+':'+v.nodes[0].target.join(' ')))")
                if v: viol[r] = v
            check('axe WCAG 2 A/AA: no violations', not viol, json.dumps(viol)[:1500])
        check('no script errors ' + W, not errs, str(errs[:3]))
        await b.close()

async def main():
    for w in [int(x) for x in (sys.argv[1:] or ['1440', '1366', '390'])]:
        await run(w)
    f = [r for r in results if not r[1]]
    print(f'\nPentarch Fleet flows: {len(results) - len(f)} passed, {len(f)} failed')
    sys.exit(1 if f else 0)
asyncio.run(main())
