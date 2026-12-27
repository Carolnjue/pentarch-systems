// Sample data for Pentarch eTIMS Connect. Every business, person and PIN here is fictional.
import { rng, r2, addDays } from './util.js';
import { itemCode } from './etims.js';

export const FIRM = { name: 'Achieng & Mwangi Certified Public Accountants', short: 'Achieng & Mwangi CPA', town: 'Nairobi' };

const CLIENTS = [
  { key: 'kilele', name: 'Kilele Agrovet Supplies Ltd', short: 'Kilele Agrovet', pin: 'P051742398K', town: 'Nakuru', sector: 'Agricultural inputs and equipment', serial: 'KLL-OSCU-0001', prefix: 'KAS' },
  { key: 'ndovu', name: 'Ndovu Ridge Hardware Ltd', short: 'Ndovu Ridge', pin: 'P052219874M', town: 'Thika', sector: 'Building materials', serial: 'NDR-OSCU-0001', prefix: 'NRH' },
  { key: 'pwani', name: 'Pwani Freightlink Ltd', short: 'Pwani Freightlink', pin: 'P051098765Q', town: 'Mombasa', sector: 'Clearing, forwarding and transport', serial: 'PWF-VSCU-0001', prefix: 'PFL', vscu: true },
];

// item: [name, classCode, productType, pkg, qtyUnit, taxType, price, opening, unit label]
// classification codes are UNSPSC classes or families from the searchable list; VAT Act references for exempt and zero-rated items
const ITEMS = {
  kilele: [
    ['Knapsack sprayer 16 L', '21101800', 2, 'CT', 'U', 'B', 3450, 120],
    ['Wheelbarrow, heavy duty', '27112000', 2, 'NT', 'U', 'B', 6200, 40],
    ['Drip irrigation kit, 1/8 acre', '21100000', 2, 'CT', 'SET', 'B', 14500, 25],
    ['Hand hoe with handle', '27112000', 2, 'NT', 'U', 'B', 680, 300],
    ['Shade net 50%, 4 m × 50 m', '21102300', 2, 'RO', 'MTR', 'B', 210, 1600],
    ['Day-old layer chicks', '10100000', 1, 'CT', 'U', 'A', 145, 2500, '0018.11.00'],
    ['Water tank 1,000 L', '24111800', 2, 'NT', 'U', 'B', 11800, 30],
    ['Soil testing service', '70000000', 3, 'NT', 'U', 'B', 2500, 0],
    ['Delivery within Nakuru', '78101800', 3, 'NT', 'U', 'B', 1200, 0],
  ],
  ndovu: [
    ['Cement 50 kg', '30110000', 2, 'BG', 'BG', 'B', 780, 900],
    ['Iron sheet gauge 30, 3 m', '30150000', 2, 'NT', 'U', 'B', 1150, 600],
    ['Wire nails 4 in, 1 kg', '31162000', 2, 'CT', 'KG', 'B', 230, 1500],
    ['Emulsion paint 20 L', '31211500', 2, 'BJ', 'U', 'B', 7400, 80],
    ['Deformed bar Y12, 12 m', '30100000', 2, 'NT', 'U', 'B', 1320, 700],
    ['PVC pipe 4 in, 6 m', '40170000', 2, 'NT', 'U', 'B', 1650, 220],
    ['Ballast, per tonne', '11110000', 1, 'NT', 'TNE', 'B', 2600, 120],
    ['Site delivery, Thika area', '78101800', 3, 'NT', 'U', 'B', 2500, 0],
  ],
  pwani: [
    ['Customs clearing, per entry', '78140000', 3, 'NT', 'U', 'B', 18500, 0],
    ['Container haulage Mombasa–Nairobi', '78101800', 3, 'NT', 'U', 'B', 145000, 0],
    ['Export haulage to Kampala', '78101800', 3, 'NT', 'U', 'C', 285000, 0, '0020.22.00'],
    ['Warehousing, per pallet-week', '78131600', 3, 'NT', 'U', 'B', 650, 0],
    ['Cargo insurance recharge', '84130000', 3, 'NT', 'U', 'A', 1, 0, '0002.21.00'],
    ['Port storage disbursement', '78131600', 3, 'NT', 'U', 'D', 1, 0],
  ],
};

