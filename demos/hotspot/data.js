/* Pentarch Hotspot — sample data (fictional Kenyan operator). Removable via Help → Reset demo data or Settings → Clear sample data. */
(function () {
  const { rng, D, H, M, sod, uid } = K;
  const FIRST = ['Brian', 'Faith', 'Kevin', 'Mercy', 'Dennis', 'Wanjiru', 'Collins', 'Achieng', 'Ian', 'Njeri', 'Victor', 'Cynthia', 'Moses', 'Atieno', 'Eric', 'Wambui', 'Felix', 'Naliaka', 'Samuel', 'Kerubo', 'Peter', 'Chebet', 'Allan', 'Mwende', 'George', 'Nafula', 'Joy', 'Kipchumba', 'Ann', 'Otieno', 'Tabitha', 'Kamau', 'Lucy', 'Mutua', 'Sharon', 'Omondi'];
  const LAST = ['Mwangi', 'Otieno', 'Kamau', 'Wanjiku', 'Kiprono', 'Achieng', 'Mutua', 'Njoroge', 'Ochieng', 'Chebet', 'Kariuki', 'Wekesa', 'Muthoni', 'Odhiambo', 'Kilonzo', 'Nyambura', 'Barasa', 'Korir', 'Gitau', 'Atieno'];
  window.HS_SEED = function () {
    const r = rng(2026);
    const MK = K.masker(["07•• ••• 093", "07•• ••• 114", "07•• ••• 117", "07•• ••• 208", "07•• ••• 264", "07•• ••• 556"]); // seeded buyers get masked numbers (see kit.js)
    const now = Date.now(), today = sod(now);
    const sites = [
      { id: 's1', name: 'Githurai 45 Stage', type: 'Matatu stage', area: 'Githurai, Kiambu Rd', ssid: 'ZuriNet Stage', gps: '-1.2069, 36.9135', weight: 1.3 },
      { id: 's2', name: 'Utawala Greens Estate', type: 'Estate', area: 'Utawala, Eastern Bypass', ssid: 'ZuriNet Utawala', gps: '-1.2851, 36.9671', weight: 1.1 },
      { id: 's3', name: 'Juja Hostels Gate C', type: 'Campus', area: 'Juja, Thika Rd', ssid: 'ZuriNet Campus', gps: '-1.1027, 37.0144', weight: 1.6 },
      { id: 's4', name: 'Kilimani Corner Café', type: 'Café', area: 'Argwings Kodhek Rd, Kilimani', ssid: 'Corner Café Free+', gps: '-1.2921, 36.7856', weight: 0.6 },
      { id: 's5', name: 'Kahawa Sukari Block C', type: 'Estate', area: 'Kahawa Sukari, Thika Rd', ssid: 'ZuriNet Kahawa', gps: '-1.1951, 36.9330', weight: 0.9 },
      { id: 's6', name: 'Kitengela Bus Park', type: 'Matatu stage', area: 'Kitengela, Namanga Rd', ssid: 'ZuriNet Kitengela', gps: '-1.4740, 36.9590', weight: 0.8 },
    ];
    const routers = [
      { id: 'r1', site: 's1', name: 'GTH-STAGE-01', model: 'hAP ac²', ip: '10.10.1.1', ros: '7.16.2', serial: 'HE20A1B7KQ', status: 'online', cpu: 31, since: now - 9 * D - 4 * H },
      { id: 'r2', site: 's2', name: 'UTW-GREENS-01', model: 'RB4011iGS+', ip: '10.10.2.1', ros: '7.16.2', serial: 'D4E6A0C912', status: 'online', cpu: 18, since: now - 23 * D },
      { id: 'r3', site: 's2', name: 'UTW-GREENS-AP2', model: 'cAP ax', ip: '10.10.2.12', ros: '7.16.2', serial: 'HGF09B3K1M', status: 'online', cpu: 22, since: now - 23 * D },
      { id: 'r4', site: 's3', name: 'JUJA-GATEC-01', model: 'CCR2004-1G-12S+2XS', ip: '10.10.3.1', ros: '7.15.3', serial: 'HE7121PQ0A', status: 'online', cpu: 44, since: now - 4 * D - 2 * H },
      { id: 'r5', site: 's4', name: 'KLM-CAFE-01', model: 'hAP ax²', ip: '10.10.4.1', ros: '7.16.2', serial: 'HGQ2210ZZT', status: 'online', cpu: 9, since: now - 41 * D },
      { id: 'r6', site: 's5', name: 'KHW-BLKC-01', model: 'hEX S', ip: '10.10.5.1', ros: '7.14.3', serial: 'C8A12E09D1', status: 'degraded', cpu: 87, since: now - 2 * D - 7 * H },
      { id: 'r7', site: 's6', name: 'KTG-BUSPARK-01', model: 'hAP ac³', ip: '10.10.6.1', ros: '7.16.2', serial: 'HF31P0AB27', status: 'offline', cpu: 0, since: now - 95 * M, note: 'Upstream fibre cut: Tandaza Fibre, Namanga Rd (Tandaza account TF1361)' },
    ];
    const packages = [
      { id: 'p1', name: '30 Minutes', price: 5, mins: 30, mb: 0, down: 2, up: 1, devices: 1, visible: true, tag: 'Quick' },
      { id: 'p2', name: '1 Hour', price: 10, mins: 60, mb: 0, down: 3, up: 1, devices: 1, visible: true, tag: '' },
      { id: 'p3', name: '3 Hours', price: 20, mins: 180, mb: 0, down: 3, up: 2, devices: 1, visible: true, tag: '' },
      { id: 'p4', name: 'Night Owl (10 pm–6 am)', price: 30, mins: 480, window: ['21:00', '06:00'], mb: 0, down: 5, up: 2, devices: 1, visible: true, tag: 'Night' },
      { id: 'p5', name: 'Daily', price: 50, mins: 1440, mb: 0, down: 5, up: 2, devices: 1, visible: true, tag: 'Popular' },
      { id: 'p6', name: 'Weekly', price: 250, mins: 10080, mb: 0, down: 5, up: 3, devices: 2, visible: true, tag: '' },
      { id: 'p7', name: 'Monthly', price: 800, mins: 43200, mb: 0, down: 8, up: 4, devices: 2, visible: true, tag: 'Best value' },
      { id: 'p8', name: '1 GB Data', price: 35, mins: 4320, mb: 1024, down: 10, up: 3, devices: 1, visible: true, tag: 'Data' },
    ];
    const resellers = [
      { id: 'g1', name: 'Joseph Mwaura', phone: '07•• ••• 093', area: 'Githurai 45 Stage', commission: 12, tierOver: 12000, tierRate: 15, active: true, payouts: [{ t: now - 8 * D, amount: 980, ref: 'SLK4R2T9QA' }] },
      { id: 'g2', name: 'Esther Akinyi', phone: '07•• ••• 264', area: 'Juja Hostels Gate C', commission: 10, tierOver: 8000, tierRate: 12, active: true, payouts: [{ t: now - 15 * D, amount: 410, ref: 'SLB7H1X0PD' }] },
      { id: 'g3', name: 'Daniel Kiplagat', phone: '07•• ••• 117', area: 'Kitengela Bus Park', commission: 10, active: true, payouts: [] },
      { id: 'g4', name: 'Grace Wairimu', phone: '07•• ••• 556', area: 'Utawala Greens Estate', commission: 8, active: false, payouts: [] },
    ];
    // buyers pool
    const buyers = [];
    for (let i = 0; i < 1500; i++) {
      const pfx = r.pick(['0712', '0722', '0733', '0741', '0757', '0768', '0790', '0110', '0115', '0701', '0729', '0745']);
      buyers.push({ phone: MK(pfx + String(r.int(100000, 999999))), name: r.chance(0.42) ? r.pick(FIRST) + ' ' + r.pick(LAST) : '', home: r.pick(sites).id, loyal: r() });
    }
    const homes = {}; sites.forEach((s) => (homes[s.id] = buyers.filter((x) => x.home === s.id)));
    // purchase-weight per package by site type
    const mix = { 'Matatu stage': [34, 30, 12, 2, 14, 3, 1, 4], Estate: [10, 16, 13, 11, 32, 7, 3, 6], Campus: [14, 19, 15, 14, 25, 6, 2, 5], 'Café': [26, 40, 18, 0, 10, 2, 0, 4] };
    const hourW = [1, 0.5, 0.3, 0.2, 0.3, 1, 2.6, 4.2, 4.6, 3, 2.4, 2.6, 3.4, 3.2, 2.8, 2.6, 3, 4.2, 5.4, 6, 6.2, 5.6, 4, 2.2];
    const hsum = hourW.reduce((a, b) => a + b, 0);
    const pickW = (w) => { let t = w.reduce((a, b) => a + b, 0), x = r() * t; for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return w.length - 1; };
    const tx = [];
    let ref = 0;
    const mref = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'SL'; for (let i = 0; i < 8; i++) s += A[Math.floor(r() * A.length)]; ref++; return s; };
    for (let d = 29; d >= 0; d--) {
      const day = today - d * D; const dow = new Date(day).getDay(); const growth = 0.82 + (29 - d) * 0.008;
      sites.forEach((s) => {
        let n = Math.round(30 * s.weight * growth * (dow === 0 ? 0.8 : dow === 6 ? 1.12 : 1) * (0.85 + r() * 0.3));
        if (s.id === 's6' && d === 0) n = Math.round(n * 0.6);
        for (let k = 0; k < n; k++) {
          const hr = pickW(hourW); const t = day + hr * H + r.int(0, 59) * M + r.int(0, 59) * 1000;
          if (t > now) continue;
          let pi = pickW(mix[s.type]); if (pi === 3 && hr >= 5 && hr < 21) pi = 4; const p = packages[pi];
          let b = r.chance(0.7) ? homes[s.id][Math.floor(Math.pow(r(), 1.8) * homes[s.id].length)] : null; if (!b) b = r.pick(buyers);
          const ch = r() < 0.79 ? 'M-Pesa' : r() < 0.6 ? 'Voucher' : 'Reseller';
          const reseller = ch === 'Reseller' ? (resellers.find((g) => g.area === s.name && g.active) || resellers[0]).id : '';
          let amount = p.price, offer = '';
          if (hr >= 14 && hr < 16 && (p.id === 'p2' || p.id === 'p3') && d < 20) { offer = 'Afternoon happy hour'; }
          tx.push({ id: 't' + tx.length, t, phone: b.phone, pkg: p.id, site: s.id, amount, ch, ref: ch === 'M-Pesa' ? mref() : '', reseller, offer, status: 'paid' });
        }
      });
    }
    tx.sort((a, b) => a.t - b.t);
    // one failed STK and one cancelled for realism
    tx.push({ id: 'tf1', t: now - 38 * M, phone: '07•• ••• 208', pkg: 'p5', site: 's3', amount: 50, ch: 'M-Pesa', ref: '', reseller: '', offer: '', status: 'failed', reason: 'Insufficient M-Pesa balance (1032)' });
    tx.push({ id: 'tf2', t: now - 12 * M, phone: '07•• ••• 114', pkg: 'p2', site: 's1', amount: 10, ch: 'M-Pesa', ref: '', reseller: '', offer: '', status: 'cancelled', reason: 'Request cancelled by user (1032)' });
    // active sessions = purchases still within validity
    const sessions = [];
    tx.filter((x) => x.status === 'paid').forEach((x) => {
      const p = packages.find((q) => q.id === x.pkg); const exp = x.t + p.mins * M;
      if (exp > now && x.site !== 's6' && sessions.length < 400) {
        const used = Math.round(((now - x.t) / M) * (0.6 + r() * 3.2));
        sessions.push({ id: 'ss' + x.id, tx: x.id, phone: x.phone, site: x.site, pkg: x.pkg, start: x.t, exp, mb: used, mac: Array.from({ length: 6 }, () => r.int(0, 255).toString(16).padStart(2, '0')).join(':').toUpperCase(), ip: '10.' + (10 + Number(x.site.slice(1))) + '.' + r.int(0, 3) + '.' + r.int(2, 250), dev: r.pick(['Tecno Spark 20', 'Samsung Galaxy A15', 'Infinix Hot 40', 'iPhone 13', 'Oppo A78', 'Redmi 13C', 'HP laptop', 'Lenovo ThinkPad', 'Itel A70', 'Nokia G21']) });
      }
    });
    // vouchers + batches
    const batches = [], vouchers = [];
    const code = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(r() * A.length)]; return s; };
    [['Stage agents — Dec wk 3', 'p2', 's1', 'g1', 60, 11], ['Campus daily cards', 'p5', 's3', 'g2', 40, 6], ['Café table cards', 'p1', 's4', '', 50, 3], ['Rongai weekly', 'p6', 's6', 'g3', 20, 1]].forEach(([name, pkg, site, res, qty, ago], bi) => {
      const b = { id: 'b' + (bi + 1), name, pkg, site, reseller: res, qty, t: now - ago * D, prefix: '' };
      batches.push(b);
      for (let i = 0; i < qty; i++) { const used = r() < (ago > 4 ? 0.72 : 0.35); vouchers.push({ code: code(), batch: b.id, pkg, site, status: used ? 'used' : 'unused', t: b.t, usedAt: used ? b.t + r.int(1, ago * 20) * H / 2 : 0, usedBy: used ? r.pick(buyers).phone : '' }); }
    });
    vouchers.forEach((v) => { if (v.usedAt > now) v.usedAt = now - r.int(5, 300) * M; });
    if (vouchers[5]) vouchers[5].status = 'void';
    // SMS log
    const smsLog = [];
    const recent = tx.filter((x) => x.status === 'paid' && x.ch === 'M-Pesa').slice(-40);
    recent.forEach((x) => { const p = packages.find((q) => q.id === x.pkg); smsLog.push({ id: uid('m'), t: x.t + 4000, to: x.phone, type: 'Purchase', text: `ZuriNet: KES ${x.amount} received (${x.ref}). ${p.name} active until ${K.time(x.t + p.mins * M)}. Reconnect code ${code()}. Help 0709 455 100`, status: r() < 0.96 ? 'Delivered' : 'Failed', parts: 1 }); });
    recent.slice(-14).forEach((x) => { smsLog.push({ id: uid('m'), t: x.t + 50 * M, to: x.phone, type: 'Expiry warning', text: 'ZuriNet: your Wi-Fi time ends in 10 min. Open the portal to top up. Night Owl KES 30 from 10 pm.', status: 'Delivered', parts: 1 }); });
    smsLog.sort((a, b) => b.t - a.t);
    return {
      settings: { biz: 'ZuriNet Hotspots', legal: 'ZuriNet Communications Ltd', till: '5203148', paybill: '', sender: 'ZURINET', support: '0709 455 100', backhaul: 'Tandaza Fibre · Biashara 50 · account TF1361', pinMinutes: 10, currency: 'KES', kraPin: 'P052118734X', radius: '10.255.0.1', tz: 'Africa/Nairobi' },
      portal: { site: 's3', headline: 'Fast Wi-Fi from KES 5', sub: 'Pay with M-Pesa. Connected in seconds.', showLoyalty: true, showVoucher: true, terms: 'Fair use applies. No refunds once a session starts.' },
      sites, routers, packages, resellers, tx, sessions, batches, vouchers,
      sms: {
        credits: 18420, rate: 0.6,
        auto: { purchase: true, warning: true, warnMins: 10, expired: false, renewal: true, renewalH: 20, voucher: true },
        tpl: {
          purchase: 'ZuriNet: KES {{amount}} received ({{ref}}). {{package}} active until {{expiry}}. Reconnect code {{code}}. Help {{support}}',
          warning: 'ZuriNet: your Wi-Fi time ends in {{mins}} min. Open the portal to top up. {{offer}}',
          expired: 'ZuriNet: your {{package}} has ended. Thanks for browsing with us. Top up from KES 5 on {{ssid}}.',
          renewal: 'ZuriNet: missed us? Buy {{package}} again today and earn double points. You have {{points}} points.',
          voucher: 'ZuriNet: your voucher {{code}} for {{package}} is ready. Connect to {{ssid}} and enter the code.',
        },
        log: smsLog,
      },
      offers: [
        { id: 'o1', name: 'Afternoon happy hour', type: 'happy', active: true, from: '14:00', to: '16:00', days: [1, 2, 3, 4, 5], pct: 0, bonus: 30, pkgs: ['p2', 'p3'], note: '30 free minutes on 1 Hour and 3 Hours, weekdays 2–4 pm' },
        { id: 'o2', name: 'Week for 6 days', type: 'bundle', active: true, buy: 'p5', qty: 6, get: 'p6', price: 250, note: 'Six daily passes priced as a week: offered to buyers with 5+ daily passes this month' },
        { id: 'o3', name: 'First-time buyer', type: 'first', active: true, pct: 50, pkgs: ['p2'], note: 'Half price on the first 1 Hour pass for a new number' },
        { id: 'o4', name: 'Weekend data boost', type: 'happy', active: false, from: '08:00', to: '20:00', days: [0, 6], pct: 20, bonus: 0, pkgs: ['p8'], note: '20% off 1 GB on Saturdays and Sundays' },
      ],
      loyalty: { enabled: true, per: 10, rewards: [{ id: 'l1', pts: 30, pkg: 'p2' }, { id: 'l2', pts: 120, pkg: 'p5' }, { id: 'l3', pts: 500, pkg: 'p6' }], redeemed: [], adjust: {} },
      daraja: [],
      activity: [],
    };
  };
})();
