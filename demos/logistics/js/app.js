/* Pentarch Courier — boot.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const { $ } = PC;
  PC.DB.load();
  if (!PC.eng) PC.buildEngine();
  $('#tenantName').textContent = PC.DB.data.tenant.name;

  const counts = () => {
    const ps = PC.DB.data.parcels;
    $('#cntParcels').textContent = ps.filter(PC.isActive).length;
    $('#cntDispatch').textContent = ps.filter((p) => PC.needsPickup(p) || PC.needsDelivery(p)).length;
  };
  PC.on('change', PC.debounce(counts, 300));
  const themeIcon = () => { $('#themeBtn').innerHTML = PC.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); };
  $('#themeBtn').onclick = () => { PC.toggleTheme(); themeIcon(); };
  themeIcon();
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  document.addEventListener('click', (e) => { if (document.body.classList.contains('nav-open') && !e.target.closest('.side') && !e.target.closest('#menuBtn')) document.body.classList.remove('nav-open'); });
  $('#gsearch').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return; const v = e.target.value.trim(); if (!v) return;
    const exact = PC.DB.data.parcels.find((p) => p.waybill === v.toUpperCase().replace(/\s/g, ''));
    if (exact) { PC.openParcel(exact.id); e.target.value = ''; } else PC.go('#/parcels?range=9999&q=' + encodeURIComponent(v));
  });
  const clock = () => { const d = new Date(); $('#clock').textContent = PC.fmtDate(d) + ' · ' + PC.pad(d.getHours()) + ':' + PC.pad(d.getMinutes()); };
  clock(); setInterval(clock, 15000);

  PC.startTour = (force) => {
    if (force) PC.go('#/overview');
    setTimeout(() => PC.tour([
      { go: 'overview', el: '#ovKpis', title: 'The day at a glance', text: 'Bookings, parcels in the network, on-time rate and COD, updating live as riders move. Everything here is sample data for a fictional courier.' },
      { go: 'overview', el: '#navBook', title: 'Book a parcel', text: 'Sender, receiver, weight and size, COD and insurance. The price is worked out from zone, road distance and weight, and the label prints with a barcode and QR code.' },
      { go: 'dispatch', el: '#board', title: 'Dispatch board', text: 'Every job from pickup to doorstep. Assign a rider yourself, or let auto-dispatch pick the nearest one by road ETA.' },
      { go: 'map', el: '#lmap', title: 'Live map', text: 'Riders, shuttle vans and linehaul trucks move along real Nairobi roads. Click one to see its route. The demo clock runs faster than real time.' },
      { go: 'map', el: 'a[data-route=rider]', title: 'Rider app', text: 'What the rider sees: scan to collect, then OTP, photo and signature at the door, and an M-Pesa prompt for COD.' },
      { go: 'map', el: '#navCod', title: 'Money', text: 'Reconcile COD from rider to merchant, bill business accounts monthly, and export Excel workbooks with live formulas. Restart this tour from Settings and help.' },
    ], { force }), force ? 500 : 900);
  };

  PC.startSim();
  setTimeout(() => { if (PC.net.online) { const n = PC.flush(); if (n) PC.toast(n + ' offline action(s) synced'); } }, 1500);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  counts();
  PC.render();
  if (!/^#\/(track|rider)/.test(location.hash)) PC.startTour(false);
})();
