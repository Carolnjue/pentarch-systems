import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/pentarch-systems/demos/logistics/shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1440,'height':900}); pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append((e.stack or str(e))[:300]))
        await pg.goto('http://localhost:8765/logistics/index.html#/settings'); await pg.evaluate("localStorage.clear();localStorage.setItem('pentarch-courier-v3-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("PC.DB.data.settings.traffic=false; PC.DB.data.settings.autoAssignSec=0")
        # route planner
        await pg.evaluate("location.hash='#/routes'"); await pg.wait_for_timeout(800); await pg.click('#rpDemo'); await pg.wait_for_timeout(2500)
        print('saving', await pg.evaluate("document.querySelectorAll('.kpi .v')[3].innerText"), 'held', await pg.evaluate("PC.rider('R-09').hold"))
        await pg.screenshot(path=f'{OUT}/route-optimised-1440.png', full_page=True)
        await pg.click('#rpShow [data-s=booked]'); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/route-as-booked-1440.png')
        await pg.click('#rpApply'); await pg.wait_for_timeout(600); await pg.click('#rpGo'); await pg.wait_for_timeout(2500)
        order = await pg.evaluate("PC.rider('R-09').jobs.filter(j=>j.type==='deliver').map(j=>PC.parcel(j.parcelId).to).join('>')"); print('order', order, 'moving', await pg.evaluate("!!PC.tripOf('R-09')"))
        await pg.evaluate("location.hash='#/rider/R-09'"); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/rider-stop-numbers-1440.png')
        # zones & surge
        await pg.evaluate("location.hash='#/zones'"); await pg.wait_for_timeout(800); await pg.check('#zRain'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/zones-surge-1440.png', full_page=True)
        await pg.click('#zSave'); await pg.wait_for_timeout(300)
        q = await pg.evaluate("JSON.stringify(PC.quote({from:'westlands',to:'embakasi',parcel:{weightKg:3},service:'sameday'}).lines.find(l=>l.key==='surge'))"); print('surge line', q)
        await pg.evaluate("location.hash='#/book'"); await pg.wait_for_timeout(600); await pg.select_option('[name=rArea]','embakasi'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{OUT}/booking-surge-1440.png')
        # batch pickup: 3 bulk parcels -> one rider
        await pg.evaluate("PC.DB.data.settings.autoAssignSec=1"); 
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/book'"); await pg.wait_for_timeout(600); await pg.click('#mbCheck'); await pg.click('#mbGo'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(6000)
        print('batch riders', await pg.evaluate("[...new Set(PC.DB.data.parcels.filter(p=>p.events[0].note.includes('Business portal (bulk)')).map(p=>p.pickupRiderId))].join(',')"))
        await pg.evaluate("location.hash='#/merchant/AC-ZURI/api'"); await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}/merchant-api-1440.png', full_page=True)
        print('errors', errs); await b.close()
asyncio.run(main())
