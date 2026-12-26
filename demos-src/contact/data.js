/* Pentarch Contact Centre — sample data for a fictional Nairobi support centre. Removable via Help → Reset demo data. */
(function () {
  const { rng, D, H, M, sod } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Kerubo', 'Peter', 'Chebet', 'Allan', 'Mwende', 'George', 'Nafula', 'Joy', 'Ann', 'Tabitha', 'Lucy', 'Sharon', 'Grace', 'Hassan', 'Halima', 'Esther', 'Joseph', 'Purity', 'Daniel', 'James', 'Beatrice'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Gitau', 'Mohamed', 'Wafula', 'Ndungu', 'Maina', 'Owino'];
  window.CC_SEED = function () {
    const r = rng(9090); const now = Date.now(); const today = sod(now);
    const agents = [
      { id: 'a1', name: 'Faith Wanjiku', ext: '104', status: 'available', skills: ['Support', 'Billing'], mobile: '07•• ••• 210', role: 'Agent' },
      { id: 'a2', name: 'Brian Ochieng', ext: '101', status: 'busy', skills: ['Sales', 'Support'], mobile: '07•• ••• 987', role: 'Team lead' },
      { id: 'a3', name: 'Mercy Chebet', ext: '102', status: 'available', skills: ['Billing'], mobile: '07•• ••• 018', role: 'Agent' },
      { id: 'a4', name: 'Kevin Mutua', ext: '103', status: 'busy', skills: ['Support'], mobile: '07•• ••• 377', role: 'Agent' },
      { id: 'a5', name: 'Halima Abdi', ext: '105', status: 'break', skills: ['Sales'], mobile: '01•• ••• 243', role: 'Agent' },
      { id: 'a6', name: 'Dennis Kiprono', ext: '106', status: 'available', skills: ['Support', 'Sales'], mobile: '07•• ••• 114', role: 'Agent' },
      { id: 'a7', name: 'Njeri Kamau', ext: '107', status: 'wrap', skills: ['Billing', 'Support'], mobile: '07•• ••• 450', role: 'Agent' },
      { id: 'a8', name: 'Samuel Wekesa', ext: '108', status: 'offline', skills: ['Support'], mobile: '07•• ••• 912', role: 'Agent' },
    ];
    agents.forEach((a, i) => (a.since = now - r.int(2, 40) * M));
    const groups = [
      { id: 'g1', name: 'Technical support', strategy: 'least-recent', members: ['a1', 'a4', 'a6', 'a7', 'a8'], timeout: 25, overflow: 'callback', rr: 0 },
      { id: 'g2', name: 'Sales and resellers', strategy: 'simultaneous', members: ['a2', 'a5', 'a6'], timeout: 20, overflow: 'g1', rr: 0 },
      { id: 'g3', name: 'Billing and payments', strategy: 'round-robin', members: ['a1', 'a3', 'a7'], timeout: 20, overflow: 'voicemail', rr: 0 },
    ];
    // One world across the suite: callers are Tandaza Fibre subscribers (same names, numbers and accounts as Pentarch ISP) and ZuriNet Hotspots resellers and buyers.
    const W = window.ISP_SEED ? ISP_SEED() : { customers: [], tickets: [], zones: [] };
    const ZN = (id) => (W.zones.find((z) => z.id === id) || { name: '' }).name;
    const contacts = W.customers.filter((c) => c.status !== 'disconnected').slice(0, 220).map((c, i) => ({ id: 'p' + (i + 1), name: c.name, phone: c.phones[0], company: 'Tandaza Fibre · ' + c.acc, acc: c.acc, zone: ZN(c.zone), svc: c.status, tags: c.kind === 'Business' ? ['VIP'] : [], notes: c.notes || '' }));
    [['Joseph Mwaura', '07•• ••• 093', 'Githurai 45 Stage'], ['Esther Akinyi', '07•• ••• 264', 'Juja Hostels Gate C'], ['Daniel Kiplagat', '07•• ••• 117', 'Kitengela Bus Park'], ['Grace Wairimu', '07•• ••• 556', 'Utawala Greens Estate']].forEach(([n, p, a], i) => contacts.push({ id: 'pr' + (i + 1), name: n, phone: p, company: 'ZuriNet reseller · ' + a, tags: [], notes: '' }));
    const MK = K.masker(contacts.map((c) => c.phone).concat(["01•• ••• 243", "07•• ••• 018", "07•• ••• 093", "07•• ••• 114", "07•• ••• 117", "07•• ••• 210", "07•• ••• 264", "07•• ••• 377", "07•• ••• 450", "07•• ••• 556", "07•• ••• 912", "07•• ••• 987"])); // extra callers get masked numbers that do not clash with subscribers
    for (let i = 0; i < 24; i++) contacts.push({ id: 'ph' + (i + 1), name: r.pick(FIRST) + ' ' + r.pick(LAST), phone: MK(r.pick(['0712', '0722', '0741', '0757', '0790', '0110', '0115']) + r.int(100000, 999999)), company: 'ZuriNet Wi-Fi buyer', tags: [], notes: '' });
    const hourW = [0, 0, 0, 0, 0, 0, 0.2, 1.2, 3.6, 4.4, 4.2, 3.8, 3.1, 3.4, 3.9, 3.6, 3.2, 2.6, 1.1, 0.4, 0.2, 0, 0, 0];
    const pickW = (w) => { let t = w.reduce((a, b) => a + b, 0), x = r() * t; for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return w.length - 1; };
    const DISP = { g1: ['Resolved on call', 'Resolved on call', 'Router restarted, back online', 'Ticket logged with Tandaza', 'Technician booked'], g2: ['Site survey booked', 'Coverage checked: not yet in area', 'Plan details sent', 'Follow-up scheduled'], g3: ['Payment confirmed', 'Reconnected after payment', 'Promise to pay', 'Voucher reissued'] };
    const calls = []; const callbacks = [];
    for (let dd = 13; dd >= 0; dd--) {
      const day = today - dd * D; const dow = new Date(day).getDay(); if (dow === 0) continue;
      const n = Math.round((dow === 6 ? 45 : 110) * (0.85 + r() * 0.3));
      for (let k = 0; k < n; k++) {
        const hr = dow === 6 ? r.int(9, 13) : pickW(hourW); const t = day + hr * H + r.int(0, 59) * M + r.int(0, 59) * 1000; if (t > now - 2 * M) continue;
        const g = groups[pickW([5, 2.2, 2.8])]; const ct = r.chance(0.72) ? r.pick(contacts) : null; const from = ct ? ct.phone : MK(r.pick(['0712', '0722', '0741', '0757', '0790', '0110']) + r.int(100000, 999999));
        const busy = hr >= 9 && hr <= 11; const x = r();
        let status = 'answered', wait = Math.round(3 + Math.pow(r(), 2.4) * (busy ? 80 : 40)), talk = r.int(70, g.id === 'g2' ? 520 : 420), agent = r.pick(g.members.filter((m) => m !== 'a8') );
        if (x < (busy ? 0.09 : 0.05)) { status = 'abandoned'; talk = 0; agent = ''; wait = r.int(15, 140); }
        else if (x < (busy ? 0.12 : 0.07)) { status = 'missed'; talk = 0; agent = ''; wait = g.timeout; }
        else if (x < (busy ? 0.135 : 0.08)) { status = 'voicemail'; talk = r.int(12, 60); agent = ''; wait = g.timeout; }
        const c = { id: 'c' + calls.length, t, dir: 'in', from, contact: ct ? ct.id : '', group: g.id, agent, wait, talk, status, rec: status === 'answered', disp: status === 'answered' ? r.pick(DISP[g.id]) : '', notes: '', csat: status === 'answered' && r.chance(0.42) ? r.pick([5, 5, 5, 4, 4, 4, 3, 2, 5, 4]) : 0, ivr: g.id === 'g1' ? '2' : g.id === 'g2' ? '1' : '3' };
        calls.push(c);
        if (status !== 'answered' && t > now - 3 * D) { const done = t < now - 6 * H && r.chance(0.8); callbacks.push({ id: 'cb' + callbacks.length, t, from, contact: c.contact, call: c.id, reason: status === 'abandoned' ? 'Abandoned in queue' : status === 'voicemail' ? 'Voicemail' : 'Missed call', group: g.id, status: done ? 'done' : 'open', assigned: done ? agent || r.pick(g.members) : '', attempts: done ? r.int(1, 2) : 0, doneAt: done ? t + r.int(10, 200) * M : 0, outcome: done ? r.pick(['Reached: resolved', 'Reached: ticket created', 'No answer twice: SMS sent']) : '' }); }
      }
      // outbound calls
      for (let k = 0; k < (dow === 6 ? 6 : 18); k++) { const ct = r.pick(contacts); const t = day + r.int(9, 16) * H + r.int(0, 59) * M; if (t > now) continue; const ans = r.chance(0.7); calls.push({ id: 'c' + calls.length, t, dir: 'out', from: ct.phone, contact: ct.id, group: '', agent: r.pick(['a1', 'a2', 'a3', 'a6']), wait: 0, talk: ans ? r.int(40, 300) : 0, status: ans ? 'answered' : 'no answer', rec: ans, disp: ans ? r.pick(['Follow-up done', 'Payment reminder', 'Callback completed']) : '', notes: '', csat: 0 }); }
    }
    // keep "today" alive whatever time the demo is opened: spread calls over the last 9 hours
    const todayN = calls.filter((c) => c.t >= today).length;
    if (todayN < 60) { const from = Math.max(today + 7 * H, now - 9 * H); if (from < now - 20 * M) for (let k = 0; k < Math.min(70 - todayN, Math.round((now - from) / (6 * M))); k++) { const t = from + r() * (now - from - 3 * M); const g = groups[pickW([5, 2.2, 2.8])]; const ct = r.chance(0.72) ? r.pick(contacts) : null; const x = r(); const st = x < 0.07 ? 'abandoned' : x < 0.09 ? 'missed' : 'answered'; calls.push({ id: 'c' + calls.length, t, dir: 'in', from: ct ? ct.phone : MK('07' + r.int(10000000, 99999999)), contact: ct ? ct.id : '', group: g.id, agent: st === 'answered' ? r.pick(g.members.filter((m) => m !== 'a8')) : '', wait: st === 'answered' ? Math.round(3 + Math.pow(r(), 2.4) * 45) : r.int(20, 120), talk: st === 'answered' ? r.int(70, 420) : 0, status: st, rec: st === 'answered', disp: st === 'answered' ? r.pick(DISP[g.id]) : '', notes: '', csat: st === 'answered' && r.chance(0.4) ? r.pick([5, 5, 4, 4, 3, 5]) : 0 }); } }
    // the Kitengela fibre cut (active in Pentarch ISP) drives a spike of support calls
    const ktg = contacts.filter((c) => c.zone === 'Kitengela').slice(0, 16);
    ktg.forEach((c, k) => { const t = now - (92 - k * 5) * M; if (t > now - 2 * M) return; const ab = k % 5 === 4; calls.push({ id: 'c' + calls.length, t, dir: 'in', from: c.phone, contact: c.id, group: 'g1', agent: ab ? '' : r.pick(['a1', 'a4', 'a6', 'a7']), wait: ab ? r.int(60, 140) : r.int(8, 45), talk: ab ? 0 : r.int(60, 180), status: ab ? 'abandoned' : 'answered', rec: !ab, disp: ab ? '' : 'Outage: told of Namanga Rd fibre cut and ETA', notes: '', csat: 0, ivr: '1 → 1' }); if (ab) callbacks.push({ id: 'cb' + callbacks.length, t, from: c.phone, contact: c.id, call: 'c' + (calls.length - 1), reason: 'Abandoned in queue', group: 'g1', status: 'open', assigned: '', attempts: 0, doneAt: 0, outcome: '' }); });
    calls.sort((a, b) => a.t - b.t);
    // conversations (WhatsApp + SMS)
    const convs = []; const pick = (zone, k) => (contacts.filter((c) => c.zone === zone)[k] || contacts[k]);
    const SNIP = [
      ['WhatsApp', pick('Kitengela', 2), 'Habari, internet has been off since morning in Yukos. Is there a problem?', 'Support'],
      ['WhatsApp', pick('Kitengela', 5), 'No internet here in New Valley. The ONU light is red.', 'Support'],
      ['SMS', pick('Ruaka', 1), 'I paid on Paybill but my account is still suspended. Please check.', 'Billing'],
      ['WhatsApp', pick('Utawala', 3), 'Hi, do you cover Benedicta Gardens? I want a home connection.', 'Sales'],
      ['WhatsApp', contacts.find((c) => c.id === 'ph3'), 'I bought 1 Hour on ZuriNet Wi-Fi at Githurai stage but it did not connect. M-Pesa was deducted.', 'Billing'],
      ['SMS', pick('Kasarani', 4), 'Please call me back on this number', 'Support'],
      ['WhatsApp', pick('Embakasi', 2), 'Thank you, the internet is working well now.', 'Support'],
      ['WhatsApp', pick('Rongai', 1), 'Send me the Paybill number please', 'Billing'],
      ['SMS', pick('Syokimau', 2), 'Speeds are very slow every evening, around 8 pm.', 'Support'],
      ['WhatsApp', contacts.find((c) => c.id === 'pr2'), 'I need 40 more Daily cards for Juja hostels before Friday.', 'Sales'],
      ['WhatsApp', pick('Kahawa West', 3), 'My bill shows two months but I paid November.', 'Billing'],
      ['SMS', pick('Kasarani', 7), 'What time do you close on Saturday?', 'Sales'],
    ];
    SNIP.forEach(([ch, ct, text, q], i) => { const t = now - (i < 5 ? r.int(2, 50) * M : r.int(2, 60) * H); const msgs = [{ t, by: 'them', text }]; let status = i < 5 ? 'open' : i < 8 ? 'pending' : 'closed';
      if (i >= 2 && i !== 5) msgs.push({ t: t + r.int(2, 9) * M, by: 'agent', text: q === 'Billing' ? 'Thanks for getting in touch. Let me check the payment for you.' : q === 'Sales' ? 'Thanks for your interest. Please share your estate and nearest road so we can check coverage.' : 'Sorry about that. Please restart your router and tell me which lights are on.' });
      if (status === 'closed') msgs.push({ t: t + r.int(20, 90) * M, by: 'agent', text: 'Glad we could help. Reply 1–5 to rate us.' });
      convs.push({ id: 'v' + (i + 1), ch, contact: ct.id, msgs, status, queue: q, assigned: i < 2 ? '' : r.pick(['a1', 'a2', 'a3', 'a6']), unread: i < 5 ? 1 + (i % 2) : 0, ticket: '', t: msgs[msgs.length - 1].t }); });
    const tickets = [];
    const byAcc = (acc) => contacts.find((c) => c.acc === acc);
    const ispOpen = W.tickets.filter((t) => t.status !== 'resolved').slice(0, 8);
    ispOpen.forEach((it, i) => { const cu = W.customers.find((c) => c.id === it.cust); const ct = cu && byAcc(cu.acc); if (!ct) return; tickets.push({ id: 't' + (tickets.length + 1), no: 'HD-' + (3120 + tickets.length), subject: it.subject, contact: ct.id, queue: /Billing/.test(it.cat) ? 'Billing' : 'Support', priority: it.pr === 'P1' ? 'High' : it.pr === 'P2' ? 'Normal' : 'Low', status: it.status === 'pending' ? 'pending' : 'open', channel: it.channel === 'Portal' ? 'Call' : it.channel, created: it.created, assigned: r.pick(['a1', 'a3', 'a4', 'a6', 'a7']), solved: 0, csat: 0, notes: [{ t: it.created, by: 'system', text: `Created from ${it.channel === 'WhatsApp' ? 'WhatsApp conversation' : 'call'}` }, { t: it.created + 6 * M, by: 'system', text: `Logged with Tandaza Fibre as ${it.no} (${it.pr})` }] }); });
    [['ZuriNet: paid for 1 Hour, no connection (Githurai 45 Stage)', 'ph3', 'Billing', 'High'], ['ZuriNet reseller restock: 40 Daily cards', 'pr2', 'Sales', 'Normal'], ['Coverage check: Benedicta Gardens', null, 'Sales', 'Low'], ['Request for November statement', null, 'Billing', 'Low']].forEach(([sub, cid, q, p], i) => { const ct = cid ? contacts.find((c) => c.id === cid) : contacts[30 + i * 11]; const created = now - r.int(2, 80) * H; const st = i < 2 ? 'open' : 'solved'; tickets.push({ id: 't' + (tickets.length + 1), no: 'HD-' + (3120 + tickets.length), subject: sub, contact: ct.id, queue: q, priority: p, status: st, channel: r.pick(['Call', 'WhatsApp']), created, assigned: r.pick(['a1', 'a2', 'a3']), solved: st === 'solved' ? created + r.int(2, 20) * H : 0, csat: st === 'solved' ? r.pick([5, 4]) : 0, notes: [{ t: created, by: 'system', text: 'Created from call' }] }); });
    if (convs[0]) { convs[0].ticket = 't1'; } if (convs[2]) convs[2].ticket = 't3';
    const csatComments = [
      [5, 'Faith explained everything clearly, thank you.'], [4, 'Quick answer but I waited a bit in the queue.'], [2, 'I was transferred twice before someone helped.'], [5, 'Technician came the same day and fixed the fibre. Very good service.'], [3, 'Okay, but please call back when you promise.'], [5, 'Asante sana, very polite.'], [4, 'Good, the WhatsApp reply was fast and my account came back on.'], [1, 'Nobody picked my call in the morning.'],
    ].map(([s, txt], i) => ({ id: 'cs' + i, t: now - r.int(1, 12) * D - r.int(0, 8) * H, score: s, text: txt, agent: r.pick(['a1', 'a2', 'a3', 'a4', 'a6']), ch: r.pick(['Call', 'WhatsApp']) }));
    const live = { waiting: [], seq: 0 };
    return {
      settings: { company: 'Msaada Support Centre', sub: 'Helpline for Tandaza Fibre and ZuriNet', clients: 'Tandaza Fibre and ZuriNet Hotspots', main: '0709 455 100', tollfree: '0800 721 455', slaSec: 20, slaTarget: 80, wrapSec: 30, record: true, csat: true, hours: { wk: ['07:00', '21:00'], sat: ['08:00', '18:00'], sun: '' }, me: 'a1' },
      numbers: [
        { id: 'n1', number: '0709 455 100', type: 'Regular', label: 'Main line (published)', flow: 'main', status: 'Live', channels: 10 },
        { id: 'n2', number: '0800 721 455', type: 'Toll-free', label: 'Free line for customers', flow: 'main', status: 'Live', channels: 6 },
        { id: 'n3', number: '+254 20 765 4410', type: 'SIP trunk', label: 'Office PBX overflow', flow: 'g1', status: 'Live', channels: 4 },
      ],
      ivr: { notice: { on: true, text: 'If you are in Kitengela, we know about the fibre cut on Namanga Road. Our team is splicing it and service should be back this afternoon. You do not need to report it.' },
        greeting: 'Karibu. You have reached the Tandaza Fibre and ZuriNet Wi-Fi helpline. Calls are recorded for quality. For Tandaza home or business internet press 1. For ZuriNet Wi-Fi vouchers and resellers press 2. To get a call back instead of waiting, press 9.', nodes: [
        { key: '1', label: 'Tandaza Fibre', action: 'menu', prompt: 'For no internet or slow speed press 1. For bills and payments press 2. For a new connection press 3.', children: [{ key: '1', label: 'Faults and slow speed', action: 'group', target: 'g1', prompt: '' }, { key: '2', label: 'Bills and payments', action: 'group', target: 'g3', prompt: 'Tandaza Paybill is 409 2170; your account number starts with TF.' }, { key: '3', label: 'New connection', action: 'group', target: 'g2', prompt: 'Connecting you to the sales team.' }] },
        { key: '2', label: 'ZuriNet Wi-Fi', action: 'menu', prompt: 'If you paid but are not connected press 1. Resellers press 2.', children: [{ key: '1', label: 'Paid but not connected', action: 'group', target: 'g3', prompt: 'Please have your M-Pesa message ready.' }, { key: '2', label: 'Resellers', action: 'group', target: 'g2', prompt: '' }] },
        { key: '9', label: 'Request a call back', action: 'callback', prompt: 'We will call you back on this number within 30 minutes.' },
        { key: '0', label: 'Operator', action: 'group', target: 'g1', prompt: '' },
      ], afterHours: { prompt: 'Thank you for calling the Tandaza Fibre and ZuriNet helpline. We are open Monday to Friday 7 am to 9 pm and Saturday 8 am to 6 pm. Leave a message after the tone and we will call you back first thing. To check your Tandaza balance at any time, call 0709 811 400.', action: 'voicemail' } },
      agents, groups, contacts, calls, callbacks, convs, tickets, csatComments, live,
      canned: [
        { id: 'k1', title: 'Greeting', text: 'Hello, thank you for contacting the Tandaza Fibre and ZuriNet helpline. How can I help you today?' },
        { id: 'k2', title: 'Tandaza Paybill', text: 'Pay via M-Pesa Paybill 4092170. The account number is your Tandaza account, for example TF1024. You reconnect automatically within about 2 minutes.' },
        { id: 'k3', title: 'Router lights', text: 'Please restart your router, wait two minutes, then send a photo of the lights on the small fibre box (ONU). A red LOS light means the line itself.' },
        { id: 'k4', title: 'Kitengela outage', text: 'There is a fibre cut on Namanga Road affecting Kitengela. The team is splicing it now and service should be back this afternoon. We are sorry for the inconvenience.' }, { id: 'k6', title: 'ZuriNet paid, not connected', text: 'Please send the M-Pesa code. If the payment reached us, we will send a reconnect code by SMS in a few minutes.' },
        { id: 'k5', title: 'Closing', text: 'Glad we could help. Reply 1 to 5 to rate our service today. Asante!' },
      ],
      activity: [],
    };
  };
})();
