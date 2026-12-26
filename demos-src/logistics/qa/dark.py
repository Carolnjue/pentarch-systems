import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1440,'height':900})
        for slug, key, route, out in [('logistics','pentarch-courier-v1','dispatch','/home/claude/pentarch-systems/demos/logistics/shots/dispatch-dark-1440.png'),('maintenance','pentarch-maintain-v1','overview','/home/claude/pentarch-systems/demos/maintenance/shots/overview-dark-1440.png')]:
            await pg.goto(f'http://localhost:8765/{slug}/index.html#/{route}')
            await pg.evaluate(f"localStorage.setItem('{key}-tour','1');localStorage.setItem('{key}-theme','dark')"); await pg.reload(); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=out)
        await b.close()
asyncio.run(main())
