// Three fictional sample organisations for Pentarch Books. All transactions go through ops.js, so the books balance.
import { r2, rng, iso, addDays, addMonths, monthStart, monthEnd, maskPhone } from '../erp/core/util.js';
import { postMove } from '../erp/core/ledger.js';
import * as op from './ops.js';
import { seedMvule } from './story-seed.js';

const BASE = [
  ['1000', 'Bank – current account', 'bank'], ['1010', 'M-Pesa Till', 'bank'], ['1020', 'Cash box', 'bank'], ['1100', 'Money owed to us (debtors)', 'receivable'], ['1150', 'Loans to members', 'current_asset'],
  ['1200', 'VAT on purchases', 'current_asset'], ['1500', 'Equipment and furniture', 'fixed_asset'], ['1510', 'Investments (money market fund)', 'fixed_asset'], ['2000', 'Money we owe (creditors)', 'payable'], ['2100', 'VAT on sales', 'current_liability'],
  ['2200', 'Accrued expenses', 'current_liability'], ['3000', "Owner's capital", 'equity'], ['3100', 'Retained surplus', 'equity'],
  ['4000', 'Sales', 'income'], ['4010', 'Services and consultations', 'income'], ['4100', 'Grant income', 'income'], ['4200', 'Donations', 'income'], ['4300', 'Interest on member loans', 'income'], ['4400', 'Fines and other income', 'other_income'], ['4500', 'Investment income', 'other_income'],
  ['5000', 'Purchases of stock', 'cogs'], ['6000', 'Salaries and stipends', 'expense'], ['6100', 'Rent', 'expense'], ['6110', 'Electricity and water', 'expense'], ['6120', 'Airtime and internet', 'expense'], ['6130', 'Transport and fuel', 'expense'], ['6140', 'Training and workshops', 'expense'],
  ['6150', 'Office supplies', 'expense'], ['6160', 'Bank and M-Pesa charges', 'expense'], ['6170', 'Marketing', 'expense'], ['6180', 'Audit and professional fees', 'expense'], ['6190', 'Meals and refreshments', 'expense'], ['6200', 'Repairs', 'expense'], ['6210', 'Licences and permits', 'expense'], ['6220', 'Programme materials', 'expense'], ['6230', 'Meeting costs', 'expense'],
];
export const ORGS = {
  business: { kind: 'business', name: 'Mvule Interiors & Supplies Ltd', place: 'Baba Dogo Road, Ruaraka, Nairobi', pin: 'P052614387K', vat: true, phone: '+254 700 000 218', till: 'Paybill 522533 · Account: invoice number', equity: 'Share capital', pl: 'Profit and loss', linkedOne: true },
  ngo: { kind: 'ngo', name: 'Tumaini Youth Trust', place: 'Milimani, Kisumu', pin: 'P051877230Q', vat: false, phone: '+254 700 000 911', till: 'Paybill 880 412', equity: 'Accumulated fund', pl: 'Income and expenditure' },
  chama: { kind: 'chama', name: 'Umoja Women Investment Group', place: 'Makongeni, Thika', pin: 'P052011458C', vat: false, phone: '+254 700 000 225', till: 'Paybill 247 247 · Acc 0700 000 225', equity: "Members' savings", pl: 'Income and expenditure' },
};

