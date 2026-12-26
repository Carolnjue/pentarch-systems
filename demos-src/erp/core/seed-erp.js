// Sample company for Pentarch One: a Nairobi interiors supplier and fit-out contractor. Every figure is produced by the real
// operations (orders, receipts, deliveries, invoices, payments, payroll), so the books are internally consistent.
import { r2, sum, rng, iso, addDays, addMonths, monthStart, monthEnd, ym, maskPhone } from './util.js';
import { postMove, accountBalance } from './ledger.js';
import * as op from './erp-ops.js';

export const COMPANY = { name: 'Mvule Interiors & Supplies Ltd', short: 'Mvule Interiors', pin: 'P052614387K', vat: true, address: 'Baba Dogo Road, Ruaraka, Nairobi', postal: 'P.O. Box 41207-00100 Nairobi', phone: '+254 700 000 218', email: 'accounts@mvule-interiors.co.ke', currency: 'KES', bank: 'Equity Bank, Ruaraka branch · A/C 0250 2918 44071', paybill: '522533 · Account: invoice number' };

const ACCOUNTS = [
  ['1000', 'Equity Bank – current account', 'bank'], ['1010', 'KCB – USD account', 'bank'], ['1020', 'M-Pesa Paybill 522533', 'bank'], ['1030', 'Petty cash', 'bank'],
  ['1100', 'Trade debtors', 'receivable'], ['1110', 'Staff advances', 'current_asset'], ['1150', 'Withholding income tax recoverable', 'current_asset'], ['1160', 'Withholding VAT recoverable', 'current_asset'],
  ['1040', 'Showroom till (cash)', 'bank'], ['1200', 'VAT input', 'current_asset'], ['1210', 'VAT credit carried forward', 'current_asset'], ['1250', 'Prepayments and deposits', 'current_asset'], ['1300', 'Inventory – stock valuation', 'inventory'],
  ['1500', 'Motor vehicles', 'fixed_asset'], ['1510', 'Tools and site equipment', 'fixed_asset'], ['1520', 'Office equipment and computers', 'fixed_asset'], ['1590', 'Accumulated depreciation', 'fixed_asset'],
  ['2000', 'Trade creditors', 'payable'], ['2010', 'Goods received not invoiced', 'current_liability'], ['2100', 'VAT output', 'current_liability'], ['2120', 'VAT payable to KRA', 'current_liability'],
  ['2200', 'PAYE payable', 'current_liability'], ['2210', 'NSSF payable', 'current_liability'], ['2220', 'SHIF payable', 'current_liability'], ['2230', 'Affordable Housing Levy payable', 'current_liability'], ['2240', 'NITA levy payable', 'current_liability'],
  ['2250', 'Net salaries payable', 'current_liability'], ['2260', 'Pension, SACCO and loan deductions payable', 'current_liability'], ['2270', 'Withholding income tax payable', 'current_liability'], ['2275', 'Withholding VAT payable', 'current_liability'],
  ['2280', 'Employee expense claims payable', 'current_liability'], ['2290', 'Accrued expenses', 'current_liability'], ['2400', "Director's loan", 'long_liability'],
  ['3000', 'Share capital', 'equity'], ['3100', 'Retained earnings', 'equity'],
  ['4000', 'Sales – materials', 'income'], ['4010', 'Sales – installation and fit-out', 'income'], ['4020', 'Sales – design and supervision', 'income'], ['4800', 'Interest on late payments', 'other_income'], ['4900', 'Foreign exchange gains', 'other_income'], ['4910', 'Unrealised exchange gains', 'other_income'],
  ['5000', 'Cost of goods sold', 'cogs'], ['5010', 'Subcontractors', 'cogs'], ['5020', 'Site transport and haulage', 'cogs'], ['5030', 'Production labour and overhead absorbed', 'cogs'],
  ['6000', 'Salaries and wages', 'expense'], ['6010', 'Employer NSSF', 'expense'], ['6020', 'Employer Housing Levy', 'expense'], ['6030', 'NITA levy', 'expense'], ['6050', 'Staff welfare and meals', 'expense'],
  ['6100', 'Rent – Ruaraka yard and showroom', 'expense'], ['6110', 'Electricity and water', 'expense'], ['6120', 'Internet and telephone', 'expense'], ['6130', 'Fuel and vehicle running', 'expense'], ['6140', 'Repairs and maintenance', 'expense'],
  ['6150', 'Office supplies and stationery', 'expense'], ['6160', 'Bank and M-Pesa charges', 'expense'], ['6170', 'Marketing and advertising', 'expense'], ['6180', 'Professional and audit fees', 'expense'], ['6190', 'Travel and subsistence', 'expense'],
  ['6200', 'Insurance', 'expense'], ['6210', 'Licences and county permits', 'expense'], ['6800', 'Depreciation', 'depreciation'], ['6900', 'Stock count adjustments', 'expense'], ['7000', 'Foreign exchange losses', 'other_expense'], ['7010', 'Unrealised exchange losses', 'other_expense'], ['7100', 'Interest on director loan', 'other_expense'],
];

const PRODUCTS = [
  // name, sku, type, uom, cost, price, method, categ, min, max, vendorIdx, income
  ['Gypsum board 12.5 mm 1.2 × 2.4 m', 'GYP-125', 'product', 'sheet', 780, 1150, 'fifo', 'Ceilings and partitions', 120, 420, 0],
  ['Metal stud 75 mm × 3 m', 'STD-075', 'product', 'length', 310, 480, 'fifo', 'Ceilings and partitions', 200, 700, 0],
  ['Jointing compound 20 kg', 'JNT-020', 'product', 'bag', 1450, 2150, 'average', 'Ceilings and partitions', 30, 120, 0],
  ['Acoustic ceiling tile 600 × 600', 'ACT-600', 'product', 'box (16)', 3200, 4700, 'fifo', 'Ceilings and partitions', 25, 90, 0],
  ['Vinyl silk emulsion 20 L, white', 'PNT-VS20', 'product', 'tin', 5900, 8400, 'average', 'Paint', 30, 110, 1],
  ['Weatherguard exterior 20 L', 'PNT-WG20', 'product', 'tin', 7400, 10500, 'average', 'Paint', 15, 60, 1],
  ['Wood primer 4 L', 'PNT-PR04', 'product', 'tin', 1650, 2450, 'average', 'Paint', 20, 80, 1],
  ['Porcelain floor tile 60 × 60 (1.44 m²)', 'TIL-6060', 'product', 'box', 1350, 1950, 'fifo', 'Flooring', 150, 520, 2],
  ['Tile adhesive 20 kg', 'TIL-ADH', 'product', 'bag', 620, 950, 'average', 'Flooring', 100, 340, 2],
  ['Laminate flooring 8 mm (2.13 m²)', 'LAM-08', 'product', 'box', 2700, 3950, 'fifo', 'Flooring', 60, 220, 2],
  ['LED panel 600 × 600, 48 W', 'LED-6048', 'product', 'pc', 1850, 2900, 'fifo', 'Electrical', 60, 220, 3],
  ['Twin and earth cable 2.5 mm², 100 m', 'CBL-25', 'product', 'roll', 7800, 10900, 'fifo', 'Electrical', 12, 45, 3],
  ['Double socket outlet 13 A', 'SKT-13D', 'product', 'pc', 380, 650, 'average', 'Electrical', 80, 300, 3],
  ['Flush door 2.1 m, hardwood frame', 'DOR-FL', 'product', 'pc', 6800, 9800, 'fifo', 'Joinery', 10, 40, 4],
  ['Office workstation, 1.4 m', 'FUR-WS14', 'product', 'pc', 14500, 21500, 'fifo', 'Furniture', 6, 24, 4],
  ['Site safety kit (helmet, vest, boots)', 'PPE-KIT', 'consu', 'kit', 2400, 0, 'fifo', 'Consumables', null, null, 5],
  ['Installation labour', 'SRV-INST', 'service', 'hour', 0, 1200, null, 'Services', null, null, null, '4010'],
  ['Office fit-out works (lump sum)', 'SRV-FIT', 'service', 'job', 0, 1, null, 'Services', null, null, null, '4010'],
  ['Interior design and drawings', 'SRV-DES', 'service', 'job', 0, 1, null, 'Services', null, null, null, '4020'],
  ['Site supervision', 'SRV-SUP', 'service', 'day', 0, 9500, null, 'Services', null, null, null, '4020'],
  ['Late payment interest', 'SRV-INT', 'service', 'item', 0, 1, null, 'Financial', null, null, null, '4800'],
  // purchase-side service items
  ['Subcontract – electrical works', 'SUB-ELEC', 'service', 'job', 0, 0, null, 'Subcontract', null, null, 6, null, '5010'],
  ['Subcontract – glazing and aluminium', 'SUB-GLZ', 'service', 'job', 0, 0, null, 'Subcontract', null, null, 7, null, '5010'],
  ['Lorry hire (3 t)', 'SUB-LRY', 'service', 'trip', 0, 0, null, 'Transport', null, null, 8, null, '5020'],
];

