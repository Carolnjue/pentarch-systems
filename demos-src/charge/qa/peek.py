"""Screenshot helper: python3 peek.py <width> <route> <out.png> [full]"""
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    w, route, out = int(sys.argv[1]), sys.argv[2], sys.argv[3]; full = len(sys.argv) > 4
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844})
        await pg.goto('http://localhost:8765/charge/index.html#/' + route); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=out, full_page=full); await b.close()
asyncio.run(main())
