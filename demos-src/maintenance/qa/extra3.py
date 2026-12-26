import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/pentarch-systems/demos/maintenance/shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1440,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/maintenance/index.html#/calibration'); await pg.evaluate("localStorage.setItem('pentarch-maintain-v3-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click('[data-rec="A-TT-101"]'); await pg.wait_for_timeout(400); await pg.click('#cFill'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{OUT}/calibration-budget-1440.png', full_page=True); await pg.keyboard.press('Escape')
        await pg.click('#cTabs [data-t=standards]'); await pg.wait_for_timeout(400); await pg.locator('#cT tbody tr').first.click(); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/reverse-traceability-1440.png'); await pg.keyboard.press('Escape')
        html = await pg.evaluate("PM.calLabelsHtml(PM.DB.data.assets.filter(a=>a.cal))")
        cp = await b.new_page(viewport={'width':900,'height':900}); await cp.goto('http://localhost:8765/maintenance/index.html#/report/x'); await cp.set_content(f'<html><head><base href="http://localhost:8765/maintenance/"><link rel="stylesheet" href="css/print.css"></head><body style="background:#fff">{html}</body></html>'); await cp.wait_for_timeout(500); await cp.screenshot(path=f'{OUT}/calibration-labels.png', full_page=True)
        cert = await pg.evaluate("PM.certHtml(PM.DB.data.calRecords.find(r=>r.assetId==='A-TT-101'))"); await cp.set_content(f'<html><head><base href="http://localhost:8765/maintenance/"><link rel="stylesheet" href="css/print.css"></head><body>{cert}</body></html>'); await cp.wait_for_timeout(400); await cp.screenshot(path=f'{OUT}/calibration-certificate-tt101.png', full_page=True); await cp.close()
        w = await pg.evaluate("PM.DB.data.workOrders.find(w=>PM.isActiveWork(w)&&w.type==='corrective').id")
        await pg.evaluate(f"location.hash='#/work'"); await pg.wait_for_timeout(500); await pg.evaluate(f"PM.openWO('{w}')"); await pg.wait_for_timeout(500)
        await pg.fill('#woCm','Please check the cooling fan too while you are there'); await pg.click('.drawer [data-a=comment]'); await pg.wait_for_timeout(600)
        await pg.locator('.drawer .section:has(h4:has-text("Comments"))').scroll_into_view_if_needed(); await pg.screenshot(path=f'{OUT}/work-order-comments-1440.png')
        print('errors', errs); await b.close()
asyncio.run(main())