const CUSTOMERS = [
  ['Amani Dental Centre', 'P051733201M', '07•• ••• 903', 'Westlands, Nairobi', 30],
  ['Tujenge Housing Co-operative Society', 'P051902266Q', '07•• ••• 450', 'Kasarani, Nairobi', 30],
  ['Lavington Junior Academy', 'P051488102A', '07•• ••• 334', 'Lavington, Nairobi', 15],
  ['Savannah Freight Ltd', 'P052177653F', '07•• ••• 118', 'Mombasa Road, Nairobi', 45],
  ['Nyota Pharmaceuticals Ltd', 'P051620947H', '07•• ••• 671', 'Industrial Area, Nairobi', 30],
  ['Baraka Heights Management Ltd', 'P052301184K', '07•• ••• 215', 'Kileleshwa, Nairobi', 30],
  ['Riverside Health Partners (NGO)', 'P051166530D', '07•• ••• 900', 'Riverside Drive, Nairobi', 30, { withholdingAgent: true }],
  ['Kijani Agro Exporters Ltd', 'P051874402B', '07•• ••• 117', 'Thika Road, Ruiru', 30],
  ['Mama Oliech Hardware', 'A008812345Z', '07•• ••• 090', 'Kariobangi, Nairobi', 7],
  ['Pwani Coastal Resorts Ltd', 'P051559013R', '07•• ••• 548', 'Diani, Kwale', 30],
  ['Nile Crest Hotels Ltd', '', '+256 772 410 330', 'Kololo, Kampala, Uganda', 30, { currency: 'UGX', country: 'UG' }],
  ['Maji Safi Trust (US)', '', '+1 202 555 0147', 'Field office, Gigiri, Nairobi', 30, { currency: 'USD', country: 'US' }],
  ['Walk-in customer', '', '', 'Ruaraka showroom', 0, { cash: true }],
];
const SUPPLIERS = [
  ['Athi River Gypsum Supplies Ltd', 'P051300871C', '07•• ••• 004', 'Athi River', 30],
  ['Rangi Bora Paints Ltd', 'P051442109J', '07•• ••• 271', 'Industrial Area, Nairobi', 30],
  ['Mombasa Road Tiles Centre', 'P052012655E', '07•• ••• 832', 'Mombasa Road, Nairobi', 30],
  ['Lumen Electricals Ltd', 'P051780394N', '07•• ••• 615', 'Kirinyaga Road, Nairobi', 30],
  ['Kariobangi Joinery Works', 'A009123876P', '07•• ••• 201', 'Kariobangi Light Industries', 14],
  ['Usalama Safety Wear', 'P052244120S', '07•• ••• 760', 'Ngara, Nairobi', 14],
  ['Wire-Tech Electrical Contractors', 'P051998213T', '07•• ••• 119', 'Githurai, Nairobi', 14, { whtCode: 'CONTR' }],
  ['Crystal Glaze Aluminium Works', 'P052155607V', '07•• ••• 451', 'Kayole, Nairobi', 14, { whtCode: 'CONTR' }],
  ['Juja Road Transporters', 'A007733412W', '07•• ••• 094', 'Juja Road, Nairobi', 7],
  ['Ruaraka Business Park Ltd', 'P051220457X', '07•• ••• 300', 'Ruaraka, Nairobi', 5, { whtCode: 'RENTC' }],
  ['Kenya Power', 'P000611181I', '97771', 'Stima Plaza, Nairobi', 14],
  ['Safaricom PLC', 'P051139227U', '0700 000 000', 'Westlands, Nairobi', 14],
  ['Ndungu & Achieng Certified Accountants', 'P051877654L', '07•• ••• 908', 'Upper Hill, Nairobi', 30, { whtCode: 'PROF' }],
];
const USERS = [['Wanjiru Kamau', 'Sales manager'], ['Brian Otieno', 'Sales executive'], ['Faith Chebet', 'Sales executive'], ['Kevin Mutua', 'Projects lead']];
const EMPLOYEES = [
  // name, title, dept, basic, house, transport, pension, insurance, sacco, helb, hire, user
  ['Peter Njoroge Kariuki', 'Managing Director', 'Management', 280000, 40000, 20000, 15000, 8000, 0, 0, '2019-03-01'],
  ['Wanjiru Kamau', 'Sales Manager', 'Sales', 110000, 20000, 10000, 5000, 3000, 6000, 0, '2021-06-14', 0],
  ['Grace Atieno Ouma', 'Accountant', 'Finance', 85000, 15000, 6000, 0, 0, 4000, 2500, '2022-01-10'],
  ['Brian Otieno', 'Sales Executive', 'Sales', 52000, 8000, 6000, 0, 0, 2000, 0, '2023-02-01', 1],
  ['Faith Chebet', 'Sales Executive', 'Sales', 48000, 8000, 6000, 0, 0, 0, 1800, '2024-05-06', 2],
  ['Kevin Mutua', 'Projects Lead', 'Projects', 95000, 15000, 10000, 4000, 0, 5000, 0, '2021-09-20', 3],
  ['Samuel Kiprono', 'Site Installer', 'Projects', 38000, 5000, 4000, 0, 0, 1500, 0, '2023-07-03'],
  ['Joseph Wekesa', 'Site Installer', 'Projects', 34000, 5000, 4000, 0, 0, 0, 0, '2024-01-15'],
  ['Mercy Wambui', 'Storekeeper', 'Stores', 30000, 4000, 3000, 0, 0, 1000, 0, '2022-11-01'],
  ['Hassan Abdi', 'Driver', 'Stores', 22000, 3000, 2000, 0, 0, 0, 0, '2025-03-17'],
  ['Lucy Nyambura', 'Office Assistant', 'Admin', 14000, 2000, 1500, 0, 0, 0, 0, '2025-10-01'],
];

export const SISTER = { name: 'Mvule Projects Ltd', short: 'Mvule Projects', pin: 'P052780341M', vat: true, address: 'Mombasa Road, opposite Cabanas, Nairobi', postal: 'P.O. Box 41207-00100 Nairobi', phone: '+254 700 000 219', email: 'projects@mvule-interiors.co.ke', currency: 'KES', bank: 'Equity Bank, Mombasa Road branch · A/C 0250 2918 55102', paybill: '522534 · Account: invoice number' };

