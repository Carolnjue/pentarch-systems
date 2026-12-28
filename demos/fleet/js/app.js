/* Pentarch Fleet: shared helpers, navigation and roles.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL;
  P.appTitle = 'Pentarch Fleet'; P.storeKey = 'pentarch-fleet'; P.defaultRoute = 'overview';
  P.DB = P.Store('pentarch-fleet:data', 4, () => window.FLDATA.seed(Date.now()));
  const D = () => P.DB.data; P.D = D;
  P.tenantName = () => (D() ? D().settings.name : 'Pentarch Fleet');
  P.save = () => P.DB.save();
  P.log = (what) => { D().log.unshift({ t: Date.now(), who: P.roleLabel(), what }); D().log.length = Math.min(D().log.length, 200); };

  /* lookups */
  P.veh = (id) => D().vehicles.find((v) => v.id === id);
  P.crewOf = (id) => D().crew.find((c) => c.id === id);
  P.crewName = (id) => { const c = P.crewOf(id); return c ? c.name : '—'; };
  P.routeOf = (id) => D().routes.find((r) => r.id === id);
  P.member = (id) => D().members.find((m) => m.id === id);
  P.ownerName = (v) => (v.ownerId ? P.member(v.ownerId).name : D().settings.name + ' (SACCO-owned)');
  P.garage = (id) => D().garages.find((g) => g.id === id);
  P.dayRec = (vid, date) => D().collections.find((c) => c.vehicleId === vid && c.date === date);
  P.diesel = (date) => window.FLDATA.dieselPrice(date || P.today());
  P.vLink = (v) => `<a href="#/vehicle/${v.id}" class="strong">${P.esc(v.reg)}</a>`;
  P.cLink = (id) => { const c = P.crewOf(id); return c ? `<a href="#/crew/${c.id}">${P.esc(c.name)}</a>` : '<span class="muted">Unassigned</span>'; };
  P.ITEMS = window.FLDATA.INSPECTION_ITEMS;
  P.DOCS = [['inspection', 'NTSA inspection'], ['insurance', 'Insurance'], ['rsl', 'Road service licence'], ['limiter', 'Speed limiter certificate']];
  P.docBadge = (expiry) => { const s = FL.docStatus(expiry, P.today(), D().settings.docWarnDays); return P.badge(s.label, s.k === 'ok' ? 'ok' : s.k === 'due' ? 'warn' : 'err'); };
  P.statusBadge = (s) => P.badge({ open: 'Open', declared: 'Declared', cleared: 'Cleared', off: 'Off duty' }[s] || s, { open: 'info', declared: 'warn', cleared: 'ok', off: '' }[s] || '');
  P.vehStatus = (v) => P.badge({ active: 'On the road', garage: 'In garage', parked: 'Parked' }[v.status], { active: 'ok', garage: 'warn', parked: '' }[v.status]);
  P.isSacco = () => D().settings.type === 'sacco';
  P.ownerWord = () => (D().settings.type === 'sacco' ? 'Member' : 'Owner');

  /* compliance roll-up used by overview, nav counts and the compliance screen */
  P.complianceItems = () => {
    const out = []; const s = D().settings; const t = P.today();
    D().vehicles.forEach((v) => P.DOCS.forEach(([k, label]) => { const d = v.docs[k]; const st = FL.docStatus(d && d.expiry, t, s.docWarnDays); out.push({ id: v.id + ':' + k, kind: 'vehicle', ref: v, doc: k, label, expiry: d && d.expiry, docRef: d && d.ref, st, who: v.reg }); }));
    D().vehicles.forEach((v) => { const due = FL.inspectionDue(v.id, D().inspections, t); const st = FL.docStatus(due.due, t, 1); if (st.k === 'due' && st.days > 0) st.k = 'ok'; st.label = st.k === 'expired' ? `Overdue ${-st.days} d` : st.k === 'due' ? 'Due today' : `Next by ${P.dm(due.due)}`; out.push({ id: v.id + ':weekly', kind: 'vehicle', ref: v, doc: 'weekly', label: 'Weekly defect inspection', expiry: due.due, docRef: due.last ? 'Last ' + P.dm(due.last) : 'None', st, who: v.reg }); });
    D().vehicles.forEach((v) => { const ct = FL.countyTicket(v, t, 5); const st = { k: ct.k, label: ct.k === 'ok' ? 'Paid for ' + P.monthLabel(ct.month) : ct.k === 'due' ? `Pay by the 5th (${ct.left} d) for the lower rate` : 'Unpaid this month, full rate applies', days: ct.left }; out.push({ id: v.id + ':county', kind: 'vehicle', ref: v, doc: 'county', label: 'County seasonal ticket', expiry: t.slice(0, 7) + '-05', docRef: v.countyPaid === t.slice(0, 7) ? v.countyRef : 'Last paid ' + P.monthLabel(v.countyPaid), st, who: v.reg }); });
    D().crew.forEach((c) => { [['badgeExpiry', 'PSV badge'], ['dlExpiry', 'Driving licence']].forEach(([k, label]) => { if (k === 'dlExpiry' && c.role !== 'driver') return; const st = FL.docStatus(c[k], t, s.docWarnDays); out.push({ id: c.id + ':' + k, kind: 'crew', ref: c, doc: k, label, expiry: c[k], docRef: k === 'badgeExpiry' ? c.badgeNo : c.dlNo, st, who: c.name }); }); });
    return out;
  };

  /* roles */
  P.role = () => localStorage.getItem(P.storeKey + ':role') || 'manager';
  P.setRole = (r) => { localStorage.setItem(P.storeKey + ':role', r); };
  P.roleLabel = () => { const r = P.role(); if (r === 'manager') return 'Fleet manager'; if (r === 'clerk') return 'Stage clerk'; if (r.startsWith('owner:')) return P.member(r.slice(6)).name; if (r.startsWith('driver:')) return P.crewName(r.slice(7)); return r; };
  const NAV = [
    ['overview', 'layout-dashboard', 'Overview', 'mc'],
    ['collections', 'banknote', 'Collections', 'mc', 'cntCol'],
    ['map', 'map', 'Live map', 'mc', 'cntAlerts'],
    ['g', 'Fleet'],
    ['vehicles', 'bus-front', 'Vehicles', 'm'],
    ['crew', 'users', 'Drivers and conductors', 'm'],
    ['compliance', 'shield-check', 'Compliance', 'm', 'cntDocs'],
    ['trips', 'route', 'Trips and routes', 'mc'],
    ['fuel', 'fuel', 'Fuel', 'mc', 'cntFuel'],
    ['worktickets', 'clipboard-list', 'Work tickets and charters', 'm', 'cntWT'],
    ['maintenance', 'wrench', 'Maintenance', 'm', 'cntJobs'],
    ['fines', 'triangle-alert', 'Fines and incidents', 'm'],
    ['g', 'Money'],
    ['statements', 'file-text', 'Owner statements', 'm'],
    ['owners', 'contact', 'Members', 'm'],
    ['reports', 'chart-column', 'Reports', 'm'],
    ['settings', 'settings', 'Settings', 'm'],
  ];
  P.allowed = (route) => { const r = P.role(); if (r === 'manager') return true; const n = NAV.find((x) => x[0] === route); if (r === 'clerk') return !!(n && n[3] && n[3].includes('c')) || ['vehicle', 'job'].includes(route); if (r.startsWith('owner:')) return route === 'owner' || route === 'statement'; if (r.startsWith('driver:')) return route === 'driver'; return false; };
  P.roleHome = () => { const r = P.role(); if (r.startsWith('owner:')) return '#/owner/' + r.slice(6); if (r.startsWith('driver:')) return '#/driver/' + r.slice(7); return '#/overview'; };
  P.buildNav = () => {
    const r = P.role(); const nav = document.getElementById('nav'); let html = '';
    if (r.startsWith('owner:')) html = `<div class="grp">${P.ownerWord()} portal</div><a href="#/owner/${r.slice(6)}" data-route="owner">${P.icon('house')}My vehicles</a>`;
    else if (r.startsWith('driver:')) html = `<div class="grp">Crew app</div><a href="#/driver/${r.slice(7)}" data-route="driver">${P.icon('smartphone')}Today</a>`;
    else NAV.forEach((n) => {
      if (n[0] === 'g') { html += `<div class="grp">${n[1]}</div>`; return; }
      if (r === 'clerk' && !n[3].includes('c')) return;
      if (!P.isSacco() && (n[0] === 'owners' || (D().settings.type === 'corporate' && (n[0] === 'statements' || n[0] === 'collections')))) return;
      const label = n[0] === 'owners' ? (P.isSacco() ? 'Members' : 'Owners') : n[2];
      html += `<a href="#/${n[0]}" data-route="${n[0]}">${P.icon(n[1])}${label}${n[4] ? `<span class="count" id="${n[4]}" hidden></span>` : ''}</a>`;
    });
    nav.innerHTML = html; P.updateCounts();
    const sel = document.getElementById('roleSel');
    sel.innerHTML = `<optgroup label="SACCO office"><option value="manager">Fleet manager</option><option value="clerk">Stage clerk</option></optgroup>
      <optgroup label="${P.ownerWord()} portal">${D().members.map((m) => `<option value="owner:${m.id}">${P.esc(m.name)}</option>`).join('')}</optgroup>
      <optgroup label="Crew app">${D().crew.filter((c) => c.vehicleId && c.role === 'driver').slice(0, 12).map((c) => `<option value="driver:${c.id}">${P.esc(c.name)} · ${P.esc(P.veh(c.vehicleId).reg)}</option>`).join('')}</optgroup>`;
    sel.value = r;
    document.getElementById('tenantName').textContent = D().settings.name;
  };
  P.updateCounts = () => {
    const set = (id, n, alert) => { const el = document.getElementById(id); if (!el) return; el.hidden = !n; el.textContent = n; el.classList.toggle('alert', !!alert); };
    const t = P.today();
    set('cntCol', D().collections.filter((c) => c.status === 'declared' || (c.status === 'open' && c.date < t)).length);
    set('cntAlerts', D().alerts.filter((a) => a.status === 'new').length, true);
    set('cntDocs', P.complianceItems().filter((x) => x.st.k === 'expired').length, true);
    set('cntFuel', FuelFlags().filter((f) => !f.review).length);
    set('cntJobs', D().jobs.filter((j) => j.status !== 'Completed').length);
    set('cntWT', D().workTickets.filter((t) => t.status === 'Requested').length);
  };
  function FuelFlags() { const out = []; const tol = D().settings.fuelTolerance; D().vehicles.forEach((v) => { FL.fuelAnalysis(D().fuel, v, tol).forEach((a) => { if (a.flags.length) { const e = D().fuel.find((f) => f.id === a.id); out.push(Object.assign({}, a, { entry: e, review: e.review, v })); } }); }); return out; }
  P.fuelFlags = FuelFlags;

  document.addEventListener('change', (e) => { if (e.target.id === 'roleSel') { P.setRole(e.target.value); P.buildNav(); location.hash = P.roleHome(); P.toast('Viewing as ' + P.roleLabel()); } });
  P.onAfterRender(() => { const b = document.getElementById('themeBtn'); if (b) b.innerHTML = P.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + (document.documentElement.dataset.theme === 'dark' ? 'Day mode' : 'Dark mode'); P.updateCounts(); });
  document.addEventListener('click', (e) => { if (e.target.closest('#themeBtn')) setTimeout(() => { const b = document.getElementById('themeBtn'); b.innerHTML = P.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + (document.documentElement.dataset.theme === 'dark' ? 'Day mode' : 'Dark mode'); }, 0); });
})();
