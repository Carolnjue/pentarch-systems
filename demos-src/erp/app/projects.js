// Projects: jobs, tasks, timesheets and job costing (revenue, materials, subcontract, labour, expenses, margin).
import { html, Icon, useState, PageHead, Field, Select, Input, Badge, DataTable, Stat, Tabs, Kanban, go, toast, tryAct, editRecord, num, fdate } from '../shared/ui.js';
import { ListPage, exportXlsx } from './list.js';
import { S, pName, empName, today, projName, company, partnerOptions } from './common.js';
import * as op from '../core/erp-ops.js';
import { r2, sum, addDays } from '../core/util.js';

const marginBar = (j) => { const pct = Math.max(0, Math.min(100, j.marginPct)); return html`<div class="row" style="gap:8px;flex-wrap:nowrap"><div class=${'meter ' + (j.marginPct < 15 ? 'err' : j.marginPct < 30 ? 'warn' : '')} style="width:70px"><i style=${`width:${pct}%`}></i></div><span class="num small">${j.revenue ? j.marginPct.toFixed(1) + '%' : '—'}</span></div>`; };
const jobFields = [{ k: 'name', label: 'Job name', req: true, span: 2 }, { k: 'partnerId', label: 'Customer', type: 'select', num: true, req: true, options: () => partnerOptions('customer') }, { k: 'managerId', label: 'Job manager', type: 'select', num: true, options: () => S.store.all('employees').map((e) => ({ value: e.id, label: e.name })) },
  { k: 'budget', label: 'Cost budget (KES)', type: 'number' }, { k: 'startDate', label: 'Start', type: 'date' }, { k: 'deadline', label: 'Deadline', type: 'date' }, { k: 'saleOrderId', label: 'Sales order', type: 'select', num: true, options: () => S.store.where('saleOrders', (s) => s.state === 'sale').map((s) => ({ value: s.id, label: `${s.name} · ${pName(s.partnerId)}` })) }];
export async function editJob(rec) {
  const v = await editRecord({ title: rec ? 'Edit job' : 'New job', fields: jobFields, value: rec || { startDate: today(), deadline: addDays(today(), 45) } });
  if (!v) return;
  if (rec) { S.store.update('projects', rec.id, v); toast('Job saved'); } else { const p = S.store.insert('projects', { ...v, state: 'active', stage: 'In progress' }); if (v.saleOrderId) S.store.update('saleOrders', v.saleOrderId, { projectId: p.id }); go(`projects/jobs/${p.id}`); toast('Job created'); }
}
export function Jobs() {
  const rows = S.store.all('projects').map((p) => ({ ...p, j: op.jobCosting(S.store, p.id) })).reverse();
  return html`<${ListPage} title="Jobs" rows=${rows} search=${(p) => `${p.name} ${pName(p.partnerId)}`} onRow=${(p) => go(`projects/jobs/${p.id}`)}
    filters=${[{ value: 'a', label: 'Active', fn: (p) => p.state === 'active' }, { value: 'd', label: 'Handed over', fn: (p) => p.state === 'done' }, { value: 'o', label: 'Over budget', fn: (p) => p.budget && p.j.cost > p.budget }]}
    actions=${html`<button class="btn primary" onClick=${() => editJob()}><${Icon} n="i-plus" /> New job</button>`}
    columns=${[{ k: 'name', label: 'Job', m: 'title' }, { k: 'c', label: 'Customer', val: (p) => pName(p.partnerId), m: 'sub' }, { k: 'mgr', label: 'Manager', val: (p) => empName(p.managerId) }, { k: 'deadline', label: 'Deadline', fmt: 'date' },
      { k: 'rev', label: 'Revenue', align: 'r', val: (p) => p.j.revenue, fmt: 'money', sum: true }, { k: 'cost', label: 'Cost to date', align: 'r', val: (p) => p.j.cost, fmt: 'money', sum: true, m: 'right' }, { k: 'mg', label: 'Margin', val: (p) => p.j.marginPct, render: (p) => marginBar(p.j), m: 'sub' },
      { k: 'st', label: 'Status', render: (p) => html`<${Badge} tone=${p.state === 'done' ? 'green' : 'blue'}>${p.state === 'done' ? 'Handed over' : 'In progress'}<//>` }]} />`;
}