// A company with the chart of accounts, journals, taxes, a warehouse and an administrator, but no transactions.
export function seedErpBlank(store, company, today = iso(new Date())) {
  store.setting('company', company); store.setting('fyStartMonth', 1); store.setting('today', today); store.setting('currencies', ['KES', 'USD', 'UGX']);
  store.setting('rates', { USD: [{ date: addMonths(monthStart(today), -1), rate: 129.0 }], UGX: [{ date: addMonths(monthStart(today), -1), rate: 0.035 }] });
  for (const [code, name, type] of ACCOUNTS) store.insert('accounts', { code, name, type });
  const A = (c) => store.find('accounts', (a) => a.code === c).id;
  for (const [code, name, type, x] of [['INV', 'Customer invoices', 'sale'], ['BILL', 'Supplier bills', 'purchase'], ['BNK1', 'Bank (KES)', 'bank', { accountId: A('1000'), subtype: 'bank' }], ['USD', 'Bank (USD)', 'bank', { accountId: A('1010'), currency: 'USD', subtype: 'bank' }], ['MPESA', 'M-Pesa Paybill', 'bank', { accountId: A('1020'), subtype: 'mpesa' }], ['PETTY', 'Petty cash', 'bank', { accountId: A('1030'), subtype: 'cash' }], ['MISC', 'Miscellaneous operations', 'general'], ['PAY', 'Payroll', 'general'], ['STJ', 'Inventory valuation', 'general'], ['OPEN', 'Opening balances', 'general']]) store.insert('journals', { code, name, type, ...(x || {}) });
  const wh = store.insert('warehouses', { name: 'Main store', code: 'WH', address: company.address });
  store.insert('locations', { name: 'WH/Stock', type: 'internal', warehouseId: wh.id });
  for (const [n, t] of [['Partners/Vendors', 'supplier'], ['Partners/Customers', 'customer'], ['Virtual/Inventory adjustment', 'inventory'], ['Virtual/Issued to jobs', 'job']]) store.insert('locations', { name: n, type: t });
  ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].forEach((k, i) => store.insert('stages', { k, label: ['New', 'Qualified', 'Proposal sent', 'Negotiation', 'Won', 'Lost'][i], seq: i, model: 'lead' }));
  store.insert('partners', { name: 'Walk-in customer', customer: true, supplier: false, cash: true, paymentTermDays: 0, currency: 'KES', city: '' });
  store.insert('users', { name: 'Company administrator', role: 'Administrator', access: 'admin' });
  op.migrateErp(store);
}

