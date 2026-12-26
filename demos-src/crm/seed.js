// Fictional sample sales team for Pentarch CRM: the sales side of Mvule Interiors & Supplies, the same company as the Pentarch One sample.
import { r2, rng, iso, addDays, addMonths, monthStart, maskPhone } from '../erp/core/util.js';
import { storyFacts, COMPANY as STORY_CO } from '../erp/core/story.js';

export const TABLES = ['audit', 'users', 'companies', 'contacts', 'leads', 'deals', 'activities', 'messages', 'quotes', 'products', 'targets', 'stages', 'templates', 'notes'];
export const COMPANY = { name: STORY_CO.name, place: 'Ruaraka, Nairobi', phone: STORY_CO.phone, email: 'sales@mvule-interiors.co.ke', pin: STORY_CO.pin, currency: 'KES' };
export const STAGES = [['lead-in', 'Qualified', 10], ['contact', 'Contact made', 20], ['demo', 'Site visit', 40], ['proposal', 'Quote sent', 60], ['negotiation', 'Negotiation', 80]];
export const LOST_REASONS = ['Price too high', 'Went with a competitor', 'No budget this year', 'No response', 'Project postponed'];
const industry = (n) => (/dental|pharma|clinic|hospital|medical/i.test(n) ? 'Healthcare' : /academy|school|college/i.test(n) ? 'Education' : /freight|logistics|clearing/i.test(n) ? 'Logistics' : /hotel|lodge|suites|villas/i.test(n) ? 'Hospitality' : /heights|apartments|estate|homes|management|properties/i.test(n) ? 'Property' : /advocates|llp|accountants/i.test(n) ? 'Professional services' : /sacco|bank|insurance/i.test(n) ? 'Finance' : 'Commercial');
const short = (n) => n.replace(/\s+(Ltd|Limited|LLP|PLC)\.?$/i, '');
const CATWORD = { 'Ceilings and partitions': 'ceilings', Paint: 'painting', Flooring: 'flooring', Electrical: 'lighting', Joinery: 'joinery', Furniture: 'furniture', Consumables: 'site supplies', Services: 'fit-out', Subcontract: 'specialist works', Transport: 'delivery', Financial: '' };

