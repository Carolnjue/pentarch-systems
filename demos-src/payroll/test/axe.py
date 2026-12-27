# axe-core accessibility pass (WCAG 2.1 A/AA) over every route. Args: base_url storage_key routes_csv [width]
import sys, json, re
from playwright.sync_api import sync_playwright
AXE = open('/home/claude/work/axe/axe.min.js').read()
base, key, routes = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
widths = [int(x) for x in (sys.argv[4].split(',') if len(sys.argv) > 4 else ['1440', '390'])]
total = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in widths:
        pg = b.new_page(viewport={'width': w, 'height': 900})
        pg.goto(base); pg.evaluate(f"localStorage.clear(); localStorage.setItem('{key}-tour','1')"); pg.reload(); pg.wait_for_timeout(900)
        for r in routes:
            route, _, tab = r.partition('@')
            pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_timeout(350)
            if tab: pg.get_by_role('tab', name=re.compile('^' + re.escape(tab) + r'\s*\d*$')).click(); pg.wait_for_timeout(250)
            pg.add_script_tag(content=AXE) if not pg.evaluate('!!window.axe') else None
            res = pg.evaluate("axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }).then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0,3).map(x => x.target.join(' ')) })))")
            total += len(res)
            print(f"{w} {r or 'overview':22s} {'ok' if not res else json.dumps(res)[:600]}")
        pg.close()
    b.close()
print(f'axe: {total} violations')
