// Settings: company, lock date, currencies and rates, taxes, users, demo data and accounting checks.
import { html, Icon, useState, PageHead, Badge, DataTable, Stat, toast, editRecord, confirmBox, num, fdate, downloadBlob, go } from '../shared/ui.js';
import { S, today, company } from './common.js';
import * as op from '../core/erp-ops.js';
import { trialBalance, balanceSheet } from '../core/ledger.js';
import { TAXES, WHT_RATES, computePayslip } from '../core/kenya.js';
import { r2, sum, isKraPin } from '../core/util.js';
import { idbPersistence } from '../core/store.js';

export function Company() {
  const st = S.store; const c = company();
  const edit = async () => { const v = await editRecord({ title: 'Company details', fields: [{ k: 'name', label: 'Registered name', req: true, span: 2 }, { k: 'short', label: 'Short name' }, { k: 'pin', label: 'KRA PIN', req: true }, { k: 'address', label: 'Address', span: 2 }, { k: 'postal', label: 'Postal address' }, { k: 'phone', label: 'Phone' }, { k: 'email', label: 'Email' }, { k: 'paybill', label: 'M-Pesa Paybill line on invoices' }, { k: 'bank', label: 'Bank line on invoices', span: 2 }], value: c, validate: (v) => (!isKraPin(v.pin) ? 'Check the KRA PIN' : '') }); if (v) { st.setting('company', { ...c, ...v }); toast('Company details saved'); } };
  const lock = async () => { const v = await editRecord({ title: 'Lock date', fields: [{ k: 'lock', label: 'No entries on or before', type: 'date', hint: 'Use after filing VAT or closing a month. Corrections then go in as reversals.' }], value: { lock: st.setting('lockDate') || '' } }); if (v) { st.setting('lockDate', v.lock || ''); toast(v.lock ? `Books locked up to ${fdate(v.lock)}` : 'Lock removed'); } };
  return html`<${PageHead} title="Company" actions=${html`<button class="btn" onClick=${lock}><${Icon} n="i-lock" /> Lock date</button><button class="btn primary" onClick=${edit}><${Icon} n="i-pencil" /> Edit</button>`} />
    <div class="cols"><div class="panel"><div class="panel-b"><dl class="kv"><dt>Name</dt><dd>${c.name}</dd><dt>KRA PIN</dt><dd class="mono">${c.pin}</dd><dt>VAT</dt><dd>Registered, 16% standard rate, monthly VAT3</dd><dt>Address</dt><dd>${c.address}<br />${c.postal}</dd><dt>Contact</dt><dd>${c.phone} · ${c.email}</dd><dt>Payments</dt><dd>Paybill ${c.paybill}<br />${c.bank}</dd><dt>Financial year</dt><dd>January to December</dd><dt>Base currency</dt><dd>Kenyan shilling (KES)</dd><dt>Lock date</dt><dd>${st.setting('lockDate') ? fdate(st.setting('lockDate')) : 'Not set'}</dd></dl></div></div>
      <div class="panel"><div class="panel-h"><h3>Integrations</h3></div><div class="panel-b"><ul class="plain"><li><span>KRA eTIMS (OSCU) invoice signing</span><${Badge} tone="amber">Simulated in demo<//></li><li><span>M-Pesa Daraja: STK push, C2B Paybill, B2C salaries</span><${Badge} tone="amber">Simulated in demo<//></li><li><span>Bank statement import (CSV / MT940)</span><${Badge} tone="amber">Simulated in demo<//></li><li><span>SMS and WhatsApp notifications</span><${Badge} tone="amber">Simulated in demo<//></li></ul></div></div></div>`;
}
export function Currencies() {
  const st = S.store; const rates = st.setting('rates');
  const rows = Object.entries(rates).flatMap(([c, list]) => list.map((r, i) => ({ id: `${c}${i}`, c, ...r }))).sort((a, b) => (a.date < b.date ? 1 : -1));
  const add = async () => { const v = await editRecord({ title: 'New exchange rate', fields: [{ k: 'c', label: 'Currency', type: 'select', options: Object.keys(rates), req: true }, { k: 'date', label: 'Effective from', type: 'date', req: true }, { k: 'rate', label: 'KES per unit', type: 'number', req: true, step: '0.0001', hint: 'CBK mean rate for the day' }], value: { c: 'USD', date: today() } }); if (!v) return; rates[v.c].push({ date: v.date, rate: +v.rate }); rates[v.c].sort((a, b) => (a.date < b.date ? -1 : 1)); st.setting('rates', rates); toast('Rate saved'); };
  return html`<${PageHead} title="Currencies" actions=${html`<button class="btn primary" onClick=${add}><${Icon} n="i-plus" /> New rate</button>`} />
    <div class="stats">${Object.keys(rates).map((c) => html`<${Stat} label=${`${c} today`} value=${`KES ${op.rateOn(st, c, today())}`} sub=${`per 1 ${c}`} />`)}<${Stat} label="Base currency" value="KES" /></div>
    <${DataTable} rows=${rows} columns=${[{ k: 'c', label: 'Currency', m: 'title' }, { k: 'date', label: 'From', fmt: 'date', m: 'sub' }, { k: 'rate', label: 'KES per unit', align: 'r', m: 'right', render: (r) => (r.rate < 1 ? r.rate.toFixed(4) : num(r.rate)) }]} />`;
}
export function Taxes() {
  return html`<${PageHead} title="Taxes" /><h3 style="margin-bottom:8px">VAT</h3><${DataTable} rows=${Object.values(TAXES).map((t) => ({ ...t, id: t.code }))} columns=${[{ k: 'name', label: 'Tax', m: 'title' }, { k: 'use', label: 'Used on', val: (t) => (t.use === 'sale' ? 'Sales' : 'Purchases'), m: 'sub' }, { k: 'rate', label: 'Rate', align: 'r', render: (t) => `${t.rate * 100}%`, m: 'right' }, { k: 'box', label: 'VAT3 section', val: (t) => ({ standard: 'Standard-rated', zero: 'Zero-rated', exempt: 'Exempt' }[t.box]) }, { k: 'etims', label: 'eTIMS tax type', val: (t) => t.etims || '' }]} />
    <h3 style="margin:16px 0 8px">Withholding income tax (residents)</h3><${DataTable} rows=${WHT_RATES.map((w) => ({ ...w, id: w.code }))} columns=${[{ k: 'name', label: 'Payment type', m: 'title' }, { k: 'rate', label: 'Rate', align: 'r', render: (w) => `${w.rate * 100}%`, m: 'right' }]} /><p class="small muted" style="margin-top:8px">Withholding VAT: 2% of the taxable value, deducted by appointed agents.</p>`;
}
export function Users() {
  const st = S.store;
  const add = async (u) => { const v = await editRecord({ title: u ? 'Edit user' : 'Invite user', fields: [{ k: 'name', label: 'Name', req: true }, { k: 'role', label: 'Role', type: 'select', options: ['Administrator', 'Accountant', 'Sales manager', 'Sales executive', 'Projects lead', 'Storekeeper', 'HR and payroll'], placeholder: null }, { k: 'email', label: 'Email' }], value: u || { role: 'Sales executive' } }); if (!v) return; if (u) st.update('users', u.id, v); else st.insert('users', v); toast(u ? 'Saved' : `Invitation sent to ${v.email || v.name} (demo)`); };
  return html`<${PageHead} title="Users" actions=${html`<button class="btn primary" onClick=${() => add()}><${Icon} n="i-user-plus" /> Invite user</button>`} /><${DataTable} rows=${st.all('users')} onRow=${add} columns=${[{ k: 'name', label: 'Name', m: 'title' }, { k: 'role', label: 'Role', m: 'sub' }, { k: 'email', label: 'Email' }]} />`;
}
export function runChecks(st) {
  const t = today(); const y = t.slice(0, 4);
  const tb = trialBalance(st, `${y}-01-01`, `${y}-12-31`); const bs = balanceSheet(st, t); const ig = op.integrity(st);
  const slips = st.all('payruns').flatMap((r) => r.slips.map((s) => ({ run: r, s })));
  const payOk = slips.every(({ run, s }) => { const r2x = computePayslip(s.inputs, run.to, op.payrollRules(st)); return Math.abs(r2x.net - s.result.net) < 0.01 && Math.abs(s.result.net - (s.result.gross - s.result.totalDeductions)) < 0.01; });
  return [
    ['Every journal entry balances', ig.issues.length === 0, ig.issues.length ? ig.issues.slice(0, 3).join('; ') : `${st.where('moves', (m) => m.state === 'posted').length} entries checked`],
    ['Trial balance balances', tb.totals.balanced, `Closing debits ${num(tb.totals.closeDr)} = credits ${num(tb.totals.closeCr)}`],
    ['Balance sheet balances', bs.balanced, `Assets ${num(bs.assets)} = liabilities ${num(bs.liabilities)} + equity ${num(bs.equity)}`],
    ['Debtors control = open customer invoices', Math.abs(ig.arGL - ig.arSub) < 1, `Ledger ${num(ig.arGL)} · invoices ${num(ig.arSub)}`],
    ['Creditors control = open supplier bills', Math.abs(ig.apGL - ig.apSub) < 1, `Ledger ${num(ig.apGL)} · bills ${num(ig.apSub)}`],
    ['Inventory account = valuation layers', Math.abs(ig.stGL - ig.stSub) < 0.05, `Ledger ${num(ig.stGL)} · layers ${num(ig.stSub)}`],
    ['Payslips match the statutory formulas', payOk, `${slips.length} payslips recomputed`],
  ];
}
export function Data() {
  const st = S.store; const checks = runChecks(st);
  const backup = () => downloadBlob(new Blob([JSON.stringify(st.db)], { type: 'application/json' }), `pentarch-one-backup-${today()}.json`);
  const reset = async () => { if (await confirmBox('Reset demo data?', 'Your changes are removed and this company is rebuilt.', 'Reset', true)) { await idbPersistence(S.companies.current().key).clear(); st.reset(); op.migrateErp(st); toast('Sample data restored'); go(''); } };
  const blank = async () => { if (!(await confirmBox('Start with an empty company?', 'All sample documents are removed. The chart of accounts, journals, taxes and warehouses stay.', 'Clear sample data', true))) return;
    const keep = ['accounts', 'journals', 'warehouses', 'locations', 'users', 'stages', 'audit']; st.tx(() => { for (const t of op.TABLES) if (!keep.includes(t)) st.db[t] = []; }); st.log('action', { message: 'Removed all sample documents' }); st.changed(); toast('Sample documents removed'); go(''); };
  return html`<${PageHead} title="Demo data and checks" actions=${html`<button class="btn" onClick=${backup}><${Icon} n="i-download" /> Backup (JSON)</button><button class="btn" onClick=${blank}>Remove sample data</button><button class="btn danger" onClick=${reset}><${Icon} n="i-rotate-ccw" /> Reset demo</button>`} />
    <div class="panel"><div class="panel-h"><h3>Accounting checks</h3><span class="small muted">Run live on the data in this browser</span></div><div class="panel-b"><ul class="plain checks">${checks.map(([n, ok, d]) => html`<li><${Icon} n=${ok ? 'i-circle-check' : 'i-circle-alert'} cls=${ok ? 'pos' : 'neg'} /><span><b>${n}</b><br /><span class="small muted">${d}</span></span></li>`)}</ul></div></div>
    <p class="small muted" style="margin-top:12px">The sample company and its people are fictional. Data is stored only in this browser (IndexedDB).</p>`;
}