const CUSTOMERS = {
  kilele: [['Rongai Dairy Farmers Co-operative', 'P051334421H', true], ['Subukia Greenhouse Growers Ltd', 'P052008817C', true], ['Njoro Poultry Hub', 'A008731264Z', true], ['Molo Highlands Farm Ltd', 'P051889203N', true], ['Walk-in customer', '', false], ['Bahati Youth Agri Group', 'P052441902T', true], ['Gulu Agro Traders (Uganda)', '', false, true]],
  ndovu: [['Juja Heights Developers Ltd', 'P052319982F', true], ['Makongeni Builders', 'A007752183R', true], ['Gatundu Water Project Ltd', 'P051672091B', true], ['Walk-in customer', '', false], ['Ruiru Apartments Ltd', 'P052501144D', true], ['Kenol Construction Co.', 'P051400276W', true]],
  pwani: [['Coastline Edible Oils Ltd', 'P051220987L', true], ['Mtwapa Steel Mills Ltd', 'P052116734S', true], ['Kampala Fresh Exports Ltd (Uganda)', '', false, true], ['Voi Cement Distributors Ltd', 'P051773092X', true], ['Kilifi Cashew Processors Ltd', 'P052900341E', true]],
};

const SUPPLIERS = {
  kilele: [['Eldama Steel Fabricators Ltd', 'P051883012G'], ['Rift Plastics Industries Ltd', 'P052177630J'], ['Naivasha Hatcheries Ltd', 'P051602289A'], ['Menengai Transporters', 'A009210554P']],
  ndovu: [['Athi River Cement Works Ltd', 'P051092276V'], ['Thika Roofing Mills Ltd', 'P052260031U'], ['Kiambu Paints Ltd', 'P051739920Y'], ['Mlolongo Steel Rollers Ltd', 'P052008766K']],
  pwani: [['Bandari Truck Repairs Ltd', 'P051661023C'], ['Changamwe Fuel Station Ltd', 'P052338877N'], ['Likoni Office Supplies', 'A007120983H'], ['Shimanzi Tyres Ltd', 'P051400918B']],
};
// supplier compliance as the PIN checker showed it at the last check
const SUP_STATUS = { kilele: ['', '', '', 'special'], ndovu: ['', '', 'notice', 'dormant'], pwani: ['', '', '', ''] };
const SUPPLY = { // supplier index -> [item index, qty range, cost factor]
  kilele: [[0, [40, 90], 0.62], [2, [8, 20], 0.6], [5, [800, 2000], 0.55], [6, [8, 18], 0.65]],
  ndovu: [[0, [300, 600], 0.78], [1, [150, 300], 0.72], [3, [20, 40], 0.6], [4, [200, 400], 0.8]],
  pwani: [[null, [1, 1], 1], [null, [1, 1], 1], [null, [1, 1], 1], [null, [1, 1], 1]],
};
const PWANI_SUP = [['Truck service and parts', 'B', 48000], ['Diesel, fleet account', 'B', 210000], ['Printer paper and toner', 'B', 9500], ['Tyres 315/80 R22.5', 'B', 96000]];