// Same company, sales team, customers and products as the Pentarch One sample. Won deals are One's sales orders.
export function seedCrm(store, today = iso(new Date())) {
  const R = rng(4242); const F = storyFacts(today);
  store.setting('company', COMPANY); store.setting('today', today);
  STAGES.forEach(([k, label, prob], i) => store.insert('stages', { k, label, prob, seq: i, rotDays: [5, 7, 10, 10, 14][i] }));
  const PH = ['07•• ••• 554', '07•• ••• 278', '07•• ••• 115', '07•• ••• 660', '07•• ••• 913'];
  const U = F.salesTeam.map((u, i) => store.insert('users', { name: u.name, role: u.role === 'Projects lead' ? 'Projects lead (site surveys)' : u.role, phone: PH[i % PH.length], access: u.role === 'Sales manager' ? 'manager' : 'agent', email: u.name.toLowerCase().split(' ')[0] + '@mvule-interiors.co.ke', oneUserId: u.id }));
  const uByName = (n) => U.find((u) => u.name === n) || U[1];
  store.setting('me', U[0].id);
  const P = F.products.map((p) => store.insert('products', { name: p.name, cat: p.categ, price: p.salePrice, taxCode: p.saleTax || 'VAT16', sku: p.sku, oneProductId: p.id, type: p.type }));
  const pByOne = (id) => P.find((p) => p.oneProductId === id);
  [['First contact', 'whatsapp', 'Hello {first}, this is {me} from Mvule Interiors. Thank you for your enquiry about {deal}. When can we visit the site to take measurements?'], ['Quote follow-up', 'whatsapp', 'Hi {first}, following up on quotation {quote} for {deal}. Happy to adjust the specification or the delivery schedule if it helps.'], ['Site visit reminder', 'sms', 'Reminder: Mvule Interiors site visit tomorrow at {time}. Reply 1 to confirm. Thank you.'], ['Thank you for the order', 'email', 'Dear {first}, thank you for confirming {deal}. Your sales order and delivery schedule follow from our accounts team.']]
    .forEach(([name, channel, body]) => store.insert('templates', { name, channel, body }));
  // customers from One, then prospects who have not bought yet
  const PROS = [['Riverside Square Offices', 'Riverside, Nairobi'], ['Ngong Road Preparatory School', 'Ngong Road'], ['Thika Greens Apartments', 'Thika'], ['Two Rivers Co-working Hub', 'Ruaka'], ['Kileleshwa Serviced Suites', 'Kileleshwa'], ['Upper Hill Advocates LLP', 'Upper Hill'], ['Mombasa Road Logistics Park', 'Mombasa Road'], ['Karen Family Clinic', 'Karen']];
  const CO = [...F.customers.map((p) => store.insert('companies', { name: p.name, industry: industry(p.name), city: p.city, pin: p.pin, onePartnerId: p.id, customer: true, foreign: p.currency !== 'KES' })),
    ...PROS.map(([name, city], i) => store.insert('companies', { name, industry: industry(name), city, pin: `P05${String(1700000 + i * 13711).slice(0, 7)}${'KMRTQ'[i % 5]}`, customer: false }))];
  const FN = ['Wanjiru', 'Otieno', 'Achieng', 'Kamau', 'Njeri', 'Mutua', 'Chebet', 'Omondi', 'Wambui', 'Kiprono', 'Akinyi', 'Mwangi', 'Nduta', 'Barasa', 'Atieno', 'Kariuki', 'Moraa', 'Kibet', 'Auma', 'Gitau', 'Nafula'];
  const LN = ['Gathoni', 'Ouma', 'Odhiambo', 'Njoroge', 'Kimani', 'Musyoka', 'Rotich', 'Owino', 'Muriuki', 'Langat', 'Adhiambo', 'Kinyua', 'Waweru', 'Wafula', 'Okello', 'Maina'];
  const TITLES = ['Procurement officer', 'Facilities manager', 'Office administrator', 'Project architect', 'Principal', 'Operations director', 'Bursar', 'Property manager'];
  const people = CO.map((c, i) => store.insert('contacts', { name: `${FN[i % FN.length]} ${LN[(i * 5) % 16]}`, companyId: c.id, title: ({ Healthcare: ['Facilities manager', 'Administrator'], Education: ['Bursar', 'Principal'], Logistics: ['Operations director', 'Office administrator'], Property: ['Property manager', 'Project architect'], Hospitality: ['General manager', 'Maintenance manager'], 'Professional services': ['Office manager', 'Managing partner'], Finance: ['Procurement officer', 'Administration manager'] }[c.industry] || ['Procurement officer', 'Project architect'])[i % 2], phone: maskPhone(`07${String(10 + (i * 13) % 89).padStart(2, '0')} ${String(100 + i * 47).slice(0, 3)} ${String(300 + i * 61).slice(0, 3)}`), email: `${FN[i % FN.length].toLowerCase()}@${c.name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12)}.co.ke`, whatsapp: true }));
  const coByPartner = (id) => CO.find((c) => c.onePartnerId === id);
  const SOURCES = ['Website form', 'WhatsApp click-to-chat', 'Referral', 'Architect referral', 'Walk-in showroom', 'Repeat customer', 'Tender portal'];
  const ts = (d, h = 9, m = 0) => `${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  const deal = (o) => store.insert('deals', { value: 0, products: [], tags: [], ...o });
  const titleOf = (co, lines) => { const val = {}; for (const l of lines) { const c = CATWORD[F.store.get('products', l.productId)?.categ]; if (c) val[c] = (val[c] || 0) + l.qty * l.price; } const cats = Object.entries(val).sort((x, y) => y[1] - x[1]).map(([c]) => c); const who = short(co.name).split(' ').slice(0, 2).join(' '); return cats.length > 1 ? `${who}: ${cats[0]} and ${cats[1]}` : `${who}: ${cats[0] || 'fit-out'}`; };
  const timeline = (d, per, owner, created, endDay, topic) => {
    const n = R.int(2, 6);
    for (let k = 0; k < n; k++) {
      const day = addDays(created, Math.round((k / n) * Math.max(1, Math.round((new Date(endDay) - new Date(created)) / 86400000))));
      if (day > today) continue;
      const ch = R.pick(['whatsapp', 'whatsapp', 'call', 'email', 'sms', 'meeting']); const out = ch !== 'whatsapp' || R.chance(0.6);
      const bodies = { whatsapp: out ? [`Good morning ${per.name.split(' ')[0]}, sharing the brochure and samples for the ${topic}.`, 'Noted. I will send the revised quotation by 4 pm today.', 'Thank you for the meeting. Please confirm the delivery address and access times.'] : ['Kindly share the price with installation included.', 'Can we do 50% deposit and the balance on completion?', 'Our board meets on Thursday, will revert.'],
        call: [`Discussed requirements: about ${R.int(40, 900)} m², budget around KES ${num0(d.value)}.`, 'Client asked for a site visit with the architect.', 'Follow-up call: waiting for the LPO.'], email: ['Please find attached the quotation and product data sheets.', 'Answers to your tender clarification questions are attached.', 'Attached: delivery schedule, installation programme and warranty terms.'], sms: ['Mvule Interiors: site visit confirmed for 10 am tomorrow.', 'Mvule Interiors: kindly share the LPO when ready. Thank you.'], meeting: ['Site visit: took measurements with the facilities team.', 'Showroom visit: client chose finishes and samples.'] };
      store.insert('messages', { dealId: d.id, contactId: per.id, userId: owner.id, channel: ch, dir: ch === 'call' || ch === 'meeting' ? 'out' : out ? 'out' : 'in', body: R.pick(bodies[ch]), at: ts(day, R.int(8, 17), R.pick([0, 15, 30, 45])), read: true });
      d.lastActivity = day;
    }
  };
  // 1. won deals: Pentarch One sales orders of KES 250,000 and more in the last six months
  for (const ch of F.chains) {
    const co = coByPartner(ch.partner.id); const per = people[CO.indexOf(co)]; const owner = uByName(ch.salesperson);
    const created = addDays(ch.date, -R.int(8, 30)); const closed = ch.confirmDate;
    const d = deal({ title: titleOf(co, ch.lines), companyId: co.id, contactId: per.id, ownerId: owner.id, value: ch.untaxed, stage: 'negotiation', status: 'won', source: R.pick(SOURCES), createdAt: created, expectedClose: closed, closedAt: closed, lostReason: '', probability: 100, lastActivity: null, priority: R.int(0, 2), oneSoId: ch.soId, soRef: ch.so, invoiceRefs: ch.invoices.map((i) => i.number) });
    timeline(d, per, owner, created, closed, d.title.split(': ')[1]);
    store.insert('quotes', { number: store.seq('QT-', 4), dealId: d.id, contactId: per.id, companyId: co.id, ownerId: owner.id, date: ch.date, validDays: 30, status: 'accepted', lines: ch.lines.map((l) => ({ productId: pByOne(l.productId)?.id || null, desc: l.desc, qty: l.qty, price: l.price, discount: l.discount || 0, taxCode: l.taxCode })), notes: 'Prices include delivery within Nairobi. Installation as per the agreed programme.', soRef: ch.so });
  }
  // 2. quotations open in One are deals at the quote stage
  for (const q of F.quotes) {
    const co = coByPartner(q.partner.id); const per = people[CO.indexOf(co)]; const owner = uByName(q.salesperson); const created = addDays(q.date, -R.int(5, 15));
    const d = deal({ title: titleOf(co, q.lines), companyId: co.id, contactId: per.id, ownerId: owner.id, value: q.untaxed, stage: q.state === 'sent' ? 'proposal' : 'demo', status: 'open', source: 'Repeat customer', createdAt: created, expectedClose: addDays(today, R.int(3, 40)), closedAt: null, lostReason: '', probability: q.state === 'sent' ? 60 : 40, lastActivity: null, priority: R.int(0, 2), oneQuoteId: q.soId, soRef: q.name });
    timeline(d, per, owner, created, today, d.title.split(': ')[1]);
    store.insert('quotes', { number: q.name, dealId: d.id, contactId: per.id, companyId: co.id, ownerId: owner.id, date: q.date, validDays: 30, status: q.state === 'sent' ? 'sent' : 'draft', lines: q.lines.map((l) => ({ productId: pByOne(l.productId)?.id || null, desc: l.desc, qty: l.qty, price: l.price, discount: l.discount || 0, taxCode: l.taxCode })), notes: 'Quotation from Pentarch One.', fromOne: true });
    store.insert('activities', { dealId: d.id, contactId: per.id, userId: owner.id, type: 'call', subject: 'Follow up on quotation', due: ts(addDays(today, R.int(-3, 6)), R.int(8, 16), R.pick([0, 30])), remind: 30, done: false });
  }
  // 3. new business still open, and deals that were lost
  const topics = ['office fit-out, 2 floors', 'new wing ceilings', 'classroom flooring', 'boardroom furniture', 'finishes, 24 flats', 'clinic partitions', 'warehouse offices', 'repaint and lighting'];
  for (let i = 0; i < 44; i++) {
    const co = i % 3 === 0 ? CO[F.customers.length + (i % PROS.length)] : CO[(i * 7) % CO.length]; const per = people[CO.indexOf(co)]; const owner = U[1 + (i % (U.length - 1))];
    const lost = i < 24; const created = addDays(today, -(lost ? R.int(30, 175) : R.int(2, 40))); const closed = lost ? addDays(created, R.int(12, 45)) : null;
    const stage = lost ? R.pick(['proposal', 'negotiation', 'demo']) : R.pick(['lead-in', 'contact', 'demo', 'proposal', 'negotiation']);
    const topic = topics[i % topics.length]; const value = R.pick([180000, 320000, 480000, 760000, 1150000, 1680000, 2400000, 3600000]);
    const d = deal({ title: `${short(co.name).split(' ').slice(0, 2).join(' ')}: ${topic}`, companyId: co.id, contactId: per.id, ownerId: owner.id, value, stage, status: lost ? 'lost' : 'open', source: R.pick(SOURCES), createdAt: created, expectedClose: lost ? closed : addDays(today, R.int(-5, 60)), closedAt: lost && closed <= today ? closed : null, lostReason: lost ? R.pick(LOST_REASONS) : '', probability: lost ? 0 : STAGES.find((s) => s[0] === stage)[2], lastActivity: null, priority: R.int(0, 2) });
    timeline(d, per, owner, created, closed && closed < today ? closed : today, topic);
    if (!lost) store.insert('activities', { dealId: d.id, contactId: per.id, userId: owner.id, type: R.pick(['call', 'meeting', 'task', 'email', 'whatsapp']), subject: R.pick(['Confirm site visit date', 'Send revised specification', 'Call procurement about the LPO', 'Take measurements', 'Share finish samples', 'Send reference projects']), due: ts(addDays(today, R.int(-4, 8)), R.int(8, 16), R.pick([0, 30])), remind: 30, done: false });
    if (['proposal', 'negotiation'].includes(stage)) {
      // goods in quantities a site would order, and the balance as installation, as the sales team actually quotes
      const goods = P.filter((p) => p.type === 'product' && p.price >= 300); const fit = P.find((p) => /fit-out works/i.test(p.name)) || P.find((p) => p.type === 'service');
      const items = [R.pick(goods), R.pick(goods)].filter((x, j, a) => a.indexOf(x) === j);
      const lines = items.map((p, j) => ({ productId: p.id, desc: p.name, qty: Math.max(1, Math.min(R.int(12, 60), Math.round((value * 0.3) / p.price))), price: p.price, discount: j === 0 ? R.pick([0, 0, 5]) : 0, taxCode: p.taxCode }));
      const goodsVal = lines.reduce((a, l) => a + l.qty * l.price * (1 - l.discount / 100), 0);
      if (fit && value - goodsVal > 1000) lines.push({ productId: fit.id, desc: fit.name, qty: 1, price: Math.round((value - goodsVal) / 100) * 100, discount: 0, taxCode: fit.taxCode });
      store.insert('quotes', { number: store.seq('QT-', 4), dealId: d.id, contactId: per.id, companyId: co.id, ownerId: owner.id, date: addDays(created, R.int(3, 9)) > today ? today : addDays(created, R.int(3, 9)), validDays: 30, status: lost ? 'declined' : 'sent', lines, notes: 'Prices include delivery within Nairobi. Installation quoted separately.' });
      d.value = r2(lines.reduce((s, l) => s + l.qty * l.price * (1 - l.discount / 100), 0));
    }
  }
  // fresh leads
  const LEADN = [['Joseph Kamau', 'Ndovu Hardware Stores', 'WhatsApp click-to-chat', 'Gypsum ceilings for a new branch, about 300 m²'], ['Faith Mwende', 'Machakos Girls Secondary', 'Website form', 'Vinyl flooring for 6 classrooms'], ['Samuel Ruto', 'Rift Valley Dairy', 'Referral', 'Office partitions and furniture for 18 staff'], ['Grace Muthoni', 'Kahawa Accountants', 'Architect referral', 'Reception redesign and glass partitions'], ['Peter Ouma', 'Kisumu Boat Club', 'Walk-in showroom', 'Repaint of the clubhouse'], ['Lilian Chebet', 'Eldoret Feeds Ltd', 'Cold call', 'Warehouse office block fit-out'], ['Ali Hassan', 'Malindi Beach Villas', 'Website form', 'Finishes for 22 rooms'], ['Ruth Njambi', 'Thika Road Clinic', 'WhatsApp click-to-chat', 'Consulting rooms partitions and doors'], ['Daniel Kiptoo', 'Kitengela Plaza', 'Tender portal', 'Shopfront ceilings and lighting']];
  LEADN.forEach(([name, company, source, note], i) => store.insert('leads', { name, company, source, note, phone: maskPhone(`07${String(20 + i * 7).padStart(2, '0')} ${String(410 + i * 37)} ${String(200 + i * 53).slice(0, 3)}`), email: `${name.split(' ')[0].toLowerCase()}@example.co.ke`, ownerId: U[1 + (i % (U.length - 1))].id, status: i < 7 ? 'new' : 'contacted', createdAt: addDays(today, -i), score: R.int(25, 90), value: R.pick([150000, 320000, 650000, 1200000]) }));
  // inbound messages not yet read
  const openDeals = store.where('deals', (d) => d.status === 'open');
  openDeals.slice(0, 5).forEach((d, k) => store.insert('messages', { dealId: d.id, contactId: d.contactId, userId: d.ownerId, channel: k % 2 ? 'email' : 'whatsapp', dir: 'in', body: ['Hello, kindly confirm if the price includes installation.', 'We have approved the budget. Please send the proforma invoice.', 'Can you deliver before the end of the month?', 'Our architect would like to see the finish samples first.', 'Please resend the quotation with our KRA PIN on it.'][k], at: ts(addDays(today, -k % 2), 8 + k, 12), read: false }));
  // monthly targets for the last six months and this month
  // monthly targets: about a tenth above what each person actually closed on average
  const won = store.where('deals', (d) => d.status === 'won');
  for (let mth = -5; mth <= 0; mth++) { const m = addMonths(monthStart(today), mth).slice(0, 7); U.slice(1).forEach((u) => { const mine = won.filter((d) => d.ownerId === u.id); const avg = mine.reduce((a, d) => a + d.value, 0) / 6; store.insert('targets', { userId: u.id, month: m, value: Math.max(300000, Math.round((avg * 1.1) / 50000) * 50000), activities: u.role.startsWith('Projects') ? 40 : 60, deals: Math.max(2, Math.round(mine.length / 6 + 1)) }); }); }
}
const num0 = (n) => new Intl.NumberFormat('en-GB').format(n);
