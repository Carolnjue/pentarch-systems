// Helpdesk: tickets by stage, SLA timers by priority, conversation log.
import { html, Icon, useState, PageHead, Field, Select, Textarea, Badge, DataTable, Stat, Kanban, go, toast, editRecord, num, fdate, Demo } from '../shared/ui.js';
import { ListPage } from './list.js';
import { S, pName, empName, today, partnerOptions } from './common.js';
import * as op from '../core/erp-ops.js';

const STAGES = ['New', 'In progress', 'Waiting on customer', 'Solved'].map((k) => ({ k, label: k }));
const PRI = { urgent: ['Urgent', 'red'], high: ['High', 'amber'], normal: ['Normal', 'grey'], low: ['Low', 'grey'] };
const now = () => new Date().toISOString();
export function sla(t) {
  const due = op.slaDue(t); const end = t.solvedAt || now();
  const left = (new Date(due) - new Date(end)) / 3600000;
  return { due, left, breached: left < 0, label: t.solvedAt ? (left < 0 ? 'Solved late' : 'Solved in time') : left < 0 ? `${Math.ceil(-left)} h over` : `${Math.floor(left)} h left` };
}
const slaBadge = (t) => { const s = sla(t); return html`<${Badge} tone=${s.breached ? 'red' : t.solvedAt ? 'green' : s.left < 4 ? 'amber' : 'grey'}>${s.label}<//>`; };
async function newTicket() {
  const v = await editRecord({ title: 'New ticket', fields: [{ k: 'subject', label: 'Subject', req: true, span: 2 }, { k: 'partnerId', label: 'Customer', type: 'select', num: true, req: true, options: () => partnerOptions('customer') }, { k: 'channel', label: 'Channel', type: 'select', options: ['Phone', 'WhatsApp', 'Email', 'Walk-in'], placeholder: null }, { k: 'priority', label: 'Priority', type: 'select', placeholder: null, options: Object.entries(PRI).map(([k, [l]]) => ({ value: k, label: `${l} (${op.SLA_HOURS[k]} h)` })) }, { k: 'assigneeId', label: 'Assign to', type: 'select', num: true, options: () => S.store.all('employees').map((e) => ({ value: e.id, label: e.name })) }, { k: 'body', label: 'What did the customer report?', type: 'textarea', span: 2, req: true }], value: { channel: 'Phone', priority: 'normal' } });
  if (!v) return;
  const t = S.store.insert('tickets', { name: S.store.seq('HD-', 4), subject: v.subject, partnerId: v.partnerId, channel: v.channel, priority: v.priority, assigneeId: v.assigneeId || null, stage: 'New', createdAt: now(), messages: [{ at: now(), from: 'customer', body: v.body }] });
  go(`helpdesk/tickets/${t.id}`); toast(`${t.name} opened; acknowledgement sent to the customer by SMS (demo)`);
}
const card = (t) => html`<div class="row" style="justify-content:space-between"><span class="mono small muted">${t.name}</span><${Badge} tone=${PRI[t.priority][1]}>${PRI[t.priority][0]}<//></div><div class="kc-t">${t.subject}</div><div class="kc-m"><span>${pName(t.partnerId)}</span><span>${t.channel}</span></div><div style="margin-top:6px">${slaBadge(t)}</div>`;
export function Board() {
  const items = S.store.all('tickets');
  const open = items.filter((t) => t.stage !== 'Solved');
  return html`<${PageHead} title="Tickets" actions=${html`<button class="btn primary" onClick=${newTicket}><${Icon} n="i-plus" /> New ticket</button>`} />
    <div class="stats"><${Stat} label="Open" value=${open.length} /><${Stat} label="SLA breached" value=${open.filter((t) => sla(t).breached).length} tone=${open.some((t) => sla(t).breached) ? 'err' : 'ok'} /><${Stat} label="Urgent and high" value=${open.filter((t) => ['urgent', 'high'].includes(t.priority)).length} /><${Stat} label="Solved in time" value=${`${items.filter((t) => t.solvedAt).length ? Math.round((items.filter((t) => t.solvedAt && !sla(t).breached).length / items.filter((t) => t.solvedAt).length) * 100) : 100}%`} /></div>
    <${Kanban} stages=${STAGES} items=${items} stageOf=${(t) => t.stage} card=${card} onOpen=${(t) => go(`helpdesk/tickets/${t.id}`)} onMove=${(t, s) => { S.store.update('tickets', t.id, { stage: s, solvedAt: s === 'Solved' ? now() : null }); toast(`${t.name} moved to ${s}`); }} />`;
}
export function List() {
  const rows = S.store.all('tickets').slice().reverse();
  return html`<${ListPage} title="All tickets" rows=${rows} search=${(t) => `${t.name} ${t.subject} ${pName(t.partnerId)}`} onRow=${(t) => go(`helpdesk/list/${t.id}`)}
    filters=${[{ value: 'open', label: 'Open', fn: (t) => t.stage !== 'Solved' }, { value: 'late', label: 'SLA breached', fn: (t) => sla(t).breached }, ...Object.entries(PRI).map(([k, [l]]) => ({ value: k, label: l, fn: (t) => t.priority === k }))]}
    actions=${html`<button class="btn primary" onClick=${newTicket}><${Icon} n="i-plus" /> New ticket</button>`}
    columns=${[{ k: 'name', label: 'Ticket', m: 'sub', render: (t) => html`<span class="mono">${t.name}</span>` }, { k: 'subject', label: 'Subject', m: 'title' }, { k: 'p', label: 'Customer', val: (t) => pName(t.partnerId), m: 'sub' }, { k: 'pr', label: 'Priority', val: (t) => t.priority, render: (t) => html`<${Badge} tone=${PRI[t.priority][1]}>${PRI[t.priority][0]}<//>` }, { k: 'a', label: 'Assigned', val: (t) => empName(t.assigneeId) }, { k: 'stage', label: 'Stage' }, { k: 'sla', label: 'SLA', val: (t) => sla(t).left, render: slaBadge, m: 'right' }]} />`;
}
export function TicketForm({ id }) {
  const st = S.store; const t = st.get('tickets', id); if (!t) return html`<p>Not found.</p>`;
  const [msg, setMsg] = useState(''); const [via, setVia] = useState(t.channel === 'Email' ? 'Email' : 'WhatsApp');
  const send = (internal) => { if (!msg.trim()) return; st.update('tickets', t.id, { messages: [...t.messages, { at: now(), from: internal ? 'note' : 'agent', body: msg, via: internal ? '' : via }], ...(!internal && t.stage === 'New' ? { stage: 'In progress' } : {}) }); setMsg(''); toast(internal ? 'Internal note added' : `Reply sent by ${via} (demo)`); };
  return html`<${PageHead} crumbs=${[{ label: 'Tickets', href: '#/helpdesk/tickets' }]} title=${`${t.name} · ${t.subject}`} actions=${html`${t.stage !== 'Solved' ? html`<button class="btn primary" onClick=${() => { st.update('tickets', t.id, { stage: 'Solved', solvedAt: now() }); toast('Solved; satisfaction survey sent by SMS (demo)'); }}><${Icon} n="i-check" /> Mark solved</button>` : html`<button class="btn" onClick=${() => st.update('tickets', t.id, { stage: 'In progress', solvedAt: null })}>Reopen</button>`}`}><div class="row">${slaBadge(t)}<span class="small muted">SLA ${op.SLA_HOURS[t.priority]} h for ${PRI[t.priority][0].toLowerCase()} priority · due ${new Date(sla(t).due).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span></div><//>
    <div class="cols-2-1"><div><div class="thread">${t.messages.map((m) => html`<div class=${'msg ' + m.from}><div class="small muted">${m.from === 'customer' ? pName(t.partnerId) : m.from === 'note' ? 'Internal note' : empName(t.assigneeId)}${m.via ? ` · ${m.via}` : ''} · ${new Date(m.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div><div>${m.body}</div></div>`)}</div>
      ${t.stage !== 'Solved' && html`<div class="panel" style="margin-top:12px"><div class="panel-b"><${Textarea} value=${msg} onInput=${setMsg} rows="3" placeholder="Write a reply or an internal note…" /><div class="row" style="margin-top:8px"><select class="inp" style="width:auto" value=${via} onChange=${(e) => setVia(e.target.value)} aria-label="Channel"><option>WhatsApp</option><option>SMS</option><option>Email</option></select><${Demo} /><span class="grow"></span><button class="btn" onClick=${() => send(true)}>Add note</button><button class="btn primary" onClick=${() => send(false)}><${Icon} n="i-send" /> Send reply</button></div></div></div>`}</div>
      <div class="panel"><div class="panel-b grid-form" style="grid-template-columns:1fr">
        <${Field} label="Customer"><a href=${`#/sales/customers/${t.partnerId}`}>${pName(t.partnerId)}</a><//>
        <${Field} label="Stage"><${Select} value=${t.stage} onChange=${(v) => st.update('tickets', t.id, { stage: v, solvedAt: v === 'Solved' ? now() : null })} options=${STAGES.map((s) => s.k)} /><//>
        <${Field} label="Priority"><${Select} value=${t.priority} onChange=${(v) => st.update('tickets', t.id, { priority: v })} options=${Object.entries(PRI).map(([k, [l]]) => ({ value: k, label: l }))} /><//>
        <${Field} label="Assigned to"><${Select} value=${t.assigneeId || ''} onChange=${(v) => st.update('tickets', t.id, { assigneeId: +v })} options=${st.all('employees').map((e) => ({ value: e.id, label: e.name }))} /><//>
        <${Field} label="Channel"><span>${t.channel}</span><//></div></div></div>`;
}
export function Sla() {
  const items = S.store.all('tickets');
  const rows = Object.entries(PRI).map(([k, [l]]) => { const list = items.filter((t) => t.priority === k); const solved = list.filter((t) => t.solvedAt); return { id: k, l, target: op.SLA_HOURS[k], n: list.length, open: list.filter((t) => t.stage !== 'Solved').length, breached: list.filter((t) => sla(t).breached).length, rate: solved.length ? (solved.filter((t) => !sla(t).breached).length / solved.length) * 100 : null }; });
  return html`<${PageHead} title="SLA report" /><${DataTable} rows=${rows} columns=${[{ k: 'l', label: 'Priority', m: 'title' }, { k: 'target', label: 'Target (hours)', align: 'r', m: 'sub' }, { k: 'n', label: 'Tickets', align: 'r', sum: true }, { k: 'open', label: 'Open', align: 'r', sum: true }, { k: 'breached', label: 'Breached', align: 'r', sum: true, m: 'meta' }, { k: 'rate', label: 'Solved in time', align: 'r', render: (r) => (r.rate == null ? '—' : `${r.rate.toFixed(0)}%`), m: 'right' }]} />`;
}
