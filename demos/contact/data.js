/* Pentarch Contact Centre — sample data for a fictional Nairobi support centre. Removable via Help → Reset demo data. */
(function () {
  const { rng, D, H, M, sod } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Kerubo', 'Peter', 'Chebet', 'Allan', 'Mwende', 'George', 'Nafula', 'Joy', 'Ann', 'Tabitha', 'Lucy', 'Sharon', 'Grace', 'Hassan', 'Halima', 'Esther', 'Joseph', 'Purity', 'Daniel', 'James', 'Beatrice'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Gitau', 'Mohamed', 'Wafula', 'Ndungu', 'Maina', 'Owino'];
  window.CC_SEED = function () {
    const r = rng(9090); const now = Date.now(); const today = sod(now);
    const agents = [
      { id: 'a1', name: 'Faith Wanjiku', ext: '104', status: 'available', skills: ['Support', 'Billing'], mobile: '0712448210', role: 'Agent' },
      { id: 'a2', name: 'Brian Ochieng', ext: '101', status: 'busy', skills: ['Sales', 'Support'], mobile: '0722301987', role: 'Team lead' },
      { id: 'a3', name: 'Mercy Chebet', ext: '102', status: 'available', skills: ['Billing'], mobile: '0741229018', role: 'Agent' },
      { id: 'a4', name: 'Kevin Mutua', ext: '103', status: 'busy', skills: ['Support'], mobile: '0790118377', role: 'Agent' },
      { id: 'a5', name: 'Halima Abdi', ext: '105', status: 'break', skills: ['Sales'], mobile: '0115902243', role: 'Agent' },
      { id: 'a6', name: 'Dennis Kiprono', ext: '106', status: 'available', skills: ['Support', 'Sales'], mobile: '0729650114', role: 'Agent' },
      { id: 'a7', name: 'Njeri Kamau', ext: '107', status: 'wrap', skills: ['Billing', 'Support'], mobile: '0701784450', role: 'Agent' },
      { id: 'a8', name: 'Samuel Wekesa', ext: '108', status: 'offline', skills: ['Support'], mobile: '0757330912', role: 'Agent' },
    ];
    agents.forEach((a, i) => (a.since = now - r.int(2, 40) * M));
    const groups = [
      { id: 'g1', name: 'Technical support', strategy: 'least-recent', members: ['a1', 'a4', 'a6', 'a7', 'a8'], timeout: 25, overflow: 'callback', rr: 0 },
      { id: 'g2', name: 'Sales', strategy: 'simultaneous', members: ['a2', 'a5', 'a6'], timeout: 20, overflow: 'g1', rr: 0 },
      { id: 'g3', name: 'Billing and payments', strategy: 'round-robin', members: ['a1', 'a3', 'a7'], timeout: 20, overflow: 'voicemail', rr: 0 },
    ];
    const contacts = [];
    const COMP = ['', '', '', 'Genesis House tenant', 'Utawala Greens resident', 'Bidii Hardware', 'Neema Academy', 'Faraja Pharmacy', 'Kilele Agrovet', 'Upendo Guest House', 'Taji Auto Spares'];
    for (let i = 0; i < 180; i++) contacts.push({ id: 'p' + (i + 1), name: r.pick(FIRST) + ' ' + r.pick(LAST), phone: r.pick(['0712', '0722', '0733', '0741', '0757', '0768', '0790', '0110', '0701', '0729', '0745', '0115']) + r.int(100000, 999999), company: r.pick(COMP), tags: r.chance(0.2) ? ['VIP'] : [], notes: '' });
    const hourW = [0, 0, 0, 0, 0, 0, 0.2, 1.2, 3.6, 4.4, 4.2, 3.8, 3.1, 3.4, 3.9, 3.6, 3.2, 2.6, 1.1, 0.4, 0.2, 0, 0, 0];
    const pickW = (w) => { let t = w.reduce((a, b) => a + b, 0), x = r() * t; for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return w.length - 1; };
    const DISP = { g1: ['Resolved on call', 'Resolved on call', 'Ticket created', 'Escalated to field team', 'Customer to call back'], g2: ['Quotation sent', 'Site visit booked', 'Not interested', 'Follow-up scheduled'], g3: ['Payment confirmed', 'Statement sent', 'Promise to pay', 'Resolved on call'] };
    const calls = []; const callbacks = [];
    for (let dd = 13; dd >= 0; dd--) {
      const day = today - dd * D; const dow = new Date(day).getDay(); if (dow === 0) continue;
      const n = Math.round((dow === 6 ? 45 : 110) * (0.85 + r() * 0.3));
      for (let k = 0; k < n; k++) {
        const hr = dow === 6 ? r.int(9, 13) : pickW(hourW); const t = day + hr * H + r.int(0, 59) * M + r.int(0, 59) * 1000; if (t > now - 2 * M) continue;
        const g = groups[pickW([5, 2.2, 2.8])]; const ct = r.chance(0.72) ? r.pick(contacts) : null; const from = ct ? ct.phone : r.pick(['0712', '0722', '0741', '0757', '0790', '0110']) + r.int(100000, 999999);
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
    if (todayN < 60) { const from = Math.max(today + 7 * H, now - 9 * H); if (from < now - 20 * M) for (let k = 0; k < Math.min(70 - todayN, Math.round((now - from) / (6 * M))); k++) { const t = from + r() * (now - from - 3 * M); const g = groups[pickW([5, 2.2, 2.8])]; const ct = r.chance(0.72) ? r.pick(contacts) : null; const x = r(); const st = x < 0.07 ? 'abandoned' : x < 0.09 ? 'missed' : 'answered'; calls.push({ id: 'c' + calls.length, t, dir: 'in', from: ct ? ct.phone : '07' + r.int(10000000, 99999999), contact: ct ? ct.id : '', group: g.id, agent: st === 'answered' ? r.pick(g.members.filter((m) => m !== 'a8')) : '', wait: st === 'answered' ? Math.round(3 + Math.pow(r(), 2.4) * 45) : r.int(20, 120), talk: st === 'answered' ? r.int(70, 420) : 0, status: st, rec: st === 'answered', disp: st === 'answered' ? r.pick(DISP[g.id]) : '', notes: '', csat: st === 'answered' && r.chance(0.4) ? r.pick([5, 5, 4, 4, 3, 5]) : 0 }); } }
    calls.sort((a, b) => a.t - b.t);
    // conversations (WhatsApp + SMS)
    const convs = []; const SNIP = [
      ['WhatsApp', 'Habari, my solar inverter is beeping and showing fault 04. What should I do?', 'Support'],
      ['WhatsApp', 'Hi, I need a quotation for a 3 kW system for a 3 bedroom house in Utawala.', 'Sales'],
      ['SMS', 'I paid 4,500 via M-Pesa SLK3Q8PZ2A but no confirmation yet', 'Billing'],
      ['WhatsApp', 'Can your technician come tomorrow morning? The batteries are not charging.', 'Support'],
      ['WhatsApp', 'Do you offer payment in instalments for the solar water heater?', 'Sales'],
      ['SMS', 'Please call me back on this number', 'Support'],
      ['WhatsApp', 'Thank you, the system is working well now.', 'Support'],
      ['WhatsApp', 'Send me your Paybill number please', 'Billing'],
      ['SMS', 'Fault on CCTV camera at gate, no picture since yesterday', 'Support'],
      ['WhatsApp', 'Is the 200 W panel in stock? I can pick from Genesis House today.', 'Sales'],
      ['WhatsApp', 'My invoice shows the wrong amount, I was quoted 38,000.', 'Billing'],
      ['SMS', 'What time do you close on Saturday?', 'Sales'],
    ];
    SNIP.forEach(([ch, text, q], i) => { const ct = contacts[i * 7 + 3]; const t = now - (i < 5 ? r.int(2, 50) * M : r.int(2, 60) * H); const msgs = [{ t, by: 'them', text }]; let status = i < 5 ? 'open' : i < 8 ? 'pending' : 'closed';
      if (i >= 2 && i !== 5) msgs.push({ t: t + r.int(2, 9) * M, by: 'agent', text: q === 'Billing' ? 'Thanks for reaching out. Let me check the payment for you.' : q === 'Sales' ? 'Thank you for your interest! Could you share your location and monthly power bill?' : 'Sorry about that. Please share a photo of the screen and your account name.' });
      if (status === 'closed') msgs.push({ t: t + r.int(20, 90) * M, by: 'agent', text: 'Glad we could help. Reply 1–5 to rate us.' });
      convs.push({ id: 'v' + (i + 1), ch, contact: ct.id, msgs, status, queue: q, assigned: i < 2 ? '' : r.pick(['a1', 'a2', 'a3', 'a6']), unread: i < 5 ? 1 + (i % 2) : 0, ticket: '', t: msgs[msgs.length - 1].t }); });
    const tickets = [];
    const TS = [['Inverter fault 04', 'Support', 'High'], ['Quotation: 3 kW system, Utawala', 'Sales', 'Normal'], ['Payment not reflecting: SLK3Q8PZ2A', 'Billing', 'High'], ['Battery not charging', 'Support', 'High'], ['CCTV camera offline at gate', 'Support', 'Normal'], ['Invoice amount dispute', 'Billing', 'Normal'], ['Site visit for solar water heater', 'Sales', 'Low'], ['Router keeps restarting', 'Support', 'Normal'], ['Request for statement (Nov)', 'Billing', 'Low'], ['Panel cleaning service enquiry', 'Sales', 'Low'], ['Earth leakage trips at night', 'Support', 'Urgent'], ['Warranty claim: charge controller', 'Support', 'Normal']];
    TS.forEach(([s, q, p], i) => { const ct = contacts[i * 9 + 5]; const created = now - r.int(1, 120) * H; const st = i < 6 ? 'open' : i < 8 ? 'pending' : 'solved'; tickets.push({ id: 't' + (i + 1), no: 'HD-' + (3120 + i), subject: s, contact: ct.id, queue: q, priority: p, status: st, channel: r.pick(['Call', 'WhatsApp', 'SMS']), created, assigned: r.pick(['a1', 'a2', 'a3', 'a4', 'a6', 'a7']), solved: st === 'solved' ? created + r.int(2, 30) * H : 0, csat: st === 'solved' ? r.pick([5, 4, 5, 3]) : 0, notes: [{ t: created, by: 'system', text: 'Created from ' + (i % 2 ? 'WhatsApp conversation' : 'call') }] }); });
    if (convs[0]) { convs[0].ticket = 't1'; } if (convs[2]) convs[2].ticket = 't3';
    const csatComments = [
      [5, 'Faith explained everything clearly, thank you.'], [4, 'Quick answer but I waited a bit in the queue.'], [2, 'I was transferred twice before someone helped.'], [5, 'Technician came the same day. Very good service.'], [3, 'Okay, but please call back when you promise.'], [5, 'Asante sana, very polite.'], [4, 'Good, the WhatsApp reply was fast.'], [1, 'Nobody picked my call in the morning.'],
    ].map(([s, txt], i) => ({ id: 'cs' + i, t: now - r.int(1, 12) * D - r.int(0, 8) * H, score: s, text: txt, agent: r.pick(['a1', 'a2', 'a3', 'a4', 'a6']), ch: r.pick(['Call', 'WhatsApp']) }));
    const live = { waiting: [], seq: 0 };
    return {
      settings: { company: 'Msaada Support Centre', sub: 'Outsourced customer care · Nairobi', main: '0709 455 100', tollfree: '0800 721 455', slaSec: 20, slaTarget: 80, wrapSec: 30, record: true, csat: true, hours: { wk: ['07:00', '21:00'], sat: ['08:00', '18:00'], sun: '' }, me: 'a1' },
      numbers: [
        { id: 'n1', number: '0709 455 100', type: 'Regular', label: 'Main line (published)', flow: 'main', status: 'Live', channels: 10 },
        { id: 'n2', number: '0800 721 455', type: 'Toll-free', label: 'Free line for customers', flow: 'main', status: 'Live', channels: 6 },
        { id: 'n3', number: '+254 20 765 4410', type: 'SIP trunk', label: 'Office PBX overflow', flow: 'g1', status: 'Live', channels: 4 },
      ],
      ivr: { greeting: 'Karibu Msaada Support. Calls are recorded for quality. For sales press 1, for technical support press 2, for billing and payments press 3. To get a call back instead of waiting, press 9.', nodes: [
        { key: '1', label: 'Sales', action: 'group', target: 'g2', prompt: 'Connecting you to our sales team.' },
        { key: '2', label: 'Technical support', action: 'menu', prompt: 'For solar systems press 1. For CCTV and networks press 2.', children: [{ key: '1', label: 'Solar systems', action: 'group', target: 'g1', prompt: '' }, { key: '2', label: 'CCTV and networks', action: 'group', target: 'g1', prompt: '' }] },
        { key: '3', label: 'Billing and payments', action: 'group', target: 'g3', prompt: 'Our Paybill number is 447 1290. Hold for an agent.' },
        { key: '9', label: 'Request a call back', action: 'callback', prompt: 'We will call you back on this number within 30 minutes.' },
        { key: '0', label: 'Operator', action: 'group', target: 'g1', prompt: '' },
      ], afterHours: { prompt: 'Thank you for calling Msaada Support. We are open Monday to Friday 7 am to 9 pm and Saturday 8 am to 6 pm. Leave a message after the tone and we will call you back first thing.', action: 'voicemail' } },
      agents, groups, contacts, calls, callbacks, convs, tickets, csatComments, live,
      canned: [
        { id: 'k1', title: 'Greeting', text: 'Hello, thank you for contacting Msaada Support. How can I help you today?' },
        { id: 'k2', title: 'Paybill details', text: 'You can pay via M-Pesa Paybill 4471290, account number is your phone number. You will get an SMS confirmation.' },
        { id: 'k3', title: 'Ask for photo', text: 'Kindly share a clear photo of the inverter screen or the device so our technician can advise.' },
        { id: 'k4', title: 'Technician booked', text: 'A technician has been booked for you. They will call 30 minutes before arrival.' },
        { id: 'k5', title: 'Closing', text: 'Glad we could help. Reply 1 to 5 to rate our service today. Asante!' },
      ],
      activity: [],
    };
  };
})();
