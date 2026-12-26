# Clicks every Excel export in Pentarch One, Books and CRM, then checks each workbook with openpyxl (live formulas present)
# and recalculates it in LibreOffice to make sure no formula returns an error.
import asyncio, os, subprocess, shutil, glob, openpyxl
from playwright.async_api import async_playwright
OUT = '/tmp/xl-audit'; shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + '/calc')
ERP = [('sales/quotations', 'Excel'), ('sales/orders', 'Excel'), ('purchase/rfqs', 'Excel'), ('purchase/orders', 'Excel'), ('accounting/invoices', 'Excel'), ('accounting/bills', 'Excel'),
  ('inventory/products', 'Excel'), ('inventory/valuation', 'Excel'), ('projects/timesheets', 'Excel'), ('projects/costing', 'Excel'), ('expenses/claims', 'Excel'),
  ('accounting/reports/pl', 'Excel'), ('accounting/reports/bs', 'Excel'), ('accounting/reports/tb', 'Excel'), ('accounting/reports/gl', 'Excel'), ('accounting/reports/aged-ar', 'Excel'), ('accounting/reports/aged-ap', 'Excel'),
  ('accounting/tax', 'VAT3 workbook'), ('RUN', 'Excel'), ('payroll/p10', 'Excel'), ('payroll/p9', 'Excel P9A'), ('settings/audit', 'Excel'), ('accounting/reports/consolidated', 'Excel')]
BOOKS = [('cashbook', 'Excel'), ('invoices', 'Excel'), ('bills', 'Excel'), ('FUND', 'report (Excel)'), ('vat', 'Excel'), ('reports', 'Excel'), ('reports#bs', 'Excel'), ('reports#tb', 'Excel'), ('reports#ar', 'Excel'), ('reports#ap', 'Excel'), ('CHAMA:members', 'Excel')]
CRM = [('deals', 'Excel'), ('targets', 'Excel')]
results = []
async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, locale='en-GB')
        for slug, key, items in [('erp', 'pentarch-one-v1', ERP), ('books', 'pentarch-books-v1', BOOKS), ('crm', 'pentarch-crm-v1', CRM)]:
            pg = await ctx.new_page(); await pg.goto(f'http://localhost:8766/{slug}/index.html'); await pg.evaluate(f"localStorage.setItem('{key}-tour','1')"); await pg.reload(); await pg.wait_for_timeout(1800)
            for route, btn in items:
                r = route
                if route == 'RUN': r = 'payroll/runs/' + str(await pg.evaluate("window.pentarchDemo.store.all('payruns').slice(-1)[0].id"))
                if route == 'FUND': r = 'budgets/' + str(await pg.evaluate("window.pentarchDemo.store.all('funds')[0].id"))
                tab = None
                if '#' in r: r, tab = r.split('#')
                if r.startswith('CHAMA:'):
                    r = r[6:]; await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(300); await pg.click('.org-pick:has-text("Umoja")'); await pg.click('.modal button:has-text("Switch")'); await pg.wait_for_timeout(1500)
                await pg.evaluate(f"location.hash='#/{r}'"); await pg.wait_for_timeout(700 if 'consolidated' in r else 350)
                if tab: await pg.click({'bs': 'button[role=tab]:has-text("Balance sheet")', 'tb': 'button[role=tab]:has-text("Trial balance")', 'ar': 'button[role=tab]:has-text("Aged receivables")', 'ap': 'button[role=tab]:has-text("Aged payables")'}[tab]); await pg.wait_for_timeout(250)
                if 'consolidated' in r: await pg.wait_for_timeout(2500)
                loc = pg.locator(f'button:has-text("{btn}")').first
                async with pg.expect_download(timeout=15000) as d: await loc.click()
                f = await d.value; path = f'{OUT}/{slug}-{(route + (tab or "")).replace("/", "_").replace(":", "_")}.xlsx'; await f.save_as(path); results.append((slug, route + (('#' + tab) if tab else ''), path))
            await pg.close()
        await b.close()
asyncio.run(run())
subprocess.run(['soffice', '--headless', '--calc', '--convert-to', 'xlsx', '--outdir', OUT + '/calc'] + [r[2] for r in results], capture_output=True, timeout=300)
bad = 0
for slug, route, path in results:
    wb = openpyxl.load_workbook(path); forms = 0
    for ws in wb.worksheets: forms += sum(1 for row in ws.iter_rows() for c in row if isinstance(c.value, str) and c.value.startswith('='))
    calc = OUT + '/calc/' + os.path.basename(path); errs = []
    if os.path.exists(calc):
        wv = openpyxl.load_workbook(calc, data_only=True)
        for ws in wv.worksheets:
            for row in ws.iter_rows():
                for c in row:
                    if isinstance(c.value, str) and c.value.startswith('#') and c.value.rstrip('!?0/').upper() in ('#REF', '#VALUE', '#NAME', '#DIV', '#N/A', '#NUM', '#NULL') or (isinstance(c.value, str) and c.value in ('#REF!', '#VALUE!', '#NAME?', '#DIV/0!', '#N/A', '#NUM!', 'Err:502', 'Err:504', 'Err:508')): errs.append(f'{ws.title}!{c.coordinate}={c.value}')
    ok = forms > 0 and not errs and os.path.exists(calc)
    bad += 0 if ok else 1
    print(('PASS ' if ok else 'FAIL ') + f'{slug:5s} {route:34s} {forms:5d} formulas' + (f'  errors: {errs[:4]}' if errs else '') + ('' if os.path.exists(calc) else '  not recalculated'))
print(f'\n{len(results) - bad} workbooks pass, {bad} fail')
