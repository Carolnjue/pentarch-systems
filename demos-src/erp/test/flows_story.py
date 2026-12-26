# One story across the suite: a deal won in Pentarch CRM is a sales order in Pentarch One, and its invoice is in
# Pentarch Books with the same number and total, where the M-Pesa receipt reconciles. Follows the links between the apps.
import asyncio, sys
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
H = 768 if W == 1366 else 844 if W < 500 else 900
SHOTS = '/home/claude/pentarch-systems/demos/{}/shots'; ok = []; bad = []
def check(c, m): (ok if c else bad).append(m); print(('PASS ' if c else 'FAIL ') + m)
S = 'window.pentarchDemo.store'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': W, 'height': H}, locale='en-GB', device_scale_factor=1 if W > 500 else 2)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/crm/index.html')
        await pg.evaluate("localStorage.clear(); ['pentarch-crm-v1', 'pentarch-one-v1', 'pentarch-one-v1-sister', 'pentarch-books-v1'].forEach((k) => indexedDB.deleteDatabase(k)); ['pentarch-crm-v1', 'pentarch-one-v1', 'pentarch-books-v1'].forEach((k) => localStorage.setItem(k + '-tour', '1'))")
        await pg.reload(); await pg.wait_for_timeout(2000)
        # CRM: a won deal
        deal = await pg.evaluate(f"(() => {{ const s = {S}; const d = s.where('deals', (x) => x.status === 'won' && x.invoiceRefs && x.invoiceRefs.length).slice(-1)[0]; return {{ id: d.id, title: d.title, so: d.soRef, inv: d.invoiceRefs[0], value: d.value, company: s.get('companies', d.companyId).name }}; }})()")
        await pg.evaluate(f"location.hash = '#/deals/{deal['id']}'"); await pg.wait_for_timeout(500)
        check(await pg.locator('.one-link').count() == 1, f"won deal shows its sales order {deal['so']} in Pentarch One")
        await pg.locator('.one-link').scroll_into_view_if_needed(); await pg.screenshot(path=f"{SHOTS.format('crm')}/story-deal-{W}.png")
        # CRM -> One sales order
        await pg.locator('.one-link a', has_text=deal['so']).click(); await pg.wait_for_url('**/erp/**'); await pg.wait_for_timeout(2200)
        h1 = await pg.inner_text('h1'); cust = await pg.evaluate("document.querySelector('.panel select')?.selectedOptions[0]?.text || ''")
        check(deal['so'] in h1 and cust == deal['company'], f"link opens {deal['so']} in Pentarch One for {deal['company']}")
        so = await pg.evaluate(f"(() => {{ const s = {S}; const o = s.find('saleOrders', (x) => x.name === '{deal['so']}'); return {{ state: o.state, untaxed: window.pentarchDemo.op.docTotals(o.lines).untaxed }}; }})()")
        check(so['state'] == 'sale' and abs(so['untaxed'] - deal['value']) < 0.01, f"the order is confirmed and its value before VAT equals the deal value ({deal['value']:,.2f})")
        check(await pg.locator('a.smart:has-text("Deal in Pentarch CRM")').count() == 1, 'the One order links back to the deal in CRM')
        await pg.screenshot(path=f"{SHOTS.format('erp')}/story-order-{W}.png")
        # One invoice -> Books
        inv = await pg.evaluate(f"(() => {{ const s = {S}; const i = s.find('invoices', (x) => x.name === '{deal['inv']}'); return {{ id: i.id, total: window.pentarchDemo.op.invoiceTotals(i).total, due: window.pentarchDemo.op.invoiceResidual(i) }}; }})()")
        await pg.evaluate(f"location.hash = '#/accounting/invoices/{inv['id']}'"); await pg.wait_for_timeout(600)
        await pg.locator('a', has_text='Pentarch Books').first.click(); await pg.wait_for_url('**/books/**'); await pg.wait_for_timeout(2500)
        h1 = await pg.inner_text('h1'); bk = await pg.evaluate(f"(() => {{ const s = {S}; const i = s.find('invoices', (x) => x.number === '{deal['inv']}'); return {{ total: window.pentarchDemo.op.totals(i.lines).total, due: window.pentarchDemo.op.dueOf(i) }}; }})()")
        check(deal['inv'] in h1 and abs(bk['total'] - inv['total']) < 0.01 and abs(bk['due'] - inv['due']) < 0.01, f"{deal['inv']} is in Pentarch Books with the same total ({inv['total']:,.2f}) and balance")
        check(await pg.locator('.one-link').count() == 1, 'the Books invoice says it was raised in Pentarch One and links back')
        await pg.screenshot(path=f"{SHOTS.format('books')}/story-invoice-{W}.png")
        # balances agree with One to the shilling
        same = await pg.evaluate("(() => { const s = window.pentarchDemo.store; const bal = (c) => { let v = 0; for (const m of s.all('moves')) if (m.state === 'posted') for (const l of m.lines) { const a = s.get('accounts', l.accountId); if (a && a.code === c) v += (l.debit || 0) - (l.credit || 0); } return Math.round(v * 100) / 100; }; return { bank: bal('1000'), mpesa: bal('1010'), ar: bal('1100') }; })()")
        await pg.goto('http://localhost:8766/erp/index.html'); await pg.wait_for_timeout(1500)
        one = await pg.evaluate("(() => { const s = window.pentarchDemo.store; const bal = (c) => { let v = 0; for (const m of s.all('moves')) if (m.state === 'posted') for (const l of m.lines) { const a = s.get('accounts', l.accountId); if (a && a.code === c) v += (l.debit || 0) - (l.credit || 0); } return Math.round(v * 100) / 100; }; return { bank: bal('1000'), mpesa: bal('1020'), ar: bal('1100') }; })()")
        check(same == one, f"bank, M-Pesa and debtors balances agree between One and Books ({one})")
        # Books: the M-Pesa statement reconciles against One's invoices
        await pg.goto('http://localhost:8766/books/index.html#/bank'); await pg.wait_for_timeout(1500)
        if W < 900: await pg.wait_for_timeout(200)
        await pg.locator('button:has-text("Import statement")').first.click(); await pg.wait_for_timeout(300)
        await pg.locator('.modal select').first.select_option('1010'); await pg.wait_for_timeout(200)
        await pg.click('.modal button:has-text("Use a sample statement")'); await pg.wait_for_timeout(300)
        await pg.locator('.modal-foot button.primary').click(); await pg.wait_for_timeout(500)
        await pg.click('button:has-text("Match certain lines")'); await pg.wait_for_timeout(500)
        m = await pg.evaluate(f"{S}.where('bankLines', (l) => l.state === 'matched' && /Acc INV\\//.test(l.label || '')).length")
        check(m >= 1, 'the M-Pesa receipt quoting a One invoice number reconciles in Books')
        await pg.screenshot(path=f"{SHOTS.format('books')}/story-reconciled-{W}.png")
        check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), 'no sideways scrolling')
        check(not errs, f'no page errors {errs[:3]}')
        await b.close()
asyncio.run(main())
print(f'{len(ok)} passed, {len(bad)} failed')
