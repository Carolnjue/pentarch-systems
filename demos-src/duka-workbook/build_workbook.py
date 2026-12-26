# Pentarch Duka Workbook, by Pentarch Systems.
# An Excel workbook for small shops not yet ready for a POS: items, stock in, daily sales with offers and loyalty,
# credit customers with ageing, expenses, a daily and monthly summary with VAT, and a dashboard.
# Every result is a live formula; the only typed values are settings and the sample shop's records.
# Usage: python3 build_workbook.py <out.xlsx> [--shots]   (--shots narrows print areas for screenshots)
import sys, random, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule, CellIsRule
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.utils import get_column_letter as L

OUT = sys.argv[1] if len(sys.argv) > 1 else 'pentarch-duka-workbook.xlsx'
SHOTS = '--shots' in sys.argv

# Pentarch Systems palette (light theme)
INK, NAVY, TEAL, TEAL_D, CORAL, SUN = '0A1530', '1F3C7A', '14B1AC', '087470', 'EE4B3B', 'F6B22C'
PAPER, LINE, BODY, MUTE, CALC, BAND = 'F7F5F0', 'E4E0D7', '3D475C', '646E82', 'EEF2F8', 'FBFAF7'
FONT = 'Calibri'
f = lambda **k: Font(name=FONT, **k)
fill = lambda c: PatternFill('solid', start_color=c, end_color=c)
thin = Side(style='thin', color=LINE)
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
MONEY, QTY, DATE, TIME, PCT = '#,##0.00;[Red]-#,##0.00', '#,##0', 'dd mmm yyyy', 'hh:mm', '0%'

# capacities (rows available for the shop's own records)
CAP = {'items': 200, 'stock': 600, 'sales': 4000, 'offers': 40, 'loyal': 300, 'credit': 60, 'cpay': 400, 'exp': 400}
H0 = 5  # first data row on every list sheet (row 4 is the header)

wb = Workbook()
wb.calculation.fullCalcOnLoad = True
names = {}
def name(n, ref):
    names[n] = ref
    wb.defined_names[n] = DefinedName(n, attr_text=ref)
def col_range(sheet, col, cap):
    return f"'{sheet}'!${col}${H0}:${col}${H0 + cap - 1}"

def sheet_head(ws, title, sub, width_cols):
    ws.sheet_view.showGridLines = False
    ws.row_dimensions[1].height = 34; ws.row_dimensions[2].height = 20; ws.row_dimensions[3].height = 22; ws.row_dimensions[4].height = 30
    for c in range(1, width_cols + 1):
        for r in (1, 2, 3):
            ws.cell(r, c).fill = fill(PAPER)
        ws.cell(1, c).border = Border(top=Side(style='thick', color=TEAL))
    ws['A1'] = title; ws['A1'].font = f(size=18, bold=True, color=INK); ws['A1'].alignment = Alignment(vertical='center')
    ws['A2'] = sub; ws['A2'].font = f(size=10, color=MUTE)
    last = L(width_cols)
    ws[f'{last}1'] = '=ShopName'; ws[f'{last}1'].font = f(size=10, bold=True, color=NAVY); ws[f'{last}1'].alignment = Alignment(horizontal='right', vertical='center')
    ws[f'{last}2'] = 'Pentarch Duka Workbook · by Pentarch Systems'; ws[f'{last}2'].font = f(size=9, color=MUTE); ws[f'{last}2'].alignment = Alignment(horizontal='right')

def headers(ws, cols, row=4):
    for i, (h, w, kind) in enumerate(cols, 1):
        c = ws.cell(row, i, h)
        c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(NAVY if kind == 'in' else TEAL_D)
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = BOX
        ws.column_dimensions[L(i)].width = w

def body(ws, cols, cap, fmts):
    """Style data rows: input cells white and unlocked, formula cells tinted and locked."""
    for r in range(H0, H0 + cap):
        for i, (h, w, kind) in enumerate(cols, 1):
            c = ws.cell(r, i); c.border = BOX; c.font = f(size=10, color=BODY if kind == 'in' else INK)
            if kind == 'in': c.protection = Protection(locked=False)
            else: c.fill = fill(CALC)
            if fmts.get(i): c.number_format = fmts[i]
            if fmts.get(i) in (MONEY, QTY, PCT): c.alignment = Alignment(horizontal='right')

def protect(ws):
    ws.protection.sheet = True
    ws.protection.autoFilter = False; ws.protection.sort = False
    ws.protection.formatColumns = False; ws.protection.formatRows = False
    ws.protection.selectLockedCells = False; ws.protection.selectUnlockedCells = False

def printing(ws, last_col, last_row, landscape=True, title_rows='1:4'):
    ws.page_setup.orientation = 'landscape' if landscape else 'portrait'
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1 if SHOTS else 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_area = f'A1:{L(last_col)}{last_row}'
    if title_rows and not SHOTS: ws.print_title_rows = title_rows
    ws.page_margins.left = ws.page_margins.right = 0.4; ws.page_margins.top = 0.6; ws.page_margins.bottom = 0.6
    if not SHOTS:
        ws.oddFooter.left.text = 'Pentarch Duka Workbook · by Pentarch Systems'; ws.oddFooter.left.size = 8
        ws.oddFooter.right.text = 'Page &P of &N'; ws.oddFooter.right.size = 8
    if not SHOTS: ws.oddHeader.right.text = '&A'; ws.oddHeader.right.size = 8

def dv_list(ws, formula, ref, prompt=None, error='Choose from the list'):
    dv = DataValidation(type='list', formula1=formula, allow_blank=True, showDropDown=False)
    dv.error = error; dv.errorTitle = 'Not on the list'
    if prompt: dv.prompt = prompt; dv.promptTitle = 'Tip'
    ws.add_data_validation(dv); dv.add(ref)

# ------------------------------------------------------------------------------------------------ sample data
R = random.Random(2026)
SHOP = 'Baraka Mini-Mart'
ITEMS = [  # sku, name, category, unit, buy, sell, vat, reorder, opening
  ('UNG-2K', 'Maize flour 2 kg', 'Flour and grains', 'packet', 158, 175, 'Zero-rated', 20, 60),
  ('UNG-1K', 'Maize flour 1 kg', 'Flour and grains', 'packet', 82, 92, 'Zero-rated', 15, 40),
  ('WHT-2K', 'Wheat flour 2 kg', 'Flour and grains', 'packet', 168, 190, 'Zero-rated', 10, 30),
  ('RCE-1K', 'Rice 1 kg', 'Flour and grains', 'packet', 165, 190, 'Standard', 10, 30),
  ('SUG-1K', 'Sugar 1 kg', 'Flour and grains', 'packet', 175, 195, 'Standard', 20, 50),
  ('OIL-1L', 'Cooking oil 1 L', 'Cooking', 'bottle', 290, 330, 'Standard', 12, 36),
  ('OIL-500', 'Cooking oil 500 ml', 'Cooking', 'bottle', 150, 170, 'Standard', 12, 30),
  ('SLT-1K', 'Salt 1 kg', 'Cooking', 'packet', 35, 45, 'Standard', 10, 25),
  ('TEA-100', 'Tea leaves 100 g', 'Tea and coffee', 'packet', 52, 65, 'Standard', 12, 40),
  ('MLK-500', 'Fresh milk 500 ml', 'Dairy and bread', 'packet', 52, 60, 'Exempt', 30, 60),
  ('BRD-400', 'Bread 400 g', 'Dairy and bread', 'loaf', 58, 65, 'Standard', 15, 30),
  ('EGG-1', 'Eggs (each)', 'Dairy and bread', 'piece', 14, 17, 'Exempt', 30, 90),
  ('SDA-500', 'Soda 500 ml', 'Drinks', 'bottle', 52, 70, 'Standard', 24, 72),
  ('SDA-1L', 'Soda 1 L', 'Drinks', 'bottle', 90, 120, 'Standard', 12, 36),
  ('WTR-1L', 'Drinking water 1 L', 'Drinks', 'bottle', 38, 50, 'Standard', 12, 36),
  ('JUC-500', 'Juice 500 ml', 'Drinks', 'bottle', 60, 80, 'Standard', 12, 24),
  ('SOP-BAR', 'Bar soap 800 g', 'Household', 'bar', 135, 170, 'Standard', 10, 30),
  ('DTG-500', 'Washing powder 500 g', 'Household', 'packet', 115, 140, 'Standard', 10, 24),
  ('TOI-4', 'Toilet paper, 4 rolls', 'Household', 'pack', 160, 190, 'Standard', 8, 20),
  ('MAT-10', 'Matchboxes, pack of 10', 'Household', 'pack', 40, 55, 'Standard', 6, 15),
  ('CAN-1', 'Candle', 'Household', 'piece', 12, 20, 'Standard', 20, 50),
  ('TPS-100', 'Toothpaste 100 g', 'Personal care', 'tube', 95, 120, 'Standard', 6, 18),
  ('VAS-100', 'Petroleum jelly 100 g', 'Personal care', 'tin', 70, 90, 'Standard', 6, 15),
  ('SAN-10', 'Sanitary pads, 10', 'Personal care', 'pack', 80, 100, 'Standard', 6, 18),
  ('BIS-1', 'Biscuits', 'Snacks', 'packet', 20, 30, 'Standard', 24, 60),
  ('CRP-1', 'Crisps', 'Snacks', 'packet', 35, 50, 'Standard', 12, 30),
  ('SKW-1', 'Sukuma wiki (bunch)', 'Fresh produce', 'bunch', 12, 20, 'Exempt', 15, 30),
  ('TOM-1', 'Tomatoes (each)', 'Fresh produce', 'piece', 8, 12, 'Exempt', 30, 80),
  ('ONI-1', 'Onions (each)', 'Fresh produce', 'piece', 7, 10, 'Exempt', 30, 80),
  ('GAS-6', 'Gas refill 6 kg', 'Household', 'cylinder', 1150, 1300, 'Standard', 2, 6),
]
SUPPLIERS = {'Flour and grains': 'Kangemi Wholesalers', 'Cooking': 'Kangemi Wholesalers', 'Drinks': 'Coastal Beverages Depot', 'Tea and coffee': 'Kangemi Wholesalers', 'Dairy and bread': 'Brookfield Dairies route van',
             'Household': 'Westlands Cash & Carry', 'Personal care': 'Westlands Cash & Carry', 'Snacks': 'Westlands Cash & Carry', 'Fresh produce': 'Kawangware market'}
