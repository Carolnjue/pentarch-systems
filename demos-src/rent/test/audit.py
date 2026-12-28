# Layout and accessibility audit for one product: sideways scroll, tap targets under 34 px, cut-off text (390, 1366, 1440)
# plus axe-core (WCAG 2.1 AA) on every route at 1440. Usage: audit.py <slug> <routes-js> [--axe]
import asyncio, sys, json
from playwright.async_api import async_playwright
slug, routes_js = sys.argv[1], sys.argv[2]; do_axe = '--axe' in sys.argv
AXE = open('/home/claude/work/axe/axe.min.js').read()
CHECK = r"""() => {
  const out = []; const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return null; if (el.closest('[aria-hidden=true], .tour-card, .toasts, .sr-only')) return null; return r; };
  const name = (el) => { const t = (el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').trim().replace(/\s+/g, ' ').slice(0, 50); return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${t}"`; };
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push({ k: 'page-scrolls-sideways', w: document.documentElement.scrollWidth });
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], summary')) {
    const r = vis(el); if (!r) continue;
    if (el.tagName === 'A' && !el.matches('.btn, .smart, [class]') && getComputedStyle(el).display === 'inline') continue; // links inside running text
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li, td, dd, .small, .note, span')) continue;
    let h = r.height, w = r.width; const lab = el.closest('label'); if (lab && (el.type === 'checkbox' || el.type === 'radio' || el.type === 'file')) { const lr = lab.getBoundingClientRect(); h = Math.max(h, lr.height); w = Math.max(w, lr.width); }
    if (el.type === 'file' && getComputedStyle(el).display === 'none') continue;
    if (Math.min(h, w) < 33.5) out.push({ k: 'tap-target', s: name(el), h: Math.round(h), w: Math.round(w) });
    if (r.right > W + 1 || r.left < -1) out.push({ k: 'off-screen', s: name(el), l: Math.round(r.left), r: Math.round(r.right) });
  }
  const cv = document.createElement('canvas').getContext('2d');
  for (const el of document.querySelectorAll('select, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]):not([type=date]):not([type=color]):not([type=range])')) {
    const r = vis(el); if (!r) continue; const cs = getComputedStyle(el); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text = el.tagName === 'SELECT' ? (el.selectedOptions[0]?.text || '') : el.value; if (!text) continue;
    const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (el.tagName === 'SELECT' ? 18 : 0);
    if (cv.measureText(text).width > avail + 1) out.push({ k: el.tagName === 'SELECT' ? 'select-text-cut-off' : (el.disabled || el.readOnly ? 'input-text-cut-off' : 'input-long-value'), s: name(el), tw: Math.round(cv.measureText(text).width), avail: Math.round(avail) });
  }
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'svg', 'path', 'SVG', 'OPTION', 'INPUT', 'SELECT', 'TEXTAREA', 'CANVAS', 'IMG'].includes(el.tagName) || el.closest('svg')) continue;
    const cs = getComputedStyle(el); if (cs.display === 'inline' || cs.display === 'contents') continue;
    const r = vis(el); if (!r) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const ox = cs.overflowX;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      if (ox === 'auto' || ox === 'scroll') { if (W < 600 && !el.matches('.modal-body, .paper, .print-wrap, pre, .kanban, .kan, .board, .pipeline')) out.push({ k: 'box-scrolls-sideways', s: name(el), sw: el.scrollWidth, cw: el.clientWidth }); }
      else if (hasText || el.matches('button, .btn, .badge, td, th, dd, dt, .chip, .stat, .kc-t')) out.push({ k: ox === 'visible' ? 'text-spills' : 'text-cut-off', s: name(el), sw: el.scrollWidth, cw: el.clientWidth });
    }
    if (hasText && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push({ k: 'text-ellipsis', s: name(el) });
    if (hasText && (cs.overflowY === 'hidden' || cs.webkitLineClamp !== 'none') && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0) out.push({ k: 'text-cut-off-v', s: name(el), sh: el.scrollHeight, ch: el.clientHeight });
  }
  const seen = new Set(); return out.filter((o) => { const k = o.k + o.s; if (seen.has(k)) return false; seen.add(k); return true; });
}"""
async def main():
    total = 0; axe_total = 0; seen = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(390, 844), (1366, 768), (1440, 900)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            await pg.goto(f'http://localhost:8790/{slug}/index.html?notour'); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
            routes = await pg.evaluate(routes_js)
            for role, rs in routes.items():
                if role != '-': await pg.select_option('.role-sel', role); await pg.wait_for_timeout(300)
                for r in rs:
                    await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(350)
                    res = await pg.evaluate(CHECK)
                    for o in res:
                        k = (o['k'], o.get('s', '')[:60]); total += 1
                        if k not in seen: seen[k] = f'{w} /{r}'; print(w, r, json.dumps(o)[:220])
                    if do_axe and w == 1440:
                        await pg.add_script_tag(content=AXE) if not await pg.evaluate('!!window.axe') else None
                        v = await pg.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa']}).then(r => r.violations.map(v => ({id: v.id, n: v.nodes.length, t: v.nodes[0].target.join(' ')})))")
                        for x in v: axe_total += x['n']; print('AXE', r, x)
            await pg.close()
        await b.close()
    print('LAYOUT ISSUES', total, 'AXE NODES', axe_total)
    sys.exit(1 if total or axe_total else 0)
asyncio.run(main())