export function seedEtims(s, today = '2026-12-27') {
  const R = rng(20261227);
  s.setting('firm', FIRM);
  s.setting('client', null);
  const clientIds = {};
  for (const c of CLIENTS) {
    const cl = s.insert('clients', { name: c.name, short: c.short, pin: c.pin, town: c.town, sector: c.sector, prefix: c.prefix, nextNo: 1, nextCn: 1, creditBf: {}, created: '2026-09-01' });
    clientIds[c.key] = cl.id;
    s.insert('devices', { clientId: cl.id, kind: c.vscu ? 'VSCU' : 'OSCU', serial: c.serial, bhfId: '00', sdcId: 'KRACU' + String(400000000 + cl.id * 1735).padStart(9, '0'), mrcNo: 'MRC' + String(10000000 + cl.id * 2213), initialised: '2026-09-02T10:14:00', mode: 'training', online: true, sim: { seq: { rcpt: 0, total: 0 }, received: [], lost: {} } });
    const items = ITEMS[c.key].map(([name, classCode, productType, pkg, qtyUnit, taxType, price, opening, vatRef], i) => s.insert('items', { clientId: cl.id, name, classCode, productType, pkg, qtyUnit, taxType, price, opening, vatRef: vatRef || '', origin: 'KE', code: itemCode('KE', productType, pkg, qtyUnit, i + 1), registered: '2026-09-02' }));
    // one item still to register, so the import shows that check
    const extra = { kilele: ['Mist blower, petrol', '21101800', 2, 'CT', 'U', 'B', 38500, 6], ndovu: ['Tile adhesive 20 kg', '31200000', 2, 'BG', 'BG', 'B', 950, 140], pwani: ['Fumigation service', '76000000', 3, 'NT', 'U', 'B', 7500, 0] }[c.key];
    items.push(s.insert('items', { clientId: cl.id, name: extra[0], classCode: extra[1], productType: extra[2], pkg: extra[3], qtyUnit: extra[4], taxType: extra[5], price: extra[6], opening: extra[7], origin: 'KE', code: itemCode('KE', extra[2], extra[3], extra[4], items.length + 1), registered: null }));
    const custs = CUSTOMERS[c.key].map(([name, pin, b2b, export_]) => s.insert('customers', { clientId: cl.id, name, pin, b2b, export: !!export_, pinChecked: pin ? '2026-09-03' : null }));
    const sups = SUPPLIERS[c.key].map(([name, pin], i) => s.insert('suppliers', { clientId: cl.id, name, pin, vat: SUP_STATUS[c.key][i] === 'dormant' ? 'Dormant' : 'Active', statusFrom: SUP_STATUS[c.key][i] === 'special' ? '2026-12-01' : SUP_STATUS[c.key][i] === 'dormant' ? '2026-11-15' : null, specialTable: SUP_STATUS[c.key][i] === 'special', notice: SUP_STATUS[c.key][i] === 'notice', etims: true, pinChecked: '2026-11-30' }));
    const dev = s.find('devices', (d) => d.clientId === cl.id);

    // ---- sales Oct 1 to Dec 23 ----
    let date = '2026-10-01';
    while (date <= '2026-12-23') {
      const dow = new Date(date + 'T12:00:00').getDay();
      const nInv = dow === 0 ? 0 : R.int(c.key === 'pwani' ? 0 : 1, c.key === 'pwani' ? 2 : 3);
      for (let k = 0; k < nInv; k++) {
        const cust = R.pick(custs);
        const pool = items.filter((it) => it.registered);
        const nl = R.int(1, c.key === 'pwani' ? 2 : 4); const lines = []; const used = new Set();
        for (let j = 0; j < nl; j++) {
          let it = R.pick(pool); if (used.has(it.id)) continue; used.add(it.id);
          if (cust.export && it.taxType === 'B' && c.key === 'pwani') it = items[2];
          let qty = it.productType === 3 ? R.int(1, 3) : it.price > 5000 ? R.int(1, 4) : it.qtyUnit === 'MTR' ? R.int(20, 200) : R.int(5, 60);
          let price = it.price;
          if (it.name.startsWith('Cargo insurance')) { qty = 1; price = R.int(8, 30) * 1000; }
          if (it.name.startsWith('Port storage')) { qty = 1; price = R.int(12, 60) * 1000; }
          lines.push({ itemId: it.id, code: it.code, desc: it.name, qty, price, discount: 0, taxType: cust.export ? 'C' : it.taxType });
        }
        if (!lines.length) continue;
        const number = `${c.prefix}-${String(cl.nextNo++).padStart(5, '0')}`;
        s.update('clients', cl.id, { nextNo: cl.nextNo });
        s.insert('invoices', { clientId: cl.id, type: 'S', number, date, buyerName: cust.name, buyerPin: cust.pin, customerId: cust.id, b2b: cust.b2b, payment: R.pick(['02', '06', '06', '01', '04']), lines, status: 'draft', source: R.chance(0.7) ? 'import' : 'manual', attempts: [] });
      }
      date = addDays(date, 1);
    }
    // ---- supplier invoices received under this PIN ----
    let pd = '2026-10-03';
    while (pd <= '2026-12-22') {
      const si = R.int(0, sups.length - 1); const sup = sups[si];
      let lines;
      if (c.key === 'pwani') { const [desc, tt, amt] = PWANI_SUP[si]; lines = [{ itemId: null, desc, qty: 1, price: R.int(Math.round(amt * 0.7), Math.round(amt * 1.2)), taxType: tt }]; }
      else { const [ix, [a, b], f] = SUPPLY[c.key][si]; const it = items[ix]; lines = [{ itemId: it.id, desc: it.name, qty: R.int(a, b), price: r2(it.price * f), taxType: it.taxType }]; }
      s.insert('purchases', { clientId: cl.id, supplierId: sup.id, supplierName: sup.name, supplierPin: sup.pin, number: `${sup.name.split(' ')[0].toUpperCase().slice(0, 4)}-${R.int(10000, 99999)}`, date: pd, lines, status: pd < '2026-12-10' ? '02' : '01', received: pd, decided: pd < '2026-12-10' ? addDays(pd, R.int(0, 3)) : null, cuInvoiceNo: `KRACU${String(R.int(1e8, 9e8))}/${String(R.int(1000, 99999)).padStart(6, '0')}` });
      pd = addDays(pd, R.int(3, 6));
    }
    // ---- bills in the client's own books, to match against eTIMS ----
    for (const p of s.where('purchases', (x) => x.clientId === cl.id)) { const t = p.lines.reduce((a, l) => a + l.qty * l.price * (1 + (l.taxType === 'B' ? 0.16 : 0)), 0); s.insert('bills', { clientId: cl.id, supplierName: p.supplierName, supplierPin: p.supplierPin, number: p.number, date: p.date, total: r2(t), category: 'Stock and supplies' }); }
    const billExtra = [
      ['Kenya Power token purchases', '', 'KPLC-DEC', '2026-12-05', 18400, 'Utilities'],
      [`${sups[1].name}`, sups[1].pin, 'INV-88213', '2026-12-12', 46400, 'Stock and supplies'],
      ['Staff salaries, November', '', 'PAYROLL-11', '2026-11-28', 612000, 'Salaries and wages'],
      ['Bank charges, November', '', 'BANK-11', '2026-11-30', 3850, 'Bank and insurer fees'],
      ['Nairobi–Kisumu air ticket', '', 'TKT-55120', '2026-11-14', 14200, 'Airline passenger tickets'],
    ];
    for (const [sn, sp, no, d, tot, cat] of billExtra) s.insert('bills', { clientId: cl.id, supplierName: sn, supplierPin: sp, number: no, date: d, total: tot, category: cat });
    s.insert('whtCredits', { clientId: cl.id, month: '2026-11', cert: `WHTV${R.int(100000, 999999)}`, agent: custs[0].name, amount: c.key === 'pwani' ? 6420 : 1880 });
    void dev;
  }
  // ---- users ----
  const U = (name, role, clients, title) => s.insert('users', { name, role, clients, title });
  U('Grace Achieng', 'accountant', Object.values(clientIds), 'Partner, Achieng & Mwangi CPA');
  U('Peter Kariuki', 'finance', [clientIds.kilele], 'Finance manager, Kilele Agrovet');
  U('Faith Wambui', 'clerk', [clientIds.kilele], 'Invoicing clerk, Kilele Agrovet');
  U('Daniel Mutua', 'finance', [clientIds.ndovu], 'Director, Ndovu Ridge Hardware');
  U('Halima Omar', 'finance', [clientIds.pwani], 'Accounts lead, Pwani Freightlink');
  s.setting('user', 1);
  s.setting('client', clientIds.kilele);
  s.setting('today', today);
  return clientIds;
}

