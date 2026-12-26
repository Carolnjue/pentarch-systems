import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1440,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/logistics/index.html#/branches'); await pg.evaluate("localStorage.setItem('pentarch-courier-v3-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("""(()=>{ document.querySelector('#main').innerHTML='<div class="map" id="xm" style="height:820px"></div>'; const m=PC.makeMap(document.getElementById('xm'),{fleet:false,hubs:true,zoom:12}); const pairs=[['karen','rongai','#d9480f'],['westlands','embakasi','#1d5fa8'],['ruaka','kitengela','#18794e'],['kasarani','karen','#6941a6'],['lavington','donholm','#a35200'],['gigiri','southb','#c4320a']]; pairs.forEach(([a,b,c])=>{ const r=PC.eng.roadRoute(a,b,'bike'); L.polyline(r.coords,{color:c,weight:4}).bindTooltip(a+' → '+b+' '+r.km.toFixed(1)+' km').addTo(m.layer.route); }); window.__info=pairs.map(([a,b])=>{const r=PC.eng.roadRoute(a,b,'bike'); return a+'>'+b+' '+r.km.toFixed(1)+'km '+Math.round(r.minutes)+'min '+r.source+' keys:'+r.keys.length}); })()""")
        await pg.wait_for_timeout(2500); print(await pg.evaluate("window.__info"))
        await pg.screenshot(path='/home/claude/pentarch-systems/demos/logistics/shots/cross-zone-routes-1440.png'); print(errs); await b.close()
asyncio.run(main())
