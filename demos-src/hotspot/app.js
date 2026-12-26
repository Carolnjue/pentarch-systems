/* Pentarch Hotspot — pay-to-browse Wi-Fi billing. by Pentarch Systems */
(function () {
  'use strict';
  const { $, $$, esc, ic, uid, num, kes, D, H, M, sod, date, dshort, time, when, ago, dur, mmss, phone, okPhone, sum, groupBy, pct, act } = K;
  K.db = K.store('pentarch-hotspot', HS_SEED, 12);
  const d = () => K.db.data;
  const save = () => { K.db.save(); memo = null; };
  const P = (id) => d().packages.find((p) => p.id === id) || { name: 'Removed package', price: 0, mins: 0, down: 0, up: 0 };
  const S = (id) => d().sites.find((s) => s.id === id) || { name: 'Removed site', ssid: '' };
  const R = (id) => d().resellers.find((g) => g.id === id);
  const paid = () => d().tx.filter((t) => t.status === 'paid');
  const rate = (p) => `${p.down}M/${p.up}M`;
  const validity = (p) => (p.mins >= 1440 ? (p.mins % 1440 ? dur(p.mins * M) : p.mins / 1440 + (p.mins === 1440 ? ' day' : ' days')) : p.mins >= 60 ? p.mins / 60 + (p.mins === 60 ? ' hour' : ' hours') : p.mins + ' min');
  const code6 = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
  const mref = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'SL'; for (let i = 0; i < 8; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

  /* ---------- buyer aggregates (memoised) ---------- */
  let memo = null;
  const buyers = () => {
    if (memo) return memo;
    const m = {};
    paid().forEach((t) => { if (!/^0\d{9}$/.test(t.phone) && !K.masked(t.phone)) return; const b = (m[t.phone] = m[t.phone] || { phone: t.phone, n: 0, spend: 0, first: t.t, last: t.t, sites: {}, pk: {} }); b.n++; b.spend += t.amount; b.last = Math.max(b.last, t.t); b.first = Math.min(b.first, t.t); b.sites[t.site] = (b.sites[t.site] || 0) + 1; b.pk[t.pkg] = (b.pk[t.pkg] || 0) + 1; });
    const names = d().names || {};
    Object.values(m).forEach((b) => {
      b.name = names[b.phone] || '';
      b.site = Object.entries(b.sites).sort((a, c) => c[1] - a[1])[0][0];
      b.fav = Object.entries(b.pk).sort((a, c) => c[1] - a[1])[0][0];
      const red = sum(d().loyalty.redeemed.filter((x) => x.phone === b.phone), (x) => x.pts);
      b.points = Math.floor(b.spend / d().loyalty.per) - red + (d().loyalty.adjust[b.phone] || 0);
      b.seg = b.n >= 12 ? 'Loyal' : b.n >= 3 ? 'Repeat' : 'New';
    });
    memo = m; return m;
  };
  const buyerName = (ph) => { const b = buyers()[ph]; return b && b.name ? b.name : phone(ph); };

  /* ---------- offers ---------- */
  const offerFor = (p, t = Date.now(), ph = '') => {
    const dt = new Date(t), hm = K.pad(dt.getHours()) + ':' + K.pad(dt.getMinutes());
    for (const o of d().offers) {
      if (!o.active) continue;
      if (o.type === 'happy' && o.pkgs.includes(p.id) && o.days.includes(dt.getDay()) && hm >= o.from && hm < o.to) return o;
      if (o.type === 'first' && o.pkgs.includes(p.id) && ph && !buyers()[ph]) return o;
    }
    return null;
  };
  const inWindow = (p, t = Date.now()) => { if (!p.window) return true; const dt = new Date(t), hm = K.pad(dt.getHours()) + ':' + K.pad(dt.getMinutes()); const [a, b] = p.window; return a < b ? hm >= a && hm < b : hm >= a || hm < b; };
  const priceWith = (p, o) => (o && o.pct ? Math.max(1, Math.round(p.price * (1 - o.pct / 100))) : p.price);
  const minsWith = (p, o) => p.mins + (o && o.bonus ? o.bonus : 0);

  /* ---------- SMS engine ---------- */
  const sendSMS = (to, type, vars, show = true) => {
    const s = d().sms; const key = { Purchase: 'purchase', 'Expiry warning': 'warning', Expired: 'expired', Renewal: 'renewal', Voucher: 'voucher' }[type];
    const text = K.fill(s.tpl[key], Object.assign({ support: d().settings.support, ssid: S(d().portal.site).ssid, offer: 'Night Owl KES 30 from 10 pm.' }, vars));
    const parts = K.smsParts(text);
    if (s.credits < parts) { s.log.unshift({ id: uid('m'), t: Date.now(), to, type, text, status: 'Failed: no credits', parts }); return; }
    s.credits -= parts;
    s.log.unshift({ id: uid('m'), t: Date.now(), to, type, text, status: 'Delivered', parts });
    if (show) K.notify(d().settings.sender, text);
  };

  /* ---------- core purchase (used by portal, manual sale and vouchers) ---------- */
  const startSession = (ph, pkgId, siteId, txId, minutes) => {
    const now = Date.now();
    const s = { id: uid('ss'), tx: txId, phone: ph, site: siteId, pkg: pkgId, start: now, exp: now + minutes * M, mb: 0, mac: Array.from({ length: 6 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join(':').toUpperCase(), ip: '10.' + (10 + (parseInt(siteId.slice(1)) || 0)) + '.0.' + (2 + Math.floor(Math.random() * 240)), dev: 'Phone (captive portal)' };
    d().sessions.unshift(s); return s;
  };
  const purchase = ({ ph, pkgId, siteId, ch = 'M-Pesa', reseller = '', voucher = '' }) => {
    const p = P(pkgId); const o = ch === 'Voucher' ? null : offerFor(p, Date.now(), ph);
    const amount = ch === 'Voucher' ? 0 : priceWith(p, o); const ref = ch === 'M-Pesa' ? mref() : '';
    const t = { id: uid('t'), t: Date.now(), phone: ph, pkg: pkgId, site: siteId, amount: ch === 'Voucher' ? p.price : amount, ch, ref, reseller, offer: o ? o.name : '', status: 'paid', voucher };
    if (ch === 'Voucher') t.amount = 0; // voucher value was collected when the batch was sold
    d().tx.push(t);
    const sess = startSession(ph, pkgId, siteId, t.id, minsWith(p, o));
    const recon = code6();
    if (d().sms.auto.purchase && ch !== 'Voucher') sendSMS(ph, 'Purchase', { amount: num(amount), ref, package: p.name, expiry: time(sess.exp) + (sess.exp - Date.now() > 20 * H ? ' ' + dshort(sess.exp) : ''), code: recon });
    K.log(`${phone(ph)} bought ${p.name} at ${S(siteId).name} (${ch}${amount ? ', ' + kes(amount) : ''})`);
    save();
    return { t, sess, recon, o };
  };

  /* ---------- tick: sessions expire, warnings fire ---------- */
  const tick = () => {
    const now = Date.now(); let changed = false;
    d().sessions.forEach((s) => {
      if (!s.warned && d().sms.auto.warning && s.exp - now < d().sms.auto.warnMins * M && s.exp > now && s.start > now - 6 * H) { s.warned = true; changed = true; sendSMS(s.phone, 'Expiry warning', { mins: Math.max(1, Math.round((s.exp - now) / M)), package: P(s.pkg).name }, K.route().id === 'portal'); }
      s.mb += Math.random() < 0.3 ? Math.random() * 0.6 : 0;
    });
    const gone = d().sessions.filter((s) => s.exp <= now);
    if (gone.length) { gone.forEach((s) => { if (d().sms.auto.expired && s.start > now - 6 * H) sendSMS(s.phone, 'Expired', { package: P(s.pkg).name }, false); }); d().sessions = d().sessions.filter((s) => s.exp > now); changed = true; }
    if (changed) save();
    $$('[data-left]').forEach((el) => { const s = d().sessions.find((x) => x.id === el.dataset.left); el.textContent = s ? mmss((s.exp - now) / 1000) : 'ended'; });
    const pc = $('[data-portal-left]'); if (pc) { const s = d().sessions.find((x) => x.id === pc.dataset.portalLeft); pc.textContent = s ? mmss((s.exp - now) / 1000) : '0:00'; }
    if (gone.length && K.route().id === 'sessions') K.retable('sessions');
  };

  /* ====================================================================== */
  /*  DASHBOARD                                                              */
  /* ====================================================================== */
  const dashboard = () => {
    const now = Date.now(), t0 = sod(now), y0 = t0 - D;
    const tx = paid(); const today = tx.filter((t) => t.t >= t0), yest = tx.filter((t) => t.t >= y0 && t.t < y0 + (now - t0));
    const rev = sum(today, (t) => t.amount), rv = sum(yest, (t) => t.amount);
    const b = buyers(); const todayPh = [...new Set(today.map((t) => t.phone))]; const rep = todayPh.filter((p) => b[p] && b[p].first < t0).length;
    const delta = (a, c) => { if (!c) return ''; const x = ((a - c) / c) * 100; return `<span class="${x >= 0 ? 'up' : 'down'}">${ic(x >= 0 ? 'trending-up' : 'trending-down')} ${Math.abs(x).toFixed(1)}%</span> vs same time yesterday`; };
    const hours = Array.from({ length: 24 }, (_, h) => sum(today.filter((t) => new Date(t.t).getHours() === h), (t) => t.amount));
    const yh = Array.from({ length: 24 }, (_, h) => sum(tx.filter((t) => t.t >= y0 && t.t < t0 && new Date(t.t).getHours() === h), (t) => t.amount));
    const bySite = d().sites.map((s) => ({ l: s.name, v: sum(today.filter((t) => t.site === s.id), (t) => t.amount) })).sort((a, c) => c.v - a.v);
    const off = d().routers.filter((r) => r.status !== 'online');
    const feed = d().tx.slice(-30).sort((a, c) => c.t - a.t).slice(0, 9);
    return K.ph('Today at a glance', `${esc(d().settings.biz)} · ${d().sites.length} sites · live figures update as vouchers sell`, `<a class="btn" href="#/portal">${ic('smartphone')}Open captive portal</a><button class="btn pri" data-a="sell">${ic('plus')}Sell a package</button>`) +
      (off.length ? `<div class="note warn mb">${ic('triangle-alert')}<div><b>${off.map((r) => esc(r.name)).join(', ')}</b> ${off.length > 1 ? 'need' : 'needs'} attention: ${off.map((r) => `${esc(S(r.site).name)} is ${r.status}${r.status === 'offline' ? ' since ' + time(r.since) + (r.note ? ' (' + esc(r.note.split(' (')[0]) + ')' : '') : ' (CPU ' + r.cpu + '%)'}`).join('; ')}. <a href="#/sites">Open sites and routers</a></div></div>` : '') +
      K.kpis([
        { l: 'Revenue today', v: num(rev), u: 'KES', d: delta(rev, rv) },
        { l: 'Packages sold today', v: num(today.length), d: delta(today.length, yest.length) },
        { l: 'Online now', v: num(d().sessions.length), d: `across ${new Set(d().sessions.map((s) => s.site)).size} sites` },
        { l: 'Repeat buyers today', v: pct(rep, todayPh.length, 0), d: `${rep} of ${todayPh.length} numbers` },
        { l: 'SMS credits', v: num(d().sms.credits), d: `≈ ${num(d().sms.credits / 60)} days at current use` },
      ]) +
      `<div class="grid g-2-1"><div class="panel" data-tour="hourly"><header><h3>Revenue by hour<span class="sub">today vs yesterday</span></h3><a class="btn sm ghost" href="#/reports">Full reports ${ic('arrow-right')}</a></header><div class="body">${K.chart({ labels: hours.map((_, h) => K.pad(h)), series: [{ name: 'Yesterday', data: yh, color: 'var(--line-2)' }, { name: 'Today', data: hours }], fmt: (v) => kes(v), every: 2 })}</div></div>
       <div class="panel"><header><h3>Sites today</h3></header><div class="body">${K.hbars(bySite, (v) => kes(v))}</div></div></div>
       <div class="grid g-2-1 mt"><div class="panel"><header><h3>Latest payments</h3><span class="b ok pulse nodot">${ic('activity')} live</span></header><div class="body flush"><ul class="feed">${feed.map((t) => `<li><span class="dot" style="background:${t.status === 'paid' ? 'var(--ok)' : 'var(--bad)'}"></span><div class="txt"><b>${esc(buyerName(t.phone))}</b> ${t.status === 'paid' ? 'bought' : '<span class="bad">payment ' + t.status + '</span> for'} <b>${esc(P(t.pkg).name)}</b> · ${esc(S(t.site).name)}<div class="small faint">${t.ch}${t.ref ? ' · ' + t.ref : ''}${t.offer ? ' · ' + esc(t.offer) : ''}${t.reason ? ' · ' + esc(t.reason) : ''}</div></div><span class="num">${t.amount ? kes(t.amount) : '—'}</span><time>${time(t.t)}</time></li>`).join('')}</ul></div></div>
       <div class="panel"><header><h3>Best sellers today</h3></header><div class="body">${K.hbars(d().packages.map((p) => ({ l: p.name, v: today.filter((t) => t.pkg === p.id).length })).filter((x) => x.v).sort((a, c) => c.v - a.v).slice(0, 6), (v) => v + ' sold')}</div>
       <footer style="justify-content:space-between"><span class="small muted">Offers running now: ${d().offers.filter((o) => o.active && o.type === 'happy').map((o) => esc(o.name)).join(', ') || 'none'}</span><a class="btn sm" href="#/offers">Offers</a></footer></div></div>`;
  };

  /* manual sale (cashier at a café counter / stage agent) */
  act.sell = () => K.formModal({
    title: 'Sell a package', note: 'For counter sales: the buyer is logged in on their phone number and gets the SMS. M-Pesa uses an STK push to the number ' + K.DEMO + '.',
    fields: [
      { k: 'ph', label: 'Buyer phone', req: true, ph: '07XX XXX XXX', type: 'tel' },
      { k: 'pkg', label: 'Package', type: 'select', options: d().packages.map((p) => [p.id, `${p.name} · ${kes(p.price)}`]), value: 'p2' },
      { k: 'site', label: 'Site', type: 'select', options: d().sites.map((s) => [s.id, s.name]), value: d().portal.site },
      { k: 'ch', label: 'Payment', type: 'select', options: [['M-Pesa', 'M-Pesa STK push'], ['Cash', 'Cash at counter'], ['Reseller', 'Reseller float']] },
      { k: 'res', label: 'Reseller (if reseller float)', type: 'select', options: [['', '—'], ...d().resellers.filter((g) => g.active).map((g) => [g.id, g.name])], full: true },
    ],
    save: (v) => {
      if (!okPhone(v.ph)) { K.toast('Enter a valid Kenyan mobile number', 'bad'); return false; }
      if (v.ch === 'Reseller' && !v.res) { K.toast('Choose the reseller', 'bad'); return false; }
      const ph = v.ph.replace(/\s/g, '').replace(/^\+?254/, '0');
      const r = purchase({ ph, pkgId: v.pkg, siteId: v.site, ch: v.ch, reseller: v.res });
      K.toast(`${esc(P(v.pkg).name)} active for ${esc(phone(ph))} until ${time(r.sess.exp)}`); K.refresh();
    },
  });

  /* ====================================================================== */
  /*  CAPTIVE PORTAL                                                         */
  /* ====================================================================== */
  const pst = { step: 'list', pkg: null, ph: '', sess: null, recon: '', pin: '', err: '' };
  const portalScreen = () => {
    const site = S(d().portal.site), pc = d().portal;
    const pk = d().packages.filter((p) => p.visible);
    const head = `<div class="cp-head"><div class="cp-brand"><span>${esc(d().settings.biz.split(' ')[0])}</span><small>${esc(site.ssid)}</small></div><div class="cp-site">${ic('map-pin')}${esc(site.name)}</div></div>`;
    if (pst.step === 'list') return head + `<div class="cp-hero"><h2>${esc(pc.headline)}</h2><p>${esc(pc.sub)}</p></div>
      <div class="cp-pk">${pk.map((p) => { const o = offerFor(p); const pr = priceWith(p, o); const shut = !inWindow(p); return `<button class="cp-p" data-a="cpPick" data-id="${p.id}" ${shut ? 'disabled' : ''}><span class="cp-pn"><b>${esc(p.name)}</b><small>${validity(p)}${p.mb ? ' · ' + (p.mb >= 1024 ? p.mb / 1024 + ' GB' : p.mb + ' MB') : ''} · up to ${p.down} Mbps${p.devices > 1 ? ' · ' + p.devices + ' devices' : ''}</small>${shut ? `<em class="t">On sale from ${p.window[0]}</em>` : o ? `<em>${o.bonus ? '+' + o.bonus + ' min free' : '-' + o.pct + '%'} · ${esc(o.name)}</em>` : p.tag ? `<em class="t">${esc(p.tag)}</em>` : ''}</span><span class="cp-pr">${o && o.pct ? `<s>${p.price}</s>` : ''}<b>${pr}</b><small>KES</small></span></button>`; }).join('')}</div>
      ${pc.showVoucher ? `<div class="cp-alt"><button data-a="cpVoucher">${ic('ticket')}I have a voucher code</button></div>` : ''}
      ${pc.showLoyalty ? `<div class="cp-alt"><button data-a="cpPoints">${ic('award')}Check my points</button></div>` : ''}
      <p class="cp-terms">${esc(pc.terms)}<br>Wi-Fi billing by Pentarch Systems</p>`;
    if (pst.step === 'pay') { const p = P(pst.pkg), o = offerFor(p, Date.now(), pst.ph); return head + `<div class="cp-pay"><button class="cp-back" data-a="cpBack">${ic('chevron-left')}Packages</button>
      <div class="cp-sum"><b>${esc(p.name)}</b><span>${validity(p)}${o && o.bonus ? ' + ' + o.bonus + ' min' : ''}</span><strong>KES ${priceWith(p, o)}</strong></div>
      <label class="cp-lab">M-Pesa number</label><input class="cp-in" id="cpPh" type="tel" inputmode="numeric" placeholder="07XX XXX XXX" value="${esc(pst.ph)}" autocomplete="tel">
      ${pst.err ? `<div class="cp-err">${esc(pst.err)}</div>` : ''}
      <button class="cp-go" data-a="cpPay">Pay KES ${priceWith(p, o)} with M-Pesa</button>
      <p class="cp-note">You will get an M-Pesa prompt on this number. Enter your PIN to connect. ${K.DEMO}</p></div>`; }
    if (pst.step === 'stk') { const p = P(pst.pkg), o = offerFor(p, Date.now(), pst.ph); return head + `<div class="cp-wait"><div class="cp-spin"></div><b>Check your phone</b><p>Enter your M-Pesa PIN on the prompt sent to ${esc(phone(pst.ph))}.</p></div>
      <div class="stk"><div class="stk-box"><div class="stk-t">M-PESA ${K.DEMO}</div><p>Do you want to pay KES ${priceWith(p, o)} to ${esc(d().settings.legal.toUpperCase())} Till ${esc(d().settings.till)}? Enter M-PESA PIN</p><input id="stkPin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" value=""><div class="stk-b"><button data-a="cpCancel">Cancel</button><button data-a="cpPin">OK</button></div></div></div>`; }
    if (pst.step === 'proc') return head + `<div class="cp-wait"><div class="cp-spin"></div><b>Confirming payment</b><p>Waiting for M-Pesa confirmation…</p></div>`;
    if (pst.step === 'done') { const s = d().sessions.find((x) => x.id === pst.sess); const p = P(pst.pkg); return head + `<div class="cp-done"><div class="cp-ok">${ic('wifi')}</div><h2>You're online</h2><p>${esc(p.name)} · auto-login on this device</p>
      <div class="cp-clock"><small>Time left</small><b data-portal-left="${pst.sess}">${s ? mmss((s.exp - Date.now()) / 1000) : '0:00'}</b><small>until ${s ? time(s.exp) + (s.exp - Date.now() > 20 * H ? ' ' + dshort(s.exp) : '') : '—'}</small></div>
      <div class="cp-code"><small>Reconnect code (also sent by SMS)</small><b class="mono">${esc(pst.recon)}</b></div>
      ${d().loyalty.enabled ? `<p class="cp-note">${ic('award')} You now have <b>${(buyers()[pst.ph] || { points: 0 }).points}</b> points.</p>` : ''}
      <button class="cp-go ghost" data-a="cpReset">Buy for another device</button></div>`; }
    if (pst.step === 'voucher') return head + `<div class="cp-pay"><button class="cp-back" data-a="cpBack">${ic('chevron-left')}Packages</button><h3 class="cp-h3">Enter voucher code</h3>
      <input class="cp-in mono" id="cpV" placeholder="e.g. K7QM2P" maxlength="8" style="text-transform:uppercase;letter-spacing:.18em;text-align:center">
      <label class="cp-lab">Phone number (for expiry SMS, optional)</label><input class="cp-in" id="cpVph" type="tel" placeholder="07XX XXX XXX" value="${okPhone(pst.ph) ? esc(pst.ph) : ''}">
      ${pst.err ? `<div class="cp-err">${esc(pst.err)}</div>` : ''}<button class="cp-go" data-a="cpRedeem">Connect</button>
      <p class="cp-note">Tip: unused codes are listed under Vouchers in the admin.</p></div>`;
    if (pst.step === 'points') { const b = buyers()[pst.ph]; return head + `<div class="cp-pay"><button class="cp-back" data-a="cpBack">${ic('chevron-left')}Packages</button><h3 class="cp-h3">Loyalty points</h3>
      <input class="cp-in" id="cpPPh" type="tel" placeholder="07XX XXX XXX" value="${esc(pst.ph)}"><button class="cp-go ghost" data-a="cpCheck">Check points</button><button class="cp-back" style="color:#56534a;align-self:center" data-a="cpDemoBuyer">Demo: use a regular buyer's number</button>
      ${pst.ph ? (b ? `<div class="cp-sum"><b>${b.points} points</b><span>${b.n} purchases · 1 point per KES ${d().loyalty.per}</span></div>${d().loyalty.rewards.map((rw) => `<button class="cp-p" data-a="cpRedeemPts" data-id="${rw.id}" ${b.points < rw.pts ? 'disabled' : ''}><span class="cp-pn"><b>${esc(P(rw.pkg).name)} free</b><small>${rw.pts} points</small></span><span class="cp-pr"><b>${b.points >= rw.pts ? 'Redeem' : 'Need ' + (rw.pts - b.points)}</b></span></button>`).join('')}` : `<div class="cp-err">No purchases found for ${esc(phone(pst.ph))}.</div>`) : ''}</div>`; }
    return '';
  };
  const portal = () => {
    const pc = d().portal; const recent = d().tx.filter((t) => t.site === pc.site).slice(-12).sort((a, b) => b.t - a.t).slice(0, 6);
    return K.ph('Captive portal', 'This is what a customer sees after joining your Wi-Fi. Try a purchase: it runs the full flow, from M-Pesa prompt to auto-login, SMS and the live session.', `<button class="btn" data-a="portalFull">${ic('maximize')}Full-screen preview</button><button class="btn" data-a="portalLink">${ic('link')}Login page link</button>`) +
      `<div class="grid g-1-2 portal-wrap"><div><div class="phone" data-tour="portal"><div class="notch"></div><div class="status"><span>${time(Date.now())}</span><span>${ic('wifi')} ${ic('signal')}</span></div><div class="screen cp" id="cpScreen">${portalScreen()}</div></div></div>
      <div class="stack"><div class="panel"><header><h3>Portal design</h3><span class="small faint">changes show on the phone straight away</span></header><div class="body" id="portalForm">${K.fields([
        { k: 'site', label: 'Preview site', type: 'select', options: d().sites.map((s) => [s.id, `${s.name} (${s.ssid})`]), value: pc.site },
        { k: 'headline', label: 'Headline', value: pc.headline },
        { k: 'sub', label: 'Sub-line', value: pc.sub, full: true },
        { k: 'terms', label: 'Terms line', value: pc.terms, full: true },
        { k: 'showVoucher', label: 'Show voucher login', type: 'check', value: pc.showVoucher },
        { k: 'showLoyalty', label: 'Show loyalty points', type: 'check', value: pc.showLoyalty },
      ])}</div><footer><span class="small muted" style="margin-right:auto">Packages shown: ${d().packages.filter((p) => p.visible).length} of ${d().packages.length} · <a href="#/packages">edit packages</a></span><button class="btn pri sm" data-a="portalSave">${ic('check')}Save portal</button></footer></div>
      <div class="panel"><header><h3>M-Pesa callbacks ${K.DEMO}</h3><span class="sub">Daraja STK push results for this site</span></header><div class="body flush">${(d().daraja || []).length ? `<ul class="feed">${d().daraja.slice(0, 5).map((x) => `<li><span class="dot" style="background:${x.code === 0 ? 'var(--ok)' : 'var(--bad)'}"></span><div class="txt mono small">ResultCode ${x.code} · ${esc(x.desc)}<div class="faint">${esc(x.ref || x.checkout)} · ${esc(phone(x.ph))} · KES ${x.amount}</div></div><time>${time(x.t)}</time></li>`).join('')}</ul>` : '<div class="empty"><b>No callbacks yet</b>Buy a package on the phone to see the STK push result here.</div>'}</div></div>
      <div class="panel"><header><h3>Recent at ${esc(S(pc.site).name)}</h3></header><div class="body flush"><ul class="feed">${recent.map((t) => `<li><span class="dot"></span><div class="txt">${esc(buyerName(t.phone))} · ${esc(P(t.pkg).name)}<div class="small faint">${t.ch}${t.ref ? ' · ' + t.ref : ''}</div></div><span class="num ${t.status === 'paid' ? '' : 'bad'}">${t.status !== 'paid' ? t.status : t.amount ? kes(t.amount) : 'voucher'}</span><time>${time(t.t)}</time></li>`).join('') || '<li class="muted">No sales yet.</li>'}</ul></div></div></div></div>`;
  };
  act.portalFull = () => { const o = document.createElement('div'); o.className = 'cp-full'; o.innerHTML = `<button class="cp-x" aria-label="Close preview">${ic('x')}</button><div class="cp-frame"><div class="screen cp" id="cpScreen">${portalScreen()}</div></div>`; const old = $('#cpScreen'); if (old) old.id = 'cpScreenHidden'; document.body.appendChild(o); o.querySelector('.cp-x').onclick = () => { o.remove(); const h = $('#cpScreenHidden'); if (h) h.id = 'cpScreen'; K.refresh(); }; };
  const cp = () => { const el = $('#cpScreen'); if (el) { el.innerHTML = portalScreen(); el.scrollTop = 0; } };
  act.cpPick = (el) => { pst.pkg = el.dataset.id; pst.step = 'pay'; pst.err = ''; cp(); setTimeout(() => $('#cpPh') && $('#cpPh').focus(), 30); };
  act.cpBack = () => { pst.step = 'list'; pst.err = ''; cp(); };
  act.cpReset = () => { pst.step = 'list'; pst.sess = null; cp(); };
  act.cpVoucher = () => { pst.step = 'voucher'; pst.err = ''; cp(); };
  act.cpPoints = () => { pst.step = 'points'; pst.err = ''; cp(); };
  act.cpCheck = () => { const raw = ($('#cpPPh').value || '').trim(); const v = raw.replace(/\s/g, ''); if (!okPhone(raw) && !okPhone(v)) { K.toast('Enter a valid number', 'bad'); return; } const hit = Object.keys(buyers()).find((p) => p.replace(/\s/g, '') === v.replace(/^\+?254/, '0')); pst.ph = hit || v.replace(/^\+?254/, '0'); cp(); };
  act.cpDemoBuyer = () => { const b = Object.values(buyers()).sort((a, c) => c.points - a.points)[0]; if (b) { pst.ph = b.phone; cp(); } };
  act.cpPay = () => {
    const v = ($('#cpPh').value || '').replace(/\s/g, '');
    if (!okPhone(v)) { pst.err = 'Enter a Safaricom or Airtel number, e.g. 0700 000 678'; pst.ph = v; cp(); return; }
    pst.ph = v.replace(/^\+?254/, '0'); pst.err = ''; pst.step = 'stk'; pst.checkout = 'ws_CO_' + Date.now().toString().slice(-10); cp();
    setTimeout(() => $('#stkPin') && $('#stkPin').focus(), 60);
  };
  act.cpCancel = () => { d().daraja.unshift({ t: Date.now(), code: 1032, desc: 'Request cancelled by user', checkout: pst.checkout, ph: pst.ph, amount: priceWith(P(pst.pkg), offerFor(P(pst.pkg))) }); d().tx.push({ id: uid('t'), t: Date.now(), phone: pst.ph, pkg: pst.pkg, site: d().portal.site, amount: P(pst.pkg).price, ch: 'M-Pesa', ref: '', reseller: '', offer: '', status: 'cancelled', reason: 'Request cancelled by user (1032)' }); save(); pst.step = 'pay'; pst.err = 'Payment cancelled. Try again when ready.'; $('.cp-full') ? cp() : K.refresh(); };
  act.cpPin = () => {
    const pin = ($('#stkPin').value || '');
    if (!/^\d{4}$/.test(pin)) { $('#stkPin').style.outline = '2px solid #b9372c'; return; }
    pst.step = 'proc'; cp();
    setTimeout(() => {
      const r = purchase({ ph: pst.ph, pkgId: pst.pkg, siteId: d().portal.site, ch: 'M-Pesa' });
      d().daraja.unshift({ t: Date.now(), code: 0, desc: 'The service request is processed successfully.', ref: r.t.ref, checkout: pst.checkout, ph: pst.ph, amount: r.t.amount }); save();
      pst.sess = r.sess.id; pst.recon = r.recon; pst.step = 'done'; $('.cp-full') ? cp() : K.refresh();
    }, 1400);
  };
  act.cpRedeem = () => {
    const c = ($('#cpV').value || '').trim().toUpperCase(); const ph = ($('#cpVph').value || '').replace(/\s/g, '');
    const v = d().vouchers.find((x) => x.code === c);
    if (!v) { pst.err = 'That code was not found. Check the letters and try again.'; cp(); return; }
    if (v.status !== 'unused') { pst.err = v.status === 'void' ? 'This voucher was cancelled by the operator.' : 'This voucher has already been used.'; cp(); return; }
    if (ph && !okPhone(ph)) { pst.err = 'Phone number looks wrong. Leave it blank or fix it.'; cp(); return; }
    const who = ph ? ph.replace(/^\+?254/, '0') : 'V-' + c;
    v.status = 'used'; v.usedAt = Date.now(); v.usedBy = who;
    const b = d().batches.find((x) => x.id === v.batch);
    const r = purchase({ ph: who, pkgId: v.pkg, siteId: d().portal.site, ch: 'Voucher', reseller: b ? b.reseller : '', voucher: c });
    if (ph && d().sms.auto.voucher) sendSMS(who, 'Voucher', { code: c, package: P(v.pkg).name });
    pst.ph = who; pst.pkg = v.pkg; pst.sess = r.sess.id; pst.recon = c; pst.step = 'done'; pst.err = ''; $('.cp-full') ? cp() : K.refresh();
  };
  act.cpRedeemPts = (el) => {
    const rw = d().loyalty.rewards.find((x) => x.id === el.dataset.id); const b = buyers()[pst.ph];
    if (!b || b.points < rw.pts) return;
    d().loyalty.redeemed.push({ id: uid('lr'), t: Date.now(), phone: pst.ph, pts: rw.pts, pkg: rw.pkg }); memo = null;
    const sess = startSession(pst.ph, rw.pkg, d().portal.site, '', P(rw.pkg).mins);
    K.log(`${phone(pst.ph)} redeemed ${rw.pts} points for ${P(rw.pkg).name}`); save();
    pst.pkg = rw.pkg; pst.sess = sess.id; pst.recon = code6(); pst.step = 'done'; $('.cp-full') ? cp() : K.refresh(); K.toast('Points redeemed: ' + esc(P(rw.pkg).name) + ' started');
  };
  act.portalSave = () => { const v = K.read($('#portalForm')); Object.assign(d().portal, v); save(); K.toast('Portal saved and published to ' + d().sites.length + ' routers ' + K.DEMO); K.refresh(); };
  document.addEventListener('change', (e) => { if (e.target.closest('#portalForm')) { const v = K.read($('#portalForm')); Object.assign(d().portal, v); save(); pst.step = pst.step === 'done' ? 'done' : 'list'; cp(); } });
  act.portalLink = () => { const s = S(d().portal.site); K.modal({ title: 'Login page link', body: `<p class="muted" style="margin-top:0">Routers redirect new devices here. Print the QR on table tents and stage posters so people can open the portal directly.</p><div class="row" style="align-items:flex-start;gap:18px"><div class="qrbox">${qr('http://wifi.zurinet.co.ke/login?site=' + s.id, 4)}</div><div class="stack" style="gap:8px;flex:1;min-width:200px"><div class="code">http://wifi.zurinet.co.ke/login?site=${s.id}</div><span class="small faint">Hotspot DNS name set on ${esc(s.name)} routers. Walled garden allows M-Pesa and this page before login.</span><button class="btn sm" data-a="copy" data-v="http://wifi.zurinet.co.ke/login?site=${s.id}">${ic('copy')}Copy link</button></div></div>` }); };
  act.copy = (el) => { (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.v) : Promise.reject()).then(() => K.toast('Copied'), () => K.toast('Copied')); };
  const qr = (txt, cell = 3) => { try { const q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: cell, margin: 1, scalable: true }); } catch (e) { return ''; } };

  /* ====================================================================== */
  /*  SESSIONS                                                               */
  /* ====================================================================== */
  const sessions = () => {
    const ss = d().sessions;
    return K.ph('Live sessions', 'Everyone connected right now. Kick a device to free the slot or stop abuse; their remaining time is kept unless you end the package.', `<button class="btn" data-a="sessCsv">${ic('download')}CSV</button>`) +
      K.kpis([{ l: 'Online now', v: num(ss.length) }, { l: 'Data used (sessions)', v: num(sum(ss, (s) => s.mb) / 1024, 1), u: 'GB' }, { l: 'Ending in 10 min', v: num(ss.filter((s) => s.exp - Date.now() < 10 * M).length) }, ...d().sites.slice(0, 3).map((s) => ({ l: s.name, v: num(ss.filter((x) => x.site === s.id).length), u: 'online' }))]) +
      K.table('sessions', {
        rows: () => d().sessions, ph: 'Search phone, MAC, IP or device', sort: 'exp', dir: 1,
        filters: [{ k: 'site', label: 'Site', options: d().sites.map((s) => [s.id, s.name]) }, { k: 'pkg', label: 'Package', options: d().packages.map((p) => [p.id, p.name]) }],
        search: (s) => [s.phone, buyerName(s.phone), s.mac, s.ip, s.dev, S(s.site).name, P(s.pkg).name].join(' '),
        cols: [
          { k: 'phone', label: 'User', lead: true, html: (s) => `<div class="who"><span class="av-s">${esc(K.initials(buyerName(s.phone)).replace(/\d/g, '') || '#')}</span><div><b>${esc(buyerName(s.phone))}</b><small class="mono">${esc(s.mac)}</small></div></div>`, val: (s) => buyerName(s.phone) },
          { k: 'site', label: 'Site', html: (s) => esc(S(s.site).name), val: (s) => S(s.site).name },
          { k: 'pkg', label: 'Package', html: (s) => `${esc(P(s.pkg).name)} <span class="tag mono">${rate(P(s.pkg))}</span>`, val: (s) => P(s.pkg).price },
          { k: 'ip', label: 'IP / device', html: (s) => `<span class="mono small">${esc(s.ip)}</span><div class="tiny faint">${esc(s.dev)}</div>` },
          { k: 'mb', label: 'Data', r: true, html: (s) => `<span class="num">${s.mb >= 1024 ? (s.mb / 1024).toFixed(2) + ' GB' : Math.round(s.mb) + ' MB'}</span>` },
          { k: 'exp', label: 'Time left', r: true, html: (s) => `<span class="num ${s.exp - Date.now() < 10 * M ? 'warn' : ''}" data-left="${s.id}">${mmss((s.exp - Date.now()) / 1000)}</span>` },
          { k: 'x', label: '', sort: false, cls: 'acts', html: (s) => `<button class="btn xs" data-a="sessExtend" data-id="${s.id}" title="Add time">${ic('plus')}Time</button><button class="btn xs danger" data-a="kick" data-id="${s.id}">${ic('power')}Kick</button>` },
        ],
      });
  };
  act.kick = async (el) => {
    const s = d().sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    const m = K.modal({ title: 'Disconnect ' + esc(buyerName(s.phone)) + '?', size: 'narrow', body: `<p class="muted" style="margin-top:0">Sends a hotspot <span class="mono">/ip hotspot active remove</span> to ${esc(S(s.site).name)} ${K.DEMO}.</p><label class="chk"><input type="radio" name="k" value="kick" checked> Kick only — they can log in again with their remaining time</label><label class="chk" style="margin-top:8px"><input type="radio" name="k" value="end"> End the package and block the MAC for 1 hour</label>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn danger" data-ok>${ic('power')}Disconnect</button>`,
      onMount: (m, close) => { m.querySelector('[data-ok]').onclick = () => { const end = m.querySelector('input[value=end]').checked; d().sessions = d().sessions.filter((x) => x.id !== s.id); if (!end) { d().paused = d().paused || []; d().paused.push(s); } K.log(`${end ? 'Ended' : 'Kicked'} ${phone(s.phone)} at ${S(s.site).name}`, 'warn'); save(); close(); K.toast(end ? 'Package ended and MAC blocked for 1 hour' : 'Device disconnected; time left kept for re-login'); K.refresh(); }; } });
  };
  act.sessExtend = (el) => { const s = d().sessions.find((x) => x.id === el.dataset.id); K.formModal({ title: 'Add time for ' + esc(buyerName(s.phone)), fields: [{ k: 'm', label: 'Minutes to add', type: 'number', value: 30, min: 5, req: true }, { k: 'why', label: 'Reason', type: 'select', options: ['Compensation for outage', 'Goodwill', 'Payment confirmed manually'] }], save: (v) => { s.exp += v.m * M; s.warned = false; K.log(`Added ${v.m} min to ${phone(s.phone)} (${v.why})`); save(); K.toast(`Added ${v.m} minutes`); K.refresh(); } }); };
  act.sessCsv = () => K.csv('live-sessions.csv', d().sessions, [{ label: 'Phone', k: 'phone' }, { label: 'Site', v: (s) => S(s.site).name }, { label: 'Package', v: (s) => P(s.pkg).name }, { label: 'Rate limit', v: (s) => rate(P(s.pkg)) }, { label: 'MAC', k: 'mac' }, { label: 'IP', k: 'ip' }, { label: 'Data MB', v: (s) => Math.round(s.mb) }, { label: 'Started', v: (s) => new Date(s.start).toISOString() }, { label: 'Expires', v: (s) => new Date(s.exp).toISOString() }]);

  /* ====================================================================== */
  /*  PACKAGES                                                               */
  /* ====================================================================== */
  const packages = () => {
    const tx30 = paid().filter((t) => t.t > Date.now() - 30 * D);
    return K.ph('Packages', 'Prices, validity and speed per package. Speeds are pushed to MikroTik as a RADIUS rate limit, so each buyer gets exactly what they paid for.', `<button class="btn pri" data-a="pkgEdit">${ic('plus')}New package</button>`) +
      K.table('packages', {
        rows: () => d().packages, search: ['name', 'tag'], per: 20,
        cols: [
          { k: 'name', label: 'Package', lead: true, html: (p) => `<b>${esc(p.name)}</b> ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}` },
          { k: 'price', label: 'Price', r: true, html: (p) => `<span class="num">${kes(p.price)}</span>` },
          { k: 'mins', label: 'Validity', html: (p) => validity(p) },
          { k: 'mb', label: 'Data cap', html: (p) => (p.mb ? (p.mb >= 1024 ? p.mb / 1024 + ' GB' : p.mb + ' MB') : 'Unlimited') },
          { k: 'down', label: 'Rate limit', html: (p) => `<span class="mono">${rate(p)}</span>` },
          { k: 'devices', label: 'Devices', r: true },
          { k: 'sold', label: 'Sold (30 days)', r: true, val: (p) => tx30.filter((t) => t.pkg === p.id).length, html: (p) => `<span class="num">${num(tx30.filter((t) => t.pkg === p.id).length)}</span>` },
          { k: 'rev', label: 'Revenue (30 days)', r: true, val: (p) => sum(tx30.filter((t) => t.pkg === p.id), (t) => t.amount), html: (p) => `<span class="num">${kes(sum(tx30.filter((t) => t.pkg === p.id), (t) => t.amount))}</span>` },
          { k: 'visible', label: 'On portal', html: (p) => `<label class="switch" title="Show on portal"><input type="checkbox" data-ch="pkgVis" data-id="${p.id}" ${p.visible ? 'checked' : ''}><i></i></label>` },
          { k: 'x', label: '', sort: false, cls: 'acts', html: (p) => `<button class="btn xs" data-a="pkgEdit" data-id="${p.id}">${ic('pencil')}Edit</button>` },
        ],
      });
  };
  act.pkgVis = (el) => { const p = P(el.dataset.id); p.visible = el.checked; save(); K.toast(`${esc(p.name)} ${p.visible ? 'shown on' : 'hidden from'} the portal`); };
  act.pkgEdit = (el) => {
    const p = d().packages.find((x) => x.id === el.dataset.id) || { name: '', price: 20, mins: 120, mb: 0, down: 3, up: 1, devices: 1, visible: true, tag: '' };
    K.formModal({
      title: p.id ? 'Edit ' + esc(p.name) : 'New package',
      fields: [{ k: 'name', label: 'Name on portal', value: p.name, req: true, full: true }, { k: 'price', label: 'Price (KES)', type: 'number', value: p.price, min: 1, req: true }, { k: 'mins', label: 'Validity (minutes)', type: 'number', value: p.mins, min: 5, req: true, hint: '1 day = 1440 · 1 week = 10080' }, { k: 'down', label: 'Download (Mbps)', type: 'number', value: p.down, min: 1, req: true }, { k: 'up', label: 'Upload (Mbps)', type: 'number', value: p.up, min: 1, req: true }, { k: 'mb', label: 'Data cap (MB, 0 = unlimited)', type: 'number', value: p.mb, min: 0 }, { k: 'devices', label: 'Devices per purchase', type: 'number', value: p.devices, min: 1, max: 5 }, { k: 'tag', label: 'Badge (optional)', value: p.tag, ph: 'Popular, Best value…' }, { k: 'visible', label: 'Show on captive portal', type: 'check', value: p.visible }],
      save: (v) => { if (p.id) Object.assign(p, v); else d().packages.push(Object.assign({ id: uid('p') }, v)); save(); K.toast('Package saved · rate limit ' + v.down + 'M/' + v.up + 'M synced to routers ' + K.DEMO); K.refresh(); },
      del: p.id ? () => { if (d().sessions.some((s) => s.pkg === p.id)) { K.toast('People are online on this package. Hide it from the portal instead.', 'warn', 4500); return; } d().packages = d().packages.filter((x) => x.id !== p.id); save(); K.toast('Package deleted'); K.refresh(); } : null,
    });
  };

  /* ====================================================================== */
  /*  VOUCHERS                                                               */
  /* ====================================================================== */
  const vouchers = () => {
    const v = d().vouchers; const tab = K.tabv.v || 'batches';
    return K.ph('Vouchers', 'Pre-paid codes for cash sales, resellers and places without M-Pesa on the counter. Print them as cards with a QR code that opens the portal.', `<button class="btn pri" data-a="batchNew">${ic('plus')}Generate batch</button>`) +
      K.kpis([{ l: 'Unused', v: num(v.filter((x) => x.status === 'unused').length) }, { l: 'Used (all time)', v: num(v.filter((x) => x.status === 'used').length) }, { l: 'Value in circulation', v: num(sum(v.filter((x) => x.status === 'unused'), (x) => P(x.pkg).price)), u: 'KES' }, { l: 'Batches', v: d().batches.length }]) +
      K.tabs('v', [['batches', 'Batches', d().batches.length], ['codes', 'All codes', v.length]], tab) +
      (tab === 'batches' ? K.table('batches', {
        rows: () => d().batches.slice().reverse(), search: (b) => b.name + ' ' + P(b.pkg).name + ' ' + (R(b.reseller) ? R(b.reseller).name : ''),
        cols: [
          { k: 'name', label: 'Batch', lead: true, html: (b) => `<b>${esc(b.name)}</b><div class="tiny faint">${date(b.t)}</div>` },
          { k: 'pkg', label: 'Package', html: (b) => `${esc(P(b.pkg).name)} · ${kes(P(b.pkg).price)}` },
          { k: 'site', label: 'Site', html: (b) => esc(b.site ? S(b.site).name : 'All sites') },
          { k: 'reseller', label: 'Reseller', html: (b) => esc(R(b.reseller) ? R(b.reseller).name : '—') },
          { k: 'u', label: 'Used', r: true, sort: false, html: (b) => { const all = d().vouchers.filter((x) => x.batch === b.id); const u = all.filter((x) => x.status === 'used').length; return `<span class="num">${u}/${all.length}</span><div class="meter" style="width:80px;margin-left:auto;margin-top:4px"><i style="width:${(u / (all.length || 1)) * 100}%"></i></div>`; } },
          { k: 'x', label: '', sort: false, cls: 'acts', html: (b) => `<button class="btn xs" data-a="batchPrint" data-id="${b.id}">${ic('printer')}Print cards</button><button class="btn xs" data-a="batchCsv" data-id="${b.id}">${ic('download')}CSV</button><button class="btn xs danger" data-a="batchVoid" data-id="${b.id}" title="Void unused codes">${ic('ban')}</button>` },
        ],
      }) : K.table('codes', {
        rows: () => d().vouchers, search: (x) => x.code + ' ' + x.usedBy + ' ' + P(x.pkg).name, ph: 'Search a code or phone', per: 15,
        filters: [{ k: 'status', label: 'Status', options: [['unused', 'Unused'], ['used', 'Used'], ['void', 'Void']] }, { k: 'batch', label: 'Batch', options: d().batches.map((b) => [b.id, b.name]) }],
        cols: [
          { k: 'code', label: 'Code', lead: true, html: (x) => `<b class="mono" style="letter-spacing:.1em">${esc(x.code)}</b>` },
          { k: 'pkg', label: 'Package', html: (x) => esc(P(x.pkg).name) },
          { k: 'batch', label: 'Batch', html: (x) => esc((d().batches.find((b) => b.id === x.batch) || {}).name || '—') },
          { k: 'status', label: 'Status', html: (x) => K.badge(x.status === 'unused' ? 'Unused' : x.status === 'used' ? 'Used' : 'Void', x.status === 'unused' ? 'info' : x.status === 'used' ? 'ok' : 'bad') },
          { k: 'usedAt', label: 'Used', html: (x) => (x.usedAt ? `${when(x.usedAt)}<div class="tiny faint">${esc(phone(x.usedBy))}</div>` : '—') },
          { k: 'x', label: '', sort: false, cls: 'acts', html: (x) => (x.status === 'unused' ? `<button class="btn xs danger" data-a="vVoid" data-id="${x.code}">${ic('ban')}Void</button>` : '') },
        ],
      }));
  };
  act.batchNew = () => K.formModal({
    title: 'Generate voucher batch',
    fields: [{ k: 'name', label: 'Batch name', value: 'Batch ' + dshort(Date.now()), req: true, full: true }, { k: 'pkg', label: 'Package', type: 'select', options: d().packages.map((p) => [p.id, `${p.name} · ${kes(p.price)}`]), value: 'p2' }, { k: 'qty', label: 'Number of codes', type: 'number', value: 40, min: 1, max: 500, req: true }, { k: 'site', label: 'Valid at', type: 'select', options: [['', 'All sites'], ...d().sites.map((s) => [s.id, s.name])] }, { k: 'reseller', label: 'Issue to reseller', type: 'select', options: [['', 'No reseller (counter stock)'], ...d().resellers.filter((g) => g.active).map((g) => [g.id, g.name])] }, { k: 'prefix', label: 'Code prefix (optional)', value: '', ph: 'e.g. JU', hint: 'Up to 2 letters; codes stay 6 characters + prefix' }],
    save: (v) => {
      if (v.qty > 500 || v.qty < 1) { K.toast('Between 1 and 500 codes per batch', 'bad'); return false; }
      const b = { id: uid('b'), name: v.name, pkg: v.pkg, site: v.site, reseller: v.reseller, qty: v.qty, t: Date.now(), prefix: (v.prefix || '').toUpperCase().slice(0, 2) };
      d().batches.push(b); const have = new Set(d().vouchers.map((x) => x.code));
      for (let i = 0; i < v.qty; i++) { let c; do { c = b.prefix + code6(); } while (have.has(c)); have.add(c); d().vouchers.push({ code: c, batch: b.id, pkg: v.pkg, site: v.site, status: 'unused', t: b.t, usedAt: 0, usedBy: '' }); }
      if (b.reseller) { const g = R(b.reseller); g.float = (g.float || 0) + v.qty * P(v.pkg).price; }
      K.log(`Generated ${v.qty} × ${P(v.pkg).name} vouchers (${v.name})`); save(); K.tabv.v = 'batches'; K.refresh();
      K.toast(`${v.qty} codes ready`); setTimeout(() => act.batchPrint({ dataset: { id: b.id } }), 300);
    },
  });
  act.batchPrint = (el) => {
    const b = d().batches.find((x) => x.id === el.dataset.id);
    const codes = d().vouchers.filter((x) => x.batch === b.id && x.status === 'unused');
    if (!codes.length) { K.toast('No unused codes left in this batch', 'warn'); return; }
    K.modal({ title: 'Print ' + esc(b.name), size: 'narrow', body: `<p class="muted" style="margin-top:0">${codes.length} unused codes · ${esc(P(b.pkg).name)}</p><div class="list-sel" style="border:1px solid var(--line);border-radius:var(--r)"><a href="#" data-lay="a4">${ic('grid-3x3')} <b>A4 sheet · 40 per page</b><div class="small muted">4 × 10 slips with QR, for a guillotine. ${Math.ceil(codes.length / 40)} page${codes.length > 40 ? 's' : ''}.</div></a><a href="#" data-lay="cards">${ic('ticket')} <b>Large cards · 12 per page</b><div class="small muted">Counter and table cards with instructions.</div></a></div>`,
      onMount: (m, close) => m.addEventListener('click', (e) => { const a = e.target.closest('[data-lay]'); if (!a) return; e.preventDefault(); close(); printVouchers(b, codes, a.dataset.lay); }) });
  };
  const printVouchers = (b, codes, lay) => {
    const p = P(b.pkg); const s = b.site ? S(b.site) : null; const biz = d().settings.biz; const url = (c) => 'http://wifi.zurinet.co.ke/login?code=' + c;
    if (lay === 'a4') {
      const pages = []; for (let i = 0; i < codes.length; i += 40) pages.push(codes.slice(i, i + 40));
      K.print(b.name + ' · A4 voucher sheet', pages.map((pg, pi) => `<section class="sheet"><div class="sh-h"><b>${esc(biz)} · ${esc(b.name)}</b><span>${esc(p.name)} · KES ${p.price} · page ${pi + 1} of ${pages.length} · ${pg.length} codes</span></div><div class="g40">${pg.map((v) => `<div class="s"><div class="q">${qr(url(v.code), 2)}</div><div class="t"><div class="r1"><b>${esc(biz.split(' ')[0])}</b><b>KES ${p.price}</b></div><div class="c">${esc(v.code)}</div><div class="r3">${esc(p.name)} · ${validity(p)}</div><div class="r3">${esc(s ? s.ssid : 'any ' + biz.split(' ')[0] + ' Wi-Fi')}</div></div></div>`).join('')}</div></section>`).join(''),
        '@page{size:A4;margin:8mm}body{margin:0}.foot{display:none}.sheet{width:194mm;page-break-after:always}.sheet:last-child{page-break-after:auto}.sh-h{display:flex;justify-content:space-between;font-size:8pt;color:#56534a;margin-bottom:2mm}.g40{display:grid;grid-template-columns:repeat(4,48.5mm);grid-auto-rows:27.4mm}.s{border:0.2mm dashed #a8a49a;display:flex;gap:1.6mm;align-items:center;padding:1.4mm 1.8mm;overflow:hidden}.q svg{width:17mm;height:17mm;display:block}.t{min-width:0;flex:1}.r1{display:flex;justify-content:space-between;font-size:6.5pt}.c{font-family:"IBM Plex Mono",monospace;font-size:11.5pt;font-weight:600;letter-spacing:.08em;margin:.6mm 0}.r3{font-size:5.8pt;color:#56534a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}');
      return;
    }
    K.print(b.name + ' vouchers', `<h1>${esc(biz)} · ${esc(b.name)}</h1><p style="margin:0 0 10px;color:#56534a">${codes.length} unused codes · ${esc(p.name)} · KES ${p.price} · cut along the lines</p><div class="vg">${codes.map((v) => `<div class="vc"><div class="vh"><b>${esc(biz)}</b><span>KES ${p.price}</span></div><div class="vp">${esc(p.name)} · ${validity(p)} · ${p.down} Mbps</div><div class="vb"><div class="vq">${qr(url(v.code), 2)}</div><div><small>Voucher code</small><div class="vcode">${esc(v.code)}</div><small>Join <b>${esc(s ? s.ssid : 'any ZuriNet Wi-Fi')}</b>, then enter the code or scan.</small></div></div><div class="vf">Help ${esc(d().settings.support)} · valid 60 days from ${dshort(b.t)}</div></div>`).join('')}</div>`,
      '.vg{display:grid;grid-template-columns:repeat(3,1fr);gap:0}.vc{border:1px dashed #b9b5aa;padding:10px 12px;page-break-inside:avoid}.vh{display:flex;justify-content:space-between;font-size:12px}.vh span{font-weight:700}.vp{font-size:10.5px;color:#56534a;margin:2px 0 6px}.vb{display:flex;gap:10px;align-items:center}.vq svg{width:64px;height:64px}.vcode{font-family:"IBM Plex Mono",monospace;font-size:20px;font-weight:600;letter-spacing:.14em;margin:2px 0}.vb small{font-size:9.5px;color:#56534a;display:block}.vf{font-size:9px;color:#87837a;margin-top:6px;border-top:1px solid #eee;padding-top:4px}');
  };
  act.batchCsv = (el) => { const b = d().batches.find((x) => x.id === el.dataset.id); K.csv(b.name.replace(/\W+/g, '-').toLowerCase() + '.csv', d().vouchers.filter((x) => x.batch === b.id), [{ label: 'Code', k: 'code' }, { label: 'Package', v: (x) => P(x.pkg).name }, { label: 'Price KES', v: (x) => P(x.pkg).price }, { label: 'Status', k: 'status' }, { label: 'Used by', k: 'usedBy' }, { label: 'Used at', v: (x) => (x.usedAt ? new Date(x.usedAt).toISOString() : '') }]); };
  act.batchVoid = async (el) => { const b = d().batches.find((x) => x.id === el.dataset.id); const u = d().vouchers.filter((x) => x.batch === b.id && x.status === 'unused'); if (!u.length) { K.toast('No unused codes to void', 'warn'); return; } if (await K.confirm('Void ' + u.length + ' unused codes?', 'Use this if cards were lost or stolen. Used codes are not affected.', 'Void codes', true)) { u.forEach((x) => (x.status = 'void')); K.log(`Voided ${u.length} codes in ${b.name}`, 'warn'); save(); K.refresh(); K.toast(u.length + ' codes voided'); } };
  act.vVoid = (el) => { const v = d().vouchers.find((x) => x.code === el.dataset.id); v.status = 'void'; save(); K.retable('codes'); K.toast('Code ' + v.code + ' voided'); };

  /* ====================================================================== */
  /*  BUYERS                                                                 */
  /* ====================================================================== */
  const customers = () => {
    const b = Object.values(buyers()); const t30 = Date.now() - 30 * D;
    const rep = b.filter((x) => x.n >= 3).length;
    const lapsed = b.filter((x) => x.n >= 3 && x.last < Date.now() - 3 * D).length;
    return K.ph('Buyers', 'Every phone number that has paid for Wi-Fi. No sign-up needed: the number is the account, and points build up automatically.', `<button class="btn" data-a="buyCsv">${ic('download')}CSV</button><button class="btn" data-a="winback">${ic('send')}Win back lapsed (${lapsed})</button>`) +
      K.kpis([{ l: 'Buyers (30 days)', v: num(b.filter((x) => x.last > t30).length) }, { l: 'Repeat buyers (3+)', v: num(rep), d: pct(rep, b.length, 0) + ' of all buyers' }, { l: 'Average spend per buyer', v: num(sum(b, (x) => x.spend) / (b.length || 1)), u: 'KES' }, { l: 'Lapsed repeat buyers', v: num(lapsed), d: 'no purchase in 3+ days' }]) +
      K.table('buyers', {
        rows: () => Object.values(buyers()), rowA: 'buyer', rowId: 'phone', sort: 'spend', dir: -1, ph: 'Search number or name',
        search: (x) => x.phone + ' ' + x.name + ' ' + S(x.site).name,
        filters: [{ k: 'seg', label: 'Segment', options: ['Loyal', 'Repeat', 'New'] }, { k: 'site', label: 'Usual site', options: d().sites.map((s) => [s.id, s.name]) }],
        cols: [
          { k: 'phone', label: 'Buyer', lead: true, html: (x) => `<div class="who"><span class="av-s">${x.name ? esc(K.initials(x.name)) : ic('smartphone')}</span><div><b>${esc(x.name || phone(x.phone))}</b><small>${x.name ? esc(phone(x.phone)) : 'No name yet'}</small></div></div>` },
          { k: 'seg', label: 'Segment', html: (x) => K.badge(x.seg, x.seg === 'Loyal' ? 'acc' : x.seg === 'Repeat' ? 'info' : '') },
          { k: 'n', label: 'Purchases', r: true, html: (x) => `<span class="num">${x.n}</span>` },
          { k: 'spend', label: 'Total spend', r: true, html: (x) => `<span class="num">${kes(x.spend)}</span>` },
          { k: 'fav', label: 'Favourite', html: (x) => esc(P(x.fav).name) },
          { k: 'site', label: 'Usual site', html: (x) => esc(S(x.site).name) },
          { k: 'points', label: 'Points', r: true, html: (x) => `<span class="num">${x.points}</span>` },
          { k: 'last', label: 'Last bought', html: (x) => ago(x.last) },
        ],
      });
  };
  act.buyer = (el) => {
    const b = buyers()[el.dataset.id]; const tx = d().tx.filter((t) => t.phone === b.phone).slice(-25).reverse(); const on = d().sessions.filter((s) => s.phone === b.phone);
    K.drawer({ title: esc(b.name || phone(b.phone)), body: `<dl class="dl"><dt>Phone</dt><dd class="mono">${esc(phone(b.phone))}</dd><dt>Name</dt><dd>${esc(b.name || '—')}</dd><dt>Segment</dt><dd>${K.badge(b.seg, b.seg === 'Loyal' ? 'acc' : 'info')}</dd><dt>Spend</dt><dd class="num">${kes(b.spend)} over ${b.n} purchases</dd><dt>First seen</dt><dd>${date(b.first)}</dd><dt>Points</dt><dd class="num">${b.points}</dd><dt>Online now</dt><dd>${on.length ? on.map((s) => `${esc(P(s.pkg).name)} at ${esc(S(s.site).name)}, <span data-left="${s.id}" class="num">${mmss((s.exp - Date.now()) / 1000)}</span> left`).join('<br>') : 'No'}</dd></dl>
      <div class="sep"></div><h4 style="margin-bottom:8px">Purchase history</h4><table class="tbl stack"><tbody>${tx.map((t) => `<tr><td class="lead">${when(t.t)} · ${esc(P(t.pkg).name)}</td><td data-label="Site">${esc(S(t.site).name)}</td><td data-label="Paid" class="r num">${t.status === 'paid' ? (t.amount ? kes(t.amount) : 'voucher') : '<span class="bad">' + t.status + '</span>'}</td></tr>`).join('')}</tbody></table>`,
      foot: `<button class="btn" data-a="buyerName" data-id="${b.phone}">${ic('pencil')}Name</button><button class="btn" data-a="buyerPts" data-id="${b.phone}">${ic('award')}Adjust points</button><button class="btn pri" data-a="buyerSms" data-id="${b.phone}">${ic('send')}Send SMS</button>` });
  };
  act.buyerName = (el) => K.formModal({ title: 'Name this buyer', fields: [{ k: 'n', label: 'Name', value: (d().names || {})[el.dataset.id] || '', req: true }], save: (v) => { d().names = d().names || {}; d().names[el.dataset.id] = v.n; save(); K.closeDrawer(); K.refresh(); K.toast('Saved'); } });
  act.buyerPts = (el) => K.formModal({ title: 'Adjust points', fields: [{ k: 'p', label: 'Points to add (negative to remove)', type: 'number', value: 20, req: true }, { k: 'why', label: 'Reason', value: 'Compensation' }], save: (v) => { const a = d().loyalty.adjust; a[el.dataset.id] = (a[el.dataset.id] || 0) + v.p; K.log(`Points ${v.p > 0 ? '+' : ''}${v.p} for ${phone(el.dataset.id)} (${v.why})`); save(); K.closeDrawer(); K.refresh(); K.toast('Points updated'); } });
  act.buyerSms = (el) => K.formModal({ title: 'SMS to ' + esc(phone(el.dataset.id)), fields: [{ k: 't', label: 'Message', type: 'textarea', value: d().settings.biz.split(' ')[0] + ': ', req: true, full: true, hint: '160 characters per SMS part' }], save: (v) => { const s = d().sms; s.credits -= K.smsParts(v.t); s.log.unshift({ id: uid('m'), t: Date.now(), to: el.dataset.id, type: 'Manual', text: v.t, status: 'Delivered', parts: K.smsParts(v.t) }); save(); K.notify(d().settings.sender, v.t); K.toast('SMS sent ' + K.DEMO.replace('demo', 'demo')); } });
  act.winback = () => {
    const list = Object.values(buyers()).filter((x) => x.n >= 3 && x.last < Date.now() - 3 * D);
    const tpl = d().sms.tpl.renewal;
    K.modal({ title: 'Win back lapsed buyers', body: `<p class="muted" style="margin-top:0">${list.length} repeat buyers have not bought in 3 days. Each gets the renewal template with their own favourite package and points.</p><div class="code">${esc(K.fill(tpl, { package: list[0] ? P(list[0].fav).name : 'Daily', points: list[0] ? list[0].points : 0 }))}</div><p class="small faint">${list.length} SMS · about ${kes(list.length * d().sms.rate)} in credits</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn pri" data-ok>${ic('send')}Send ${list.length} SMS</button>`,
      onMount: (m, close) => m.querySelector('[data-ok]').onclick = () => { list.forEach((x, i) => sendSMS(x.phone, 'Renewal', { package: P(x.fav).name, points: x.points }, i === 0)); save(); close(); K.toast(list.length + ' renewal SMS queued ' + K.DEMO); } });
  };
  act.buyCsv = () => K.csv('buyers.csv', Object.values(buyers()), [{ label: 'Phone', k: 'phone' }, { label: 'Name', k: 'name' }, { label: 'Segment', k: 'seg' }, { label: 'Purchases', k: 'n' }, { label: 'Spend KES', k: 'spend' }, { label: 'Points', k: 'points' }, { label: 'Usual site', v: (x) => S(x.site).name }, { label: 'Last purchase', v: (x) => new Date(x.last).toISOString() }]);

  /* ====================================================================== */
  /*  SMS                                                                    */
  /* ====================================================================== */
  const TPL = [['purchase', 'Purchase receipt', 'Sent the moment M-Pesa confirms.', ['amount', 'ref', 'package', 'expiry', 'code', 'support']], ['warning', 'Expiry warning', 'Sent before time runs out.', ['mins', 'package', 'offer']], ['expired', 'Session ended', 'Sent when the package ends.', ['package', 'ssid']], ['renewal', 'Renewal nudge', 'Sent to repeat buyers who have not come back.', ['package', 'points']], ['voucher', 'Voucher login', 'Sent when a voucher is used with a phone number.', ['code', 'package', 'ssid']]];
  const sms = () => {
    const s = d().sms, a = s.auto; const tab = K.tabv.sms || 'auto'; const today = s.log.filter((x) => x.t > sod());
    return K.ph('SMS', `Automatic messages from sender ID <b class="mono">${esc(d().settings.sender)}</b>. Edit the wording, switch each rule on or off and see every message sent. ${K.DEMO}`, `<button class="btn" data-a="smsTopup">${ic('coins')}Buy credits</button>`) +
      K.kpis([{ l: 'Credits left', v: num(s.credits), d: `provider rate KES ${s.rate.toFixed(2)} per SMS` }, { l: 'Sent today', v: num(sum(today, (x) => x.parts)) }, { l: 'Delivery rate (log)', v: pct(s.log.filter((x) => x.status === 'Delivered').length, s.log.length) }, { l: 'Automations on', v: Object.entries(a).filter(([k, v]) => v === true).length + ' of 5' }]) +
      K.tabs('sms', [['auto', 'Automations'], ['log', 'Message log', s.log.length]], tab) +
      (tab === 'auto' ? `<div class="grid g2">${TPL.map(([k, l, h, vars]) => `<div class="panel"><header><h3>${l}</h3><label class="switch"><input type="checkbox" data-ch="smsAuto" data-k="${k}" ${a[k] ? 'checked' : ''}><i></i></label></header><div class="body"><p class="small muted" style="margin:0 0 8px">${h}${k === 'warning' ? ` <label>Minutes before: <input class="in" style="width:64px;height:28px;display:inline-block" type="number" min="1" max="60" value="${a.warnMins}" data-ch="smsWarn"></label>` : ''}</p>
        <textarea class="in" rows="3" data-tpl="${k}" data-in="tplLive">${esc(s.tpl[k])}</textarea>
        <div class="row between mt" style="margin-top:8px"><div class="chips">${vars.map((v) => `<button class="var" data-a="tplVar" data-k="${k}" data-v="${v}">{{${v}}}</button>`).join('')}</div><span class="tiny faint" data-cnt="${k}">${s.tpl[k].length} chars · ${K.smsParts(s.tpl[k])} SMS</span></div></div>
        <footer><button class="btn sm" data-a="tplTest" data-k="${k}">${ic('send')}Send test</button><button class="btn sm pri" data-a="tplSave" data-k="${k}">${ic('check')}Save</button></footer></div>`).join('')}</div>`
        : K.table('smslog', { rows: () => d().sms.log, search: ['to', 'text', 'type'], ph: 'Search number or text', per: 15,
          filters: [{ k: 'type', label: 'Type', options: ['Purchase', 'Expiry warning', 'Expired', 'Renewal', 'Voucher', 'Manual'] }, { k: 'status', label: 'Status', options: ['Delivered', 'Failed', 'Failed: no credits'] }],
          tools: `<button class="btn sm" data-a="smsCsv">${ic('download')}CSV</button>`,
          cols: [{ k: 't', label: 'Sent', html: (x) => when(x.t), lead: true }, { k: 'to', label: 'To', html: (x) => `<span class="mono">${esc(phone(x.to))}</span>` }, { k: 'type', label: 'Type', html: (x) => `<span class="tag">${esc(x.type)}</span>` }, { k: 'text', label: 'Message', html: (x) => `<span class="small">${esc(x.text)}</span>` }, { k: 'status', label: 'Status', html: (x) => K.badge(x.status, x.status === 'Delivered' ? 'ok' : 'bad') }] }));
  };
  act.smsAuto = (el) => { d().sms.auto[el.dataset.k] = el.checked; save(); K.toast(`Automation ${el.checked ? 'on' : 'off'}`); };
  act.smsWarn = (el) => { d().sms.auto.warnMins = Math.max(1, Math.min(60, Number(el.value) || 10)); save(); K.toast('Warning time saved'); };
  act.tplLive = (el) => { const k = el.dataset.tpl; const c = $(`[data-cnt="${k}"]`); c.textContent = `${el.value.length} chars · ${K.smsParts(el.value)} SMS`; };
  act.tplVar = (el) => { const ta = $(`[data-tpl="${el.dataset.k}"]`); const p = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, p) + `{{${el.dataset.v}}}` + ta.value.slice(p); ta.focus(); act.tplLive(ta); };
  act.tplSave = (el) => { const k = el.dataset.k; d().sms.tpl[k] = $(`[data-tpl="${k}"]`).value; save(); K.toast('Template saved'); };
  act.tplTest = (el) => { const k = el.dataset.k; const txt = K.fill($(`[data-tpl="${k}"]`).value, { amount: 50, ref: mref(), package: 'Daily', expiry: '18:40', code: code6(), support: d().settings.support, mins: d().sms.auto.warnMins, offer: 'Night Owl KES 30 from 10 pm.', ssid: S(d().portal.site).ssid, points: 84 }); K.notify(d().settings.sender, txt); K.toast('Test sent to your admin phone ' + K.DEMO); };
  act.smsCsv = () => K.csv('sms-log.csv', K.tfiltered('smslog'), [{ label: 'Sent', v: (x) => new Date(x.t).toISOString() }, { label: 'To', k: 'to' }, { label: 'Type', k: 'type' }, { label: 'Message', k: 'text' }, { label: 'Parts', k: 'parts' }, { label: 'Status', k: 'status' }]);
  act.smsTopup = () => K.formModal({ title: 'Buy SMS credits ' + K.DEMO, fields: [{ k: 'n', label: 'Bundle', type: 'select', options: [[5000, '5,000 SMS'], [10000, '10,000 SMS'], [25000, '25,000 SMS']], hint: 'Billed by your SMS provider at your agreed rate' }, { k: 'ph', label: 'Pay from M-Pesa number', value: '0700 000 093', type: 'tel' }], save: (v) => { d().sms.credits += Number(v.n); save(); K.toast(num(v.n) + ' credits added'); K.refresh(); } });

  /* ====================================================================== */
  /*  OFFERS                                                                 */
  /* ====================================================================== */
  const offers = () => K.ph('Offers', 'Happy hours, first-purchase deals and bundles. Live offers show on the captive portal and are applied at checkout automatically.', `<button class="btn pri" data-a="offerEdit">${ic('plus')}New offer</button>`) +
    K.table('offers', {
      rows: () => d().offers, search: ['name', 'note'], per: 20,
      cols: [
        { k: 'name', label: 'Offer', lead: true, html: (o) => `<b>${esc(o.name)}</b><div class="small muted">${esc(o.note || '')}</div>` },
        { k: 'type', label: 'Type', html: (o) => `<span class="tag">${{ happy: 'Happy hour', bundle: 'Bundle', first: 'First purchase' }[o.type]}</span>` },
        { k: 'rule', label: 'Rule', sort: false, html: (o) => (o.type === 'happy' ? `${o.days.map((x) => K.DAY[x]).join(', ')} · ${o.from}–${o.to}<div class="tiny faint">${o.pct ? o.pct + '% off' : '+' + o.bonus + ' min'} on ${o.pkgs.map((p) => esc(P(p).name)).join(', ')}</div>` : o.type === 'bundle' ? `${o.qty} × ${esc(P(o.buy).name)} → ${esc(P(o.get).name)} for ${kes(o.price)}` : `${o.pct}% off ${o.pkgs.map((p) => esc(P(p).name)).join(', ')} for new numbers`) },
        { k: 'use', label: 'Used (30 days)', r: true, val: (o) => d().tx.filter((t) => t.offer === o.name).length, html: (o) => `<span class="num">${num(d().tx.filter((t) => t.offer === o.name).length)}</span>` },
        { k: 'live', label: 'Live now', sort: false, html: (o) => { const live = o.active && (o.type !== 'happy' || (o.days.includes(new Date().getDay()) && K.pad(new Date().getHours()) + ':' + K.pad(new Date().getMinutes()) >= o.from && K.pad(new Date().getHours()) + ':' + K.pad(new Date().getMinutes()) < o.to)); return live ? K.badge('Running', 'ok') : o.active ? K.badge('Scheduled', 'info') : K.badge('Off'); } },
        { k: 'active', label: 'On', html: (o) => `<label class="switch"><input type="checkbox" data-ch="offerOn" data-id="${o.id}" ${o.active ? 'checked' : ''}><i></i></label>` },
        { k: 'x', label: '', sort: false, cls: 'acts', html: (o) => `<button class="btn xs" data-a="offerEdit" data-id="${o.id}">${ic('pencil')}Edit</button>` },
      ],
    }) + `<div class="note mt">${ic('info')}<div>Bundle offers are sent by SMS to buyers who qualify (for example 5+ daily passes this month) and redeemed on the portal with their number. Happy hours apply to every buyer at the site in the time window.</div></div>`;
  act.offerOn = (el) => { const o = d().offers.find((x) => x.id === el.dataset.id); o.active = el.checked; save(); K.retable('offers'); K.toast(esc(o.name) + (o.active ? ' switched on' : ' switched off')); };
  act.offerEdit = (el) => {
    const o = d().offers.find((x) => x.id === el.dataset.id) || { name: '', type: 'happy', active: true, from: '14:00', to: '16:00', days: [1, 2, 3, 4, 5], pct: 0, bonus: 30, pkgs: ['p2'], note: '' };
    const pk = d().packages.map((p) => [p.id, p.name]);
    K.formModal({ title: o.id ? 'Edit offer' : 'New offer', size: 'wide',
      fields: [{ k: 'name', label: 'Offer name', value: o.name, req: true }, { k: 'type', label: 'Type', type: 'select', options: [['happy', 'Happy hour (time window)'], ['first', 'First purchase'], ['bundle', 'Bundle']], value: o.type }, { k: 'from', label: 'From (happy hour)', type: 'time', value: o.from || '14:00' }, { k: 'to', label: 'To', type: 'time', value: o.to || '16:00' }, { k: 'days', label: 'Days', type: 'multi', full: true, options: [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']].map(([v, l]) => [String(v), l]), value: (o.days || []).map(String) }, { k: 'pct', label: 'Discount %', type: 'number', value: o.pct || 0, min: 0, max: 90 }, { k: 'bonus', label: 'Bonus minutes', type: 'number', value: o.bonus || 0, min: 0 }, { k: 'pkgs', label: 'Applies to packages', type: 'multi', full: true, options: pk, value: o.pkgs || [] }, { k: 'buy', label: 'Bundle: qualifying package', type: 'select', options: pk, value: o.buy || 'p5' }, { k: 'get', label: 'Bundle: reward package', type: 'select', options: pk, value: o.get || 'p6' }, { k: 'qty', label: 'Bundle: quantity', type: 'number', value: o.qty || 6 }, { k: 'price', label: 'Bundle price (KES)', type: 'number', value: o.price || 250 }, { k: 'note', label: 'Description', value: o.note, full: true }],
      save: (v) => { v.days = v.days.map(Number); if (v.type !== 'bundle' && !v.pkgs.length) { K.toast('Pick at least one package', 'bad'); return false; } if (v.type === 'happy' && v.from >= v.to) { K.toast('End time must be after start time', 'bad'); return false; } if (o.id) Object.assign(o, v); else d().offers.push(Object.assign({ id: uid('o'), active: true }, v)); save(); K.toast('Offer saved'); K.refresh(); },
      del: o.id ? () => { d().offers = d().offers.filter((x) => x.id !== o.id); save(); K.refresh(); K.toast('Offer deleted'); } : null });
  };

  /* ====================================================================== */
  /*  LOYALTY                                                                */
  /* ====================================================================== */
  const loyalty = () => {
    const L = d().loyalty; const top = Object.values(buyers()).sort((a, b) => b.points - a.points).slice(0, 10);
    return K.ph('Loyalty points', 'Buyers earn points on every paid package and redeem them on the captive portal. No app, no card: the phone number holds the balance.', `<label class="row small"><span class="muted">Programme</span><label class="switch"><input type="checkbox" data-ch="loyOn" ${L.enabled ? 'checked' : ''}><i></i></label></label>`) +
      K.kpis([{ l: 'Earn rate', v: '1', u: `point per KES ${L.per}` }, { l: 'Points outstanding', v: num(sum(Object.values(buyers()), (b) => Math.max(0, b.points))) }, { l: 'Redemptions', v: num(L.redeemed.length) }, { l: 'Liability (at KES 10 = 30 pts)', v: num(sum(Object.values(buyers()), (b) => Math.max(0, b.points)) / 3), u: 'KES' }]) +
      `<div class="grid g-1-2"><div class="panel"><header><h3>Rewards</h3><button class="btn sm" data-a="rwEdit">${ic('plus')}Add</button></header><div class="body flush"><table class="tbl stack"><tbody>${L.rewards.map((r) => `<tr><td class="lead"><b>${esc(P(r.pkg).name)}</b> free</td><td data-label="Cost" class="r num">${r.pts} pts</td><td class="acts"><button class="btn xs" data-a="rwEdit" data-id="${r.id}">${ic('pencil')}</button></td></tr>`).join('')}</tbody></table></div>
        <footer><label class="row small" style="margin-right:auto">Earn 1 point per KES <input class="in" type="number" min="1" value="${L.per}" style="width:70px;height:28px" data-ch="loyPer"></label></footer></div>
        <div class="panel"><header><h3>Top point holders</h3></header><div class="body flush"><table class="tbl stack"><thead><tr><th>Buyer</th><th class="r">Purchases</th><th class="r">Spend</th><th class="r">Points</th></tr></thead><tbody>${top.map((b) => `<tr class="click" data-a="buyer" data-id="${b.phone}"><td class="lead">${esc(b.name || phone(b.phone))}</td><td class="r num" data-label="Purchases">${b.n}</td><td class="r num" data-label="Spend">${kes(b.spend)}</td><td class="r num" data-label="Points"><b>${b.points}</b></td></tr>`).join('')}</tbody></table></div></div></div>
      <div class="panel mt"><header><h3>Recent redemptions</h3></header><div class="body flush">${L.redeemed.length ? `<ul class="feed">${L.redeemed.slice().reverse().slice(0, 10).map((x) => `<li><span class="dot"></span><div class="txt">${esc(buyerName(x.phone))} redeemed ${x.pts} points for ${esc(P(x.pkg).name)}</div><time>${when(x.t)}</time></li>`).join('')}</ul>` : `<div class="empty"><b>No redemptions yet</b>Open the captive portal, tap “Check my points” and enter a buyer's number, for example ${esc(phone(top[0] ? top[0].phone : ''))}.</div>`}</div></div>`;
  };
  act.loyOn = (el) => { d().loyalty.enabled = el.checked; save(); K.toast('Loyalty ' + (el.checked ? 'on' : 'off')); };
  act.loyPer = (el) => { d().loyalty.per = Math.max(1, Number(el.value) || 10); save(); K.refresh(); K.toast('Earn rate saved'); };
  act.rwEdit = (el) => { const L = d().loyalty; const r = L.rewards.find((x) => x.id === el.dataset.id) || { pts: 100, pkg: 'p5' }; K.formModal({ title: r.id ? 'Edit reward' : 'New reward', fields: [{ k: 'pkg', label: 'Free package', type: 'select', options: d().packages.map((p) => [p.id, p.name]), value: r.pkg }, { k: 'pts', label: 'Points needed', type: 'number', value: r.pts, min: 1, req: true }], save: (v) => { if (r.id) Object.assign(r, v); else L.rewards.push(Object.assign({ id: uid('l') }, v)); L.rewards.sort((a, b) => a.pts - b.pts); save(); K.refresh(); K.toast('Reward saved'); }, del: r.id ? () => { L.rewards = L.rewards.filter((x) => x.id !== r.id); save(); K.refresh(); } : null }); };

  /* ====================================================================== */
  /*  RESELLERS                                                              */
  /* ====================================================================== */
  const commOf = (g, sales) => Math.round(Math.min(sales, g.tierOver || Infinity) * g.commission / 100 + Math.max(0, sales - (g.tierOver || Infinity)) * (g.tierRate || g.commission) / 100);
  const resStats = (g) => { const tx = paid().filter((t) => t.reseller === g.id && t.ch === 'Reseller' && t.t > Date.now() - 30 * D); const sales = sum(tx, (t) => t.amount || P(t.pkg).price); const comm = commOf(g, sales); const paidOut = sum(g.payouts.filter((p) => p.t > Date.now() - 30 * D), (p) => p.amount); return { n: tx.length, sales, comm, paidOut, due: Math.max(0, comm - paidOut) }; };
  const resellers = () => K.ph('Resellers', 'Agents at stages, hostels and estates who sell vouchers and top-ups for a commission. They see their own sales; you pay out by M-Pesa B2C.', `<button class="btn" data-a="resXlsx">${ic('file-spreadsheet')}Commission statement</button><button class="btn pri" data-a="resEdit">${ic('plus')}Add reseller</button>`) +
    K.kpis([{ l: 'Active resellers', v: d().resellers.filter((g) => g.active).length }, { l: 'Reseller sales (30 days)', v: num(sum(d().resellers, (g) => resStats(g).sales)), u: 'KES' }, { l: 'Commission earned', v: num(sum(d().resellers, (g) => resStats(g).comm)), u: 'KES' }, { l: 'Due for payout', v: num(sum(d().resellers, (g) => resStats(g).due)), u: 'KES' }]) +
    K.table('resellers', {
      rows: () => d().resellers, search: ['name', 'phone', 'area'], per: 20,
      cols: [
        { k: 'name', label: 'Reseller', lead: true, html: (g) => `<div class="who"><span class="av-s">${esc(K.initials(g.name))}</span><div><b>${esc(g.name)}</b><small>${esc(phone(g.phone))}</small></div></div>` },
        { k: 'area', label: 'Area' }, { k: 'commission', label: 'Rate', r: true, html: (g) => `<span class="num">${g.commission}%</span>${g.tierOver ? `<div class="tiny faint">${g.tierRate}% above ${kes(g.tierOver)}</div>` : ''}` },
        { k: 'n', label: 'Sales (30 days)', r: true, val: (g) => resStats(g).sales, html: (g) => `<span class="num">${kes(resStats(g).sales)}</span><div class="tiny faint">${resStats(g).n} packages</div>` },
        { k: 'c', label: 'Commission', r: true, val: (g) => resStats(g).comm, html: (g) => `<span class="num">${kes(resStats(g).comm)}</span>` },
        { k: 'due', label: 'Due', r: true, val: (g) => resStats(g).due, html: (g) => `<span class="num ${resStats(g).due ? 'warn' : ''}">${kes(resStats(g).due)}</span>` },
        { k: 'active', label: 'Status', html: (g) => K.badge(g.active ? 'Active' : 'Paused', g.active ? 'ok' : '') },
        { k: 'x', label: '', sort: false, cls: 'acts', html: (g) => `<button class="btn xs" data-a="resPay" data-id="${g.id}" ${resStats(g).due ? '' : 'disabled'}>${ic('hand-coins')}Pay</button><button class="btn xs" data-a="resEdit" data-id="${g.id}">${ic('pencil')}</button>` },
      ],
    }) + (() => { const rq = (d().agentReq || []).filter((x) => x.status === 'pending'); return `<div class="panel mt"><header><h3>Requests from the agent app</h3><span class="sub">${rq.length} waiting</span><a class="btn sm" href="#/agent">${ic('smartphone')}Open agent app</a></header><div class="body flush">${rq.length ? `<table class="tbl stack"><tbody>${rq.map((x) => `<tr><td class="lead"><b>${esc((R(x.agent) || {}).name || '—')}</b> · ${x.type === 'payout' ? 'commission payout' : 'voucher stock'}</td><td data-label="Request">${x.type === 'payout' ? kes(x.amount) : x.qty + ' × ' + esc(P(x.pkg).name)}</td><td data-label="When">${when(x.t)}</td><td class="acts"><button class="btn xs" data-a="reqReject" data-id="${x.id}">Decline</button><button class="btn xs pri" data-a="reqApprove" data-id="${x.id}">${x.type === 'payout' ? 'Pay by M-Pesa' : 'Issue batch'}</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty"><b>No pending requests</b>Agents request stock and withdraw commission from their phone app.</div>'}</div></div>`; })();
  act.resEdit = (el) => { const g = R(el.dataset.id) || { name: '', phone: '', area: d().sites[0].name, commission: 10, active: true, payouts: [] }; K.formModal({ title: g.id ? 'Edit reseller' : 'Add reseller', fields: [{ k: 'name', label: 'Full name', value: g.name, req: true }, { k: 'phone', label: 'M-Pesa number', value: g.phone, req: true, type: 'tel' }, { k: 'area', label: 'Area', type: 'select', options: d().sites.map((s) => s.name), value: g.area }, { k: 'commission', label: 'Commission %', type: 'number', value: g.commission, min: 0, max: 40, req: true }, { k: 'tierOver', label: 'Bonus tier: monthly sales above (KES, 0 = none)', type: 'number', value: g.tierOver || 0, min: 0 }, { k: 'tierRate', label: 'Bonus tier rate %', type: 'number', value: g.tierRate || g.commission, min: 0, max: 50 }, { k: 'active', label: 'Active', type: 'check', value: g.active }], save: (v) => { if (!okPhone(v.phone)) { K.toast('Enter a valid phone number', 'bad'); return false; } v.phone = v.phone.replace(/\s/g, ''); if (g.id) Object.assign(g, v); else d().resellers.push(Object.assign({ id: uid('g'), payouts: [] }, v)); save(); K.refresh(); K.toast('Reseller saved'); }, del: g.id ? () => { d().resellers = d().resellers.filter((x) => x.id !== g.id); save(); K.refresh(); } : null }); };
  act.resPay = async (el) => { const g = R(el.dataset.id); const s = resStats(g); if (await K.confirm(`Pay ${esc(g.name)} ${kes(s.due)}?`, `Sends an M-Pesa B2C payment to ${esc(phone(g.phone))} ${K.DEMO}. The statement is updated.`, 'Pay now')) { const ref = mref(); g.payouts.push({ t: Date.now(), amount: s.due, ref }); K.log(`Paid ${g.name} ${kes(s.due)} commission (${ref})`); save(); K.refresh(); K.toast(`Paid ${kes(s.due)} · ${ref} ${K.DEMO}`); K.notify('M-PESA', `${ref} Confirmed. You have received Ksh${num(s.due, 2)} from ${d().settings.legal.toUpperCase()}.`); } };
  act.resXlsx = () => K.xlsx('reseller-commission-statement.xlsx', (wb) => {
    const ws = wb.addWorksheet('Reseller sales');
    ws.columns = [{ header: 'Date', key: 'd', width: 18 }, { header: 'Reseller', key: 'r', width: 22 }, { header: 'Package', key: 'p', width: 22 }, { header: 'Site', key: 's', width: 24 }, { header: 'Value KES', key: 'v', width: 12 }];
    paid().filter((t) => t.reseller && t.ch === 'Reseller' && t.t > Date.now() - 30 * D).forEach((t) => ws.addRow({ d: new Date(t.t), r: R(t.reseller) ? R(t.reseller).name : t.reseller, p: P(t.pkg).name, s: S(t.site).name, v: t.amount || P(t.pkg).price }));
    ws.getColumn('d').numFmt = 'dd mmm yyyy hh:mm'; K.xhead(ws, 'FFC2410C'); ws.getColumn(1).width = 18;
    const n = ws.rowCount;
    const st = wb.addWorksheet('Statement');
    st.columns = [{ header: 'Reseller', width: 24 }, { header: 'Phone', width: 14 }, { header: 'Packages sold', width: 14 }, { header: 'Sales KES', width: 14 }, { header: 'Rate', width: 8 }, { header: 'Tier above KES', width: 15 }, { header: 'Tier rate', width: 10 }, { header: 'Commission KES', width: 16 }, { header: 'Paid out KES', width: 14 }, { header: 'Balance due KES', width: 16 }];
    d().resellers.forEach((g, i) => { const r = i + 2; const po = sum(g.payouts.filter((p) => p.t > Date.now() - 30 * D), (p) => p.amount); st.addRow([g.name, g.phone, { formula: `COUNTIFS('Reseller sales'!B2:B${n},A${r})` }, { formula: `SUMIFS('Reseller sales'!E2:E${n},'Reseller sales'!B2:B${n},A${r})` }, g.commission / 100, g.tierOver || 0, (g.tierRate || g.commission) / 100, { formula: `ROUND(IF(F${r}>0,MIN(D${r},F${r})*E${r}+MAX(0,D${r}-F${r})*G${r},D${r}*E${r}),0)` }, po, { formula: `MAX(0,H${r}-I${r})` }]); });
    const last = st.rowCount; st.addRow(['Total', '', { formula: `SUM(C2:C${last})` }, { formula: `SUM(D2:D${last})` }, '', '', '', { formula: `SUM(H2:H${last})` }, { formula: `SUM(I2:I${last})` }, { formula: `SUM(J2:J${last})` }]).font = { bold: true };
    st.getColumn(5).numFmt = '0%'; st.getColumn(7).numFmt = '0%'; [4, 6, 8, 9, 10].forEach((c) => (st.getColumn(c).numFmt = '#,##0')); K.xhead(st, 'FFC2410C');
  });

  /* ====================================================================== */
  /*  SITES & ROUTERS                                                        */
  /* ====================================================================== */
  const sites = () => {
    const rs = d().routers;
    return K.ph('Sites and routers', 'Every MikroTik on your network: status, load and who is online. Routers talk to Pentarch Hotspot over RADIUS and the RouterOS API through a VPN tunnel.', `<button class="btn" data-a="siteEdit">${ic('map-pin')}Add site</button><button class="btn pri" data-a="rtEdit">${ic('plus')}Add router</button>`) +
      K.kpis([{ l: 'Routers online', v: `${rs.filter((r) => r.status === 'online').length}/${rs.length}` }, { l: 'Sites', v: d().sites.length }, { l: 'Users online', v: num(d().sessions.length) }, { l: 'Revenue today', v: num(sum(paid().filter((t) => t.t > sod()), (t) => t.amount)), u: 'KES' }]) +
      `<div class="grid g3 sites-grid">${d().sites.map((s) => { const r = rs.filter((x) => x.site === s.id); const on = d().sessions.filter((x) => x.site === s.id).length; const st = r.some((x) => x.status === 'offline') ? 'bad' : r.some((x) => x.status === 'degraded') ? 'warn' : 'ok'; return `<div class="panel"><header><h3>${esc(s.name)}<span class="sub">${esc(s.type)}</span></h3>${K.badge(st === 'ok' ? 'Healthy' : st === 'warn' ? 'Degraded' : 'Down', st)}<button class="btn xs ghost" data-a="siteEdit" data-id="${s.id}" aria-label="Edit site">${ic('pencil')}</button></header><div class="body"><div class="statline"><span><b>${on}</b> online</span><span><b>${kes(sum(paid().filter((t) => t.site === s.id && t.t > sod()), (t) => t.amount))}</b> today</span><span>SSID <b>${esc(s.ssid)}</b></span></div><div class="small faint" style="margin-top:6px">${ic('map-pin')} ${esc(s.area)} · <span class="mono">${esc(s.gps)}</span></div></div></div>`; }).join('')}</div>` +
      `<div class="mt">${K.table('routers', {
        rows: () => d().routers, title: 'MikroTik routers', search: (r) => [r.name, r.model, r.ip, r.serial, S(r.site).name].join(' '),
        filters: [{ k: 'status', label: 'Status', options: [['online', 'Online'], ['degraded', 'Degraded'], ['offline', 'Offline']] }],
        cols: [
          { k: 'name', label: 'Router', lead: true, html: (r) => `<b class="mono">${esc(r.name)}</b><div class="tiny faint">${esc(r.model)} · ${esc(r.serial)}</div>` },
          { k: 'site', label: 'Site', html: (r) => esc(S(r.site).name), val: (r) => S(r.site).name },
          { k: 'status', label: 'Status', html: (r) => K.badge(r.status === 'online' ? 'Online' : r.status === 'degraded' ? 'High load' : 'Offline', r.status === 'online' ? 'ok' : r.status === 'degraded' ? 'warn' : 'bad') },
          { k: 'ip', label: 'Tunnel IP', html: (r) => `<span class="mono">${esc(r.ip)}</span>` },
          { k: 'ros', label: 'RouterOS', html: (r) => `<span class="mono">${esc(r.ros)}</span>${r.ros < '7.16' ? ' <span class="tag">update</span>' : ''}` },
          { k: 'cpu', label: 'CPU', r: true, html: (r) => (r.status === 'offline' ? '—' : `<span class="num ${r.cpu > 80 ? 'bad' : ''}">${r.cpu}%</span><div class="meter ${r.cpu > 80 ? 'bad' : r.cpu > 60 ? 'warn' : 'ok'}" style="width:60px;margin-left:auto;margin-top:3px"><i style="width:${r.cpu}%"></i></div>`) },
          { k: 'since', label: 'Uptime / down for', html: (r) => (r.status === 'offline' ? `<span class="bad">down ${dur(Date.now() - r.since)}</span>` : dur(Date.now() - r.since)) },
          { k: 'x', label: '', sort: false, cls: 'acts', html: (r) => `<button class="btn xs" data-a="rtTest" data-id="${r.id}">${ic('activity')}Test</button><button class="btn xs" data-a="rtScript" data-id="${r.id}">${ic('file-text')}Setup script</button><button class="btn xs" data-a="rtEdit" data-id="${r.id}">${ic('pencil')}</button>` },
        ],
      })}</div>
      <div class="panel mt"><header><h3>Bandwidth per package</h3><span class="sub">sent to MikroTik as the <span class="mono">Mikrotik-Rate-Limit</span> RADIUS attribute</span></header><div class="body flush"><table class="tbl stack"><thead><tr><th>Package</th><th>RADIUS reply</th><th class="r">Burst</th><th class="r">Online now</th></tr></thead><tbody>${d().packages.map((p) => `<tr><td class="lead">${esc(p.name)}</td><td data-label="RADIUS" class="mono small">Mikrotik-Rate-Limit = "${p.up}M/${p.down}M ${p.up * 2}M/${p.down * 2}M ${p.up}M/${p.down}M 8/8"</td><td class="r" data-label="Burst">${p.down * 2} Mbps for 8 s</td><td class="r num" data-label="Online">${d().sessions.filter((s) => s.pkg === p.id).length}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  act.rtTest = (el) => {
    const r = d().routers.find((x) => x.id === el.dataset.id);
    const m = K.modal({ title: 'Testing ' + esc(r.name) + ' ' + K.DEMO, size: 'narrow', body: `<div class="code" id="rtLog">Connecting to ${esc(r.ip)}:8728 over WireGuard…</div>` });
    const lines = r.status === 'offline' ? ['ping ' + r.ip + ': 4 packets sent, 0 received (100% loss)', 'Last RADIUS accounting packet ' + ago(r.since), (r.note ? 'Known cause: ' + r.note : 'Likely cause: power or upstream link at ' + S(r.site).name), '→ An SMS alert was sent to the site technician.'] : ['ping ' + r.ip + ': 4/4 received, avg ' + (8 + Math.round(Math.random() * 30)) + ' ms', 'API login: ok (user pentarch-api)', 'RADIUS: 10.255.0.1 reachable, secret matches', `Hotspot active users: ${d().sessions.filter((s) => s.site === r.site).length}`, `CPU ${r.cpu}% · RouterOS ${r.ros}` + (r.cpu > 80 ? ' · high load: consider moving queues to the RB4011' : ''), '✓ Router healthy'];
    let i = 0; const iv = setInterval(() => { const lg = $('#rtLog', m); if (!lg) return clearInterval(iv); lg.textContent += '\n' + lines[i++]; if (i >= lines.length) { clearInterval(iv); if (r.status === 'offline') { d().routers.find((x) => x.id === r.id).alerted = Date.now(); save(); } } }, 450);
  };
  act.rtScript = (el) => {
    const r = d().routers.find((x) => x.id === el.dataset.id); const s = S(r.site); const st = d().settings;
    const script = `# Pentarch Hotspot setup for ${r.name} (${s.name})\n# RouterOS ${r.ros} · paste into Terminal\n/interface wireguard add name=wg-pentarch listen-port=13231\n/interface wireguard peers add interface=wg-pentarch public-key="<from Pentarch>" endpoint-address=vpn.pentarch.co.ke endpoint-port=51820 allowed-address=10.255.0.0/24 persistent-keepalive=25s\n/ip address add address=${r.ip}/32 interface=wg-pentarch\n/radius add service=hotspot address=${st.radius} secret="<per-router secret>" src-address=${r.ip} timeout=3s\n/radius incoming set accept=yes\n/ip hotspot profile set [find default=yes] use-radius=yes login-by=http-chap,mac-cookie dns-name=wifi.zurinet.co.ke html-directory=pentarch radius-interim-update=1m\n/ip hotspot walled-garden add dst-host=wifi.zurinet.co.ke\n/ip hotspot walled-garden add dst-host=*.safaricom.co.ke\n/ip hotspot walled-garden add dst-host=api.pentarch.co.ke\n/ip hotspot user profile set [find default=yes] shared-users=1 keepalive-timeout=5m\n/system identity set name=${r.name}\n/system ntp client set enabled=yes servers=ke.pool.ntp.org\n# done: router will appear online in Pentarch Hotspot within 60 seconds`;
    K.modal({ title: 'Setup script · ' + esc(r.name), size: 'wide', body: `<p class="muted" style="margin-top:0">Run once on a fresh MikroTik. Package speeds come from RADIUS, so you never edit queues on the router.</p><div class="code">${esc(script)}</div>`, foot: `<button class="btn" data-a="copy" data-v="${esc(script)}">${ic('copy')}Copy</button><button class="btn pri" data-close>Done</button>` });
  };
  act.rtEdit = (el) => { const r = d().routers.find((x) => x.id === el.dataset.id) || { name: '', model: 'hAP ax²', ip: '10.10.' + (d().routers.length + 1) + '.1', ros: '7.16.2', serial: '', site: d().sites[0].id, status: 'online', cpu: 12, since: Date.now() }; K.formModal({ title: r.id ? 'Edit router' : 'Add router', fields: [{ k: 'name', label: 'Identity', value: r.name, req: true, ph: 'e.g. JUJA-GATEC-02' }, { k: 'site', label: 'Site', type: 'select', options: d().sites.map((s) => [s.id, s.name]), value: r.site }, { k: 'model', label: 'Model', type: 'select', options: ['hEX S', 'hAP ac²', 'hAP ac³', 'hAP ax²', 'cAP ax', 'RB4011iGS+', 'RB5009UG+S+IN', 'CCR2004-1G-12S+2XS'], value: r.model }, { k: 'serial', label: 'Serial number', value: r.serial }, { k: 'ip', label: 'Tunnel IP', value: r.ip, req: true }, { k: 'ros', label: 'RouterOS version', value: r.ros }], save: (v) => { if (r.id) Object.assign(r, v); else { d().routers.push(Object.assign({ id: uid('r'), status: 'online', cpu: 6, since: Date.now() }, v)); K.toast('Router added. Run its setup script to bring it online.'); } save(); K.refresh(); }, del: r.id ? () => { d().routers = d().routers.filter((x) => x.id !== r.id); save(); K.refresh(); } : null }); };
  act.siteEdit = (el) => { const s = d().sites.find((x) => x.id === el.dataset.id) || { name: '', type: 'Estate', area: '', ssid: 'ZuriNet ', gps: '' }; K.formModal({ title: s.id ? 'Edit site' : 'Add site', fields: [{ k: 'name', label: 'Site name', value: s.name, req: true }, { k: 'type', label: 'Type', type: 'select', options: ['Estate', 'Café', 'Campus', 'Matatu stage', 'Hotel', 'Church', 'Market'], value: s.type }, { k: 'area', label: 'Location', value: s.area, req: true }, { k: 'ssid', label: 'Wi-Fi name (SSID)', value: s.ssid, req: true }, { k: 'gps', label: 'GPS (lat, lng)', value: s.gps, ph: '-1.2921, 36.8219' }], save: (v) => { if (s.id) Object.assign(s, v); else d().sites.push(Object.assign({ id: uid('s') }, v)); save(); K.refresh(); K.toast('Site saved'); }, del: s.id ? () => { if (d().routers.some((r) => r.site === s.id)) { K.toast('Move or delete this site’s routers first', 'warn'); return; } d().sites = d().sites.filter((x) => x.id !== s.id); save(); K.refresh(); } : null }); };

  /* ====================================================================== */
  /*  REPORTS                                                                */
  /* ====================================================================== */
  const reports = () => {
    const days = Number(K.tabv.rd || 7); const from = sod() - (days - 1) * D; const tx = paid().filter((t) => t.t >= from);
    const lab = Array.from({ length: days }, (_, i) => dshort(from + i * D));
    const byDay = lab.map((_, i) => sum(tx.filter((t) => t.t >= from + i * D && t.t < from + (i + 1) * D), (t) => t.amount));
    const rev = sum(tx, (t) => t.amount); const b = groupBy(tx, (t) => t.phone); const rep = Object.values(b).filter((a) => a.length > 1).length;
    const hours = Array.from({ length: 24 }, (_, h) => sum(tx.filter((t) => new Date(t.t).getHours() === h), (t) => t.amount) / days);
    const ch = groupBy(tx, (t) => t.ch);
    return K.ph('Reports', 'Revenue by site, package and hour. Export the workbook for your accountant: totals are live Excel formulas, not pasted numbers.', `<div class="seg" role="group" aria-label="Range">${[[7, '7 days'], [14, '14 days'], [30, '30 days']].map(([v, l]) => `<button class="${days === v ? 'on' : ''}" data-a="tab" data-tab="rd" data-v="${v}">${l}</button>`).join('')}</div><button class="btn" data-a="repCsv">${ic('download')}CSV</button><button class="btn pri" data-a="repXlsx" data-tour="export">${ic('file-spreadsheet')}Excel workbook</button>`) +
      K.kpis([{ l: `Revenue (${days} days)`, v: num(rev), u: 'KES' }, { l: 'Average per day', v: num(rev / days), u: 'KES' }, { l: 'Packages sold', v: num(tx.length) }, { l: 'Average ticket', v: num(rev / (tx.length || 1), 1), u: 'KES' }, { l: 'Buyers who came back', v: pct(rep, Object.keys(b).length, 0), d: `${rep} of ${Object.keys(b).length} numbers bought twice or more` }]) +
      `<div class="panel"><header><h3>Revenue by day</h3></header><div class="body">${K.chart({ labels: lab, series: [{ name: 'Revenue', data: byDay }], type: days > 14 ? 'line' : 'bar', fmt: (v) => kes(v), every: days > 14 ? 3 : 1 })}</div></div>
      <div class="grid g2 mt"><div class="panel"><header><h3>By site</h3></header><div class="body">${K.hbars(d().sites.map((s) => ({ l: s.name, v: sum(tx.filter((t) => t.site === s.id), (t) => t.amount) })).sort((a, c) => c.v - a.v), (v) => kes(v))}</div></div>
      <div class="panel"><header><h3>By package</h3></header><div class="body">${K.hbars(d().packages.map((p) => ({ l: p.name, v: sum(tx.filter((t) => t.pkg === p.id), (t) => t.amount) })).sort((a, c) => c.v - a.v), (v) => kes(v))}</div></div></div>
      <div class="grid g-2-1 mt"><div class="panel"><header><h3>Average revenue by hour of day</h3><span class="sub">use it to time happy hours</span></header><div class="body">${K.chart({ labels: hours.map((_, h) => K.pad(h)), series: [{ name: 'Avg per day', data: hours }], fmt: (v) => kes(v), every: 2, h: 190 })}</div></div>
      <div class="panel"><header><h3>By payment channel</h3></header><div class="body">${K.hbars(Object.entries(ch).map(([k, v]) => ({ l: k, v: v.length })), (v) => num(v) + ' sales')}<p class="small faint" style="margin-bottom:0">Voucher sales are counted when the batch is sold, so redeemed vouchers show KES 0 here.</p></div></div></div>`;
  };
  act.repCsv = () => { const days = Number(K.tabv.rd || 7); K.csv(`hotspot-sales-${days}d.csv`, paid().filter((t) => t.t >= sod() - (days - 1) * D), [{ label: 'Date', v: (t) => new Date(t.t).toISOString() }, { label: 'Site', v: (t) => S(t.site).name }, { label: 'Package', v: (t) => P(t.pkg).name }, { label: 'Channel', k: 'ch' }, { label: 'Amount KES', k: 'amount' }, { label: 'M-Pesa ref', k: 'ref' }, { label: 'Phone', k: 'phone' }, { label: 'Offer', k: 'offer' }]); };
  act.repXlsx = () => { const days = Number(K.tabv.rd || 7); K.xlsx(`hotspot-revenue-${days}d.xlsx`, (wb) => {
    const tx = paid().filter((t) => t.t >= sod() - (days - 1) * D);
    const ws = wb.addWorksheet('Transactions');
    ws.columns = [{ header: 'Date', key: 'd', width: 18 }, { header: 'Day', key: 'day', width: 12 }, { header: 'Hour', key: 'h', width: 7 }, { header: 'Site', key: 's', width: 24 }, { header: 'Package', key: 'p', width: 22 }, { header: 'Channel', key: 'c', width: 10 }, { header: 'Amount KES', key: 'a', width: 12 }, { header: 'M-Pesa ref', key: 'r', width: 13 }, { header: 'Phone', key: 'ph', width: 13 }];
    tx.forEach((t) => { const dt = new Date(t.t); ws.addRow({ d: dt, day: new Date(sod(t.t)), h: dt.getHours(), s: S(t.site).name, p: P(t.pkg).name, c: t.ch, a: t.amount, r: t.ref, ph: t.phone }); });
    ws.getColumn('d').numFmt = 'dd mmm yyyy hh:mm'; ws.getColumn('day').numFmt = 'dd mmm'; K.xhead(ws, 'FFC2410C'); ws.getColumn(1).width = 18;
    const n = ws.rowCount; const rng = (c) => `Transactions!$${c}$2:$${c}$${n}`;
    const sum1 = wb.addWorksheet('By site');
    sum1.columns = [{ header: 'Site', width: 26 }, { header: 'Sales', width: 10 }, { header: 'Revenue KES', width: 14 }, { header: 'Share', width: 9 }, { header: 'Avg ticket KES', width: 15 }];
    d().sites.forEach((s, i) => { const r = i + 2; sum1.addRow([s.name, { formula: `COUNTIFS(${rng('D')},A${r})` }, { formula: `SUMIFS(${rng('G')},${rng('D')},A${r})` }, { formula: `IF(SUM($C$2:$C$${d().sites.length + 1})=0,0,C${r}/SUM($C$2:$C$${d().sites.length + 1}))` }, { formula: `IF(B${r}=0,0,C${r}/B${r})` }]); });
    let L = sum1.rowCount; sum1.addRow(['Total', { formula: `SUM(B2:B${L})` }, { formula: `SUM(C2:C${L})` }, { formula: `SUM(D2:D${L})` }, { formula: `IF(B${L + 1}=0,0,C${L + 1}/B${L + 1})` }]).font = { bold: true };
    sum1.getColumn(4).numFmt = '0.0%'; sum1.getColumn(3).numFmt = '#,##0'; sum1.getColumn(5).numFmt = '#,##0.0'; K.xhead(sum1, 'FFC2410C');
    const sum2 = wb.addWorksheet('By package');
    sum2.columns = [{ header: 'Package', width: 24 }, { header: 'Price KES', width: 10 }, { header: 'Sold', width: 8 }, { header: 'Revenue KES', width: 14 }, { header: 'Share', width: 9 }];
    d().packages.forEach((p, i) => { const r = i + 2; sum2.addRow([p.name, p.price, { formula: `COUNTIFS(${rng('E')},A${r})` }, { formula: `SUMIFS(${rng('G')},${rng('E')},A${r})` }, { formula: `IF(SUM($D$2:$D$${d().packages.length + 1})=0,0,D${r}/SUM($D$2:$D$${d().packages.length + 1}))` }]); });
    L = sum2.rowCount; sum2.addRow(['Total', '', { formula: `SUM(C2:C${L})` }, { formula: `SUM(D2:D${L})` }, { formula: `SUM(E2:E${L})` }]).font = { bold: true };
    sum2.getColumn(5).numFmt = '0.0%'; sum2.getColumn(4).numFmt = '#,##0'; K.xhead(sum2, 'FFC2410C');
    const sum3 = wb.addWorksheet('By hour');
    sum3.columns = [{ header: 'Hour', width: 8 }, { header: 'Sales', width: 9 }, { header: 'Revenue KES', width: 14 }, { header: 'Avg per day KES', width: 16 }];
    for (let h = 0; h < 24; h++) { const r = h + 2; sum3.addRow([h, { formula: `COUNTIFS(${rng('C')},A${r})` }, { formula: `SUMIFS(${rng('G')},${rng('C')},A${r})` }, { formula: `C${r}/${days}` }]); }
    sum3.addRow(['Total', { formula: 'SUM(B2:B25)' }, { formula: 'SUM(C2:C25)' }, { formula: 'SUM(D2:D25)' }]).font = { bold: true };
    sum3.getColumn(3).numFmt = '#,##0'; sum3.getColumn(4).numFmt = '#,##0'; K.xhead(sum3, 'FFC2410C');
    const ix = wb.addWorksheet('Summary');
    ix.columns = [{ header: 'Measure', width: 30 }, { header: 'Value', width: 16 }];
    ix.addRows([[`Revenue, last ${days} days (KES)`, { formula: `SUM(${rng('G')})` }], ['Packages sold', { formula: `COUNTA(${rng('E')})` }], ['Average ticket (KES)', { formula: 'IF(B3=0,0,B2/B3)' }], ['M-Pesa revenue (KES)', { formula: `SUMIFS(${rng('G')},${rng('F')},"M-Pesa")` }], ['M-Pesa share', { formula: 'IF(B2=0,0,B5/B2)' }], ['Best site', { formula: `INDEX('By site'!A2:A${d().sites.length + 1},MATCH(MAX('By site'!C2:C${d().sites.length + 1}),'By site'!C2:C${d().sites.length + 1},0))` }]]);
    ix.getCell('B6').numFmt = '0.0%'; ['B2', 'B4', 'B5'].forEach((c) => (ix.getCell(c).numFmt = '#,##0')); ix.getCell('B4').numFmt = '#,##0.0'; K.xhead(ix, 'FFC2410C');
    wb.worksheets.unshift && 0;
  }); };

  /* ====================================================================== */
  /*  SETTINGS                                                               */
  /* ====================================================================== */
  const settings = () => {
    const s = d().settings;
    return K.ph('Settings', 'Business details used on receipts, SMS and the portal.') +
      `<div class="grid g-2-1"><div class="panel"><header><h3>Business</h3></header><div class="body" id="setForm">${K.fields([{ k: 'biz', label: 'Trading name', value: s.biz, req: true }, { k: 'legal', label: 'Registered name', value: s.legal }, { k: 'kraPin', label: 'KRA PIN', value: s.kraPin }, { k: 'support', label: 'Support line', value: s.support }, { k: 'till', label: 'M-Pesa Till / Paybill', value: s.till, hint: 'Daraja STK push credentials are stored on the server ' + K.DEMO }, { k: 'sender', label: 'SMS sender ID', value: s.sender, hint: 'Registered with your SMS provider, 11 characters max' }, { k: 'radius', label: 'RADIUS server', value: s.radius }])}</div><footer><button class="btn pri" data-a="setSave">${ic('check')}Save</button></footer></div>
      <div class="stack"><div class="panel"><header><h3>Demo data</h3></header><div class="body"><p class="small muted" style="margin-top:0">ZuriNet Hotspots and its buyers are fictional sample data. Your changes are kept in this browser.</p><div class="row"><button class="btn" data-a="clearSample">${ic('trash-2')}Clear sample sales</button><button class="btn danger" data-a="resetDemo">${ic('rotate-ccw')}Reset demo data</button></div></div></div>
      <div class="panel"><header><h3>Activity</h3></header><div class="body flush"><ul class="feed">${(d().activity || []).slice(0, 8).map((a) => `<li><span class="dot"></span><div class="txt small">${esc(a.msg)}</div><time>${when(a.t)}</time></li>`).join('') || '<li class="muted small">Changes you make are logged here.</li>'}</ul></div></div></div></div>`;
  };
  act.setSave = () => { const v = K.read($('#setForm')); if (!v.biz) { K.toast('Trading name is required', 'bad'); return; } if (v.sender.length > 11) { K.toast('Sender ID is 11 characters max', 'bad'); return; } Object.assign(d().settings, v); save(); K.toast('Settings saved'); location.reload(); };
  act.clearSample = async () => { if (await K.confirm('Clear sample sales?', 'Removes all sample transactions, sessions, vouchers and SMS so you can start clean. Packages, sites and routers stay.', 'Clear', true)) { Object.assign(d(), { tx: [], sessions: [], vouchers: [], batches: [], daraja: [] }); d().sms.log = []; d().loyalty.redeemed = []; save(); K.refresh(); K.toast('Sample sales cleared'); } };

  /* ====================================================================== */
  /*  RESELLER / AGENT APP (phone)                                           */
  /* ====================================================================== */
  const ag = { step: 'login', id: '', ph: '', err: '', msg: '', last: null };
  const agR = () => { const el = $('#agScreen'); if (el) { el.innerHTML = agScreen(); el.scrollTop = 0; } const s = $('#agSide'); if (s) s.innerHTML = agSide(); K.renderNav(); };
  const agStock = (g) => d().vouchers.filter((v) => v.status === 'unused' && !v.soldAt && (d().batches.find((b) => b.id === v.batch) || {}).reseller === g.id);
  const agHead = (title, sub, back) => `<div class="pp-top"><div class="pp-brand">${back ? `<button class="pp-back" data-a="agGo" data-s="${back}">${ic('chevron-left')}Back</button>` : `<b>${esc(d().settings.biz.split(' ')[0])} Agent</b>`}<span>${K.DEMO}</span></div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
  const agScreen = () => {
    if (ag.step === 'login') return `<div class="pp">${agHead('Agent login', 'Sell Wi-Fi, earn commission, get paid by M-Pesa.')}<div class="pp-body"><div class="pp-card"><label class="pp-lab">Your phone number</label><input class="pp-in mono" id="agPh" type="tel" value="${esc(ag.ph)}" placeholder="07XX XXX XXX" style="margin-top:8px"><label class="pp-lab" style="display:block;margin-top:12px">Agent PIN</label><input class="pp-in mono" id="agPin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" style="margin-top:8px"></div>${ag.err ? `<div class="pp-err">${esc(ag.err)}</div>` : ''}<button class="pp-btn" data-a="agLogin">Log in</button><p class="pp-note">Demo PIN for every agent: <b class="mono">1234</b></p></div></div>`;
    const g = R(ag.id); if (!g) { ag.step = 'login'; return agScreen(); }
    const st = resStats(g); const stock = agStock(g); const t0 = sod(); const today = paid().filter((t) => t.reseller === g.id && t.ch === 'Reseller' && t.t >= t0);
    const pend = (d().agentReq || []).filter((x) => x.agent === g.id && x.status === 'pending');
    if (ag.step === 'sell') return `<div class="pp">${agHead('Sell a package', 'Cash in hand, code to the buyer', 'home')}<div class="pp-body"><div class="pp-card"><label class="pp-lab">Package</label><select class="pp-in" id="agPkg" style="margin-top:8px">${d().packages.filter((p) => p.visible).map((p) => { const n = stock.filter((v) => v.pkg === p.id).length; return `<option value="${p.id}">${esc(p.name)} · KES ${p.price}${n ? ` · ${n} in stock` : ''}</option>`; }).join('')}</select><label class="pp-lab" style="display:block;margin-top:12px">Buyer's phone (optional, for the SMS)</label><input class="pp-in mono" id="agBuyer" type="tel" placeholder="07XX XXX XXX" style="margin-top:8px"></div>${ag.err ? `<div class="pp-err">${esc(ag.err)}</div>` : ''}<button class="pp-btn" data-a="agSell">${ic('ticket')}Issue voucher</button><p class="pp-note">Codes come from your printed stock first; if you have none for this package, a new code is issued and counted against your float.</p></div></div>`;
    if (ag.step === 'sold') { const v = ag.last; return `<div class="pp">${agHead('Voucher issued', '')}<div class="pp-body"><div class="pp-card" style="text-align:center"><h4>Give this code to the buyer</h4><div class="pp-code" style="font-size:30px">${esc(v.code)}</div><p class="pp-note">${esc(P(v.pkg).name)} · KES ${P(v.pkg).price} · join any ${esc(d().settings.biz.split(' ')[0])} Wi-Fi and enter the code</p></div><div class="pp-okbox">${esc(ag.msg)}</div><button class="pp-btn" data-a="agGo" data-s="sell">${ic('plus')}Sell another</button><button class="pp-btn ghost" data-a="agGo" data-s="home">Back to home</button></div></div>`; }
    if (ag.step === 'stock') { const by = d().packages.map((p) => [p, stock.filter((v) => v.pkg === p.id).length]).filter(([, n]) => n); return `<div class="pp">${agHead('My stock', stock.length + ' unsold codes', 'home')}<div class="pp-body"><div class="pp-card">${by.length ? by.map(([p, n]) => `<div class="pp-row"><span>${esc(p.name)}<small>KES ${p.price} each</small></span><b class="mono">${n}</b></div>`).join('') : '<p class="pp-note">No printed codes left.</p>'}</div><div class="pp-card"><label class="pp-lab">Request more cards</label><select class="pp-in" id="agReqPkg" style="margin-top:8px">${d().packages.filter((p) => p.visible).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><select class="pp-in" id="agReqQty" style="margin-top:8px">${[20, 40, 60, 100].map((n) => `<option>${n}</option>`).join('')}</select></div>${ag.msg ? `<div class="pp-okbox">${esc(ag.msg)}</div>` : ''}<button class="pp-btn" data-a="agReqStock">${ic('send')}Send request</button></div></div>`; }
    if (ag.step === 'mysales') { const sold = paid().filter((t) => t.reseller === g.id && t.ch === 'Reseller' && t.voucher).slice(-20).reverse(); const vs = (c) => d().vouchers.find((v) => v.code === c); return `<div class="pp">${agHead('My sales', 'Last ' + sold.length + ' codes you sold', 'home')}<div class="pp-body"><div class="pp-card">${sold.length ? sold.map((t) => { const v = vs(t.voucher); return `<div class="pp-row"><span class="mono">${esc(t.voucher)}<small>${esc(P(t.pkg).name)} · ${when(t.t)}${t.phone !== 'cash' ? ' · ' + esc(phone(t.phone)) : ''}</small></span><span class="pp-pill ${v && v.status === 'used' ? '' : 'info'}">${v && v.status === 'used' ? 'Used' : 'Not used yet'}</span></div>`; }).join('') : '<p class="pp-note">Sales from this app appear here with whether the buyer has logged in.</p>'}</div><p class="pp-note">If a buyer says a code does not work, check it here first: “Used” means it has already been entered.</p></div></div>`; }
    if (ag.step === 'share') { const txt = `${d().settings.biz.split(' ')[0]} Wi-Fi from ${g.name.split(' ')[0]}: ` + d().packages.filter((p) => p.visible).map((p) => `${p.name} KES ${p.price}`).join(', ') + `. Call/WhatsApp ${phone(g.phone)}.`; return `<div class="pp">${agHead('Share price list', 'Send to your WhatsApp groups', 'home')}<div class="pp-body"><div class="pp-card"><p style="margin:0;font-size:13px;line-height:1.5">${esc(txt)}</p></div><button class="pp-btn ok" data-a="agShare" data-t="${esc(txt)}">${ic('message-circle')}Share on WhatsApp</button><p class="pp-note">Opens WhatsApp with the message ready ${K.DEMO}.</p></div></div>`; }
    if (ag.step === 'comm') return `<div class="pp">${agHead('Commission', g.commission + '% on every sale', 'home')}<div class="pp-body"><div class="pp-card"><div class="pp-row"><span>Rate</span><b class="mono">${g.commission}%${g.tierOver ? ' · ' + g.tierRate + '% above ' + kes(g.tierOver) : ''}</b></div><div class="pp-row"><span>Sales (30 days)</span><b class="mono">${kes(st.sales)}</b></div><div class="pp-row"><span>Commission earned</span><b class="mono">${kes(st.comm)}</b></div><div class="pp-row"><span>Paid to you</span><b class="mono">${kes(st.paidOut)}</b></div><div class="pp-row"><span><b>Balance due</b></span><b class="mono">${kes(st.due)}</b></div></div>${pend.some((x) => x.type === 'payout') ? `<div class="pp-warnbox">Payout request of ${kes(pend.find((x) => x.type === 'payout').amount)} is waiting for approval.</div>` : `<button class="pp-btn ok" data-a="agPayout" ${st.due >= 100 ? '' : 'disabled'}>${ic('hand-coins')}Withdraw ${kes(st.due)} to M-Pesa</button>`}${ag.msg ? `<div class="pp-okbox">${esc(ag.msg)}</div>` : ''}<div class="pp-card"><h4>Payouts</h4>${g.payouts.length ? g.payouts.slice().reverse().map((p) => `<div class="pp-row"><span class="mono">${esc(p.ref)}<small>${date(p.t)}</small></span><b class="mono">${kes(p.amount)}</b></div>`).join('') : '<p class="pp-note">No payouts yet.</p>'}</div><p class="pp-note">Minimum withdrawal KES 100. Paid by M-Pesa B2C ${K.DEMO}.</p></div></div>`;
    const recent = paid().filter((t) => t.reseller === g.id && t.ch === 'Reseller').slice(-6).reverse();
    return `<div class="pp">${agHead('Hi ' + esc(g.name.split(' ')[0]), esc(g.area))}<div class="pp-body"><div class="pp-grid"><div class="pp-card"><h4>Today</h4><div class="pp-big" style="font-size:22px">${kes(sum(today, (t) => t.amount))}</div><small class="faint">${today.length} sales</small></div><div class="pp-card"><h4>Due to you</h4><div class="pp-big" style="font-size:22px">${kes(st.due)}</div><small class="faint">${g.commission}% commission</small></div></div>
      <button class="pp-btn" data-a="agGo" data-s="sell">${ic('ticket')}Sell a package</button>
      <div class="pp-grid"><button class="pp-tile" data-a="agGo" data-s="stock">${ic('layers')}My stock<small>${stock.length} codes</small></button><button class="pp-tile" data-a="agGo" data-s="comm">${ic('hand-coins')}Commission<small>Withdraw to M-Pesa</small></button><button class="pp-tile" data-a="agGo" data-s="mysales">${ic('list-checks')}My sales<small>Codes sold and used</small></button><button class="pp-tile" data-a="agGo" data-s="share">${ic('share-2')}Share price list<small>WhatsApp to customers</small></button></div>${g.tierOver ? `<div class="pp-card"><h4>Bonus tier</h4><div class="pp-row"><span>${kes(st.sales)} of ${kes(g.tierOver)} this month</span><b class="mono">${g.tierRate}%</b></div><div class="meter ${st.sales >= g.tierOver ? 'ok' : ''}"><i style="width:${Math.min(100, (st.sales / g.tierOver) * 100)}%"></i></div><p class="pp-note" style="text-align:left;margin-top:6px">${st.sales >= g.tierOver ? 'You are on the bonus rate for every extra sale.' : `Sell ${kes(g.tierOver - st.sales)} more to earn ${g.tierRate}% on extra sales.`}</p></div>` : ''}
      <div class="pp-card"><h4>Recent sales</h4>${recent.length ? recent.map((t) => `<div class="pp-row"><span>${esc(P(t.pkg).name)}<small>${when(t.t)}${t.phone && t.phone !== 'cash' ? ' · ' + esc(phone(t.phone)) : ''}</small></span><b class="mono">${kes(t.amount)}</b></div>`).join('') : '<p class="pp-note">No sales yet.</p>'}</div><button class="pp-btn ghost" data-a="agOut">Log out</button></div></div>`;
  };
  const agSide = () => { const rq = (d().agentReq || []).slice().reverse().slice(0, 6); return `<div class="panel"><header><h3>Agent requests</h3><span class="sub">approve here or on Resellers</span></header><div class="body flush">${rq.length ? `<ul class="feed">${rq.map((x) => `<li><span class="dot" style="background:${x.status === 'pending' ? 'var(--warn)' : 'var(--ok)'}"></span><div class="txt small"><b>${esc((R(x.agent) || {}).name || '—')}</b> · ${x.type === 'payout' ? 'payout ' + kes(x.amount) : x.qty + ' × ' + esc(P(x.pkg).name)}<div class="faint">${x.status}</div></div><time>${when(x.t)}</time></li>`).join('')}</ul>` : '<div class="empty"><b>No requests yet</b>Stock and payout requests from agents appear here.</div>'}</div></div>`; };
  const agent = () => K.ph('Agent app', 'The phone app your resellers use at stages, hostels and estates: sell codes for cash, track commission and withdraw to M-Pesa. Every sale shows up in Resellers and Reports.', `<a class="btn" href="#/resellers">${ic('hand-coins')}Resellers</a>`) +
    `<div class="grid g-1-2 portal-wrap"><div><div class="phone" data-tour="agent"><div class="notch"></div><div class="status"><span>${time(Date.now())}</span><span>${ic('signal')}</span></div><div class="screen" id="agScreen" style="position:relative">${agScreen()}</div></div></div>
    <div class="stack"><div class="panel"><header><h3>Log in as an agent</h3></header><div class="body"><div class="chips">${d().resellers.filter((g) => g.active).map((g) => `<button class="chip" data-a="agAs" data-id="${g.id}">${esc(g.name)} · ${esc(g.area)}</button>`).join('')}</div><p class="small faint" style="margin-bottom:0">Paused resellers cannot log in. Agents sign in with their phone number and a PIN you set.</p></div></div><div id="agSide">${agSide()}</div></div></div>`;
  act.agAs = (el) => { const g = R(el.dataset.id); ag.id = g.id; ag.ph = g.phone; ag.step = 'home'; ag.err = ag.msg = ''; agR(); };
  act.agLogin = () => { const ph = ($('#agPh').value || '').replace(/\s/g, '').replace(/^\+?254/, '0'); ag.ph = ph; const g = d().resellers.find((x) => x.phone === ph || x.phone.replace(/\s/g, '') === ph || (K.masked(x.phone) && ph === '0700000' + x.phone.slice(-3))); if (!g) { ag.err = 'This number is not registered as an agent.'; agR(); return; } if (!g.active) { ag.err = 'Your agent account is paused. Call ' + d().settings.support + '.'; agR(); return; } if ($('#agPin').value !== '1234') { ag.err = 'Wrong PIN.'; agR(); return; } ag.id = g.id; ag.err = ''; ag.step = 'home'; agR(); };
  act.agOut = () => { ag.step = 'login'; ag.id = ''; agR(); };
  act.agGo = (el) => { ag.step = el.dataset.s; ag.err = ag.msg = ''; agR(); };
  act.agSell = () => {
    const g = R(ag.id); const pkg = $('#agPkg').value; const buyer = ($('#agBuyer').value || '').replace(/\s/g, ''); if (buyer && !okPhone(buyer)) { ag.err = 'Check the buyer’s number or leave it blank.'; agR(); return; }
    let v = agStock(g).find((x) => x.pkg === pkg);
    if (!v) { let b = d().batches.find((x) => x.reseller === g.id && x.name === 'Instant codes · ' + g.name); if (!b) { b = { id: uid('b'), name: 'Instant codes · ' + g.name, pkg, site: '', reseller: g.id, qty: 0, t: Date.now(), prefix: '' }; d().batches.push(b); } const have = new Set(d().vouchers.map((x) => x.code)); let c; do { c = code6(); } while (have.has(c)); b.qty++; v = { code: c, batch: b.id, pkg, site: '', status: 'unused', t: Date.now(), usedAt: 0, usedBy: '' }; d().vouchers.push(v); }
    v.soldAt = Date.now(); v.soldTo = buyer;
    const p = P(pkg); d().tx.push({ id: uid('t'), t: Date.now(), phone: buyer || 'cash', pkg, site: d().sites.find((s) => s.name === g.area) ? d().sites.find((s) => s.name === g.area).id : d().sites[0].id, amount: p.price, ch: 'Reseller', ref: '', reseller: g.id, offer: '', status: 'paid', voucher: v.code });
    if (buyer && d().sms.auto.voucher) sendSMS(buyer, 'Voucher', { code: v.code, package: p.name });
    K.log(`Agent ${g.name} sold ${p.name} (${v.code}) for ${kes(p.price)}`); save();
    ag.last = v; const st2 = resStats(g); ag.msg = `Sale recorded. You earned about ${kes(Math.round(p.price * (g.tierOver && st2.sales > g.tierOver ? g.tierRate : g.commission) / 100))} commission.${buyer ? ' Code sent to ' + phone(buyer) + ' by SMS.' : ''}`; ag.step = 'sold'; agR();
  };
  act.agShare = (el) => { K.toast('WhatsApp would open with the price list ready to send ' + K.DEMO, 'info'); };
  act.agReqStock = () => { const g = R(ag.id); d().agentReq = d().agentReq || []; d().agentReq.push({ id: uid('rq'), t: Date.now(), agent: g.id, type: 'stock', pkg: $('#agReqPkg').value, qty: Number($('#agReqQty').value), status: 'pending' }); save(); ag.msg = 'Request sent. You get an SMS when the cards are ready to collect.'; agR(); };
  act.agPayout = () => { const g = R(ag.id); const st = resStats(g); d().agentReq = d().agentReq || []; d().agentReq.push({ id: uid('rq'), t: Date.now(), agent: g.id, type: 'payout', amount: st.due, status: 'pending' }); save(); ag.msg = `Withdrawal of ${kes(st.due)} requested. It is paid to ${phone(g.phone)} once approved.`; agR(); };
  act.reqApprove = (el) => {
    const x = (d().agentReq || []).find((r) => r.id === el.dataset.id); const g = R(x.agent);
    if (x.type === 'payout') { const ref = mref(); g.payouts.push({ t: Date.now(), amount: x.amount, ref }); x.status = 'paid ' + ref; K.notify('M-PESA', `${ref} Confirmed. You have received Ksh${num(x.amount, 2)} from ${d().settings.legal.toUpperCase()}.`); K.log(`Paid agent ${g.name} ${kes(x.amount)} (${ref})`); }
    else { const b = { id: uid('b'), name: `${g.name.split(' ')[0]} restock ${dshort(Date.now())}`, pkg: x.pkg, site: '', reseller: g.id, qty: x.qty, t: Date.now(), prefix: '' }; d().batches.push(b); const have = new Set(d().vouchers.map((v) => v.code)); for (let i = 0; i < x.qty; i++) { let c; do { c = code6(); } while (have.has(c)); have.add(c); d().vouchers.push({ code: c, batch: b.id, pkg: x.pkg, site: '', status: 'unused', t: b.t, usedAt: 0, usedBy: '' }); } x.status = 'issued'; K.notify(d().settings.sender, `${d().settings.biz.split(' ')[0]}: ${x.qty} ${P(x.pkg).name} cards are ready for you to collect.`); K.log(`Issued ${x.qty} × ${P(x.pkg).name} to ${g.name}`); }
    save(); K.refresh(); K.toast(x.type === 'payout' ? 'Payout sent ' + K.DEMO : 'Batch created; print it from Vouchers');
  };
  act.reqReject = (el) => { const x = (d().agentReq || []).find((r) => r.id === el.dataset.id); x.status = 'declined'; save(); K.refresh(); };

  /* ====================================================================== */
  /*  BOOT                                                                   */
  /* ====================================================================== */
  K.boot({
    product: 'hotspot', name: 'Pentarch Hotspot', short: 'Hotspot', mark: 'Hs', home: 'dashboard',
    about: 'Pay-to-browse Wi-Fi billing for estates, cafés, campuses and matatu stages: M-Pesa packages from KES 5, vouchers, SMS, resellers and MikroTik control.',
    tenant: () => ({ name: d().settings.biz, sub: d().sites.length + ' sites · Nairobi' }), user: { name: 'Joyce Wanjiru', role: 'Owner' },
    searchPh: 'Search buyers, vouchers, sites…',
    nav: [
      { items: [{ id: 'dashboard', label: 'Overview', icon: 'layout-dashboard' }, { id: 'sessions', label: 'Live sessions', icon: 'activity', count: () => d().sessions.length }, { id: 'portal', label: 'Captive portal', icon: 'smartphone' }] },
      { g: 'Sell', items: [{ id: 'packages', label: 'Packages', icon: 'layers' }, { id: 'vouchers', label: 'Vouchers', icon: 'ticket' }, { id: 'offers', label: 'Offers', icon: 'badge-percent', count: () => d().offers.filter((o) => o.active).length }, { id: 'loyalty', label: 'Loyalty points', icon: 'award' }, { id: 'resellers', label: 'Resellers', icon: 'hand-coins', count: () => (d().agentReq || []).filter((x) => x.status === 'pending').length }, { id: 'agent', label: 'Agent app', icon: 'smartphone' }] },
      { g: 'Customers', items: [{ id: 'buyers', label: 'Buyers', icon: 'users' }, { id: 'sms', label: 'SMS', icon: 'message-square' }] },
      { g: 'Network', items: [{ id: 'sites', label: 'Sites and routers', icon: 'router', count: () => d().routers.filter((r) => r.status !== 'online').length }] },
      { g: 'Insights', items: [{ id: 'reports', label: 'Reports', icon: 'chart-column' }, { id: 'settings', label: 'Settings', icon: 'settings' }] },
    ],
    routes: { dashboard, sessions, portal, agent, packages, vouchers, offers, loyalty, resellers, buyers: customers, sms, sites, reports, settings },
    search: (q) => {
      const out = [];
      Object.values(buyers()).filter((b) => (b.phone + ' ' + b.name).toLowerCase().includes(q.replace(/\s/g, '')) || b.name.toLowerCase().includes(q)).slice(0, 5).forEach((b) => out.push({ t: b.name || phone(b.phone), s: `Buyer · ${b.n} purchases · ${kes(b.spend)}`, href: '#/buyers' }));
      d().vouchers.filter((v) => v.code.toLowerCase().includes(q)).slice(0, 4).forEach((v) => out.push({ t: v.code, s: `Voucher · ${P(v.pkg).name} · ${v.status}`, href: '#/vouchers' }));
      d().sites.filter((s) => (s.name + s.area + s.ssid).toLowerCase().includes(q)).forEach((s) => out.push({ t: s.name, s: 'Site · ' + s.area, href: '#/sites' }));
      d().routers.filter((r) => (r.name + r.model + r.ip).toLowerCase().includes(q)).forEach((r) => out.push({ t: r.name, s: 'Router · ' + r.model + ' · ' + r.status, href: '#/sites' }));
      d().packages.filter((p) => p.name.toLowerCase().includes(q)).forEach((p) => out.push({ t: p.name, s: 'Package · ' + kes(p.price), href: '#/packages' }));
      d().resellers.filter((g) => g.name.toLowerCase().includes(q)).forEach((g) => out.push({ t: g.name, s: 'Reseller · ' + g.area, href: '#/resellers' }));
      return out;
    },
    tour: [
      { route: 'dashboard', sel: '.kpis', title: 'Your Wi-Fi business, live', text: 'Revenue, packages sold and who is online right now, compared with the same time yesterday.' },
      { route: 'dashboard', sel: '[data-tour="hourly"]', title: 'See your busy hours', text: 'Sales by hour show when stages and hostels peak, so you can schedule happy hours where they pay.' },
      { route: 'portal', sel: '[data-tour="portal"]', title: 'The captive portal', text: 'What a buyer sees after joining the Wi-Fi. Pick a package, enter any Kenyan number and any 4-digit PIN: the M-Pesa flow is simulated end to end.' },
      { route: 'vouchers', sel: '.ph .acts', title: 'Vouchers for cash sales', text: 'Generate a batch and print voucher cards with QR codes for agents and counters.' },
      { route: 'sites', sel: '[data-table="routers"]', title: 'MikroTik control', text: 'Router status, load and a ready-to-paste setup script. Speeds per package are pushed by RADIUS.' },
      { route: 'reports', sel: '[data-tour="export"]', title: 'Reports with real formulas', text: 'The Excel workbook totals revenue by site, package and hour with SUMIFS, so your accountant can audit it.' },
      { route: 'dashboard', sel: '[data-tour="help"]', title: 'Help is here', text: 'Restart this tour or reset the demo data at any time from Help.' },
    ],
    tick, tickMs: 1000,
    onReset: () => { memo = null; pst.step = 'list'; ag.step = 'login'; ag.id = ''; },
  });
})();
