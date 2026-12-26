import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/pentarch-systems/demos/logistics/shots'; DL='/home/claude/qa-cm/dl'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1440,'height':900}, accept_downloads=True); pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append((e.stack or str(e))[:300]))
        await pg.goto('http://localhost:8765/logistics/index.html#/settings'); await pg.evaluate("localStorage.clear();localStorage.setItem('pentarch-courier-v2-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("PC.DB.data.settings.traffic=false; PC.DB.data.settings.autoAssignSec=0")
        # rider pay
        await pg.evaluate("location.hash='#/pay'"); await pg.wait_for_timeout(1000); await pg.screenshot(path=f'{OUT}/rider-pay-1440.png')
        print('due rows', await pg.evaluate("PC.DB.data.riders.map(r=>PC.unpaid(r.id).reduce((s,x)=>s+x.amount,0)).join(',')"))
        rid = await pg.evaluate("PC.DB.data.riders.find(r=>PC.unpaid(r.id).length&&PC.cashShort(r.id)).id")
        await pg.click(f'[data-pay="{rid}"]'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/rider-pay-mpesa-1440.png')
        await pg.click('.modal footer .btn.primary'); await pg.wait_for_timeout(500)
        print('after pay', await pg.evaluate(f"[PC.unpaid('{rid}').length, PC.cashShort('{rid}'), PC.DB.data.riderPayouts[0].net, PC.DB.data.riderPayouts[0].deductions]"))
        await pg.click('#pyT [data-t=history]'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{OUT}/rider-payouts-1440.png')
        async with pg.expect_download() as d1: await pg.click('#pyX')
        dl = await d1.value; await dl.save_as(f'{DL}/{dl.suggested_filename}')
        # rider wallet
        await pg.evaluate(f"location.hash='#/rider/{rid}'"); await pg.wait_for_timeout(900); await pg.click('[data-tab=wallet]'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{OUT}/rider-earnings-1440.png')
        # rating
        wb = await pg.evaluate("PC.DB.data.parcels.find(p=>p.status==='delivered'&&!p.rating&&PC.isToday(p.deliveredAt)).waybill")
        await pg.evaluate(f"location.hash='#/track/{wb}'"); await pg.wait_for_timeout(1500)
        await pg.click('#ratePick [data-s="5"]'); await pg.click('#rateTags [data-t="Called ahead"]'); await pg.fill('#rateTxt','Rider called ahead and was polite'); await pg.screenshot(path=f'{OUT}/tracking-rate-1440.png', full_page=True)
        await pg.click('#rateGo'); await pg.wait_for_timeout(500)
        print('rated', await pg.evaluate(f"JSON.stringify(PC.DB.data.parcels.find(p=>p.waybill==='{wb}').rating)"))
        # merchant
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/home'"); await pg.wait_for_timeout(900); await pg.screenshot(path=f'{OUT}/merchant-home-1440.png', full_page=True)
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/book'"); await pg.wait_for_timeout(700)
        await pg.click('#mbCheck'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}/merchant-bulk-1440.png', full_page=True)
        n0 = await pg.evaluate("PC.DB.data.parcels.length"); await pg.click('#mbGo'); await pg.wait_for_timeout(400); print('bulk booked', await pg.evaluate("PC.DB.data.parcels.length") - n0)
        await pg.keyboard.press('Escape')
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/cod'"); await pg.wait_for_timeout(800); await pg.screenshot(path=f'{OUT}/merchant-cod-statement-1440.png', full_page=True)
        async with pg.expect_download() as d2: await pg.click('#mcX')
        dl = await d2.value; await dl.save_as(f'{DL}/{dl.suggested_filename}')
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/parcels'"); await pg.wait_for_timeout(800); await pg.screenshot(path=f'{OUT}/merchant-parcels-1440.png')
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/invoices'"); await pg.wait_for_timeout(800); await pg.screenshot(path=f'{OUT}/merchant-invoices-1440.png')
        print('errors', errs); await b.close()
asyncio.run(main())
