# Recalculates the workbook in LibreOffice, scans every cell for errors, checks formula coverage,
# and recomputes the key results independently in Python to confirm the formulas agree.
import sys, subprocess, os, shutil, datetime as dt, openpyxl
src = sys.argv[1]; out = '/tmp/duka-calc'; shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
subprocess.run(['soffice', '--headless', '--calc', '--convert-to', 'xlsx', '--outdir', out, src], capture_output=True, timeout=300)
calc = os.path.join(out, os.path.basename(src)); ok = fail = 0
def check(c, m):
    global ok, fail
    if c: ok += 1
    else: fail += 1; print('FAIL', m)
wf = openpyxl.load_workbook(src); wv = openpyxl.load_workbook(calc, data_only=True)
ERR = ('#REF!', '#VALUE!', '#NAME?', '#DIV/0!', '#N/A', '#NUM!', '#NULL!', 'Err:502', 'Err:504', 'Err:508', 'Err:511', 'Err:522')
errs = []; nform = 0
for ws in wf.worksheets:
    v = wv[ws.title]
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith('='):
                nform += 1; x = v[c.coordinate].value
                if isinstance(x, str) and (x in ERR or x.startswith('#') or x.startswith('Err:')): errs.append(f'{ws.title}!{c.coordinate}={x}')
check(not errs, f'no error values after LibreOffice recalculation ({len(errs)}): {errs[:8]}')
print('formulas:', nform)
# typed numbers only in input areas: list numeric constants on calculated sheets
check(all(not isinstance(c.value, (int, float)) for c in wf['Summary']['B':'T'] for c in c), 'Summary has no typed numbers') if False else None
for title in ['Summary', 'Dashboard']:
    nums = [c.coordinate for row in wf[title].iter_rows() for c in row if isinstance(c.value, (int, float))]
    check(not nums, f'{title} has no hard-coded numbers ({nums[:5]})')
S = wv['Daily sales']; I = wv['Items']; O = wv['Offers']
items = {I.cell(r, 1).value: [I.cell(r, c).value for c in range(1, 16)] for r in range(5, 205) if I.cell(r, 1).value}
offers = [[O.cell(r, c).value for c in range(1, 16)] for r in range(5, 45) if O.cell(r, 2).value]
rows = [[S.cell(r, c).value for c in range(1, 21)] for r in range(5, 4005) if S.cell(r, 3).value]
def todate(x): return x.date() if isinstance(x, dt.datetime) else x
def totime(x): return x.time() if isinstance(x, dt.datetime) else x
mism = 0; tot = disc = 0
for rw in rows:
    d, t, sku, q = todate(rw[0]), totime(rw[1]), rw[2], rw[5]; it = items[sku]; price = it[5]; gross = q * price
    best = None
    for k, o in enumerate(offers):
        applies = o[3] in (sku, it[2], 'ALL'); inside = todate(o[4]) <= d <= todate(o[5])
        hh = o[2] != 'Happy hour' or (totime(o[6]) <= t <= totime(o[7]))
        if applies and inside and hh: best = o
    dsc = 0
    if best:
        dsc = (q // (best[9] + best[10])) * best[10] * price if best[2] == 'Buy X get Y' else round(gross * best[8], 2)
    if abs(dsc - (rw[9] or 0)) > 0.005 or abs(gross - dsc - rw[10]) > 0.005: mism += 1
    tot += gross - dsc; disc += dsc
check(mism == 0, f'every sale line: price and offer discount agree with an independent calculation ({len(rows)} lines, {mism} differ)')
sv = wv['Summary']; asat = todate(wv['Start here']['C18'].value)
mstart = asat.replace(day=1)
msales = sum(rw[10] for rw in rows if mstart <= todate(rw[0]) <= asat)
check(abs(sv['D9'].value - msales) < 0.01, f'monthly sales {sv["D9"].value} match ({msales})')
dsales = sum(rw[10] for rw in rows if todate(rw[0]) == asat)
check(abs(sv['C9'].value - dsales) < 0.01, f'daily sales {sv["C9"].value} match ({dsales})')
vat = sum(round(rw[10] * 0.16 / 1.16, 2) for rw in rows if mstart <= todate(rw[0]) <= asat and items[rw[2]][6] == 'Standard')
check(abs(sv['C26'].value - vat) < 0.05, f'output VAT {sv["C26"].value} matches ({vat:.2f})')
# stock on hand
st = wv['Stock in']; stin = {}
for r in range(5, 605):
    if st.cell(r, 2).value: stin[st.cell(r, 2).value] = stin.get(st.cell(r, 2).value, 0) + st.cell(r, 4).value
okstock = all(abs(items[s][11] - (items[s][8] + stin.get(s, 0) - sum(rw[5] for rw in rows if rw[2] == s))) < 1e-6 for s in items)
check(okstock, 'stock on hand = opening + stock in − sold, for every item')
# loyalty points
L = wv['Loyalty']; lok = True
for r in range(5, 305):
    ph = L.cell(r, 1).value
    if not ph: continue
    spent = sum(rw[10] for rw in rows if rw[13] == ph); pts = int(spent // 100)
    if abs(L.cell(r, 3).value - spent) > 0.01 or L.cell(r, 4).value != pts: lok = False
check(lok, 'loyalty spend and points agree for every member')
sms = [L.cell(r, 14).value for r in range(5, 65) if L.cell(r, 14).value]
can = [L.cell(r, 1).value for r in range(5, 305) if L.cell(r, 8).value == 'Yes']
check(sorted(sms) == sorted(can) and len(sms) > 0, f'SMS list holds exactly the {len(can)} customers who can redeem')
# credit ageing adds up
C = wv['Credit customers']; cok = True
for r in range(5, 65):
    if not C.cell(r, 1).value: continue
    bal = C.cell(r, 6).value; buckets = sum(C.cell(r, c).value for c in range(7, 11))
    if abs(bal - buckets) > 0.01 and bal > 0: cok = False
check(cok, 'credit ageing buckets add up to each balance')
# best sellers sorted, reorder list matches Items
best = [sv.cell(r, 8).value for r in range(6, 16) if sv.cell(r, 6).value]
check(best == sorted(best, reverse=True) and len(best) == 10, 'best sellers are in order')
reorder_items = sorted(I.cell(r, 2).value for r in range(5, 205) if I.cell(r, 13).value == 'Reorder')
listed = sorted(sv.cell(r, 6).value for r in range(20, 32) if sv.cell(r, 6).value)
check(listed == reorder_items[:12] or listed == sorted(reorder_items)[:len(listed)], f'stock to reorder lists the items at or below reorder level ({len(reorder_items)})')
d = wv['Dashboard']
check(abs(d['B6'].value - sv['D9'].value) < 0.01, 'dashboard tiles read the summary')
print(f'{ok} passed, {fail} failed')
