/* Pentarch Maintain — overview, work orders, QR fault report, technician app.  by Pentarch Systems */
(function () {
  'use strict';
  const PM = window.PM; const { $, $$, esc, icon, kes, num } = PM; const D = () => PM.DB.data;
  const H = 3600e3, MIN = 60e3, DAY = 864e5;

  PM.live = function (fn, ms = 400) { const token = PM.renderId; const f = PM.debounce(() => { if (PM.renderId === token) fn(); }, ms); PM.on('change', f); PM.cleanup.push(() => PM.off('change', f)); };
  PM.onTick = function (fn0) { const token = PM.renderId; const fn = (n) => { if (PM.renderId === token) fn0(n); }; PM.on('tick', fn); PM.cleanup.push(() => PM.off('tick', fn)); };
  PM.pageHead = (title, sub, actions = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="actions">${actions}</div></div>`;
  PM.stChip = (w) => `<span class="st ${w.status}">${PM.WO_LABEL[w.status]}</span>`;
  PM.priChip = (p) => `<span class="pri p${p}" title="${esc(PM.PRI[p])}">P${p}</span>`;
  PM.typeChip = (w) => `<span class="badge ${w.type === 'corrective' ? 'err' : w.type === 'calibration' ? 'info' : 'ok'}">${PM.WO_TYPES[w.type]}</span>`;
  PM.assetLabel = (id) => { const a = PM.asset(id); return a ? `<span class="tag">${esc(a.tag)}</span> ${esc(a.name)}` : '—'; };
  PM.durS = (ms) => { const m = Math.round(ms / 60000); if (m < 60) return m + 'm'; if (m < 1440) return Math.floor(m / 60) + 'h ' + PM.pad(m % 60) + 'm'; return Math.floor(m / 1440) + 'd ' + Math.floor((m % 1440) / 60) + 'h'; };
  PM.dueText = (w) => { if (!PM.isActiveWork(w)) return ''; const ms = w.due - Date.now(); return ms < 0 ? `<span class="sla late">${PM.durS(-ms)} overdue</span>` : `<span class="sla ${ms < 2 * H ? 'warn' : ''}">${PM.durS(ms)} left</span>`; };
  PM.assetOptions = (sel, filter = () => true) => D().sites.map((s) => `<optgroup label="${esc(s.name)}">${D().assets.filter((a) => a.siteId === s.id && filter(a)).map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.tag)} · ${esc(a.name)}</option>`).join('')}</optgroup>`).join('');
  PM.techOptions = (sel = [], multi) => D().techs.map((t) => `<option value="${t.id}" ${sel.includes(t.id) ? 'selected' : ''}>${esc(t.name)} · ${esc(t.role)}${t.onShift ? '' : ' (off shift)'}</option>`).join('');

  /* ================= OVERVIEW ================= */
  PM.route('overview', { title: 'Overview', render(main) {
    const draw = () => {
      const d = D(); const now = Date.now(); const k = PM.kpis(now - 30 * DAY); const kPrev = PM.kpis(now - 60 * DAY, now - 30 * DAY);
      const open = d.workOrders.filter(PM.isActiveWork); const down = d.assets.filter((a) => a.status === 'down');
      const unack = open.filter((w) => !w.ackAt && w.assignees.length && ['reported', 'assigned'].includes(w.status) && w.type === 'corrective');
      const calOver = d.assets.filter((a) => a.cal && ['overdue', 'fail'].includes(PM.calState(a).k)); const low = PM.lowStock();
      const delta = (a, b, lowerBetter) => { if (!b) return ''; const ch = (a - b) / b; const good = lowerBetter ? ch < 0 : ch > 0; return `<span class="${good ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'} ${Math.abs(ch * 100).toFixed(0)}%</span> vs previous 30 days`; };
      $('#ovK', main).innerHTML = [
        ['Open work orders', num(open.length), `${open.filter((w) => w.type === 'corrective').length} breakdowns · ${open.filter((w) => w.due < now).length} overdue`, ''],
        ['Assets down now', num(down.length), down.map((a) => a.tag.replace('SD-', '')).join(', ') || 'All running', down.length ? 'alarm' : ''],
        ['MTTR, 30 days', k.mttr.toFixed(1) + ' h', delta(k.mttr, kPrev.mttr, true), ''],
        ['MTBF, critical assets', num(Math.round(k.mtbf)) + ' h', delta(k.mtbf, kPrev.mtbf, false), ''],
        ['PM compliance', (k.pmCompliance * 100).toFixed(0) + '%', `${k.pmOnTime} of ${k.pmDue} done within 24 h of due`, ''],
        ['Backlog', k.backlogWeeks.toFixed(1) + ' crew-weeks', `${num(Math.round(k.backlogH))} h of open work`, ''],
      ].map(([l, v, s, c]) => `<div class="kpi ${c}"><div class="l">${l}</div><div class="v" ${c ? 'style="color:var(--err)"' : ''}>${v}</div><div class="d">${s}</div></div>`).join('');
      // attention list
      const items = [
        ...unack.map((w) => [w, `<span class="badge err">${icon('siren')}Not acknowledged ${PM.durS(now - (w.assignedAt || w.createdAt))}</span>`]),
        ...d.workOrders.filter((w) => w.status === 'completed').map((w) => [w, '<span class="badge info">Waiting for verification</span>']),
        ...open.filter((w) => w.status === 'parts_received').map((w) => [w, '<span class="badge ok">Parts in stores, resume</span>']),
        ...open.filter((w) => w.due < now && !['completed'].includes(w.status)).map((w) => [w, '<span class="badge err">Overdue</span>']),
      ].filter((x, i, arr) => arr.findIndex((y) => y[0] === x[0]) === i).slice(0, 8);
      $('#ovAtt', main).innerHTML = items.length ? `<div class="fleet-list">${items.map(([w, why]) => `<div class="it" data-w="${w.id}">${PM.priChip(w.priority)}<div class="meta"><div><span class="tag">${w.no}</span> · ${esc(w.title)}</div><div class="small muted">${PM.assetLabel(w.assetId)}</div></div>${why}</div>`).join('')}</div>` : `<div class="empty-state">${icon('circle-check')}<p>Nothing needs you right now.</p></div>`;
      $('#ovCal', main).innerHTML = calOver.length || low.length ? `<div class="fleet-list">${calOver.map((a) => `<div class="it" data-a="${a.id}">${icon('gauge', 'v')}<div class="meta"><div><span class="tag">${esc(a.tag)}</span> ${esc(a.name)}</div><div class="small muted">${esc(PM.calState(a).label)} · calibration</div></div><span class="st ${PM.calState(a).k}">${PM.calState(a).k === 'fail' ? 'Do not use' : 'Overdue'}</span></div>`).join('')}${low.map((p) => `<div class="it" data-p="${p.id}">${icon('package-search', 'v')}<div class="meta"><div>${esc(p.name)}</div><div class="small muted">${p.onHand} on hand · reorder at ${p.reorderLevel} · ${PM.onOrder(p.id)} on order</div></div><span class="badge cod">Low stock</span></div>`).join('')}</div>` : '<div class="empty-state"><p>Calibration and stores are in order.</p></div>';
      // chart: created vs closed
      const days = []; for (let i = 13; i >= 0; i--) days.push(PM.startOfDay(now - i * DAY));
      $('#ovChart', main).innerHTML = PM.barChart({ stacked: false, labels: days.map((x) => new Date(x).getDate() + ' ' + PM.MONTHS[new Date(x).getMonth()]), series: [{ name: 'Breakdowns reported', cls: 's1', data: days.map((t) => d.workOrders.filter((w) => w.type === 'corrective' && w.createdAt >= t && w.createdAt < t + DAY).length) }, { name: 'PM and calibration done', cls: 's2', data: days.map((t) => d.workOrders.filter((w) => w.type !== 'corrective' && w.completedAt >= t && w.completedAt < t + DAY).length) }, { name: 'Breakdowns fixed', cls: 's4', data: days.map((t) => d.workOrders.filter((w) => w.type === 'corrective' && w.completedAt >= t && w.completedAt < t + DAY).length) }] });
      // downtime by asset
      const by = {}; d.workOrders.forEach((w) => { const h = PM.downHours(w, now - 30 * DAY); if (h) by[w.assetId] = (by[w.assetId] || 0) + h; });
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7); const mx = Math.max(1, ...top.map((x) => x[1]));
      $('#ovDown', main).innerHTML = top.map(([id, h]) => `<div class="r"><span title="${esc(PM.asset(id).name)}">${esc(PM.asset(id).tag.replace('SD-', ''))}</span><span class="track"><i style="width:${(h / mx) * 100}%;background:var(--err)"></i></span><span class="num mono">${h.toFixed(1)} h</span></div>`).join('') || '<p class="muted">No downtime.</p>';
      // team
      $('#ovTeam', main).innerHTML = d.techs.filter((t) => !/manager/i.test(t.role)).map((t) => { const mine = open.filter((w) => w.assignees.includes(t.id)); const now1 = mine.find((w) => w.status === 'in_progress'); return `<div class="it" data-t="${t.id}"><span class="st ${t.onShift ? (now1 ? 'in_progress' : 'running') : 'standby'}"></span><div class="meta"><div><b>${esc(t.name)}</b> <span class="small muted">${esc(t.role)}</span></div><div class="small muted">${now1 ? 'On ' + now1.no + ' · ' + esc(PM.asset(now1.assetId).tag) : t.onShift ? 'Available' : 'Off shift'}</div></div><span class="badge">${mine.length} open</span></div>`; }).join('');
      $$('[data-w]', main).forEach((el) => (el.onclick = () => PM.openWO(el.dataset.w)));
      $$('[data-a]', main).forEach((el) => (el.onclick = () => PM.openAsset(el.dataset.a)));
      $$('[data-p]', main).forEach((el) => (el.onclick = () => PM.go('#/parts')));
      $$('[data-t]', main).forEach((el) => (el.onclick = () => PM.go('#/tech/' + el.dataset.t)));
    };
    main.innerHTML = PM.pageHead('Maintenance overview', `${esc(D().tenant.name)} · ${esc(D().tenant.plant)} and Nakuru centre · ${PM.fmtDate(Date.now())}`, `<a class="btn" href="#/report/SD-FIL-001">${icon('qr-code')}Scan-to-report page</a><button class="btn primary" id="ovNew">${icon('plus')}New work order</button>`) +
      `<div class="kpis" id="ovK"></div><div class="layout-2"><div class="stack"><div class="card"><header><h3>Needs attention</h3><span class="sub">Escalations, verifications and overdue work</span><span class="sp"></span><a class="btn sm ghost" href="#/work">All work orders</a></header><div id="ovAtt"></div></div><div class="card"><header><h3>Breakdowns and planned work, last 14 days</h3></header><div class="pad" id="ovChart"></div></div></div>
      <div class="stack"><div class="card"><header><h3>Calibration and stores alerts</h3></header><div id="ovCal"></div></div><div class="card"><header><h3>Downtime by asset, 30 days</h3></header><div class="pad bars-h" id="ovDown"></div></div><div class="card"><header><h3>Team now</h3></header><div class="fleet-list" id="ovTeam"></div></div></div></div>`;
    $('#ovNew', main).onclick = () => PM.newWOModal();
    draw(); PM.live(draw, 700);
  } });

  /* ================= WORK ORDERS ================= */
  PM.route('work', { title: 'Work orders', render(main) {
    const q = PM.current.query;
    const st = { view: localStorage.getItem('pm-wo-view') || 'list', status: q.get('status') || 'open', type: q.get('type') || '', pri: '', tech: '', asset: q.get('asset') || '', search: '' };
    main.innerHTML = PM.pageHead('Work orders', 'Every repair, PM and calibration job, with its full time log', `<div class="seg" id="woView"><button data-v="list">${icon('list')}List</button><button data-v="board">${icon('square-kanban')}Board</button></div><button class="btn" id="woCsv">${icon('download')}CSV</button><button class="btn primary" id="woNew">${icon('plus')}New work order</button>`) +
      `<div class="chips" id="woChips" style="margin-bottom:10px"></div><div class="toolbar"><input type="search" id="woS" placeholder="Search WO, asset, title"><select id="woT"><option value="">All types</option>${Object.entries(PM.WO_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><select id="woP"><option value="">All priorities</option>${[1, 2, 3, 4].map((p) => `<option value="${p}">${esc(PM.PRI[p])}</option>`).join('')}</select><select id="woTech"><option value="">All technicians</option>${D().techs.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><select id="woA"><option value="">All assets</option>${PM.assetOptions(st.asset)}</select></div><div id="woBody"></div>`;
    $('#woT', main).value = st.type; $('#woA', main).value = st.asset;
    const filtered = () => { const s = st.search.toLowerCase(); return D().workOrders.filter((w) => (!st.type || w.type === st.type) && (!st.pri || String(w.priority) === st.pri) && (!st.tech || w.assignees.includes(st.tech)) && (!st.asset || w.assetId === st.asset) && (!s || (w.no + w.title + PM.asset(w.assetId).tag + PM.asset(w.assetId).name).toLowerCase().includes(s))); };
    const draw = () => {
      $$('#woView button', main).forEach((b) => b.classList.toggle('on', b.dataset.v === st.view));
      const base = filtered(); const groups = { open: base.filter(PM.isActiveWork), unack: base.filter((w) => PM.isActiveWork(w) && !w.ackAt && w.type === 'corrective'), parts: base.filter((w) => ['parts_needed', 'parts_ordered', 'parts_received'].includes(w.status)), verify: base.filter((w) => w.status === 'completed'), overdue: base.filter((w) => PM.isActiveWork(w) && w.due < Date.now()), closed: base.filter((w) => w.status === 'closed'), all: base };
      $('#woChips', main).innerHTML = [['open', 'Open'], ['unack', 'Not acknowledged'], ['parts', 'Waiting on parts'], ['verify', 'To verify'], ['overdue', 'Overdue'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => `<button class="chip ${st.status === k ? 'on' : ''}" data-s="${k}">${l}<span class="n">${groups[k].length}</span></button>`).join('');
      $$('#woChips .chip', main).forEach((c) => (c.onclick = () => { st.status = c.dataset.s; draw(); }));
      const rows = groups[st.status]; const body = $('#woBody', main);
      if (st.view === 'board') {
        const cols = [['New', ['reported', 'assigned']], ['On site', ['arrived']], ['In repair', ['in_progress', 'on_hold']], ['Waiting on parts', ['parts_needed', 'parts_ordered', 'parts_received']], ['To verify', ['completed']], ['Closed (7 days)', ['closed']]];
        const list = (st.status === 'closed' || st.status === 'all') ? base : base.filter((w) => PM.isOpen(w) || (w.status === 'closed' && w.closedAt > Date.now() - 7 * DAY) || (w.status === 'closed' && (w.events.slice(-1)[0].t > Date.now() - 7 * DAY)));
        body.innerHTML = `<div class="kan">${cols.map(([t, ss]) => { const ws = list.filter((w) => ss.includes(w.status) && (t !== 'Closed (7 days)' || w.events.slice(-1)[0].t > Date.now() - 7 * DAY)).sort((a, b) => a.priority - b.priority || a.due - b.due); return `<section class="col"><header><h4>${t}</h4><span class="n">${ws.length}</span></header><div class="cards">${ws.slice(0, 40).map((w) => `<div class="wocard ${PM.isActiveWork(w) && w.due < Date.now() ? 'overdue' : ''}" data-w="${w.id}"><div class="row" style="gap:6px">${PM.priChip(w.priority)}<span class="tag">${w.no}</span><span class="sp"></span>${PM.dueText(w)}</div><div class="t">${esc(w.title)}</div><div class="muted small">${esc(PM.asset(w.assetId).tag)} · ${esc(PM.asset(w.assetId).location)}</div><div class="row small" style="margin-top:6px;gap:6px">${PM.typeChip(w)}<span class="muted">${esc(w.assignees.map((t) => PM.techName(t).split(' ')[0]).join(', ') || 'Unassigned')}</span>${!w.ackAt && w.type === 'corrective' && PM.isActiveWork(w) ? '<span class="badge err">No ack</span>' : ''}</div></div>`).join('') || '<p class="muted small" style="padding:8px">Empty</p>'}</div></section>`; }).join('')}</div>`;
        $$('[data-w]', body).forEach((el) => (el.onclick = () => PM.openWO(el.dataset.w)));
      } else {
        body.innerHTML = '<div class="card" id="woT2"></div>';
        PM.table($('#woT2', body), { rows, sortKey: 'createdAt', onRow: (w) => PM.openWO(w.id), empty: 'No work orders match.', columns: [
          { key: 'priority', label: 'Pri', render: (w) => PM.priChip(w.priority) },
          { key: 'no', label: 'WO', render: (w) => `<span class="tag">${w.no}</span>` },
          { key: 'title', label: 'Work', render: (w) => `<b>${esc(w.title)}</b><div class="small muted">${PM.typeChip(w)} ${esc(w.reportedBy.via === 'QR' ? 'QR report' : w.reportedBy.via === 'PM' ? 'PM schedule' : w.reportedBy.name)}</div>` },
          { key: 'asset', label: 'Asset', sort: (w) => PM.asset(w.assetId).tag, render: (w) => `<span class="tag">${esc(PM.asset(w.assetId).tag)}</span><div class="small muted">${esc(PM.asset(w.assetId).location)}</div>` },
          { key: 'status', label: 'Status', sort: (w) => PM.WO_FLOW.indexOf(w.status), render: (w) => PM.stChip(w) + (w.escalation ? ` <span class="badge err">Esc ${w.escalation}</span>` : '') },
          { key: 'assignees', label: 'Assigned', cls: 'hide-m', sort: (w) => PM.techName(w.assignees[0]), render: (w) => esc(w.assignees.map(PM.techName).join(', ') || '—') },
          { key: 'createdAt', label: 'Reported', cls: 'hide-m', render: (w) => PM.fmtWhen(w.createdAt) },
          { key: 'due', label: 'Due', render: (w) => (PM.isActiveWork(w) ? PM.dueText(w) : `<span class="muted small">${PM.fmtDate(w.completedAt || w.due)}</span>`) },
          { key: 'down', label: 'Downtime', num: true, cls: 'hide-m', sort: (w) => PM.downHours(w), render: (w) => (w.downtime ? PM.downHours(w).toFixed(1) + ' h' + (w.downtime.end ? '' : ' <span class="st down"></span>') : '—') },
        ] });
      }
    };
    $$('#woView button', main).forEach((b) => (b.onclick = () => { st.view = b.dataset.v; localStorage.setItem('pm-wo-view', st.view); draw(); }));
    $('#woS', main).oninput = PM.debounce((e) => { st.search = e.target.value; draw(); }, 150);
    $('#woT', main).onchange = (e) => { st.type = e.target.value; draw(); }; $('#woP', main).onchange = (e) => { st.pri = e.target.value; draw(); };
    $('#woTech', main).onchange = (e) => { st.tech = e.target.value; draw(); }; $('#woA', main).onchange = (e) => { st.asset = e.target.value; draw(); };
    $('#woNew', main).onclick = () => PM.newWOModal();
    $('#woCsv', main).onclick = () => PM.csv('work-orders.csv', ['WO', 'Type', 'Priority', 'Asset', 'Title', 'Status', 'Reported', 'Completed', 'Downtime h', 'Labour h', 'Cost KES'], filtered().map((w) => { const c = PM.woCost(w); return [w.no, PM.WO_TYPES[w.type], w.priority, PM.asset(w.assetId).tag, w.title, PM.WO_LABEL[w.status], PM.fmtDT(w.createdAt), w.completedAt ? PM.fmtDT(w.completedAt) : '', PM.downHours(w).toFixed(2), c.hours.toFixed(2), c.total]; }));
    draw(); PM.live(() => { if (!$('.drawer-back') && !$('.modal-back')) draw(); }, 800);
  } });

  PM.newWOModal = function (pre = {}) {
    PM.modal({ title: 'New work order', size: 'lg', body: `<div class="fgrid"><div class="field full"><label>Asset</label><select name="assetId" required>${PM.assetOptions(pre.assetId)}</select></div><div class="field full"><label>What needs doing?</label><input name="title" required placeholder="e.g. Conveyor belt slipping at the infeed" value="${esc(pre.title || '')}"></div><div class="field full"><label>Details</label><textarea name="description" rows="3"></textarea></div><div class="field"><label>Type</label><select name="type">${Object.entries(PM.WO_TYPES).map(([k, v]) => `<option value="${k}" ${k === (pre.type || 'corrective') ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="field"><label>Priority</label><select name="priority">${[1, 2, 3, 4].map((p) => `<option value="${p}" ${p === (pre.priority || 3) ? 'selected' : ''}>${esc(PM.PRI[p])}</option>`).join('')}</select></div><div class="field"><label>Assign to</label><select name="assignTo"><option value="">Suggest by skill and workload</option>${PM.techOptions()}</select></div><div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="stopped">The asset is stopped (start downtime)</label></div></div>`,
      actions: [{ label: 'Cancel' }, { label: 'Create and alert', kind: 'primary', icon: 'send', onClick: (el) => { if (!PM.validate(el)) return false; const v = PM.formData(el); const w = PM.createWO({ assetId: v.assetId, title: v.title, description: v.description, type: v.type, priority: Number(v.priority), stopped: v.stopped, assignTo: v.assignTo || undefined, reportedBy: { name: 'Lucy Wanjiku (desk)', via: 'Desk' } }); PM.toast(`${w.no} created · ${w.assignees.map(PM.techName).join(', ')} alerted by ${D().settings.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} (demo)`); PM.openWO(w.id); } }] });
  };

  /* ---------- work order drawer ---------- */
  PM.flowHtml = function (w) {
    const steps = PM.WO_FLOW; const times = {}; w.events.forEach((e) => { if (steps.includes(e.s)) times[e.s] = e.t; });
    const reached = (s) => times[s] != null; const cur = w.status;
    const skippedParts = !reached('parts_needed') && ['completed', 'closed'].includes(cur);
    return `<div class="flow">${steps.map((s, i) => { const isParts = ['parts_needed', 'parts_ordered', 'parts_received'].includes(s); const done = reached(s) && s !== cur; const now = s === cur; return `<div class="f ${done || (cur === 'closed' && s === 'closed') ? 'done' : ''} ${now && cur !== 'closed' ? 'now' : ''} ${isParts && skippedParts ? 'skip' : ''}">${PM.WO_LABEL[s].replace('Verified and closed', 'Verified, closed')}<small>${times[s] ? PM.fmtTime(times[s]) : isParts && skippedParts ? 'not needed' : ''}</small></div>`; }).join('')}</div>`;
  };
  PM.openWO = function (id) {
    const w = PM.wo(id); if (!w) return; const a = PM.asset(w.assetId); const d = D(); const c = PM.woCost(w);
    const pos = d.partOrders.filter((o) => o.woId === w.id);
    const tl = w.events.map((e, i) => ({ e, gap: i ? e.t - w.events[i - 1].t : 0 }));
    const next = { reported: ['assign', 'Assign technician'], assigned: ['arrive', 'Log arrival'], arrived: ['start', 'Start repair'], in_progress: ['complete', 'Complete'], parts_received: ['start', 'Resume repair'], completed: ['verify', 'Verify and close'], on_hold: ['start', 'Resume'] }[w.status];
    const body = `${PM.flowHtml(w)}
      <div class="row" style="margin:8px 0 12px">${PM.priChip(w.priority)}${PM.typeChip(w)}${w.downtime ? `<span class="badge ${w.downtime.end ? '' : 'err'}">${w.downtime.end ? 'Downtime ' + PM.downHours(w).toFixed(1) + ' h' : 'Asset down ' + PM.durS(Date.now() - w.downtime.start)}</span>` : ''}${w.escalation ? `<span class="badge err">Escalated to level ${w.escalation}</span>` : ''}${!w.ackAt && w.assignees.length && PM.isActiveWork(w) ? '<span class="badge cod">Alert not acknowledged</span>' : ''}<span class="sp"></span>${PM.dueText(w)}</div>
      <div class="row">${next && PM.isActiveWork(w) || w.status === 'completed' ? `<button class="btn primary sm" data-a="${next[0]}">${icon('arrow-right')}${next[1]}</button>` : ''}
        ${['assigned', 'arrived', 'in_progress', 'reported'].includes(w.status) && !w.ackAt && w.assignees.length ? `<button class="btn sm" data-a="ack">${icon('check')}Acknowledge for ${esc(PM.techName(w.assignees[0]).split(' ')[0])}</button>` : ''}
        ${w.status === 'in_progress' ? `<button class="btn sm" data-a="parts">${icon('shopping-cart')}Parts needed</button><button class="btn sm" data-a="issue">${icon('box')}Issue from stores</button><button class="btn sm" data-a="hold">${icon('circle-pause')}Hold</button>` : ''}
        ${PM.isActiveWork(w) && w.status !== 'reported' ? `<button class="btn sm" data-a="assign">${icon('users')}Reassign</button>` : ''}
        ${PM.isActiveWork(w) ? `<button class="btn sm" data-a="down">${icon(w.downtime && !w.downtime.end ? 'play' : 'triangle-alert')}${w.downtime && !w.downtime.end ? 'Asset back in service' : 'Mark asset down'}</button>` : ''}
        <button class="btn sm" data-a="print">${icon('printer')}Print</button>${w.status === 'closed' ? `<button class="btn sm" data-a="reopen">Reopen</button>` : ''}${PM.isOpen(w) && w.status !== 'completed' ? `<button class="btn sm danger" data-a="cancel">Cancel</button>` : ''}
        <a class="btn sm ghost" href="#/tech/${w.assignees[0] || 'T-04'}">${icon('smartphone')}Technician view</a></div>
      <div class="section"><h4>Problem</h4><p><b>${esc(w.title)}</b></p><p class="muted">${esc(w.description)}</p><dl class="kv"><dt>Asset</dt><dd><a href="#" data-a="asset">${PM.assetLabel(a.id)}</a> · ${esc(a.location)} · criticality <span class="crit ${a.criticality}">${a.criticality}</span></dd><dt>Reported by</dt><dd>${esc(w.reportedBy.name)}${w.reportedBy.phone ? ' · ' + esc(PM.phoneFmt(w.reportedBy.phone)) : ''} via ${esc(w.reportedBy.via === 'QR' ? 'QR tag' : w.reportedBy.via)}</dd><dt>Assigned</dt><dd>${esc(w.assignees.map(PM.techName).join(', ') || 'Nobody yet')}</dd>${w.planId ? `<dt>PM plan</dt><dd>${esc(w.planId)}</dd>` : ''}</dl>
        ${w.photos.length ? `<div class="row" style="margin-top:10px">${w.photos.map((p) => `<img src="${p.src || PM.samplePhoto(p.sample, a)}" alt="Fault photo" style="width:150px;height:110px;object-fit:cover;border-radius:8px;border:1px solid var(--line)">`).join('')}</div>` : ''}</div>
      ${w.checklist.length ? `<div class="section"><h4>Checklist</h4>${w.checklist.map((t, i) => `<label class="check" style="margin-bottom:6px"><input type="checkbox" data-ck="${i}" ${t.done ? 'checked' : ''} ${PM.isActiveWork(w) ? '' : 'disabled'}>${esc(t.text)}</label>`).join('')}</div>` : ''}
      <div class="section"><h4>Time log</h4><div class="table-wrap"><table class="tbl"><thead><tr><th>Stage</th><th>Time</th><th class="num">After previous</th><th>By</th><th>Note</th></tr></thead><tbody>${tl.map(({ e, gap }) => `<tr><td data-label="Stage"><span class="st ${e.s === 'escalated' ? 'reported' : e.s === 'ack' ? 'completed' : e.s}">${esc(PM.WO_LABEL[e.s] || { ack: 'Acknowledged', escalated: 'Escalated', note: 'Note', reopened: 'Reopened' }[e.s])}</span></td><td data-label="Time" class="mono small">${PM.fmtDT(e.t)}</td><td data-label="After previous" class="num mono small">${gap ? PM.durS(gap) : '—'}</td><td data-label="By">${esc(e.by)}</td><td data-label="Note" class="small">${esc(e.note)}</td></tr>`).join('')}</tbody></table></div>
        <dl class="kv" style="margin-top:10px"><dt>Response</dt><dd>${w.ackAt ? PM.durS(w.ackAt - w.createdAt) + ' to acknowledge' : 'not acknowledged'}${PM.stageTime(w, 'arrived') ? ' · ' + PM.durS(PM.stageTime(w, 'arrived') - w.createdAt) + ' to arrive' : ''}</dd><dt>Repair time</dt><dd>${w.completedAt && w.startedAt ? PM.durS(w.completedAt - w.startedAt) : w.startedAt ? PM.durS(Date.now() - w.startedAt) + ' so far' : '—'}</dd></dl></div>
      ${pos.length ? `<div class="section"><h4>Parts orders</h4>${pos.map((o) => `<div class="row" style="margin-bottom:6px"><span class="tag">${o.poNo || o.reqNo}</span>${esc(o.qty + ' × ' + PM.part(o.partId).name)}<span class="sp"></span><span class="st ${o.status}">${PM.PO_LABEL[o.status]}</span>${o.expected && o.status === 'ordered' ? `<span class="small muted">exp. ${PM.fmtDate(o.expected)}</span>` : ''}</div>`).join('')}<a class="btn sm" href="#/orders">Open parts orders</a></div>` : ''}
      <div class="section"><h4>Labour, parts and cost</h4><div class="grid2"><div>${w.labour.map((l) => `<div class="row small"><span>${esc(PM.techName(l.techId))}</span><span class="sp"></span><span class="mono">${(l.mins / 60).toFixed(2)} h</span></div>`).join('') || '<p class="muted small">No labour logged yet.</p>'}${w.segStart ? `<p class="small" style="color:var(--info)">Clock running since ${PM.fmtTime(w.segStart)}</p>` : ''}</div><div>${w.parts.map((p) => `<div class="row small"><span>${p.qty} × ${esc(PM.part(p.partId).name)}</span><span class="sp"></span><span class="mono">${num(p.qty * p.unitCost)}</span></div>`).join('') || '<p class="muted small">No parts used.</p>'}</div></div><p style="margin-top:8px"><b>${kes(c.total)}</b> <span class="muted small">(labour ${num(c.labour)} + parts ${num(c.parts)})</span></p></div>
      <div class="section"><h4>Failure report</h4>${w.failure ? `<dl class="kv"><dt>Problem</dt><dd>${esc(w.failure.problem)}</dd><dt>Root cause</dt><dd>${esc(w.failure.cause)}</dd><dt>Remedy</dt><dd>${esc(w.failure.remedy)}</dd><dt>Damage and notes</dt><dd>${esc(w.failure.notes || '—')}</dd></dl>` : '<p class="muted small">Recorded when the job is completed.</p>'}</div>`;
    PM.drawer({ title: `<span class="tag" style="font-size:16px">${w.no}</span>`, sub: PM.stChip(w) + ' · ' + esc(PM.asset(w.assetId).tag), body, wide: true, onOpen: (el, close) => {
      const reopen = () => { close(); setTimeout(() => PM.openWO(w.id), 230); };
      $$('[data-ck]', el).forEach((cb) => (cb.onchange = () => { w.checklist[Number(cb.dataset.ck)].done = cb.checked; PM.DB.save(); }));
      $$('[data-a]', el).forEach((b) => (b.onclick = async (e) => {
        e.preventDefault(); const k = b.dataset.a; const t0 = w.assignees[0] || 'T-04';
        if (k === 'asset') { close(); PM.openAsset(a.id); return; }
        if (k === 'assign') return PM.assignModal(w, reopen);
        if (k === 'ack') { PM.ackWO(w.id, t0); PM.toast('Acknowledged'); reopen(); }
        if (k === 'arrive') { PM.arriveWO(w.id, t0, 'desk'); reopen(); }
        if (k === 'start') { PM.startWO(w.id, t0); reopen(); }
        if (k === 'complete') PM.completeModal(w, t0, reopen);
        if (k === 'verify') PM.modal({ title: 'Verify and close ' + w.no, size: 'sm', body: `<p class="muted">Confirm with production that ${esc(a.tag)} is running and the area is clean.</p><div class="field"><label>Verified by</label><select name="by">${d.techs.filter((t) => /supervisor|manager/i.test(t.role)).map((t) => `<option>${esc(t.name)}</option>`).join('')}</select></div><div class="field" style="margin-top:8px"><label>Note</label><input name="note" value="Tested with production; running normally"></div>`, actions: [{ label: 'Send back', onClick: (m) => { PM.reopenWO(w.id, PM.formData(m).by, 'Sent back: not fixed'); reopen(); } }, { label: 'Verify and close', kind: 'primary', onClick: (m) => { const v = PM.formData(m); PM.verifyWO(w.id, v.by, v.note); PM.toast(w.no + ' closed'); reopen(); } }] });
        if (k === 'parts') PM.partsModal(w, t0, reopen);
        if (k === 'issue') PM.issueModal(w, reopen);
        if (k === 'hold') { PM.holdWO(w.id, PM.techName(t0), 'Waiting for production window'); reopen(); }
        if (k === 'down') { PM.setDown(w.id, !(w.downtime && !w.downtime.end)); reopen(); }
        if (k === 'print') PM.printWO(w);
        if (k === 'reopen') { PM.reopenWO(w.id, 'Lucy Wanjiku'); reopen(); }
        if (k === 'cancel') { if (await PM.confirm('Cancel ' + w.no + '?', 'Use this for duplicates or reports raised by mistake.', 'Cancel work order')) { PM.cancelWO(w.id, 'Lucy Wanjiku', 'Duplicate or raised in error'); reopen(); } }
      }));
    } });
  };
  PM.assignModal = function (w, done) {
    const a = PM.asset(w.assetId); const sk = PM.SKILL_OF[a.category]; const open = (tid) => D().workOrders.filter((x) => PM.isActiveWork(x) && x.assignees.includes(tid)).length;
    PM.modal({ title: 'Assign ' + w.no, body: `<p class="muted">Needs <b>${esc(sk)}</b> skills at ${esc((D().sites.find((s) => s.id === a.siteId) || {}).name)}.</p>${D().techs.map((t) => `<label class="check" style="margin-bottom:8px"><input type="checkbox" name="t_${t.id}" ${w.assignees.includes(t.id) ? 'checked' : ''}><span><b>${esc(t.name)}</b> <span class="muted small">${esc(t.role)} · ${open(t.id)} open${t.skills.includes(sk) ? ' · ' + esc(sk) : ''}${t.onShift ? '' : ' · off shift'}${t.site !== a.siteId ? ' · other site' : ''}</span></span></label>`).join('')}`, actions: [{ label: 'Cancel' }, { label: 'Assign and alert', kind: 'primary', onClick: (el) => { const ids = D().techs.filter((t) => $(`[name=t_${t.id}]`, el).checked).map((t) => t.id); if (!ids.length) { PM.toast('Pick at least one technician', 'err'); return false; } PM.assignWO(w.id, ids); PM.toast('Assigned · alert sent (demo)'); done && done(); } }] });
  };
  PM.partsModal = function (w, techId, done) {
    PM.modal({ title: 'Parts needed for ' + w.no, body: `<div class="fgrid"><div class="field full"><label>Part</label><select name="partId">${D().parts.map((p) => `<option value="${p.id}">${esc(p.partNo)} · ${esc(p.name)} (${p.onHand} in stores)</option>`).join('')}</select></div><div class="field"><label>Quantity</label><input name="qty" type="number" min="1" value="1"></div><div class="field"><label>Note for the buyer</label><input name="note" placeholder="Size, brand, urgency"></div></div><p class="small muted">If the part is in stores it is issued straight away. Otherwise a parts request goes to the supervisor for approval and the job waits on parts.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Request', kind: 'primary', onClick: (el) => { const v = PM.formData(el); const p = PM.part(v.partId); if (p.onHand >= v.qty) { PM.issueFromStock(w.id, p.id, v.qty); PM.toast('In stores · issued to ' + w.no); } else { PM.needParts(w.id, techId, [{ partId: p.id, qty: v.qty, note: v.note }]); PM.toast('Parts request sent for approval'); } done && done(); } }] });
  };
  PM.issueModal = function (w, done) {
    PM.modal({ title: 'Issue from stores', size: 'sm', body: `<div class="field"><label>Part</label><select name="partId">${D().parts.filter((p) => p.onHand > 0).map((p) => `<option value="${p.id}">${esc(p.name)} · ${p.onHand} in ${esc(p.bin)}</option>`).join('')}</select></div><div class="field" style="margin-top:8px"><label>Quantity</label><input name="qty" type="number" min="1" value="1"></div>`, actions: [{ label: 'Cancel' }, { label: 'Issue', kind: 'primary', onClick: (el) => { const v = PM.formData(el); if (!PM.issueFromStock(w.id, v.partId, v.qty)) { PM.toast('Not enough in stores', 'err'); return false; } PM.toast('Issued'); done && done(); } }] });
  };
  PM.completeModal = function (w, techId, done) {
    const a = PM.asset(w.assetId); const F = PM.FAIL; const isCorr = w.type === 'corrective';
    PM.modal({ title: 'Complete ' + w.no, size: 'lg', body: `<div class="fgrid">${isCorr ? `<div class="field"><label>Problem found</label><select name="problem">${F.problem.map((x) => `<option>${x}</option>`).join('')}</select></div><div class="field"><label>Root cause</label><select name="cause">${F.cause.map((x) => `<option>${x}</option>`).join('')}</select></div><div class="field"><label>Remedy</label><select name="remedy">${F.remedy.map((x) => `<option>${x}</option>`).join('')}</select></div>` : ''}${a.meter ? `<div class="field"><label>Meter reading now (${esc(a.meter.unit)})</label><input name="meter" type="number" value="${a.meter.value}"></div>` : ''}<div class="field full"><label>${isCorr ? 'Damage found and notes' : 'Notes'}</label><textarea name="notes" rows="3" placeholder="${isCorr ? 'What was damaged, what you replaced, what to watch' : 'Readings taken, anything for the next PM'}"></textarea></div>
      <div class="field full"><label>Photo after repair</label><input type="file" name="photo" accept="image/*" capture="environment"></div>${w.downtime && !w.downtime.end ? '<p class="small full" style="color:var(--ok)">Downtime stops when you complete. The asset goes back to running.</p>' : ''}${w.checklist.some((t) => !t.done) ? `<p class="small full" style="color:var(--warn)">${w.checklist.filter((t) => !t.done).length} checklist item(s) not ticked. They are ticked for you on completion.</p>` : ''}</div>`,
      actions: [{ label: 'Cancel' }, { label: 'Complete', kind: 'primary', onClick: async (el) => { const v = PM.formData(el); const file = $('[name=photo]', el).files[0]; const photo = file ? await PM.compressImage(file) : null; PM.completeWO(w.id, techId, { failure: isCorr ? { problem: v.problem, cause: v.cause, remedy: v.remedy, notes: v.notes } : null, note: isCorr ? v.remedy : v.notes || 'Checklist done', meter: v.meter, photo, checklist: w.checklist.map((t) => ({ text: t.text, done: true })) }); PM.toast(w.no + ' completed · supervisor asked to verify'); done && done(); } }] });
  };
  PM.compressImage = (file) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.62)); }; img.src = fr.result; }; fr.readAsDataURL(file); });
  PM.samplePhoto = function (kind, a) { // stand-in for a site photo (demo)
    const c = document.createElement('canvas'); c.width = 480; c.height = 340; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 480, 340); bg.addColorStop(0, '#7d8a8c'); bg.addColorStop(1, '#4b5658'); g.fillStyle = bg; g.fillRect(0, 0, 480, 340);
    g.fillStyle = '#b9c2c4'; g.fillRect(60, 70, 360, 180); g.fillStyle = '#8f9a9c'; g.fillRect(60, 150, 360, 20); g.fillStyle = '#2f3537'; g.fillRect(90, 100, 300, 40);
    g.fillStyle = '#c4320a'; g.fillRect(200, 104, 80, 32); g.strokeStyle = '#ffd34d'; g.lineWidth = 4; g.strokeRect(190, 96, 100, 48);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 306, 480, 34); g.fillStyle = '#fff'; g.font = '500 13px monospace'; g.fillText(`${a ? a.tag : ''}  ${PM.fmtDT(Date.now())}  sample photo`, 12, 328);
    return c.toDataURL('image/jpeg', 0.7);
  };

  /* ================= QR FAULT REPORT (public, mobile) ================= */
  PM.route('report', { title: 'Report a fault', layout: 'public', render(main) {
    const tag = decodeURIComponent(PM.current.params[0] || '').toUpperCase(); const a = D().assets.find((x) => x.tag === tag);
    const open = a ? D().workOrders.filter((w) => w.assetId === a.id && PM.isActiveWork(w) && w.type === 'corrective') : [];
    main.innerHTML = `<div class="pub"><div class="pub-top"><div class="in"><div class="pub-brand" style="color:var(--ink)">${esc(D().tenant.name)} <span style="color:var(--brand)">Engineering</span></div><span class="sp"></span><a class="btn sm ghost" href="#/overview">${icon('arrow-left')}Back to Pentarch Maintain</a></div></div><div class="pub-wrap" style="max-width:620px">
      ${!a ? `<div class="card"><div class="pad"><h2>Asset not found</h2><p class="muted">Check the tag code, or call the maintenance desk on ${esc(PM.phoneFmt(D().tenant.phone))}.</p><div class="field"><label>Tag code</label><select id="rpPick">${PM.assetOptions('')}</select></div><button class="btn primary" style="margin-top:10px" id="rpGo">Open</button></div></div>` : `
      <div class="card"><div class="pad"><div class="muted small">You scanned</div><h1 style="margin:2px 0"><span class="tag" style="font-size:20px">${esc(a.tag)}</span></h1><div><b>${esc(a.name)}</b></div><div class="muted">${esc(a.location)} · ${esc((D().sites.find((s) => s.id === a.siteId) || {}).name)}</div><div class="row" style="margin-top:8px"><span class="st ${a.status}">${a.status === 'down' ? 'Reported down' : 'Running'}</span>${a.cal ? `<span class="st ${PM.calState(a).k}">${esc(PM.calState(a).label)}</span>` : ''}</div></div></div>
      ${open.length ? `<div class="card" style="margin-top:12px;border-color:color-mix(in srgb,var(--warn) 50%,var(--line))"><div class="pad"><b>Already reported</b>${open.map((w) => `<div class="row" style="margin-top:6px"><span class="tag">${w.no}</span>${esc(w.title)}<span class="sp"></span>${PM.stChip(w)}</div>`).join('')}<p class="small muted" style="margin-top:6px">If it is the same problem, you do not need to report it again.</p></div></div>` : ''}
      <form class="card" id="rpForm" style="margin-top:12px" novalidate><header><h3>Report a fault</h3></header><div class="pad stack">
        <div class="field"><span class="lbl">What is wrong?</span><div class="chips" id="rpSym">${['Stopped', 'Leaking', 'Noise or vibration', 'Overheating', 'Not reading right', 'Electrical', 'Damaged', 'Other'].map((s) => `<button type="button" class="chip" data-s="${s}">${s}</button>`).join('')}</div></div>
        <div class="field"><label>Describe it</label><textarea name="desc" rows="3" required placeholder="What you saw, when it started"></textarea></div>
        <div class="field"><span class="lbl">Is the machine stopped?</span><div class="seg" id="rpStop"><button type="button" data-v="1">Yes, it is stopped</button><button type="button" data-v="0" class="on">No, still running</button></div></div>
        <div class="field"><label>Photo</label><div class="row"><label class="btn">${icon('camera')}Take photo<input type="file" accept="image/*" capture="environment" id="rpPh" hidden></label><span class="small muted" id="rpPhN">Optional</span></div><img id="rpPrev" alt="" style="display:none;max-width:100%;border-radius:8px;margin-top:8px"></div>
        <div class="fgrid"><div class="field"><label>Your name</label><input name="name" required></div><div class="field"><label>Phone</label><input name="phone" type="tel" placeholder="0712 345 678"></div></div>
        <button class="btn primary lg block" type="submit">${icon('send')}Send to maintenance</button><p class="small muted" style="text-align:center">The on-shift technician is alerted at once by ${D().settings.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}. If nobody accepts, it escalates to the supervisor and then the manager. <span class="demo-tag">demo</span></p></div></form>`}
      </div><div class="pub-foot">Pentarch Maintain · by Pentarch Systems · sample data</div></div>`;
    if (!a) { $('#rpGo', main).onclick = () => PM.go('#/report/' + PM.asset($('#rpPick', main).value).tag); return; }
    let sym = '', stopped = false, photo = null;
    $$('#rpSym .chip', main).forEach((c) => (c.onclick = () => { $$('#rpSym .chip', main).forEach((x) => x.classList.toggle('on', x === c)); sym = c.dataset.s; }));
    $$('#rpStop button', main).forEach((b) => (b.onclick = () => { $$('#rpStop button', main).forEach((x) => x.classList.toggle('on', x === b)); stopped = b.dataset.v === '1'; }));
    $('#rpPh', main).onchange = async (e) => { if (e.target.files[0]) { photo = await PM.compressImage(e.target.files[0]); $('#rpPrev', main).src = photo; $('#rpPrev', main).style.display = 'block'; $('#rpPhN', main).textContent = 'Photo attached'; } };
    $('#rpForm', main).onsubmit = (e) => {
      e.preventDefault(); const f = e.target; if (!PM.validate(f)) { PM.toast('Describe the fault and give your name', 'err'); return; }
      const v = PM.formData(f); const pri = stopped ? (a.criticality === 'A' ? 1 : 2) : a.criticality === 'A' ? 2 : 3;
      const w = PM.createWO({ assetId: a.id, title: (sym ? sym + ': ' : '') + v.desc.slice(0, 70), description: v.desc, priority: pri, stopped, photos: photo ? [{ t: Date.now(), by: v.name, src: photo }] : [], reportedBy: { name: v.name, phone: PM.normPhone(v.phone), via: 'QR' } });
      $('.pub-wrap', main).innerHTML = `<div class="card"><div class="pad" style="text-align:center">${icon('circle-check')}<h2 style="margin:8px 0">Sent to maintenance</h2><p>Reference <b class="tag">${w.no}</b>, priority P${w.priority}.</p><p class="muted">${esc(w.assignees.map(PM.techName).join(', '))} has been alerted. You will get an SMS when they accept and when the job is done.</p><div class="row" style="justify-content:center;margin-top:12px"><a class="btn" href="#/report/${esc(a.tag)}">Report another</a><a class="btn primary" href="#/tech/${w.assignees[0]}">See the technician's phone</a></div></div></div>`;
    };
  } });

  /* ================= TECHNICIAN APP ================= */
  PM.route('tech', { title: 'Technician app', layout: 'phone', render(main) {
    const d = D(); const t = PM.tech(PM.current.params[0]) || d.techs[2]; const st = { tab: 'jobs', timerIv: null };
    main.innerHTML = `<div class="phone-stage"><div class="phone-side"><a class="btn sm ghost" href="#/work">${icon('arrow-left')}Back to work orders</a><h2 style="margin-top:16px">Technician app</h2><p class="muted">What a technician sees on an Android phone: alerts to accept, a scan of the asset tag to log arrival, a repair timer, parts requests and completion with the failure report.</p><div class="field"><label>Technician</label><select id="tSel">${d.techs.map((x) => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.role)}</option>`).join('')}</select></div><p class="small muted" style="margin-top:12px">Escalation clock runs ${d.settings.speed}× faster in the demo. <span class="demo-tag">demo</span></p></div><div class="phone" id="phone"></div></div>`;
    $('#tSel', main).onchange = (e) => PM.go('#/tech/' + e.target.value);
    const phone = $('#phone', main);
    const draw = () => {
      const mine = d.workOrders.filter((w) => PM.isActiveWork(w) && w.assignees.includes(t.id)).sort((a, b) => a.priority - b.priority || a.due - b.due);
      const alerts = d.alerts.filter((a) => a.techId === t.id).slice(0, 30);
      const doneToday = d.workOrders.filter((w) => w.completedAt >= PM.startOfDay() && w.assignees.includes(t.id));
      let body = '';
      if (st.tab === 'jobs') {
        body = mine.map((w) => { const a = PM.asset(w.assetId); const act = !w.ackAt && w.type === 'corrective' ? ['ack', 'Accept job'] : { reported: ['arrive', 'Scan tag on arrival'], assigned: ['arrive', 'Scan tag on arrival'], arrived: ['start', 'Start repair'], in_progress: ['complete', 'Complete job'], parts_received: ['start', 'Resume repair'], on_hold: ['start', 'Resume'] }[w.status]; return `<div class="job ${w.status === 'in_progress' ? 'active' : ''}"><div class="row" style="gap:6px">${PM.priChip(w.priority)}<span class="kind ${w.type === 'corrective' ? 'drop' : 'pick'}">${PM.WO_TYPES[w.type]}</span><span class="sp"></span>${PM.dueText(w)}</div><div class="addr">${esc(w.title)}</div><div class="who"><span class="tag">${esc(a.tag)}</span> ${esc(a.name)} · ${esc(a.location)}</div><div class="who" style="margin-top:4px">${PM.stChip(w)}${w.status === 'in_progress' && w.segStart ? ` · <span class="timer" data-since="${w.segStart}">${PM.durS(Date.now() - w.segStart)}</span>` : ''}</div>
          ${w.checklist.length && w.status === 'in_progress' ? `<div style="margin-top:8px">${w.checklist.map((c, i) => `<label class="check small" style="margin-bottom:4px"><input type="checkbox" data-ck="${w.id}|${i}" ${c.done ? 'checked' : ''}>${esc(c.text)}</label>`).join('')}</div>` : ''}
          <div class="acts">${act ? `<button class="btn primary ${w.status === 'in_progress' ? '' : 'wide'}" data-a="${act[0]}" data-w="${w.id}">${act[1]}</button>` : ''}${w.status === 'in_progress' ? `<button class="btn" data-a="parts" data-w="${w.id}">${icon('shopping-cart')}Parts</button>` : ''}${['parts_needed', 'parts_ordered'].includes(w.status) ? `<div class="wide small muted">Waiting on parts: ${esc(d.partOrders.filter((o) => o.woId === w.id).map((o) => PM.PO_LABEL[o.status] + (o.expected && o.status === 'ordered' ? ' (exp. ' + PM.fmtDate(o.expected) + ')' : '')).join(', '))}</div>` : ''}${w.status === 'completed' ? '<div class="wide small muted">Waiting for supervisor to verify</div>' : ''}</div></div>`; }).join('') || `<div class="empty-state">${icon('wrench')}<p>No open jobs. New jobs and alerts appear here.</p></div>`;
      } else if (st.tab === 'alerts') {
        body = alerts.map((a) => `<div class="job"><div class="row"><span class="kind ${a.level ? 'drop' : 'pick'}">${a.channel === 'voice' ? 'Voice call' : a.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}${a.level ? ' · escalation ' + a.level : ''}</span><span class="sp"></span><span class="small muted mono">${PM.fmtWhen(a.t)}</span></div><div class="who" style="color:var(--ink);margin-top:4px">${esc(a.text)}</div>${a.woId && !a.ackAt && PM.wo(a.woId) && !PM.wo(a.woId).ackAt && PM.isActiveWork(PM.wo(a.woId)) ? `<div class="acts"><button class="btn primary wide" data-a="ack" data-w="${a.woId}">Reply 1 · accept</button></div>` : a.ackAt ? `<div class="small muted" style="margin-top:4px">Accepted ${PM.fmtTime(a.ackAt)}</div>` : ''}</div>`).join('') || '<p class="muted">No alerts.</p>';
      } else {
        body = `<div class="small muted" style="margin:2px 2px 8px;font-weight:600">Completed today (${doneToday.length})</div>` + (doneToday.map((w) => `<div class="job"><div class="row"><span class="tag">${w.no}</span><span class="sp"></span>${PM.stChip(w)}</div><div class="who">${esc(w.title)}</div></div>`).join('') || '<p class="muted small">Nothing yet today.</p>') + `<div class="job" style="margin-top:12px"><div class="kind">Profile</div><dl class="kv small" style="margin-top:6px"><dt>Role</dt><dd>${esc(t.role)}</dd><dt>Skills</dt><dd>${esc(t.skills.join(', '))}</dd><dt>Phone</dt><dd class="mono">${esc(PM.phoneFmt(t.phone))}</dd></dl></div>`;
      }
      const unread = alerts.filter((a) => !a.ackAt && a.woId && PM.wo(a.woId) && !PM.wo(a.woId).ackAt && PM.isActiveWork(PM.wo(a.woId))).length;
      phone.innerHTML = `<div class="ph-top"><div class="row"><div><div class="name">${esc(t.name)}</div><div class="sub">${esc(t.role)}</div></div><button class="ph-online ${t.onShift ? '' : 'off'}" id="shift">${t.onShift ? 'On shift' : 'Off shift'}</button></div><div class="ph-stats"><div><b>${mine.length}</b><span>open jobs</span></div><div><b>${unread}</b><span>to accept</span></div><div><b>${doneToday.length}</b><span>done today</span></div></div></div><div class="ph-body">${body}</div><nav class="ph-tabs">${[['jobs', 'wrench', 'Jobs'], ['alerts', 'bell', 'Alerts' + (unread ? ' (' + unread + ')' : '')], ['history', 'history', 'History']].map(([k, ic, l]) => `<button class="${st.tab === k ? 'on' : ''}" data-tab="${k}">${icon(ic)}${l}</button>`).join('')}</nav>`;
      $$('[data-tab]', phone).forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; draw(); }));
      $('#shift', phone).onclick = () => { t.onShift = !t.onShift; PM.DB.save(); draw(); };
      $$('[data-ck]', phone).forEach((cb) => (cb.onchange = () => { const [wid, i] = cb.dataset.ck.split('|'); PM.wo(wid).checklist[Number(i)].done = cb.checked; PM.DB.save(); }));
      $$('[data-a]', phone).forEach((b) => (b.onclick = () => act(b.dataset.a, PM.wo(b.dataset.w))));
    };
    const act = (k, w) => {
      if (k === 'ack') { PM.ackWO(w.id, t.id); PM.toast('Accepted · the reporter has been told you are coming'); }
      if (k === 'start') PM.startWO(w.id, t.id);
      if (k === 'parts') PM.partsModal(w, t.id, draw);
      if (k === 'complete') PM.completeModal(w, t.id, draw);
      if (k === 'arrive') { const a = PM.asset(w.assetId); PM.modal({ title: 'Scan the asset tag', size: 'sm', body: `<p class="muted small">Scanning the QR tag on the machine proves you are at it. The time is logged.</p><div class="field"><label>Tag code</label><input id="tagIn" class="mono" placeholder="SD-…" autocomplete="off"></div><button class="btn sm ghost" id="tagDemo" type="button" style="margin-top:6px">Fill in ${esc(a.tag)} <span class="demo-tag">demo</span></button>`, onOpen: (el) => { $('#tagDemo', el).onclick = () => { $('#tagIn', el).value = a.tag; }; }, actions: [{ label: 'Cancel' }, { label: 'Log arrival', kind: 'primary', onClick: (el) => { const v = $('#tagIn', el).value.trim().toUpperCase(); const val = v.includes('/REPORT/') ? v.split('/REPORT/')[1] : v; if (val !== a.tag) { PM.toast('That is not the tag for this job', 'err'); return false; } PM.arriveWO(w.id, t.id, 'scan'); PM.toast('Arrival logged at ' + PM.fmtTime(Date.now())); draw(); } }] }); }
      draw();
    };
    draw(); PM.live(() => { if (!$('.modal-back')) draw(); }, 400);
    const iv = setInterval(() => $$('.timer[data-since]', phone).forEach((x) => (x.textContent = PM.durS(Date.now() - Number(x.dataset.since)))), 1000); PM.cleanup.push(() => clearInterval(iv));
  } });
})();
