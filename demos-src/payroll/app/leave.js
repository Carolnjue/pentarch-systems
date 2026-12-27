// Leave and attendance.
import { html, Icon, useState, toast, tryAct, PageHead, DataTable, Tabs, Chips, Stat, editRecord, downloadBlob, num, fdate, useStore } from '../shared/ui.js';
import { S, co, me, can, curYm, monthName, LEAVE_STATUS, Note, P, op } from './common.js';
import { sum } from '../core/util.js';

export function leaveForm(empOptions, fixedEmp) {
  return editRecord({ title: 'Leave request', okLabel: 'Submit request', fields: [
    ...(fixedEmp ? [] : [{ k: 'empId', label: 'Employee', type: 'select', req: true, num: true, span: 2, options: empOptions }]),
    { k: 'type', label: 'Type', type: 'select', req: true, options: Object.entries(P.LEAVE_TYPES).map(([value, t]) => ({ value, label: t.label })) },
    { k: 'from', label: 'First day', type: 'date', req: true }, { k: 'to', label: 'Last day', type: 'date', req: true }, { k: 'reason', label: 'Note', type: 'textarea', span: 2 }],
    value: { type: 'annual', empId: fixedEmp } });
}

export function Leave() {
  useStore(S.store);
  const s = S.store; const u = me(); const today = op.today(s);
  const [tab, setTab] = useState('requests'); const [f, setF] = useState('pending');
  const team = can('leave-all') ? s.all('employees') : s.all('employees').filter((e) => e.managerId === u.empId);
  const teamIds = new Set(team.map((e) => e.id));
  const all = s.all('leaves').filter((l) => teamIds.has(l.empId)).sort((a, b) => (a.from < b.from ? 1 : -1));
  const rows = all.filter((l) => !f || l.status === f);
  const decide = async (l, ok) => { let note = ''; if (!ok) { const v = await editRecord({ title: 'Decline request', okLabel: 'Decline', fields: [{ k: 'note', label: 'Reason for the employee', type: 'textarea', req: true }] }); if (!v) return; note = v.note; } tryAct(() => op.decideLeave(s, l, ok, note), ok ? 'Leave approved' : 'Leave declined'); };
  const add = async () => { const v = await leaveForm(team.filter((e) => !e.end).map((e) => ({ value: e.id, label: e.name }))); if (v) tryAct(() => op.requestLeave(s, v), 'Request added'); };
  const cutoff = co().carryCutoff || '03-31';
  const carryRows = team.filter((e) => !e.end || e.end >= today).flatMap((e) => P.carryStatus(e, s.all('leaves'), today, cutoff).filter((c) => c.state !== 'used').map((c) => ({ ...c, id: `${e.id}-${c.year}`, empId: e.id, name: e.name })));
  const approve = async (c) => { const v = await editRecord({ title: `Approve carrying ${c.left} days from ${c.year}`, okLabel: 'Record approval', fields: [{ k: 'note', label: 'What was agreed, and the new date', type: 'textarea', req: true, span: 2 }] }); if (v) tryAct(() => op.approveCarry(s, c.empId, c.year, v.note), 'Approval recorded'); };
  const upcoming = s.all('leaves').filter((l) => teamIds.has(l.empId) && l.status === 'approved' && l.to >= today).sort((a, b) => (a.from < b.from ? -1 : 1));
  return html`<${PageHead} title="Leave" actions=${(can('leave-all') || can('leave-team')) && html`<button class="btn primary" onClick=${add}><${Icon} n="i-plus" /> Record leave</button>`}><p class="page-sub">${can('leave-all') ? 'Requests from everyone. Line managers decide for their teams; HR and the director can decide any.' : `Requests from your team (${team.length} people).`} Annual leave is counted in working days, ${co().week === 5 ? 'Monday to Friday' : 'Monday to Saturday'}, excluding public holidays.</p><//>
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'requests', label: 'Requests', count: all.filter((l) => l.status === 'pending').length }, { k: 'balances', label: 'Balances', count: carryRows.filter((c) => c.state === 'expired').length || undefined }, { k: 'upcoming', label: 'Who is away', count: upcoming.length }, { k: 'policy', label: 'Entitlements' }]} />
    ${tab === 'requests' && html`<${Chips} value=${f} onChange=${setF} options=${[{ value: 'pending', label: 'Pending', count: all.filter((l) => l.status === 'pending').length }, { value: 'approved', label: 'Approved' }, { value: 'declined', label: 'Declined' }, { value: '', label: 'All', count: all.length }]} /><div style="height:10px"></div>
      <${DataTable} rows=${rows} columns=${[{ k: 'emp', label: 'Employee', m: 'title', render: (l) => html`<b>${op.empName(s, l.empId)}</b>` }, { k: 'type', label: 'Type', m: 'sub', render: (l) => P.LEAVE_TYPES[l.type].label }, { k: 'from', label: 'Dates', m: 'sub', render: (l) => `${fdate(l.from)} to ${fdate(l.to)}` }, { k: 'days', label: 'Days', align: 'r', m: 'right' }, { k: 'bal', label: 'Annual balance', align: 'r', render: (l) => (l.type === 'annual' ? num(P.annualBalance(s.get('employees', l.empId), s.all('leaves'), l.from).balance, 1) : '—') },
        { k: 'status', label: 'Status', m: 'sub', render: (l) => html`<span class=${'badge ' + LEAVE_STATUS[l.status][1]}>${LEAVE_STATUS[l.status][0]}</span>${l.decidedBy ? html` <span class="small muted">by ${l.decidedBy}</span>` : ''}` },
        { k: 'a', label: '', sort: false, m: 'sub', render: (l) => (l.status === 'pending' && op.canDecide(s, l) ? html`<span class="inline-actions"><button class="btn sm primary" onClick=${(e) => { e.stopPropagation(); decide(l, true); }}>Approve</button><button class="btn sm" onClick=${(e) => { e.stopPropagation(); decide(l, false); }}>Decline</button></span>` : '') }]} empty="No requests here." />`}
    ${tab === 'balances' && html`<${DataTable} rows=${team.filter((e) => !e.end || e.end >= today).map((e) => ({ ...e, b: P.annualBalance(e, s.all('leaves'), today), sick: sum(s.all('leaves').filter((l) => l.empId === e.id && l.type === 'sick' && l.status === 'approved' && l.from.startsWith(today.slice(0, 4))), (l) => l.days) }))} columns=${[{ k: 'name', label: 'Employee', m: 'title' }, { k: 'dept', label: 'Department', m: 'meta' }, { k: 'car', label: 'Carried in', align: 'r', val: (e) => e.b.carried }, { k: 'acc', label: 'Earned this year', align: 'r', val: (e) => e.b.accrued }, { k: 'tak', label: 'Taken', align: 'r', val: (e) => e.b.taken, m: 'meta' }, { k: 'sick', label: 'Sick days', align: 'r', val: (e) => e.sick, m: 'meta' }, { k: 'bal', label: 'Annual balance', align: 'r', m: 'right', val: (e) => e.b.balance, render: (e) => html`<b>${num(e.b.balance, 1)}</b>` }]} />
      <div class="panel" style="margin-top:14px"><div class="panel-h"><h2>Carried-over days</h2><span class="small muted">${carryRows.filter((c) => c.state === 'expired').length} past 18 months · ${carryRows.filter((c) => ['soon', 'policy'].includes(c.state)).length} to plan</span></div>
        <${DataTable} dense rows=${carryRows} columns=${[{ k: 'name', label: 'Employee', m: 'title', render: (c) => html`<b>${c.name}</b>` }, { k: 'year', label: 'Earned in', m: 'meta' }, { k: 'left', label: 'Days left', align: 'r', m: 'right', render: (c) => num(c.left, 1) }, { k: 'policyBy', label: 'Company date', m: 'meta', render: (c) => fdate(c.policyBy) }, { k: 'expires', label: '18 months end', m: 'sub', render: (c) => fdate(c.expires) },
          { k: 'state', label: 'Status', m: 'sub', render: (c) => html`<span class=${'badge ' + P.CARRY_STATE[c.state][1]}>${P.CARRY_STATE[c.state][0]}</span>${c.approval ? html`<br /><span class="small muted">${c.approval.by}, ${fdate(c.approval.on)}: ${c.approval.note}</span>` : ''}` },
          { k: 'a', label: '', sort: false, m: 'sub', render: (c) => (c.state === 'expired' && can('leave-all') ? html`<button class="btn sm" onClick=${(e) => { e.stopPropagation(); approve(c); }}>Record approval</button>` : '') }]} empty="No days carried in from earlier years." /></div>
      <div style="height:10px"></div><${Note} icon="i-info">The Employment Act (s.28(4)) lets unused days be taken up to 18 months after the end of the leave year they were earned in. The company date (${new Date(`2000-${cutoff}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}) is a reminder to plan the leave: a policy cannot cancel days inside the 18 months (Mburugu v Radio Africa, 2022). After 18 months the days are flagged until you agree dates with the employee or record an approval to carry them. Nothing is removed automatically, and leave not taken is paid out when someone leaves.</${Note}>`}
    ${tab === 'upcoming' && html`<${DataTable} rows=${upcoming} columns=${[{ k: 'emp', label: 'Employee', m: 'title', render: (l) => op.empName(s, l.empId) }, { k: 'type', label: 'Type', m: 'sub', render: (l) => P.LEAVE_TYPES[l.type].label }, { k: 'from', label: 'Away', m: 'sub', render: (l) => `${fdate(l.from)} to ${fdate(l.to)}` }, { k: 'days', label: 'Days', align: 'r', m: 'right' }]} empty="Nobody is on approved leave from today." />
      <div class="panel" style="margin-top:14px"><div class="panel-h"><h2>Public holidays</h2></div><${DataTable} dense rows=${Object.entries(P.HOLIDAYS).filter(([d]) => d >= today).slice(0, 8).map(([d, n]) => ({ id: d, d, n }))} columns=${[{ k: 'd', label: 'Date', m: 'title', render: (x) => fdate(x.d) }, { k: 'n', label: 'Holiday', m: 'sub' }]} /></div>`}
    ${tab === 'policy' && html`<${DataTable} rows=${Object.entries(P.LEAVE_TYPES).map(([k, t]) => ({ id: k, ...t }))} columns=${[{ k: 'label', label: 'Type', m: 'title' }, { k: 'days', label: 'Days a year', align: 'r', m: 'right', render: (t) => (t.days ? `${t.days} ${t.unit}` : '—') }, { k: 'pay', label: 'Pay', m: 'meta', render: (t) => ({ full: 'Full pay', split: 'Full, then half', none: 'Unpaid' })[t.pay] }, { k: 'note', label: 'Rule', m: 'sub' }]} />`}`;
}

// ---------- attendance ----------
export function sampleAttendance(s, ym = curYm()) {
  const tracked = s.where('employees', (e) => e.tracksTime && (!e.end || e.end >= `${ym}-01`));
  const out = ['Staff No,Date,In,Out'];
  const last = Math.min(24, P.monthDays(ym));
  for (const e of tracked) for (let i = 1; i <= last; i++) {
    const d = `${ym}-${String(i).padStart(2, '0')}`; const sun = P.dow(d) === 0; const k = (i + e.id) % 9;
    if (P.HOLIDAYS[d] && !(e.dept === 'Kitchen' || e.dept === 'Security')) continue;
    if (sun && !(e.dept === 'Kitchen' || e.dept === 'Security')) continue;
    if (sun && (Math.floor(i / 7) + e.id) % 2) continue;
    if (e.no === 'MRL-025' && (i === 9 || i === 17)) continue;
    if (s.find('leaves', (l) => l.empId === e.id && l.status === 'approved' && l.from <= d && l.to >= d)) continue;
    const night = e.dept === 'Security'; const long = e.dept === 'Kitchen' && k < 3 || (P.HOLIDAYS[d] && e.dept === 'Kitchen');
    out.push(`${e.no},${String(i).padStart(2, '0')}/${ym.slice(5)}/${ym.slice(0, 4)},${night ? '18:00' : '07:00'},${night ? '06:00' : long ? '19:00' : '16:00'}`);
  }
  out.push(`MRL-099,02/${ym.slice(5)}/${ym.slice(0, 4)},07:00,16:00`);
  out.push(`MRL-006,03/${ym.slice(5)}/${ym.slice(0, 4)},7am,4pm`);
  return out.join('\r\n');
}
export function Attendance() {
  useStore(S.store);
  const s = S.store; const months = [...new Set(s.all('attendance').map((a) => a.date.slice(0, 7)))].sort().reverse();
  const [ym, setYm] = useState(months[0] || curYm()); const [res, setRes] = useState(null);
  const tracked = s.where('employees', (e) => e.tracksTime && (!e.end || e.end >= `${ym}-01`));
  const run = op.runFor(s, curYm());
  const doImport = (text, name) => tryAct(() => { const rows = P.parseAttendanceCSV(text); const r = op.importAttendance(s, rows); setRes({ ...r, name }); if (r.months[0]) setYm(r.months[0]); if (run && run.status === 'draft') op.recompute(s, run); toast(`${r.added} records imported${r.unknown.length + r.bad.length ? `; ${r.unknown.length + r.bad.length} rows skipped` : ''}`); });
  const onFile = async (f) => { if (f) doImport(await f.text(), f.name); };
  const summary = tracked.map((e) => ({ ...e, sm: P.attendanceSummary(s.where('attendance', (a) => a.empId === e.id), ym, co().week, op.attendanceUpTo(s, ym)) }));
  return html`<${PageHead} title="Attendance" actions=${html`<select class="inp" style="width:auto" value=${ym} onChange=${(e) => setYm(e.target.value)} aria-label="Month">${[...new Set([curYm(), ...months])].map((x) => html`<option value=${x}>${monthName(x)}</option>`)}</select>`}><p class="page-sub">Clock-in records from a biometric terminal or a sheet: Staff No, Date, In, Out. Hours over 52 in a week are paid at 1.5×, and hours on a Sunday or public holiday at 2×, at basic ÷ 225 an hour. Unexplained absences come off pay at the daily rate.</p><//>
    <div class="panel" style="margin-bottom:16px"><div class="panel-b row" style="justify-content:space-between"><div class="row"><label class="btn primary"><${Icon} n="i-file-up" /> Import CSV<input type="file" accept=".csv,text/csv" style="position:absolute;width:1px;height:1px;opacity:0" onChange=${(e) => onFile(e.target.files[0])} /></label>${can('attendance') && html`<button class="btn" onClick=${() => doImport(sampleAttendance(s), `clock-export-${curYm()}.csv`)}><${Icon} n="i-sparkles" /> Import this month's sample export</button>`}<button class="btn ghost" onClick=${() => downloadBlob(new Blob([sampleAttendance(s)], { type: 'text/csv' }), `sample-attendance-${curYm()}.csv`)}><${Icon} n="i-download" /> Sample file</button></div><span class="small muted">${tracked.length} staff on time and attendance</span></div>
      ${res && html`<div class="panel-b" style="border-top:1px solid var(--line-2)"><${Note} tone=${res.unknown.length || res.bad.length ? 'warn' : 'ok'} icon="i-file-check">${res.name}: ${res.added} records for ${res.staff.length} staff.${res.unknown.length ? ` Skipped ${res.unknown.length} row(s) with unknown staff numbers (${res.unknown.map((r) => `row ${r.row}: ${r.staffNo}`).join(', ')}).` : ''}${res.bad.length ? ` Skipped ${res.bad.length} row(s) with times not in HH:MM (${res.bad.map((r) => `row ${r.row}`).join(', ')}).` : ''}${run && run.status === 'draft' ? ' The draft pay run has been recalculated.' : ''}</${Note}></div>`}</div>
    <div class="stats"><${Stat} label="Hours worked" value=${num(sum(summary, (e) => e.sm.worked), 1)} /><${Stat} label="Overtime at 1.5×" value=${num(sum(summary, (e) => e.sm.ot15), 1)} /><${Stat} label="Rest day and holiday at 2×" value=${num(sum(summary, (e) => e.sm.ot20), 1)} /><${Stat} label="Absent days" value=${sum(summary, (e) => e.sm.absentDates.length)} tone=${summary.some((e) => e.sm.absentDates.length) ? 'warn' : ''} /></div>
    <${DataTable} rows=${summary} columns=${[{ k: 'name', label: 'Employee', m: 'title', render: (e) => html`<b>${e.name}</b><br /><span class="small muted">${e.no} · ${e.dept}</span>` }, { k: 'days', label: 'Days present', align: 'r', val: (e) => e.sm.daysPresent }, { k: 'h', label: 'Hours', align: 'r', val: (e) => e.sm.worked, m: 'meta' }, { k: 'o', label: 'OT 1.5×', align: 'r', val: (e) => e.sm.ot15, m: 'meta' }, { k: 'o2', label: 'OT 2×', align: 'r', val: (e) => e.sm.ot20, m: 'meta' }, { k: 'abs', label: 'Absent', m: 'right', render: (e) => (e.sm.daysPresent ? (e.sm.absentDates.length ? html`<span class="badge amber">${e.sm.absentDates.length} days</span>` : '0') : html`<span class="muted small">no records</span>`) }]} empty="No staff on time and attendance." />`;
}
