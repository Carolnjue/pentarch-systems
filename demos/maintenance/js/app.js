/* Pentarch Maintain — boot.  by Pentarch Systems */
(function () {
  'use strict';
  const PM = window.PM; const { $ } = PM;
  PM.DB.load();
  $('#tenantName').textContent = PM.DB.data.tenant.name;
  const counts = () => {
    const d = PM.DB.data;
    const set = (id, n, alarm) => { const el = $('#' + id); el.textContent = n; el.style.display = n ? '' : 'none'; el.classList.toggle('alarm', !!alarm && n > 0); };
    const open = d.workOrders.filter(PM.isActiveWork);
    set('cntWork', open.length, open.some((w) => !w.ackAt && w.type === 'corrective' && w.priority === 1));
    set('cntDown', d.assets.filter((a) => a.status === 'down').length, true);
    set('cntCal', d.assets.filter((a) => a.cal && ['overdue', 'fail'].includes(PM.calState(a).k)).length, true);
    set('cntLow', PM.lowStock().length);
    set('cntPo', d.partOrders.filter((o) => o.status === 'requested').length);
    set('cntAl', d.alerts.filter((a) => a.woId && !a.ackAt && PM.wo(a.woId) && !PM.wo(a.woId).ackAt && PM.isActiveWork(PM.wo(a.woId))).length, true);
  };
  PM.on('change', PM.debounce(counts, 300)); setInterval(counts, 5000);
  const themeIcon = () => { $('#themeBtn').innerHTML = PM.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); };
  $('#themeBtn').onclick = () => { PM.toggleTheme(); themeIcon(); }; themeIcon();
  $('#helpBtn').onclick = () => PM.startTour(true);
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  document.addEventListener('click', (e) => { if (document.body.classList.contains('nav-open') && !e.target.closest('.side') && !e.target.closest('#menuBtn')) document.body.classList.remove('nav-open'); });
  $('#topNew').onclick = () => PM.newWOModal();
  $('#gsearch').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return; const v = e.target.value.trim().toUpperCase(); if (!v) return; const d = PM.DB.data;
    const w = d.workOrders.find((x) => x.no === v || x.no === 'WO-' + v); if (w) { PM.openWO(w.id); e.target.value = ''; return; }
    const a = d.assets.find((x) => x.tag === v || x.tag === 'SD-' + v); if (a) { PM.openAsset(a.id); e.target.value = ''; return; }
    PM.go('#/work?status=all'); setTimeout(() => { const s = document.getElementById('woS'); if (s) { s.value = e.target.value; s.dispatchEvent(new Event('input')); } }, 100);
  });
  const clock = () => { const d = new Date(); $('#clock').textContent = PM.fmtDate(d) + ' · ' + PM.pad(d.getHours()) + ':' + PM.pad(d.getMinutes()); };
  clock(); setInterval(clock, 15000);
  PM.startTour = (force) => {
    if (force) PM.go('#/overview');
    setTimeout(() => PM.tour([
      { go: 'overview', el: '#ovK', title: 'The plant at a glance', text: 'Open work, assets down, MTTR, MTBF, PM compliance and backlog, worked out from real work-order history. The data is a fictional dairy.' },
      { go: 'overview', el: 'a[data-route=report]', title: 'Scan to report', text: 'Every machine has a QR tag. An operator scans it, describes the fault and adds a photo. The right technician is alerted at once, and it escalates if nobody accepts.' },
      { go: 'work', el: '#woBody', title: 'Work orders with a full time log', text: 'Reported, assigned, arrival logged, repair started, parts needed, ordered and received, completed, then verified and closed. Each step is timed and signed.' },
      { go: 'pm', el: '#pmB', title: 'Preventive maintenance', text: 'Calendar and meter plans create their own work orders before they fall due. Compliance is tracked against the due date.' },
      { go: 'calibration', el: '#cB', title: 'Calibration', text: 'Record as-found and as-left readings against tolerance, then print a certificate in the ISO/IEC 17025 reporting format. Overdue instruments are flagged.' },
      { go: 'calibration', el: '#navOrders', title: 'Stores and parts orders', text: 'Request, approve, PO, deliver, issue. The job waits on parts and the technician is told when they arrive. Restart this tour from Settings and help.' },
    ], { force }), force ? 500 : 900);
  };
  PM.startLoop(); PM.startFeeds();
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (PM.net.online) setTimeout(() => { const n = PM.flush(); if (n) PM.toast(n + ' offline action(s) synced'); }, 1500);
  counts();
  PM.render();
  if (!/^#\/(report|tech)/.test(location.hash)) PM.startTour(false);
})();
