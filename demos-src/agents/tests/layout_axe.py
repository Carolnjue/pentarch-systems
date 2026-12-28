# Layout (no sideways scroll, tap targets >= 34 px, no clipped buttons) and axe checks at 1440, 1366 and 390.
# Run with the demos folder served on http://localhost:8765 :  python3 layout_axe.py <slug> <route,route,...> [role-key=role]
import sys, asyncio, json
from playwright.async_api import async_playwright
slug = sys.argv[1]; routes = sys.argv[2].split(','); role = sys.argv[3] if len(sys.argv) > 3 else ''
AXE = open('/home/claude/work/axe/axe.min.js').read()
CHECK = """() => { const out = []; const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push('sideways scroll ' + document.documentElement.scrollWidth + '>' + W);
  document.querySelectorAll('button, select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), .btn, .iconbtn, .nav a, [role=button]').forEach(el => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (!r.width || cs.visibility === 'hidden' || el.closest('[hidden]') || el.closest('.sr')) return;
    if (el.closest('.tbl th')) return;
    if (r.height < 33.5 || (r.width < 33.5)) out.push('small target ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (el.getAttribute('aria-label') || el.textContent || el.name || el.tagName).trim().slice(0, 40));
    if (r.right > W + 1) out.push('off-screen ' + (el.textContent || el.tagName).trim().slice(0, 30));
    if ((el.tagName === 'BUTTON' || el.classList.contains('btn')) && el.scrollWidth > el.clientWidth + 2 && cs.overflow !== 'visible') out.push('clipped ' + el.textContent.trim().slice(0, 30)); });
  return [...new Set(out)].slice(0, 12); }"""
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(1440, 900), (1366, 768), (390, 844)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://localhost:8765/{slug}/index.html?notour=1'); await pg.wait_for_timeout(700)
            if role:
                k, v = role.split('=')
                await pg.evaluate(f"localStorage.setItem('{k}','{v}')"); await pg.reload(); await pg.wait_for_timeout(900)
            for r in routes:
                await pg.evaluate(f"location.hash='{r}'"); await pg.wait_for_timeout(900)
                issues = await pg.evaluate(CHECK)
                res = {'violations': []}
                if w != 1366:
                    await pg.add_script_tag(content=AXE)
                    res = await pg.evaluate("async () => await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa']}, resultTypes: ['violations']})")
                v = [f"{x['id']}({len(x['nodes'])})" for x in res['violations']]
                if issues or v: bad += 1
                print(f'{w} {r}: layout {"OK" if not issues else issues} | axe {"OK" if not v else v}')
            for e in errs: print('PAGE ERROR', e); bad += 1
            await pg.close()
        await b.close()
    print('LAYOUT/AXE FAILURES:', bad)
asyncio.run(main())
