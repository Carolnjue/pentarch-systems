/* Pentarch Courier — rider app, public tracking, riders, branches.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const { $, $$, esc, icon, kes, num } = PC; const D = () => PC.DB.data;

  /* photo helpers */
  PC.compressImage = (file) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.62)); }; img.src = fr.result; }; fr.readAsDataURL(file); });
  PC.samplePodPhoto = function (p) {
    const c = document.createElement('canvas'); c.width = 560; c.height = 400; const g = c.getContext('2d');
    const wall = g.createLinearGradient(0, 0, 0, 400); wall.addColorStop(0, '#8c7a66'); wall.addColorStop(1, '#5d5044'); g.fillStyle = wall; g.fillRect(0, 0, 560, 400);
    g.fillStyle = '#3e3229'; g.fillRect(330, 20, 190, 300); g.fillStyle = '#2b221c'; g.fillRect(345, 35, 160, 270); g.fillStyle = '#c9a86a'; g.beginPath(); g.arc(488, 180, 6, 0, 7); g.fill();
    g.fillStyle = '#9b9187'; g.fillRect(0, 300, 560, 100); g.fillStyle = '#857b70'; for (let x = 0; x < 560; x += 70) g.fillRect(x, 300, 2, 100);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(200, 352, 135, 18, 0, 0, 7); g.fill();
    g.fillStyle = '#b8895a'; g.fillRect(80, 200, 240, 150); g.fillStyle = '#a57749'; g.beginPath(); g.moveTo(80, 200); g.lineTo(120, 170); g.lineTo(360, 170); g.lineTo(320, 200); g.fill(); g.fillStyle = '#946a40'; g.beginPath(); g.moveTo(320, 200); g.lineTo(360, 170); g.lineTo(360, 320); g.lineTo(320, 350); g.fill();
    g.fillStyle = '#d8c39f'; g.fillRect(185, 200, 30, 150); g.fillStyle = '#fff'; g.fillRect(100, 225, 70, 50); g.fillStyle = '#111'; for (let i = 0; i < 26; i++) if ((i * 7) % 3) g.fillRect(104 + i * 2.4, 250, 1.4, 20); g.font = '600 9px monospace'; g.fillText(p.waybill, 104, 240);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 368, 560, 32); g.fillStyle = '#fff'; g.font = '500 13px monospace'; const pos = PC.nodePt(p.to); g.fillText(`${PC.fmtDT(Date.now())}  ${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}  ${p.waybill}`, 12, 389);
    return c.toDataURL('image/jpeg', 0.7);
  };

  /* ================= RIDER APP ================= */
  PC.route('rider', { title: 'Rider app', layout: 'phone', render(main) {
    const d = D(); const r = PC.rider(PC.current.params[0]) || d.riders[0];
    if (r.auto && !sessionStorage.getItem('pc-rider-keep-' + r.id)) { r.auto = false; PC.DB.save(); setTimeout(() => PC.toast(`You are driving ${r.name.split(' ')[0]}'s app. Jobs now wait for you at pickup and at the door.`, 'info', 5200), 300); }
    const st = { tab: 'jobs', pod: null };
    main.innerHTML = `<div class="phone-stage"><div class="phone-side"><a class="btn sm ghost" href="#/dispatch">${icon('arrow-left')}Back to dispatch</a><h2 style="margin-top:16px">Rider app</h2><p class="muted">What the rider sees on an Android phone. Pickups need a waybill scan; deliveries need the receiver's OTP, a photo or a signature, and COD collection.</p>
      <div class="field"><label>Rider</label><select id="rSel">${d.riders.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)} · ${esc(PC.nodeName(x.branchId))}</option>`).join('')}</select></div>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="rAuto" ${r.auto ? 'checked' : ''}>Let the simulator complete this rider's jobs</label>
      <p class="small muted" style="margin-top:12px">Tip: assign this rider a parcel on the dispatch board, then watch it arrive here. <span class="demo-tag">demo</span></p></div>
      <div class="phone" id="phone"></div></div>`;
    $('#rSel', main).onchange = (e) => PC.go('#/rider/' + e.target.value);
    $('#rAuto', main).onchange = (e) => { r.auto = e.target.checked; if (r.auto) { sessionStorage.setItem('pc-rider-keep-' + r.id, '1'); if (r.waiting) { const w = r.waiting; r.waiting = null; if (w.type === 'pickup') PC.confirmPickup(r.id, w.parcelId); else PC.completeDelivery(r.id, w.parcelId, { otpOk: true, signature: PC.fakeSignature(), codMethod: 'M-Pesa' }); } } else sessionStorage.removeItem('pc-rider-keep-' + r.id); PC.DB.save(); draw(); };
    const phone = $('#phone', main);
    const draw = () => {
      if (st.pod) return; // do not redraw mid-proof capture
      const t0 = PC.startOfDay(); const doneToday = d.parcels.filter((p) => p.deliveryRiderId === r.id && p.deliveredAt >= t0);
      const trip = PC.tripOf(r.id);
      const jobs = r.jobs.map((j) => ({ j, p: PC.parcel(j.parcelId) })).filter((x) => x.p);
      const head = `<div class="ph-top"><div class="row"><div><div class="name">${esc(r.name)}</div><div class="sub">${r.mode === 'bike' ? 'Motorbike' : 'Van'} · ${esc(r.plate)} · ${esc(PC.nodeName(r.branchId))}</div></div><button class="ph-online ${r.online ? '' : 'off'}" id="onl">${r.online ? 'Online' : 'Offline'}</button></div><div class="ph-stats"><div><b>${doneToday.length}</b><span>delivered today</span></div><div><b>${jobs.length}</b><span>jobs</span></div><div><b>${num(r.codCash || 0)}</b><span>cash held</span></div></div></div>`;
      let body = '';
      if (st.tab === 'jobs') {
        if (r.waiting) {
          const p = PC.parcel(r.waiting.parcelId);
          body += r.waiting.type === 'pickup' ? `<div class="job active"><div class="kind pick">At pickup</div><div class="addr">${esc(p.sender.name)}</div><div class="who">${esc(p.sender.address)}, ${esc(PC.areaName(p.from))}</div><div class="who" style="margin-top:6px">${esc(p.contents)} · ${p.weightKg} kg · to ${esc(PC.areaName(p.to))}</div><div class="acts"><a class="btn" href="tel:${esc(p.sender.phone)}">${icon('phone')}Call</a><button class="btn" data-a="cantpick">Not ready</button><button class="btn primary lg wide" data-a="scan">${icon('scan-line')}Scan waybill to collect</button></div></div>`
            : `<div class="job active"><div class="kind drop">At the door</div><div class="addr">${esc(p.receiver.name)}</div><div class="who">${esc(p.receiver.address)}, ${esc(PC.areaName(p.to))}</div>${p.cod.amount ? `<div style="margin-top:8px"><span class="badge cod">Collect ${kes(p.cod.amount)}</span></div>` : ''}${p.notes ? `<div class="who" style="margin-top:6px">Note: ${esc(p.notes)}</div>` : ''}<div class="acts"><a class="btn" href="tel:${esc(p.receiver.phone)}">${icon('phone')}Call</a><button class="btn" data-a="fail">Can't deliver</button><button class="btn primary lg wide" data-a="pod">${icon('package-check')}Hand over parcel</button></div></div>`;
        }
        if (trip && !r.waiting) { const tp = trip.parcels[0] && PC.parcel(trip.parcels[0]); const dest = PC.nodePt(trip.to); body += `<div class="job active"><div class="kind ${trip.kind === 'delivery' ? 'drop' : 'pick'}">${esc({ 'to-pickup': 'Heading to pickup', delivery: 'Delivering', 'to-hub': 'Dropping at hub', reposition: 'Collecting at hub', return: 'Returning to branch' }[trip.kind] || 'On the move')}</div><div class="addr">${esc(PC.nodeName(trip.to))}</div><div class="who">${tp ? esc(trip.kind === 'delivery' ? tp.receiver.name + ' · ' + tp.receiver.address : tp.sender.name + ' · ' + tp.sender.address) : (r.carrying || []).length + ' parcel(s) on board'}</div><div class="prog" style="margin-top:10px"><i style="width:${PC.tripProgress(trip) * 100}%"></i></div><div class="row small muted" style="margin-top:6px"><span>${PC.tripPath(trip).km.toFixed(1)} km by road</span><span class="sp"></span><span class="mono">ETA ${PC.fmtTime(Date.now() + PC.tripEta(trip))}</span></div><div class="acts"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${dest[0]},${dest[1]}">${icon('navigation')}Navigate</a>${tp ? `<a class="btn" href="tel:${esc(trip.kind === 'delivery' ? tp.receiver.phone : tp.sender.phone)}">${icon('phone')}Call</a>` : '<span></span>'}</div></div>`; }
        const upcoming = jobs.filter((x) => !(r.waiting && x.p.id === r.waiting.parcelId) && !(trip && trip.parcels.includes(x.p.id)));
        if (upcoming.length) body += `<div class="small muted" style="margin:14px 2px 8px;font-weight:600">Next (${upcoming.length})</div>` + upcoming.map(({ j, p }) => `<div class="job"><div class="kind ${j.type === 'pickup' ? 'pick' : 'drop'}">${j.type === 'pickup' ? 'Pickup' : j.loaded ? 'Delivery · on board' : 'Delivery · collect at hub'}</div><div class="addr">${esc(j.type === 'pickup' ? PC.areaName(p.from) : PC.areaName(p.to))}</div><div class="who">${esc(j.type === 'pickup' ? p.sender.name : p.receiver.name)} · <span class="mono">${p.waybill}</span>${p.cod.amount ? ' · COD ' + num(p.cod.amount) : ''}</div></div>`).join('');
        if (!body) body = `<div class="empty-state">${icon('bike')}<p>No jobs. ${r.online ? 'Stay online and new jobs appear here.' : 'Go online to receive jobs.'}</p>${r.online ? `<button class="btn primary" data-a="take" style="margin-top:8px">${icon('package')}Take the next job</button><p class="small muted" style="margin-top:8px">Takes the nearest job waiting on the dispatch board. <span class="demo-tag">demo</span></p>` : ''}</div>`;
      } else if (st.tab === 'wallet') {
        const held = d.parcels.filter((p) => p.cod.riderId === r.id && p.cod.method === 'Cash' && !p.cod.remitted);
        const mp = d.parcels.filter((p) => p.cod.riderId === r.id && p.cod.method === 'M-Pesa' && p.cod.at >= t0);
        const ws = PC.weekStart(); const its = PC.earnItems(r.id); const wk = its.filter((x) => x.t >= ws); const due = its.filter((x) => !x.paid).reduce((s, x) => s + x.amount, 0); const lastPay = (d.riderPayouts || []).find((x) => x.riderId === r.id); const rr = PC.riderRating(r);
        body = `<div class="job"><div class="kind pick">My earnings</div><div class="addr" style="font-size:24px">${kes(due)}</div><div class="who">Due in the next payout · ${kes(wk.reduce((s, x) => s + x.amount, 0))} earned this week from ${wk.length} jobs</div><div class="who" style="margin-top:4px">${lastPay ? `Last paid ${kes(lastPay.net)} on ${PC.fmtDate(lastPay.t)} · <span class="mono">${esc(lastPay.ref)}</span>` : 'No payouts yet'} · rating ${rr.avg.toFixed(2)} ${PC.stars(rr.avg, 11)}</div>${wk.slice(0, 5).map((x) => `<div class="row small" style="margin-top:6px"><span>${x.kind} · <span class="mono">${x.parcel.waybill}</span></span><span class="sp"></span><b>${num(x.amount)}</b></div>`).join('')}</div>
          <div class="job"><div class="kind">Cash to remit</div><div class="addr" style="font-size:24px">${kes(r.codCash || 0)}</div><div class="who">${held.length} cash collection(s). M-Pesa COD goes straight to the company till.</div><div class="acts"><button class="btn primary wide" data-a="remit" ${(r.codCash || 0) ? '' : 'disabled'}>${icon('send')}Remit by M-Pesa</button></div></div>
          <div class="small muted" style="margin:14px 2px 8px;font-weight:600">Today's COD</div>${held.concat(mp).map((p) => `<div class="job"><div class="row"><span class="mono small">${p.waybill}</span><span class="sp"></span><b>${num(p.cod.amount)}</b></div><div class="who">${esc(p.cod.method)}${p.cod.ref ? ' · ' + p.cod.ref : ''} · ${PC.fmtTime(p.cod.at)}</div></div>`).join('') || '<p class="muted small">No COD collections yet today.</p>'}`;
      } else {
        body = `<div class="small muted" style="margin:2px 2px 8px;font-weight:600">Delivered today (${doneToday.length})</div>` + (doneToday.map((p) => `<div class="job"><div class="row"><span class="mono small">${p.waybill}</span><span class="sp"></span><span class="st delivered">${PC.fmtTime(p.deliveredAt)}</span></div><div class="who">${esc(p.receiver.name)} · ${esc(PC.areaName(p.to))} · ${p.pod && p.pod.otpOk ? 'OTP' : 'signed'}</div></div>`).join('') || '<p class="muted small">Nothing yet.</p>') + `<div class="job" style="margin-top:14px"><div class="kind">Profile</div><dl class="kv small" style="margin-top:6px"><dt>Phone</dt><dd class="mono">${esc(PC.phoneFmt(r.phone))}</dd><dt>Rating</dt><dd>${PC.riderRating(r).avg.toFixed(2)} / 5 from ${PC.riderRating(r).n} customers</dd><dt>Branch</dt><dd>${esc(PC.nodeName(r.branchId))}</dd></dl></div>`;
      }
      phone.innerHTML = head + `<div class="ph-body" id="phBody">${body}</div><nav class="ph-tabs">${[['jobs', 'package', 'Jobs'], ['wallet', 'wallet', 'COD wallet'], ['history', 'history', 'History']].map(([k, ic, l]) => `<button class="${st.tab === k ? 'on' : ''}" data-tab="${k}">${icon(ic)}${l}</button>`).join('')}</nav>`;
      $$('[data-tab]', phone).forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; draw(); }));
      $('#onl', phone).onclick = () => { r.online = !r.online; PC.DB.save(); PC.toast(r.online ? 'You are online' : 'You are offline. Current jobs stay with you.'); draw(); };
      $$('[data-a]', phone).forEach((b) => (b.onclick = () => act(b.dataset.a)));
    };
    const act = (a) => {
      const w = r.waiting; const p = w && PC.parcel(w.parcelId);
      if (a === 'take') { const waiting = d.parcels.filter((x) => PC.needsPickup(x) || (PC.needsDelivery(x) && x.hubId === r.branchId)); if (!waiting.length) { const N = PC.SAMPLE_NAMES; const acc = d.accounts[Math.floor(Math.random() * d.accounts.length)]; const areas = Object.keys(PC.AREAS).filter((x) => x !== acc.area); const to = areas[Math.floor(Math.random() * areas.length)]; waiting.push(PC.createBooking({ accountId: acc.id, sender: { name: acc.name, contact: acc.contact, phone: acc.phone, area: acc.area, address: acc.street }, receiver: { name: N.GIVEN[3] + ' ' + N.FIRST[5], phone: '+254712345678', area: to, address: PC.STREETS[to][0] }, weightKg: 1.2, dims: { l: 30, w: 20, h: 10 }, service: 'express', codAmount: 2500, contents: 'Skincare set', channel: 'API' })); } const best = waiting.map((x) => ({ x, t: PC.eng.roadRoute(PC.riderNodeNow(r), PC.needsPickup(x) ? x.from : x.hubId, r.mode).minutes })).sort((a1, b1) => a1.t - b1.t)[0].x; PC.assign(best.id, r.id, PC.needsPickup(best) ? 'pickup' : 'deliver', r.name + ' (rider app)'); PC.toast('Job accepted · ' + best.waybill); draw(); }
      if (a === 'scan') scanSheet(p);
      if (a === 'cantpick') { PC.event(p, 'note', 'Pickup attempted: sender not ready', p.from); r.waiting = null; r.jobs = r.jobs.filter((j) => j.parcelId !== p.id); p.pickupRiderId = null; p.queuedAt = Date.now(); PC.DB.save(); PC.toast('Back on the board for another rider'); draw(); }
      if (a === 'pod') { st.pod = { p, otp: false, photo: null, sig: null, cod: p.cod.amount ? null : 'n/a', ref: '' }; podFlow(); }
      if (a === 'fail') failSheet(p);
      if (a === 'remit') PC.stkPush(r.phone, r.codCash, 'Rider cash remittance', (ref) => { const ps = d.parcels.filter((x) => x.cod.riderId === r.id && x.cod.method === 'Cash' && !x.cod.remitted); d.remittances.unshift({ id: PC.uid('rem'), riderId: r.id, amount: r.codCash, method: 'M-Pesa to paybill', ref, t: Date.now(), parcels: ps.map((x) => x.id), by: r.name }); ps.forEach((x) => { x.cod.remitted = true; }); r.codCash = 0; PC.DB.save(); PC.toast('Cash remitted · ' + ref); draw(); });
    };
    const scanSheet = (p) => {
      const m = PC.modal({ title: 'Scan waybill', size: 'sm', body: `<div class="stack"><video id="scanV" playsinline muted style="width:100%;border-radius:8px;background:#111;display:none"></video><p class="muted small" id="scanMsg">Point the camera at the label barcode, or type the waybill number.</p><div class="field"><label>Waybill</label><input id="scanIn" class="mono" placeholder="KSC…" autocomplete="off"></div><button class="btn sm ghost" id="scanDemo" type="button">Fill in this parcel's waybill <span class="demo-tag">demo</span></button></div>`, actions: [{ label: 'Cancel', onClick: () => stop() }, { label: 'Confirm pickup', kind: 'primary', onClick: (el) => { const v = $('#scanIn', el).value.trim().toUpperCase(); if (v !== p.waybill) { PC.toast('That waybill does not match this pickup', 'err'); return false; } stop(); PC.confirmPickup(r.id, p.id); PC.toast('Collected · heading to ' + PC.nodeName(r.branchId)); draw(); } }] });
      let stream = null, raf = 0; const stop = () => { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach((t) => t.stop()); };
      $('#scanDemo', m.el).onclick = () => { $('#scanIn', m.el).value = p.waybill; };
      if ('BarcodeDetector' in window && navigator.mediaDevices) navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => { stream = s; const v = $('#scanV', m.el); v.srcObject = s; v.style.display = 'block'; v.play(); const det = new window.BarcodeDetector({ formats: ['code_128', 'qr_code'] }); const loop = async () => { try { const c = await det.detect(v); if (c[0]) { const txt = c[0].rawValue; $('#scanIn', m.el).value = txt.includes('/track/') ? txt.split('/track/')[1] : txt; $('#scanMsg', m.el).textContent = 'Scanned.'; return; } } catch (e) { /* keep trying */ } raf = requestAnimationFrame(loop); }; loop(); }).catch(() => {});
    };
    const failSheet = (p) => {
      PC.modal({ title: "Can't deliver", size: 'sm', body: `<div class="stack">${['Recipient unreachable', 'Customer asked to reschedule', 'Address not found', 'Refused the parcel', 'Could not pay COD'].map((x, i) => `<label class="check"><input type="radio" name="reason" value="${x}" ${i ? '' : 'checked'}>${x}</label>`).join('')}<div class="field"><label>Note</label><input name="note" placeholder="e.g. called twice, gate locked"></div></div>`, actions: [{ label: 'Back' }, { label: 'Record failed attempt', kind: 'danger', onClick: (el) => { const v = PC.formData(el); PC.completeDelivery(r.id, p.id, { failed: true, reason: v.reason, note: v.note }); PC.toast('Failed attempt recorded · receiver notified'); draw(); } }] });
    };
    const podFlow = () => {
      const s = st.pod; const p = s.p; const ready = s.otp || s.sig; const codOk = s.cod !== null;
      $('#phBody', phone).innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="podBack">${icon('arrow-left')}Back</button><span class="sp"></span><span class="mono small">${p.waybill}</span></div>
        <div class="pod-step ${s.otp ? 'done' : ''}"><h4><span class="n">1</span>Receiver's code</h4>${s.otp ? '<p class="small"><span class="badge ok">OTP verified</span></p>' : `<p class="small muted">Ask ${esc(p.receiver.name.split(' ')[0])} for the 4-digit code sent by ${D().settings.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}.</p><div class="otp"><input id="otpIn" inputmode="numeric" maxlength="4" placeholder="····" aria-label="OTP"><button class="btn" id="otpGo">Verify</button></div><p class="small muted" style="margin-top:6px">Demo: the code is <b class="mono">${p.otp}</b></p>`}</div>
        <div class="pod-step ${s.photo ? 'done' : ''}"><h4><span class="n">2</span>Photo of the parcel</h4>${s.photo ? `<img class="pod-photo" src="${s.photo}" alt="Proof photo"><button class="btn sm ghost" id="phRetake" style="margin-top:6px">Retake</button>` : `<div class="row"><label class="btn">${icon('camera')}Take photo<input type="file" accept="image/*" capture="environment" id="phIn" hidden></label><button class="btn ghost sm" id="phDemo">Use sample photo <span class="demo-tag">demo</span></button></div>`}</div>
        <div class="pod-step sig-step ${s.sig ? 'done' : ''}"><h4><span class="n">3</span>Signature${s.otp ? ' (optional)' : ''}</h4><canvas class="sig" id="sigC" width="680" height="300"></canvas><div class="row" style="margin-top:6px"><span class="small muted">Sign with a finger</span><span class="sp"></span><button class="btn sm ghost" id="sigClr">Clear</button></div><div class="field" style="margin-top:8px"><label>Received by</label><input id="rcvBy" value="${esc(s.receivedBy || p.receiver.name)}"></div></div>
        ${p.cod.amount ? `<div class="pod-step ${codOk ? 'done' : ''}"><h4><span class="n">4</span>Collect ${kes(p.cod.amount)}</h4>${codOk ? `<p class="small"><span class="badge ok">${esc(s.cod)}${s.ref ? ' · ' + s.ref : ''}</span></p>` : `<div class="acts" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" id="codMp">M-Pesa prompt</button><button class="btn" id="codCash">Cash received</button></div>`}</div>` : ''}
        <button class="btn primary lg block" id="podDone" ${ready && codOk ? '' : 'disabled'}>${icon('circle-check')}Complete delivery</button><p class="small muted" style="margin-top:8px;text-align:center">Needs the OTP or a signature${p.cod.amount ? ', and the COD' : ''}. Photo and GPS are attached automatically.</p>`;
      const B = (id) => $('#' + id, phone);
      B('podBack').onclick = () => { st.pod = null; draw(); };
      if (B('otpGo')) { const go = () => { if (B('otpIn').value === p.otp) { s.otp = true; PC.toast('Code verified'); podFlow(); } else { PC.toast('Wrong code. Ask the receiver to check the message.', 'err'); } }; B('otpGo').onclick = go; B('otpIn').onkeydown = (e) => { if (e.key === 'Enter') go(); }; }
      if (B('phIn')) B('phIn').onchange = async (e) => { if (e.target.files[0]) { s.photo = await PC.compressImage(e.target.files[0]); podFlow(); } };
      if (B('phDemo')) B('phDemo').onclick = () => { s.photo = PC.samplePodPhoto(p); podFlow(); };
      if (B('phRetake')) B('phRetake').onclick = () => { s.photo = null; podFlow(); };
      if (B('codMp')) B('codMp').onclick = () => PC.stkPush(p.receiver.phone, p.cod.amount, 'COD for ' + p.waybill + ' · Till ' + D().tenant.till, (ref) => { s.cod = 'M-Pesa'; s.ref = ref; podFlow(); });
      if (B('codCash')) B('codCash').onclick = () => { s.cod = 'Cash'; podFlow(); };
      B('rcvBy').oninput = (e) => { s.receivedBy = e.target.value; };
      // signature pad
      const c = B('sigC'); const g = c.getContext('2d'); g.lineWidth = 3.2; g.lineCap = 'round'; g.strokeStyle = '#1b2a6b';
      if (s.sig) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0); im.src = s.sig; }
      let drawing = false, any = !!s.sig; const at = (e) => { const b = c.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * c.width, ((e.clientY - b.top) / b.height) * c.height]; };
      c.onpointerdown = (e) => { drawing = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...at(e)); };
      c.onpointermove = (e) => { if (!drawing) return; g.lineTo(...at(e)); g.stroke(); any = true; };
      const sync = () => { const step = c.closest('.pod-step'); step.classList.toggle('done', !!s.sig); B('podDone').disabled = !((s.otp || s.sig) && s.cod !== null); };
      c.onpointerup = () => { if (!drawing) return; drawing = false; if (any) { s.sig = c.toDataURL('image/png'); sync(); } };
      c.onpointercancel = () => { drawing = false; };
      B('sigClr').onclick = () => { g.clearRect(0, 0, c.width, c.height); s.sig = null; any = false; sync(); };
      B('podDone').onclick = () => { PC.completeDelivery(r.id, p.id, { otpOk: s.otp, photo: s.photo, signature: s.sig, receivedBy: s.receivedBy || p.receiver.name, codMethod: s.cod === 'n/a' ? null : s.cod, codRef: s.ref }); st.pod = null; PC.toast('Delivered · sender notified with proof'); draw(); };
    };
    draw(); PC.live(draw, 300); const iv = setInterval(() => { if (!st.pod && !$('.modal-back')) draw(); }, 2000); PC.cleanup.push(() => clearInterval(iv));
  } });

  /* ================= PUBLIC TRACKING ================= */
  PC.route('track', { title: 'Track a parcel', layout: 'public', render(main) {
    const wb = (PC.current.params[0] || '').toUpperCase(); const p = wb ? D().parcels.find((x) => x.waybill === wb) : null; const t = D().tenant;
    const mask = (ph) => PC.phoneFmt(ph).replace(/(\d{4}) (\d{3}) (\d{3})/, '$1 ••• $3');
    main.innerHTML = `<div class="pub"><div class="pub-top"><div class="in"><div class="pub-brand">Kasi <span>Couriers</span></div><span class="muted small">Parcel tracking</span><span class="sp"></span><a class="btn sm ghost" href="#/overview">${icon('arrow-left')}Back to the operator app</a></div></div><div class="pub-wrap">
      <div class="pub-hero"><div><div class="muted small">Track a parcel</div><h1>${p ? 'Waybill <span class="mono">' + p.waybill + '</span>' : 'Where is my parcel?'}</h1></div><form id="tForm"><input id="tIn" placeholder="Waybill, e.g. KSC2612048211" value="${esc(wb)}" aria-label="Waybill number"><button class="btn primary lg">${icon('search')}Track</button></form></div>
      <div id="tBody"></div></div><div class="pub-foot">Kasi Couriers Ltd · ${esc(PC.phoneFmt(t.phone))} · Tracking by Pentarch Courier, by Pentarch Systems · sample data</div></div>`;
    $('#tForm', main).onsubmit = (e) => { e.preventDefault(); const v = $('#tIn', main).value.trim().toUpperCase().replace(/\s/g, ''); if (v) PC.go('#/track/' + v); };
    const body = $('#tBody', main);
    if (!wb) { const ex = D().parcels.filter((x) => x.status === 'out').concat(D().parcels.filter(PC.isActive)).slice(0, 3); body.innerHTML = `<div class="card"><div class="pad"><p>Enter the waybill number from your SMS, WhatsApp message or label.</p><p class="muted small">Sample waybills to try: ${ex.map((x) => `<a class="mono" href="#/track/${x.waybill}">${x.waybill}</a>`).join(' · ')}</p></div></div>`; return; }
    if (!p) { body.innerHTML = `<div class="card"><div class="pad"><h3>We couldn't find ${esc(wb)}</h3><p class="muted">Check the number on your label. Waybills start with KSC and have 12 digits.</p></div></div>`; return; }
    let m = null;
    const draw = () => {
      const r = p.deliveryRiderId && PC.rider(p.deliveryRiderId); const trip = D().trips.find((x) => !x.done && x.parcels.includes(p.id));
      const headline = { booked: 'Booked, waiting for pickup', picked: 'Collected from the sender', hub: 'At our ' + PC.nodeName(p.hubId).replace(' branch', '').replace(' sort centre', ' sort centre'), transit: p.ready ? 'At the delivery branch' : 'On the way to ' + PC.nodeName(PC.isUp(p.to) ? p.to : PC.areaHub(p.to)), out: 'Out for delivery', delivered: 'Delivered', failed: 'Delivery attempt failed', returned: 'Returned to sender', cancelled: 'Cancelled' }[p.status];
      const eta = p.status === 'out' && trip ? 'Arriving about ' + PC.fmtTime(Date.now() + PC.tripEta(trip) + 2 * 60e3) : p.status === 'delivered' ? PC.fmtDT(p.deliveredAt) : 'Expected by ' + PC.fmtWhen(p.dueAt);
      body.innerHTML = `<div class="layout-2"><div class="stack"><div class="card"><div class="pad"><div class="pub-status" style="color:var(--s-${p.status === 'failed' || p.status === 'returned' ? 'failed' : p.status})">${headline}</div><div class="muted" style="margin:4px 0 14px">${eta}</div>${PC.stepper(p)}</div>
        ${p.status === 'out' && r ? `<footer><b>${esc(r.name.split(' ')[0])}</b><span class="muted">${r.mode === 'bike' ? 'Motorbike' : 'Van'} ${esc(r.plate)}</span><span class="sp"></span><a class="btn sm" href="tel:${esc(r.phone)}">${icon('phone')}Call rider</a></footer>` : ''}</div>
        <div class="map" id="tMap" style="height:340px"></div>
        ${p.status === 'out' ? `<div class="card"><div class="pad"><b>Your delivery code: share it only with the rider at the door.</b><p class="muted small" style="margin:4px 0 0">It was sent to ${esc(mask(p.receiver.phone))}. <span class="demo-tag">demo</span> code ${p.otp}</p></div></div>` : ''}</div>
        <div class="stack"><div class="card"><header><h3>Details</h3></header><div class="pad"><dl class="kv"><dt>From</dt><dd>${esc(p.sender.name)}, ${esc(PC.areaName(p.from))}</dd><dt>To</dt><dd>${esc(p.receiver.name.split(' ')[0])} ${esc((p.receiver.name.split(' ')[1] || '').slice(0, 1))}., ${esc(PC.areaName(p.to))}</dd><dt>Service</dt><dd>${esc(D().rates.services[p.service].name)}</dd>${p.cod.amount ? `<dt>To pay on delivery</dt><dd><b>${kes(p.cod.amount)}</b> · M-Pesa Till ${esc(t.till)} or cash</dd>` : ''}${p.pod ? `<dt>Received by</dt><dd>${esc(p.pod.receivedBy)}${p.pod.otpOk ? ' · code verified' : ''}</dd>` : ''}</dl>
        ${PC.isActive(p) && p.status !== 'out' ? `<button class="btn sm" id="tNote" style="margin-top:12px">${icon('message-square')}Add delivery instructions</button>` : ''}</div></div>
        ${p.status === 'delivered' ? (p.rating ? `<div class="card"><div class="pad"><b>Thank you for your rating</b><div style="margin-top:6px">${PC.stars(p.rating.stars, 20)}</div>${p.rating.comment ? `<p class="muted" style="margin-top:6px">“${esc(p.rating.comment)}”</p>` : ''}</div></div>` : `<div class="card" id="rateCard"><header><h3>How was your delivery?</h3></header><div class="pad stack"><div class="rate-pick" id="ratePick">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-s="${i}" aria-label="${i} stars"><svg viewBox="0 0 24 24" width="32" height="32"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg></button>`).join('')}</div><div class="chips" id="rateTags">${['On time', 'Friendly rider', 'Called ahead', 'Parcel in good condition', 'Late', 'Hard to reach'].map((x) => `<button type="button" class="chip" data-t="${x}">${x}</button>`).join('')}</div><textarea id="rateTxt" rows="2" placeholder="Anything to add? (optional)"></textarea><button class="btn primary" id="rateGo" disabled>Send rating</button></div></div>`) : ''}
        <div class="card"><header><h3>History</h3></header><div class="pad"><ul class="timeline">${p.events.filter((e) => e.s !== 'note' || /instruction/i.test(e.note)).slice().reverse().map((e, i) => `<li class="${i ? '' : 'first'}"><div class="t">${PC.fmtDT(e.t)}</div><div class="h">${e.s === 'note' ? 'Instruction' : PC.STAGE_LABEL[e.s]}</div><div class="n">${esc(e.note.replace(/ \(K[A-Z]{2,3} \d{3}[A-Z]\)/, '').replace(/ · K[A-Z]{2,3} \d{3}[A-Z]$/, ''))}</div></li>`).join('')}</ul></div></div></div></div>`;
      const rp = $('#ratePick', main); if (rp) { let stars = 0; const tags = new Set(); const paint = () => $$('#ratePick button', main).forEach((b) => b.querySelector('svg').classList.toggle('on', Number(b.dataset.s) <= stars)); $$('#ratePick button', main).forEach((b) => (b.onclick = () => { stars = Number(b.dataset.s); paint(); $('#rateGo', main).disabled = false; })); $$('#rateTags .chip', main).forEach((c) => (c.onclick = () => { c.classList.toggle('on'); c.classList.contains('on') ? tags.add(c.dataset.t) : tags.delete(c.dataset.t); })); $('#rateGo', main).onclick = () => { PC.rateParcel(p.id, stars, $('#rateTxt', main).value.trim(), [...tags]); PC.toast('Thank you. Your rating goes to Kasi and the sender.'); draw(); }; }
      const nb = $('#tNote', main); if (nb) nb.onclick = () => PC.modal({ title: 'Delivery instructions', size: 'sm', body: '<div class="field"><label>Message for the rider</label><textarea name="txt" rows="3" placeholder="e.g. Leave with the guard at Gate B" required></textarea></div>', actions: [{ label: 'Cancel' }, { label: 'Send', kind: 'primary', onClick: (el) => { if (!PC.validate(el)) return false; const v = PC.formData(el).txt; p.notes = (p.notes ? p.notes + ' · ' : '') + v; PC.event(p, 'note', 'Customer instruction: ' + v, null); p.status = p.events.filter((e) => e.s !== 'note').slice(-1)[0].s; PC.DB.save(); PC.toast('Sent to the rider'); draw(); } }] });
      if (m) m.map.remove();
      m = PC.makeMap($('#tMap', main), { fleet: false, hubs: false, zoom: 12 });
      const dest = PC.nodePt(p.to); L.marker(dest, { icon: L.divIcon({ className: '', html: '<div class="drop-pin"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) }).addTo(m.layer.drops);
      const hub = p.hubId ? PC.nodePt(p.hubId) : PC.nodePt(PC.areaHub(p.from));
      // only show this parcel's vehicle
      m.vehicleList = () => []; m.layer.veh.clearLayers();
      if (trip) { const path = PC.tripPath(trip); L.polyline(path.coords, { color: '#d9480f', weight: 4, opacity: 0.8 }).addTo(m.layer.route); m.fit(path.coords.concat([dest])); }
      else m.fit([hub, dest]);
      if (!PC.isUp(p.to) || trip) { const vm = L.marker(hub, { icon: L.divIcon({ className: '', html: `<div class="veh ${trip ? trip.mode : 'van'}">${icon(trip && trip.mode === 'bike' ? 'bike' : 'truck')}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }) }); if (trip) vm.addTo(m.layer.veh); m._vm = vm; m._trip = trip; }
    };
    draw();
    PC.onTick((now) => { if (m && m._trip && !m._trip.done) { const path = PC.tripPath(m._trip); m._vm.setLatLng(PC.eng.position(path.coords, PC.tripProgress(m._trip, now)).pos); } });
    let lastStatus = p.status; PC.live(() => { if (p.status !== lastStatus || (p.status === 'out' && !m._trip)) { lastStatus = p.status; draw(); } }, 600);
    PC.cleanup.push(() => m && m.map.remove());
  } });

  /* ================= RIDERS ================= */
  PC.route('riders', { title: 'Riders', render(main) {
    main.innerHTML = PC.pageHead('Riders', 'Your own riders and vans. Each one uses the rider app on an Android phone.', `<button class="btn primary" id="rAdd">${icon('plus')}Add rider</button>`) + '<div class="card" id="rTbl"></div>';
    const draw = () => {
      const d = D(); const t0 = PC.startOfDay(); const m30 = Date.now() - 30 * 864e5;
      PC.table($('#rTbl', main), { rows: d.riders, sortKey: 'name', sortDir: 'asc', onRow: (r) => edit(r), columns: [
        { key: 'name', label: 'Rider', render: (r) => `<b>${esc(r.name)}</b><div class="small muted mono">${esc(PC.phoneFmt(r.phone))}</div>` },
        { key: 'mode', label: 'Vehicle', render: (r) => `${r.mode === 'bike' ? 'Motorbike' : 'Van'} · <span class="mono small">${esc(r.plate)}</span>` },
        { key: 'branchId', label: 'Branch', render: (r) => esc(PC.nodeName(r.branchId)) },
        { key: 'online', label: 'Status', render: (r) => { const t = PC.tripOf(r.id); return `<span class="st ${r.online ? (t ? 'out' : 'delivered') : 'booked'}">${r.online ? (t ? 'On a trip' : 'Available') : 'Offline'}</span>${r.auto ? '' : ' <span class="badge info">App in use</span>'}`; } },
        { key: 'jobs', label: 'Jobs', num: true, sort: (r) => r.jobs.length, render: (r) => r.jobs.length },
        { key: 'today', label: 'Delivered today', num: true, sort: (r) => d.parcels.filter((p) => p.deliveryRiderId === r.id && p.deliveredAt >= t0).length, render: (r) => d.parcels.filter((p) => p.deliveryRiderId === r.id && p.deliveredAt >= t0).length },
        { key: 'ot', label: 'On time, 30 d', num: true, sort: (r) => ot(r), render: (r) => (ot(r) * 100).toFixed(0) + '%' },
        { key: 'codCash', label: 'Cash held', num: true, render: (r) => (r.codCash ? `<span class="badge cod">${num(r.codCash)}</span>` : '—') },
        { key: 'rating', label: 'Rating', num: true, sort: (r) => PC.riderRating(r).avg, render: (r) => { const x = PC.riderRating(r); return `${x.avg.toFixed(2)} <span class="small muted">(${x.n})</span>`; } },
        { key: 'act', label: '', nosort: true, render: (r) => `<a class="btn sm" href="#/rider/${r.id}">${icon('smartphone')}App</a>` },
      ] });
      function ot(r) { const ps = d.parcels.filter((p) => p.deliveryRiderId === r.id && p.deliveredAt >= m30); return ps.length ? ps.filter((p) => p.onTime).length / ps.length : 0; }
    };
    const edit = (r) => {
      const isNew = !r; r = r || { name: '', phone: '', mode: 'bike', plate: '', branchId: 'H-CBD', online: true };
      PC.modal({ title: isNew ? 'Add rider' : 'Edit ' + r.name, body: `<div class="fgrid"><div class="field"><label>Full name</label><input name="name" value="${esc(r.name)}" required></div><div class="field"><label>Phone</label><input name="phone" type="tel" value="${esc(PC.phoneFmt(r.phone))}" required></div><div class="field"><label>Vehicle</label><select name="mode"><option value="bike" ${r.mode === 'bike' ? 'selected' : ''}>Motorbike</option><option value="van" ${r.mode === 'van' ? 'selected' : ''}>Van</option></select></div><div class="field"><label>Number plate</label><input name="plate" value="${esc(r.plate)}" required placeholder="KMFB 214Q"></div><div class="field"><label>Home branch</label><select name="branchId">${D().branches.filter((b) => !PC.isUp(b.id)).map((b) => `<option value="${b.id}" ${b.id === r.branchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div><div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="online" ${r.online ? 'checked' : ''}>Online now</label></div></div>`,
        actions: [...(isNew ? [] : [{ label: 'Remove', kind: 'danger', onClick: () => { if (r.jobs.length) { PC.toast('Reassign this rider\'s jobs first', 'err'); return false; } PC.DB.remove('riders', r.id); PC.toast('Rider removed'); } }]), { label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (el) => { if (!PC.validate(el)) return false; const v = PC.formData(el); v.phone = PC.normPhone(v.phone); v.plate = v.plate.toUpperCase(); if (isNew) PC.DB.insert('riders', Object.assign(v, { id: 'R-' + String(D().riders.length + 1).padStart(2, '0') + Math.random().toString(36).slice(2, 4), node: v.branchId, jobs: [], carrying: [], codCash: 0, auto: true, rating: '5.0', joined: Date.now() })); else PC.DB.update('riders', r.id, v); PC.toast('Saved'); } }] });
    };
    $('#rAdd', main).onclick = () => edit(null);
    draw(); PC.live(draw, 1500);
  } });

  /* ================= BRANCHES ================= */
  PC.route('branches', { title: 'Branches & hubs', render(main) {
    main.innerHTML = PC.pageHead('Branches and hubs', 'Nairobi sort centre, city branches and the upcountry network served by linehaul', `<button class="btn primary" id="bAdd">${icon('plus')}Add branch</button>`) + '<div class="layout-2"><div class="card" id="bTbl"></div><div class="map" id="bMap" style="height:520px"></div></div>';
    const m = PC.makeMap($('#bMap', main), { zoom: 6, center: [-1.0, 37.2], fleet: true });
    PC.onTick((n) => m.update(n)); PC.cleanup.push(() => m.map.remove());
    const draw = () => {
      const d = D();
      PC.table($('#bTbl', main), { rows: d.branches, sortKey: 'code', sortDir: 'asc', onRow: (b) => edit(b), columns: [
        { key: 'code', label: 'Code', render: (b) => `<span class="mono strong">${esc(b.code)}</span>` },
        { key: 'name', label: 'Name', render: (b) => `<b>${esc(b.name)}</b><div class="small muted">${esc(b.address)}</div>` },
        { key: 'type', label: 'Type' },
        { key: 'manager', label: 'Manager', render: (b) => `${esc(b.manager)}<div class="small muted mono">${esc(PC.phoneFmt(b.phone))}</div>` },
        { key: 'now', label: 'Parcels here', num: true, sort: (b) => d.parcels.filter((p) => p.hubId === b.id && ['hub', 'transit'].includes(p.status) && p.ready !== false).length, render: (b) => d.parcels.filter((p) => p.hubId === b.id && ['hub', 'transit'].includes(p.status)).length },
        { key: 'riders', label: 'Riders', num: true, sort: (b) => d.riders.filter((r) => r.branchId === b.id).length, render: (b) => d.riders.filter((r) => r.branchId === b.id).length },
      ] });
    };
    const edit = (b) => {
      const isNew = !b; b = b || { code: '', name: '', type: 'Branch', town: 'Nairobi', address: '', lat: -1.29, lng: 36.82, phone: '', manager: '', hours: 'Mon–Sat 08:00–18:00', zone: 'CBD' };
      PC.modal({ title: isNew ? 'Add branch' : b.name, body: `<div class="fgrid"><div class="field"><label>Code</label><input name="code" value="${esc(b.code)}" required></div><div class="field"><label>Name</label><input name="name" value="${esc(b.name)}" required></div><div class="field"><label>Type</label><select name="type">${['Sort centre', 'Branch', 'Upcountry branch', 'Agent drop-off point'].map((x) => `<option ${x === b.type ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field"><label>Town</label><input name="town" value="${esc(b.town)}" required></div><div class="field full"><label>Address</label><input name="address" value="${esc(b.address)}" required></div><div class="field"><label>Latitude</label><input name="lat" type="number" step="0.0001" value="${b.lat}" required></div><div class="field"><label>Longitude</label><input name="lng" type="number" step="0.0001" value="${b.lng}" required></div><div class="field"><label>Manager</label><input name="manager" value="${esc(b.manager)}"></div><div class="field"><label>Phone</label><input name="phone" type="tel" value="${esc(PC.phoneFmt(b.phone))}"></div><div class="field"><label>Opening hours</label><input name="hours" value="${esc(b.hours)}"></div><div class="field"><label>Pricing zone</label><select name="zone">${['CBD', 'West', 'East', 'South', 'Upcountry'].map((z) => `<option ${z === b.zone ? 'selected' : ''}>${z}</option>`).join('')}</select></div></div><p class="small muted">New branches are routed with a road estimate until road geometry is imported.</p>`,
        actions: [...(isNew ? [] : [{ label: 'Delete', kind: 'danger', onClick: () => { const used = D().riders.some((r) => r.branchId === b.id) || D().parcels.some((p) => p.hubId === b.id && PC.isActive(p)); if (used || PC.isUp(b.id) || b.id.startsWith('H-')) { PC.toast('This branch has riders, live parcels or routes. Move them first.', 'err'); return false; } PC.DB.remove('branches', b.id); PC.eng.removeNode(b.id); PC.toast('Branch deleted'); } }]), { label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (el) => { if (!PC.validate(el)) return false; const v = PC.formData(el); v.phone = PC.normPhone(v.phone); if (isNew) { const o = PC.DB.insert('branches', Object.assign(v, { id: 'B-' + v.code.replace(/\W/g, '').toUpperCase() })); PC.eng.addNode(o.id, { name: o.name, lat: o.lat, lng: o.lng, kind: 'hub', zone: o.zone }); } else { PC.DB.update('branches', b.id, v); PC.eng.addNode(b.id, { name: v.name, lat: v.lat, lng: v.lng, kind: 'hub', zone: v.zone }); } PC.toast('Saved'); PC.render(); } }] });
    };
    $('#bAdd', main).onclick = () => edit(null);
    draw(); PC.live(draw, 1500);
  } });
})();