export function seedErp(store, today = iso(new Date()), variant = 'main') {
  const R = rng(variant === 'sister' ? 7731 : 20261226);
  const start = addMonths(monthStart(today), -11);
  const opening = addDays(start, -1);
  const clamp = (d) => (d > today ? today : d);
  store.setting('company', variant === 'sister' ? SISTER : COMPANY);
  store.setting('fyStartMonth', 1);
  store.setting('today', today);
  store.setting('seedStart', start);
  const rates = { USD: [], UGX: [] };
  for (let i = 0; i <= 12; i++) { const d = addMonths(start, i - 1); rates.USD.push({ date: d, rate: r2(129.9 - i * 0.12 + (i % 3) * 0.08) }); rates.UGX.push({ date: d, rate: r2((0.0352 - i * 0.00002) * 10000) / 10000 }); }
  store.setting('rates', rates);
  store.setting('currencies', ['KES', 'USD', 'UGX']);

  for (const [code, name, type] of ACCOUNTS) store.insert('accounts', { code, name, type, reconcile: ['receivable', 'payable', 'bank'].includes(type) });
  const A = (c) => store.find('accounts', (a) => a.code === c).id;
  const J = (code, name, type, extra = {}) => store.insert('journals', { code, name, type, ...extra });
  J('INV', 'Customer invoices', 'sale'); J('BILL', 'Supplier bills', 'purchase');
  J('BNK1', 'Equity Bank KES', 'bank', { accountId: A('1000'), subtype: 'bank', number: '0250 2918 44071' });
  J('USD', 'KCB USD', 'bank', { accountId: A('1010'), currency: 'USD', subtype: 'bank', number: '1289 004 552' });
  J('MPESA', 'M-Pesa Paybill', 'bank', { accountId: A('1020'), subtype: 'mpesa', number: 'Paybill 522533' });
  J('PETTY', 'Petty cash', 'bank', { accountId: A('1030'), subtype: 'cash' });
  J('MISC', 'Miscellaneous operations', 'general'); J('PAY', 'Payroll', 'general'); J('STJ', 'Inventory valuation', 'general'); J('OPEN', 'Opening balances', 'general');

  const whMain = store.insert('warehouses', { name: 'Ruaraka main store', code: 'RUA', address: 'Baba Dogo Road, Ruaraka' });
  const whMsa = store.insert('warehouses', { name: 'Mombasa Road depot', code: 'MRD', address: 'Off Mombasa Road, near Cabanas', reorderFactor: 0.35 });
  for (const w of [whMain, whMsa]) store.insert('locations', { name: `${w.code}/Stock`, type: 'internal', warehouseId: w.id });
  for (const [n, t] of [['Partners/Vendors', 'supplier'], ['Partners/Customers', 'customer'], ['Virtual/Inventory adjustment', 'inventory'], ['Virtual/Issued to jobs', 'job']]) store.insert('locations', { name: n, type: t });

  const users = USERS.map(([name, role]) => store.insert('users', { name, role, access: role === 'Projects lead' ? 'projects' : 'sales' }));
  const cust = CUSTOMERS.map(([name, pin, phone, city, terms, x = {}]) => store.insert('partners', { name, pin, phone, city, paymentTermDays: terms, customer: true, supplier: false, email: name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 18) + '@example.co.ke', currency: x.currency || 'KES', ...x }));
  const LIMITS = { 'Amani Dental Centre': 2500000, 'Tujenge Housing Co-operative Society': 3000000, 'Lavington Junior Academy': 1500000, 'Savannah Freight Ltd': 2000000, 'Nyota Pharmaceuticals Ltd': 2500000, 'Baraka Heights Management Ltd': 1500000, 'Kijani Agro Exporters Ltd': 1200000, 'Mama Oliech Hardware': 250000, 'Pwani Coastal Resorts Ltd': 3500000 };
  cust.forEach((c) => { if (LIMITS[c.name]) c.creditLimit = LIMITS[c.name]; });
  const sup = SUPPLIERS.map(([name, pin, phone, city, terms, x = {}]) => store.insert('partners', { name, pin, phone, city, paymentTermDays: terms, customer: false, supplier: true, currency: 'KES', ...x }));
  const prods = PRODUCTS.map(([name, sku, type, uom, cost, price, method, categ, min, max, vIdx, income, expense]) => store.insert('products', {
    name, sku, type, uom, cost, purchasePrice: cost, salePrice: type === 'product' ? Math.round(price * 1.08 / 10) * 10 : price, costMethod: method || 'fifo', categ, reorderMin: min, reorderMax: max, reorderWarehouseId: null,
    vendorId: vIdx != null ? sup[vIdx].id : null, saleTax: sku === 'SRV-INT' ? 'EX' : 'VAT16', purchaseTax: 'PVAT16', incomeAccount: income || (type === 'service' ? '4010' : '4000'), expenseAccount: expense || (type === 'consu' ? '6050' : '5000'), active: true, barcode: '616' + String(1000000000 + sku.length * 7919 + name.length * 104729).slice(0, 10) }));
  const P = (sku) => prods.find((p) => p.sku === sku);
  const SIS_NAMES = ['Ruth Wairimu Gathogo', 'Wanjiru Kamau', 'Daniel Kipchumba', 'Brian Otieno', 'Faith Chebet', 'Kevin Mutua', 'Moses Barasa', 'Patrick Omondi', 'Agnes Mwikali', 'Yusuf Adan', 'Rose Akoth'];
  const emps = EMPLOYEES.map(([name, title, dept, basic, house, transport, pension, insurancePremium, sacco, helb, hireDate, u], i) => store.insert('employees', {
    name: variant === 'sister' ? SIS_NAMES[i] : name, jobTitle: title, department: dept, hireDate, userId: u != null ? users[u].id : null, active: true, phone: maskPhone(`07${String(11 + i * 7).padStart(2, '0')} ${String(300 + i * 41).padStart(3, '0')} ${String(100 + i * 67).slice(0, 3)}`),
    kraPin: `A0${String(10293847 + i * 71131).slice(0, 8)}${'BCDFGHJKLMN'[i]}`, nssfNo: String(2008123400 + i * 1137), shaNo: `CR${String(55120034 + i * 9091)}`, idNo: String(23100450 + i * 337211).slice(0, 8), payMethod: i < 6 ? 'bank' : 'mpesa',
    contract: variant === 'sister' ? { basic: Math.round(basic * 0.82 / 100) * 100, house: Math.round(house * 0.8 / 100) * 100, transport, otherAllowance: 0, pension, insurancePremium, sacco, helb, loan: 0 } : { basic, house, transport, otherAllowance: 0, pension, insurancePremium, sacco, helb, loan: 0 }, leaveOpening: [6, 4, 9, 3, 2, 7, 5, 1, 8, 0, 0][i] }));
  emps.forEach((e) => { if (e.name === 'Grace Atieno Ouma') e.managerId = emps[0].id; else if (['Samuel Kiprono', 'Joseph Wekesa'].includes(e.name)) e.managerId = emps[5].id; else if (e.department === 'Sales' && e.id !== emps[1].id) e.managerId = emps[1].id; else if (e.id !== emps[0].id) e.managerId = emps[0].id; });

  // --- opening balances ---
  const usdRate = op.rateOn(store, 'USD', opening);
  const openStock = [['GYP-125', 260, 760], ['STD-075', 420, 300], ['JNT-020', 64, 1420], ['ACT-600', 40, 3150], ['PNT-VS20', 58, 5800], ['PNT-WG20', 30, 7300], ['PNT-PR04', 44, 1600], ['TIL-6060', 300, 1320], ['TIL-ADH', 210, 610], ['LAM-08', 120, 2650], ['LED-6048', 130, 1800], ['CBL-25', 26, 7700], ['SKT-13D', 190, 370], ['DOR-FL', 22, 6700], ['FUR-WS14', 12, 14200]];
  let stockVal = 0;
  const L = [];
  for (const [sku, q, c] of openStock) {
    const p = P(sku); const wh = sku === 'TIL-6060' || sku === 'TIL-ADH' ? null : null;
    const qm = sku === 'TIL-6060' ? 220 : sku === 'PNT-VS20' ? 40 : q; const qd = q - qm;
    for (const [w, qq] of [[whMain, qm], [whMsa, qd]]) if (qq > 0) store.insert('stockMoves', { productId: p.id, qty: qq, from: op.locOf(store, 'inventory').id, to: op.locOf(store, 'internal', w.id).id, date: opening, ref: 'Opening stock', value: r2(qq * c) });
    store.insert('layers', { productId: p.id, qty: q, unitCost: c, value: r2(q * c), remainingQty: q, remainingValue: r2(q * c), date: opening, ref: 'Opening stock' });
    p.cost = c; stockVal = r2(stockVal + q * c);
  }
  L.push({ account: '1000', debit: 5850000 }, { account: '1010', debit: r2(9500 * usdRate), currency: 'USD', amountCurrency: 9500 }, { account: '1020', debit: 186400 }, { account: '1030', debit: 25000 },
    { account: '1300', debit: stockVal }, { account: '1500', debit: 4200000 }, { account: '1510', debit: 860000 }, { account: '1520', debit: 640000 }, { account: '1590', credit: 1785000 }, { account: '1250', debit: 360000 },
    { account: '3000', credit: 1000000 }, { account: '2400', credit: 2500000 });
  const dr = sum(L, (l) => l.debit || 0), cr = sum(L, (l) => l.credit || 0);
  L.push({ account: '3100', credit: r2(dr - cr) });
  postMove(store, { date: opening, journal: 'OPEN', ref: 'Opening balances', lines: L, sourceType: 'opening' });
  // fixed asset register
  store.insert('assets', { name: 'Isuzu NPR lorry KDK 418Q', category: 'Motor vehicles', account: '1500', cost: 4200000, salvage: 600000, lifeMonths: 60, startDate: '2023-04-01', openingDep: 1200000, state: 'running', posted: [] });
  store.insert('assets', { name: 'Scaffolding, mixers and power tools', category: 'Tools', account: '1510', cost: 860000, salvage: 0, lifeMonths: 48, startDate: '2024-01-01', openingDep: 395000, state: 'running', posted: [] });
  store.insert('assets', { name: 'Laptops, printer and CCTV', category: 'Office equipment', account: '1520', cost: 640000, salvage: 0, lifeMonths: 36, startDate: '2025-02-01', openingDep: 190000, state: 'running', posted: [] });

  // --- projects ---
  const vf = variant === 'sister' ? 1.37 : 1;
  const jobs0 = [
    { name: 'Amani Dental – Westlands clinic fit-out', c: 0, m: 1, budget: 1750000, mgr: 5 },
    { name: 'Riverside Health – Kibera outreach office', c: 6, m: 3, budget: 980000, mgr: 5 },
    { name: 'Nyota Pharmaceuticals – QA lab partitions', c: 4, m: 5, budget: 1320000, mgr: 5 },
    { name: 'Maji Safi Trust – Gigiri field office', c: 11, m: 7, budget: 2100000, mgr: 5 },
    { name: 'Pwani Coastal Resorts – staff block refurbishment', c: 9, m: 9, budget: 2650000, mgr: 5 },
    { name: 'Lavington Junior Academy – library and ICT room', c: 2, m: 10, budget: 1150000, mgr: 5 },
  ];
  const SIS_JOBS = ['Tujenge Sacco – Kasarani banking hall', 'Savannah Freight – Mombasa Road offices', 'Kijani Agro – Thika packhouse offices', 'Baraka Heights – show flat and lobby', 'Lavington Junior Academy – new classroom block', 'Nyota Pharmaceuticals – warehouse offices'];
  const SIS_CUST = [1, 3, 7, 5, 2, 4];
  const jobs = jobs0.map((jb, i) => ({ ...jb, budget: Math.round(jb.budget * vf / 1000) * 1000, ...(variant === 'sister' ? { name: SIS_JOBS[i], c: SIS_CUST[i] } : {}) }));

  const months = []; for (let i = 0; i < 12; i++) months.push(addMonths(start, i));
  const day = (m, d) => { const x = `${m.slice(0, 8)}${String(Math.min(d, +monthEnd(m).slice(8))).padStart(2, '0')}`; return x; };
  const pay = (inv, date, extra = {}) => { if (date > today) return; const res = op.invoiceResidual(inv); if (res <= 0) return; const p = store.get('partners', inv.partnerId); let whvat = 0; if (inv.type === 'out' && p.withholdingAgent) whvat = r2((op.docTotals(inv.lines).byTax.VAT16?.base || 0) * 0.02);
    let wht = 0; if (inv.type === 'in' && p.whtCode) { const rate = { PROF: 0.05, CONTR: 0.03, RENTC: 0.1 }[p.whtCode] || 0; wht = r2(op.docTotals(inv.lines).untaxed * rate); }
    const journal = extra.journal || (inv.currency === 'USD' ? 'USD' : res < 150000 && inv.type === 'out' ? 'MPESA' : 'BNK1');
    const method = journal === 'MPESA' ? 'mpesa' : 'bank';
    const ref = method === 'mpesa' ? mpesaRef() : inv.type === 'out' ? `EFT ${p.name.split(' ')[0].toUpperCase()}` : `EFT ${inv.name}`;
    op.registerPayment(store, { invoiceId: inv.id, journal, date, amount: r2(res - whvat - wht), wht, whvat, method, ref, phone: method === 'mpesa' ? p.phone : '' }); };
  const mpesaRef = () => { const A2 = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'T'; for (let i = 0; i < 9; i++) s += A2[Math.floor(R.next() * A2.length)]; return s; };

  const sell = (date, partner, lines, opts = {}) => {
    if (date > today) return null;
    const so = store.insert('saleOrders', { name: store.seq('S', 5), partnerId: partner.id, date, validUntil: addDays(date, 30), state: 'draft', currency: partner.currency || 'KES', warehouseId: opts.wh || whMain.id, salespersonId: opts.user ?? users[R.int(0, 2)].id, projectId: opts.projectId || null, leadId: opts.leadId || null,
      lines: lines.map(([sku, qty, price, disc]) => { const p = P(sku); const rate = op.rateOn(store, partner.currency, date); return { productId: p.id, desc: opts.desc && p.type === 'service' ? opts.desc : p.name, qty, price: r2((price ?? p.salePrice) / (partner.currency && partner.currency !== 'KES' ? rate : 1)), discount: disc || 0, taxCode: partner.country && partner.country !== 'KE' && partner.currency === 'UGX' ? 'ZR' : p.saleTax }; }) });
    if (opts.quoteOnly) { so.state = opts.sent ? 'sent' : 'draft'; so.name = store.seq('Q', 5); return so; }
    op.confirmSale(store, so.id, date);
    for (const pid of so.pickingIds || []) { const pk = store.get('pickings', pid); const dd = clamp(addDays(date, R.int(1, 3))); if (opts.noDeliver || dd >= today) continue; try { op.validatePicking(store, pk.id, dd); } catch (e) { buyRestock(dd); const d2 = addDays(dd, 6); if (d2 < today) { try { op.validatePicking(store, pk.id, d2); } catch (e2) { /* still short: the delivery waits */ } } } }
    const invDate = clamp(addDays(date, R.int(1, 4)));
    try { const inv = op.createInvoiceFromSO(store, so.id, invDate); if (opts.draftInvoice) return so; op.postInvoice(store, inv.id); if (!opts.unpaid) { const pd = addDays(invDate, partner.cash ? 0 : R.int(4, (partner.paymentTermDays || 30) + 18)); pay(inv, pd); } } catch (e) { /* nothing delivered yet */ }
    return so;
  };
  function buyRestock(date) {
    if (date > today) return;
    const need = op.replenishment(store);
    if (!need.length) return;
    const pos = op.createRfqFromReorder(store, need, date);
    for (const po of pos) {
      op.confirmPurchase(store, po.id, date);
      const rd = addDays(date, R.int(2, 5)); if (rd > today) continue;
      for (const pid of po.pickingIds || []) op.validatePicking(store, pid, rd);
      const bd = addDays(rd, R.int(0, 3)); if (bd > today) continue;
      const bill = op.createBillFromPO(store, po.id, bd, `${store.get('partners', po.partnerId).name.split(' ')[0].toUpperCase()}-${R.int(10000, 99999)}`);
      bill.etimsRef = R.chance(0.88) ? `KRACU0100${R.int(100000, 999999)}/${R.int(100, 9999)}` : '';
      op.postInvoice(store, bill.id);
      pay(bill, addDays(bd, store.get('partners', po.partnerId).paymentTermDays + R.int(-3, 6)));
    }
  }
  const directBill = (date, supIdx, lines, opts = {}) => {
    if (date > today) return null;
    const bill = op.createInvoice(store, { type: 'in', partnerId: sup[supIdx].id, date, supplierRef: opts.ref || `${R.int(1000, 99999)}`, etimsRef: opts.noEtims ? '' : `KRACU0100${R.int(100000, 999999)}/${R.int(100, 9999)}`,
      lines: lines.map(([desc, qty, price, taxCode, accountCode, projectId, productId]) => ({ desc, qty, price, taxCode, accountCode, projectId, productId })) });
    op.postInvoice(store, bill.id);
    if (!opts.unpaid) pay(bill, addDays(date, opts.payIn ?? sup[supIdx].paymentTermDays));
    return bill;
  };
  const bankFee = (date, journal, amount, label) => { if (date > today) return; postMove(store, { date, journal, ref: label, lines: [{ account: '6160', debit: amount, label }, { accountId: store.find('journals', (j) => j.code === journal).accountId, credit: amount, label }], sourceType: 'charge' }); };

  // --- leads ---
  const STAGES = [['new', 'New'], ['qualified', 'Qualified'], ['proposal', 'Proposal sent'], ['negotiation', 'Negotiation'], ['won', 'Won'], ['lost', 'Lost']];
  STAGES.forEach(([k, label], i) => store.insert('stages', { k, label, seq: i, model: 'lead' }));
  const SOURCES = ['Website enquiry', 'Referral', 'Walk-in', 'Facebook', 'Repeat customer', 'Tender notice', 'WhatsApp'];

  // --- month by month ---
  months.forEach((m, mi) => {
    const me = monthEnd(m);
    buyRestock(day(m, 2));
    buyRestock(day(m, 15));
    directBill(day(m, 1), 9, [['Rent – yard and showroom, ' + m.slice(0, 7), 1, 185000, 'PVAT16', '6100']], { payIn: 4, ref: `RBP/${m.slice(0, 7)}` });
    directBill(day(m, 6), 10, [['Electricity, account 2841 0973', 1, r2(29500 + R.int(-2500, 4500)), 'PVAT16', '6110']], { payIn: 10, ref: `KPLC-${R.int(100000, 999999)}` });
    directBill(day(m, 8), 11, [['Fibre 100 Mbps and Fixed-Mobile bundle', 1, 14650, 'PVAT16', '6120']], { payIn: 7, ref: `SAF-${R.int(1000000, 9999999)}` });
    if (mi % 3 === 2) directBill(day(m, 24), 12, [['Quarterly bookkeeping review and tax advisory', 1, 85000, 'PVAT16', '6180']], { payIn: 21, ref: `NA/${m.slice(0, 7)}` });
    // trade sales
    const n = variant === 'sister' ? 12 + R.int(0, 4) : 15 + R.int(0, 6);
    for (let k = 0; k < n; k++) {
      const d = day(m, R.int(2, 28)); const ci = R.pick([0, 1, 2, 3, 4, 5, 7, 8, 8, 8, 12, 12, 1, 5]);
      const pool = ['GYP-125', 'STD-075', 'JNT-020', 'PNT-VS20', 'PNT-WG20', 'PNT-PR04', 'TIL-6060', 'TIL-ADH', 'LAM-08', 'LED-6048', 'CBL-25', 'SKT-13D', 'DOR-FL', 'ACT-600', 'FUR-WS14'];
      const lines = []; const nl = R.int(1, 4); const small = cust[ci].cash || ci === 8;
      for (let j = 0; j < nl; j++) { const sku = R.pick(pool); if (lines.find((l) => l[0] === sku)) continue; lines.push([sku, small ? R.int(2, 12) : R.int(8, 45), null, small ? 0 : R.pick([0, 0, 0, 5, 7.5])]); }
      const recent = d > addDays(today, -40);
      sell(d, cust[ci], lines, { unpaid: recent && R.chance(0.45), wh: R.chance(0.2) ? whMsa.id : whMain.id });
    }
    // exports to Uganda every other month (zero-rated, UGX)
    if (mi % 2 === 1) sell(day(m, 12), cust[10], [['TIL-6060', R.int(60, 120)], ['LAM-08', R.int(30, 60)], ['LED-6048', R.int(20, 40)]], { unpaid: mi >= 10 });
    // projects
    jobs.forEach((jb, ji) => {
      if (jb.m !== mi) return;
      const d = day(m, 5); if (d > today) return;
      const partner = cust[jb.c];
      const proj = store.insert('projects', { name: jb.name, partnerId: partner.id, budget: jb.budget, managerId: emps[jb.mgr].id, startDate: d, deadline: addDays(d, 55), state: 'active', stage: 'In progress' });
      jb.id = proj.id;
      const scale = jb.budget / 1500000;
      const fit = Math.round(jb.budget * 0.42), des = Math.round(jb.budget * 0.07);
      const so = sell(d, partner, [['GYP-125', Math.round(90 * scale)], ['STD-075', Math.round(160 * scale)], ['LED-6048', Math.round(28 * scale)], ['PNT-VS20', Math.round(14 * scale)], ['SRV-DES', 1, des], ['SRV-FIT', 1, fit], ['SRV-SUP', Math.round(10 * scale)]], { projectId: proj.id, user: users[0].id, unpaid: true, desc: null });
      proj.saleOrderId = so.id;
      // subcontractor POs charged to the job
      const sub = (supIdx, sku, amount, dd) => { if (dd > today) return; const po = store.insert('purchaseOrders', { name: store.seq('P', 5), partnerId: sup[supIdx].id, date: dd, warehouseId: whMain.id, currency: 'KES', state: 'rfq', origin: proj.name, lines: [{ productId: P(sku).id, desc: `${P(sku).name} – ${proj.name.split(' – ')[0]}`, qty: 1, price: amount, discount: 0, taxCode: 'PVAT16', projectId: proj.id }] }); op.confirmPurchase(store, po.id, dd); const bd = addDays(dd, 14); if (bd > today) return; const b = op.createBillFromPO(store, po.id, bd, `SUB-${R.int(100, 999)}`); b.etimsRef = `KRACU0100${R.int(100000, 999999)}/${R.int(100, 9999)}`; op.postInvoice(store, b.id); pay(b, addDays(bd, 12)); };
      sub(6, 'SUB-ELEC', Math.round(jb.budget * 0.11), addDays(d, 6));
      if (ji % 2 === 0) sub(7, 'SUB-GLZ', Math.round(jb.budget * 0.09), addDays(d, 12));
      sub(8, 'SUB-LRY', 18000, addDays(d, 3));
      // timesheets: installers and the projects lead
      for (let w = 0; w < 7; w++) for (const ei of [5, 6, 7]) { const td = addDays(d, w * 7 + R.int(0, 4)); if (td > today) continue; store.insert('timesheets', { employeeId: emps[ei].id, projectId: proj.id, date: td, hours: ei === 5 ? R.int(6, 12) : R.int(24, 38), desc: ['Partition framing', 'Board fixing and taping', 'Ceiling grid and tiles', 'Electrical first fix', 'Painting', 'Snagging and handover', 'Site meeting'][w], rate: op.costRate(store, emps[ei]) }); }
      // progress invoice for fit-out services and final invoice later
      const inv = store.get('invoices', (so.invoiceIds || [])[0]);
      if (inv && inv.state === 'posted') pay(inv, addDays(inv.date, R.int(20, 45)));
      // tasks
      ['Site survey and measurements', 'Drawings approved by client', 'Materials delivered', 'Partitions and ceilings', 'Electrical and lighting', 'Painting and finishes', 'Snagging and handover'].forEach((t, i) => {
        const due = addDays(d, 6 + i * 8);
        store.insert('tasks', { projectId: proj.id, name: t, stage: due < addDays(today, -6) ? 'Done' : due < addDays(today, 10) ? 'In progress' : 'To do', assigneeId: emps[[5, 5, 8, 6, 7, 6, 5][i]].id, deadline: due, plannedHours: [6, 4, 3, 60, 32, 40, 8][i] });
      });
      if (addDays(d, 55) < today) { proj.state = 'done'; proj.stage = 'Handed over'; }
    });
    // employee expense claims and petty cash
    const cl = [[5, 'Fuel – site visits Westlands and Gigiri', 6130, 'PVAT16', 'employee'], [1, 'Client lunch – Tujenge Housing board', 6190, 'PVAT16', 'employee'], [9, 'Parking and tolls – Expressway', 6130, null, 'petty'], [8, 'Tea, sugar and milk for staff', 6050, null, 'petty'], [2, 'Courier – KRA documents', 6150, null, 'petty']];
    cl.forEach(([ei, desc, accc, tax, by], i) => { const d = day(m, 6 + i * 5); if (d > today) return; const x = store.insert('expenses', { name: store.seq('EXP/', 4), employeeId: emps[ei].id, date: d, desc, accountCode: String(accc), taxCode: tax, amount: r2(R.int(12, 95) * 100), paidBy: by, kind: 'expense', state: 'submitted', projectId: ei === 5 && jobs.find((j) => j.id && j.m <= mi) ? jobs.filter((j) => j.id && j.m <= mi).slice(-1)[0].id : null, receiptRef: tax ? `KRACU0${R.int(1000000, 9999999)}` : '' });
      if (addDays(d, 3) <= addDays(today, -5)) { op.approveExpense(store, x.id, addDays(d, 2)); if (x.paidBy === 'employee' && addDays(d, 9) <= today) op.reimburseExpense(store, x.id, 'MPESA', addDays(d, 9)); } });
    if (day(m, 3) <= today) { const pc = accountBalance(store, '1030', { to: day(m, 3) }); if (pc < 20000) op.topUpPetty(store, Math.round((30000 - pc) / 100) * 100, 'BNK1', day(m, 3)); }
    if (mi === 7 || mi === 10) { const x = store.insert('expenses', { name: store.seq('EXP/', 4), employeeId: emps[mi === 7 ? 6 : 9].id, date: day(m, 18), desc: 'Salary advance – school fees', accountCode: '1110', amount: 8000, paidBy: 'company', kind: 'advance', state: 'submitted' }); if (day(m, 19) <= today) { op.approveExpense(store, x.id); op.reimburseExpense(store, x.id, 'MPESA', day(m, 19)); } }
    for (const dd of [7, 14, 21, 28]) { const d = day(m, dd); if (d > today) continue; const b = accountBalance(store, '1020', { to: d }); if (b > 250000) { const amt = Math.floor((b - 150000) / 1000) * 1000; postMove(store, { date: d, journal: 'MPESA', ref: 'Paybill settlement to Equity Bank', lines: [{ account: '1000', debit: amt, label: 'M-Pesa settlement' }, { account: '1020', credit: amt, label: 'Settlement to bank' }], sourceType: 'transfer' }); } }
    bankFee(day(m, 28), 'BNK1', 1150 + R.int(0, 6) * 55, 'Ledger fees and RTGS charges');
    bankFee(day(m, 28), 'MPESA', 2200 + R.int(0, 30) * 35, 'M-Pesa Paybill transaction charges');
    // payroll for completed months
    if (me < today) {
      // leave: some annual leave, one unpaid stint
      if (mi === 4) store.insert('leaves', { employeeId: emps[7].id, type: 'UNP', from: day(m, 11), to: day(m, 13), days: 3, state: 'approved', reason: 'Family matter upcountry' });
      if (mi % 2 === 0) { const ei = R.int(1, 10); const f = day(m, 14 + R.int(0, 5)); store.insert('leaves', { employeeId: emps[ei].id, type: 'ANN', from: f, to: addDays(f, 3), days: 4, state: 'approved', reason: 'Annual leave' }); }
      const run = op.draftPayrun(store, m.slice(0, 7));
      run.slips.forEach((s) => { const e = store.get('employees', s.employeeId); if (['Samuel Kiprono', 'Joseph Wekesa'].includes(e.name)) { s.inputs.overtime = R.int(0, 6) * 1000; op.recomputeSlip(store, run, run.slips.indexOf(s)); } if (mi === 11 - (today.slice(5, 7) === '12' ? 0 : 0) && m.slice(5, 7) === '12') { s.inputs.bonus = Math.round(e.contract.basic * 0.25); op.recomputeSlip(store, run, run.slips.indexOf(s)); } });
      op.postPayrun(store, run.id, me);
      op.payNetSalaries(store, run.id, 'BNK1', me);
      op.depreciateMonth(store, m.slice(0, 7));
      const due9 = addDays(me, 9); if (due9 <= today) op.remitStatutory(store, run.id, 'BNK1', due9);
      const due20 = addDays(me, 20);
      if (due20 <= today) {
        op.settleVat(store, m, me, due20);
        const vp = accountBalance(store, '2120', { to: due20 });
        if (vp < 0) postMove(store, { date: due20, journal: 'BNK1', ref: `VAT ${m.slice(0, 7)} – KRA PRN ${R.int(2026000000, 2026999999)}`, lines: [{ account: '2120', debit: -vp, label: 'VAT paid to KRA' }, { account: '1000', credit: -vp, label: 'VAT paid to KRA' }], sourceType: 'tax' });
        for (const [a, lbl] of [['2270', 'Withholding income tax'], ['2275', 'Withholding VAT']]) { const b = accountBalance(store, a, { to: me }); if (b < 0) postMove(store, { date: due20, journal: 'BNK1', ref: `${lbl} ${m.slice(0, 7)}`, lines: [{ account: a, debit: -b, label: `${lbl} remitted` }, { account: '1000', credit: -b, label: `${lbl} remitted` }], sourceType: 'tax' }); }
      }
    }
  });

  // --- CRM leads (open pipeline plus history) ---
  const leadNames = [['Fit-out of 3rd floor offices', 3, 2400000], ['Ceiling replacement – classroom block', 2, 640000], ['Tiling for 24 apartments', 1, 3100000], ['Pharmacy shop fit, Ruiru', 4, 780000], ['Showroom lighting upgrade', 7, 420000],
    ['Staff quarters repainting', 9, 1150000], ['Reception and boardroom refurbishment', 5, 1680000], ['Clinic partitions – second branch', 0, 950000], ['Warehouse office mezzanine', 3, 2200000], ['School library shelving and lighting', 2, 560000],
    ['Paint supply contract 2027', 5, 1800000], ['Kampala hotel rooms – flooring', 10, 4200000], ['Hardware stock supply, monthly', 8, 300000], ['Glass partitions – NGO office', 6, 870000], ['Kitchen and pantry remodel', 1, 690000],
    ['Field office extension', 11, 1500000], ['Laboratory ceiling and LED retrofit', 4, 1250000], ['Conference wing acoustic ceiling', 9, 2050000]];
  const stagesOpen = ['new', 'new', 'qualified', 'qualified', 'proposal', 'proposal', 'negotiation', 'won', 'lost', 'qualified', 'new', 'proposal', 'won', 'negotiation', 'lost', 'new', 'proposal', 'qualified'];
  leadNames.forEach(([name, ci, amt], i) => {
    const st = stagesOpen[i]; const created = addDays(today, -R.int(3, 75));
    const ld = store.insert('leads', { name, partnerId: cust[ci].id, contact: ['Dr. Achieng Odhiambo', 'Mr. Kiptoo Langat', 'Mrs. Njeri Gachanja', 'Mr. Ali Hassan', 'Ms. Wairimu Muriuki', 'Mr. Otieno Okoth'][i % 6], phone: cust[ci].phone, email: cust[ci].email,
      expected: amt, probability: { new: 10, qualified: 30, proposal: 55, negotiation: 75, won: 100, lost: 0 }[st], stage: st, userId: users[i % 3].id, source: SOURCES[i % SOURCES.length], createdAt: created, closedDate: ['won', 'lost'].includes(st) ? addDays(created, R.int(5, 30)) : null,
      expectedClose: addDays(today, R.int(5, 70)), lostReason: st === 'lost' ? R.pick(['Price too high', 'Chose another contractor', 'Project postponed']) : '', priority: R.int(0, 3), tags: [] });
    const acts = [['call', 'Call to confirm site measurements'], ['meeting', 'Site visit with client'], ['email', 'Send revised quotation'], ['todo', 'Prepare BOQ and drawings']];
    if (!['won', 'lost'].includes(st)) { const [t, s] = acts[i % 4]; store.insert('activities', { leadId: ld.id, type: t, summary: s, due: addDays(today, R.int(-3, 9)), userId: ld.userId, done: false }); }
    if (st === 'proposal' || st === 'negotiation') { const so = sell(addDays(today, -R.int(2, 12)), cust[ci], [['GYP-125', 60], ['STD-075', 110], ['SRV-FIT', 1, Math.round(amt * 0.45)], ['SRV-DES', 1, Math.round(amt * 0.06)]], { quoteOnly: true, sent: true, leadId: ld.id, user: ld.userId }); if (so) ld.quoteId = so.id; }
  });
  // a couple of fresh quotations
  sell(addDays(today, -1), cust[5], [['PNT-VS20', 24], ['PNT-PR04', 10], ['SRV-INST', 40]], { quoteOnly: true });
  sell(addDays(today, -2), cust[3], [['LED-6048', 48], ['CBL-25', 4], ['SKT-13D', 30], ['SRV-INST', 24]], { quoteOnly: true, sent: true });
  // an order waiting for delivery, and a draft invoice
  sell(addDays(today, -1), cust[1], [['TIL-6060', 160], ['TIL-ADH', 90]], { noDeliver: true });
  // overdue interest invoice (exempt financial service)
  const intInv = op.createInvoice(store, { type: 'out', partnerId: cust[3].id, date: addDays(today, -20), lines: [{ productId: P('SRV-INT').id, desc: 'Interest on overdue balance (1.5% per month)', qty: 1, price: 6420, taxCode: 'EX' }] });
  op.postInvoice(store, intInv.id);
  // a pending purchase receipt and an RFQ
  const po = store.insert('purchaseOrders', { name: store.seq('P', 5), partnerId: sup[4].id, date: addDays(today, -3), expectedDate: addDays(today, 2), warehouseId: whMain.id, currency: 'KES', state: 'rfq', lines: [{ productId: P('DOR-FL').id, desc: P('DOR-FL').name, qty: 20, price: 6750, discount: 0, taxCode: 'PVAT16' }, { productId: P('FUR-WS14').id, desc: P('FUR-WS14').name, qty: 10, price: 14400, discount: 0, taxCode: 'PVAT16' }] });
  op.confirmPurchase(store, po.id, addDays(today, -3));
  store.insert('purchaseOrders', { name: store.seq('P', 5), partnerId: sup[5].id, date: addDays(today, -1), warehouseId: whMain.id, currency: 'KES', state: 'rfq', lines: [{ productId: P('PPE-KIT').id, desc: P('PPE-KIT').name, qty: 12, price: 2400, discount: 0, taxCode: 'PVAT16' }] });
  // a bill without an eTIMS invoice number (flagged on the VAT report)
  directBill(addDays(today, -6), 8, [['Lorry hire – delivery to Diani', 1, 42000, 'PVAT16', '5020']], { noEtims: true, unpaid: true });
  // pending claims and leave requests
  store.insert('expenses', { name: store.seq('EXP/', 4), employeeId: emps[3].id, date: addDays(today, -2), desc: 'Matatu and boda fares – client visits CBD', accountCode: '6190', amount: 1850, paidBy: 'employee', kind: 'expense', state: 'submitted' });
  store.insert('expenses', { name: store.seq('EXP/', 4), employeeId: emps[5].id, date: addDays(today, -1), desc: 'Fuel – Diani site trip', accountCode: '6130', taxCode: 'PVAT16', amount: 14200, paidBy: 'employee', kind: 'expense', state: 'submitted', projectId: jobs[4].id || null, receiptRef: 'KRACU0' + R.int(1000000, 9999999) });
  store.insert('leaves', { employeeId: emps[4].id, type: 'ANN', from: addDays(today, 8), to: addDays(today, 14), days: 5, state: 'submitted', reason: 'Travel to Eldoret' });
  store.insert('leaves', { employeeId: emps[8].id, type: 'SICK', from: addDays(today, -3), to: addDays(today, -2), days: 2, state: 'submitted', reason: 'Outpatient treatment, note attached' });

  // --- helpdesk ---
  const TK = [['Cracks along gypsum joints in boardroom', 0, 'high', 'In progress', 'Phone'], ['Two LED panels flickering – ground floor', 4, 'normal', 'New', 'WhatsApp'], ['Request for warranty certificate – flooring', 5, 'low', 'Solved', 'Email'],
    ['Door lock not closing – library store', 2, 'normal', 'Waiting on customer', 'Phone'], ['Paint colour mismatch on touch-up', 1, 'high', 'New', 'WhatsApp'], ['Invoice copy needed for audit', 6, 'low', 'Solved', 'Email'],
    ['Delivery short by 6 boxes of tiles', 1, 'urgent', 'In progress', 'Phone'], ['Water stain on ceiling tile after rain', 9, 'normal', 'New', 'Email'], ['Socket outlet loose – room 4', 11, 'normal', 'Solved', 'WhatsApp'], ['eTIMS invoice not showing on KRA portal', 3, 'high', 'In progress', 'Email']];
  TK.forEach(([subject, ci, priority, stage, channel], i) => {
    const created = new Date(new Date(today + 'T09:00:00').getTime() - (i * 19 + 3) * 3600000).toISOString();
    store.insert('tickets', { name: store.seq('HD-', 4), subject, partnerId: cust[ci].id, priority, stage, channel, assigneeId: emps[[5, 6, 1, 7, 6, 2, 8, 7, 6, 2][i]].id, createdAt: created, projectId: null,
      messages: [{ at: created, from: 'customer', body: `${subject}. Please advise when someone can come through.` }, ...(stage !== 'New' ? [{ at: new Date(new Date(created).getTime() + 2 * 3600000).toISOString(), from: 'agent', body: 'Thank you, we have logged this and will confirm a visit time today.' }] : [])], solvedAt: stage === 'Solved' ? new Date(new Date(created).getTime() + 20 * 3600000).toISOString() : null });
  });

  op.migrateErp(store);
  seedExtras(store, today, R, P, whMain, cust);
  buildStatements(store, today, R, mpesaRef, cust);
}