export function seedBooks(store, kind = 'business', today = iso(new Date())) {
  const R = rng(kind === 'business' ? 11 : kind === 'ngo' ? 22 : 33);
  const org = ORGS[kind]; store.setting('org', org); store.setting('today', today);
  const start = addMonths(monthStart(today), -11); const open = addDays(start, -1);
  for (const [code, name, type] of BASE) store.insert('accounts', { code, name: code === '3000' ? org.equity : code === '1010' ? (kind === 'business' ? 'M-Pesa Till' : 'M-Pesa Paybill') : name, type });
  for (const [code, name] of [['SALES', 'Sales'], ['BILLS', 'Bills'], ['CASH', 'Cashbook'], ['OPEN', 'Opening balances'], ['GEN', 'General']]) store.insert('journals', { code, name, type: 'general' });
  const day = (m, d) => `${m.slice(0, 8)}${String(Math.min(d, +monthEnd(m).slice(8))).padStart(2, '0')}`;
  const months = Array.from({ length: 12 }, (_, i) => addMonths(start, i));
  const C = (name, phone, type, extra = {}) => store.insert('contacts', { name, phone, type, ...extra });
  const money = (d) => { if (d.date > today) return null; return op.recordMoney(store, d); };
  const mref = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'T'; for (let i = 0; i < 9; i++) s += A[Math.floor(R.next() * A.length)]; return s; };

  if (kind === 'business') seedMvule(store, today);

  if (kind === 'ngo') {
    postMove(store, { date: open, journal: 'OPEN', ref: 'Opening balances', lines: [{ account: '1000', debit: 1250000 }, { account: '1010', debit: 45000 }, { account: '1020', debit: 8000 }, { account: '1500', debit: 320000 }, { account: '3000', credit: 1623000 }], sourceType: 'opening' });
    const donors = [C('Lake Basin Education Fund', '+254 20 555 0101', 'donor'), C('Nyanza Community Grants Programme', '+254 57 202 3344', 'donor'), C('Individual supporters', '', 'donor')];
    const vend = [C('Kondele Printers', '07•• ••• 449', 'supplier'), C('Dunga Hill Conference Centre', '07•• ••• 120', 'supplier', { pin: 'P051220981K' }), C('Milimani Plaza (landlord)', '07•• ••• 201', 'supplier')];
    const f1 = store.insert('funds', { code: 'TYT-DSG-01', name: 'Digital skills for girls', donorId: donors[0].id, start: start, end: addDays(addMonths(start, 12), -1), amount: 4800000 });
    const f2 = store.insert('funds', { code: 'TYT-WSH-02', name: 'Schools WASH clubs', donorId: donors[1].id, start: addMonths(start, 2), end: addDays(addMonths(start, 14), -1), amount: 2600000 });
    const f0 = store.insert('funds', { code: 'CORE', name: 'Unrestricted core costs', donorId: donors[2].id, start, end: addDays(addMonths(start, 12), -1), amount: 0 });
    const B = (f, code, amount, line) => store.insert('budgets', { fundId: f.id, accountCode: code, amount, line });
    B(f1, '6000', 1680000, '1.1 Trainer stipends'); B(f1, '6140', 1260000, '1.2 Bootcamps and workshops'); B(f1, '6130', 420000, '1.3 Learner transport'); B(f1, '6120', 360000, '1.4 Data bundles for learners'); B(f1, '6220', 720000, '1.5 Laptops and materials'); B(f1, '6180', 120000, '1.6 Project audit'); B(f1, '4100', 4800000, 'Grant');
    B(f2, '6220', 1150000, '2.1 Handwashing stations and kits'); B(f2, '6140', 640000, '2.2 Club patron training'); B(f2, '6130', 380000, '2.3 Field monitoring'); B(f2, '6000', 430000, '2.4 Field officer stipend'); B(f2, '4100', 2600000, 'Grant');
    B(f0, '6100', 540000, 'Office rent'); B(f0, '6110', 60000, 'Utilities'); B(f0, '6150', 90000, 'Stationery'); B(f0, '6160', 30000, 'Bank charges'); B(f0, '6180', 150000, 'Annual audit'); B(f0, '4200', 400000, 'Donations');
    money({ kind: 'grant', date: day(months[0], 8), account: '1000', amount: 2400000, category: '4100', fundId: f1.id, desc: 'Tranche 1 of 2, Digital skills for girls', contactId: donors[0].id, ref: 'SWIFT LBEF/0021' });
    money({ kind: 'grant', date: day(months[6], 12), account: '1000', amount: 2400000, category: '4100', fundId: f1.id, desc: 'Tranche 2 of 2, Digital skills for girls', contactId: donors[0].id, ref: 'SWIFT LBEF/0058' });
    money({ kind: 'grant', date: day(months[2], 15), account: '1000', amount: 1300000, category: '4100', fundId: f2.id, desc: 'Advance 1, Schools WASH clubs', contactId: donors[1].id, ref: 'EFT NCGP/114' });
    if (months[8]) money({ kind: 'grant', date: day(months[8], 10), account: '1000', amount: 780000, category: '4100', fundId: f2.id, desc: 'Advance 2, Schools WASH clubs', contactId: donors[1].id, ref: 'EFT NCGP/162' });
    months.forEach((m, mi) => {
      money({ kind: 'expense', date: day(m, 1), account: '1000', amount: 45000, category: '6100', fundId: f0.id, desc: 'Office rent, Milimani', contactId: vend[2].id });
      money({ kind: 'expense', date: day(m, 27), account: '1000', amount: 140000, category: '6000', fundId: f1.id, desc: 'Trainer stipends (4 trainers)' });
      if (mi >= 2) money({ kind: 'expense', date: day(m, 27), account: '1000', amount: 36000, category: '6000', fundId: f2.id, desc: 'Field officer stipend' });
      money({ kind: 'expense', date: day(m, 6), account: '1010', amount: R.int(24, 34) * 1000, category: '6120', fundId: f1.id, desc: 'Learner data bundles (bulk Safaricom)' });
      if (mi % 2 === 0) money({ kind: 'expense', date: day(m, 18), account: '1000', amount: R.int(150, 230) * 1000, category: '6140', fundId: f1.id, desc: 'Coding bootcamp, venue and meals', contactId: vend[1].id });
      money({ kind: 'expense', date: day(m, 14), account: '1010', amount: R.int(28, 40) * 1000, category: '6130', fundId: f1.id, desc: 'Learner transport refunds (M-Pesa bulk)' });
      if (mi >= 2) { money({ kind: 'expense', date: day(m, 11), account: '1000', amount: R.int(70, 140) * 1000, category: '6220', fundId: f2.id, desc: 'Handwashing stations, soap and kits', contactId: vend[0].id }); money({ kind: 'expense', date: day(m, 21), account: '1010', amount: R.int(22, 38) * 1000, category: '6130', fundId: f2.id, desc: 'School visits, fuel and boda' }); }
      if (mi === 4 || mi === 9) money({ kind: 'expense', date: day(m, 20), account: '1000', amount: 260000, category: '6140', fundId: f2.id, desc: 'Club patron training, 2 days', contactId: vend[1].id });
      if (mi === 3) money({ kind: 'expense', date: day(m, 9), account: '1000', amount: 540000, category: '6220', fundId: f1.id, desc: '12 refurbished laptops', contactId: vend[0].id });
      money({ kind: 'expense', date: day(m, 8), account: '1020', amount: R.int(40, 75) * 100, category: '6150', fundId: f0.id, desc: 'Stationery and printing' });
      money({ kind: 'expense', date: day(m, 9), account: '1010', amount: R.int(38, 60) * 100, category: '6110', fundId: f0.id, desc: 'KPLC and water' });
      money({ kind: 'expense', date: day(m, 28), account: '1000', amount: R.int(14, 24) * 100, category: '6160', fundId: f0.id, desc: 'Bank charges' });
      money({ kind: 'income', date: day(m, 16), account: '1010', amount: R.int(12, 45) * 1000, category: '4200', fundId: f0.id, desc: 'Online and M-Pesa donations', contactId: donors[2].id, ref: mref() });
      money({ kind: 'transfer', date: day(m, 4), account: '1000', toAccount: '1010', amount: 70000, desc: 'Float to M-Pesa for field payments' });
      money({ kind: 'transfer', date: day(m, 4), account: '1000', toAccount: '1020', amount: 7000, desc: 'Petty cash' });
    });
    const inv = store.insert('invoices', { type: 'out', number: 'Draft', contactId: C('Kisumu County Youth Office', '07•• ••• 932', 'customer').id, date: addDays(today, -18), dueDate: addDays(today, 12), state: 'draft', paid: [], lines: [{ desc: 'Facilitation of youth digital skills day', qty: 1, price: 85000, taxCode: null, accountCode: '4010', fundId: f0.id }] });
    op.postInvoice(store, inv.id);
  }

  if (kind === 'chama') {
    postMove(store, { date: open, journal: 'OPEN', ref: 'Opening balances', lines: [{ account: '1000', debit: 312000 }, { account: '1010', debit: 18400 }, { account: '1510', debit: 500000 }, { account: '3000', credit: 760000 }, { account: '3100', credit: 70400 }], sourceType: 'opening' });
    const names = ['Jane Wambui Mwangi', 'Esther Nyokabi Kamau', 'Grace Akinyi Otieno', 'Mary Njeri Waweru', 'Lucy Wanjiru Gitau', 'Catherine Mumbi Kariuki', 'Agnes Wairimu Ndungu', 'Rose Atieno Ouma', 'Ann Muthoni Njoroge', 'Joyce Wangari Mbugua', 'Beatrice Chepkoech Ruto', 'Faith Mwende Musyoka'];
    const roles = ['Chairperson', 'Treasurer', 'Secretary'];
    const mem = names.map((n, i) => store.insert('members', { name: n, phone: maskPhone(`07${String(10 + i * 7).padStart(2, '0')} ${String(220 + i * 31)} ${String(400 + i * 53).slice(0, 3)}`), role: roles[i] || 'Member', joined: '2023-02-01', idNo: String(24500100 + i * 51123).slice(0, 8), share: 2000, openingSavings: 760000 / 12 }));
    // opening savings split equally between members, tagged for member statements
    { const each = r2(760000 / 12); postMove(store, { date: open, journal: 'OPEN', ref: 'Opening savings by member', lines: mem.flatMap((m, i) => { const amt = i === mem.length - 1 ? r2(760000 - each * (mem.length - 1)) : each; return [{ account: '3000', debit: amt, label: 'Opening savings (pooled)' }, { account: '3000', credit: amt, label: `Opening savings ${m.name}`, memberId: m.id }]; }), sourceType: 'opening' }); }
    store.insert('funds', { code: 'MMF', name: 'Money market fund (Sanlam-style MMF, sample)', amount: 0 });
    const loans = [];
    months.forEach((m, mi) => {
      mem.forEach((mm, i) => { if (mi === 11 && i % 4 === 3) return; const d = day(m, 3 + (i % 5)); const late = d > addDays(today, 0); if (late) return; money({ kind: 'contribution', memberId: mm.id, date: d, account: '1010', amount: 2000, desc: `Contribution ${m.slice(0, 7)}`, ref: mref(), method: 'mpesa' }); if (R.chance(0.08)) money({ kind: 'fine', memberId: mm.id, date: d, account: '1010', amount: 200, desc: 'Late contribution fine', ref: mref() }); });
      money({ kind: 'expense', date: day(m, 6), account: '1010', amount: R.int(3, 6) * 100, category: '6160', desc: 'Paybill charges' });
      money({ kind: 'expense', date: day(m, 7), account: '1020', amount: 1500, category: '6230', desc: 'Monthly meeting: tea and snacks' });
      if (mi % 2 === 0) money({ kind: 'transfer', date: day(m, 8), account: '1010', toAccount: '1000', amount: 40000, desc: 'Paybill to group bank account' });
      if (mi % 3 === 1) money({ kind: 'transfer', date: day(m, 9), account: '1010', toAccount: '1020', amount: 5000, desc: 'Cash for meetings' });
      if (mi % 3 === 2) money({ kind: 'income', date: day(m, 25), account: '1000', amount: R.int(9, 13) * 1000, category: '4500', desc: 'Money market fund interest (quarterly)' });
      // loans to members
      if ([1, 3, 4, 6, 8, 9].includes(mi)) { const mm = mem[[2, 5, 8, 0, 10, 4][[1, 3, 4, 6, 8, 9].indexOf(mi)]]; const d = day(m, 10); if (d <= today) { const ln = store.insert('loans', { memberId: mm.id, date: d, principal: [30000, 50000, 20000, 60000, 25000, 40000][loans.length], rate: 1.5, months: 6, purpose: ['School fees', 'Stock for business', 'Medical bill', 'Dairy cow', 'Sewing machine', 'Rent deposit'][loans.length], repayments: [] }); loans.push(ln); money({ kind: 'loan', loanId: ln.id, date: d, account: '1000', amount: ln.principal, desc: `Loan to ${mm.name}: ${ln.purpose}` }); } }
      for (const ln of loans) { const d = day(m, 20); if (d <= ln.date || d > today) continue; const s = op.loanState(store, ln, d); if (s.principalLeft <= 0) continue; const inst = r2(Math.min(s.total, ln.principal / ln.months + s.interestDue)); if (R.chance(0.9)) money({ kind: 'repayment', loanId: ln.id, date: d, account: '1010', amount: r2(Math.min(Math.ceil(inst), s.total)), desc: `Loan repayment ${store.get('members', ln.memberId).name}`, ref: mref() }); }
    });
    money({ kind: 'expense', date: addDays(today, -40), account: '1000', amount: 6500, category: '6210', desc: 'Annual renewal, Department of Social Development' });
  }

  // people who use the books, and recurring invoices
  const USERS = { business: [['Peter Njoroge Kariuki', 'Managing director', 'owner'], ['Grace Atieno Ouma', 'Accountant', 'bookkeeper'], ['Ndungu & Achieng (auditors)', 'External auditor', 'viewer']], ngo: [['Dr. Pamela Oduor', 'Executive director', 'owner'], ['Brian Onyango', 'Finance officer', 'bookkeeper'], ['Board treasurer', 'Board member', 'viewer']], chama: [['Esther Nyokabi Kamau', 'Treasurer', 'owner'], ['Grace Akinyi Otieno', 'Secretary', 'bookkeeper'], ['Jane Wambui Mwangi', 'Chairperson (view only)', 'viewer']] }[kind];
  const us = USERS.map(([name, title, role]) => store.insert('users', { name, title, role, active: true }));
  store.setting('currentUser', us[0].id);
  if (kind === 'business') {
    // a maintenance retainer agreed this month; the first invoice goes out on the 1st of next month
    const bh = store.find('contacts', (c) => c.name.startsWith('Baraka Heights')) || store.find('contacts', (c) => c.type === 'customer');
    const nx = addMonths(monthStart(today), 1);
    store.insert('recurring', { contactId: bh.id, name: 'Common areas maintenance retainer', freq: 'monthly', day: 1, startDate: nx, nextDate: nx, endDate: '', count: 12, terms: 14, autoIssue: true, autoSend: true, status: 'active', made: 0, lines: [{ desc: 'Monthly maintenance: ceilings, doors and paintwork touch-ups in common areas', qty: 1, price: 38000, taxCode: 'VAT16', accountCode: store.find('accounts', (a) => a.code === '4010') ? '4010' : '4000', fundId: null }], notes: 'Per the maintenance agreement signed this month.' });
  }
  if (kind === 'ngo') {
    const ky = store.find('contacts', (c) => c.name.startsWith('Kisumu County'));
    store.insert('recurring', { contactId: ky.id, name: 'Youth digital skills day (quarterly)', freq: 'quarterly', day: 5, startDate: start.slice(0, 8) + '05', nextDate: start.slice(0, 8) + '05', endDate: addDays(addMonths(start, 12), -1), count: 0, terms: 30, autoIssue: true, autoSend: true, status: 'active', made: 0, lines: [{ desc: 'Facilitation of youth digital skills day', qty: 1, price: 85000, taxCode: null, accountCode: '4010', fundId: store.find('funds', (f) => f.code === 'CORE').id }] });
  }
  const madeInv = op.runRecurring(store, today);
  for (const inv of madeInv) { if (inv.state !== 'posted') continue; const pd = addDays(inv.date, R.int(6, 20)); if (pd <= addDays(today, -10)) money({ kind: 'receipt', invoiceId: inv.id, date: pd, account: R.chance(0.5) ? '1010' : '1000', amount: op.dueOf(inv), ref: mref(), method: 'mpesa' }); }

  // bank statement lines for the last month, mostly matched, a few to reconcile
  const from = addDays(today, -30);
  for (const m of store.where('money', (x) => x.date >= from && ['1000', '1010'].includes(x.account))) {
    const recent = m.date > addDays(today, -5);
    store.insert('bankLines', { account: m.account, date: m.date, amount: m.dir === 'in' ? m.amount : -m.amount, label: bankLabel(store, m), ref: m.ref || m.number, state: recent ? 'open' : 'matched', moneyId: recent ? null : m.id });
  }
  store.insert('bankLines', { account: '1000', date: addDays(today, -2), amount: -350, label: 'Monthly ledger fee', ref: 'CHG', state: 'open' });
  store.insert('bankLines', { account: '1010', date: addDays(today, -1), amount: kind === 'chama' ? 2000 : 4500, label: kind === 'chama' ? 'Paybill receipt, ESTHER NYOKABI' : 'Till payment, unknown customer', ref: mref(), state: 'open' });
}

// How a line reads on the bank or M-Pesa statement
function bankLabel(store, m) {
  if (m.desc) return m.desc;
  const inv = m.invoiceId ? store.get('invoices', m.invoiceId) : null; const who = (inv && store.get('contacts', inv.contactId)?.name) || '';
  if (m.kind === 'receipt') return m.account === '1010' ? `Funds received from ${who.toUpperCase()} Acc ${inv?.number || ''}` : `RTGS ${who} ${inv?.number || ''}`.trim();
  if (m.kind === 'payment') return m.account === '1010' ? `Pay Bill to ${who.toUpperCase()}` : `EFT ${who} ${inv?.supplierRef || inv?.number || ''}`.trim();
  return m.kind;
}
