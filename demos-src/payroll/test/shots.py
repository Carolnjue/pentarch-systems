# Screenshots for the product library at 1440, 1366 and 390 px into demos/payroll/shots/.
import re
from playwright.sync_api import sync_playwright
OUT = '/home/claude/pentarch-systems/demos/payroll/shots'
names = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(1440, 900), (1366, 768), (390, 844)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1 if w > 500 else 2)
        pg.goto('http://localhost:8791/payroll/index.html'); pg.evaluate("localStorage.clear(); localStorage.setItem('pentarch-payroll-v1-tour','1')"); pg.reload(); pg.wait_for_timeout(1000)
        pg.evaluate("window.pentarchDemo.store.quiet(() => window.pentarchDemo.store.setting('todayOverride', '2026-12-27'))")
        def shot(name, route=None, before=None):
            if route is not None: pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_timeout(400)
            if before: before(); pg.wait_for_timeout(400)
            pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); pg.screenshot(path=f'{OUT}/{name}-{w}.png'); names.append(f'{name}-{w}.png')
        shot('overview', '')
        pg.get_by_role('button', name=re.compile('Start the December 2026 run')).click(); pg.wait_for_timeout(400)
        shot('pay-run-checks', None)
        rid = pg.evaluate("window.pentarchDemo.store.all('payruns').at(-1).id")
        shot('payslip', None, lambda: pg.locator('.dt tr, .mlist li').filter(has_text='Brian Otieno').first.click())
        pg.keyboard.press('Escape')
        nov = pg.evaluate("window.pentarchDemo.store.find('payruns', r => r.period==='2026-11').id")
        shot('pay-run-paid', f'runs/{nov}')
        shot('payment-files', None, lambda: pg.locator('.panel', has_text='Reconciliation').first.scroll_into_view_if_needed())
        shot('p10', 'returns')
        shot('casual-muster-roll', 'returns', lambda: pg.get_by_role('tab', name='Casuals', exact=True).click())
        kid = pg.evaluate("window.pentarchDemo.store.find('employees', e => e.no==='MRL-013').id")
        shot('disability-exemption', f'employees/{kid}', lambda: pg.get_by_role('tab', name='Tax and statutory', exact=True).click())
        shot('remittances', 'remittances')
        shot('p9', 'p9')
        shot('employees', 'employees')
        eid = pg.evaluate("window.pentarchDemo.store.find('employees', e => e.no==='MRL-017').id")
        shot('employee', f'employees/{eid}', lambda: pg.get_by_role('tab', name='Pay', exact=True).click())
        shot('leave', 'leave')
        shot('leave-carried', 'leave', lambda: (pg.get_by_role('tab', name=re.compile('^Balances')).click(), pg.wait_for_timeout(200), pg.locator('.panel', has_text='Carried-over days').scroll_into_view_if_needed()))
        shot('attendance', 'attendance')
        shot('loans', 'loans')
        shot('rules', 'rules')
        pg.locator('.user-btn').click(); pg.locator('.dropdown button', has_text='Agnes Nyambura').click(); pg.wait_for_timeout(300)
        shot('self-service', 'me')
        pg.close()
    b.close()
print('\n'.join(sorted(set(names))))
