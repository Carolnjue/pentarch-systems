// Payroll overview.
import { html, Icon, go, tryAct, PageHead, DataTable, Stat, Bars, num, fdate, useStore } from '../shared/ui.js';
import { S, co, can, curYm, monthName, RunStatus, Note, P, op } from './common.js';
import { sum } from '../core/util.js';

export function Overview() {
  useStore(S.store);
  const s = S.store; const c = co(); const ym = curYm(); const today = op.today(s);
  const run = op.runFor(s, ym);
  const paid = s.where('payruns', (r) => r.status === 'paid').sort((a, b) => (a.period < b.period ? -1 : 1));
  const last = paid.at(-1);
  const tot = (r, f) => sum(r.lines, (l) => f(l.slip));
  const head = op.active(s, ym).length;
  const rem = s.all('remittances').filter((x) => !x.paidAt).sort((a, b) => (a.due < b.due ? -1 : 1));
  const leave = s.where('leaves', (l) => l.status === 'pending');
  const year = paid.filter((r) => r.period.startsWith(ym.slice(0, 4)));
  const create = () => tryAct(() => { const r = op.createRun(s, ym); go('runs/' + r.id); }, `Pay run for ${monthName(ym)} created`);
  const next = !run ? { t: `${monthName(ym)} pay run not started`, d: `${head} employees · pay day ${fdate(`${ym}-${String(c.payDay).padStart(2, '0')}`)}`, btn: can('prepare') ? html`<button class="btn primary" onClick=${create}><${Icon} n="i-plus" /> Start the ${monthName(ym)} run</button>` : null }
    : { t: `${monthName(ym)} pay run`, d: html`<${RunStatus} s=${run.status} /> · net KES ${num(tot(run, (x) => x.net))} for ${run.lines.length} employees`, btn: html`<a class="btn primary" href=${'#/runs/' + run.id}>Open the run</a>` };
  return html`<${PageHead} title="Overview"><p class="page-sub">${c.name}, ${c.town}. ${head} employees on the payroll this month.</p><//>
    <div class="panel" style="margin-bottom:16px"><div class="panel-b row" style="justify-content:space-between"><div><h2>${next.t}</h2><div class="muted" style="margin-top:4px">${next.d}</div></div>${next.btn}</div></div>
    ${last && html`<div class="stats"><${Stat} label=${`Gross pay, ${monthName(last.period)}`} value=${num(tot(last, (x) => x.gross), 0)} /><${Stat} label="Net pay" value=${num(tot(last, (x) => x.net), 0)} /><${Stat} label="PAYE" value=${num(tot(last, (x) => x.paye), 0)} /><${Stat} label="Employer cost" value=${num(tot(last, (x) => x.employerCost), 0)} sub="Gross + NSSF, Housing Levy and NITA" /></div>`}
    <div class="cols-2-1"><div class="stack">
      <div class="panel"><div class="panel-h"><h2>Remittances due</h2><a class="small" href="#/remittances">All remittances</a></div>
        ${rem.length ? html`<${DataTable} rows=${rem} columns=${[{ k: 'kind', label: 'What', m: 'title', render: (x) => html`<b>${P.REMIT[x.kind].label}</b> · ${monthName(x.period)}` }, { k: 'due', label: 'Due', m: 'sub', render: (x) => html`${fdate(x.due)} ${x.due < today ? html`<span class="badge red">Overdue</span>` : ''}` }, { k: 'pen', label: 'Penalty so far', align: 'r', render: (x) => (op.overdue(x, today) ? html`<span class="neg">${num(op.overdue(x, today))}</span>` : '–') }, { k: 'amount', label: 'Amount', align: 'r', fmt: 'money', m: 'right' }]} onRow=${() => go('remittances')} />` : html`<div class="empty sm"><${Icon} n="i-circle-check" size=${24} /><p>Everything deducted has been remitted.</p></div>`}</div>
      <div class="panel"><div class="panel-h"><h2>Net pay by month, ${ym.slice(0, 4)}</h2><span class="legend"><span><i style="background:var(--brand)"></i>Net</span><span><i style="background:#c98a1b"></i>Statutory</span></span></div><div class="panel-b"><${Bars} data=${year.map((r) => ({ label: r.period.slice(5), v: tot(r, (x) => x.net), w: tot(r, (x) => x.paye + x.nssf + x.shif + x.ahl) }))} series=${[{ k: 'v', label: 'Net', cls: 'b1' }, { k: 'w', label: 'Statutory', cls: 'b2' }]} height=${150} /></div></div></div>
      <div class="stack"><div class="panel"><div class="panel-h"><h2>Leave waiting</h2><a class="small" href="#/leave">Leave</a></div>${leave.length ? html`<ul class="attn">${leave.map((l) => html`<li><span class="a-t"><b>${op.empName(s, l.empId)}</b><span>${P.LEAVE_TYPES[l.type].label} · ${l.days} days from ${fdate(l.from)}</span></span></li>`)}</ul>` : html`<div class="empty sm"><p>No requests waiting.</p></div>`}</div>
        <${Note} icon="i-scale">Rates in use: PAYE bands from 10% to 35% with KES 2,400 personal relief, SHIF 2.75% (minimum KES 300), NSSF Year 4 (6% each side, limits 9,000 and 108,000), Housing Levy 1.5% each side, NITA KES 50. <a href="#/rules">Sources and history</a></${Note}></div></div>`;
}
