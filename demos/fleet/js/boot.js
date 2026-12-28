/* Pentarch Fleet: start-up.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P;
  P.DB.load();
  // roll the sample data forward if the browser kept data from an earlier day
  const d = P.DB.data; const t = P.today();
  if (!d.collections.some((c) => c.date === t)) { P.DB.reset(true); }
  P.initShell();
  P.buildNav();
  const guard = () => { const r = P.parseHash(); if (!P.allowed(r.name)) { location.replace(P.roleHome()); return false; } return true; };
  window.addEventListener('hashchange', guard, true);
  const clock = () => { const el = document.getElementById('clock'); if (el) el.textContent = `${P.dow(P.today())} ${P.dmy(P.today())} · ${P.hm(Date.now())}`; };
  clock(); setInterval(clock, 15000);
  document.addEventListener('click', (e) => { if (e.target.closest('#resetBtn')) setTimeout(() => P.buildNav(), 50); });
  if (!location.hash || !guard()) { if (!location.hash) location.replace(P.roleHome()); }
  P.render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
