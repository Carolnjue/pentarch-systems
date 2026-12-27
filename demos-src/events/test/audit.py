# Layout and accessibility audit for one Pentarch demo: sideways scroll, tap targets under 34 px at phone width,
# clipped text, and an axe-core WCAG 2.1 AA pass, on every route at 390, 1366 and 1440 wide.
# Usage: python3 audit.py <slug> route,route,... [--modals]   (serve demos/ on http://localhost:8765 first)
import asyncio, sys, json, os, re
from playwright.async_api import async_playwright
SLUG = sys.argv[1]; ROUTES = sys.argv[2].split(',')
AXE = next(p for p in ['/home/claude/work/axe/axe.min.js', '/home/claude/work/fonts/node_modules/axe-core/axe.min.js'] if os.path.exists(p))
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
IGNORE_AXE = {'region'}
async def main():
    out = {}; total = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in [(390, 844), (1366, 768), (1440, 900)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            await pg.goto(f'http://localhost:8765/{SLUG}/?notour'); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)
            for r in ROUTES:
                await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(300)
                issues = await pg.evaluate(CHECK)
                if w != 390: issues = [i for i in issues if i['k'] not in ('tap-target',)]
                issues = [i for i in issues if i['k'] not in ('text-ellipsis',) and not re.match(r'^\w+\.sr\b', i.get('s', ''))]
                await pg.add_script_tag(path=AXE)
                ax = await pg.evaluate("""async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }); return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 3).map(n => n.target.join(' ')) })); }""")
                ax = [a for a in ax if a['id'] not in IGNORE_AXE]
                if issues or ax: out[f'{w} #{r}'] = {'layout': issues[:8], 'axe': ax}; total += len(issues) + len(ax)
            await pg.close()
        await b.close()
    print(json.dumps(out, indent=1)[:12000]); print(f'{SLUG}: {len(ROUTES)} routes x 3 widths, {total} issues')
    sys.exit(1 if total else 0)
asyncio.run(main())