// The sample import file, laid out like a QuickBooks Online "Invoice list by line" export.
export function sampleCsv(items) {
  const it = (n) => items.find((i) => i.name.startsWith(n));
  const rows = [
    ['Invoice No', 'Invoice Date', 'Customer', 'Customer Tax ID', 'Product/Service', 'Qty', 'Rate', 'Tax Code', 'Payment Method'],
    ['QB-2041', '24/12/2026', 'Rongai Dairy Farmers Co-operative', 'P051334421H', it('Knapsack')?.code, '6', '3450', 'VAT 16%', 'Credit'],
    ['QB-2041', '24/12/2026', 'Rongai Dairy Farmers Co-operative', 'P051334421H', 'Hand hoe with handle', '24', '680', 'VAT 16%', 'Credit'],
    ['QB-2042', '24/12/2026', 'Subukia Greenhouse Growers Ltd', 'P052008817C', it('Shade net')?.code, '150', '210', 'VAT 16%', 'Mobile money'],
    ['QB-2042', '24/12/2026', 'Subukia Greenhouse Growers Ltd', 'P052008817C', 'Delivery within Nakuru', '1', '1200', 'VAT 16%', 'Mobile money'],
    ['QB-2043', '24/12/2026', 'Njoro Poultry Hub', 'A008731264Z', 'Day-old layer chicks', '500', '145', 'Exempt', 'Mobile money'],
    ['QB-2044', '24/12/2026', 'Molo Highlands Farm Ltd', 'P05188920N', 'Water tank 1,000 L', '2', '11800', 'VAT 16%', 'Bank cheque'],
    ['QB-2045', '24/12/2026', 'Bahati Youth Agri Group', 'P052441902T', 'Mist blower, petrol', '1', '38500', 'VAT 16%', 'Credit'],
    ['QB-2046', '24/12/2026', 'Gulu Agro Traders (Uganda)', '', 'Drip irrigation kit, 1/8 acre', '4', '14500', 'Zero-rated', 'Bank cheque'],
    ['QB-2046', '24/12/2026', 'Gulu Agro Traders (Uganda)', '', 'Knapsack sprayer 16 L', '10', '3450', 'Zero-rated', 'Bank cheque'],
    ['QB-2047', '24/12/2026', 'Walk-in customer', '', 'Hand hoe with handle', '3', '680', 'VAT 16%', 'Cash'],
    ['QB-2048', '24/12/2026', 'Rongai Dairy Farmers Co-operative', 'P051334421H', 'Milk cans 50 L', '4', '9800', 'VAT 16%', 'Credit'],
  ];
  return rows.map((r) => r.map((v) => (/[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
}
