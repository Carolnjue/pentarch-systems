/* Pentarch Courier — rider earnings, M-Pesa B2C payouts, customer ratings.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const { $, $$, esc, icon, kes, num } = PC; const D = () => PC.DB.data;
  const DAY = 864e5;

  PC.defaultPay = () => ({ bike: { pickup: 60, drop: 110, perKm: 9, freeKm: 5 }, van: { pickup: 150, drop: 260, perKm: 14, freeKm: 5 }, expressBonus: 50, codHandling: 10, failedAttempt: 40, ratingBonus5: 20, cycle: 'weekly' });
  PC.weekStart = (t = Date.now()) => { const d = new Date(PC.startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const kmCache = {};
  const dropKm = (p) => { const k = p.hubId + '>' + p.to; if (kmCache[k] == null) { try { kmCache[k] = PC.eng.roadRoute(p.hubId || PC.areaHub(p.to), p.to, 'bike').km; } catch (e) { kmCache[k] = 6; } } return kmCache[k]; };

  /* every earning a rider has on record */
  PC.earnItems = function (riderId, d = D()) {
    const r = d.riders.find((x) => x.id === riderId); if (!r) return []; const rate = d.settings.pay || PC.defaultPay(); const m = rate[r.mode] || rate.bike; const out = [];
    d.parcels.forEach((p) => {
      if (p.pickupRiderId === riderId) { const e = p.events.find((x) => x.s === 'picked'); if (e) out.push({ id: p.id + ':p', parcel: p, kind: 'Pickup', t: e.t, amount: m.pickup, paid: p.payP || null }); }
      if (p.deliveryRiderId === riderId && !PC.isUp(p.to)) {
        const fails = p.events.filter((x) => x.s === 'failed').length;
        if (fails) out.push({ id: p.id + ':f', parcel: p, kind: 'Failed attempt', t: p.events.find((x) => x.s === 'failed').t, amount: rate.failedAttempt * fails, paid: p.payF || null });
        if (p.status === 'delivered') { const km = dropKm(p); const extra = Math.max(0, km - m.freeKm) * m.perKm; const bonus = (p.service === 'express' ? rate.expressBonus : 0) + (p.cod.amount ? rate.codHandling : 0) + (p.rating && p.rating.stars === 5 ? rate.ratingBonus5 : 0); out.push({ id: p.id + ':d', parcel: p, kind: 'Delivery', t: p.deliveredAt, amount: Math.round(m.drop + extra + bonus), km: Math.round(km * 10) / 10, bonus, paid: p.payD || null }); }
      }
    });
    return out.sort((a, b) => b.t - a.t);
  };
  PC.unpaid = (riderId) => PC.earnItems(riderId).filter((x) => !x.paid);
  PC.cashShort = (riderId) => D().parcels.filter((p) => p.cod.riderId === riderId && p.cod.method === 'Cash' && !p.cod.remitted).reduce((s, p) => s + p.cod.amount, 0);
  const markPaid = (items, poId) => items.forEach((x) => { const k = { Pickup: 'payP', Delivery: 'payD', 'Failed attempt': 'payF' }[x.kind]; x.parcel[k] = poId; });

  PC.payRider = function (riderId, { deductCash = true, ref, by = 'Grace Wambui', t = Date.now(), items } = {}, d = D()) {
    const r = d.riders.find((x) => x.id === riderId); items = items || PC.earnItems(riderId, d).filter((x) => !x.paid);
    const gross = items.reduce((s, x) => s + x.amount, 0); const ded = deductCash ? Math.min(gross, PC.cashShortOf(riderId, d)) : 0;
    const po = { id: PC.uid('rpay'), riderId, gross, deductions: ded, net: gross - ded, count: items.length, ref: ref || PC.mpesaRef(), method: 'M-Pesa B2C', phone: r.phone, t, by, from: items.length ? Math.min(...items.map((x) => x.t)) : t, to: t };
    (d.riderPayouts = d.riderPayouts || []).unshift(po); markPaid(items, po.id);
    if (ded) { d.parcels.filter((p) => p.cod.riderId === riderId && p.cod.method === 'Cash' && !p.cod.remitted).forEach((p) => { p.cod.remitted = true; p.cod.remitNote = 'Deducted from pay ' + po.ref; }); r.codCash = 0; d.remittances.unshift({ id: PC.uid('rem'), riderId, amount: ded, method: 'Deducted from rider pay', ref: po.ref, t, parcels: [], by }); }
    return po;
  };
  PC.cashShortOf = (riderId, d) => d.parcels.filter((p) => p.cod.riderId === riderId && p.cod.method === 'Cash' && !p.cod.remitted).reduce((s, p) => s + p.cod.amount, 0);

  PC.riderRating = function (r, d = D()) { const rs = d.parcels.filter((p) => p.deliveryRiderId === r.id && p.rating); if (!rs.length) return { avg: Number(r.rating) || 0, n: 0 }; return { avg: rs.reduce((s, p) => s + p.rating.stars, 0) / rs.length, n: rs.length }; };
  PC.stars = (n, size = 14) => `<span class="stars" aria-label="${n} of 5">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" class="${i <= Math.round(n) ? 'on' : ''}"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`).join('')}</span>`;
  PC.rateParcel = function (id, stars, comment, tags) { const p = PC.parcel(id); p.rating = { stars, comment: comment || '', tags: tags || [], t: Date.now() }; PC.event(p, 'note', `Customer rated ${stars}/5${comment ? ': ' + comment : ''}`, null); p.status = 'delivered'; PC.DB.save(); PC.emit('change', 'parcels'); };

  /* ---------- seed augmentation (ratings, pay history) ---------- */
  const baseSeed = PC.seed;
  PC.seed = function () {
    const d = baseSeed(); const r = PC.rng(4242);
    d.settings.pay = PC.defaultPay(); d.riderPayouts = [];
    const comments = { 5: ['Fast and polite', 'Called before arriving, thank you', 'Rider was very professional', 'Delivered earlier than promised'], 4: ['Good, a bit late', 'Fine', 'Okay service'], 3: ['Took long to find the house', 'Rider did not call first'], 2: ['Late by two hours'], 1: ['Parcel was squashed'] };
    d.parcels.filter((p) => p.status === 'delivered').forEach((p) => { if (r() < 0.58) { const x = r(); const stars = x < 0.62 ? 5 : x < 0.88 ? 4 : x < 0.95 ? 3 : x < 0.98 ? 2 : 1; const pool = comments[stars]; p.rating = { stars: p.onTime === false && stars > 3 ? 3 : stars, comment: r() < 0.45 ? pool[Math.floor(r() * pool.length)] : '', tags: [], t: p.deliveredAt + (20 + r() * 300) * 60e3 }; } });
    // weekly payouts for every completed week
    const thisWeek = PC.weekStart();
    for (let w = thisWeek - 7 * 7 * DAY; w < thisWeek; w += 7 * DAY) {
      d.riders.forEach((rd) => { const items = PC.earnItems(rd.id, d).filter((x) => !x.paid && x.t >= w && x.t < w + 7 * DAY); if (items.length) { const po = PC.payRider(rd.id, { deductCash: false, t: w + 7 * DAY + 10 * 3600e3, items, by: 'Grace Wambui' }, d); po.from = w; po.to = w + 7 * DAY - 1; } });
      // older items before the window
    }
    d.riders.forEach((rd) => { const old = PC.earnItems(rd.id, d).filter((x) => !x.paid && x.t < thisWeek - 7 * 7 * DAY); markPaid(old, 'opening'); });
    d.riderPayouts.sort((a, b) => b.t - a.t);
    d.templates.delivered.text = 'Delivered: {waybill} to {receiver} in {area} at {time}. Proof: {proof}. Rate your delivery: {link}';
    return d;
  };

  /* ================= RIDER PAY screen ================= */
  PC.route('pay', { title: 'Rider pay', render(main) {
    const st = { tab: 'due' };
    main.innerHTML = PC.pageHead('Rider pay', 'Per-job earnings, worked out from each pickup and delivery, and paid weekly by M-Pesa <span class="demo-tag">demo B2C</span>', `<button class="btn" id="pyRates">${icon('settings')}Pay rates</button><button class="btn" id="pyX">${icon('file-spreadsheet')}Excel</button><button class="btn primary" id="pyAll">${icon('send')}Pay everyone due</button>`) + '<div class="kpis" id="pyK" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div><div class="seg" id="pyT" style="margin-bottom:12px"><button data-t="due" class="on">Due now</button><button data-t="history">Payouts</button></div><div id="pyB"></div>';
    const draw = () => {
      const d = D(); const ws = PC.weekStart();
      const rows = d.riders.map((r) => { const items = PC.earnItems(r.id); const un = items.filter((x) => !x.paid); const wk = items.filter((x) => x.t >= ws); return { r, un, due: un.reduce((s, x) => s + x.amount, 0), week: wk.reduce((s, x) => s + x.amount, 0), jobs: wk.length, short: PC.cashShort(r.id), rating: PC.riderRating(r) }; });
      const paid30 = (d.riderPayouts || []).filter((x) => x.t > Date.now() - 30 * DAY).reduce((s, x) => s + x.net, 0);
      $('#pyK', main).innerHTML = [['Due to riders now', kes(rows.reduce((s, x) => s + x.due, 0)), rows.filter((x) => x.due).length + ' riders'], ['Earned this week', kes(rows.reduce((s, x) => s + x.week, 0)), rows.reduce((s, x) => s + x.jobs, 0) + ' jobs since Monday'], ['Unremitted COD cash', kes(rows.reduce((s, x) => s + x.short, 0)), 'can be deducted from pay'], ['Paid out, 30 days', kes(paid30), 'M-Pesa B2C']].map(([l, v, s]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${s}</div></div>`).join('');
      $$('#pyT button', main).forEach((b) => b.classList.toggle('on', b.dataset.t === st.tab)); const b = $('#pyB', main);
      if (st.tab === 'due') {
        b.innerHTML = '<div class="card" id="pyTbl"></div>';
        PC.table($('#pyTbl', b), { rows, sortKey: 'due', onRow: (x) => detail(x.r), columns: [
          { key: 'name', label: 'Rider', sort: (x) => x.r.name, render: (x) => `<b>${esc(x.r.name)}</b><div class="small muted">${x.r.mode === 'bike' ? 'Motorbike' : 'Van'} · ${esc(PC.nodeName(x.r.branchId))}</div>` },
          { key: 'jobs', label: 'Jobs this week', num: true }, { key: 'week', label: 'Earned this week', num: true, render: (x) => num(x.week) },
          { key: 'rating', label: 'Rating', num: true, cls: 'hide-m', sort: (x) => x.rating.avg, render: (x) => `${x.rating.avg.toFixed(2)} <span class="small muted">(${x.rating.n})</span>` },
          { key: 'short', label: 'Cash held', num: true, render: (x) => (x.short ? `<span class="badge cod">${num(x.short)}</span>` : '—') },
          { key: 'due', label: 'Due now', num: true, render: (x) => `<b>${kes(x.due)}</b>` },
          { key: 'a', label: '', nosort: true, render: (x) => (x.due ? `<button class="btn sm primary" data-pay="${x.r.id}">Pay</button>` : '<span class="badge ok">Paid up</span>') },
        ] });
        $$('[data-pay]', b).forEach((x) => (x.onclick = (e) => { e.stopPropagation(); payModal(PC.rider(x.dataset.pay)); }));
      } else {
        b.innerHTML = '<div class="card" id="pyTbl"></div>';
        PC.table($('#pyTbl', b), { rows: d.riderPayouts || [], sortKey: 't', columns: [{ key: 't', label: 'Paid', render: (x) => PC.fmtWhen(x.t) }, { key: 'r', label: 'Rider', sort: (x) => PC.riderName(x.riderId), render: (x) => esc(PC.riderName(x.riderId)) }, { key: 'period', label: 'Period', cls: 'hide-m', sort: (x) => x.from, render: (x) => PC.fmtDate(x.from) + ' – ' + PC.fmtDate(x.to) }, { key: 'count', label: 'Jobs', num: true }, { key: 'gross', label: 'Gross', num: true, render: (x) => num(x.gross) }, { key: 'deductions', label: 'COD deducted', num: true, render: (x) => (x.deductions ? num(x.deductions) : '—') }, { key: 'net', label: 'Sent', num: true, render: (x) => `<b>${num(x.net)}</b><div class="small mono muted">${esc(x.ref)}</div>` }] });
      }
    };
    const payModal = (r, done) => {
      const un = PC.unpaid(r.id); const gross = un.reduce((s, x) => s + x.amount, 0); const short = PC.cashShort(r.id);
      PC.modal({ title: 'Pay ' + r.name, body: `<dl class="kv"><dt>Jobs</dt><dd>${un.length} (${un.filter((x) => x.kind === 'Delivery').length} deliveries, ${un.filter((x) => x.kind === 'Pickup').length} pickups)</dd><dt>Gross</dt><dd><b>${kes(gross)}</b></dd><dt>COD cash held</dt><dd>${kes(short)}</dd><dt>M-Pesa number</dt><dd class="mono">${esc(PC.phoneFmt(r.phone))}</dd></dl>${short ? `<label class="check" style="margin-top:10px"><input type="checkbox" name="ded" checked>Deduct the unremitted COD cash (${kes(Math.min(short, gross))})</label>` : ''}<p class="small muted" style="margin-top:10px">Sent by M-Pesa B2C from Paybill ${esc(D().tenant.paybill)}. The rider gets an SMS breakdown. <span class="demo-tag">demo</span></p>`,
        actions: [{ label: 'Cancel' }, { label: 'Send M-Pesa', kind: 'primary', icon: 'send', onClick: (el) => { const ded = !!($('[name=ded]', el) || {}).checked; const po = PC.payRider(r.id, { deductCash: ded }); PC.DB.save(); PC.emit('change', 'pay'); PC.toast(`${kes(po.net)} sent to ${r.name.split(' ')[0]} · ${po.ref}`); done && done(); } }] });
    };
    const detail = (r) => {
      const items = PC.earnItems(r.id).slice(0, 60);
      PC.drawer({ title: esc(r.name), sub: 'Earnings statement', wide: true, body: `<div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Job</th><th>Waybill</th><th class="num">km</th><th class="num">Amount</th><th>Paid</th></tr></thead><tbody>${items.map((x) => `<tr><td data-label="Date">${PC.fmtWhen(x.t)}</td><td data-label="Job">${x.kind}${x.bonus ? ` <span class="badge ok">+${x.bonus}</span>` : ''}</td><td data-label="Waybill" class="mono small">${x.parcel.waybill}</td><td data-label="km" class="num">${x.km || '—'}</td><td data-label="Amount" class="num">${num(x.amount)}</td><td data-label="Paid">${x.paid ? (x.paid === 'opening' ? '<span class="muted small">earlier</span>' : `<span class="badge ok">${esc(((D().riderPayouts || []).find((p) => p.id === x.paid) || {}).ref || 'paid')}</span>`) : '<span class="badge cod">Due</span>'}</td></tr>`).join('')}</tbody></table></div>` });
    };
    $$('#pyT button', main).forEach((b) => (b.onclick = () => { st.tab = b.dataset.t; draw(); }));
    $('#pyAll', main).onclick = async () => { const due = D().riders.filter((r) => PC.unpaid(r.id).length); if (!due.length) return PC.toast('Nobody is owed anything', 'info'); if (!(await PC.confirm(`Pay ${due.length} riders?`, 'Each gets their earnings to date by M-Pesa, with unremitted COD cash deducted.', 'Pay everyone', 'primary'))) return; let tot = 0; due.forEach((r) => { tot += PC.payRider(r.id, { deductCash: true }).net; }); PC.DB.save(); PC.emit('change', 'pay'); PC.toast(`${kes(tot)} sent to ${due.length} riders`); };
    $('#pyRates', main).onclick = () => { const p = D().settings.pay; PC.modal({ title: 'Rider pay rates', size: 'lg', body: `<div class="fgrid c4">${['bike', 'van'].map((m) => ['pickup', 'drop', 'perKm', 'freeKm'].map((k) => `<div class="field"><label>${m === 'bike' ? 'Motorbike' : 'Van'}: ${{ pickup: 'per pickup', drop: 'per delivery', perKm: 'per km over free km', freeKm: 'free km' }[k]}</label><input type="number" min="0" name="${m}.${k}" value="${p[m][k]}"></div>`).join('')).join('')}<div class="field"><label>Express bonus</label><input type="number" name="expressBonus" value="${p.expressBonus}"></div><div class="field"><label>COD handling</label><input type="number" name="codHandling" value="${p.codHandling}"></div><div class="field"><label>Failed attempt</label><input type="number" name="failedAttempt" value="${p.failedAttempt}"></div><div class="field"><label>5-star rating bonus</label><input type="number" name="ratingBonus5" value="${p.ratingBonus5}"></div></div><p class="small muted">New rates apply to jobs not yet paid.</p>`, actions: [{ label: 'Cancel' }, { label: 'Save rates', kind: 'primary', onClick: (el) => { $$('input', el).forEach((i) => { const [a, b2] = i.name.split('.'); if (b2) p[a][b2] = Number(i.value); else p[a] = Number(i.value); }); PC.DB.save(); PC.toast('Pay rates saved'); draw(); } }] }); };
    $('#pyX', main).onclick = async () => { const d = D(); const cols = [{ header: 'Rider ID', key: 'id', width: 9 }, { header: 'Rider', key: 'name', width: 20 }, { header: 'Vehicle', key: 'mode', width: 9 }, { header: 'Pickups', key: 'p', width: 9 }, { header: 'Deliveries', key: 'dl', width: 10 }, { header: 'Failed attempts', key: 'f', width: 12 }, { header: 'Pickup rate', key: 'pr', width: 10, fmt: '#,##0' }, { header: 'Delivery pay (incl. km and bonuses)', key: 'dp', width: 18, fmt: '#,##0' }, { header: 'Failed rate', key: 'fr', width: 10, fmt: '#,##0' }, { header: 'Gross due', key: 'g', width: 12, fmt: '#,##0' }, { header: 'COD cash held', key: 'c', width: 12, fmt: '#,##0' }, { header: 'Deduct', key: 'dd', width: 10, fmt: '#,##0' }, { header: 'Net to send', key: 'n', width: 12, fmt: '#,##0' }]; await PC.xlsx('kasi-rider-pay-due.xlsx', [{ name: 'Pay due', title: 'Rider pay due (unpaid jobs)', columns: cols, rows: d.riders.map((r) => { const un = PC.unpaid(r.id); return { id: r.id, name: r.name, mode: r.mode === 'bike' ? 'Motorbike' : 'Van', p: un.filter((x) => x.kind === 'Pickup').length, dl: un.filter((x) => x.kind === 'Delivery').length, f: un.filter((x) => x.kind === 'Failed attempt').reduce((s, x) => s + x.amount, 0) / (d.settings.pay.failedAttempt || 1), pr: d.settings.pay[r.mode].pickup, dp: un.filter((x) => x.kind === 'Delivery').reduce((s, x) => s + x.amount, 0), fr: d.settings.pay.failedAttempt, c: PC.cashShort(r.id) }; }), formulas: { g: (r) => `=D${r}*G${r}+H${r}+F${r}*I${r}`, dd: (r) => `=MIN(J${r},K${r})`, n: (r) => `=J${r}-L${r}` }, totals: { p: 'SUM', dl: 'SUM', f: 'SUM', dp: 'SUM', g: 'SUM', c: 'SUM', dd: 'SUM', n: 'SUM' } }], { company: d.tenant.name + ' (sample data)' }); };
    draw(); PC.live(() => { if (!$('.modal-back') && !$('.drawer-back')) draw(); }, 1500);
  } });
})();
