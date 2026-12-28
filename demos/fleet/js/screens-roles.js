/* Pentarch Fleet: owner portal and crew app.  by Pentarch Systems */
(function () {
  'use strict';
  const P = window.P; const FL = window.FL; const D = () => P.D(); const esc = P.esc;

  P.route('owner', (args) => {
    const d = D(); const m = P.member(args[0]); if (!m) return '<p>Member not found.</p>';
    const t = P.today(); const vs = d.vehicles.filter((v) => v.ownerId === m.id);
    const mtdFrom = t.slice(0, 7) + '-01'; const mtdTo = P.addDays(t, -1);
    const mtd = mtdTo >= mtdFrom ? vs.map((v) => FL.vehicleStatement(v, d, mtdFrom, mtdTo)) : [];
    const mgr = P.role() === 'manager';
    const sts = d.statements.filter((s) => s.ownerId === m.id && (mgr || s.status !== 'draft')).sort((a, b) => (a.from < b.from ? 1 : -1));
    const lastPaid = sts.find((s) => s.status === 'paid');
    const days = []; for (let i = 13; i >= 0; i--) days.push(P.addDays(t, -i));
    const chart = P.barChart({ labels: days.map((x) => P.dm(x)), series: vs.map((v, i) => ({ name: v.reg, color: ['var(--brand)', 'var(--accent)', 'var(--ok)'][i % 3], values: days.map((dt) => { const c = P.dayRec(v.id, dt); return c && c.worked ? c.mpesa + c.cash : 0; }) })), fmt: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)) });
    setTimeout(() => { P.onTill = (tx) => { if (vs.some((v) => v.id === tx.vehicleId)) P.rerender(); }; P.cleanup.push(() => { P.onTill = null; }); });
    return `${mgr ? `<div class="crumb"><a href="#/owners">Members</a> / ${esc(m.name)}</div>` : ''}${P.head(mgr ? esc(m.name) : `Welcome, ${esc(m.name.split(' ')[0])}`, `${P.ownerWord()} ${esc(m.memberNo)} · ${vs.length} vehicle${vs.length === 1 ? '' : 's'} with ${esc(d.settings.name)}`)}
      <div class="kpis">
        ${P.kpi('M-Pesa on your tills today', P.kes(P.sum(vs, (v) => (P.dayRec(v.id, t) || { mpesa: 0 }).mpesa)), 'Updates as passengers pay <span class="demo-tag">Demo</span>')}
        ${P.kpi('This month so far, before deductions', P.kes(P.sum(mtd, (l) => l.fareIncome)), mtd.length ? `${P.dm(mtdFrom)} to ${P.dm(mtdTo)}` : 'Starts tomorrow')}
        ${P.kpi('This month so far, after deductions', P.kes(P.sum(mtd, (l) => l.net)), 'Estimate until the statement is approved')}
        ${P.kpi('Last payment', lastPaid ? P.kes(lastPaid.net) : '—', lastPaid ? `${P.monthLabel(lastPaid.from.slice(0, 7))} · paid ${P.dmy(lastPaid.paidAt)}` : '')}
      </div>
      <div class="grid${vs.length > 2 ? '3' : '2'}" style="margin-bottom:16px">${vs.map((v) => { const c = P.dayRec(v.id, t) || {}; const docs = P.DOCS.map(([k]) => FL.docStatus(v.docs[k].expiry, t, d.settings.docWarnDays)); const worst = docs.find((x) => x.k === 'expired') || docs.find((x) => x.k === 'due'); const svc = FL.serviceStatus(v); const p = P.vehPos(v);
        return P.card(`${esc(v.reg)}`, `${P.dl([['Today, M-Pesa', P.kes(c.mpesa || 0)], ['Trips today', String(c.trips || 0)], ['Driver', esc(P.crewName(v.driverId))], ['Now', p.state === 'parked' ? esc(p.place) : `${p.speed} km/h near ${esc(p.place || '')}`]])}
          <div class="row" style="margin-top:10px">${worst ? P.badge(P.DOCS[docs.indexOf(worst)][1] + ': ' + worst.label, worst.k === 'expired' ? 'err' : 'warn') : P.badge('Documents valid', 'ok')}${svc.k !== 'ok' ? P.badge(svc.k === 'overdue' ? 'Service overdue' : 'Service due soon', 'warn') : ''}</div>`, { sub: `${esc(v.model)} · route ${esc(P.routeOf(v.routeId).code)}`, actions: P.vehStatus(v) }); }).join('')}</div>
      <div class="g-main">
        ${P.card('Collections, last 14 days', chart, { sub: 'Gross per vehicle: M-Pesa plus cash declared' })}
        ${P.card('Statements', sts.length ? `<ul class="list">${sts.map((s) => `<li><span class="dot ${s.status === 'paid' ? 'ok' : 'info'}"></span><div class="li-main"><a href="#/statement/${s.id}"><b>${P.monthLabel(s.from.slice(0, 7))}</b></a><div class="muted small mono">${esc(s.no)}</div></div><div class="li-side"><b>${P.kes(s.net)}</b><div class="small">${s.status === 'paid' ? 'Paid ' + P.dm(s.paidAt) : s.status === 'approved' ? 'Approved' : 'Draft'}</div></div></li>`).join('')}</ul>` : '<p class="muted" style="padding:14px 16px">No statements yet.</p>').replace('class="card-body"', 'class="card-body flush"')}
      </div>`;
  });

  P.route('driver', (args) => {
    const d = D(); const c = P.crewOf(args[0]); if (!c) return '<p>Not found.</p>'; const v = P.veh(c.vehicleId); const t = P.today();
    if (!v) return `<div class="phone"><div class="phone-top"><b>${esc(c.name)}</b></div><div class="phone-body"><p>You are not assigned to a vehicle today. The office will assign you.</p></div></div>`;
    const rec = P.dayRec(v.id, t) || { mpesa: 0, trips: 0, pax: 0, status: 'off', mpesaN: 0 };
    const txs = d.till.filter((x) => x.vehicleId === v.id && P.iso(x.t) === t).sort((a, b) => b.t - a.t).slice(0, 6);
    const fuelToday = P.sum(d.fuel.filter((f) => f.vehicleId === v.id && f.date === t), (f) => f.amount);
    const netSoFar = rec.mpesa - fuelToday;
    const owed = P.sum(d.crewLedger.filter((l) => l.crewId === c.id && !l.settled), (l) => l.amount);
    const myAlerts = d.alerts.filter((a) => a.crewId === c.id && P.iso(a.t) === t);
    const p = P.vehPos(v);
    setTimeout(() => { P.onTill = (tx) => { if (tx.vehicleId === v.id) P.rerender(); }; P.cleanup.push(() => { P.onTill = null; }); });
    return `${P.head('Crew app', 'What the driver sees on their phone during the day.', '<span class="demo-tag">Demo</span>')}
      <div class="phone">
        <div class="phone-top"><div class="row" style="justify-content:space-between"><div><b style="font-size:17px">${esc(c.name)}</b><div class="muted small">${esc(v.reg)} · route ${esc(P.routeOf(v.routeId).code)} ${esc(P.routeOf(v.routeId).name)}</div></div>${P.icon('bus-front')}</div></div>
        <div class="phone-body">
          ${v.payModel === 'target' ? `<div class="ptile"><div class="muted small">Today's target</div><div class="big-num">${P.kes(netSoFar)} <span class="muted" style="font-size:15px">of ${P.kes(v.target)}</span></div>${P.meter(netSoFar, v.target, netSoFar >= v.target ? 'ok' : 'warn')}<div class="small muted" style="margin-top:6px">M-Pesa on the till less fuel bought today. Cash is added when you declare at the end of the day.${netSoFar >= v.target ? ' <b class="pos">Target reached.</b>' : ''}</div></div>`
            : `<div class="ptile"><div class="muted small">M-Pesa on the till today</div><div class="big-num">${P.kes(rec.mpesa)}</div><div class="small muted">Salaried crew: the SACCO banks all takings.</div></div>`}
          <div class="grid2" style="gap:10px"><div class="ptile"><div class="muted small">Trips</div><div class="big-num" style="font-size:24px">${rec.trips}</div></div><div class="ptile"><div class="muted small">Speed now</div><div class="big-num ${p.speed > d.settings.speedLimit ? 'neg' : ''}" style="font-size:24px">${p.speed} <span style="font-size:13px">km/h</span></div></div></div>
          ${myAlerts.length ? `<div class="note warn">${P.icon('triangle-alert')} ${myAlerts.length} speed alert${myAlerts.length > 1 ? 's' : ''} today. The limit is ${d.settings.speedLimit} km/h.</div>` : ''}
          ${!d.inspections.some((i) => i.vehicleId === v.id && i.kind === 'pretrip' && i.date === t) ? `<button class="btn primary" data-act="preTrip" data-id="${v.id}:${c.id}">${P.icon('clipboard-check')}Pre-trip check before the first trip</button>` : ((ins) => ins.result === 'fail' ? `<div class="note warn">${P.icon('triangle-alert')} Today's check found defects. Job card opened; wait for the mechanic.</div>` : `<div class="note">${P.icon('circle-check')} Pre-trip check done at ${P.hm(ins.t)}</div>`)(d.inspections.filter((i) => i.vehicleId === v.id && i.kind === 'pretrip' && i.date === t).slice(-1)[0])}
          <div class="row"><button class="btn primary" data-act="newTrip" data-id="${v.id}" style="flex:1">${P.icon('route')}Trip</button><button class="btn" data-act="newFuel" data-id="${v.id}" style="flex:1">${P.icon('fuel')}Fuel</button>${rec.status === 'open' ? `<button class="btn" data-act="declare" data-id="${rec.id}" style="flex:1">${P.icon('banknote')}Declare</button>` : ''}</div>
          <div class="ptile" style="padding:0"><div style="padding:10px 14px;border-bottom:1px solid var(--line)"><b>Till ${esc(v.till)}</b> <span class="muted small">· ${rec.mpesaN} payments today</span></div><ul class="list">${txs.map((x) => `<li><div class="li-main"><b class="${x.status === 'reversed' ? 'rev' : ''}">${P.kes(x.amount)}</b> ${x.status === 'reversed' ? P.badge('Reversed', 'err') : P.badge('Confirmed by M-Pesa', 'ok')}<div class="muted small mono">${esc(x.code)} · ${P.mask(x.phone)}</div></div><div class="li-side small muted">${P.hm(x.t)}</div></li>`).join('') || '<li class="muted">No payments yet today</li>'}</ul></div>
          <div class="ptile">${P.dl([['Owed to SACCO', `<span class="${owed ? 'neg' : ''}">${P.kes(owed)}</span>`], ['PSV badge', P.dmy(c.badgeExpiry)], ['Licence', c.dlExpiry ? P.dmy(c.dlExpiry) : '—']])}</div>
        </div>
      </div>`;
  });
})();
