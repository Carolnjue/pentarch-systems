import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    w, role, route, out = int(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]; app = sys.argv[5] if len(sys.argv) > 5 else 'charge'
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844})
        await pg.goto(f'http://localhost:8765/{app}/index.html'); await pg.evaluate(f"localStorage.setItem('pentarch-{app}:role','{role}')")
        await pg.goto(f'http://localhost:8765/{app}/index.html#/' + route); await pg.reload(); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=out, full_page=True); await b.close()
asyncio.run(main())