LOYAL = [('0712 *** 341', 'Mama Njeri'), ('0722 *** 908', 'Brian Otieno'), ('0733 *** 215', 'Akinyi W.'), ('0701 *** 552', 'Mzee Kamau'), ('0745 *** 118', 'Faith Wanjiku'),
         ('0710 *** 764', 'Kevin Mutua'), ('0790 *** 403', 'Halima Yusuf'), ('0721 *** 676', 'Peter Ouma'), ('0768 *** 239', 'Grace Muthoni'), ('0727 *** 590', 'Samuel Kiptoo'),
         ('0757 *** 812', 'Esther Moraa'), ('0715 *** 047', 'Ali Hassan'), ('0703 *** 385', 'Lucy Nyambura'), ('0794 *** 621', 'Daniel Kariuki'), ('0729 *** 154', 'Ruth Chebet'),
         ('0708 *** 963', 'Tom Barasa'), ('0741 *** 277', 'Mary Atieno'), ('0718 *** 830', 'John Gitau')]
CREDIT = [('Mama Achieng (fundi wa nguo)', '0711 *** 402', 3000), ('Juma boda boda', '0726 *** 118', 2000), ('Mwalimu Wekesa', '0734 *** 965', 5000),
          ('Kibanda cha Chai, Stage', '0702 *** 331', 6000), ('Nyokabi salon', '0749 *** 270', 3500), ('Mzee Odhiambo', '0713 *** 884', 2500)]
END = dt.date(2026, 12, 24); START = END - dt.timedelta(days=39)
days = [START + dt.timedelta(days=i) for i in range((END - START).days + 1)]
weights = {'UNG-2K': 9, 'UNG-1K': 6, 'SUG-1K': 7, 'MLK-500': 10, 'BRD-400': 8, 'EGG-1': 6, 'SDA-500': 6, 'TEA-100': 4, 'OIL-1L': 4, 'OIL-500': 3, 'SOP-BAR': 3, 'BIS-1': 5, 'SKW-1': 5, 'TOM-1': 5, 'ONI-1': 4}
skus = [i[0] for i in ITEMS]; wts = [weights.get(s, 1.2) for s in skus]
qty_typ = {'EGG-1': (2, 12), 'TOM-1': (3, 10), 'ONI-1': (2, 8), 'CAN-1': (1, 6), 'BIS-1': (1, 5), 'SKW-1': (1, 4), 'MLK-500': (1, 4), 'SOP-BAR': (1, 3), 'SDA-500': (1, 4), 'UNG-2K': (1, 3), 'SUG-1K': (1, 3), 'BRD-400': (1, 2)}
sales = []
for d in days:
    n = R.randint(44, 56) + (14 if d.weekday() >= 4 else 0) + (20 if d.month == 12 and d.day >= 20 else 0)
    for _ in range(n):
        s = R.choices(skus, wts)[0]; lo, hi = qty_typ.get(s, (1, 2)); q = R.randint(lo, hi)
        h = R.choices([7, 8, 9, 12, 13, 17, 18, 19, 20], [6, 7, 3, 3, 3, 6, 8, 7, 3])[0]; t = dt.time(h, R.choice([0, 5, 12, 18, 25, 33, 40, 47, 52, 58]))
        pay = R.choices(['M-Pesa', 'Cash', 'Credit'], [58, 33, 9])[0]
        code = ''.join(R.choice('ABCDEFGHJKLMNPQRSTUVWXYZ0123456789') for _ in range(9)) if pay == 'M-Pesa' else ''
        code = ('T' + code[1:]) if code else ''
        phone = R.choice(LOYAL)[0] if R.random() < 0.42 and pay != 'Credit' else ''
        cust = R.choice(CREDIT)[0] if pay == 'Credit' else ''
        sales.append((d, t, s, q, pay, code, phone, cust))
