# Audits screens that need a click to reach (tabs, booking steps, other samples): sideways scroll and axe WCAG 2.1 AA at 390, 1366, 1440.
# Usage: python3 audit_states.py <slug> '<name>|<js that sets the state>' ...   (serve demos/ on http://localhost:8765 first)
import asyncio, sys, os, json
from playwright.async_api import async_playwright
SLUG = sys.argv[1]; STATES = [a.split('|', 1) for a in sys.argv[2:]]
AXE = next(p for p in ['/home/claude/work/axe/axe.min.js', '/home/claude/work/fonts/node_modules/axe-core/axe.min.js'] if os.path.exists(p))
async def main():
    issues = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(390, 844), (1366, 768), (1440, 900)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            await pg.goto(f'http://localhost:8765/{SLUG}/?notour'); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(600)
            for name, js in STATES:
                await pg.evaluate(js); await pg.wait_for_timeout(500)
                sw = await pg.evaluate('document.documentElement.scrollWidth')
                await pg.add_script_tag(path=AXE)
                r = await pg.evaluate("axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa']}}).then(r => r.violations.map(v => [v.id, v.nodes.length, v.nodes.slice(0,2).map(n => n.target.join(' '))]))")
                bad = ([['sideways', sw]] if sw > w + 1 else []) + r
                if bad: issues[f'{w} {name}'] = bad
            await pg.close()
        await b.close()
    print(json.dumps(issues, indent=1)); print(f'{SLUG}: {len(STATES)} states x 3 widths, {len(issues)} with issues')
asyncio.run(main())