const TASK_STAGES = [{ k: 'To do', label: 'To do' }, { k: 'In progress', label: 'In progress' }, { k: 'Done', label: 'Done' }];
const taskCard = (t) => html`<div class="kc-t">${t.name}</div><div class="kc-m"><span>${projName(t.projectId).split(' – ')[0]}</span><span>${empName(t.assigneeId).split(' ')[0]}</span><span class=${t.stage !== 'Done' && t.deadline < today() ? 'neg' : ''}>${fdate(t.deadline)}</span>${t.plannedHours ? html`<span>${t.plannedHours} h planned</span>` : ''}</div>`;
async function editTask(rec, projectId) {
  const v = await editRecord({ title: rec ? 'Edit task' : 'New task', fields: [{ k: 'name', label: 'Task', req: true, span: 2 }, { k: 'projectId', label: 'Job', type: 'select', num: true, req: true, options: () => S.store.all('projects').map((p) => ({ value: p.id, label: p.name })) }, { k: 'assigneeId', label: 'Assigned to', type: 'select', num: true, options: () => S.store.all('employees').map((e) => ({ value: e.id, label: e.name })) }, { k: 'deadline', label: 'Deadline', type: 'date' }, { k: 'plannedHours', label: 'Planned hours', type: 'number' }, { k: 'stage', label: 'Stage', type: 'select', options: TASK_STAGES.map((s) => s.k), placeholder: null }], value: rec || { projectId, stage: 'To do', deadline: addDays(today(), 7) } });
  if (!v) return; if (rec) S.store.update('tasks', rec.id, v); else S.store.insert('tasks', v); toast('Task saved');
}
export function Tasks() {
  const [pj, setPj] = useState('');
  const items = S.store.where('tasks', (t) => !pj || t.projectId === +pj);
  return html`<${PageHead} title="Tasks" actions=${html`<button class="btn primary" onClick=${() => editTask(null, pj ? +pj : S.store.all('projects').slice(-1)[0]?.id)}><${Icon} n="i-plus" /> New task</button>`}><div class="toolbar"><div style="min-width:260px"><${Select} value=${pj} onChange=${setPj} options=${S.store.all('projects').map((p) => ({ value: p.id, label: p.name }))} placeholder="All jobs" /></div></div><//>
    <${Kanban} stages=${TASK_STAGES} items=${items} stageOf=${(t) => t.stage} card=${taskCard} onMove=${(t, s) => S.store.update('tasks', t.id, { stage: s })} onOpen=${(t) => editTask(t)} />`;
}

export async function logTime(projectId) {
  const st = S.store;
  const v = await editRecord({ title: 'Log time', fields: [{ k: 'employeeId', label: 'Employee', type: 'select', num: true, req: true, options: () => st.all('employees').map((e) => ({ value: e.id, label: e.name })) }, { k: 'projectId', label: 'Job', type: 'select', num: true, req: true, options: () => st.where('projects', (p) => p.state === 'active' || p.id === projectId).map((p) => ({ value: p.id, label: p.name })) }, { k: 'date', label: 'Date', type: 'date', req: true }, { k: 'hours', label: 'Hours', type: 'number', req: true, step: '0.25' }, { k: 'desc', label: 'Work done', span: 2, req: true }], value: { projectId, date: today(), hours: 8 }, validate: (v) => (+v.hours <= 0 || +v.hours > 24 ? 'Hours must be between 0 and 24' : '') });
  if (!v) return;
  const e = st.get('employees', v.employeeId);
  st.insert('timesheets', { ...v, hours: +v.hours, rate: op.costRate(st, e) }); toast(`${v.hours} h logged at KES ${num(op.costRate(st, e))} per hour (employer cost)`);
}
export function Timesheets() {
  const rows = S.store.all('timesheets').slice().reverse();
  const xlsx = (r) => exportXlsx('timesheets.xlsx', [{ name: 'Timesheets', title: 'Timesheets', subtitle: company().name, columns: [{ header: 'Date', fmt: 'date', width: 12 }, { header: 'Employee', width: 26 }, { header: 'Job', width: 44 }, { header: 'Work done', width: 30 }, { header: 'Hours', fmt: 'qty', sum: true }, { header: 'Cost rate', fmt: 'money' }, { header: 'Cost', fmt: 'money', sum: true }], rows: r.map((t) => [t.date, empName(t.employeeId), projName(t.projectId), t.desc, t.hours, t.rate, { f: 'E{r}*F{r}' }]), total: 'Total' },
    { name: 'By employee', columns: [{ header: 'Employee', width: 28 }, { header: 'Hours', fmt: 'qty', sum: true }, { header: 'Cost', fmt: 'money', sum: true }], rows: S.store.all('employees').map((e) => [e.name, { f: `SUMIFS(Timesheets!E:E,Timesheets!B:B,A{r})` }, { f: `SUMIFS(Timesheets!G:G,Timesheets!B:B,A{r})` }]), total: 'Total' }]);
  return html`<${ListPage} title="Timesheets" rows=${rows} search=${(t) => `${empName(t.employeeId)} ${projName(t.projectId)} ${t.desc}`} xlsx=${xlsx}
    filters=${[{ value: 'w', label: 'Last 7 days', fn: (t) => t.date >= addDays(today(), -7) }, { value: 'm', label: 'This month', fn: (t) => t.date.slice(0, 7) === today().slice(0, 7) }]}
    actions=${html`<button class="btn primary" onClick=${() => logTime()}><${Icon} n="i-clock" /> Log time</button>`}
    columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'e', label: 'Employee', val: (t) => empName(t.employeeId), m: 'title' }, { k: 'p', label: 'Job', val: (t) => projName(t.projectId), m: 'sub' }, { k: 'desc', label: 'Work done' }, { k: 'hours', label: 'Hours', align: 'r', fmt: 'money', sum: true, m: 'right' }, { k: 'c', label: 'Cost', align: 'r', val: (t) => r2(t.hours * t.rate), fmt: 'money', sum: true }]} />`;
}