// Manufacturing, showroom till sessions and month-end currency revaluations.
function seedExtras(store, today, R, P, whMain, cust) {
  const kit = store.insert('products', { name: 'Drywall partition kit 2.4 m (pre-cut, assembled frame)', sku: 'KIT-PART24', type: 'product', uom: 'kit', cost: 0, purchasePrice: 0, salePrice: 13900, costMethod: 'fifo', categ: 'Ceilings and partitions', reorderMin: null, reorderMax: null, saleTax: 'VAT16', purchaseTax: 'PVAT16', incomeAccount: '4000', expenseAccount: '5000', active: true, barcode: '6160000004321' });
  const bom = store.insert('boms', { name: 'Partition kit 2.4 m', productId: kit.id, qty: 1, labour: 1800, lines: [{ productId: P('GYP-125').id, qty: 4 }, { productId: P('STD-075').id, qty: 6 }, { productId: P('JNT-020').id, qty: 0.25 }] });
  for (const [d, q] of [[-24, 6], [-9, 8]]) { const mo = op.createMO(store, { bomId: bom.id, qty: q, warehouseId: whMain.id, date: addDays(today, d) }); try { op.produceMO(store, mo.id, addDays(today, d)); } catch (e) { /* components short: stays confirmed */ } }
  op.createMO(store, { bomId: bom.id, qty: 10, warehouseId: whMain.id, date: today });
  // showroom till: three closed sessions and an open one today
  const cashier = store.find('users', (u) => u.access === 'stores') || store.all('users')[0];
  const items = ['PNT-VS20', 'PNT-PR04', 'SKT-13D', 'LED-6048', 'TIL-ADH', 'JNT-020'];
  for (const back of [3, 2, 1, 0]) {
    const date = addDays(today, -back); const ses = op.openPosSession(store, { userId: cashier.id, warehouseId: whMain.id, openingCash: 5000, date });
    for (let k = 0; k < 4 + R.int(0, 3); k++) {
      const ls = [R.pick(items), R.pick(items)].filter((x, i, a) => a.indexOf(x) === i).map((sku) => { const p = P(sku); return { productId: p.id, qty: R.int(1, 4), price: p.salePrice, taxCode: 'VAT16' }; });
      const total = op.docTotals(ls).total; const mp = R.chance(0.6);
      try { op.posSale(store, { sessionId: ses.id, lines: ls, payments: [mp ? { method: 'mpesa', amount: total, ref: 'T' + R.int(100000000, 999999999) } : { method: 'cash', amount: Math.ceil(total / 100) * 100 }], date }); } catch (e) { /* out of stock */ }
    }
    if (back > 0) op.closePosSession(store, ses.id, r2(op.posSessionTotals(store, ses).expectedCash - (back === 2 ? 50 : 0)), date);
  }
  // month-end revaluation of open USD and UGX balances for the last two closed months
  for (const k of [2, 1]) { const me = monthEnd(addMonths(monthStart(today), -k)); try { op.postFxRevaluation(store, me); } catch (e) { /* nothing open */ } }
}

