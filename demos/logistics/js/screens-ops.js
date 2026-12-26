/* Pentarch Courier — operations screens.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const { $, $$, esc, icon, kes, num } = PC; const D = () => PC.DB.data;

  /* ---------- shared bits ---------- */
  PC.live = function (fn, ms = 350) { const token = PC.renderId; const f = PC.debounce(() => { if (PC.renderId === token) fn(); }, ms); PC.on('change', f); PC.cleanup.push(() => PC.off('change', f)); };
  PC.onTick = function (fn0) { const token = PC.renderId; const fn = (n) => { if (PC.renderId === token) fn0(n); }; PC.on('tick', fn); PC.cleanup.push(() => PC.off('tick', fn)); };
  PC.stChip = (p) => `<span class="st ${p.status}">${PC.STAGE_LABEL[p.status]}</span>`;
  PC.svcBadge = (p) => `<span class="badge ${p.service === 'express' ? 'express' : ''}">${esc(D().rates.services[p.service].name)}</span>`;
  PC.stageIndex = (p) => { if (p.status === 'delivered') return 5; if (p.status === 'failed' || p.status === 'returned') return 4; return Math.max(0, PC.STAGES.indexOf(p.status)); };
  PC.isActive = (p) => !['delivered', 'cancelled', 'returned'].includes(p.status);
  PC.slaLeft = (p) => p.dueAt - Date.now();
  PC.slaText = (p) => { if (!PC.isActive(p)) return ''; const ms = PC.slaLeft(p); if (ms < 0) return `<span class="sla late" title="Past the promised time">${PC.durS(-ms)} late</span>`; return `<span class="sla ${ms < 45 * 60e3 ? 'warn' : ''}" title="Time left before the promised delivery time">${PC.durS(ms)} left</span>`; };
  PC.durS = (ms) => { const m = Math.round(ms / 60000); if (m < 60) return m + 'm'; if (m < 1440) return Math.floor(m / 60) + 'h ' + PC.pad(m % 60) + 'm'; return Math.floor(m / 1440) + 'd ' + Math.floor((m % 1440) / 60) + 'h'; };
  PC.riderName = (id) => (id && PC.rider(id) ? PC.rider(id).name : '—');
  PC.stepper = (p) => { const i = PC.stageIndex(p); return `<div class="stepper">${PC.STAGES.map((s, k) => `<div class="s ${k < i || p.status === 'delivered' ? 'done' : ''} ${k === i && p.status !== 'delivered' ? 'now' : ''}">${k === 4 && (p.status === 'failed' || p.status === 'returned') ? PC.STAGE_LABEL[p.status] : PC.STAGE_LABEL[s]}</div>`).join('')}</div>`; };
  PC.pageHead = (title, sub, actions = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="actions">${actions}</div></div>`;
  PC.areaOptions = (sel, { upcountry = true, blank = false } = {}) => {
    const zones = { West: [], East: [], South: [] };
    Object.entries(PC.AREAS).forEach(([id, a]) => zones[a[3]].push([id, a[0]]));
    let h = blank ? '<option value="">Choose area…</option>' : '';
    for (const [z, list] of Object.entries(zones)) h += `<optgroup label="Nairobi ${z}">${list.sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`;
    if (upcountry) h += `<optgroup label="Upcountry (branch network)">${PC.UPCOUNTRY.map((id) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(PC.DB.get('branches', id).town)}</option>`).join('')}</optgroup>`;
    return h;
  };

  /* ================= OVERVIEW ================= */
  PC.route('overview', { title: 'Overview', render(main) {
    const draw = () => {
      const d = D(); const t0 = PC.startOfDay(); const ps = d.parcels;
      const today = ps.filter((p) => p.createdAt >= t0); const delToday = ps.filter((p) => p.deliveredAt >= t0);
      const active = ps.filter(PC.isActive);
      const wk = ps.filter((p) => p.deliveredAt >= t0 - 7 * 864e5); const ot = wk.length ? wk.filter((p) => p.onTime).length / wk.length : 0;
      const codToday = ps.filter((p) => p.cod.collected && p.cod.at >= t0).reduce((s, p) => s + p.cod.amount, 0);
      const revToday = today.reduce((s, p) => s + p.price.subtotal, 0);
      const late = active.filter((p) => PC.slaLeft(p) < 0); const risk = active.filter((p) => { const m = PC.slaLeft(p); return m >= 0 && m < 45 * 60e3; });
      const failed = ps.filter((p) => p.status === 'failed'); const unassigned = ps.filter((p) => PC.needsPickup(p) || PC.needsDelivery(p));
      const cashHeld = d.riders.reduce((s, r) => s + (r.codCash || 0), 0);
      const days = []; for (let i = 13; i >= 0; i--) days.push(t0 - i * 864e5);
      const svcKeys = ['express', 'sameday', 'nextday', 'upcountry'];
      const series = svcKeys.map((k, si) => ({ name: d.rates.services[k].name, cls: 's' + (si + 1), data: days.map((ds) => ps.filter((p) => p.service === k && p.createdAt >= ds && p.createdAt < ds + 864e5).length) }));
      const attention = [...failed.map((p) => [p, 'Delivery failed: ' + (p.failReason || '')]), ...late.map((p) => [p, 'Past promised time']), ...risk.map((p) => [p, 'Due within 45 min'])].slice(0, 8);
      const feed = ps.flatMap((p) => p.events.filter((e) => e.t >= t0 && e.s !== 'note').map((e) => ({ p, e }))).sort((a, b) => b.e.t - a.e.t).slice(0, 9);
      const byHub = d.branches.filter((b) => !PC.isUp(b.id)).map((b) => [b, active.filter((p) => p.hubId === b.id && ['hub', 'transit'].includes(p.status)).length]);
      const maxHub = Math.max(1, ...byHub.map((x) => x[1]));
      main.querySelector('#ovKpis').innerHTML = [
        ['Booked today', num(today.length), `${today.filter((p) => p.accountId).length} from business accounts`],
        ['In the network', num(active.length), `${unassigned.length} waiting for a rider`],
        ['Delivered today', num(delToday.length), `${delToday.filter((p) => p.onTime).length} on time`],
        ['On-time, 7 days', (ot * 100).toFixed(1) + '%', `${wk.length} deliveries`],
        ['COD collected today', kes(codToday), `${kes(cashHeld)} cash with riders`],
        ['Revenue today', kes(revToday), 'excl. VAT'],
      ].map(([l, v, s]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${s}</div></div>`).join('');
      $('#ovAttn', main).innerHTML = attention.length ? attention.map(([p, why]) => `<div class="fleet-list"><div class="it" data-p="${p.id}"><span class="st ${p.status}"></span><div class="meta"><div><span class="wb">${p.waybill}</span> · ${esc(PC.areaName(p.to))}</div><div class="small muted">${esc(why)} · ${esc(p.receiver.name)}</div></div>${PC.slaText(p)}</div></div>`).join('') : `<div class="empty-state">${icon('circle-check')}<p>Nothing late or failed right now.</p></div>`;
      $('#ovChart', main).innerHTML = PC.barChart({ labels: days.map((x) => new Date(x).getDate() + ' ' + PC.MONTHS[new Date(x).getMonth()]), series });
      $('#ovHubs', main).innerHTML = byHub.map(([b, n]) => `<div class="r"><span>${esc(b.name.replace(' branch', ''))}</span><span class="track"><i style="width:${(n / maxHub) * 100}%"></i></span><span class="num mono">${n}</span></div>`).join('');
      $('#ovFeed', main).innerHTML = `<ul class="timeline">${feed.map(({ p, e }, i) => `<li class="${i ? '' : 'first'}" data-p="${p.id}" style="cursor:pointer"><div class="t">${PC.fmtTime(e.t)} · <span class="wb">${p.waybill}</span></div><div class="h">${PC.STAGE_LABEL[e.s] || e.s}</div><div class="n">${esc(e.note)}</div></li>`).join('')}</ul>`;
      $$('[data-p]', main).forEach((el) => (el.onclick = () => PC.openParcel(el.dataset.p)));
    };
    main.innerHTML = PC.pageHead('Good ' + (new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening') + ', Grace', `Operations for ${esc(D().tenant.name)} · ${PC.fmtDate(Date.now())}`, `<a class="btn" href="#/dispatch">${icon('route')}Dispatch board</a><a class="btn primary" href="#/book">${icon('package-plus')}New booking</a>`) +
      `<div class="kpis" id="ovKpis"></div>
      <div class="layout-2">
        <div class="stack">
          <div class="card"><header><h3>Live fleet</h3><span class="sub">Riders, shuttles and linehaul on real Nairobi roads</span><span class="sp"></span><span class="demo-tag">demo GPS</span><a class="btn sm" href="#/map">Open map${icon('arrow-right')}</a></header><div class="pad" style="padding:0"><div class="map" id="ovMap" style="border:0;border-radius:0 0 10px 10px;height:360px"></div></div></div>
          <div class="card"><header><h3>Bookings, last 14 days</h3><span class="sub">by service</span></header><div class="pad" id="ovChart"></div></div>
        </div>
        <div class="stack">
          <div class="card" id="ovAttnCard"><header><h3>Needs attention</h3><span class="sp"></span><a class="btn sm ghost" href="#/parcels?status=failed">Exceptions</a></header><div id="ovAttn"></div></div>
          <div class="card"><header><h3>Parcels at each hub</h3></header><div class="pad bars-h" id="ovHubs"></div></div>
          <div class="card"><header><h3>Today's activity</h3></header><div class="pad" id="ovFeed" style="max-height:360px;overflow:auto"></div></div>
        </div>
      </div>`;
    draw();
    const m = PC.makeMap($('#ovMap', main), { zoom: 11 });
    PC.onTick((now) => m.update(now)); PC.live(draw); PC.cleanup.push(() => m.map.remove());
  } });

  /* ================= BOOKING ================= */
  PC.route('book', { title: 'New booking', render(main) {
    const d = D(); const q = PC.current.query; const preAcc = q.get('account') || '';
    main.innerHTML = PC.pageHead('New booking', 'Price updates as you type. The receiver gets a tracking link by ' + (d.settings.channel === 'whatsapp' ? 'WhatsApp' : 'SMS') + ' <span class="demo-tag">demo</span>') +
    `<form class="layout-2b" id="bkForm" novalidate>
      <div class="stack">
        <div class="card"><header><h3>Customer</h3></header><div class="pad fgrid">
          <div class="field full"><label for="bkAcc">Billing</label><select id="bkAcc" name="accountId"><option value="">Walk-in customer (pay now)</option>${d.accounts.map((a) => `<option value="${a.id}" ${a.id === preAcc ? 'selected' : ''}>${esc(a.name)} · account, ${a.discountPct}% discount</option>`).join('')}</select></div>
        </div></div>
        <div class="grid2">
          <div class="party"><h4><span class="dot"></span>Sender</h4><div class="stack">
            <div class="field"><label>Name or business</label><input name="sName" required autocomplete="off"></div>
            <div class="field"><label>Phone</label><input name="sPhone" type="tel" required placeholder="0712 345 678"></div>
            <div class="field"><label>Pickup area</label><select name="sArea" required>${PC.areaOptions('kilimani', { upcountry: false })}</select></div>
            <div class="field"><label>Street, building, landmark</label><input name="sAddr" required></div>
          </div></div>
          <div class="party to"><h4><span class="dot"></span>Receiver</h4><div class="stack">
            <div class="field"><label>Name</label><input name="rName" required autocomplete="off"></div>
            <div class="field"><label>Phone</label><input name="rPhone" type="tel" required placeholder="0722 000 000"></div>
            <div class="field"><label>Delivery area</label><select name="rArea" required>${PC.areaOptions('', { blank: true })}</select></div>
            <div class="field"><label>Street, building, landmark</label><input name="rAddr" required placeholder="e.g. Rhapta Rd, Westlands Sq, 4th floor"></div>
          </div></div>
        </div>
        <div class="card"><header><h3>Parcel</h3></header><div class="pad fgrid c4">
          <div class="field full"><label>Contents</label><input name="contents" placeholder="e.g. Skincare set" required></div>
          <div class="field"><label>Weight (kg)</label><input name="weightKg" type="number" min="0.1" step="0.1" value="1.5" required></div>
          <div class="field"><label>Pieces</label><input name="pieces" type="number" min="1" step="1" value="1"></div>
          <div class="field"><label>Size L × W × H (cm)</label><div class="row" style="flex-wrap:nowrap;gap:4px"><input name="l" type="number" min="1" value="30" aria-label="Length"><input name="w" type="number" min="1" value="20" aria-label="Width"><input name="h" type="number" min="1" value="10" aria-label="Height"></div></div>
          <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="fragile">Fragile</label></div>
          <div class="field full"><span class="lbl">Service</span><div class="svc-pick" id="svcPick">
            ${['express', 'sameday', 'nextday', 'upcountry'].map((k) => `<label><input type="radio" name="service" value="${k}" ${k === 'sameday' ? 'checked' : ''}><b>${esc(d.rates.services[k].name)}</b><span>${{ express: 'Collected now, delivered in 3 h', sameday: 'Delivered by 7 pm', nextday: 'Cheapest, by noon tomorrow', upcountry: 'Via our branch network' }[k]}</span></label>`).join('')}
          </div></div>
        </div></div>
        <div class="card"><header><h3>Payment, cash on delivery and cover</h3></header><div class="pad fgrid c3">
          <div class="field"><label>Collect from receiver (COD), KES</label><input name="codAmount" type="number" min="0" step="50" value="0"><span class="hint">Rider collects by M-Pesa or cash; paid out to the sender.</span></div>
          <div class="field"><label>Declared value, KES</label><input name="declaredValue" type="number" min="0" step="100" value="0"></div>
          <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="insure">Insure at ${d.rates.insurancePct}% of value</label></div>
          <div class="field" id="payWrap"><label>Delivery charge paid by</label><select name="payment"><option value="mpesa">M-Pesa STK push (demo)</option><option value="cash">Cash at counter</option><option value="cod-deduct">Deduct from COD</option></select></div>
          <div class="field full"><label>Notes for the rider</label><input name="notes" placeholder="Gate code, call before arrival…"></div>
        </div></div>
      </div>
      <div class="card quote-card" id="quoteCard"><header><h3>Quote</h3><span class="sp"></span><span class="mono small muted" id="qZone"></span></header><div class="pad"><div class="quote-lines" id="qLines"></div></div>
        <footer style="flex-direction:column;align-items:stretch"><button class="btn primary lg block" type="submit">${icon('package-check')}Book and print label</button><button class="btn block" type="button" id="bkSave">Book without printing</button></footer></div>
    </form>`;
    const f = $('#bkForm', main);
    const fill = () => { const a = d.accounts.find((x) => x.id === f.accountId.value); if (a) { f.sName.value = a.name; f.sPhone.value = PC.phoneFmt(a.phone); f.sArea.value = a.area; f.sAddr.value = a.street; } else if (f.sName.value && d.accounts.some((x) => x.name === f.sName.value)) { f.sName.value = ''; f.sPhone.value = ''; f.sAddr.value = ''; } $('#payWrap', main).classList.toggle('hide', !!a); };
    f.accountId.onchange = () => { fill(); quote(); };
    let last = null;
    const read = () => { const v = PC.formData(f); return { accountId: v.accountId || null, sender: { name: v.sName, phone: PC.normPhone(v.sPhone), area: v.sArea, address: v.sAddr, contact: '' }, receiver: { name: v.rName, phone: PC.normPhone(v.rPhone), area: v.rArea, address: v.rAddr }, weightKg: Number(v.weightKg) || 0.1, pieces: Number(v.pieces) || 1, dims: { l: Number(v.l) || 1, w: Number(v.w) || 1, h: Number(v.h) || 1 }, fragile: v.fragile, service: v.service, codAmount: Number(v.codAmount) || 0, declaredValue: Number(v.declaredValue) || 0, insure: v.insure, payment: v.payment, notes: v.notes, contents: v.contents }; };
    const quote = () => {
      const b = read(); const up = PC.isUp(b.receiver.area);
      $$('#svcPick input', main).forEach((i) => { i.disabled = up ? i.value !== 'upcountry' : i.value === 'upcountry'; });
      if (up) f.service.value = 'upcountry'; else if (f.service.value === 'upcountry' || !f.service.value) f.service.value = 'sameday';
      b.service = f.service.value;
      const acc = d.accounts.find((a) => a.id === b.accountId);
      if (!b.receiver.area) { $('#qLines', main).innerHTML = '<p class="muted">Choose the delivery area to see the price.</p>'; $('#qZone', main).textContent = ''; last = null; return; }
      const qq = PC.quote({ from: b.sender.area, to: b.receiver.area, parcel: { weightKg: b.weightKg, dims: b.dims, pieces: b.pieces }, service: b.service, codAmount: b.codAmount, declaredValue: b.declaredValue, insure: b.insure, fragile: b.fragile, discountPct: acc ? acc.discountPct : 0 });
      last = qq;
      $('#qZone', main).textContent = up ? 'Upcountry' : `${qq.zoneFrom} → ${qq.zoneTo}`;
      $('#qLines', main).innerHTML = qq.lines.map((l) => `<div class="l"><span>${esc(l.label)}</span><span>${l.amount < 0 ? '−' : ''}${num(Math.abs(l.amount))}</span></div>`).join('') +
        `<div class="l"><span>VAT ${d.rates.vatPct}%</span><span>${num(qq.vat)}</span></div><div class="l tot"><span>Total</span><span>${kes(qq.total)}</span></div>
        <div class="kv small" style="margin-top:12px"><dt>Road distance</dt><dd>${qq.km} km</dd><dt>Chargeable weight</dt><dd>${qq.chargeableKg} kg (${qq.weightBasis})</dd><dt>Promised by</dt><dd>${PC.fmtWhen(Date.now() + qq.etaMinutes * 60e3)}</dd>${b.codAmount ? `<dt>COD to collect</dt><dd><b>${kes(b.codAmount)}</b></dd>` : ''}${acc ? `<dt>Billing</dt><dd>On ${esc(acc.name)}'s monthly invoice</dd>` : ''}</div>`;
    };
    f.addEventListener('input', PC.debounce(quote, 120)); f.addEventListener('change', quote);
    fill(); quote();
    const submit = async (print) => {
      if (!PC.validate(f)) { PC.toast('Fill in the highlighted fields', 'err'); return; }
      const b = read(); if (!last) return;
      if (b.sender.area === b.receiver.area && b.sender.address === b.receiver.address) { PC.toast('Sender and receiver addresses are the same', 'err'); return; }
      const finish = (ref) => { if (ref) b.paidRef = ref; const p = PC.createBooking(Object.assign(b, { channel: 'Grace Wambui (counter)' })); PC.bookedModal(p, print); };
      if (!b.accountId && b.payment === 'mpesa') PC.stkPush(b.sender.phone, last.total, 'Waybill payment', finish); else finish();
    };
    f.onsubmit = (e) => { e.preventDefault(); submit(true); };
    $('#bkSave', main).onclick = () => submit(false);
  } });

  PC.stkPush = function (phone, amount, what, done) {
    const m = PC.modal({ title: 'M-Pesa payment', size: 'sm', dismiss: false, body: `<div class="stack" style="align-items:center;text-align:center"><div class="row" style="justify-content:center"><span class="demo-tag">demo · Daraja STK push</span></div><p>Prompt sent to <b class="mono">${esc(PC.phoneFmt(phone))}</b> for <b>${kes(amount)}</b>.<br><span class="muted">${esc(what)} · Paybill ${esc(D().tenant.paybill)}</span></p><div class="prog" style="width:100%"><i id="stkBar" style="width:5%;transition:width 2.6s linear"></i></div><p class="muted small" id="stkMsg">Waiting for the customer to enter their M-Pesa PIN…</p></div>`, actions: [{ label: 'Cancel', onClick: () => { clearTimeout(tm); } }] });
    setTimeout(() => { const b = $('#stkBar', m.el); if (b) b.style.width = '100%'; }, 50);
    const tm = setTimeout(() => { const ref = PC.mpesaRef(); $('#stkMsg', m.el).innerHTML = `Confirmed · M-Pesa ref <b class="mono">${ref}</b>`; setTimeout(() => { m.close(); done(ref); }, 700); }, 2800);
  };

  PC.bookedModal = function (p, print) {
    PC.modal({ title: 'Parcel booked', size: 'lg', body: `<div class="grid2"><div class="stack"><div><div class="muted small">Waybill</div><div class="wb" style="font-size:22px">${p.waybill}</div></div><div class="kv"><dt>To</dt><dd>${esc(p.receiver.name)}, ${esc(PC.areaName(p.to))}</dd><dt>Service</dt><dd>${esc(D().rates.services[p.service].name)}</dd><dt>Charge</dt><dd>${kes(p.price.total)}${p.paidRef ? ` · paid, ref <span class="mono">${p.paidRef}</span>` : p.payment === 'account' ? ' · on account' : ''}</dd>${p.cod.amount ? `<dt>COD</dt><dd>${kes(p.cod.amount)}</dd>` : ''}<dt>Receiver OTP</dt><dd class="mono">${p.otp} <span class="muted small">(sent at dispatch)</span></dd></div><p class="muted small">${PC.needsPickup(p) ? 'Waiting on the dispatch board. Auto-dispatch assigns the nearest rider after ' + D().settings.autoAssignSec + ' s if nobody picks it.' : ''}</p></div>
      <div class="waybill-prev">${PC.labelHtml(p).replace('class="label"', 'class="label" style="width:100%;height:auto;border:0;padding:0;font:11px/1.35 Schibsted Grotesk,sans-serif"')}</div></div>`,
      actions: [{ label: 'Track', icon: 'locate-fixed', onClick: () => PC.go('#/track/' + p.waybill) }, { label: 'Print waybill', icon: 'file-text', onClick: () => { PC.printWaybill(p); return false; } }, { label: 'Print label', icon: 'printer', onClick: () => { PC.printLabels([p]); return false; } }, { label: 'Book another', kind: 'primary', icon: 'plus', onClick: () => PC.go('#/book') }],
      onOpen: (el) => { const s = el.querySelector('.label'); if (s) { s.querySelectorAll('.bar svg').forEach((x) => { x.style.width = '100%'; x.style.height = '60px'; }); s.querySelectorAll('.qr svg').forEach((x) => { x.style.width = '80px'; x.style.height = '80px'; }); } } });
    if (print) setTimeout(() => PC.printLabels([p]), 400);
  };

  /* ================= PARCELS ================= */
  PC.route('parcels', { title: 'Parcels', render(main) {
    const d = D(); const q = PC.current.query;
    const st = { status: q.get('status') || 'all', search: q.get('q') || '', svc: '', hub: '', range: q.get('range') || '30', sel: new Set() };
    main.innerHTML = PC.pageHead('Parcels', 'Every booking, with its full scan history and proof of delivery', `<button class="btn" id="pLabels" disabled>${icon('printer')}Print labels</button><button class="btn" id="pCsv">${icon('download')}CSV</button><button class="btn" id="pXlsx">${icon('file-spreadsheet')}Excel</button><a class="btn primary" href="#/book">${icon('plus')}New booking</a>`) +
      `<div class="chips" id="pChips" style="margin-bottom:10px"></div>
      <div class="toolbar"><input type="search" id="pSearch" placeholder="Search waybill, name, phone, area" value="${esc(st.search)}"><select id="pSvc"><option value="">All services</option>${Object.entries(d.rates.services).map(([k, s]) => `<option value="${k}">${esc(s.name)}</option>`).join('')}</select><select id="pHub"><option value="">All branches</option>${d.branches.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select><select id="pRange"><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="9999">All time</option></select></div>
      <div class="card" id="pTable"></div>`;
    $('#pRange', main).value = st.range;
    const filtered = () => {
      const from = st.range === '1' ? PC.startOfDay() : Date.now() - Number(st.range) * 864e5; const s = st.search.toLowerCase().replace(/\s/g, '');
      return d.parcels.filter((p) => (st.range === '9999' || p.createdAt >= from || PC.isActive(p)) && (!st.svc || p.service === st.svc) && (!st.hub || p.hubId === st.hub || PC.areaHub(p.from) === st.hub) && (!s || (p.waybill + p.receiver.name + p.receiver.phone + p.sender.name + p.sender.phone + PC.areaName(p.to) + PC.areaName(p.from)).toLowerCase().replace(/\s/g, '').includes(s) || PC.phoneFmt(p.receiver.phone).replace(/\s/g, '').includes(s)));
    };
    let tbl;
    const draw = () => {
      const base = filtered(); const groups = { all: base.length, active: base.filter(PC.isActive).length };
      ['booked', 'picked', 'hub', 'transit', 'out', 'delivered', 'failed'].forEach((k) => (groups[k] = base.filter((p) => p.status === k).length));
      $('#pChips', main).innerHTML = [['all', 'All'], ['active', 'In progress'], ['booked', 'Booked'], ['picked', 'Picked up'], ['hub', 'At hub'], ['transit', 'In transit'], ['out', 'Out for delivery'], ['delivered', 'Delivered'], ['failed', 'Failed']].map(([k, l]) => `<button class="chip ${st.status === k ? 'on' : ''}" data-s="${k}">${l}<span class="n">${groups[k]}</span></button>`).join('');
      $$('#pChips .chip', main).forEach((c) => (c.onclick = () => { st.status = c.dataset.s; draw(); }));
      const rows = base.filter((p) => st.status === 'all' || (st.status === 'active' ? PC.isActive(p) : p.status === st.status));
      const cols = [
        { key: 'sel', label: '<input type="checkbox" id="pAll" aria-label="Select all">', nosort: true, render: (p) => `<input type="checkbox" class="psel" data-id="${p.id}" ${st.sel.has(p.id) ? 'checked' : ''} aria-label="Select ${p.waybill}">` },
        { key: 'waybill', label: 'Waybill', render: (p) => `<span class="wb">${p.waybill}</span>` },
        { key: 'createdAt', label: 'Booked', cls: 'hide-m', render: (p) => PC.fmtWhen(p.createdAt) },
        { key: 'route', label: 'Route', sort: (p) => PC.areaName(p.to), render: (p) => `${esc(PC.areaName(p.from))} ${icon('arrow-right')} <b>${esc(PC.areaName(p.to))}</b>` },
        { key: 'recv', label: 'Receiver', sort: (p) => p.receiver.name, render: (p) => `${esc(p.receiver.name)}<div class="small muted mono">${esc(PC.phoneFmt(p.receiver.phone))}</div>` },
        { key: 'service', label: 'Service', render: PC.svcBadge, cls: 'hide-m' },
        { key: 'status', label: 'Status', sort: (p) => PC.stageIndex(p), render: (p) => PC.stChip(p) + (PC.isActive(p) ? '<div>' + PC.slaText(p) + '</div>' : '') },
        { key: 'cod', label: 'COD', num: true, sort: (p) => p.cod.amount, render: (p) => (p.cod.amount ? `<span class="badge cod">${num(p.cod.amount)}</span>` : '<span class="muted">—</span>') },
        { key: 'price', label: 'Charge', num: true, cls: 'hide-m', sort: (p) => p.price.total, render: (p) => num(p.price.total) },
        { key: 'rider', label: 'Rider', sort: (p) => PC.riderName(p.deliveryRiderId || p.pickupRiderId), render: (p) => esc(PC.riderName(p.status === 'booked' || p.status === 'picked' ? p.pickupRiderId : p.deliveryRiderId)) },
      ];
      tbl = PC.table($('#pTable', main), { columns: cols, rows, sortKey: 'createdAt', onRow: (p) => PC.openParcel(p.id), empty: 'No parcels match these filters.' });
      bindSel();
    };
    const bindSel = () => {
      $$('.psel', main).forEach((c) => (c.onchange = () => { c.checked ? st.sel.add(c.dataset.id) : st.sel.delete(c.dataset.id); upd(); }));
      const all = $('#pAll', main); if (all) all.onchange = () => { $$('.psel', main).forEach((c) => { c.checked = all.checked; all.checked ? st.sel.add(c.dataset.id) : st.sel.delete(c.dataset.id); }); upd(); };
    };
    const upd = () => { const b = $('#pLabels', main); b.disabled = !st.sel.size; b.innerHTML = icon('printer') + (st.sel.size ? `Print ${st.sel.size} label${st.sel.size > 1 ? 's' : ''}` : 'Print labels'); };
    $('#pSearch', main).oninput = PC.debounce((e) => { st.search = e.target.value; draw(); }, 150);
    $('#pSvc', main).onchange = (e) => { st.svc = e.target.value; draw(); };
    $('#pHub', main).onchange = (e) => { st.hub = e.target.value; draw(); };
    $('#pRange', main).onchange = (e) => { st.range = e.target.value; draw(); };
    $('#pLabels', main).onclick = () => PC.printLabels([...st.sel].map(PC.parcel).filter(Boolean));
    $('#pCsv', main).onclick = () => { const rows = filtered(); PC.csv('parcels.csv', ['Waybill', 'Booked', 'Account', 'Sender', 'From', 'Receiver', 'Receiver phone', 'To', 'Service', 'Status', 'Weight kg', 'COD', 'Net', 'VAT', 'Total', 'Delivered', 'On time'], rows.map((p) => [p.waybill, PC.fmtDT(p.createdAt), p.accountId || 'Walk-in', p.sender.name, PC.areaName(p.from), p.receiver.name, p.receiver.phone, PC.areaName(p.to), d.rates.services[p.service].name, PC.STAGE_LABEL[p.status], p.weightKg, p.cod.amount, p.price.subtotal, p.price.vat, p.price.total, p.deliveredAt ? PC.fmtDT(p.deliveredAt) : '', p.deliveredAt ? (p.onTime ? 'Yes' : 'No') : ''])); };
    $('#pXlsx', main).onclick = () => { const days = Number(st.range); PC.exportOpsWorkbook(days === 1 ? PC.startOfDay() : Date.now() - days * 864e5, Date.now() + 1, days === 9999 ? 'all-time' : days === 1 ? 'today' : `last-${days}-days`); };
    draw(); PC.live(() => { if (!$('.drawer-back')) draw(); }, 800);
  } });

  /* ---------- parcel drawer ---------- */
  PC.openParcel = function (id) {
    const p = PC.parcel(id); if (!p) return;
    const d = D(); const acc = d.accounts.find((a) => a.id === p.accountId);
    const msgs = d.messages.filter((m) => m.parcelId === p.id);
    const canAssign = PC.needsPickup(p) || PC.needsDelivery(p) || (p.status === 'booked' && p.pickupRiderId) || (p.ready && p.deliveryRiderId && p.status !== 'out');
    const trip = d.trips.find((t) => !t.done && t.parcels.includes(p.id));
    const body = `${PC.stepper(p)}
      <div class="row" style="margin:12px 0 4px">${PC.svcBadge(p)}${p.cod.amount ? `<span class="badge cod">COD ${kes(p.cod.amount)}</span>` : ''}${p.fragile ? '<span class="badge err">Fragile</span>' : ''}${p.insured ? '<span class="badge info">Insured</span>' : ''}${acc ? `<span class="badge">${esc(acc.name)}</span>` : '<span class="badge">Walk-in</span>'}<span class="sp"></span>${PC.slaText(p)}</div>
      ${trip ? `<div class="card" style="margin-top:10px;box-shadow:none"><div class="pad"><div class="row"><b>${esc(trip.riderId ? PC.rider(trip.riderId).name : trip.label)}</b><span class="muted">${esc(PC.tripVerb(trip))}</span><span class="sp"></span><span class="mono small">ETA ${PC.fmtTime(Date.now() + PC.tripEta(trip))}</span></div><div class="prog"><i style="width:${PC.tripProgress(trip) * 100}%"></i></div></div></div>` : ''}
      <div class="row" style="margin-top:12px">
        <button class="btn sm" data-a="label">${icon('printer')}Label</button><button class="btn sm" data-a="waybill">${icon('file-text')}Waybill</button><button class="btn sm" data-a="copy">${icon('copy')}Tracking link</button><a class="btn sm" href="#/track/${p.waybill}">${icon('locate-fixed')}Public page</a>
        ${canAssign ? `<button class="btn sm primary" data-a="assign">${icon('bike')}${(p.status === 'booked' ? p.pickupRiderId : p.deliveryRiderId) ? 'Reassign' : 'Assign'} rider</button>` : ''}
        ${p.status === 'failed' ? `<button class="btn sm primary" data-a="retry">${icon('refresh-cw')}Reattempt</button><button class="btn sm" data-a="rts">Return to sender</button>` : ''}
        ${p.status === 'booked' ? `<button class="btn sm" data-a="edit">${icon('pencil')}Edit receiver</button><button class="btn sm danger" data-a="cancel">Cancel</button>` : ''}
        ${['cancelled'].includes(p.status) ? `<button class="btn sm danger" data-a="delete">${icon('trash-2')}Delete</button>` : ''}
      </div>
      <div class="section"><h4>Sender and receiver</h4><div class="grid2"><dl class="kv" style="grid-template-columns:70px 1fr"><dt>From</dt><dd><b>${esc(p.sender.name)}</b><br>${esc(p.sender.address)}, ${esc(PC.areaName(p.from))}<br><a class="mono" href="tel:${esc(p.sender.phone)}">${esc(PC.phoneFmt(p.sender.phone))}</a></dd></dl><dl class="kv" style="grid-template-columns:70px 1fr"><dt>To</dt><dd><b>${esc(p.receiver.name)}</b><br>${esc(p.receiver.address)}, ${esc(PC.areaName(p.to))}<br><a class="mono" href="tel:${esc(p.receiver.phone)}">${esc(PC.phoneFmt(p.receiver.phone))}</a></dd></dl></div></div>
      <div class="section"><h4>Parcel</h4><dl class="kv"><dt>Contents</dt><dd>${esc(p.contents || '—')}</dd><dt>Weight</dt><dd>${p.weightKg} kg × ${p.pieces} · ${p.dims.l}×${p.dims.w}×${p.dims.h} cm · chargeable ${p.price.chargeableKg} kg</dd><dt>Declared value</dt><dd>${p.declaredValue ? kes(p.declaredValue) : '—'}</dd><dt>Promised by</dt><dd>${PC.fmtDT(p.dueAt)}</dd><dt>Receiver OTP</dt><dd class="mono">${p.otp}</dd>${p.notes ? `<dt>Rider notes</dt><dd>${esc(p.notes)}</dd>` : ''}<dt>Riders</dt><dd>Pickup: ${esc(PC.riderName(p.pickupRiderId))} · Delivery: ${esc(PC.riderName(p.deliveryRiderId))}</dd></dl></div>
      <div class="section"><h4>Charges</h4><div class="quote-lines">${p.price.lines.map((l) => `<div class="l"><span>${esc(l.label)}</span><span>${l.amount < 0 ? '−' : ''}${num(Math.abs(l.amount))}</span></div>`).join('')}<div class="l"><span>VAT</span><span>${num(p.price.vat)}</span></div><div class="l tot" style="font-size:15px"><span>Total</span><span>${kes(p.price.total)}</span></div></div><p class="small muted">${p.payment === 'account' ? 'Billed on the monthly invoice' + (p.invoiceId ? ' (' + esc((d.invoices.find((i) => i.id === p.invoiceId) || {}).no || '') + ')' : ' (not yet invoiced)') : 'Paid ' + (p.payment === 'mpesa' ? 'by M-Pesa' + (p.paidRef ? ', ref ' + p.paidRef : '') : p.payment === 'cash' ? 'in cash' : 'from COD')}</p></div>
      ${p.cod.amount ? `<div class="section"><h4>Cash on delivery</h4><dl class="kv"><dt>Amount</dt><dd>${kes(p.cod.amount)}</dd><dt>Status</dt><dd>${p.cod.collected ? `Collected by ${p.cod.method}${p.cod.ref ? ' · ' + p.cod.ref : ''} at ${PC.fmtDT(p.cod.at)}` : 'Not collected yet'}</dd><dt>Remitted</dt><dd>${p.cod.collected ? (p.cod.remitted ? 'Yes' : `<span class="badge cod">Held by ${esc(PC.riderName(p.cod.riderId))}</span>`) : '—'}</dd><dt>Paid to merchant</dt><dd>${p.cod.paidOut ? 'Yes' : 'Not yet'}</dd></dl></div>` : ''}
      ${p.pod ? `<div class="section"><h4>Proof of delivery</h4><div class="grid2"><dl class="kv" style="grid-template-columns:100px 1fr"><dt>Received by</dt><dd>${esc(p.pod.receivedBy)}</dd><dt>Time</dt><dd>${PC.fmtDT(p.pod.t)}${p.pod.offlineSync ? ` <span class="badge info">captured offline, synced ${PC.fmtTime(p.pod.offlineSync)}</span>` : ''}</dd><dt>OTP</dt><dd>${p.pod.otpOk ? '<span class="badge ok">Verified</span>' : 'Not used'}</dd><dt>GPS</dt><dd class="mono small">${p.pod.pos ? p.pod.pos.map((x) => x.toFixed(5)).join(', ') : esc(PC.areaName(p.to))}</dd></dl><div class="stack">${p.pod.signature ? `<div style="height:80px;border:1px solid var(--line);border-radius:8px;background:#fff;padding:4px">${PC.sigEl(p.pod.signature)}</div>` : ''}${p.pod.photo ? `<img class="pod-photo" src="${p.pod.photo}" alt="Delivery photo">` : ''}</div></div></div>` : ''}
      ${p.rating ? `<div class="section"><h4>Customer rating</h4>${PC.stars(p.rating.stars, 18)} <span class="small muted">${PC.fmtDT(p.rating.t)}</span>${p.rating.comment ? `<p style="margin-top:6px">“${esc(p.rating.comment)}”</p>` : ''}${(p.rating.tags || []).map((t) => `<span class="badge">${esc(t)}</span> `).join('')}</div>` : ''}<div class="section"><h4>Scan history</h4><ul class="timeline">${p.events.slice().reverse().map((e, i) => `<li class="${i ? '' : 'first'}"><div class="t">${PC.fmtDT(e.t)}${e.at ? ' · ' + esc(PC.nodeName(e.at)) : ''}</div><div class="h">${e.s === 'note' ? 'Note' : PC.STAGE_LABEL[e.s]}${e.offline ? ` <span class="badge info">recorded offline, synced ${PC.fmtTime(e.offline)}</span>` : ''}</div><div class="n">${esc(e.note)}</div></li>`).join('')}</ul></div>
      <div class="section"><h4>Notifications sent <span class="demo-tag">demo</span></h4>${msgs.length ? msgs.map((m) => `<div style="margin-bottom:10px"><div class="small muted">${m.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${esc(m.toName)} · ${PC.fmtDT(m.t)}</div><div class="bubble">${esc(m.text)}</div></div>`).join('') : '<p class="muted">None yet.</p>'}</div>`;
    const dr = PC.drawer({ title: `<span class="wb" style="font-size:16px">${p.waybill}</span>`, sub: PC.stChip(p) + ' · booked ' + PC.fmtDT(p.createdAt), body, wide: true, onOpen: (el, close) => {
      $$('[data-a]', el).forEach((b) => (b.onclick = async () => {
        const a = b.dataset.a;
        if (a === 'label') PC.printLabels([p]); if (a === 'waybill') PC.printWaybill(p);
        if (a === 'copy') { try { await navigator.clipboard.writeText(PC.trackUrl(p.waybill)); } catch (e) { /* ignore */ } PC.toast('Tracking link copied'); }
        if (a === 'assign') PC.assignModal(p, () => { close(); PC.openParcel(p.id); });
        if (a === 'retry') { PC.reattempt(p.id); PC.toast('Back on the board for another attempt'); close(); PC.openParcel(p.id); }
        if (a === 'rts') { if (await PC.confirm('Return to sender?', 'The parcel will be marked returned and the sender notified.', 'Return')) { PC.returnToSender(p.id); close(); PC.openParcel(p.id); } }
        if (a === 'cancel') { if (await PC.confirm('Cancel this booking?', 'The rider job is removed. Charges are not billed.', 'Cancel booking')) { PC.cancelParcel(p.id); close(); PC.openParcel(p.id); } }
        if (a === 'delete') { if (await PC.confirm('Delete parcel?', 'This removes the record permanently.', 'Delete')) { PC.DB.remove('parcels', p.id); close(); PC.toast('Deleted'); } }
        if (a === 'edit') PC.editReceiver(p, () => { close(); PC.openParcel(p.id); });
      }));
    } });
    return dr;
  };
  PC.editReceiver = function (p, done) {
    PC.modal({ title: 'Edit receiver', body: `<div class="fgrid"><div class="field"><label>Name</label><input name="name" value="${esc(p.receiver.name)}" required></div><div class="field"><label>Phone</label><input name="phone" type="tel" value="${esc(PC.phoneFmt(p.receiver.phone))}" required></div><div class="field full"><label>Address</label><input name="address" value="${esc(p.receiver.address)}" required></div></div><p class="small muted">The delivery area cannot change after booking because the price depends on it. Cancel and rebook instead.</p>`, actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (el) => { if (!PC.validate(el)) return false; const v = PC.formData(el); Object.assign(p.receiver, { name: v.name, phone: PC.normPhone(v.phone), address: v.address }); PC.event(p, 'note', 'Receiver details updated', null); p.status = 'booked'; PC.DB.save(); PC.emit('change', 'parcels'); PC.toast('Receiver updated'); done && done(); } }] });
  };
  PC.assignModal = function (p, done) {
    const kind = p.status === 'booked' ? 'pickup' : 'deliver';
    const c = PC.candidates(p, kind).slice(0, 8);
    PC.modal({ title: (kind === 'pickup' ? 'Assign pickup · ' : 'Assign delivery · ') + p.waybill, size: 'lg', body: `<p class="muted">${kind === 'pickup' ? 'Pickup at ' + esc(PC.areaName(p.from)) : 'Collect at ' + esc(PC.nodeName(p.hubId)) + ', deliver to ' + esc(PC.areaName(p.to))}. Ranked by road ETA and current load (Pentarch Route Engine).</p><div class="table-wrap"><table class="tbl"><thead><tr><th>Rider</th><th>Vehicle</th><th>Branch</th><th class="num">Road ETA</th><th class="num">Distance</th><th class="num">Jobs</th><th></th></tr></thead><tbody>${c.map((v, i) => { const r = PC.rider(v.id); return `<tr><td data-label="Rider"><b>${esc(r.name)}</b>${i === 0 ? ' <span class="badge ok">Best</span>' : ''}</td><td data-label="Vehicle">${r.mode === 'bike' ? 'Motorbike' : 'Van'} · <span class="mono small">${esc(r.plate)}</span></td><td data-label="Branch">${esc(PC.nodeName(r.branchId))}</td><td data-label="Road ETA" class="num">${Math.round(v.etaMinutes)} min</td><td data-label="Distance" class="num">${v.km} km</td><td data-label="Jobs" class="num">${v.jobs}</td><td><button class="btn sm ${i === 0 ? 'primary' : ''}" data-r="${r.id}">Assign</button></td></tr>`; }).join('')}</tbody></table></div>${c.length ? '' : '<p>No riders online.</p>'}`, actions: [{ label: 'Close' }],
      onOpen: (el, close) => $$('[data-r]', el).forEach((b) => (b.onclick = () => { PC.assign(p.id, b.dataset.r, kind); PC.toast(`${PC.rider(b.dataset.r).name} assigned · rider notified in the app`); close(); done && done(); })) });
  };

  /* ================= DISPATCH BOARD ================= */
  PC.route('dispatch', { title: 'Dispatch board', render(main) {
    main.innerHTML = PC.pageHead('Dispatch board', `Auto-dispatch assigns anything left for ${D().settings.autoAssignSec} s <span class="demo-tag">demo clock ${D().settings.speed}×</span>`, `<button class="btn" id="dbAuto">${icon('route')}Auto-assign all</button><a class="btn" href="#/map">${icon('map')}Live map</a>`) +
      `<div class="chips" id="dbRiders" style="margin-bottom:12px"></div><div id="dbExc"></div><div class="board" id="board"></div>`;
    const card = (p, extra = '') => { const rid = p.status === 'booked' || p.status === 'picked' ? p.pickupRiderId : p.deliveryRiderId; const late = PC.isActive(p) && PC.slaLeft(p) < 0; return `<div class="jcard ${p.service === 'express' ? 'express' : ''} ${late ? 'late' : ''}" data-p="${p.id}"><div class="top"><span class="wb">${p.waybill}</span>${p.cod.amount ? '<span class="badge cod">COD</span>' : ''}${PC.slaText(p)}</div><div class="route">${esc(PC.areaName(p.from))} ${icon('arrow-right')} ${esc(PC.areaName(p.to))}</div><div class="muted">${esc(p.receiver.name)} · ${p.weightKg} kg · ${esc(D().rates.services[p.service].name)}</div><div class="foot">${rid ? `<span class="rider">${icon('bike')}${esc(PC.riderName(rid))}</span>` : ''}${extra}</div></div>`; };
    const draw = () => {
      const d = D(); const ps = d.parcels;
      const cols = [
        ['Unassigned pickups', ps.filter(PC.needsPickup), (p) => `<button class="btn sm primary" data-as="${p.id}">Assign</button>`],
        ['Pickups in progress', ps.filter((p) => (p.status === 'booked' && p.pickupRiderId) || p.status === 'picked'), (p) => `<span class="st ${p.status}">${p.status === 'picked' ? 'Picked, to hub' : 'Rider en route'}</span>`],
        ['At hub and in transit', ps.filter((p) => (p.status === 'hub' && !p.ready) || (p.status === 'transit' && !p.ready) || (PC.isUp(p.to) && p.ready && ['transit', 'hub'].includes(p.status))), (p) => `<span class="st ${p.status}">${p.status === 'hub' ? 'Sorting at ' + esc(PC.nodeName(p.hubId).replace(' branch', '').replace(' sort centre', '')) : PC.isUp(p.to) ? 'Linehaul' : 'Shuttle'}</span>`],
        ['Ready for delivery', ps.filter((p) => p.ready && ['hub', 'transit'].includes(p.status) && !PC.isUp(p.to)), (p) => (p.deliveryRiderId ? '<span class="muted small">loading</span>' : `<button class="btn sm primary" data-as="${p.id}">Assign</button>`)],
        ['Out for delivery', ps.filter((p) => p.status === 'out'), (p) => { const r = p.deliveryRiderId && PC.rider(p.deliveryRiderId); return r && r.waiting && r.waiting.parcelId === p.id ? '<span class="badge info">At door</span>' : ''; }],
      ];
      $('#board', main).innerHTML = cols.map(([t, list, ex]) => `<section class="col"><header><h4>${t}</h4><span class="n">${list.length}</span></header><div class="cards">${list.length ? list.sort((a, b) => a.dueAt - b.dueAt).map((p) => card(p, ex(p))).join('') : '<p class="muted small" style="padding:8px">Empty</p>'}</div></section>`).join('');
      const exc = ps.filter((p) => p.status === 'failed');
      $('#dbExc', main).innerHTML = exc.length ? `<div class="card" style="margin-bottom:12px;border-color:color-mix(in srgb,var(--err) 40%,var(--line))"><header><h3 style="color:var(--err)">${icon('triangle-alert')} Exceptions</h3><span class="sub">${exc.length} failed attempt(s) waiting for a decision</span></header><div class="pad" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px">${exc.map((p) => card(p, `<span class="badge err">${esc(p.failReason || 'Failed')}</span><button class="btn sm" data-rt="${p.id}">Reattempt</button>`)).join('')}</div></div>` : '';
      $('#dbRiders', main).innerHTML = d.riders.map((r) => { const t = PC.tripOf(r.id); return `<span class="chip" title="${esc(t ? PC.tripVerb(t) : r.online ? 'Idle at ' + PC.nodeName(r.node) : 'Offline')}" data-rv="${r.id}"><span class="st ${r.online ? (t ? 'out' : 'delivered') : 'booked'}"></span>${esc(r.name.split(' ')[0])}<span class="n">${r.jobs.length}</span></span>`; }).join('');
      $$('.jcard', main).forEach((el) => (el.onclick = (e) => { if (e.target.closest('button')) return; PC.openParcel(el.dataset.p); }));
      $$('[data-as]', main).forEach((b) => (b.onclick = () => PC.assignModal(PC.parcel(b.dataset.as))));
      $$('[data-rt]', main).forEach((b) => (b.onclick = () => { PC.reattempt(b.dataset.rt); PC.toast('Moved to Ready for delivery'); }));
      $$('[data-rv]', main).forEach((b) => (b.onclick = () => PC.go('#/map?sel=' + b.dataset.rv)));
      $('#cntDispatch').textContent = cols[0][1].length + cols[3][1].filter((p) => !p.deliveryRiderId).length;
    };
    $('#dbAuto', main).onclick = () => { const n = PC.autoAssignAll(); PC.toast(n ? `${n} job${n > 1 ? 's' : ''} assigned to the nearest riders` : 'Nothing waiting for a rider', n ? 'ok' : 'info'); };
    draw(); PC.live(() => { if (!$('.modal-back') && !$('.drawer-back')) draw(); }, 500);
    const iv = setInterval(() => { if (!$('.modal-back') && !$('.drawer-back')) draw(); }, 5000); PC.cleanup.push(() => clearInterval(iv));
  } });

  /* ================= LIVE MAP ================= */
  PC.route('map', { title: 'Live map', render(main) {
    const st = { filter: 'all', sel: PC.current.query.get('sel') || null };
    main.innerHTML = PC.pageHead('Live map', `Positions move along OpenStreetMap road geometry <span class="demo-tag">demo GPS · clock ${D().settings.speed}×</span>`, `<div class="seg" id="mFilter"><button data-f="all" class="on">All</button><button data-f="bike">Motorbikes</button><button data-f="van">Vans</button><button data-f="truck">Linehaul</button></div>`) +
      `<div class="layout-2b"><div class="map tall" id="lmap"></div><div class="card"><header><h3>Fleet</h3><span class="sub" id="fCount"></span></header><div class="fleet-list" id="fleet" style="max-height:calc(100vh - 230px);overflow:auto"></div></div></div>`;
    const m = PC.makeMap($('#lmap', main), { zoom: 12, onSelect: (id) => { st.sel = id; list(); } });
    const list = () => {
      const now = Date.now(); const vs = m.vehicleList(now).filter((v) => st.filter === 'all' || v.mode === st.filter);
      const offline = st.filter === 'all' || st.filter === 'bike' || st.filter === 'van' ? D().riders.filter((r) => !r.online && !PC.tripOf(r.id) && (st.filter === 'all' || r.mode === st.filter)) : [];
      $('#fCount', main).textContent = `${vs.filter((v) => v.trip).length} moving · ${vs.filter((v) => !v.trip).length} idle`;
      $('#fleet', main).innerHTML = vs.map((v) => { const t = v.trip; const job = v.rider && v.rider.waiting; return `<div class="it ${st.sel === v.id ? 'sel' : ''}" data-v="${v.id}">${icon(v.mode === 'bike' ? 'bike' : 'truck', 'v')}<div class="meta"><div><b>${esc(v.label)}</b> <span class="muted small mono">${esc(v.sub)}</span></div><div class="small muted">${job ? (job.type === 'drop' ? 'At the door · waiting for proof' : 'At pickup · waiting for scan') : t ? esc(PC.tripVerb(t)) + ' · ETA ' + PC.fmtTime(now + PC.tripEta(t, now)) : 'Idle at ' + esc(PC.nodeName(v.rider ? v.rider.node : ''))}</div>${t ? `<div class="prog"><i style="width:${(PC.tripProgress(t, now) * 100).toFixed(1)}%"></i></div>` : ''}</div>${v.rider ? `<span class="badge">${v.rider.jobs.length} job${v.rider.jobs.length === 1 ? '' : 's'}</span>` : ''}</div>`; }).join('') + offline.map((r) => `<div class="it" style="opacity:.6">${icon('bike', 'v')}<div class="meta"><div><b>${esc(r.name)}</b></div><div class="small muted">Offline</div></div></div>`).join('');
      $$('#fleet [data-v]', main).forEach((el) => (el.onclick = () => { st.sel = el.dataset.v; m.select(st.sel, true); list(); }));
    };
    $$('#mFilter button', main).forEach((b) => (b.onclick = () => { $$('#mFilter button', main).forEach((x) => x.classList.toggle('on', x === b)); st.filter = b.dataset.f; list(); }));
    if (st.sel) setTimeout(() => m.select(st.sel, true), 200);
    let k = 0; PC.onTick((now) => { m.update(now); if (++k % 2 === 0) list(); });
    list(); PC.cleanup.push(() => m.map.remove());
  } });
})();
