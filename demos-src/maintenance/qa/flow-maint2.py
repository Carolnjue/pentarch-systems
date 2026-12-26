import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/pentarch-systems/demos/maintenance/shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1440,'height':900}); pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append((e.stack or str(e))[:300]))
        await pg.goto('http://localhost:8765/maintenance/index.html#/settings'); await pg.evaluate("localStorage.clear();localStorage.setItem('pentarch-maintain-v2-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("location.hash='#/assets'"); await pg.wait_for_timeout(900); await pg.screenshot(path=f'{OUT}/assets-hierarchy-1440.png')
        await pg.evaluate("PM.openAsset('A-SYS-COOL')"); await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}/asset-system-rollup-1440.png'); await pg.keyboard.press('Escape')
        # IoT PM trigger
        await pg.evaluate("PM.DB.data.settings.feedHoursPerTick=6"); n0 = await pg.evaluate("PM.DB.data.workOrders.filter(w=>w.planId&&w.assetId==='A-CMP-001'&&PM.isActiveWork(w)).length")
        await pg.evaluate("location.hash='#/feeds'"); await pg.wait_for_timeout(500)
        await pg.evaluate("PM.injectFault('A-CMP-001','temp')")
        for i in range(12):
            await pg.wait_for_timeout(5000)
            pmw = await pg.evaluate("PM.DB.data.workOrders.filter(w=>w.planId&&w.assetId==='A-CMP-001'&&PM.isActiveWork(w)).length")
            cond = await pg.evaluate("PM.DB.data.workOrders.filter(w=>w.sensorKey==='temp').length")
            if pmw > n0 and cond: break
        print('IoT PM raised:', pmw > n0, 'condition WO:', cond)
        await pg.screenshot(path=f'{OUT}/feeds-iot-1440.png')
        await pg.evaluate("PM.DB.data.settings.feedHoursPerTick=0")
        wid = await pg.evaluate("PM.DB.data.workOrders.find(w=>w.planId&&w.assetId==='A-CMP-001'&&PM.isActiveWork(w)).id")
        tech = await pg.evaluate(f"PM.wo('{wid}').assignees[0]")
        await pg.evaluate("PM.openAsset('A-CMP-001')"); await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}/asset-sensors-1440.png'); await pg.keyboard.press('Escape')
        # offline technician
        await pg.evaluate(f"location.hash='#/tech/{tech}'"); await pg.wait_for_timeout(900)
        await pg.check('#tOff'); await pg.wait_for_timeout(300)
        await pg.locator(f'[data-w="{wid}"][data-a=arrive]').click(); await pg.click('#tagDemo'); await pg.click('.modal footer .btn.primary'); await pg.wait_for_timeout(300)
        await pg.locator(f'[data-w="{wid}"][data-a=start]').click(); await pg.wait_for_timeout(300)
        await pg.locator(f'[data-w="{wid}"][data-a=proc]').click(); await pg.wait_for_timeout(300)
        steps = await pg.evaluate(f"PM.vWO(PM.wo('{wid}')).checklist.map(c=>[!!c.photo,!!c.reading])")
        for i,(ph,rd) in enumerate(steps):
            if ph: await pg.click(f'[data-phs="{i}"]'); await pg.wait_for_timeout(250)
            if rd: await pg.fill(f'[data-rd="{i}"]', '1.1'); await pg.locator(f'[data-rd="{i}"]').dispatch_event('change'); await pg.wait_for_timeout(250)
            if not ph and not rd: await pg.check(f'[data-ck="{i}"]'); await pg.wait_for_timeout(250)
        await pg.screenshot(path=f'{OUT}/tech-offline-procedure-1440.png')
        await pg.click('[data-done]'); await pg.wait_for_timeout(300); await pg.click('.modal footer .btn.primary'); await pg.wait_for_timeout(400)
        print('offline: outbox', await pg.evaluate("PM.outbox().length"), 'desk status', await pg.evaluate(f"PM.wo('{wid}').status"), 'phone status', await pg.evaluate(f"PM.vWO(PM.wo('{wid}')).status"))
        await pg.screenshot(path=f'{OUT}/tech-offline-queued-1440.png')
        await pg.uncheck('#tOff'); await pg.wait_for_timeout(600)
        print('synced: outbox', await pg.evaluate("PM.outbox().length"), 'desk', await pg.evaluate(f"(()=>{{const w=PM.wo('{wid}');return [w.status, w.events.filter(e=>e.offline).length, w.checklist.filter(c=>c.src).length, w.checklist.filter(c=>c.value!=null).map(c=>c.value).join('/')]}})()"))
        print('follow-up', await pg.evaluate("PM.DB.data.workOrders.filter(w=>/Out-of-range/.test(w.title)).length"))
        await pg.evaluate("location.hash='#/work'"); await pg.wait_for_timeout(500); await pg.evaluate(f"PM.openWO('{wid}')"); await pg.wait_for_timeout(700)
        await pg.screenshot(path=f'{OUT}/work-order-offline-synced-1440.png'); await pg.locator('.drawer-body').evaluate("e=>e.scrollTop=e.scrollHeight"); await pg.wait_for_timeout(200)
        await pg.locator('.drawer .section:has(h4:has-text("Procedure"))').scroll_into_view_if_needed(); await pg.screenshot(path=f'{OUT}/work-order-procedure-photos-1440.png'); await pg.keyboard.press('Escape')
        # service worker offline reload
        await pg.wait_for_timeout(1500); ctrl = await pg.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active)")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await ctx.set_offline(True); await pg.goto('http://localhost:8765/maintenance/index.html#/tech/T-03'); await pg.wait_for_timeout(2000)
        ok = await pg.evaluate("!!document.querySelector('.phone .ph-top')"); print('SW active', ctrl, 'loads offline', ok)
        await pg.screenshot(path=f'{OUT}/tech-loads-offline-1440.png'); await ctx.set_offline(False)
        print('errors', errs); await b.close()
asyncio.run(main())
