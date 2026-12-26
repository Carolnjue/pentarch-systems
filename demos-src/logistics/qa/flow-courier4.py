import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/pentarch-systems/demos/logistics/shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1440,'height':900}); pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append((e.stack or str(e))[:300]))
        await pg.goto('http://localhost:8765/logistics/index.html#/settings'); await pg.evaluate("localStorage.clear();localStorage.setItem('pentarch-courier-v3-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("PC.DB.data.settings.traffic=false; PC.DB.data.settings.autoAssignSec=0; PC.DB.data.settings.speed=20")
        pid = await pg.evaluate("(()=>{const p=PC.DB.data.parcels.find(x=>PC.needsPickup(x)&&!x.cod.amount)||PC.DB.data.parcels.find(x=>PC.needsPickup(x)); PC.assign(p.id,'R-01','pickup'); return p.id})()")
        await pg.evaluate("location.hash='#/rider/R-01'"); await pg.wait_for_timeout(1000)
        await pg.wait_for_selector('[data-a=scan]', timeout=120000)
        await pg.check('#rOff'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=scan]'); await pg.click('#scanDemo'); await pg.click('.modal footer .btn.primary'); await pg.wait_for_timeout(500)
        t_scan = await pg.evaluate("Date.now()")
        print('offline pickup: queue', await pg.evaluate("PC.outbox().length"), 'desk status', await pg.evaluate(f"PC.parcel('{pid}').status"))
        await pg.screenshot(path=f'{OUT}/rider-offline-saved-1440.png')
        await pg.wait_for_timeout(4000)
        await pg.uncheck('#rOff'); await pg.wait_for_timeout(800)
        ev = await pg.evaluate(f"(()=>{{const e=PC.parcel('{pid}').events.find(x=>x.s==='picked'); return [PC.parcel('{pid}').status, !!e.offline, e.offline-e.t]}})()")
        print('after sync', ev, 'queue', await pg.evaluate("PC.outbox().length"))
        # offline delivery with proof
        did = await pg.evaluate("(()=>{const r=PC.rider('R-01'); r.auto=false; const p=PC.DB.data.parcels.find(x=>x.ready&&!x.deliveryRiderId&&!PC.isUp(x.to)&&x.cod.amount); r.jobs=[{type:'deliver',parcelId:p.id,loaded:true}]; r.waiting={type:'drop',parcelId:p.id}; PC.event(p,'out','Out for delivery with Brian Otieno',null); p.deliveryRiderId=r.id; PC.DB.save(); PC.render(); return p.id})()")
        await pg.wait_for_timeout(800); await pg.check('#rOff'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=pod]'); await pg.wait_for_timeout(300)
        otp = await pg.evaluate(f"PC.parcel('{did}').otp"); await pg.fill('#otpIn', otp); await pg.click('#otpGo'); await pg.wait_for_timeout(300)
        await pg.click('#phDemo'); await pg.wait_for_timeout(700)
        print('M-Pesa disabled offline', await pg.locator('#codMp').is_disabled())
        await pg.click('#codCash'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/rider-offline-pod-1440.png')
        await pg.click('#podDone'); await pg.wait_for_timeout(500)
        print('offline delivery: queue', await pg.evaluate("PC.outbox().length"), 'desk', await pg.evaluate(f"PC.parcel('{did}').status"))
        await pg.screenshot(path=f'{OUT}/rider-offline-queue-1440.png')
        await pg.wait_for_timeout(3000); await pg.uncheck('#rOff'); await pg.wait_for_timeout(800)
        print('after sync', await pg.evaluate(f"(()=>{{const p=PC.parcel('{did}');return [p.status, !!p.pod.photo, p.pod.otpOk, p.cod.method, !!p.pod.offlineSync, p.events.filter(e=>e.offline).length]}})()"))
        await pg.evaluate("location.hash='#/parcels'"); await pg.wait_for_timeout(500); await pg.evaluate(f"PC.openParcel('{did}')"); await pg.wait_for_timeout(600)
        await pg.locator('.drawer .section:has(h4:has-text("Scan history"))').scroll_into_view_if_needed(); await pg.screenshot(path=f'{OUT}/parcel-offline-synced-1440.png')
        print('errors', errs); await b.close()
asyncio.run(main())
