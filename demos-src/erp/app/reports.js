// Financial reports and tax: P&L, balance sheet, trial balance, general ledger, aged balances, VAT return, withholding.
import { html, Icon, useState, PageHead, Field, Select, Input, Badge, DataTable, Stat, Tabs, go, toast, tryAct, confirmBox, editRecord, num, fdate, Demo, useMobile } from '../shared/ui.js';
import { exportXlsx } from '../shared/excel.js';
import { S, pName, today, cur, company, journalOptions } from './common.js';
import * as op from '../core/erp-ops.js';
import { Consolidated } from './round2.js';
import { trialBalance, profitLoss, balanceSheet, generalLedger, accountBalance, postMove } from '../core/ledger.js';
import { r2, sum, addDays, addMonths, monthStart, monthEnd, MON, monthLabel } from '../core/util.js';
import { TAXES, WHT_RATES } from '../core/kenya.js';

const REPORTS = [
  ['pl', 'Profit and loss', 'Revenue, cost of sales, gross margin and net profit for a period', 'i-trending-up'],
  ['bs', 'Balance sheet', 'Assets, liabilities and equity at a date, with current-year earnings', 'i-scale'],
  ['tb', 'Trial balance', 'Opening, movement and closing balance of every account, with a balance check', 'i-list-checks'],
  ['gl', 'General ledger', 'Every posted line on an account with a running balance', 'i-book-open'],
  ['aged-ar', 'Aged receivables', 'What customers owe, by how late it is', 'i-hourglass'],
  ['aged-ap', 'Aged payables', 'What we owe vendors, by due date', 'i-calendar-clock'],
  ['cash', 'Cash summary', 'Money in and out of each bank, M-Pesa and cash account', 'i-banknote'],
  ['consolidated', 'Consolidated group reports', 'Profit and loss and balance sheet added across all companies', 'i-layers'],
];
export function Reports() {
  return html`<${PageHead} title="Reports" /><div class="report-list">${REPORTS.map(([k, n, d, i]) => html`<a class="report-link" href=${`#/accounting/reports/${k}`}><${Icon} n=${i} size=${20} /><span><b>${n}</b><span class="muted small">${d}</span></span><${Icon} n="i-chevron-right" /></a>`)}
    <a class="report-link" href="#/accounting/tax"><${Icon} n="i-receipt-text" size=${20} /><span><b>VAT return and withholding</b><span class="muted small">VAT3 figures, withholding VAT credits and withholding income tax</span></span><${Icon} n="i-chevron-right" /></a>
    <a class="report-link" href="#/projects/costing"><${Icon} n="i-hard-hat" size=${20} /><span><b>Job profitability</b><span class="muted small">Revenue, materials, subcontract, labour and margin by job</span></span><${Icon} n="i-chevron-right" /></a></div>`;
}

