// Fictional sample sales team for Pentarch CRM: an office equipment supplier in Westlands, Nairobi.
import { r2, rng, iso, addDays, addMonths, monthStart } from '../erp/core/util.js';

export const TABLES = ['audit', 'users', 'companies', 'contacts', 'leads', 'deals', 'activities', 'messages', 'quotes', 'products', 'targets', 'stages', 'templates', 'notes'];
export const COMPANY = { name: 'Nuru Office Solutions Ltd', place: 'Westlands, Nairobi', phone: '+254 709 330 120', email: 'sales@nuru-office.co.ke', pin: 'P051446702Z', currency: 'KES' };
export const STAGES = [['lead-in', 'Qualified', 10], ['contact', 'Contact made', 20], ['demo', 'Demo / site visit', 40], ['proposal', 'Quote sent', 60], ['negotiation', 'Negotiation', 80]];
export const LOST_REASONS = ['Price too high', 'Went with a competitor', 'No budget this year', 'No response', 'Bought second-hand'];

export function seedCrm(store, today = iso(new Date())) {
  const R = rng(4242);
  store.setting('company', COMPANY); store.setting('today', today);
  STAGES.forEach(([k, label, prob], i) => store.insert('stages', { k, label, prob, seq: i, rotDays: [5, 7, 10, 10, 14][i] }));
  const U = [['Achieng Otieno', 'Sales manager', '0722 301 554'], ['Kevin Kiprotich', 'Account executive', '0711 640 278'], ['Mercy Wanjiku', 'Account executive', '0733 902 115'], ['Brian Mutiso', 'Account executive', '0724 118 660'], ['Halima Yusuf', 'Inside sales', '0745 220 913'], ['Dennis Ochieng', 'Inside sales', '0798 305 441']]
    .map(([name, role, phone]) => store.insert('users', { name, role, phone, access: role === 'Sales manager' ? 'manager' : 'agent', email: name.toLowerCase().split(' ')[0] + '@nuru-office.co.ke' }));
  store.setting('me', U[0].id);
  const P = [['Ricoh IM 3000 multifunction copier', 'Copiers', 385000], ['Kyocera ECOSYS M3655 MFP', 'Copiers', 168000], ['HP LaserJet Pro M404dn', 'Printers', 48500], ['Lenovo ThinkPad E14 (i5, 16 GB)', 'Computers', 112000], ['Dell OptiPlex 3000 desktop', 'Computers', 84500], ['Ergonomic task chair', 'Furniture', 18500], ['Executive desk 1.6 m', 'Furniture', 46000], ['Managed print contract (per month)', 'Services', 32000], ['Copier service and toner (per month)', 'Services', 14500], ['Network setup and cabling (per point)', 'Services', 6800]]
    .map(([name, cat, price]) => store.insert('products', { name, cat, price, taxCode: 'VAT16' }));
  [['First contact', 'whatsapp', 'Hello {first}, this is {me} from Nuru Office Solutions. Thank you for your enquiry about {deal}. When is a good time for a short call?'], ['Quote follow-up', 'whatsapp', 'Hi {first}, following up on quotation {quote} for {deal}. Happy to adjust the configuration or payment terms if it helps.'], ['Site visit reminder', 'sms', 'Reminder: Nuru Office Solutions site visit tomorrow for {deal}. Reply 1 to confirm or call {myphone}.'], ['Payment details', 'email', 'Dear {first},\n\nPlease find attached our quotation {quote}. Payment by M-Pesa Paybill 400 222, account {quote}, or by EFT to our Stanbic account.\n\nKind regards,\n{me}']]
    .forEach(([name, channel, body]) => store.insert('templates', { name, channel, body }));
  const CO = [['Savannah Logistics Ltd', 'Logistics', 'Mombasa Road'], ['Brightpath Academy', 'Education', 'Ruiru'], ['Mvita Clearing & Forwarding', 'Logistics', 'Mombasa'], ['Kilimani Medical Centre', 'Healthcare', 'Kilimani'], ['Upper Hill Advocates LLP', 'Legal', 'Upper Hill'], ['Kijani Agro Exporters', 'Agriculture', 'Thika Road'], ['Tujenge Sacco Society', 'Finance', 'Kasarani'], ['Rafiki Microfinance Bank', 'Finance', 'CBD'], ['Lakeside Hotel Kisumu', 'Hospitality', 'Kisumu'], ['Zawadi Girls High School', 'Education', 'Nakuru'], ['Nyota Pharmacies Ltd', 'Healthcare', 'Industrial Area'], ['Amani Tech Hub', 'Technology', 'Kilimani'], ['Mlolongo Referral Hospital', 'Public sector', 'Mlolongo'], ['Mwangaza Insurance Brokers', 'Finance', 'Westlands'], ['Pwani Fresh Produce', 'Agriculture', 'Mombasa'], ['Baraka Construction Co.', 'Construction', 'Syokimau']]
    .map(([name, industry, city]) => store.insert('companies', { name, industry, city }));
  const FN = ['Wanjiru', 'Otieno', 'Achieng', 'Kamau', 'Njeri', 'Mutua', 'Chebet', 'Omondi', 'Wambui', 'Kiprono', 'Akinyi', 'Mwangi', 'Nduta', 'Barasa', 'Atieno', 'Kariuki'];
  const LN = ['Gathoni', 'Ouma', 'Odhiambo', 'Njoroge', 'Kimani', 'Musyoka', 'Rotich', 'Owino', 'Muriuki', 'Langat', 'Adhiambo', 'Kinyua', 'Waweru', 'Wafula', 'Okello', 'Maina'];
  const TITLES = ['Procurement officer', 'Finance manager', 'Office administrator', 'IT manager', 'Principal', 'Operations director', 'Bursar', 'Managing partner'];
  const people = CO.map((c, i) => store.insert('contacts', { name: `${FN[i]} ${LN[(i * 5) % 16]}`, companyId: c.id, title: TITLES[i % TITLES.length], phone: `07${String(10 + (i * 13) % 89).padStart(2, '0')} ${String(100 + i * 47).slice(0, 3)} ${String(300 + i * 61).slice(0, 3)}`, email: `${FN[i].toLowerCase()}@${c.name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12)}.co.ke`, whatsapp: true }));
  const SOURCES = ['Website form', 'WhatsApp click-to-chat', 'Referral', 'Facebook ad', 'Walk-in showroom', 'Cold call', 'Tender portal'];
  const ts = (d, h = 9, m = 0) => `${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;

  // deals over the last six months, closed and open
  const deal = (o) => store.insert('deals', { value: 0, products: [], tags: [], ...o });
  const titles = ['Copiers for branch offices', 'Laptops refresh, 25 units', 'Managed print, 12 months', 'Boardroom furniture', 'Computer lab, 40 desktops', 'Reception and open-plan desks', 'Network cabling, new floor', 'Toner and service contract', 'Printers for clinic wards', 'Staff laptops and docking'];
  for (let i = 0; i < 92; i++) {
    const co = CO[i % CO.length]; const per = people[i % people.length]; const owner = U[1 + (i % 5)];
    const created = addDays(today, -R.int(4, 175)); const value = R.pick([45000, 96000, 145000, 228000, 384000, 520000, 760000, 1150000, 1680000, 2400000]);
    const ageDays = Math.round((new Date(today) - new Date(created)) / 86400000);
    let status = 'open', stage = R.pick(['lead-in', 'contact', 'demo', 'proposal', 'negotiation']);
    if (ageDays > 40) status = R.chance(0.46) ? 'won' : 'lost'; else if (ageDays > 20 && R.chance(0.3)) status = R.chance(0.6) ? 'won' : 'lost';
    let closed = status !== 'open' ? addDays(created, R.int(12, 55)) : null;
    if (closed && closed >= today) { status = 'open'; closed = null; }
    if (status !== 'open') stage = 'negotiation';
    const d = deal({ title: `${co.name.split(' ')[0]}: ${titles[i % titles.length]}`, companyId: co.id, contactId: per.id, ownerId: owner.id, value, stage, status, source: SOURCES[i % SOURCES.length], createdAt: created, expectedClose: status === 'open' ? addDays(today, R.int(-5, 60)) : closed, closedAt: closed && closed > today ? today : closed, lostReason: status === 'lost' ? R.pick(LOST_REASONS) : '', probability: status === 'won' ? 100 : status === 'lost' ? 0 : STAGES.find((s) => s[0] === stage)[2], lastActivity: null, priority: R.int(0, 2) });
    // timeline: messages and calls
    const n = R.int(2, 6);
    for (let k = 0; k < n; k++) {
      const day = addDays(created, Math.round((k / n) * Math.max(1, ((d.closedAt || today) > today ? 0 : Math.round((new Date(d.closedAt || today) - new Date(created)) / 86400000)))));
      if (day > today) continue;
      const ch = R.pick(['whatsapp', 'whatsapp', 'call', 'email', 'sms', 'meeting']);
      const out = ch !== 'whatsapp' || R.chance(0.6);
      const bodies = { whatsapp: out ? [`Good morning ${per.name.split(' ')[0]}, sharing the brochure for the ${titles[i % titles.length].toLowerCase()}.`, 'Noted. I will send the revised quote by 4 pm today.', 'Thank you for the meeting. Please confirm the delivery address.'] : ['Kindly share the price with 3-year warranty.', 'Can we do 50% deposit and the rest after installation?', 'Our board meets on Thursday, will revert.'],
        call: [`Discussed requirements, ${R.int(3, 40)} users, budget about KES ${num0(value)}.`, 'Client asked for a demo at their office.', 'Follow-up call: waiting for LPO.'], email: ['Please find attached the quotation and technical specifications.', 'Answers to your tender clarification questions are attached.', 'Attached: delivery schedule and warranty terms.'], sms: ['Nuru Office: site visit confirmed for 10 am tomorrow.', 'Nuru Office: kindly share the LPO when ready. Thank you.'], meeting: ['Demo at client office, IT and finance attended.', 'Site survey done, measured 14 network points.'] };
      store.insert('messages', { dealId: d.id, contactId: per.id, userId: owner.id, channel: ch, dir: ch === 'call' || ch === 'meeting' ? 'out' : out ? 'out' : 'in', body: R.pick(bodies[ch]), at: ts(day, R.int(8, 17), R.pick([0, 15, 30, 45])), read: true });
      d.lastActivity = day;
    }
    if (status === 'open') {
      const types = ['call', 'meeting', 'task', 'email', 'whatsapp'];
      store.insert('activities', { dealId: d.id, contactId: per.id, userId: owner.id, type: R.pick(types), subject: R.pick(['Follow up on quotation', 'Confirm demo date', 'Send revised pricing', 'Call procurement about LPO', 'Site survey', 'Share reference clients']), due: ts(addDays(today, R.int(-4, 8)), R.int(8, 16), R.pick([0, 30])), remind: 30, done: false });
    }
    if (['proposal', 'negotiation'].includes(stage) || status === 'won') {
      const items = [R.pick(P), R.pick(P)].filter((x, j, a) => a.indexOf(x) === j);
      const lines = items.map((p, j) => ({ productId: p.id, desc: p.name, qty: Math.max(1, Math.round((value / items.length) / p.price)), price: p.price, discount: j === 0 ? R.pick([0, 0, 5]) : 0, taxCode: 'VAT16' }));
      store.insert('quotes', { number: store.seq('QT-', 4), dealId: d.id, contactId: per.id, companyId: co.id, ownerId: owner.id, date: addDays(created, R.int(3, 9)) > today ? today : addDays(created, R.int(3, 9)), validDays: 30, status: status === 'won' ? 'accepted' : status === 'lost' ? 'declined' : 'sent', lines, notes: 'Prices include delivery and installation within Nairobi. 12 months warranty.' });
      d.value = r2(lines.reduce((s, l) => s + l.qty * l.price * (1 - l.discount / 100), 0));
    }
  }
  // fresh leads
  const LEADN = [['Joseph Kamau', 'Ndovu Hardware Stores', 'WhatsApp click-to-chat', 'Needs 3 printers and a copier for new branch'], ['Faith Mwende', 'Machakos Girls Secondary', 'Website form', 'Computer lab, 30 machines'], ['Samuel Ruto', 'Rift Valley Dairy', 'Referral', 'Office furniture for 18 staff'], ['Grace Muthoni', 'Kahawa Accountants', 'Facebook ad', 'Managed print, about 4,000 pages a month'], ['Peter Ouma', 'Kisumu Boat Club', 'Walk-in showroom', 'Laptop for secretary'], ['Lilian Chebet', 'Eldoret Feeds Ltd', 'Cold call', 'Interested in copier lease'], ['Ali Hassan', 'Malindi Beach Villas', 'Website form', 'Network cabling for 22 rooms'], ['Ruth Njambi', 'Thika Road Clinic', 'WhatsApp click-to-chat', 'Two printers for wards'], ['Daniel Kiplagat', 'Nandi Tea Growers', 'Tender portal', 'Tender: supply of 40 desktops']];
  LEADN.forEach(([name, company, source, note], i) => store.insert('leads', { name, company, source, note, phone: `07${String(20 + i * 7).padStart(2, '0')} ${String(410 + i * 37)} ${String(200 + i * 53).slice(0, 3)}`, email: `${name.split(' ')[0].toLowerCase()}@example.co.ke`, ownerId: U[[4, 5, 4, 5, 1, 2, 3, 4, 5][i]].id, status: i < 7 ? 'new' : 'contacted', createdAt: addDays(today, -i), score: R.int(25, 90), value: R.pick([60000, 150000, 420000, 900000]) }));
  // inbound messages not yet read
  const openDeals = store.where('deals', (d) => d.status === 'open');
  openDeals.slice(0, 5).forEach((d, k) => store.insert('messages', { dealId: d.id, contactId: d.contactId, userId: d.ownerId, channel: k % 2 ? 'email' : 'whatsapp', dir: 'in', body: ['Hello, kindly confirm if the price includes installation.', 'We have approved the budget. Please send the proforma invoice.', 'Can you deliver before the end of the month?', 'Our IT manager would like to see the copier running first.', 'Please resend the quotation with our KRA PIN on it.'][k], at: ts(addDays(today, -k % 2), 8 + k, 12), read: false }));
  // monthly targets for the last six months and this month
  for (let mth = -5; mth <= 0; mth++) { const m = addMonths(monthStart(today), mth).slice(0, 7); U.slice(1).forEach((u, i) => store.insert('targets', { userId: u.id, month: m, value: [1100000, 950000, 900000, 500000, 500000][i], activities: [60, 60, 55, 90, 90][i], deals: [4, 4, 3, 5, 5][i] })); }
}
const num0 = (n) => new Intl.NumberFormat('en-GB').format(n);