// Bank and M-Pesa statements for the last six weeks; older items are already reconciled.
function buildStatements(store, today, R, mpesaRef, cust) {
  const from = addDays(today, -42);
  for (const jr of store.where('journals', (j) => j.type === 'bank' && ['BNK1', 'MPESA'].includes(j.code))) {
    jr.statementFrom = from;
    jr.statementOpening = accountBalance(store, store.get('accounts', jr.accountId).code, { to: addDays(from, -1) });
    for (const p of store.where('payments', (p) => p.journalId === jr.id && p.date < from)) p.statementLineId = -1;
    for (const m of store.all('moves')) {
      if (m.state !== 'posted' || m.date < from) continue;
      for (const l of m.lines) {
        if (l.accountId !== jr.accountId) continue;
        const amt = r2(l.debit - l.credit);
        const recent = m.date > addDays(today, -6);
        const pay = m.sourceType === 'payment' ? store.get('payments', m.sourceId) : null;
        const partner = m.partnerId ? store.get('partners', m.partnerId)?.name : '';
        if (recent && pay && R.chance(0.15)) { pay.statementLineId = null; continue; } // not yet on the statement
        const sl = store.insert('statementLines', { journalId: jr.id, date: m.date, amount: amt, label: jr.subtype === 'mpesa' ? (amt > 0 ? `C2B Paybill ${partner}` : `B2B/B2C ${l.label}`) : (partner ? `${amt > 0 ? 'RTGS IN' : 'EFT OUT'} ${partner}` : l.label), ref: pay?.ref || m.ref, partnerName: partner, state: recent && pay ? 'open' : 'matched', paymentId: pay && !recent ? pay.id : null, moveId: !pay ? m.id : null });
        if (pay && !recent) pay.statementLineId = sl.id;
        if (pay && recent) pay.statementLineId = null;
      }
    }
    // items that are on the statement but not yet in the books
    if (jr.code === 'BNK1') {
      store.insert('statementLines', { journalId: jr.id, date: addDays(today, -2), amount: -395, label: 'SMS alert charges', ref: 'CHG', state: 'open' });
      store.insert('statementLines', { journalId: jr.id, date: addDays(today, -1), amount: -1250, label: 'Cheque book issue fee', ref: 'CHQBK', state: 'open' });
    } else {
      // Paybill receipts quoting invoice numbers, waiting to be matched
      const open = store.where('invoices', (i) => i.type === 'out' && i.state === 'posted' && i.currency === 'KES' && op.invoiceResidual(i) > 0 && op.invoiceResidual(i) < 200000).slice(-3);
      open.forEach((inv, k) => store.insert('statementLines', { journalId: jr.id, date: addDays(today, -k), amount: op.invoiceResidual(inv), label: `C2B Paybill 522533 · ${store.get('partners', inv.partnerId).name}`, ref: `${mpesaRef()} · Acc ${inv.name.split('/').pop()}`, billRef: inv.name, msisdn: maskPhone('2547' + String(10000000 + k * 3371331).slice(0, 8)), partnerName: store.get('partners', inv.partnerId).name, state: 'open' }));
      store.insert('statementLines', { journalId: jr.id, date: addDays(today, -1), amount: 3500, label: 'C2B Paybill 522533 · JOHN MWANGI', ref: `${mpesaRef()} · Acc SHOWROOM`, msisdn: '07•• ••• 034', state: 'open' });
    }
  }
}