export function usePeriod(init = 'year') {
  const t = today();
  const presets = { month: [monthStart(t), monthEnd(t)], last: [monthStart(addMonths(t, -1)), monthEnd(addMonths(t, -1))], quarter: [addMonths(monthStart(t), -((+t.slice(5, 7) - 1) % 3)), monthEnd(t)], year: [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'], prev: [(+t.slice(0, 4) - 1) + '-01-01', (+t.slice(0, 4) - 1) + '-12-31'] };
  const [p, setP] = useState({ k: init, from: presets[init][0], to: presets[init][1] });
  const ui = html`<div class="period"><select class="inp" value=${p.k} onChange=${(e) => { const k = e.target.value; if (presets[k]) setP({ k, from: presets[k][0], to: presets[k][1] }); else setP({ ...p, k }); }} aria-label="Period">
      <option value="month">This month</option><option value="last">Last month</option><option value="quarter">This quarter</option><option value="year">This financial year</option><option value="prev">Last financial year</option><option value="custom">Custom</option></select>
    ${p.k === 'custom' && html`<input class="inp" type="date" value=${p.from} onInput=${(e) => setP({ ...p, from: e.target.value })} aria-label="From" /><input class="inp" type="date" value=${p.to} onInput=${(e) => setP({ ...p, to: e.target.value })} aria-label="To" />`}</div>`;
  return [p, ui];
}
const Amt = ({ v }) => html`<span class=${v < 0 ? 'neg' : ''}>${v < 0 ? `(${num(-v)})` : num(v)}</span>`;
const glLink = (a, q = '') => `#/accounting/reports/gl?account=${a.id}${q}`;

export function ReportView({ id, route }) {
  const V = { consolidated: Consolidated, pl: PL, bs: BS, tb: TB, gl: GL, 'aged-ar': () => html`<${Aged} kind="ar" />`, 'aged-ap': () => html`<${Aged} kind="ap" />`, cash: Cash }[id];
  return V ? html`<${V} route=${route} />` : html`<p>Unknown report.</p>`;
}
const crumbs = [{ label: 'Reports', href: '#/accounting/reports' }];
const sub = (p) => `${company().name} · ${fdate(p.from)} to ${fdate(p.to)} · KES`;

function PL() {
  const [p, ui] = usePeriod('year');
  const [cmp, setCmp] = useState(false);
  const r = profitLoss(S.store, p.from, p.to);
  const days = Math.round((new Date(p.to) - new Date(p.from)) / 86400000) + 1;
  const pf = addDays(p.from, -days), pt = addDays(p.from, -1);
  const r0 = cmp ? profitLoss(S.store, pf, pt) : null;
  const prior = (acc) => (r0 ? (Object.values(r0.sections).flat().find((x) => x.account.id === acc.id)?.amount || 0) : 0);
  const sec = (k, label) => (r.sections[k] || []).length ? html`<tr class="sub"><td colspan=${cmp ? 3 : 2}>${label}</td></tr>${r.sections[k].map((x) => html`<tr><td><a href=${glLink(x.account, `&from=${p.from}&to=${p.to}`)}><span class="mono">${x.account.code}</span> ${x.account.name}</a></td><td class="num"><${Amt} v=${x.amount} /></td>${cmp && html`<td class="num muted"><${Amt} v=${prior(x.account)} /></td>`}</tr>`)}` : '';
  const tot = (label, v, v0, cls = 'sub') => html`<tr class=${cls}><td>${label}</td><td class="num"><${Amt} v=${v} /></td>${cmp && html`<td class="num"><${Amt} v=${v0} /></td>`}</tr>`;
  const xlsx = () => {
    const rows = []; const at = (n) => 5 + n; const refs = {};
    const block = (k, label) => { rows.push([label, null, { bold: true }]); const s = rows.length; for (const x of r.sections[k] || []) rows.push([`${x.account.code} ${x.account.name}`, x.amount]); const e = rows.length; rows.push([`Total ${label.toLowerCase()}`, s < e ? { f: `SUM(B${at(s)}:B${at(e - 1)})` } : 0]); refs[k] = `B${at(rows.length - 1)}`; rows[rows.length - 1].bold = true; };
    block('income', 'Revenue'); block('cogs', 'Cost of sales'); rows.push(['Gross profit', { f: `${refs.income}-${refs.cogs}` }]); refs.gp = `B${at(rows.length - 1)}`;
    rows.push(['Gross margin', { f: `IF(${refs.income}=0,0,${refs.gp}/${refs.income})`, fmt: 'pct' }]);
    block('expense', 'Operating expenses'); block('depreciation', 'Depreciation'); rows.push(['Operating profit', { f: `${refs.gp}-${refs.expense}-${refs.depreciation}` }]); refs.op = `B${at(rows.length - 1)}`;
    block('other_income', 'Other income'); block('other_expense', 'Other expenses'); rows.push(['Net profit before tax', { f: `${refs.op}+${refs.other_income}-${refs.other_expense}` }]); refs.np = `B${at(rows.length - 1)}`;
    rows.push(['Net margin', { f: `IF(${refs.income}=0,0,${refs.np}/${refs.income})`, fmt: 'pct' }]);
    rows.push(['Corporation tax estimate at 30%', { f: `MAX(0,${refs.np})*30%` }]);
    exportXlsx('profit-and-loss.xlsx', [{ name: 'Profit and loss', title: 'Profit and loss', subtitle: sub(p), columns: [{ header: 'Account', width: 48 }, { header: 'KES', fmt: 'money', width: 18 }], rows: rows.map((x) => x.slice(0, 2)) }]);
  };
  return html`<${PageHead} crumbs=${crumbs} title="Profit and loss" actions=${html`<label class="check small"><input type="checkbox" checked=${cmp} onChange=${(e) => setCmp(e.target.checked)} /> Compare with previous period</label><button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button><button class="btn" onClick=${() => window.print()}><${Icon} n="i-printer" /> Print</button>`}>${ui}<//>
    <div class="stats"><${Stat} label="Revenue" value=${num(r.revenue, 0)} /><${Stat} label="Gross profit" value=${num(r.gross, 0)} sub=${`${r.grossMargin.toFixed(1)}% margin`} /><${Stat} label="Operating expenses" value=${num(r.opex, 0)} /><${Stat} label="Net profit" value=${num(r.net, 0)} sub=${`${r.netMargin.toFixed(1)}% of revenue`} tone=${r.net < 0 ? 'err' : 'ok'} /></div>
    <div class="tablewrap report"><table class="dt"><thead><tr><th>Account</th><th class="r">${fdate(p.from)} – ${fdate(p.to)}</th>${cmp && html`<th class="r">Previous period</th>`}</tr></thead><tbody>
      ${sec('income', 'Revenue')}${tot('Total revenue', r.revenue, r0?.revenue)}${sec('cogs', 'Cost of sales')}${tot('Total cost of sales', r.cogs, r0?.cogs)}${tot('Gross profit', r.gross, r0?.gross, 'grand')}
      ${sec('expense', 'Operating expenses')}${sec('depreciation', 'Depreciation')}${tot('Total operating expenses', r.opex, r0?.opex)}${tot('Operating profit', r.operating, r0?.operating, 'grand')}
      ${sec('other_income', 'Other income')}${sec('other_expense', 'Other expenses')}${tot('Net profit before tax', r.net, r0?.net, 'grand')}</tbody></table></div>`;
}

function BS() {
  const [asAt, setAsAt] = useState(today());
  const b = balanceSheet(S.store, asAt);
  const group = (g, label) => html`<tr class="sub"><td colspan="2">${label}</td></tr>${Object.entries(b.groups[g]).map(([type, rows]) => rows.map((x) => html`<tr><td><a href=${glLink(x.account, `&to=${asAt}`)}><span class="mono">${x.account.code}</span> ${x.account.name}</a></td><td class="num"><${Amt} v=${x.amount} /></td></tr>`))}`;
  const xlsx = () => {
    const rows = []; const at = (n) => 5 + n; const refs = {};
    const blk = (g, label, extra = []) => { rows.push([label, null]); const s = rows.length; for (const rr of Object.values(b.groups[g]).flat()) rows.push([`${rr.account.code} ${rr.account.name}`, rr.amount]); for (const e of extra) rows.push(e); const e = rows.length; rows.push([`Total ${label.toLowerCase()}`, { f: `SUM(B${at(s)}:B${at(e - 1)})` }]); refs[g] = `B${at(rows.length - 1)}`; };
    blk('asset', 'Assets'); blk('liability', 'Liabilities'); blk('equity', 'Equity', [['Retained earnings from prior years (unallocated)', b.priorUnallocated], ['Current year earnings', b.currentYearEarnings]]);
    rows.push(['Liabilities and equity', { f: `${refs.liability}+${refs.equity}` }]); rows.push(['Check (should be zero)', { f: `ROUND(${refs.asset}-${refs.liability}-${refs.equity},2)` }]);
    exportXlsx('balance-sheet.xlsx', [{ name: 'Balance sheet', title: 'Balance sheet', subtitle: `${company().name} · as at ${fdate(asAt)} · KES`, columns: [{ header: 'Account', width: 50 }, { header: 'KES', fmt: 'money', width: 18 }], rows }]);
  };
  return html`<${PageHead} crumbs=${crumbs} title="Balance sheet" actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button><button class="btn" onClick=${() => window.print()}><${Icon} n="i-printer" /> Print</button>`}><div class="period"><label class="small muted">As at</label><input class="inp" type="date" value=${asAt} onInput=${(e) => setAsAt(e.target.value)} /></div><//>
    <div class=${'note ' + (b.balanced ? 'ok' : 'err')} style="margin-bottom:12px"><${Icon} n=${b.balanced ? 'i-circle-check' : 'i-circle-alert'} />${b.balanced ? `Balanced: assets ${num(b.assets)} = liabilities ${num(b.liabilities)} + equity ${num(b.equity)}` : `Out of balance by ${num(b.difference)}`}</div>
    <div class="tablewrap report"><table class="dt"><tbody>${group('asset', 'Assets')}<tr class="grand"><td>Total assets</td><td class="num">${num(b.assets)}</td></tr>
      ${group('liability', 'Liabilities')}<tr class="grand"><td>Total liabilities</td><td class="num">${num(b.liabilities)}</td></tr>
      ${group('equity', 'Equity')}<tr><td>Retained earnings, prior years (unallocated)</td><td class="num"><${Amt} v=${b.priorUnallocated} /></td></tr><tr><td>Current year earnings (from ${fdate(b.fyStart)})</td><td class="num"><${Amt} v=${b.currentYearEarnings} /></td></tr>
      <tr class="grand"><td>Total equity</td><td class="num">${num(b.equity)}</td></tr><tr class="grand"><td>Liabilities and equity</td><td class="num">${num(r2(b.liabilities + b.equity))}</td></tr></tbody></table></div>`;
}

function TB() {
  const [p, ui] = usePeriod('year');
  const t = trialBalance(S.store, p.from, p.to);
  const xlsx = () => exportXlsx('trial-balance.xlsx', [{ name: 'Trial balance', title: 'Trial balance', subtitle: sub(p),
    columns: [{ header: 'Code', width: 8 }, { header: 'Account', width: 40 }, { header: 'Opening Dr', fmt: 'money', sum: true }, { header: 'Opening Cr', fmt: 'money', sum: true }, { header: 'Debit', fmt: 'money', sum: true }, { header: 'Credit', fmt: 'money', sum: true }, { header: 'Closing Dr', fmt: 'money', sum: true }, { header: 'Closing Cr', fmt: 'money', sum: true }],
    rows: t.rows.map((x) => [x.account.code, x.account.name, x.openDr, x.openCr, x.debit, x.credit, { f: 'MAX(0,ROUND(C{r}-D{r}+E{r}-F{r},2))' }, { f: 'MAX(0,ROUND(D{r}-C{r}+F{r}-E{r},2))' }]), total: 'Total',
    after: [['Check', null, { f: 'IF(ABS(C{tot}-D{tot})<0.01,"Balanced","Out of balance")' }, null, { f: 'IF(ABS(E{tot}-F{tot})<0.01,"Balanced","Out of balance")' }, null, { f: 'IF(ABS(G{tot}-H{tot})<0.01,"Balanced","Out of balance")' }]] }]);
  return html`<${PageHead} crumbs=${crumbs} title="Trial balance" actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button>`}>${ui}<//>
    <div class=${'note ' + (t.totals.balanced ? 'ok' : 'err')} style="margin-bottom:12px"><${Icon} n=${t.totals.balanced ? 'i-circle-check' : 'i-circle-alert'} />${t.totals.balanced ? `Balanced. Period debits ${num(t.totals.debit)} = credits ${num(t.totals.credit)}; closing debits ${num(t.totals.closeDr)} = credits ${num(t.totals.closeCr)}.` : 'The trial balance does not balance.'}</div>
    <${DataTable} rows=${t.rows.map((x) => ({ ...x, id: x.account.id }))} onRow=${(x) => go(`accounting/reports/gl?account=${x.account.id}&from=${p.from}&to=${p.to}`)} sortable=${false}
      columns=${[{ k: 'code', label: 'Account', m: 'title', render: (x) => html`<span class="mono">${x.account.code}</span> ${x.account.name}` }, { k: 'openDr', label: 'Opening Dr', align: 'r', fmt: 'money', sum: true }, { k: 'openCr', label: 'Opening Cr', align: 'r', fmt: 'money', sum: true }, { k: 'debit', label: 'Debit', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'credit', label: 'Credit', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'closeDr', label: 'Closing Dr', align: 'r', fmt: 'money', sum: true }, { k: 'closeCr', label: 'Closing Cr', align: 'r', fmt: 'money', sum: true }, { k: 'net', label: 'Closing', align: 'r', m: 'right', mobileOnly: true, val: (x) => r2(x.closeDr - x.closeCr), fmt: 'money' }]} />`;
}

function GL({ route }) {
  const st = S.store; const q = route.query;
  const [acc, setAcc] = useState(q.account ? +q.account : st.find('accounts', (a) => a.code === '1000').id);
  const [p, ui] = usePeriod(q.from ? 'custom' : 'year');
  const from = q.from && p.k === 'custom' && !p.touched ? q.from : p.from, to = q.to && p.k === 'custom' ? q.to : p.to;
  const a = st.get('accounts', acc); const g = generalLedger(st, acc, from, to);
  const xlsx = () => exportXlsx(`ledger-${a.code}.xlsx`, [{ name: `Ledger ${a.code}`, title: `General ledger: ${a.code} ${a.name}`, subtitle: `${fdate(from)} to ${fdate(to)}`, columns: [{ header: 'Date', fmt: 'date', width: 12 }, { header: 'Entry', width: 18 }, { header: 'Reference', width: 30 }, { header: 'Partner', width: 28 }, { header: 'Label', width: 34 }, { header: 'Debit', fmt: 'money', sum: true }, { header: 'Credit', fmt: 'money', sum: true }, { header: 'Balance', fmt: 'money' }],
    rows: [[from, 'Opening', '', '', 'Opening balance', null, null, g.opening], ...g.lines.map((l) => [l.date, l.moveName, l.ref, l.partnerId ? pName(l.partnerId) : '', l.label, l.debit, l.credit, { f: 'H{prev}+F{r}-G{r}' }])].map((row, i) => row.map((c) => (c && c.f ? { f: c.f.replace('{prev}', 4 + i) } : c))), total: 'Total' }]);
  return html`<${PageHead} crumbs=${crumbs} title="General ledger" actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button>`}><div class="toolbar"><select class="inp" style="max-width:360px" value=${acc} onChange=${(e) => setAcc(+e.target.value)} aria-label="Account">${st.all('accounts').slice().sort((x, y) => (x.code < y.code ? -1 : 1)).map((x) => html`<option value=${x.id}>${x.code} ${x.name}</option>`)}</select>${ui}</div><//>
    <div class="stats"><${Stat} label="Opening balance" value=${num(g.opening)} /><${Stat} label="Debits" value=${num(g.debit)} /><${Stat} label="Credits" value=${num(g.credit)} /><${Stat} label="Closing balance" value=${num(g.closing)} /></div>
    <${DataTable} rows=${g.lines.map((l, i) => ({ ...l, id: i }))} sortable=${false} onRow=${(l) => go(`accounting/entries/${l.moveId}`)} empty="No postings in this period."
      columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'moveName', label: 'Entry', m: 'title', render: (l) => html`<span class="mono">${l.moveName}</span>` }, { k: 'ref', label: 'Reference', m: 'sub' }, { k: 'p', label: 'Partner', val: (l) => (l.partnerId ? pName(l.partnerId) : '') }, { k: 'label', label: 'Label' }, { k: 'debit', label: 'Debit', align: 'r', fmt: 'money', sum: true }, { k: 'credit', label: 'Credit', align: 'r', fmt: 'money', sum: true }, { k: 'running', label: 'Balance', align: 'r', fmt: 'money', m: 'right' }]} />`;
}

function Aged({ kind }) {
  const [asAt, setAsAt] = useState(today());
  const rows = op.aged(S.store, kind, asAt);
  const [open, setOpen] = useState(null);
  const B = [['current', 'Not due'], ['d30', '1–30 days'], ['d60', '31–60'], ['d90', '61–90'], ['older', 'Over 90']];
  const xlsx = () => exportXlsx(`aged-${kind === 'ar' ? 'receivables' : 'payables'}.xlsx`, [{ name: kind === 'ar' ? 'Aged receivables' : 'Aged payables', title: kind === 'ar' ? 'Aged receivables' : 'Aged payables', subtitle: `${company().name} · as at ${fdate(asAt)} · KES`,
    columns: [{ header: 'Partner', width: 36 }, ...B.map(([, l]) => ({ header: l, fmt: 'money', sum: true })), { header: 'Total', fmt: 'money', sum: true }, { header: 'Over 60 days %', fmt: 'pct' }],
    rows: rows.map((r) => [pName(r.partnerId), r.current, r.d30, r.d60, r.d90, r.older, { f: 'SUM(B{r}:F{r})' }, { f: 'IF(G{r}=0,0,(E{r}+F{r})/G{r})' }]), total: 'Total' }]);
  const title = kind === 'ar' ? 'Aged receivables' : 'Aged payables';
  const remind = (r) => toast(`Statement and reminder sent to ${pName(r.partnerId)} by email and SMS (demo)`);
  return html`<${PageHead} crumbs=${crumbs} title=${title} actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button>`}><div class="period"><label class="small muted">As at</label><input class="inp" type="date" value=${asAt} onInput=${(e) => setAsAt(e.target.value)} /></div><//>
    <div class="stats">${B.map(([k, l]) => html`<${Stat} label=${l} value=${num(sum(rows, (r) => r[k]), 0)} tone=${k === 'older' || k === 'd90' ? 'err' : k === 'current' ? '' : 'warn'} />`)}</div>
    <${DataTable} rows=${rows.map((r) => ({ ...r, id: r.partnerId }))} onRow=${(r) => setOpen(open === r.partnerId ? null : r.partnerId)}
      columns=${[{ k: 'p', label: kind === 'ar' ? 'Customer' : 'Vendor', m: 'title', val: (r) => pName(r.partnerId) }, ...B.map(([k, l]) => ({ k, label: l, align: 'r', fmt: 'money', sum: true, m: k === 'older' ? 'meta' : undefined })), { k: 'total', label: 'Total', align: 'r', fmt: 'money', sum: true, m: 'right' },
        ...(kind === 'ar' ? [{ k: 'x', label: '', sort: false, render: (r) => html`<button class="btn ghost sm" onClick=${() => remind(r)}>Send reminder</button>` }] : [])]} />
    ${open && html`<div class="panel" style="margin-top:12px"><div class="panel-h"><h3>${pName(open)}: open documents</h3></div><div class="panel-b"><ul class="plain">${rows.find((r) => r.partnerId === open).invoices.map((x) => html`<li><a href=${`#/accounting/${kind === 'ar' ? 'invoices' : 'bills'}/${x.inv.id}`}>${x.inv.name}</a><span class="muted small"> due ${fdate(x.inv.dueDate)}${x.late > 0 ? ` · ${x.late} days late` : ''}</span><b class="r">${num(x.kes)}</b></li>`)}</ul></div></div>`}`;
}

function Cash() {
  const [p, ui] = usePeriod('month');
  const banks = S.store.where('journals', (j) => j.type === 'bank');
  const rows = banks.map((j) => { const a = S.store.get('accounts', j.accountId); const g = generalLedger(S.store, a.id, p.from, p.to); return { id: j.id, name: j.name, opening: g.opening, inflow: g.debit, outflow: g.credit, closing: g.closing }; });
  return html`<${PageHead} crumbs=${crumbs} title="Cash summary">${ui}<//><${DataTable} rows=${rows} onRow=${(r) => go(`accounting/reconcile/${r.id}`)} columns=${[{ k: 'name', label: 'Account', m: 'title' }, { k: 'opening', label: 'Opening', align: 'r', fmt: 'money', sum: true }, { k: 'inflow', label: 'Money in', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'outflow', label: 'Money out', align: 'r', fmt: 'money', sum: true, m: 'meta' }, { k: 'closing', label: 'Closing', align: 'r', fmt: 'money', sum: true, m: 'right' }]} />`;
}

// ---------- VAT and withholding ----------
export function Tax() {
  const [tab, setTab] = useState('vat');
  const [p, ui] = usePeriod('last');
  const st = S.store;
  const v = op.vatReport(st, p.from, p.to);
  const settled = st.find('moves', (m) => m.sourceType === 'vat' && m.ref === `VAT return ${p.from.slice(0, 7)}`);
  const settle = async () => { if (await confirmBox('Close this VAT period?', `Clears output and input VAT to “VAT payable” as at ${fdate(p.to)}. File the VAT3 on iTax and pay by the 20th of the following month.`, 'Post VAT settlement')) tryAct(() => op.settleVat(st, p.from, p.to, p.to), 'VAT settlement posted'); };
  const xlsx = () => exportXlsx(`vat-${p.from.slice(0, 7)}.xlsx`, [{ name: 'VAT3 summary', title: `VAT return ${monthLabel(p.from.slice(0, 7))}`, subtitle: `${company().name} · PIN ${company().pin} · ${fdate(p.from)} to ${fdate(p.to)}`,
    columns: [{ header: 'Section', width: 46 }, { header: 'Taxable value', fmt: 'money' }, { header: 'Rate', fmt: 'pct' }, { header: 'VAT (books)', fmt: 'money' }, { header: 'VAT (recomputed)', fmt: 'money' }, { header: 'Difference', fmt: 'money' }],
    rows: [['Sales: standard-rated 16%', v.rows.standard.base, 0.16, v.rows.standard.tax, { f: 'B{r}*C{r}' }, { f: 'ROUND(D{r}-E{r},2)' }], ['Sales: zero-rated (exports, Uganda)', v.rows.zero.base, 0, 0, { f: 'B{r}*C{r}' }, { f: 'D{r}-E{r}' }], ['Sales: exempt', v.rows.exempt.base, 0, 0, { f: 'B{r}*C{r}' }, { f: 'D{r}-E{r}' }],
      ['Purchases: standard-rated 16%', v.rows.pstandard.base, 0.16, v.rows.pstandard.tax, { f: 'B{r}*C{r}' }, { f: 'ROUND(D{r}-E{r},2)' }], ['Purchases: zero-rated, exempt and from suppliers not VAT-registered', r2(v.rows.pzero.base + v.rows.pexempt.base + v.rows.pnonvat.base), 0, 0, 0, 0],
      ['Output VAT', null, null, { f: 'D5' }], ['Less input VAT', null, null, { f: 'D8' }], ['Less VAT withheld by customers (certificates)', null, null, v.whvat], ['Net VAT payable / (credit)', null, null, { f: 'D10-D11-D12', bold: true }]] },
    { name: 'Sales detail', columns: [{ header: 'Date', fmt: 'date', width: 12 }, { header: 'Entry', width: 18 }, { header: 'Partner', width: 34 }, { header: 'Tax code', width: 12 }, { header: 'Base', fmt: 'money', sum: true }], rows: v.detail.filter((d) => TAXES[d.taxCode].use === 'sale').map((d) => [d.date, d.move, d.partnerId ? pName(d.partnerId) : '', d.taxCode, d.base]), total: 'Total' }]);
  const wh = st.where('payments', (x) => x.date >= p.from && x.date <= p.to && (x.wht || x.whvat));
  const whtPayable = -accountBalance(st, '2270'), whvatRecv = accountBalance(st, '1160'), whtRecv = accountBalance(st, '1150');
  const remit = async () => { const v = await editRecord({ title: 'Remit withholding tax', fields: [{ k: 'journal', label: 'Pay from', type: 'select', options: journalOptions(), req: true }, { k: 'date', label: 'Date', type: 'date', req: true, hint: 'Due by the 20th of the month after the payment' }], value: { journal: 'BNK1', date: today() }, okLabel: 'Post remittance' }); if (v) tryAct(() => op.remitWithholding(st, v.journal, v.date), 'Withholding tax remittance posted'); };
  return html`<${PageHead} title="VAT and withholding" actions=${tab === 'wht' ? html`<button class="btn primary" onClick=${remit} disabled=${whtPayable <= 0 && accountBalance(st, '2275') >= 0}>Remit to KRA</button>` : tab === 'vat' && html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> VAT3 workbook</button>${!settled ? html`<button class="btn primary" onClick=${settle}>Close VAT period</button>` : html`<${Badge} tone="green">Period closed<//>`}`}>${ui}<//>
    <${Tabs} tabs=${[{ k: 'vat', label: 'VAT return' }, { k: 'wht', label: 'Withholding tax' }, { k: 'etims', label: 'eTIMS' }]} value=${tab} onChange=${setTab} />
    ${tab === 'vat' && html`<div class="stats"><${Stat} label="Output VAT" value=${num(v.output)} /><${Stat} label="Input VAT" value=${num(v.input)} /><${Stat} label="VAT withheld by customers" value=${num(v.whvat)} /><${Stat} label=${v.net >= 0 ? 'VAT payable' : 'VAT credit'} value=${num(Math.abs(v.net))} tone=${v.net >= 0 ? 'warn' : 'ok'} sub="Due on iTax by the 20th" /></div>
      ${v.missingEtims.length > 0 && html`<div class="note warn" style="margin-bottom:12px"><${Icon} n="i-triangle-alert" /><div>${v.missingEtims.length} bill${v.missingEtims.length > 1 ? 's' : ''} with VAT ${v.missingEtims.length > 1 ? 'have' : 'has'} no supplier eTIMS invoice number: ${v.missingEtims.slice(0, 4).map((b) => html`<a href=${`#/accounting/bills/${b.id}`}>${b.name}</a> `)}. Input VAT on these is at risk on review.</div></div>`}
      <div class="tablewrap report"><table class="dt"><thead><tr><th>VAT3 section</th><th class="r">Taxable value</th><th class="r">VAT</th></tr></thead><tbody>
        <tr class="sub"><td colspan="3">Sales (output)</td></tr><tr><td>Standard-rated at 16%</td><td class="num">${num(v.rows.standard.base)}</td><td class="num">${num(v.rows.standard.tax)}</td></tr><tr><td>Zero-rated (exports)</td><td class="num">${num(v.rows.zero.base)}</td><td class="num">0.00</td></tr><tr><td>Exempt</td><td class="num">${num(v.rows.exempt.base)}</td><td class="num">—</td></tr>
        <tr class="sub"><td colspan="3">Purchases (input)</td></tr><tr><td>Standard-rated at 16%</td><td class="num">${num(v.rows.pstandard.base)}</td><td class="num">${num(v.rows.pstandard.tax)}</td></tr><tr><td>Zero-rated purchases</td><td class="num">${num(v.rows.pzero.base)}</td><td class="num">—</td></tr><tr><td>Exempt purchases</td><td class="num">${num(v.rows.pexempt.base)}</td><td class="num">—</td></tr><tr><td>Purchases from suppliers not VAT-registered (no input VAT)</td><td class="num">${num(v.rows.pnonvat.base)}</td><td class="num">—</td></tr>
        <tr class="grand"><td>Output VAT less input VAT</td><td></td><td class="num">${num(r2(v.output - v.input))}</td></tr><tr><td>Less VAT withheld by appointed agents</td><td></td><td class="num">(${num(v.whvat)})</td></tr><tr class="grand"><td>${v.net >= 0 ? 'Net VAT payable' : 'Credit carried forward'}</td><td></td><td class="num">${num(Math.abs(v.net))}</td></tr></tbody></table></div>`}
    ${tab === 'wht' && html`<div class="stats"><${Stat} label="Withholding income tax owed to KRA" value=${num(whtPayable)} sub="Deducted from vendors; remit by the 20th" tone=${whtPayable > 0 ? 'warn' : ''} /><${Stat} label="VAT withheld by customers" value=${num(whvatRecv)} sub="Claim against output VAT" /><${Stat} label="Income tax withheld by customers" value=${num(whtRecv)} sub="Credit against corporation tax" /></div>
      <${DataTable} rows=${wh} empty="No withholding in this period." columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'name', label: 'Payment', m: 'title' }, { k: 'p', label: 'Partner', val: (x) => pName(x.partnerId), m: 'sub' }, { k: 'dir', label: 'Direction', val: (x) => (x.type === 'inbound' ? 'Withheld by customer' : 'We withheld') }, { k: 'wht', label: 'Income tax', align: 'r', fmt: 'money', sum: true }, { k: 'whvat', label: 'VAT', align: 'r', fmt: 'money', sum: true, m: 'right' }, { k: 'cert', label: 'Certificate', render: (x) => (x.certNo ? html`<span class="mono small">${x.certNo}</span>` : x.type === 'inbound' ? html`<${Badge} tone="amber">Missing<//>` : html`<span class="small muted">Issue to vendor</span>`) }]} />
      <p class="small muted" style="margin-top:10px">Rates for residents: ${WHT_RATES.filter((w) => w.rate).map((w) => `${w.name.toLowerCase()} ${w.rate * 100}%`).join(', ')}. Withholding VAT is 2% of the taxable value and agents remit it within five working days; withholding income tax is remitted by the 20th of the following month. Claim VAT withheld by customers only against their iTax certificates.</p>`}
    ${tab === 'etims' && html`<${EtimsTab} p=${p} />`}`;
}
function EtimsTab({ p }) {
  const st = S.store;
  const invs = st.where('invoices', (i) => i.type === 'out' && i.state === 'posted' && i.date >= p.from && i.date <= p.to);
  return html`<div class="note" style="margin-bottom:12px"><${Icon} n="i-info" /><div>Every posted customer invoice is transmitted to KRA eTIMS through the OSCU integration and gets a control unit number and QR code. <${Demo} /> In this demo the signing is simulated.</div></div>
    <${DataTable} rows=${invs.slice().reverse()} onRow=${(i) => go(`accounting/invoices/${i.id}`)} columns=${[{ k: 'name', label: 'Invoice', m: 'title' }, { k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'p', label: 'Customer', val: (i) => pName(i.partnerId), m: 'sub' }, { k: 'cu', label: 'CU invoice number', render: (i) => html`<span class="mono small">${i.etims?.cuInvoiceNo || '—'}</span>` }, { k: 's', label: 'Status', render: (i) => (i.etims ? html`<${Badge} tone="green">Signed<//>` : html`<${Badge} tone="amber">Pending<//>`), m: 'right' }]} />`;
}
