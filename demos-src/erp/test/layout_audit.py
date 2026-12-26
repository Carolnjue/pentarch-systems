# Layout audit at phone (390×844) and office laptop (1366×768): page scrolls sideways, tap targets under 34 px,
# text cut off (clipped or ellipsis) and text spilling out of its box. Usage: layout_audit.py [app ...] [--w 390,1366]
import asyncio, sys, json
from playwright.async_api import async_playwright
SIZES = {390: (390, 844), 1366: (1366, 768), 1440: (1440, 900)}
args = [a for a in sys.argv[1:] if not a.startswith('--')]
ws = [int(x) for x in next((a.split('=')[1] for a in sys.argv[1:] if a.startswith('--w=')), '390,1366,1440').split(',')]
ERP_JS = """(s => { s = window.pentarchDemo.store; const id = (t, f) => (s.find(t, f) || {}).id;
 const menus = %s;
 const extra = ['', 'sales/orders/' + id('saleOrders', o => o.state === 'sale'), 'sales/quotations/' + id('saleOrders', o => o.state === 'sent'), 'accounting/invoices/' + id('invoices', i => i.type === 'out' && i.state === 'posted'), 'accounting/bills/' + id('invoices', i => i.type === 'in'),
  'accounting/reports/pl', 'accounting/reports/bs', 'accounting/reports/tb', 'accounting/reports/gl', 'accounting/reports/aged-ar', 'accounting/reports/consolidated', 'accounting/reconcile/' + id('journals', j => j.code === 'MPESA'), 'payroll/runs/' + s.all('payruns').slice(-1)[0].id, 'payroll/p10', 'payroll/p9',
  'inventory/products/' + id('products', p => p.type === 'product'), 'inventory/transfers/' + id('pickings', p => p.state === 'done'), 'crm/leads/' + id('leads', l => true), 'projects/jobs/' + id('projects', p => true), 'sales/customers/' + id('partners', p => p.customer), 'employees/directory/' + id('employees', e => true), 'helpdesk/tickets/' + id('tickets', t => true), 'expenses/claims/' + id('expenses', e => true)];
 return [...extra, ...menus]; })()"""
BOOKS_JS = """(s => { s = window.pentarchDemo.store; const id = (t, f) => (s.find(t, f) || {}).id;
 return ['', 'cashbook', 'invoices', 'invoices/' + id('invoices', i => i.type === 'out'), 'invoices/new', 'recurring', 'bills', 'bills/' + id('invoices', i => i.type === 'in'), 'bank', 'budgets', 'budgets/' + id('funds', f => true), 'vat', 'reports', 'contacts', 'settings', 'audit']; })()"""
CRM_JS = """(s => { s = window.pentarchDemo.store; const id = (t, f) => (s.find(t, f) || {}).id;
 return ['', 'leads', 'deals', 'deals/' + id('deals', d => d.status === 'won'), 'deals/' + id('deals', d => d.status === 'open'), 'inbox', 'activities', 'quotes', 'quotes/' + id('quotes', q => true), 'contacts', 'targets', 'leaderboard', 'reports', 'settings', 'audit']; })()"""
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
    apps = args or ['erp', 'books', 'crm']
    import re
    src = open('/home/claude/pentarch-systems/demos-src/erp/app/main.js').read(); routes = []
    for m in re.finditer(r"\{ k: '([a-z]+)', name: '[^']*'.*?menus: \[(.*?)\]\]", src):
        routes += [f"{m.group(1)}/{r}" for r in re.findall(r"\['([a-z/-]+)', '", m.group(2) + ']')]
    js = {'erp': ERP_JS % json.dumps(routes), 'books': BOOKS_JS, 'crm': CRM_JS}
    key = {'erp': 'pentarch-one-v1', 'books': 'pentarch-books-v1', 'crm': 'pentarch-crm-v1'}
    report = {}; total = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for app in apps:
            for w in ws:
                vw, vh = SIZES[w]; pg = await b.new_page(viewport={'width': vw, 'height': vh})
                await pg.goto(f'http://localhost:8766/{app}/index.html'); await pg.evaluate(f"localStorage.setItem('{key[app]}-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1800)
                for r in await pg.evaluate(js[app]):
                    await pg.evaluate(f"location.hash = '#/{r}'"); await pg.wait_for_timeout(350)
                    res = await pg.evaluate(CHECK)
                    if res: report[f'{app} {w} /{r}'] = res; total += len(res)
                await pg.close()
        await b.close()
    json.dump(report, open('/tmp/la/report.json', 'w'), indent=1)
    from collections import Counter
    c = Counter(); sel = Counter()
    for k, v in report.items():
        for o in v: c[(k.split()[0], k.split()[1], o['k'])] += 1; sel[(k.split()[0], o['k'], o.get('s', '')[:70])] += 1
    for k, n in sorted(c.items()): print(n, *k)
    print('--- most common'); [print(n, *k) for k, n in sel.most_common(60)]
    print('TOTAL', total)
asyncio.run(main())