export function JobForm({ id }) {
  const st = S.store; const p = st.get('projects', id); if (!p) return html`<p>Not found.</p>`;
  const [tab, setTab] = useState('cost');
  const j = op.jobCosting(st, p.id);
  const tasks = st.where('tasks', (t) => t.projectId === p.id);
  const budgetUse = p.budget ? (j.cost / p.budget) * 100 : 0;
  const costLines = j.lines.filter((l) => { const a = st.get('accounts', l.accountId); return a && ['cogs', 'expense', 'other_expense'].includes(a.type); });
  const revLines = j.lines.filter((l) => st.get('accounts', l.accountId)?.type === 'income');
  return html`<${PageHead} crumbs=${[{ label: 'Jobs', href: '#/projects/jobs' }]} title=${p.name} actions=${html`<button class="btn" onClick=${() => logTime(p.id)}><${Icon} n="i-clock" /> Log time</button><button class="btn" onClick=${() => go('inventory/overview')}><${Icon} n="i-package" /> Issue materials</button><button class="btn" onClick=${() => editJob(p)}><${Icon} n="i-pencil" /> Edit</button>${p.state === 'active' ? html`<button class="btn" onClick=${() => st.update('projects', p.id, { state: 'done', stage: 'Handed over' })}>Mark handed over</button>` : html`<button class="btn" onClick=${() => st.update('projects', p.id, { state: 'active', stage: 'In progress' })}>Reopen</button>`}`}>
    <div class="row small muted"><span>${pName(p.partnerId)}</span><span>·</span><span>Manager ${empName(p.managerId)}</span><span>·</span><span>${fdate(p.startDate)} to ${fdate(p.deadline)}</span>${p.saleOrderId && html`<span>·</span><a href=${`#/sales/orders/${p.saleOrderId}`}>${st.get('saleOrders', p.saleOrderId)?.name}</a>`}</div><//>
    <div class="stats"><${Stat} label="Contract value" value=${num(j.contract, 0)} sub="Sales order, excl. VAT" /><${Stat} label="Invoiced revenue" value=${num(j.revenue, 0)} /><${Stat} label="Cost to date" value=${num(j.cost, 0)} sub=${p.budget ? `${budgetUse.toFixed(0)}% of ${num(p.budget, 0)} budget` : ''} tone=${budgetUse > 100 ? 'err' : budgetUse > 85 ? 'warn' : ''} /><${Stat} label="Margin" value=${num(j.margin, 0)} sub=${j.revenue ? `${j.marginPct.toFixed(1)}% of revenue` : 'Nothing invoiced yet'} tone=${j.margin < 0 ? 'err' : 'ok'} /></div>
    <${Tabs} tabs=${[{ k: 'cost', label: 'Job costing' }, { k: 'tasks', label: 'Tasks', count: tasks.length }, { k: 'time', label: 'Timesheets', count: j.timesheets.length }, { k: 'lines', label: 'Ledger lines', count: j.lines.length }]} value=${tab} onChange=${setTab} />
    ${tab === 'cost' && html`<div class="cols-2-1"><div class="tablewrap report"><table class="dt"><tbody>
      <tr class="sub"><td>Revenue invoiced</td><td class="num">${num(j.revenue)}</td></tr>
      <tr><td><span class="indent">Materials issued and delivered (at stock cost)</span></td><td class="num">${num(j.materials)}</td></tr><tr><td><span class="indent">Subcontractors and services bought for the job</span></td><td class="num">${num(j.subcontract)}</td></tr>
      <tr><td><span class="indent">Labour from timesheets (${num(j.hours, 1)} h at employer cost)</span></td><td class="num">${num(j.labour)}</td></tr><tr><td><span class="indent">Expenses and transport charged to the job</span></td><td class="num">${num(j.expenses)}</td></tr>
      <tr class="sub"><td>Total cost</td><td class="num">${num(j.cost)}</td></tr><tr class="grand"><td>Margin</td><td class="num ${j.margin < 0 ? 'neg' : ''}">${num(j.margin)}</td></tr><tr><td>Still to invoice on the contract</td><td class="num">${num(Math.max(0, r2(j.contract - j.revenue)))}</td></tr></tbody></table></div>
      <div class="panel"><div class="panel-h"><h3>Budget</h3></div><div class="panel-b"><div class=${'meter ' + (budgetUse > 100 ? 'err' : budgetUse > 85 ? 'warn' : '')}><i style=${`width:${Math.min(100, budgetUse)}%`}></i></div><p class="small muted" style="margin-top:8px">${num(j.cost, 0)} spent of ${num(p.budget || 0, 0)}. Labour is costed at each employee's monthly employer cost divided by 173.33 hours. Materials post at FIFO or average cost when they leave the store.</p></div></div></div>`}
    ${tab === 'tasks' && html`<div class="row" style="margin-bottom:10px"><button class="btn" onClick=${() => editTask(null, p.id)}><${Icon} n="i-plus" /> New task</button></div><${Kanban} stages=${TASK_STAGES} items=${tasks} stageOf=${(t) => t.stage} card=${taskCard} onMove=${(t, s) => st.update('tasks', t.id, { stage: s })} onOpen=${(t) => editTask(t)} />`}
    ${tab === 'time' && html`<${DataTable} rows=${j.timesheets.slice().reverse()} columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'e', label: 'Employee', val: (t) => empName(t.employeeId), m: 'title' }, { k: 'desc', label: 'Work done', m: 'sub' }, { k: 'hours', label: 'Hours', align: 'r', fmt: 'money', sum: true }, { k: 'c', label: 'Cost', align: 'r', val: (t) => r2(t.hours * t.rate), fmt: 'money', sum: true, m: 'right' }]} />`}
    ${tab === 'lines' && html`<${DataTable} rows=${[...revLines, ...costLines].map((l, i) => ({ ...l, id: i }))} onRow=${(l) => { const m = st.find('moves', (x) => x.name === l.move); if (m) go(`accounting/entries/${m.id}`); }} columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'move', label: 'Entry', m: 'title' }, { k: 'a', label: 'Account', val: (l) => { const a = st.get('accounts', l.accountId); return `${a.code} ${a.name}`; }, m: 'sub' }, { k: 'label', label: 'Label' }, { k: 'debit', label: 'Debit', align: 'r', fmt: 'money', sum: true }, { k: 'credit', label: 'Credit', align: 'r', fmt: 'money', sum: true, m: 'right' }]} />`}`;
}
export function Costing() {
  const rows = S.store.all('projects').map((p) => ({ id: p.id, p, ...op.jobCosting(S.store, p.id) }));
  const xlsx = () => exportXlsx('job-costing.xlsx', [{ name: 'Job costing', title: 'Job profitability', subtitle: `${company().name} · ${fdate(today())} · KES excl. VAT`, columns: [{ header: 'Job', width: 46 }, { header: 'Customer', width: 30 }, { header: 'Contract', fmt: 'money', sum: true }, { header: 'Revenue', fmt: 'money', sum: true }, { header: 'Materials', fmt: 'money', sum: true }, { header: 'Subcontract', fmt: 'money', sum: true }, { header: 'Labour', fmt: 'money', sum: true }, { header: 'Expenses', fmt: 'money', sum: true }, { header: 'Total cost', fmt: 'money', sum: true }, { header: 'Margin', fmt: 'money', sum: true }, { header: 'Margin %', fmt: 'pct' }, { header: 'Budget', fmt: 'money', sum: true }, { header: 'Budget used', fmt: 'pct' }],
    rows: rows.map((r) => [r.p.name, pName(r.p.partnerId), r.contract, r.revenue, r.materials, r.subcontract, r.labour, r.expenses, { f: 'SUM(E{r}:H{r})' }, { f: 'D{r}-I{r}' }, { f: 'IF(D{r}=0,0,J{r}/D{r})' }, r.budget, { f: 'IF(L{r}=0,0,I{r}/L{r})' }]), total: 'All jobs' }]);
  return html`<${PageHead} title="Job costing" actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button>`} />
    <${DataTable} rows=${rows} onRow=${(r) => go(`projects/jobs/${r.id}`)} columns=${[{ k: 'n', label: 'Job', val: (r) => r.p.name, m: 'title' }, { k: 'revenue', label: 'Revenue', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'materials', label: 'Materials', align: 'r', fmt: 'money', sum: true }, { k: 'subcontract', label: 'Subcontract', align: 'r', fmt: 'money', sum: true }, { k: 'labour', label: 'Labour', align: 'r', fmt: 'money', sum: true }, { k: 'expenses', label: 'Expenses', align: 'r', fmt: 'money', sum: true }, { k: 'cost', label: 'Total cost', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'margin', label: 'Margin', align: 'r', fmt: 'money', sum: true, m: 'right' }, { k: 'mp', label: 'Margin %', val: (r) => r.marginPct, render: (r) => marginBar(r), m: 'sub' }]} />`;
}