sales.sort(key=lambda x: (x[0], x[1]))
stock = []  # restock twice a week from the usual supplier; a few items are left short before Christmas
onhand = {i[0]: i[8] for i in ITEMS}; meta = {i[0]: i for i in ITEMS}
sold_on = {}
for x in sales: sold_on[(x[0], x[2])] = sold_on.get((x[0], x[2]), 0) + x[3]
SHORT = {'SUG-1K', 'OIL-500', 'SOP-BAR', 'MLK-500', 'TOI-4', 'UNG-1K', 'TPS-100', 'GAS-6'}
for d in days:
    if d.weekday() in (0, 3):
        for s_ in skus:
            it = meta[s_]
            need = sum(sold_on.get((d + dt.timedelta(days=k), s_), 0) for k in range(4)) + (1 if s_ in SHORT and d > END - dt.timedelta(days=9) else it[7] * 2)
            if onhand[s_] < need:
                q = need - onhand[s_]; q = int((q + 5) // 6 * 6) if it[3] in ('bottle', 'packet', 'bar', 'pack') else int(q)
                onhand[s_] += q; stock.append((d, s_, q, it[4], SUPPLIERS[it[2]], f'INV-{R.randint(10000, 99999)}'))
    for s_ in skus: onhand[s_] -= sold_on.get((d, s_), 0)
EXP = [('Rent', 'Shop rent', 10000, 'M-Pesa', 1), ('Electricity', 'KPLC tokens', 1500, 'M-Pesa', 7), ('Electricity', 'KPLC tokens', 1500, 'M-Pesa', 21), ('Wages', 'Shop helper, half month', 6000, 'M-Pesa', 15),
       ('Wages', 'Shop helper, half month', 6000, 'M-Pesa', 28), ('Water', 'Water vendor', 600, 'Cash', 10), ('Transport', 'Boda to wholesaler', 300, 'Cash', 3), ('Transport', 'Boda to wholesaler', 300, 'Cash', 17),
       ('Airtime and data', 'Safaricom bundles', 500, 'M-Pesa', 5), ('M-Pesa charges', 'Till and withdrawal charges', 420, 'M-Pesa', 27), ('Repairs', 'Fridge gas top-up', 2500, 'Cash', 19)]
expenses = []
for m in (dt.date(2026, 11, 1), dt.date(2026, 12, 1)):
    for cat, desc, amt, by, day in EXP:
        dd = m.replace(day=day)
        if START <= dd <= END: expenses.append((dd, cat, desc, amt, by))
expenses.append((dt.date(2026, 12, 2), 'Licences and permits', 'Single business permit, Nairobi County', 5500, 'M-Pesa'))
expenses.sort()
cpay = []  # credit customers pay part of what they owe every week or so
price = {i[0]: i[5] for i in ITEMS}
for name_, ph, lim in CREDIT:
    owed = 0
    for d in days:
        owed += sum(x[3] * price[x[2]] for x in sales if x[0] == d and x[7] == name_)
        slow = {'Mzee Odhiambo': 0.0, 'Juma boda boda': 0.35}.get(name_, 0.8) if d > START + dt.timedelta(days=9) else 0.8
        if d.weekday() == 5 and owed > 600 and R.random() < slow:
            amt = min(owed, R.choice([500, 1000, 1500, 2000])); amt = int(amt // 50 * 50)
            if amt > 0: cpay.append((d, name_, amt, R.choice(['M-Pesa', 'Cash']))); owed -= amt
cpay.sort()
OFFERS = [  # name, type, applies to, start, end, from, to, pct, buy x, get y
  ('Jamhuri Day: 5% off everything', 'Percent off', 'ALL', dt.date(2026, 12, 12), dt.date(2026, 12, 12), None, None, 0.05, None, None),
  ('Soap: buy 5, get 1 free', 'Buy X get Y', 'SOP-BAR', dt.date(2026, 12, 1), dt.date(2026, 12, 31), None, None, None, 5, 1),
  ('Evening drinks: 20% off, 6 to 8 pm', 'Happy hour', 'Drinks', dt.date(2026, 11, 15), dt.date(2027, 1, 15), dt.time(18, 0), dt.time(19, 59), 0.20, None, None),
  ('Cooking oil 1 L: 10% off for Christmas', 'Percent off', 'OIL-1L', dt.date(2026, 12, 15), dt.date(2026, 12, 31), None, None, 0.10, None, None),
  ('Back-to-school: biscuits buy 5, get 1', 'Buy X get Y', 'BIS-1', dt.date(2027, 1, 2), dt.date(2027, 1, 20), None, None, None, 5, 1),
]

# ------------------------------------------------------------------------------------------------ sheet order
ws_start = wb.active; ws_start.title = 'Start here'
ws_items = wb.create_sheet('Items'); ws_stock = wb.create_sheet('Stock in'); ws_sales = wb.create_sheet('Daily sales'); ws_off = wb.create_sheet('Offers')
ws_loy = wb.create_sheet('Loyalty'); ws_cr = wb.create_sheet('Credit customers'); ws_exp = wb.create_sheet('Expenses'); ws_sum = wb.create_sheet('Summary'); ws_dash = wb.create_sheet('Dashboard')
for ws, colr in [(ws_start, TEAL), (ws_items, NAVY), (ws_stock, NAVY), (ws_sales, CORAL), (ws_off, SUN), (ws_loy, SUN), (ws_cr, CORAL), (ws_exp, NAVY), (ws_sum, TEAL), (ws_dash, TEAL)]:
    ws.sheet_properties.tabColor = colr

# ------------------------------------------------------------------------------------------------ Start here
ws = ws_start; ws.sheet_view.showGridLines = False
for c, w in zip('ABCDEFG', [3, 30, 44, 4, 30, 44, 3]): ws.column_dimensions[c].width = w
for r in range(1, 60):
    for c in range(1, 8): ws.cell(r, c).fill = fill('FFFFFF')
for c in range(1, 8):
    for r in (1, 2, 3, 4): ws.cell(r, c).fill = fill(PAPER)
    ws.cell(1, c).border = Border(top=Side(style='thick', color=TEAL))
ws['B2'] = 'Pentarch Duka Workbook'; ws['B2'].font = f(size=24, bold=True, color=INK)
ws['B3'] = 'Sales, stock, offers, loyalty and credit for a small shop, in one Excel file · by Pentarch Systems'; ws['B3'].font = f(size=11, color=MUTE)
ws['F2'] = '=ShopName'; ws['F2'].font = f(size=14, bold=True, color=NAVY); ws['F2'].alignment = Alignment(horizontal='right')
ws['F3'] = '=ShopPlace'; ws['F3'].font = f(size=10, color=MUTE); ws['F3'].alignment = Alignment(horizontal='right')
ws['B6'] = 'Your shop settings'; ws['B6'].font = f(size=13, bold=True, color=INK)
ws['B7'] = 'Type in the white cells. Everything else in the workbook is worked out for you.'; ws['B7'].font = f(size=10, color=MUTE)
SET = [('Shop name', 'ShopName', SHOP, None), ('Location', 'ShopPlace', 'Kawangware, Nairobi', None), ('Registered for VAT?', 'VATRegistered', 'Yes', None), ('VAT rate', 'VATRate', 0.16, PCT),
       ('Loyalty points per KES 100 spent', 'PointsPer100', 1, QTY), ('Value of one point (KES)', 'PointValue', 1, MONEY), ('Points needed to redeem', 'RedeemFrom', 100, QTY),
       ('Silver tier from (points earned)', 'SilverFrom', 120, QTY), ('Gold tier from (points earned)', 'GoldFrom', 170, QTY), ('Report date (latest sale, or type a date)', 'AsAt', None, DATE)]
for i, (lab, nm, val, fmt) in enumerate(SET):
    r = 9 + i; ws.cell(r, 2, lab).font = f(size=10.5, color=BODY); ws.cell(r, 2).border = BOX
    c = ws.cell(r, 3); c.border = BOX; c.font = f(size=10.5, bold=True, color=INK); c.protection = Protection(locked=False)
    c.value = val if val is not None else f"=IF(COUNT({col_range('Daily sales', 'A', CAP['sales'])})=0,TODAY(),MAX({col_range('Daily sales', 'A', CAP['sales'])}))"
    if fmt: c.number_format = fmt
    name(nm, f"'Start here'!$C${r}")
dv_list(ws, '"Yes,No"', 'C11')
ws['B20'] = 'Colour key'; ws['B20'].font = f(size=11, bold=True, color=INK)
ws['B21'] = 'White cell'; ws['B21'].border = BOX; ws['C21'] = 'Type here: your items, sales, stock, offers and settings.'
ws['B22'] = 'Tinted cell'; ws['B22'].fill = fill(CALC); ws['B22'].border = BOX; ws['C22'] = 'Worked out by formula. The sheets are protected so these cannot be typed over by mistake.'
ws['B23'] = 'Blue header'; ws['B23'].fill = fill(NAVY); ws['B23'].font = f(color='FFFFFF', bold=True); ws['C23'] = 'A column you fill in.'
ws['B24'] = 'Green header'; ws['B24'].fill = fill(TEAL_D); ws['B24'].font = f(color='FFFFFF', bold=True); ws['C24'] = 'A column the workbook fills in.'
for r in range(21, 25): ws[f'C{r}'].font = f(size=10, color=BODY); ws[f'C{r}'].alignment = Alignment(wrap_text=True, vertical='center'); ws[f'B{r}'].alignment = Alignment(vertical='center', indent=1); ws.row_dimensions[r].height = 20
ws.row_dimensions[22].height = 30
GUIDE = [
  ('Items', 'List every product once: a short code (SKU), the name, what you pay, what you sell at, the VAT class and the level at which you reorder. Stock on hand updates itself.',
   'Bidhaa', 'Andika kila bidhaa mara moja: msimbo mfupi (SKU), jina, bei ya kununua, bei ya kuuza, aina ya VAT na kiwango cha kuagiza tena. Stoki iliyopo hujihesabu yenyewe.'),
  ('Stock in', 'Each time goods arrive, add a row: date, SKU, quantity and the price you paid. Keep the supplier invoice number to claim VAT.',
   'Mzigo ulioingia', 'Kila mzigo unapofika, ongeza safu: tarehe, SKU, idadi na bei uliyolipa. Weka namba ya ankara ya msambazaji ili udai VAT.'),
  ('Daily sales', 'One row per item sold: date, time, SKU, quantity and how the customer paid (M-Pesa, cash or credit). Price, offer, VAT and profit fill in. Add the customer\'s phone for loyalty points, or the name for credit.',
   'Mauzo ya kila siku', 'Safu moja kwa kila bidhaa iliyouzwa: tarehe, saa, SKU, idadi na njia ya malipo (M-Pesa, pesa taslimu au mkopo). Bei, ofa, VAT na faida hujazwa moja kwa moja. Ongeza namba ya simu ya mteja kwa pointi, au jina kwa mkopo.'),
  ('Offers', 'Set a percentage off, buy X get Y, or a happy hour, with start and end dates. A sale inside those dates (and hours) gets the offer automatically.',
   'Ofa', 'Weka punguzo la asilimia, nunua X upate Y, au saa za ofa, pamoja na tarehe za kuanza na kumaliza. Mauzo ndani ya tarehe hizo (na saa hizo) hupata ofa moja kwa moja.'),
  ('Loyalty', 'Customers earn points on what they spend. Their tier and an SMS-ready message are worked out; copy the list into your bulk SMS tool.',
   'Wateja waaminifu', 'Wateja wanapata pointi kwa kila wanachotumia. Daraja lao na ujumbe wa SMS huandaliwa moja kwa moja; nakili orodha kwenye huduma yako ya SMS za jumla.'),
  ('Credit customers', 'See who owes you, how much and for how long (0 to 30, 31 to 60, 61 to 90 and over 90 days). Record each payment you receive.',
   'Wateja wa mkopo', 'Ona nani anadaiwa, kiasi gani na kwa muda gani (siku 0 hadi 30, 31 hadi 60, 61 hadi 90 na zaidi ya 90). Andika kila malipo unayopokea.'),
  ('Expenses', 'Rent, KPLC tokens, wages, transport, permits and other running costs.',
   'Matumizi', 'Kodi ya nyumba, stima (KPLC), mishahara, usafiri, leseni na gharama nyingine za kila siku.'),
  ('Summary and Dashboard', 'Profit for the day and the month, best sellers, slow movers, stock to reorder and the VAT summary, with charts.',
   'Muhtasari na Dashibodi', 'Faida ya siku na ya mwezi, bidhaa zinazouzwa zaidi, zinazokwama, za kuagiza tena na muhtasari wa VAT, pamoja na chati.'),
]
ws['B27'] = 'How to use it'; ws['B27'].font = f(size=13, bold=True, color=INK)
ws['E27'] = 'Jinsi ya kutumia'; ws['E27'].font = f(size=13, bold=True, color=INK)
for i, (t, en, ts, sw) in enumerate(GUIDE):
    r = 28 + i * 2
    for c, txt, bold in [(2, f'{i + 1}. {t}', True), (5, f'{i + 1}. {ts}', True)]:
        ws.cell(r, c, txt).font = f(size=10.5, bold=True, color=NAVY)
    ws.merge_cells(start_row=r + 1, start_column=2, end_row=r + 1, end_column=3); ws.merge_cells(start_row=r + 1, start_column=5, end_row=r + 1, end_column=6)
    ws.cell(r + 1, 2, en).alignment = Alignment(wrap_text=True, vertical='top'); ws.cell(r + 1, 5, sw).alignment = Alignment(wrap_text=True, vertical='top')
    ws.cell(r + 1, 2).font = ws.cell(r + 1, 5).font = f(size=10, color=BODY); ws.row_dimensions[r + 1].height = 46
NOTES = ['Starting your own shop: clear the white cells on each sheet (select, then press Delete). The formulas stay.',
         'VAT classes in the sample are examples. Confirm each item with KRA or your accountant. If you are not registered for VAT, set it to No above.',
         'Sheets are protected without a password so formulas are safe: Review › Unprotect Sheet if you need to change a formula.',
         'Phone numbers in the sample are masked. Store customer numbers only with their consent.']
ws['B45'] = 'Good to know'; ws['B45'].font = f(size=11, bold=True, color=INK)
for i, n in enumerate(NOTES):
    ws.merge_cells(start_row=46 + i, start_column=2, end_row=46 + i, end_column=6)
    c = ws.cell(46 + i, 2, '•  ' + n); c.font = f(size=10, color=BODY); c.alignment = Alignment(wrap_text=True, vertical='top'); ws.row_dimensions[46 + i].height = 18
protect(ws); printing(ws, 7, 50, landscape=False, title_rows=None)

# ------------------------------------------------------------------------------------------------ Items
ws = ws_items
IC = [('SKU', 11, 'in'), ('Item', 30, 'in'), ('Category', 17, 'in'), ('Unit', 9, 'in'), ('Buy price (KES)', 12, 'in'), ('Sell price (KES)', 12, 'in'), ('VAT class', 12, 'in'),
      ('Reorder level', 10, 'in'), ('Opening stock', 10, 'in'), ('Stock in', 10, 'f'), ('Sold', 10, 'f'), ('On hand', 10, 'f'), ('Status', 10, 'f'), ('Margin', 9, 'f'), ('Stock value (KES)', 14, 'f')]
sheet_head(ws, 'Items', 'Every product the shop sells. Stock on hand, margin and value update from Stock in and Daily sales.', len(IC)); headers(ws, IC)
body(ws, IC, CAP['items'], {5: MONEY, 6: MONEY, 8: QTY, 9: QTY, 10: QTY, 11: QTY, 12: QTY, 14: PCT, 15: MONEY})
for k, col in zip(['SKU', 'Name', 'Category', 'Unit', 'Buy', 'Sell', 'VAT', 'Reorder', 'Opening', 'In', 'Sold', 'OnHand', 'Status'], 'ABCDEFGHIJKLM'):
    name('Items_' + k, col_range('Items', col, CAP['items']))
name('SKUList', f"OFFSET('Items'!$A${H0},0,0,MAX(1,COUNTA('Items'!$A${H0}:$A${H0 + CAP['items'] - 1})),1)")
for i, it in enumerate(ITEMS):
    r = H0 + i
    for c, v in enumerate(it, 1): ws.cell(r, c, v)
for r in range(H0, H0 + CAP['items']):
    ws[f'J{r}'] = f'=IF($A{r}="","",SUMIFS(StockIn_Qty,StockIn_SKU,$A{r}))'
    ws[f'K{r}'] = f'=IF($A{r}="","",SUMIFS(Sales_Qty,Sales_SKU,$A{r}))'
    ws[f'L{r}'] = f'=IF($A{r}="","",I{r}+J{r}-K{r})'
    ws[f'M{r}'] = f'=IF($A{r}="","",IF(L{r}<=H{r},"Reorder","OK"))'
    ws[f'N{r}'] = f'=IF(OR($A{r}="",F{r}=0),"",(F{r}-E{r})/F{r})'
    ws[f'O{r}'] = f'=IF($A{r}="","",L{r}*E{r})'
last = H0 + CAP['items'] - 1
dv_list(ws, '"Standard,Exempt,Zero-rated"', f'G{H0}:G{last}', 'Standard 16%, Exempt or Zero-rated')
dv = DataValidation(type='custom', formula1=f'COUNTIF($A${H0}:$A${last},A{H0})=1', allow_blank=True); dv.error = 'That SKU is already on the list'; ws.add_data_validation(dv); dv.add(f'A{H0}:A{last}')
dv = DataValidation(type='decimal', operator='greaterThanOrEqual', formula1='0', allow_blank=True); dv.error = 'Enter a price of 0 or more'; ws.add_data_validation(dv); dv.add(f'E{H0}:F{last}')
ws.conditional_formatting.add(f'M{H0}:M{last}', CellIsRule(operator='equal', formula=['"Reorder"'], fill=fill('FDE4E1'), font=Font(color='B42318', bold=True)))
ws.conditional_formatting.add(f'M{H0}:M{last}', CellIsRule(operator='equal', formula=['"OK"'], font=Font(color=TEAL_D)))
ws.conditional_formatting.add(f'F{H0}:F{last}', FormulaRule(formula=[f'AND($A{H0}<>"",$F{H0}<$E{H0})'], fill=fill('FDE4E1')))
ws.freeze_panes = 'C5'; ws.auto_filter.ref = f'A4:O{last}'
ws['A3'] = f'=COUNTA(Items_SKU)&" items · "&COUNTIF(Items_Status,"Reorder")&" to reorder"'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
ws['O3'] = '=SUM(O5:O204)'; ws['O3'].number_format = MONEY; ws['O3'].font = f(bold=True, color=INK); ws['N3'] = 'Stock value'; ws['N3'].font = f(size=9, color=MUTE); ws['N3'].alignment = Alignment(horizontal='right')
protect(ws); printing(ws, len(IC), H0 + len(ITEMS) + 2 if not SHOTS else 26)

# ------------------------------------------------------------------------------------------------ Stock in
ws = ws_stock
SC = [('Date', 12, 'in'), ('SKU', 11, 'in'), ('Item', 28, 'f'), ('Quantity', 10, 'in'), ('Unit cost (KES)', 12, 'in'), ('Total (KES)', 13, 'f'), ('Supplier', 26, 'in'), ('Supplier invoice no.', 16, 'in'), ('VAT class', 12, 'f'), ('Input VAT (KES)', 12, 'f')]
sheet_head(ws, 'Stock in', 'Goods received. Each row adds to stock on hand; the input VAT counts on the VAT summary.', len(SC)); headers(ws, SC)
body(ws, SC, CAP['stock'], {1: DATE, 4: QTY, 5: MONEY, 6: MONEY, 10: MONEY})
for k, col in zip(['Date', 'SKU', 'Qty', 'Total', 'VAT'], 'ABDFJ'): name('StockIn_' + k, col_range('Stock in', col, CAP['stock']))
for i, (d, s, q, cost, sup, inv) in enumerate(stock):
    r = H0 + i; ws[f'A{r}'] = d; ws[f'B{r}'] = s; ws[f'D{r}'] = q; ws[f'E{r}'] = cost; ws[f'G{r}'] = sup; ws[f'H{r}'] = inv
for r in range(H0, H0 + CAP['stock']):
    ws[f'C{r}'] = f'=IF($B{r}="","",IFERROR(INDEX(Items_Name,MATCH($B{r},Items_SKU,0)),"Check SKU"))'
    ws[f'F{r}'] = f'=IF($B{r}="","",D{r}*E{r})'
    ws[f'I{r}'] = f'=IF($B{r}="","",IFERROR(INDEX(Items_VAT,MATCH($B{r},Items_SKU,0)),""))'
    ws[f'J{r}'] = f'=IF($B{r}="","",IF(AND(VATRegistered="Yes",I{r}="Standard"),F{r}*VATRate/(1+VATRate),0))'
last = H0 + CAP['stock'] - 1
dv_list(ws, 'SKUList', f'B{H0}:B{last}', 'Pick the item code')
dv = DataValidation(type='date', operator='between', formula1='DATE(2020,1,1)', formula2='DATE(2100,12,31)', allow_blank=True); dv.error = 'Enter a date, e.g. 24/12/2026'; ws.add_data_validation(dv); dv.add(f'A{H0}:A{last}')
dv = DataValidation(type='whole', operator='greaterThan', formula1='0', allow_blank=True); dv.error = 'Quantity must be a whole number above 0'; ws.add_data_validation(dv); dv.add(f'D{H0}:D{last}')
ws.conditional_formatting.add(f'C{H0}:C{last}', CellIsRule(operator='equal', formula=['"Check SKU"'], fill=fill('FDE4E1'), font=Font(color='B42318', bold=True)))
ws.freeze_panes = 'A5'; ws.auto_filter.ref = f'A4:J{last}'
ws['A3'] = '=COUNT(StockIn_Date)&" deliveries recorded"'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
ws['E3'] = 'Total'; ws['E3'].alignment = Alignment(horizontal='right'); ws['E3'].font = f(size=9, color=MUTE); ws['F3'] = '=SUBTOTAL(9,StockIn_Total)'; ws['F3'].number_format = MONEY; ws['F3'].font = f(bold=True)
ws['I3'] = 'Input VAT'; ws['I3'].alignment = Alignment(horizontal='right'); ws['I3'].font = f(size=9, color=MUTE); ws['J3'] = '=SUBTOTAL(9,StockIn_VAT)'; ws['J3'].number_format = MONEY; ws['J3'].font = f(bold=True)
protect(ws); printing(ws, len(SC), H0 + len(stock) + 2 if not SHOTS else 30)

# ------------------------------------------------------------------------------------------------ Offers (defined before sales formulas refer to it)
ws = ws_off
OC = [('#', 5, 'f'), ('Offer', 34, 'in'), ('Type', 14, 'in'), ('Applies to (SKU, category or ALL)', 18, 'in'), ('Start date', 12, 'in'), ('End date', 12, 'in'), ('From (time)', 10, 'in'),
      ('To (time)', 10, 'in'), ('% off', 8, 'in'), ('Buy X', 7, 'in'), ('Get Y free', 8, 'in'), ('Applies to (item)', 24, 'f'), ('Status', 11, 'f'), ('Times used', 9, 'f'), ('Discount given (KES)', 13, 'f')]
sheet_head(ws, 'Offers', 'Offers apply themselves to Daily sales inside their dates (and hours, for a happy hour). If two offers match a sale, the lower one on this list applies.', len(OC)); headers(ws, OC)
body(ws, OC, CAP['offers'], {5: DATE, 6: DATE, 7: TIME, 8: TIME, 9: PCT, 10: QTY, 11: QTY, 14: QTY, 15: MONEY})
for k, col in zip(['Name', 'Type', 'Applies', 'Start', 'End', 'From', 'To', 'Pct', 'X', 'Y'], 'BCDEFGHIJK'): name('Offers_' + k, col_range('Offers', col, CAP['offers']))
for i, o in enumerate(OFFERS):
    r = H0 + i
    for c, v in zip('BCDEFGHIJK', o):
        if v is not None: ws[f'{c}{r}'] = v
for r in range(H0, H0 + CAP['offers']):
    ws[f'A{r}'] = f'=IF(B{r}="","",ROW()-{H0 - 1})'
    ws[f'L{r}'] = f'=IF(B{r}="","",IF(D{r}="ALL","All items",IFERROR(INDEX(Items_Name,MATCH(D{r},Items_SKU,0)),IF(COUNTIF(Items_Category,D{r})>0,"All "&LOWER(D{r}),"Check: no such SKU or category"))))'
    ws[f'M{r}'] = f'=IF(B{r}="","",IF(AsAt<E{r},"Upcoming",IF(AsAt>F{r},"Ended","Running")))'
    ws[f'N{r}'] = f'=IF(B{r}="","",COUNTIF(Sales_OfferRow,ROW()))'
    ws[f'O{r}'] = f'=IF(B{r}="","",SUMIF(Sales_OfferRow,ROW(),Sales_Discount))'
last = H0 + CAP['offers'] - 1
dv_list(ws, '"Percent off,Buy X get Y,Happy hour"', f'C{H0}:C{last}', 'Percent off: set % off. Buy X get Y: set Buy X and Get Y. Happy hour: set % off and the hours.')
dv = DataValidation(type='decimal', operator='between', formula1='0', formula2='0.9', allow_blank=True); dv.error = 'Use a percentage between 0% and 90%'; ws.add_data_validation(dv); dv.add(f'I{H0}:I{last}')
ws.conditional_formatting.add(f'M{H0}:M{last}', CellIsRule(operator='equal', formula=['"Running"'], fill=fill('DDF4F2'), font=Font(color=TEAL_D, bold=True)))
ws.conditional_formatting.add(f'M{H0}:M{last}', CellIsRule(operator='equal', formula=['"Ended"'], font=Font(color=MUTE)))
ws.conditional_formatting.add(f'L{H0}:L{last}', FormulaRule(formula=[f'LEFT(L{H0},6)="Check:"'], fill=fill('FDE4E1')))
ws.freeze_panes = 'C5'
ws['A3'] = '=COUNTIF(M5:M44,"Running")&" running · "&COUNTIF(M5:M44,"Upcoming")&" upcoming"'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
ws['N3'] = 'Total'; ws['N3'].alignment = Alignment(horizontal='right'); ws['N3'].font = f(size=9, color=MUTE); ws['O3'] = '=SUM(O5:O44)'; ws['O3'].number_format = MONEY; ws['O3'].font = f(bold=True)
protect(ws); printing(ws, len(OC), H0 + len(OFFERS) + 2 if not SHOTS else 16)
name('Items_Category', col_range('Items', 'C', CAP['items']))

# ------------------------------------------------------------------------------------------------ Daily sales
ws = ws_sales
DC = [('Date', 12, 'in'), ('Time', 7, 'in'), ('SKU', 10, 'in'), ('Item', 24, 'f'), ('Category', 14, 'f'), ('Qty', 6, 'in'), ('Price (KES)', 10, 'f'), ('Gross (KES)', 11, 'f'), ('Offer applied', 31, 'f'),
      ('Discount (KES)', 10, 'f'), ('Total (KES)', 11, 'f'), ('Paid by', 9, 'in'), ('M-Pesa code', 12, 'in'), ('Loyalty phone', 13, 'in'), ('Credit customer', 22, 'in'), ('VAT class', 10, 'f'),
      ('VAT (KES)', 9, 'f'), ('Cost (KES)', 10, 'f'), ('Profit (KES)', 10, 'f'), ('Offer ref', 6, 'f')]
sheet_head(ws, 'Daily sales', 'One row per item sold. Prices, offers, VAT, cost and profit fill in from Items and Offers. Prices include VAT.', len(DC)); headers(ws, DC)
body(ws, DC, CAP['sales'], {1: DATE, 2: TIME, 6: QTY, 7: MONEY, 8: MONEY, 10: '#,##0.00;-#,##0.00;"–"', 11: MONEY, 17: MONEY, 18: MONEY, 19: MONEY, 20: '0;-0;;@'})
for k, col in zip(['Date', 'Time', 'SKU', 'Category', 'Qty', 'Gross', 'Discount', 'Total', 'Payment', 'Phone', 'Customer', 'VATClass', 'VAT', 'Cost', 'Profit', 'OfferRow'], 'ABCEFHJKLNOPQRST'):
    name('Sales_' + k, col_range('Daily sales', col, CAP['sales']))
for i, (d, t, s, q, pay, code, phone, cust) in enumerate(sales):
    r = H0 + i; ws[f'A{r}'] = d; ws[f'B{r}'] = t; ws[f'C{r}'] = s; ws[f'F{r}'] = q; ws[f'L{r}'] = pay
    if code: ws[f'M{r}'] = code
    if phone: ws[f'N{r}'] = phone
    if cust: ws[f'O{r}'] = cust
OFF = f'Offers!$B$1:$B${H0 + CAP["offers"]}'
oi = lambda col: f'INDEX(Offers!${col}$1:${col}${H0 + CAP["offers"]},T{{r}})'
for r in range(H0, H0 + CAP['sales']):
    lk = lambda nm: f'INDEX(Items_{nm},MATCH($C{r},Items_SKU,0))'
    ws[f'D{r}'] = f'=IF($C{r}="","",IFERROR({lk("Name")},"Check SKU"))'
    ws[f'E{r}'] = f'=IF($C{r}="","",IFERROR({lk("Category")},""))'
    ws[f'G{r}'] = f'=IF($C{r}="","",IFERROR({lk("Sell")},0))'
    ws[f'H{r}'] = f'=IF($C{r}="","",F{r}*G{r})'
    ws[f'T{r}'] = (f'=IF($C{r}="",0,SUMPRODUCT(MAX(((Offers_Applies=$C{r})+(Offers_Applies=$E{r})+(Offers_Applies="ALL")>0)'
                   f'*(Offers_Start<=$A{r})*(Offers_End>=$A{r})*((Offers_Type<>"Happy hour")+((Offers_From<=$B{r})*(Offers_To>=$B{r}))>0)*(Offers_Name<>"")*ROW(Offers_Name))))')
    ws[f'I{r}'] = f'=IF(OR($C{r}="",T{r}=0),"",{oi("B").format(r=r)})'
    ws[f'J{r}'] = (f'=IF($C{r}="","",IF(T{r}=0,0,IF({oi("C").format(r=r)}="Buy X get Y",'
                   f'INT(F{r}/({oi("J").format(r=r)}+{oi("K").format(r=r)}))*{oi("K").format(r=r)}*G{r},ROUND(H{r}*{oi("I").format(r=r)},2))))')
    ws[f'K{r}'] = f'=IF($C{r}="","",H{r}-J{r})'
    ws[f'P{r}'] = f'=IF($C{r}="","",IFERROR({lk("VAT")},""))'
    ws[f'Q{r}'] = f'=IF($C{r}="","",IF(AND(VATRegistered="Yes",P{r}="Standard"),ROUND(K{r}*VATRate/(1+VATRate),2),0))'
    ws[f'R{r}'] = f'=IF($C{r}="","",IFERROR(F{r}*{lk("Buy")}/IF(AND(VATRegistered="Yes",P{r}="Standard"),1+VATRate,1),0))'
    ws[f'S{r}'] = f'=IF($C{r}="","",K{r}-Q{r}-R{r})'
last = H0 + CAP['sales'] - 1
dv_list(ws, 'SKUList', f'C{H0}:C{last}', 'Pick the item code from Items')
dv_list(ws, '"M-Pesa,Cash,Credit"', f'L{H0}:L{last}', 'M-Pesa, Cash or Credit')
dv_list(ws, f"OFFSET('Credit customers'!$A${H0},0,0,MAX(1,COUNTA('Credit customers'!$A${H0}:$A${H0 + CAP['credit'] - 1})),1)", f'O{H0}:O{last}', 'For credit sales: pick the customer')
dv = DataValidation(type='date', operator='between', formula1='DATE(2020,1,1)', formula2='DATE(2100,12,31)', allow_blank=True); dv.error = 'Enter a date, e.g. 24/12/2026'; ws.add_data_validation(dv); dv.add(f'A{H0}:A{last}')
dv = DataValidation(type='time', operator='between', formula1='0', formula2='0.99999', allow_blank=True); dv.error = 'Enter a time, e.g. 18:30'; ws.add_data_validation(dv); dv.add(f'B{H0}:B{last}')
dv = DataValidation(type='whole', operator='greaterThan', formula1='0', allow_blank=True); dv.error = 'Quantity must be a whole number above 0'; ws.add_data_validation(dv); dv.add(f'F{H0}:F{last}')
dv = DataValidation(type='textLength', operator='lessThanOrEqual', formula1='14', allow_blank=True); dv.prompt = 'Customer phone for loyalty points, e.g. 0712 345 678'; dv.promptTitle = 'Loyalty'; ws.add_data_validation(dv); dv.add(f'N{H0}:N{last}')
ws.conditional_formatting.add(f'D{H0}:D{last}', CellIsRule(operator='equal', formula=['"Check SKU"'], fill=fill('FDE4E1'), font=Font(color='B42318', bold=True)))
ws.conditional_formatting.add(f'O{H0}:O{last}', FormulaRule(formula=[f'AND($L{H0}="Credit",$O{H0}="")'], fill=fill('FDE4E1')))
ws.conditional_formatting.add(f'I{H0}:J{last}', FormulaRule(formula=[f'$T{H0}>0'], fill=fill('FFF4D6'), font=Font(color='8A5A00')))
ws.freeze_panes = 'D5'; ws.auto_filter.ref = f'A4:T{last}'
ws.column_dimensions['T'].hidden = False
ws['A3'] = '=COUNT(Sales_Date)&" lines · latest "&TEXT(AsAt,"dd mmm yyyy")'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
for c, lab, rng in [('J', 'Discounts', 'Sales_Discount'), ('K', 'Sales', 'Sales_Total'), ('Q', 'VAT', 'Sales_VAT'), ('S', 'Profit', 'Sales_Profit')]:
    ws[f'{c}3'] = f'=SUBTOTAL(9,{rng})'; ws[f'{c}3'].number_format = MONEY; ws[f'{c}3'].font = f(bold=True, color=INK)
ws['I3'] = 'Totals (follow filters)'; ws['I3'].font = f(size=9, color=MUTE); ws['I3'].alignment = Alignment(horizontal='right')
if SHOTS:
    for r in range(H0, H0 + len(sales) - 26): ws.row_dimensions[r].hidden = True
protect(ws); printing(ws, len(DC), H0 + len(sales) + 1)

# ------------------------------------------------------------------------------------------------ Loyalty
ws = ws_loy
LC = [('Phone', 14, 'in'), ('Name', 18, 'in'), ('Spent (KES)', 12, 'f'), ('Points earned', 10, 'f'), ('Points used', 9, 'in'), ('Points balance', 10, 'f'), ('Tier', 9, 'f'), ('Can redeem?', 10, 'f'),
      ('Last visit', 12, 'f'), ('SMS message (ready to send)', 62, 'f'), ('SMS #', 6, 'f')]
sheet_head(ws, 'Loyalty', 'Points come from Daily sales by phone number. Tiers and the SMS message are worked out; the SMS list on the right holds only customers who can redeem.', 15); headers(ws, LC)
body(ws, LC, CAP['loyal'], {3: MONEY, 4: QTY, 5: QTY, 6: QTY, 9: DATE})
for i, (ph, nm) in enumerate(LOYAL):
    ws[f'A{H0 + i}'] = ph; ws[f'B{H0 + i}'] = nm
    if i in (0, 4, 7):
        earned = int(sum(x[3] * price[x[2]] for x in sales if x[6] == ph) // 100)
        ws[f'E{H0 + i}'] = int(earned * 0.6 // 10 * 10)
for r in range(H0, H0 + CAP['loyal']):
    ws[f'C{r}'] = f'=IF($A{r}="","",SUMIFS(Sales_Total,Sales_Phone,$A{r}))'
    ws[f'D{r}'] = f'=IF($A{r}="","",INT(C{r}/100)*PointsPer100)'
    ws[f'F{r}'] = f'=IF($A{r}="","",D{r}-E{r})'
    ws[f'G{r}'] = f'=IF($A{r}="","",IF(D{r}>=GoldFrom,"Gold",IF(D{r}>=SilverFrom,"Silver","Bronze")))'
    ws[f'H{r}'] = f'=IF($A{r}="","",IF(F{r}>=RedeemFrom,"Yes","Not yet"))'
    ws[f'I{r}'] = f'=IF($A{r}="","",IF(COUNTIF(Sales_Phone,$A{r})=0,"",SUMPRODUCT(MAX((Sales_Phone=$A{r})*Sales_Date))))'
    ws[f'J{r}'] = (f'=IF($A{r}="","",IF(H{r}="Yes",ShopName&": Habari "&B{r}&"! Una pointi "&F{r}&" (KES "&TEXT(F{r}*PointValue,"#,##0")&"). Zitumie ukinunua tena. / You have "&F{r}&" points to spend.",'
                   f'ShopName&": Asante "&B{r}&"! Pointi zako: "&F{r}&". Ukifikisha "&RedeemFrom&" utapata punguzo. / Thank you! Points: "&F{r}&"."))')
    ws[f'K{r}'] = f'=IF(H{r}="Yes",COUNTIF($H${H0}:H{r},"Yes"),"")'
    ws[f'J{r}'].alignment = Alignment(wrap_text=True, vertical='top')
last = H0 + CAP['loyal'] - 1
ws.conditional_formatting.add(f'G{H0}:G{last}', CellIsRule(operator='equal', formula=['"Gold"'], fill=fill('FFF1CC'), font=Font(color='8A5A00', bold=True)))
ws.conditional_formatting.add(f'G{H0}:G{last}', CellIsRule(operator='equal', formula=['"Silver"'], fill=fill('EEF1F5'), font=Font(color='4A5568', bold=True)))
ws.conditional_formatting.add(f'H{H0}:H{last}', CellIsRule(operator='equal', formula=['"Yes"'], font=Font(color=TEAL_D, bold=True)))
dv = DataValidation(type='custom', formula1=f'COUNTIF($A${H0}:$A${last},A{H0})=1', allow_blank=True); dv.error = 'That phone number is already on the list'; ws.add_data_validation(dv); dv.add(f'A{H0}:A{last}')
dv = DataValidation(type='custom', formula1=f'E{H0}<=D{H0}', allow_blank=True); dv.error = 'A customer cannot use more points than they have earned'; ws.add_data_validation(dv); dv.add(f'E{H0}:E{last}')
# SMS-ready list
for c, w in zip('MNO', [4, 14, 62]): ws.column_dimensions[c].width = w
for c, h in zip('MNO', ['#', 'Send to', 'Message']):
    x = ws[f'{c}4']; x.value = h; x.font = f(bold=True, color='FFFFFF', size=10); x.fill = fill(TEAL_D); x.alignment = Alignment(horizontal='center', vertical='center'); x.border = BOX
ws['M3'] = '="SMS list: "&COUNTIF(H5:H304,"Yes")&" customers can redeem"'; ws['M3'].font = f(size=10, bold=True, color=NAVY)
for k in range(1, 61):
    r = H0 + k - 1
    ws[f'M{r}'] = f'=IF({k}>COUNTIF($H${H0}:$H${last},"Yes"),"",{k})'
    ws[f'N{r}'] = f'=IF(M{r}="","",INDEX($A${H0}:$A${last},MATCH({k},$K${H0}:$K${last},0)))'
    ws[f'O{r}'] = f'=IF(M{r}="","",INDEX($J${H0}:$J${last},MATCH({k},$K${H0}:$K${last},0)))'
    for c in 'MNO': ws[f'{c}{r}'].fill = fill(CALC); ws[f'{c}{r}'].border = BOX; ws[f'{c}{r}'].font = f(size=10, color=INK); ws[f'{c}{r}'].alignment = Alignment(wrap_text=True, vertical='top')
ws['A3'] = '=COUNTA(A5:A304)&" members · "&COUNTIF(G5:G304,"Gold")&" Gold, "&COUNTIF(G5:G304,"Silver")&" Silver"'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
ws.freeze_panes = 'C5'; ws.auto_filter.ref = f'A4:K{last}'
protect(ws); printing(ws, 15, H0 + len(LOYAL) + 1 if not SHOTS else 24)

# ------------------------------------------------------------------------------------------------ Credit customers
ws = ws_cr
CC = [('Customer', 28, 'in'), ('Phone', 13, 'in'), ('Credit limit (KES)', 11, 'in'), ('Sold on credit', 12, 'f'), ('Paid', 11, 'f'), ('Balance', 12, 'f'), ('0–30 days', 11, 'f'), ('31–60 days', 11, 'f'),
      ('61–90 days', 11, 'f'), ('Over 90 days', 11, 'f'), ('Status', 14, 'f')]
sheet_head(ws, 'Credit customers', 'Credit sales come from Daily sales (Paid by = Credit). Record payments on the right. Ageing treats payments as clearing the oldest debt first.', 16); headers(ws, CC)
DASH = '#,##0.00;[Red]-#,##0.00;"–"'
body(ws, CC, CAP['credit'], {3: MONEY, 4: MONEY, 5: MONEY, 6: MONEY, 7: DASH, 8: DASH, 9: DASH, 10: DASH})
name('Credit_Name', col_range('Credit customers', 'A', CAP['credit']))
for i, (nm, ph, lim) in enumerate(CREDIT):
    ws[f'A{H0 + i}'] = nm; ws[f'B{H0 + i}'] = ph; ws[f'C{H0 + i}'] = lim
sales_by = lambda r, a, b: (f'SUMIFS(Sales_Total,Sales_Customer,$A{r},Sales_Payment,"Credit",Sales_Date,">"&(AsAt-{b}),Sales_Date,"<="&(AsAt-{a}))')
for r in range(H0, H0 + CAP['credit']):
    ws[f'D{r}'] = f'=IF($A{r}="","",SUMIFS(Sales_Total,Sales_Customer,$A{r},Sales_Payment,"Credit"))'
    ws[f'E{r}'] = f'=IF($A{r}="","",SUMIFS(CPay_Amount,CPay_Customer,$A{r}))'
    ws[f'F{r}'] = f'=IF($A{r}="","",D{r}-E{r})'
    ws[f'G{r}'] = f'=IF($A{r}="","",MAX(0,MIN(F{r},{sales_by(r, 0, 31)})))'
    ws[f'H{r}'] = f'=IF($A{r}="","",MAX(0,MIN(F{r}-G{r},{sales_by(r, 31, 61)})))'
    ws[f'I{r}'] = f'=IF($A{r}="","",MAX(0,MIN(F{r}-G{r}-H{r},{sales_by(r, 61, 91)})))'
    ws[f'J{r}'] = f'=IF($A{r}="","",MAX(0,F{r}-G{r}-H{r}-I{r}))'
    ws[f'K{r}'] = f'=IF($A{r}="","",IF(F{r}<=0,"Cleared",IF(AND(C{r}>0,F{r}>C{r}),"Over limit",IF(I{r}+J{r}>0,"Overdue","Owing"))))'
last = H0 + CAP['credit'] - 1
ws.conditional_formatting.add(f'K{H0}:K{last}', CellIsRule(operator='equal', formula=['"Over limit"'], fill=fill('FDE4E1'), font=Font(color='B42318', bold=True)))
ws.conditional_formatting.add(f'K{H0}:K{last}', CellIsRule(operator='equal', formula=['"Overdue"'], fill=fill('FFF1CC'), font=Font(color='8A5A00', bold=True)))
ws.conditional_formatting.add(f'K{H0}:K{last}', CellIsRule(operator='equal', formula=['"Cleared"'], font=Font(color=TEAL_D)))
tot = H0 + len(CREDIT) + 1
ws['A3'] = '="Owed to the shop: KES "&TEXT(SUM(F5:F64),"#,##0")&" · over limit: "&COUNTIF(K5:K64,"Over limit")'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
# payments received (to the right)
PC = [('Date', 12, 'in'), ('Customer', 28, 'in'), ('Amount (KES)', 12, 'in'), ('Paid by', 10, 'in')]
for i, (h, w, k) in enumerate(PC):
    col = 13 + i; c = ws.cell(4, col, h); c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(NAVY); c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = BOX
    ws.column_dimensions[L(col)].width = w
ws.column_dimensions['L'].width = 3
ws['M3'] = 'Payments received'; ws['M3'].font = f(size=10, bold=True, color=NAVY)
for r in range(H0, H0 + CAP['cpay']):
    for i in range(4):
        c = ws.cell(r, 13 + i); c.border = BOX; c.protection = Protection(locked=False); c.font = f(size=10, color=BODY)
    ws[f'M{r}'].number_format = DATE; ws[f'O{r}'].number_format = MONEY
for i, (d, nm, amt, by) in enumerate(cpay):
    r = H0 + i; ws[f'M{r}'] = d; ws[f'N{r}'] = nm; ws[f'O{r}'] = amt; ws[f'P{r}'] = by
name('CPay_Customer', col_range('Credit customers', 'N', CAP['cpay'])); name('CPay_Amount', col_range('Credit customers', 'O', CAP['cpay']))
plast = H0 + CAP['cpay'] - 1
dv_list(ws, f"OFFSET($A${H0},0,0,MAX(1,COUNTA($A${H0}:$A${last})),1)", f'N{H0}:N{plast}', 'Pick the customer')
dv_list(ws, '"M-Pesa,Cash"', f'P{H0}:P{plast}')
ws.freeze_panes = 'B5'
protect(ws); printing(ws, 16, H0 + max(len(CREDIT), 20) if not SHOTS else 22)

# ------------------------------------------------------------------------------------------------ Expenses
ws = ws_exp
EC = [('Date', 12, 'in'), ('Category', 20, 'in'), ('Description', 36, 'in'), ('Amount (KES)', 13, 'in'), ('Paid by', 10, 'in'), ('Month', 12, 'f')]
sheet_head(ws, 'Expenses', 'Running costs of the shop. Stock bought for resale goes on Stock in, not here.', len(EC)); headers(ws, EC)
body(ws, EC, CAP['exp'], {1: DATE, 4: MONEY, 6: 'mmm yyyy'})
for k, col in zip(['Date', 'Category', 'Amount'], 'ABD'): name('Exp_' + k, col_range('Expenses', col, CAP['exp']))
for i, (d, cat, desc, amt, by) in enumerate(expenses):
    r = H0 + i; ws[f'A{r}'] = d; ws[f'B{r}'] = cat; ws[f'C{r}'] = desc; ws[f'D{r}'] = amt; ws[f'E{r}'] = by
for r in range(H0, H0 + CAP['exp']): ws[f'F{r}'] = f'=IF(A{r}="","",DATE(YEAR(A{r}),MONTH(A{r}),1))'
last = H0 + CAP['exp'] - 1
dv_list(ws, '"Rent,Electricity,Water,Wages,Transport,Airtime and data,M-Pesa charges,Licences and permits,Repairs,Security,Other"', f'B{H0}:B{last}')
dv_list(ws, '"M-Pesa,Cash"', f'E{H0}:E{last}')
dv = DataValidation(type='date', operator='between', formula1='DATE(2020,1,1)', formula2='DATE(2100,12,31)', allow_blank=True); dv.error = 'Enter a date'; ws.add_data_validation(dv); dv.add(f'A{H0}:A{last}')
ws.freeze_panes = 'A5'; ws.auto_filter.ref = f'A4:F{last}'
ws['A3'] = '=COUNT(Exp_Date)&" expenses recorded"'; ws['A3'].font = f(size=10, bold=True, color=NAVY)
ws['C3'] = 'Total (follows filters)'; ws['C3'].alignment = Alignment(horizontal='right'); ws['C3'].font = f(size=9, color=MUTE); ws['D3'] = '=SUBTOTAL(9,Exp_Amount)'; ws['D3'].number_format = MONEY; ws['D3'].font = f(bold=True)
protect(ws); printing(ws, len(EC), H0 + len(expenses) + 1 if not SHOTS else 30, landscape=False)

# ------------------------------------------------------------------------------------------------ Summary
ws = ws_sum; ws.sheet_view.showGridLines = False
for c, w in zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', [3, 30, 15, 15, 3, 24, 11, 13, 13, 3, 24, 11, 11, 3, 13, 13, 13, 13, 13]): ws.column_dimensions[c].width = w
for c in range(1, 20):
    for r in (1, 2, 3): ws.cell(r, c).fill = fill(PAPER)
    ws.cell(1, c).border = Border(top=Side(style='thick', color=TEAL))
ws['B1'] = 'Summary'; ws['B1'].font = f(size=18, bold=True, color=INK)
ws['B2'] = 'Daily and monthly results, best sellers, slow movers, stock to reorder and VAT. Change the day in C5 to look back.'; ws['B2'].font = f(size=10, color=MUTE)
ws['M1'] = '=ShopName'; ws['M1'].font = f(size=10, bold=True, color=NAVY); ws['M1'].alignment = Alignment(horizontal='right')
def sec(cell, text, colour=NAVY):
    ws[cell] = text; ws[cell].font = f(size=12, bold=True, color=colour)
def kv(r, label, formula, fmt=MONEY, col='B', vcol='C', bold=False):
    ws[f'{col}{r}'] = label; ws[f'{col}{r}'].font = f(size=10.5, color=BODY, bold=bold); ws[f'{col}{r}'].border = Border(bottom=thin)
    c = ws[f'{vcol}{r}']; c.value = formula; c.number_format = fmt; c.font = f(size=10.5, color=INK, bold=bold); c.fill = fill(CALC); c.border = Border(bottom=thin); c.alignment = Alignment(horizontal='right')
ws['B5'] = 'Day'; ws['B5'].font = f(bold=True, color=INK)
ws['C5'] = '=AsAt'; ws['C5'].number_format = DATE; ws['C5'].protection = Protection(locked=False); ws['C5'].border = BOX; ws['C5'].font = f(bold=True, color=INK)
ws['B6'] = 'Month'; ws['B6'].font = f(bold=True, color=INK)
ws['C6'] = '=DATE(YEAR(C5),MONTH(C5),1)'; ws['C6'].number_format = 'mmmm yyyy'; ws['C6'].fill = fill(CALC); ws['C6'].border = BOX
ws['D6'] = '=EOMONTH(C5,0)'; ws['D6'].number_format = DATE; ws['D6'].font = f(color=MUTE, size=9)
name('SumDay', "'Summary'!$C$5"); name('SumFrom', "'Summary'!$C$6"); name('SumTo', "'Summary'!$D$6")
D = 'Sales_Date,SumDay'; M = 'Sales_Date,">="&SumFrom,Sales_Date,"<="&SumTo'
ws['C8'] = 'Day'; ws['D8'] = 'Month'
for c in ('C8', 'D8'): ws[c].font = f(bold=True, color='FFFFFF', size=10); ws[c].fill = fill(TEAL_D); ws[c].alignment = Alignment(horizontal='center')
sec('B8', 'Results')
ROWS = [('Sales (incl. VAT)', 'SUMIFS(Sales_Total,{})'), ('Discounts given', 'SUMIFS(Sales_Discount,{})'), ('VAT on sales', 'SUMIFS(Sales_VAT,{})'), ('Cost of goods sold', 'SUMIFS(Sales_Cost,{})'),
        ('Gross profit', 'SUMIFS(Sales_Profit,{})'), ('Expenses', 'SUMIFS(Exp_Amount,{e})'), ('Net profit', '{gp}-{ex}'), ('Paid by M-Pesa', 'SUMIFS(Sales_Total,{},Sales_Payment,"M-Pesa")'),
        ('Paid in cash', 'SUMIFS(Sales_Total,{},Sales_Payment,"Cash")'), ('Sold on credit', 'SUMIFS(Sales_Total,{},Sales_Payment,"Credit")'), ('Lines sold', 'COUNTIFS({},Sales_SKU,"<>")'),
        ('Gross margin', 'IF({s}=0,0,{gp}/{s})')]
for i, (lab, tpl) in enumerate(ROWS):
    r = 9 + i; ws[f'B{r}'] = lab; ws[f'B{r}'].font = f(size=10.5, color=BODY, bold=lab in ('Gross profit', 'Net profit')); ws[f'B{r}'].border = Border(bottom=thin)
    for col, crit, ecrit in [('C', D, 'Exp_Date,SumDay'), ('D', M, 'Exp_Date,">="&SumFrom,Exp_Date,"<="&SumTo')]:
        fml = tpl.format(crit, e=ecrit, gp=f'{col}13', ex=f'{col}14', s=f'{col}9')
        c = ws[f'{col}{r}']; c.value = '=' + fml; c.number_format = PCT if lab == 'Gross margin' else (QTY if lab == 'Lines sold' else MONEY)
        c.fill = fill(CALC); c.border = Border(bottom=thin); c.alignment = Alignment(horizontal='right'); c.font = f(size=10.5, color=INK, bold=lab in ('Gross profit', 'Net profit'))
ws.conditional_formatting.add('C15:D15', CellIsRule(operator='lessThan', formula=['0'], font=Font(color='B42318', bold=True)))
# VAT summary for the month
sec('B23', 'VAT summary for the month')
ws['B24'] = '=IF(VATRegistered="Yes","For your VAT3 return on iTax (simplified; check with your accountant)","Not registered for VAT: VAT is shown as zero")'; ws['B24'].font = f(size=9, color=MUTE)
VR = [('Standard-rated sales (incl. VAT)', 'SUMIFS(Sales_Total,' + M + ',Sales_VATClass,"Standard")'), ('Output VAT', 'SUMIFS(Sales_VAT,' + M + ')'),
      ('Zero-rated sales', 'SUMIFS(Sales_Total,' + M + ',Sales_VATClass,"Zero-rated")'), ('Exempt sales', 'SUMIFS(Sales_Total,' + M + ',Sales_VATClass,"Exempt")'),
      ('Input VAT on stock bought', 'SUMIFS(StockIn_VAT,StockIn_Date,">="&SumFrom,StockIn_Date,"<="&SumTo)'), ('VAT payable (refundable if negative)', 'C26-C29')]
for i, (lab, fml) in enumerate(VR): kv(25 + i, lab, '=' + fml, bold=lab.startswith('VAT payable'))
# best sellers and slow movers (this month)
sec('F4', 'Best sellers this month', TEAL_D); sec('K4', 'Slow movers this month', CORAL)
for col0, hdrs in [('F', ['Item', 'Qty', 'Sales', 'Profit']), ('K', ['Item', 'Qty', 'Sales'])]:
    for j, h in enumerate(hdrs):
        c = ws.cell(5, ord(col0) - 64 + j, h); c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(TEAL_D if col0 == 'F' else CORAL); c.alignment = Alignment(horizontal='center')
# helper table, one row per item (columns O to S), drives the rankings
HR0 = 6; HN = CAP['items']
for j, h in enumerate(['SKU', 'Qty this month', 'Sales this month', 'Profit this month', 'Rank key']):
    c = ws.cell(HR0 - 1, 15 + j, h); c.font = f(bold=True, color='FFFFFF', size=9); c.fill = fill(MUTE); c.alignment = Alignment(horizontal='center', wrap_text=True)
ws['O4'] = 'Working table (by item)'; ws['O4'].font = f(size=9, color=MUTE)
for k in range(HN):
    r = HR0 + k; ir = H0 + k
    ws[f'O{r}'] = f'=IF(Items!$A${ir}="","",Items!$A${ir})'
    ws[f'P{r}'] = f'=IF(O{r}="","",SUMIFS(Sales_Qty,Sales_SKU,O{r},{M}))'
    ws[f'Q{r}'] = f'=IF(O{r}="","",SUMIFS(Sales_Total,Sales_SKU,O{r},{M}))'
    ws[f'R{r}'] = f'=IF(O{r}="","",SUMIFS(Sales_Profit,Sales_SKU,O{r},{M}))'
    ws[f'S{r}'] = f'=IF(O{r}="","",Q{r}+ROW()/1000000)'
    for c in 'OPQRS': ws[f'{c}{r}'].font = f(size=9, color=MUTE); ws[f'{c}{r}'].number_format = MONEY if c in 'QR' else (QTY if c == 'P' else '0.000000')
HK = f'$S${HR0}:$S${HR0 + HN - 1}'
pick = lambda col, k, fn: f'IFERROR(INDEX(${col}${HR0}:${col}${HR0 + HN - 1},MATCH({fn}({HK},{k}),{HK},0)),"")'
for k in range(1, 11):
    r = 5 + k
    ws[f'F{r}'] = f'=IFERROR(INDEX(Items_Name,MATCH({pick("O", k, "LARGE")},Items_SKU,0)),"")'
    ws[f'G{r}'] = f'={pick("P", k, "LARGE")}'; ws[f'H{r}'] = f'={pick("Q", k, "LARGE")}'; ws[f'I{r}'] = f'={pick("R", k, "LARGE")}'
    ws[f'K{r}'] = f'=IFERROR(INDEX(Items_Name,MATCH({pick("O", k, "SMALL")},Items_SKU,0)),"")'
    ws[f'L{r}'] = f'={pick("P", k, "SMALL")}'; ws[f'M{r}'] = f'={pick("Q", k, "SMALL")}'
    for c in 'FGHIKLM':
        x = ws[f'{c}{r}']; x.fill = fill(CALC); x.border = Border(bottom=thin); x.font = f(size=10, color=INK); x.number_format = QTY if c in 'GL' else (MONEY if c in 'HIM' else 'General')
# stock to reorder
sec('F18', 'Stock to reorder', CORAL)
for j, h in enumerate(['Item', 'On hand', 'Reorder at', 'Suggested order']):
    c = ws.cell(19, 6 + j, h); c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(CORAL); c.alignment = Alignment(horizontal='center')
# reorder sequence in the working table (column T)
ws.cell(HR0 - 1, 20, 'Reorder #').font = f(bold=True, color='FFFFFF', size=9); ws.cell(HR0 - 1, 20).fill = fill(MUTE)
ws.column_dimensions['T'].width = 9
for k in range(HN):
    r = HR0 + k; ir = H0 + k
    ws[f'T{r}'] = f'=IF(Items!$M${ir}="Reorder",COUNTIF(Items!$M${H0}:$M${ir},"Reorder"),"")'; ws[f'T{r}'].font = f(size=9, color=MUTE)
RK = f'$T${HR0}:$T${HR0 + HN - 1}'
for k in range(1, 13):
    r = 19 + k; m = f'MATCH({k},{RK},0)'
    ws[f'F{r}'] = f'=IFERROR(INDEX(Items_Name,{m}),"")'
    ws[f'G{r}'] = f'=IFERROR(INDEX(Items_OnHand,{m}),"")'
    ws[f'H{r}'] = f'=IFERROR(INDEX(Items_Reorder,{m}),"")'
    ws[f'I{r}'] = f'=IFERROR(MAX(INDEX(Items_Reorder,{m})*3-INDEX(Items_OnHand,{m}),INDEX(Items_Reorder,{m})),"")'
    for c in 'FGHI':
        x = ws[f'{c}{r}']; x.fill = fill(CALC); x.border = Border(bottom=thin); x.font = f(size=10, color=INK); x.number_format = 'General' if c == 'F' else QTY
ws['F33'] = '=IF(COUNTIF(Items_Status,"Reorder")>12,"…and "&(COUNTIF(Items_Status,"Reorder")-12)&" more on the Items sheet","")'; ws['F33'].font = f(size=9, color=MUTE)
# trends for the dashboard
sec('B33', 'Last 14 days')
for j, h in enumerate(['Day', 'Sales', 'Gross profit']):
    c = ws.cell(34, 2 + j, h); c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(TEAL_D); c.alignment = Alignment(horizontal='center')
for k in range(14):
    r = 35 + k
    ws[f'B{r}'] = f'=SumDay-{13 - k}'; ws[f'B{r}'].number_format = 'ddd dd mmm'
    ws[f'C{r}'] = f'=SUMIFS(Sales_Total,Sales_Date,B{r})'; ws[f'D{r}'] = f'=SUMIFS(Sales_Profit,Sales_Date,B{r})'
    for c in 'BCD': ws[f'{c}{r}'].fill = fill(CALC); ws[f'{c}{r}'].border = Border(bottom=thin); ws[f'{c}{r}'].font = f(size=10, color=INK)
    ws[f'C{r}'].number_format = ws[f'D{r}'].number_format = MONEY
sec('F36', 'Last 6 weeks (Monday to Sunday)')
for j, h in enumerate(['Week of', 'Sales', 'Gross profit', 'Expenses', 'Net profit']):
    c = ws.cell(37, 6 + j, h); c.font = f(bold=True, color='FFFFFF', size=10); c.fill = fill(TEAL_D); c.alignment = Alignment(horizontal='center')
for k in range(6):
    r = 38 + k
    ws[f'F{r}'] = f'=SumDay-WEEKDAY(SumDay,3)-{7 * (5 - k)}'; ws[f'F{r}'].number_format = 'dd mmm'
    ws[f'G{r}'] = f'=SUMIFS(Sales_Total,Sales_Date,">="&F{r},Sales_Date,"<="&(F{r}+6))'
    ws[f'H{r}'] = f'=SUMIFS(Sales_Profit,Sales_Date,">="&F{r},Sales_Date,"<="&(F{r}+6))'
    ws[f'I{r}'] = f'=SUMIFS(Exp_Amount,Exp_Date,">="&F{r},Exp_Date,"<="&(F{r}+6))'
    ws[f'J{r}'] = f'=H{r}-I{r}'
    for c in 'FGHIJ': ws[f'{c}{r}'].fill = fill(CALC); ws[f'{c}{r}'].border = Border(bottom=thin); ws[f'{c}{r}'].font = f(size=10, color=INK)
    for c in 'GHIJ': ws[f'{c}{r}'].number_format = MONEY
ws.column_dimensions['J'].width = 13
sec('F45', 'How customers paid this month')
for j, (lab, fml) in enumerate([('M-Pesa', '=D16'), ('Cash', '=D17'), ('Credit', '=D18')]):
    r = 46 + j; ws[f'F{r}'] = lab; ws[f'G{r}'] = fml; ws[f'G{r}'].number_format = MONEY; ws[f'G{r}'].fill = fill(CALC); ws[f'H{r}'] = f'=IF(SUM($G$46:$G$48)=0,0,G{r}/SUM($G$46:$G$48))'; ws[f'H{r}'].number_format = PCT; ws[f'H{r}'].fill = fill(CALC)
ws.column_dimensions.group('O', 'T', hidden=True, outline_level=1)
ws.freeze_panes = 'A4'
protect(ws); ws.print_area = 'A1:M50'
ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = ws.PAPERSIZE_A4; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1; ws.sheet_properties.pageSetUpPr.fitToPage = True
if not SHOTS: ws.oddFooter.left.text = 'Pentarch Duka Workbook · by Pentarch Systems'; ws.oddFooter.left.size = 8

# ------------------------------------------------------------------------------------------------ Dashboard
ws = ws_dash; ws.sheet_view.showGridLines = False
for c in range(1, 26): ws.column_dimensions[L(c)].width = 9.5
for c in range(1, 26):
    for r in range(1, 4): ws.cell(r, c).fill = fill(PAPER)
    ws.cell(1, c).border = Border(top=Side(style='thick', color=TEAL))
ws['B1'] = 'Dashboard'; ws['B1'].font = f(size=18, bold=True, color=INK)
ws['B2'] = '=ShopName&" · "&TEXT(SumFrom,"mmmm yyyy")&" to "&TEXT(SumDay,"dd mmm yyyy")'; ws['B2'].font = f(size=10, color=MUTE)
KES0 = '"KES "#,##0;[Red]"KES "-#,##0'
TILES = [('B', 'Sales this month', "=Summary!D9", KES0, NAVY), ('F', 'Gross profit', "=Summary!D13", KES0, TEAL_D), ('J', 'Net profit after expenses', "=Summary!D15", KES0, TEAL_D),
         ('N', 'Sales today', "=Summary!C9", KES0, NAVY), ('R', 'Owed by credit customers', "=SUM('Credit customers'!F5:F64)", KES0, CORAL), ('V', 'Items to reorder', '=COUNTIF(Items_Status,"Reorder")', QTY, CORAL)]
for col, lab, fml, fmt, colr in TILES:
    c0 = ord(col) - 64
    ws.merge_cells(start_row=5, start_column=c0, end_row=5, end_column=c0 + 2); ws.merge_cells(start_row=6, start_column=c0, end_row=7, end_column=c0 + 2)
    for r in range(5, 9):
        for cc in range(c0, c0 + 3): ws.cell(r, cc).fill = fill('FFFFFF'); ws.cell(r, cc).border = Border(left=Side(style='thick', color=colr) if cc == c0 else None, top=thin if r == 5 else None, bottom=thin if r == 8 else None, right=thin if cc == c0 + 2 else None)
    ws.cell(5, c0, lab).font = f(size=9.5, color=MUTE); ws.cell(5, c0).alignment = Alignment(indent=1, vertical='center')
    v = ws.cell(6, c0, fml); v.number_format = fmt; v.font = f(size=20, bold=True, color=colr); v.alignment = Alignment(vertical='center', horizontal='left', indent=1)
ws['B8'] = '=TEXT(Summary!D16/MAX(1,Summary!D9),"0%")&" by M-Pesa"'; ws['B8'].font = f(size=9, color=MUTE)
ws['F8'] = '="Margin "&TEXT(Summary!D20,"0%")'; ws['F8'].font = f(size=9, color=MUTE)
ws['J8'] = '="Expenses KES "&TEXT(Summary!D14,"#,##0")'; ws['J8'].font = f(size=9, color=MUTE)
ws['N8'] = '=Summary!C19&" lines sold"'; ws['N8'].font = f(size=9, color=MUTE)
ws['R8'] = '=COUNTIF(\'Credit customers\'!K5:K64,"Overdue")+COUNTIF(\'Credit customers\'!K5:K64,"Over limit")&" need follow-up"'; ws['R8'].font = f(size=9, color=MUTE)
ws['V8'] = '="Stock value KES "&TEXT(SUM(Items!O5:O204),"#,##0")'; ws['V8'].font = f(size=9, color=MUTE)
for c in ('B8', 'F8', 'J8', 'N8', 'R8', 'V8'): ws[c].alignment = Alignment(indent=1)
def style_chart(ch, title):
    ch.title = title; ch.style = 2; ch.legend.position = 'b'; ch.height = 7.4; ch.width = 18
c1 = BarChart(); style_chart(c1, 'Sales and gross profit, last 14 days (KES)')
c1.add_data(Reference(ws_sum, min_col=3, min_row=34, max_col=4, max_row=48), titles_from_data=True); c1.set_categories(Reference(ws_sum, min_col=2, min_row=35, max_row=48))
c1.series[0].graphicalProperties.solidFill = NAVY; c1.series[1].graphicalProperties.solidFill = TEAL; c1.y_axis.numFmt = '#,##0'; c1.y_axis.majorGridlines = None
ws.add_chart(c1, 'B10')
c2 = BarChart(); style_chart(c2, 'Weekly sales and net profit (KES)')
c2.add_data(Reference(ws_sum, min_col=7, min_row=37, max_row=43), titles_from_data=True); c2.add_data(Reference(ws_sum, min_col=10, min_row=37, max_row=43), titles_from_data=True)
c2.set_categories(Reference(ws_sum, min_col=6, min_row=38, max_row=43))
c2.series[0].graphicalProperties.solidFill = NAVY; c2.series[1].graphicalProperties.solidFill = TEAL; c2.y_axis.numFmt = '#,##0'; c2.y_axis.majorGridlines = None
ws.add_chart(c2, 'N10')
c3 = BarChart(); c3.type = 'bar'; style_chart(c3, 'Best sellers this month (KES)')
c3.add_data(Reference(ws_sum, min_col=8, min_row=5, max_row=10), titles_from_data=True); c3.set_categories(Reference(ws_sum, min_col=6, min_row=6, max_row=10))
c3.series[0].graphicalProperties.solidFill = TEAL_D; c3.legend = None; c3.y_axis.numFmt = '#,##0'; c3.x_axis.scaling.orientation = 'maxMin'
ws.add_chart(c3, 'B26')
c4 = PieChart(); c4.title = 'How customers paid this month'; c4.height = 7.4; c4.width = 18
c4.add_data(Reference(ws_sum, min_col=7, min_row=46, max_row=48)); c4.set_categories(Reference(ws_sum, min_col=6, min_row=46, max_row=48))
from openpyxl.chart.series import DataPoint
for idx, col in enumerate([TEAL_D, NAVY, CORAL]):
    pt = DataPoint(idx=idx); pt.graphicalProperties.solidFill = col; c4.series[0].dPt.append(pt)
c4.dataLabels = DataLabelList(); c4.dataLabels.showPercent = True; c4.dataLabels.showVal = False; c4.dataLabels.showCatName = False; c4.dataLabels.showSerName = False; c4.dataLabels.showLegendKey = False
ws.add_chart(c4, 'N26')
protect(ws)
ws.print_area = 'A1:Y41' if not SHOTS else 'A1:Y41'; ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = ws.PAPERSIZE_A4; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1; ws.sheet_properties.pageSetUpPr.fitToPage = True
if not SHOTS: ws.oddFooter.left.text = 'Pentarch Duka Workbook · by Pentarch Systems'; ws.oddFooter.left.size = 8

wb.active = 0
wb.properties.title = 'Pentarch Duka Workbook'; wb.properties.creator = 'Pentarch Systems'; wb.properties.company = 'Pentarch Systems'
wb.properties.subject = 'Sales, stock, offers, loyalty and credit for a small shop'
wb.save(OUT)
print('saved', OUT, '| items', len(ITEMS), 'sales', len(sales), 'stock', len(stock), 'expenses', len(expenses), 'credit payments', len(cpay))
