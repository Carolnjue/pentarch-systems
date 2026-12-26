// Accounting: invoices, bills, payments, M-Pesa and bank reconciliation, journal entries, assets, chart of accounts.
import { html, Icon, useState, useEffect, PageHead, Field, Select, Input, Textarea, StatusBar, Badge, DataTable, Bars, Stat, Tabs, go, toast, tryAct, confirmBox, editRecord, openModal, ModalHead, num, fdate, Demo, Chips } from '../shared/ui.js';
import { ListPage, exportXlsx } from './list.js';
import { S, pName, today, cur, LinesEditor, printSalesDoc, StateBadge, partnerOptions, invBadge, journalOptions, accountOptions, dueLabel, projectOptions, company } from './common.js';
import * as op from '../core/erp-ops.js';
import { LINK, COMPANY as STORY_CO } from '../core/story.js';
import { accountBalance, profitLoss, postMove, reverseMove, SECTIONS } from '../core/ledger.js';
import { r2, sum, addDays, MON, monthEnd, monthStart, normPhone, fmtPhone, stkPhone } from '../core/util.js';
import { WHT_RATES, TAXES } from '../core/kenya.js';

const resKES = (i) => r2(op.invoiceResidual(i) * (i.rate || 1));
const totalOf = (i) => op.docTotals(i.lines).total;

// ---------- overview ----------
export function Overview() {
  const st = S.store;
  const banks = st.where('journals', (j) => j.type === 'bank');
  const ar = accountBalance(st, '1100'), ap = -accountBalance(st, '2000');
  const vatOut = -accountBalance(st, '2100'), vatIn = accountBalance(st, '1200');
  const t = today(); const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(t.slice(0, 7) + '-15'); d.setMonth(d.getMonth() - i); const m = d.toISOString().slice(0, 7); const pl = profitLoss(st, m + '-01', monthEnd(m + '-01')); months.push({ label: MON[+m.slice(5) - 1], v: pl.revenue, e: r2(pl.cogs + pl.opex + pl.otherExp) }); }
  const overdue = st.where('invoices', (i) => i.type === 'out' && i.state === 'posted' && op.invoiceResidual(i) > 0 && i.dueDate < t).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const billsDue = st.where('invoices', (i) => i.type === 'in' && i.state === 'posted' && op.invoiceResidual(i) > 0 && i.dueDate <= addDays(t, 7)).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const drafts = st.where('invoices', (i) => i.state === 'draft');
  return html`<${PageHead} title="Accounting overview" actions=${html`<button class="btn" onClick=${() => go('accounting/invoices/new')}><${Icon} n="i-plus" /> Invoice</button><button class="btn" onClick=${() => go('accounting/bills/new')}><${Icon} n="i-plus" /> Bill</button><a class="btn primary" href="#/accounting/reports">Reports</a>`} />
    <div class="journals">${banks.map((j) => { const b = op.bankBalances(st, j.id); const a = st.get('accounts', j.accountId); const bal = accountBalance(st, a.code); const fx = j.currency && j.currency !== 'KES' ? sum(st.where('moves', (m) => m.state === 'posted').flatMap((m) => m.lines.filter((l) => l.accountId === a.id)), (l) => l.amountCurrency) : null;
      return html`<a class="jcard" href=${`#/accounting/reconcile/${j.id}`}><div class="jc-top"><${Icon} n=${j.subtype === 'mpesa' ? 'i-smartphone' : j.subtype === 'cash' ? 'i-coins' : 'i-landmark'} /><b>${j.name}</b></div><div class="jc-bal">${fx != null ? `${j.currency} ${num(fx)}` : `KES ${num(bal)}`}</div>${fx != null && html`<div class="small muted">KES ${num(bal)} at booked rates</div>`}<div class="small ${b.toReconcile ? 'warn-t' : 'muted'}">${b.toReconcile ? `${b.toReconcile} statement lines to reconcile` : j.statementFrom ? 'Reconciled' : j.subtype === 'cash' ? 'Counted, no bank feed' : 'No statement feed connected'}</div></a>`; })}</div>
    <div class="stats"><${Stat} label="Receivables" value=${num(ar, 0)} sub=${`${overdue.length} overdue invoices`} onClick=${() => go('accounting/reports/aged-ar')} /><${Stat} label="Payables" value=${num(ap, 0)} sub=${`${billsDue.length} due within 7 days`} onClick=${() => go('accounting/reports/aged-ap')} />
      <${Stat} label=${vatOut - vatIn >= 0 ? 'Unsettled VAT payable' : 'Unsettled VAT credit'} value=${num(Math.abs(r2(vatOut - vatIn)), 0)} sub="Output less input VAT not yet returned" onClick=${() => go('accounting/tax')} /><${Stat} label="Drafts to post" value=${drafts.length} tone=${drafts.length ? 'warn' : ''} /></div>
    <div class="cols-2-1"><div class="panel"><div class="panel-h"><h3>Revenue and costs, last six months</h3><div class="legend"><span><i style="background:var(--brand)"></i>Revenue</span><span><i style="background:#c98a1b"></i>Costs</span></div></div><div class="panel-b"><${Bars} data=${months} series=${[{ k: 'v', label: 'Revenue', cls: 'b1' }, { k: 'e', label: 'Costs', cls: 'b2' }]} height=${180} /></div></div>
      <div class="panel"><div class="panel-h"><h3>Overdue customer invoices</h3><a href="#/accounting/invoices">All</a></div><div class="panel-b">${overdue.length ? html`<ul class="plain">${overdue.slice(0, 7).map((i) => html`<li><a href=${`#/accounting/invoices/${i.id}`}>${pName(i.partnerId)}</a><span class="muted small"> ${i.name} · ${dueLabel(i.dueDate)}</span><b class="r">${num(resKES(i))}</b></li>`)}</ul>` : html`<p class="muted">Nothing overdue.</p>`}</div></div></div>
    <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Bills due this week</h3><a href="#/accounting/bills">All bills</a></div><div class="panel-b">${billsDue.length ? html`<ul class="plain">${billsDue.slice(0, 8).map((i) => html`<li><a href=${`#/accounting/bills/${i.id}`}>${pName(i.partnerId)}</a><span class="muted small"> ${i.name} · ${dueLabel(i.dueDate)}</span><b class="r">${num(resKES(i))}</b></li>`)}</ul>` : html`<p class="muted">No bills due in the next seven days.</p>`}</div></div>`;
}

// ---------- invoice lists ----------
const invCols = (kind) => [
  { k: 'name', label: 'Number', m: 'title', render: (i) => html`<span class="mono">${i.name}</span>` },
  { k: 'partner', label: kind === 'out' ? 'Customer' : 'Vendor', val: (i) => pName(i.partnerId), m: 'sub' },
  { k: 'date', label: 'Date', fmt: 'date' }, { k: 'dueDate', label: 'Due', fmt: 'date', m: 'meta' },
  ...(kind === 'in' ? [{ k: 'supplierRef', label: 'Vendor ref.' }, { k: 'etims', label: 'eTIMS', val: (i) => (i.etimsRef ? 'Yes' : ''), render: (i) => (i.etimsRef ? html`<${Icon} n="i-check" />` : op.docTotals(i.lines).tax > 0 && i.state === 'posted' ? html`<${Badge} tone="amber">Missing<//>` : '') }] : [{ k: 'origin', label: 'Source', val: (i) => i.origin || '' }]),
  { k: 'total', label: 'Total', align: 'r', val: totalOf, render: (i) => cur(i.currency, totalOf(i) * (i.type.endsWith('refund') ? -1 : 1)), m: 'right' },
  { k: 'res', label: 'Amount due', align: 'r', val: (i) => op.invoiceResidual(i), render: (i) => cur(i.currency, op.invoiceResidual(i)) },
  { k: 'state', label: 'Status', val: (i) => op.paymentState(i), render: invBadge, m: 'sub' },
];
const invXlsx = (title, rows) => {
  const partners = [...new Set(rows.map((i) => i.partnerId))].map((id) => S.store.get('partners', id));
  exportXlsx(`${title.toLowerCase().replace(/\W+/g, '-')}.xlsx`, [
    { name: title, title, subtitle: `${company().name}, amounts in document currency, KES at booked rate`, columns: [{ header: 'Number', width: 18 }, { header: 'Partner', width: 34 }, { header: 'KRA PIN (lookup)', width: 16 }, { header: 'Date', fmt: 'date', width: 12 }, { header: 'Due', fmt: 'date', width: 12 }, { header: 'Cur.', width: 6 }, { header: 'Untaxed', fmt: 'money', sum: true }, { header: 'VAT', fmt: 'money', sum: true }, { header: 'Total', fmt: 'money', sum: true }, { header: 'Paid', fmt: 'money', sum: true }, { header: 'Amount due', fmt: 'money', sum: true }, { header: 'Rate', fmt: 'qty', width: 9 }, { header: 'Due (KES)', fmt: 'money', sum: true }, { header: 'Status', width: 12 }, { header: 'Days late', fmt: 'int', width: 10 }],
      rows: rows.map((i) => { const t = op.docTotals(i.lines); const sg = i.type.endsWith('refund') ? -1 : 1; return [i.name, pName(i.partnerId), { f: `IFERROR(VLOOKUP(B{r},Partners!A:B,2,FALSE),"")` }, i.date, i.dueDate, i.currency, t.untaxed * sg, t.tax * sg, { f: 'G{r}+H{r}' }, op.invoicePaid(i) * sg, { f: 'I{r}-J{r}' }, i.rate || 1, { f: 'K{r}*L{r}' }, { f: 'IF(K{r}<=0.005,"Paid",IF(E{r}<TODAY(),"Overdue","Open"))' }, { f: 'IF(K{r}<=0.005,0,MAX(0,TODAY()-E{r}))' }]; }), total: 'Total',
      after: [['Open, KES', null, null, null, null, null, null, null, null, null, null, null, { f: 'SUMIFS(M{first}:M{last},N{first}:N{last},"Open")' }], ['Overdue, KES', null, null, null, null, null, null, null, null, null, null, null, { f: 'SUMIFS(M{first}:M{last},N{first}:N{last},"Overdue")' }], ['Overdue share of amount due', null, null, null, null, null, null, null, null, null, null, null, { f: 'IF(M{tot}=0,0,M{a1}/M{tot})', fmt: 'pct' }]] },
    { name: 'Partners', columns: [{ header: 'Name', width: 36 }, { header: 'KRA PIN', width: 16 }, { header: 'Phone', width: 16 }, { header: 'Terms (days)', fmt: 'int' }], rows: partners.map((p) => [p.name, p.pin || '', p.phone || '', p.paymentTermDays]) },
  ]);
};
export function CustomerInvoices() {
  const rows = S.store.where('invoices', (i) => i.type.startsWith('out') && i.state !== 'cancelled').slice().reverse();
  return html`<${ListPage} title="Customer invoices" rows=${rows} columns=${invCols('out')} search=${(i) => `${i.name} ${pName(i.partnerId)} ${i.origin}`} onRow=${(i) => go(`accounting/invoices/${i.id}`)}
    filters=${[{ value: 'draft', label: 'Draft', fn: (i) => i.state === 'draft' }, { value: 'open', label: 'Not paid', fn: (i) => ['not_paid', 'partial'].includes(op.paymentState(i)) }, { value: 'over', label: 'Overdue', fn: (i) => op.invoiceResidual(i) > 0 && i.dueDate < today() }, { value: 'paid', label: 'Paid', fn: (i) => op.paymentState(i) === 'paid' }, { value: 'cn', label: 'Credit notes', fn: (i) => i.type === 'out_refund' }]}
    actions=${html`<button class="btn primary" onClick=${() => go('accounting/invoices/new')}><${Icon} n="i-plus" /> New invoice</button>`} xlsx=${(r) => invXlsx('Customer invoices', r)} />`;
}
export function SupplierBills() {
  const rows = S.store.where('invoices', (i) => i.type.startsWith('in') && i.state !== 'cancelled').slice().reverse();
  return html`<${ListPage} title="Supplier bills" rows=${rows} columns=${invCols('in')} search=${(i) => `${i.name} ${pName(i.partnerId)} ${i.supplierRef}`} onRow=${(i) => go(`accounting/bills/${i.id}`)}
    filters=${[{ value: 'draft', label: 'Draft', fn: (i) => i.state === 'draft' }, { value: 'open', label: 'To pay', fn: (i) => ['not_paid', 'partial'].includes(op.paymentState(i)) }, { value: 'over', label: 'Overdue', fn: (i) => op.invoiceResidual(i) > 0 && i.dueDate < today() }, { value: 'et', label: 'No eTIMS number', fn: (i) => !i.etimsRef && op.docTotals(i.lines).tax > 0 }]}
    actions=${html`<button class="btn primary" onClick=${() => go('accounting/bills/new')}><${Icon} n="i-plus" /> New bill</button>`} xlsx=${(r) => invXlsx('Supplier bills', r)} />`;
}

// ---------- payment dialogs ----------
export function payDialog(inv) {
  const sale = inv.type === 'out';
  const p = S.store.get('partners', inv.partnerId);
  const res = op.invoiceResidual(inv);
  const base = op.docTotals(inv.lines).byTax.VAT16?.base || op.docTotals(inv.lines).byTax.PVAT16?.base || 0;
  const whvat = sale && p.withholdingAgent ? r2(base * 0.02) : 0;
  const whtRate = !sale ? WHT_RATES.find((w) => w.code === p.whtCode)?.rate || 0 : 0;
  const wht = r2(op.docTotals(inv.lines).untaxed * whtRate * (res / totalOf(inv)));
  const defJ = inv.currency === 'USD' ? 'USD' : 'BNK1';
  return openModal((close) => html`<${PayForm} inv=${inv} sale=${sale} res=${res} whvat=${whvat} wht=${wht} defJ=${defJ} close=${close} p=${p} />`);
}
function PayForm({ inv, sale, res, whvat, wht, defJ, close, p }) {
  const [v, setV] = useState({ journal: defJ, date: today(), wht: sale ? 0 : wht, whvat: sale ? whvat : 0, amount: r2(res - (sale ? whvat : wht)), method: 'bank', ref: '', certNo: '' });
  // Changing what was withheld moves the cash received with it, so the invoice still settles in full.
  const set = (k, x) => setV(k === 'whvat' || k === 'wht' ? { ...v, [k]: x, amount: Math.max(0, r2(res - (+(k === 'whvat' ? x : v.whvat) || 0) - (+(k === 'wht' ? x : v.wht) || 0))) } : { ...v, [k]: x });
  const submit = () => tryAct(() => { op.registerPayment(S.store, { invoiceId: inv.id, journal: v.journal, date: v.date, amount: +v.amount, wht: +v.wht || 0, whvat: +v.whvat || 0, method: v.journal === 'MPESA' ? 'mpesa' : v.journal === 'PETTY' ? 'cash' : 'bank', ref: v.ref, certNo: v.certNo }); close(true); }, 'Payment registered');
  return html`<${ModalHead} title=${sale ? 'Register customer payment' : 'Pay supplier bill'} sub=${`${inv.name} · ${pName(inv.partnerId)} · ${cur(inv.currency, res)} open`} close=${close} />
    <div class="modal-body"><div class="grid-form">
      <${Field} label="Paid into / from"><${Select} value=${v.journal} onChange=${(x) => set('journal', x)} options=${journalOptions()} /><//>
      <${Field} label="Payment date"><${Input} type="date" value=${v.date} onInput=${(x) => set('date', x)} /><//>
      <${Field} label=${`Cash amount (${inv.currency})`}><${Input} type="number" value=${v.amount} onInput=${(x) => set('amount', x)} /><//>
      <${Field} label=${v.journal === 'MPESA' ? 'M-Pesa transaction code' : 'Reference'}><${Input} value=${v.ref} onInput=${(x) => set('ref', x.toUpperCase())} ph=${v.journal === 'MPESA' ? 'e.g. TLK4H7Q2XT' : 'EFT / cheque no.'} /><//>
      ${sale ? html`<${Field} label="VAT withheld by customer (2%)" hint=${p.withholdingAgent ? 'This customer is a withholding VAT agent. Claim it on your VAT return with the certificate.' : 'Only if the customer is an appointed agent'}><${Input} type="number" value=${v.whvat} onInput=${(x) => set('whvat', x)} /><//>
        <${Field} label="Income tax withheld by customer" hint="For professional or contractual fees paid by an agent"><${Input} type="number" value=${v.wht} onInput=${(x) => set('wht', x)} /><//>
        ${(+v.whvat || +v.wht) > 0 && html`<${Field} label="Withholding certificate number" hint="From the customer's iTax certificate; needed to claim the credit"><${Input} value=${v.certNo} onInput=${(x) => set('certNo', x.toUpperCase())} ph="e.g. KRAWHT0012345678" /><//>`}`
      : html`<${Field} label="Withholding income tax deducted" hint=${wht ? `${WHT_RATES.find((w) => w.code === p.whtCode)?.name} (${WHT_RATES.find((w) => w.code === p.whtCode)?.rate * 100}% of the amount before VAT): remit to KRA by the 20th of next month and give the vendor the certificate` : 'Not applicable to this vendor'}><${Input} type="number" value=${v.wht} onInput=${(x) => set('wht', x)} /><//>`}
    </div><p class="small muted" style="margin-top:10px">Settles ${cur(inv.currency, r2((+v.amount || 0) + (+v.wht || 0) + (+v.whvat || 0)))} of ${cur(inv.currency, res)}. ${inv.currency !== 'KES' ? `Booked at ${op.rateOn(S.store, inv.currency, v.date)} KES per ${inv.currency}; any difference posts to exchange gains or losses.` : ''}</p></div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" onClick=${submit}>Register payment</button></div>`;
}
export function stkPush(inv) {
  const p = S.store.get('partners', inv.partnerId);
  return openModal((close) => html`<${StkForm} inv=${inv} p=${p} close=${close} />`, { sticky: true });
}
function StkForm({ inv, p, close }) {
  const [phone, setPhone] = useState(stkPhone(p.phone) || '07');
  const [amt, setAmt] = useState(Math.ceil(op.invoiceResidual(inv)));
  const [stage, setStage] = useState('form');
  const [code, setCode] = useState('');
  const send = () => {
    if (normPhone(phone).length !== 12) return toast('Enter a Safaricom number like 0700 000 678', 'err');
    setStage('wait');
    setTimeout(() => setStage('prompt'), 1200);
    setTimeout(() => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let c = 'T'; for (let i = 0; i < 9; i++) c += A[Math.floor(Math.random() * A.length)]; setCode(c);
      tryAct(() => op.registerPayment(S.store, { invoiceId: inv.id, journal: 'MPESA', date: today(), amount: Math.min(+amt, op.invoiceResidual(inv)), method: 'mpesa', ref: c, phone: normPhone(phone) }));
      setStage('done'); }, 4200);
  };
  return html`<${ModalHead} title=${html`Request M-Pesa payment <${Demo} />`} sub=${`${inv.name} · Paybill ${company().paybill.split(' ')[0]}`} close=${close} />
    <div class="modal-body">${stage === 'form' ? html`<div class="grid-form"><${Field} label="Customer's M-Pesa number"><${Input} value=${phone} onInput=${setPhone} /><//><${Field} label="Amount (KES)"><${Input} type="number" value=${amt} onInput=${setAmt} /><//></div>
      <p class="small muted" style="margin-top:10px">Sends an STK push (Lipa na M-Pesa Online) to the customer's phone. They enter their PIN and the payment posts to this invoice. Simulated in this demo.</p>`
      : html`<div class="stk"><div class="stk-phone"><div class="stk-screen">${stage === 'wait' ? html`<p>Sending request to ${fmtPhone(phone)}…</p>` : stage === 'prompt' ? html`<p><b>M-PESA</b></p><p>Do you want to pay KES ${num(amt)} to ${company().short}, account ${inv.name.split('/').pop()}?</p><p class="muted">Enter M-PESA PIN: ••••</p>` : html`<p><b>${code} Confirmed.</b> KES ${num(amt)} sent to ${company().short.toUpperCase()} for account ${inv.name.split('/').pop()} on ${fdate(today())}.</p>`}</div></div>
        <ol class="stk-steps"><li class="on">STK push sent</li><li class=${stage !== 'wait' ? 'on' : ''}>Customer enters PIN</li><li class=${stage === 'done' ? 'on' : ''}>Callback received, payment posted</li></ol></div>`}</div>
    <div class="modal-foot">${stage === 'form' ? html`<button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" onClick=${send}><${Icon} n="i-smartphone" /> Send STK push</button>` : html`<button class="btn primary" disabled=${stage !== 'done'} onClick=${() => close(true)}>Done</button>`}</div>`;
}

// ---------- invoice / bill form ----------
export function InvoiceForm({ id, screen }) {
  const st = S.store; const isBill = screen === 'bills';
  const rec = id !== 'new' ? st.get('invoices', id) : null;
  const blank = () => ({ type: isBill ? 'in' : 'out', partnerId: '', date: today(), dueDate: addDays(today(), 30), currency: 'KES', lines: [], state: 'draft', name: 'Draft', supplierRef: '', etimsRef: '', notes: '' });
  const [doc, setDoc] = useState(() => (rec ? JSON.parse(JSON.stringify(rec)) : blank()));
  const [ver, setVer] = useState(st.version);
  if (rec && ver !== st.version) { setVer(st.version); setDoc(JSON.parse(JSON.stringify(rec))); }
  if (id !== 'new' && !rec) return html`<p>Not found.</p>`;
  const draft = doc.state === 'draft';
  const set = (k, v) => setDoc({ ...doc, [k]: v });
  const sale = doc.type.startsWith('out');
  const save = () => {
    if (!doc.partnerId) return toast(`Choose a ${sale ? 'customer' : 'vendor'}`, 'err'); if (!doc.lines.length) return toast('Add at least one line', 'err');
    if (rec) { st.update('invoices', rec.id, { ...doc, partnerId: +doc.partnerId }); return rec; }
    const n = op.createInvoice(st, { ...doc, partnerId: +doc.partnerId }); n.dueDate = doc.dueDate; st.changed(); go(`accounting/${isBill ? 'bills' : 'invoices'}/${n.id}`); toast('Draft saved'); return n;
  };
  const post = () => { const r = save(); if (r) tryAct(() => op.postInvoice(st, r.id), sale ? 'Invoice posted and signed on eTIMS (demo)' : 'Bill posted'); };
  const refund = async () => { const v = await editRecord({ title: 'Create credit note', fields: [{ k: 'reason', label: 'Reason', req: true }, { k: 'date', label: 'Date', type: 'date', req: true }], value: { date: today() }, okLabel: 'Create draft credit note' }); if (!v) return; tryAct(() => { const c = op.createRefund(st, rec.id, v.date, v.reason); go(`accounting/${isBill ? 'bills' : 'invoices'}/${c.id}`); }, 'Draft credit note created. Adjust the quantities and post it.'); };
  const p = st.get('partners', +doc.partnerId);
  const res = rec ? op.invoiceResidual(rec) : 0;
  const pays = rec ? rec.payments.map((x) => ({ ...x, pay: x.paymentId ? st.get('payments', x.paymentId) : null, other: x.refundId || x.invoiceId ? st.get('invoices', x.refundId || x.invoiceId) : null })) : [];
  const title = { out: 'Invoice', out_refund: 'Credit note', in: 'Bill', in_refund: 'Vendor credit note' }[doc.type];
  return html`<${PageHead} crumbs=${[{ label: isBill ? 'Supplier bills' : 'Customer invoices', href: `#/accounting/${isBill ? 'bills' : 'invoices'}` }]} title=${`${title} ${doc.name}`}
    actions=${html`${draft && html`<button class="btn" onClick=${save}>Save draft</button><button class="btn primary" onClick=${post}><${Icon} n="i-check" /> Confirm</button>`}
      ${rec && rec.state === 'posted' && res > 0.004 && html`<button class="btn primary" onClick=${() => payDialog(rec)}><${Icon} n="i-banknote" /> Register payment</button>${sale && rec.currency === 'KES' && html`<button class="btn" onClick=${() => stkPush(rec)}><${Icon} n="i-smartphone" /> M-Pesa request</button>`}`}
      ${rec && rec.state === 'posted' && !doc.type.endsWith('refund') && html`<button class="btn" onClick=${refund}>Credit note</button>`}
      ${rec && rec.state !== 'draft' && sale && html`<button class="btn" onClick=${() => toast(`Invoice ${rec.name} emailed to ${p?.email || 'the customer'} with PDF attached (demo)`)}><${Icon} n="i-mail" /> Send</button>`}
      ${rec && html`<button class="btn" onClick=${() => printSalesDoc(rec, rec.type)}><${Icon} n="i-printer" /> Print</button><button class="btn ghost" onClick=${() => tryAct(() => { const n = op.createInvoice(st, { type: rec.type.replace('_refund', ''), partnerId: rec.partnerId, date: today(), currency: rec.currency, lines: rec.lines.map((l) => ({ ...l, soLine: null, poLine: null })), supplierRef: '', notes: rec.notes }); go(`accounting/${isBill ? 'bills' : 'invoices'}/${n.id}`); }, 'Duplicated as a new draft')}><${Icon} n="i-copy" /> Duplicate</button>`}
      ${rec && draft && html`<button class="btn ghost" onClick=${() => tryAct(() => op.cancelDraftInvoice(st, rec.id), 'Draft cancelled')}>Cancel</button>`}`}>
    <div class="row"><${StatusBar} steps=${[{ k: 'draft', label: 'Draft' }, { k: 'posted', label: 'Posted' }]} current=${doc.state} />${rec && rec.state === 'posted' && invBadge(rec)}${doc.state === 'cancelled' && html`<${Badge} tone="red">Cancelled<//>`}
      <span class="grow"></span>${rec && rec.moveId && html`<a class="smart" href=${`#/accounting/entries/${rec.moveId}`}><${Icon} n="i-book-open" /><span>Journal entry</span></a>`}${rec?.saleOrderId && html`<a class="smart" href=${`#/sales/orders/${rec.saleOrderId}`}><${Icon} n="i-file-signature" /><span>Order</span></a>`}${rec?.purchaseOrderId && html`<a class="smart" href=${`#/purchase/orders/${rec.purchaseOrderId}`}><${Icon} n="i-shopping-cart" /><span>Order</span></a>`}</div><//>
  <div class="panel"><div class="panel-b"><div class="grid-form" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
    <${Field} label=${sale ? 'Customer' : 'Vendor'} req><${Select} value=${doc.partnerId} onChange=${(v) => { const pp = st.get('partners', +v); setDoc({ ...doc, partnerId: +v, currency: pp?.currency || 'KES', dueDate: addDays(doc.date, pp?.paymentTermDays ?? 30) }); }} options=${partnerOptions(sale ? 'customer' : 'supplier')} placeholder="Choose…" disabled=${!draft} /><//>
    <${Field} label=${sale ? 'Invoice date' : 'Bill date'}><${Input} type="date" value=${doc.date} onInput=${(v) => set('date', v)} disabled=${!draft} /><//>
    <${Field} label="Due date"><${Input} type="date" value=${doc.dueDate} onInput=${(v) => set('dueDate', v)} disabled=${!draft} /><//>
    <${Field} label="Currency"><${Select} value=${doc.currency} onChange=${(v) => set('currency', v)} options=${st.setting('currencies')} disabled=${!draft} /><//>
    ${!sale && html`<${Field} label="Vendor invoice number"><${Input} value=${doc.supplierRef} onInput=${(v) => set('supplierRef', v)} disabled=${!draft} /><//>
      <${Field} label="Vendor eTIMS invoice number" hint=${!doc.etimsRef ? 'Without it, input VAT and the expense deduction can be disallowed' : ''}><${Input} value=${doc.etimsRef} onInput=${(v) => { set('etimsRef', v); if (rec && !draft) { st.update('invoices', rec.id, { etimsRef: v }); } }} ph="KRACU0100…/…" /><//>`}
    ${p && html`<${Field} label="Contact"><span class="small muted">${p.pin ? `PIN ${p.pin}` : 'No PIN on file'} · ${p.phone || ''}</span><//>`}
    ${doc.origin && html`<${Field} label="Source"><span class="small">${doc.origin}</span><//>`}
  </div></div></div>
  <div style="margin-top:14px"><${LinesEditor} lines=${doc.lines} onChange=${(l) => set('lines', l)} kind=${sale ? 'sale' : 'purchase'} readOnly=${!draft} currency=${doc.currency} showProject=${!sale || doc.lines.some((l) => l.projectId)} showAccount /></div>
  ${!isBill && doc.state === 'draft' && p && !p.pin && !p.cash && html`<div class="note warn" style="margin-top:14px"><${Icon} n="i-triangle-alert" /><span>${p.name} has no KRA PIN on file. That is fine for a member of the public; for a business, add its PIN on the customer so the eTIMS invoice carries the buyer's PIN.</span></div>`}
  ${rec && rec.etims && html`<div class="note ok" style="margin-top:14px"><${Icon} n="i-shield-check" /><div><b>Signed on KRA eTIMS</b> <${Demo} /><br /><span class="mono">CU invoice ${rec.etims.cuInvoiceNo} · signature ${rec.etims.signature}</span></div></div>`}
  ${rec && rec.state === 'posted' && company().pin === STORY_CO.pin && html`<p class="small muted" style="margin-top:10px"><${Icon} n="i-link" size=${14} /> Also in <a href=${LINK.booksInvoice(rec.name)}>Pentarch Books</a>, where the receipt is reconciled against the bank and M-Pesa statements.</p>`}
  ${pays.length > 0 && html`<div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Payments and credits</h3><span class="muted small">Amount due ${cur(rec.currency, res)}</span></div><div class="panel-b"><ul class="plain">${pays.map((x) => html`<li><span>${fdate(x.date)}</span> <span class="muted">${x.pay ? `${S.store.get('journals', x.pay.journalId)?.name} ${x.pay.ref || ''}${x.pay.wht || x.pay.whvat ? ` · withheld ${num(x.pay.wht + x.pay.whvat)}` : ''}` : `Credit note ${x.other?.name}`}</span><b class="r">${cur(rec.currency, x.amount)}</b></li>`)}</ul></div></div>`}`;
}

// ---------- payments ----------
export function Payments() {
  const rows = S.store.all('payments').slice().reverse();
  const jn = (p) => S.store.get('journals', p.journalId)?.name;
  return html`<${ListPage} title="Payments" rows=${rows} search=${(p) => `${p.name} ${pName(p.partnerId)} ${p.ref}`} onRow=${(p) => p.invoiceId && go(`accounting/${S.store.get('invoices', p.invoiceId).type.startsWith('out') ? 'invoices' : 'bills'}/${p.invoiceId}`)}
    filters=${[{ value: 'in', label: 'Received', fn: (p) => p.type === 'inbound' }, { value: 'out', label: 'Paid out', fn: (p) => p.type === 'outbound' }, { value: 'mp', label: 'M-Pesa', fn: (p) => p.method === 'mpesa' }, { value: 'un', label: 'Not on statement', fn: (p) => !p.statementLineId && S.store.get('journals', p.journalId)?.statementFrom }]}
    columns=${[{ k: 'name', label: 'Number', m: 'title', render: (p) => html`<span class="mono">${p.name}</span>` }, { k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'partner', label: 'Partner', val: (p) => pName(p.partnerId), m: 'sub' }, { k: 'j', label: 'Account', val: jn }, { k: 'ref', label: 'Reference', render: (p) => html`<span class="mono">${p.ref}</span>` },
      { k: 'amt', label: 'Amount', align: 'r', m: 'right', val: (p) => p.amount * (p.type === 'inbound' ? 1 : -1), render: (p) => html`<span class=${p.type === 'inbound' ? 'pos' : ''}>${cur(p.currency, p.amount * (p.type === 'inbound' ? 1 : -1))}</span>` }, { k: 'wh', label: 'Withheld', align: 'r', val: (p) => r2((p.wht || 0) + (p.whvat || 0)), fmt: 'money' }]} />`;
}

// ---------- reconciliation ----------
function importMpesa() {
  const st = S.store; const jr = st.find('journals', (j) => j.code === 'MPESA');
  const open = st.where('invoices', (i) => i.type === 'out' && i.state === 'posted' && i.currency === 'KES' && op.invoiceResidual(i) > 0 && !st.find('statementLines', (l) => l.billRef === i.name && l.state === 'open')).slice(-2);
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; const code = () => { let c = 'T'; for (let i = 0; i < 9; i++) c += A[Math.floor(Math.random() * A.length)]; return c; };
  open.forEach((inv) => st.insert('statementLines', { journalId: jr.id, date: today(), amount: op.invoiceResidual(inv), label: `C2B Paybill 522533 · ${pName(inv.partnerId)}`, ref: `${code()} · Acc ${inv.name.split('/').pop()}`, billRef: inv.name, partnerName: pName(inv.partnerId), state: 'open' }));
  st.insert('statementLines', { journalId: jr.id, date: today(), amount: -r2(open.length * 33), label: 'Paybill transaction charges', ref: 'CHG', state: 'open' });
  toast(`${open.length + 1} new M-Pesa transactions pulled from the Paybill statement (demo)`);
}
export function Reconcile() {
  const banks = S.store.where('journals', (j) => j.type === 'bank');
  return html`<${PageHead} title="Bank and M-Pesa" actions=${html`<button class="btn" onClick=${importMpesa}><${Icon} n="i-refresh-cw" /> Fetch M-Pesa statement <${Demo} /></button><button class="btn" onClick=${() => transferDialog()}><${Icon} n="i-arrow-left-right" /> Internal transfer</button>`} />
    <div class="recon-list">${banks.map((j) => { const b = op.bankBalances(S.store, j.id); const a = S.store.get('accounts', j.accountId);
      return html`<a class="panel recon-row" href=${`#/accounting/reconcile/${j.id}`}><div><b>${j.name}</b><div class="small muted">${j.number || a.code} · ${a.name}</div></div>
        <div><span class="small muted">Balance in books</span><div class="num"><b>${j.currency && j.currency !== 'KES' ? 'KES ' : ''}${num(b.book)}</b></div></div>
        <div><span class="small muted">Statement balance</span><div class="num">${j.statementFrom ? num(b.stmt) : '—'}</div></div>
        <div>${j.statementFrom ? (b.toReconcile ? html`<${Badge} tone="amber">${b.toReconcile} to reconcile<//>` : html`<${Badge} tone="green">Reconciled<//>`) : html`<span class="small muted">No feed. Count and post differences.</span>`}</div></a>`; })}</div>`;
}
function transferDialog() {
  editRecord({ title: 'Internal transfer', fields: [{ k: 'from', label: 'From', type: 'select', options: journalOptions(), req: true }, { k: 'to', label: 'To', type: 'select', options: journalOptions(), req: true }, { k: 'amount', label: 'Amount (KES)', type: 'number', req: true }, { k: 'date', label: 'Date', type: 'date', req: true }, { k: 'ref', label: 'Reference' }], value: { from: 'MPESA', to: 'BNK1', date: today() }, validate: (v) => (v.from === v.to ? 'Choose two different accounts' : ''), okLabel: 'Transfer' })
    .then((v) => { if (!v) return; const f = S.store.find('journals', (j) => j.code === v.from), t = S.store.find('journals', (j) => j.code === v.to); tryAct(() => postMove(S.store, { date: v.date, journal: f, ref: v.ref || `Transfer to ${t.name}`, lines: [{ accountId: t.accountId, debit: +v.amount, label: `From ${f.name}` }, { accountId: f.accountId, credit: +v.amount, label: `To ${t.name}` }], sourceType: 'transfer' }), 'Transfer posted'); });
}
export function ReconcileJournal({ id }) {
  const st = S.store; const jr = st.get('journals', id); if (!jr) return html`<p>Not found.</p>`;
  const [tab, setTab] = useState('open');
  const b = op.bankBalances(st, jr.id);
  const matched = st.where('statementLines', (l) => l.journalId === jr.id && l.state === 'matched').slice().reverse();
  const writeOff = async (l) => {
    const v = await editRecord({ title: 'Clear to an account', fields: [{ k: 'account', label: 'Account', type: 'select', options: accountOptions((a) => a.type !== 'bank'), req: true }, { k: 'label', label: 'Description', req: true }, { k: 'vat', label: 'VAT', type: 'check', text: 'Amount includes 16% VAT (claimable)' }], value: { account: l.amount < 0 ? '6160' : '4800', label: l.label } });
    if (v) tryAct(() => op.writeOffStatement(st, l.id, v.account, v.label, v.vat ? 'PVAT16' : null), 'Line reconciled');
  };
  const autoMatch = () => { let n = 0; for (const l of b.openLines) { const sg = op.statementSuggestions(st, l)[0]; if (sg && sg.score >= 3) { const r = tryAct(() => { if (sg.kind === 'payment') op.matchStatementToPayment(st, l.id, sg.payment.id); else op.matchStatementToInvoice(st, l.id, sg.invoice.id); return true; }); if (!r) return; n++; } } toast(n ? `${n} line${n === 1 ? '' : 's'} matched` : 'No strong matches left to match automatically'); if (n) st.log('action', { message: `${n} statement lines matched automatically` }); };
  return html`<${PageHead} crumbs=${[{ label: 'Bank and M-Pesa', href: '#/accounting/reconcile' }]} title=${jr.name} actions=${html`${b.openLines.length > 0 && html`<button class="btn primary" onClick=${autoMatch}><${Icon} n="i-wand-sparkles" /> Match obvious items</button>`}${jr.subtype === 'mpesa' && html`<button class="btn" onClick=${importMpesa}><${Icon} n="i-refresh-cw" /> Fetch statement <${Demo} /></button>`}`}>
    <div class="stats"><${Stat} label="Statement balance" value=${num(b.stmt)} /><${Stat} label="Balance in books" value=${num(b.book)} /><${Stat} label="Difference" value=${num(r2(b.stmt - b.book))} tone=${Math.abs(b.stmt - b.book) > 0.01 ? 'warn' : 'ok'} sub="Explained by the items below" /><${Stat} label="Lines to reconcile" value=${b.toReconcile} /></div><//>
    <${Tabs} tabs=${[{ k: 'open', label: 'To reconcile', count: b.openLines.length }, { k: 'unp', label: 'In books, not on statement', count: b.unpresented.length }, { k: 'done', label: 'Reconciled', count: matched.length }]} value=${tab} onChange=${setTab} />
    ${tab === 'open' && (b.openLines.length ? html`<div class="stack">${b.openLines.map((l) => { const sug = op.statementSuggestions(st, l);
      return html`<div class="panel rec-line"><div class="rl-main"><div class="row"><b class="num ${l.amount > 0 ? 'pos' : ''}">${num(l.amount)}</b><span class="muted small">${fdate(l.date)}</span></div><div>${l.label}</div><div class="mono small muted">${l.ref}${l.msisdn ? ` · ${fmtPhone(l.msisdn)}` : ''}</div></div>
        <div class="rl-sug">${sug.length ? sug.map((s) => html`<div class="sug"><div>${s.kind === 'payment' ? html`<span>Payment <b>${s.payment.name}</b> · ${pName(s.payment.partnerId)}</span>` : html`<span>Invoice <b>${s.invoice.name}</b> · ${pName(s.invoice.partnerId)} · open ${num(op.invoiceResidual(s.invoice))}</span>`}${s.score >= 3 && html` <${Badge} tone="green">Strong match<//>`}</div>
          <button class="btn sm primary" onClick=${() => tryAct(() => (s.kind === 'payment' ? op.matchStatementToPayment(st, l.id, s.payment.id) : op.matchStatementToInvoice(st, l.id, s.invoice.id)), s.kind === 'invoice' ? 'Payment created and matched' : 'Matched')}>Match</button></div>`) : html`<p class="small muted">No matching payment or invoice.</p>`}
          <div class="row"><button class="btn sm" onClick=${() => writeOff(l)}>Clear to an account…</button></div></div></div>`; })}</div>` : html`<div class="empty"><${Icon} n="i-circle-check" size=${28} /><p>Everything on the statement is reconciled.</p></div>`)}
    ${tab === 'unp' && html`<${DataTable} rows=${b.unpresented} empty="All payments in the books appear on the statement." columns=${[{ k: 'name', label: 'Payment', m: 'title' }, { k: 'date', label: 'Date', fmt: 'date', m: 'sub' }, { k: 'p', label: 'Partner', val: (p) => pName(p.partnerId), m: 'sub' }, { k: 'ref', label: 'Reference' }, { k: 'a', label: 'Amount', align: 'r', val: (p) => p.amountKES * (p.type === 'inbound' ? 1 : -1), fmt: 'money', m: 'right' }]} />`}
    ${tab === 'done' && html`<${DataTable} rows=${matched.slice(0, 150)} columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'sub' }, { k: 'label', label: 'Statement line', m: 'title' }, { k: 'ref', label: 'Reference', render: (l) => html`<span class="mono small">${l.ref}</span>` }, { k: 'w', label: 'Matched with', val: (l) => (l.paymentId ? st.get('payments', l.paymentId)?.name : l.moveId ? st.get('moves', l.moveId)?.name : '') }, { k: 'amount', label: 'Amount', align: 'r', fmt: 'money', m: 'right' }]} />`}`;
}

// ---------- journal entries ----------
export function Entries() {
  const rows = S.store.all('moves').slice().reverse();
  const jr = (m) => S.store.get('journals', m.journalId);
  return html`<${ListPage} title="Journal entries" rows=${rows} search=${(m) => `${m.name} ${m.ref} ${pName(m.partnerId)}`} onRow=${(m) => go(`accounting/entries/${m.id}`)}
    filters=${S.store.all('journals').map((j) => ({ value: j.code, label: j.name, fn: (m) => m.journalId === j.id }))}
    actions=${html`<button class="btn primary" onClick=${() => go('accounting/entries/new')}><${Icon} n="i-plus" /> Manual entry</button>`}
    columns=${[{ k: 'name', label: 'Number', m: 'title', render: (m) => html`<span class="mono">${m.name}</span>` }, { k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'j', label: 'Journal', val: (m) => jr(m)?.name, m: 'sub' }, { k: 'ref', label: 'Reference' }, { k: 'p', label: 'Partner', val: (m) => (m.partnerId ? pName(m.partnerId) : '') }, { k: 'total', label: 'Amount', align: 'r', fmt: 'money', m: 'right' }, { k: 'state', label: 'Status', render: (m) => html`<${StateBadge} s=${m.state} />` }]} />`;
}
export function EntryForm({ id }) {
  const st = S.store;
  if (id === 'new') return html`<${ManualEntry} />`;
  const m = st.get('moves', id); if (!m) return html`<p>Not found.</p>`;
  const a = (x) => st.get('accounts', x);
  const rev = async () => { if (await confirmBox('Reverse this entry?', 'A mirror entry dated today will be posted.', 'Reverse')) tryAct(() => { const r = reverseMove(st, m.id, today()); go(`accounting/entries/${r.id}`); }, 'Reversal posted'); };
  return html`<${PageHead} crumbs=${[{ label: 'Journal entries', href: '#/accounting/entries' }]} title=${m.name} actions=${html`<button class="btn" onClick=${rev}>Reverse</button>`}>
    <dl class="kv"><dt>Date</dt><dd>${fdate(m.date)}</dd><dt>Journal</dt><dd>${st.get('journals', m.journalId)?.name}</dd><dt>Reference</dt><dd>${m.ref}</dd>${m.partnerId && html`<dt>Partner</dt><dd>${pName(m.partnerId)}</dd>`}${m.narration && html`<dt>Narration</dt><dd>${m.narration}</dd>`}</dl><//>
    <${DataTable} rows=${m.lines.map((l, i) => ({ ...l, id: i }))} sortable=${false} columns=${[{ k: 'acc', label: 'Account', m: 'title', render: (l) => html`<span class="mono">${a(l.accountId)?.code}</span> ${a(l.accountId)?.name}` }, { k: 'label', label: 'Label', m: 'sub' }, { k: 'p', label: 'Partner', val: (l) => (l.partnerId ? pName(l.partnerId) : '') }, { k: 'tax', label: 'Tax', val: (l) => (l.taxCode ? TAXES[l.taxCode]?.name : '') }, { k: 'job', label: 'Job', val: (l) => (l.projectId ? st.get('projects', l.projectId)?.name : '') }, { k: 'fx', label: 'Currency', val: (l) => (l.currency !== 'KES' ? `${l.currency} ${num(l.amountCurrency)}` : '') }, { k: 'debit', label: 'Debit', align: 'r', fmt: 'money', sum: true, m: 'right' }, { k: 'credit', label: 'Credit', align: 'r', fmt: 'money', sum: true }]} />`;
}
function ManualEntry() {
  const [v, setV] = useState({ date: today(), journal: 'MISC', ref: '', lines: [{ account: '', label: '', debit: 0, credit: 0 }, { account: '', label: '', debit: 0, credit: 0 }] });
  const set = (i, patch) => setV({ ...v, lines: v.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const d = sum(v.lines, (l) => +l.debit || 0), c = sum(v.lines, (l) => +l.credit || 0);
  const post = () => tryAct(() => { const lines = v.lines.filter((l) => l.account && (+l.debit || +l.credit)).map((l) => ({ account: l.account, label: l.label || v.ref, debit: +l.debit || 0, credit: +l.credit || 0, projectId: l.projectId || null })); if (lines.length < 2) throw new Error('Add at least two lines'); const m = postMove(S.store, { date: v.date, journal: v.journal, ref: v.ref || 'Manual entry', lines, sourceType: 'manual' }); go(`accounting/entries/${m.id}`); }, 'Entry posted');
  return html`<${PageHead} crumbs=${[{ label: 'Journal entries', href: '#/accounting/entries' }]} title="New journal entry" actions=${html`<button class="btn primary" disabled=${Math.abs(d - c) > 0.004 || !d} onClick=${post}>Post entry</button>`} />
    <div class="panel"><div class="panel-b grid-form" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><${Field} label="Date"><${Input} type="date" value=${v.date} onInput=${(x) => setV({ ...v, date: x })} /><//><${Field} label="Journal"><${Select} value=${v.journal} onChange=${(x) => setV({ ...v, journal: x })} options=${S.store.where('journals', (j) => j.type === 'general').map((j) => ({ value: j.code, label: j.name }))} /><//><${Field} label="Reference"><${Input} value=${v.ref} onInput=${(x) => setV({ ...v, ref: x })} ph="e.g. Accrual for December audit fee" /><//></div></div>
    <div class="stack" style="margin-top:14px">${v.lines.map((l, i) => html`<div class="panel"><div class="panel-b grid-form" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
      <${Field} label="Account"><${Select} value=${l.account} onChange=${(x) => set(i, { account: x })} options=${accountOptions()} placeholder="Choose an account" /><//><${Field} label="Label"><${Input} value=${l.label} onInput=${(x) => set(i, { label: x })} /><//>
      <${Field} label="Job"><${Select} value=${l.projectId || ''} onChange=${(x) => set(i, { projectId: x ? +x : null })} options=${projectOptions()} placeholder="—" /><//>
      <${Field} label="Debit"><${Input} type="number" value=${l.debit} onInput=${(x) => set(i, { debit: x, credit: x ? 0 : l.credit })} /><//><${Field} label="Credit"><${Input} type="number" value=${l.credit} onInput=${(x) => set(i, { credit: x, debit: x ? 0 : l.debit })} /><//></div></div>`)}
      <div class="row"><button class="btn" onClick=${() => setV({ ...v, lines: [...v.lines, { account: '', label: '', debit: 0, credit: 0 }] })}><${Icon} n="i-plus" /> Add line</button><span class="grow"></span><span class="num">Debits ${num(d)} · Credits ${num(c)}</span>${Math.abs(d - c) > 0.004 ? html`<${Badge} tone="red">Out by ${num(r2(d - c))}<//>` : d ? html`<${Badge} tone="green">Balanced<//>` : ''}</div></div>`;
}

// ---------- fixed assets ----------
export function Assets() {
  const st = S.store; const rows = st.all('assets');
  const per = today().slice(0, 7);
  const run = () => { const prev = new Date(per + '-15'); prev.setMonth(prev.getMonth() - 1); const p = prev.toISOString().slice(0, 7); tryAct(() => { const m = op.depreciateMonth(st, p); toast(m ? `Depreciation for ${p} posted (${m.name})` : `Depreciation for ${p} is already posted`); }); };
  const add = async () => { const v = await editRecord({ title: 'Register an asset', fields: [{ k: 'name', label: 'Asset', req: true, span: 2 }, { k: 'account', label: 'Asset account', type: 'select', options: accountOptions((a) => a.type === 'fixed_asset' && a.code !== '1590'), req: true }, { k: 'cost', label: 'Cost (KES, excl. VAT)', type: 'number', req: true }, { k: 'lifeMonths', label: 'Useful life (months)', type: 'number', req: true }, { k: 'salvage', label: 'Residual value', type: 'number' }, { k: 'startDate', label: 'In use from', type: 'date', req: true }, { k: 'paidFrom', label: 'Paid from', type: 'select', options: journalOptions(), placeholder: 'Already on a bill' }], value: { lifeMonths: 36, startDate: today(), account: '1520' } });
    if (!v) return; tryAct(() => { if (v.paidFrom) { const j = st.find('journals', (x) => x.code === v.paidFrom); postMove(st, { date: v.startDate, journal: j, ref: `Purchase of ${v.name}`, lines: [{ account: v.account, debit: +v.cost, label: v.name }, { accountId: j.accountId, credit: +v.cost, label: v.name }], sourceType: 'asset' }); } st.insert('assets', { ...v, cost: +v.cost, lifeMonths: +v.lifeMonths, salvage: +v.salvage || 0, state: 'running', posted: [], openingDep: 0 }); }, 'Asset registered'); };
  return html`<${PageHead} title="Fixed assets" actions=${html`<button class="btn" onClick=${run}>Post last month's depreciation</button><button class="btn primary" onClick=${add}><${Icon} n="i-plus" /> New asset</button>`} />
    <${DataTable} rows=${rows} columns=${[{ k: 'name', label: 'Asset', m: 'title' }, { k: 'category', label: 'Category', m: 'sub' }, { k: 'startDate', label: 'In use from', fmt: 'date' }, { k: 'lifeMonths', label: 'Life (months)', align: 'r' }, { k: 'cost', label: 'Cost', align: 'r', fmt: 'money', sum: true }, { k: 'm', label: 'Monthly', align: 'r', val: (a) => op.assetBook(a).monthly, fmt: 'money', sum: true }, { k: 'acc', label: 'Accumulated', align: 'r', val: (a) => op.assetBook(a).accumulated, fmt: 'money', sum: true }, { k: 'nbv', label: 'Net book value', align: 'r', val: (a) => op.assetBook(a).nbv, fmt: 'money', sum: true, m: 'right' }]} />
    <p class="small muted" style="margin-top:10px">Straight-line depreciation for the books. Capital allowances for tax (wear and tear, investment deduction) are computed separately on the tax computation.</p>`;
}

// ---------- chart of accounts ----------
export function Accounts() {
  const st = S.store;
  const rows = st.all('accounts').slice().sort((a, b) => (a.code < b.code ? -1 : 1));
  const add = async (rec) => { const v = await editRecord({ title: rec ? `Edit ${rec.code}` : 'New account', fields: [{ k: 'code', label: 'Code', req: true }, { k: 'name', label: 'Name', req: true }, { k: 'type', label: 'Type', type: 'select', req: true, options: Object.entries(SECTIONS).map(([k, s]) => ({ value: k, label: `${s.label} (${s.group})` })) }], value: rec || { type: 'expense' }, validate: (v) => (st.find('accounts', (a) => a.code === v.code && a.id !== rec?.id) ? 'That code is taken' : '') });
    if (!v) return; if (rec) st.update('accounts', rec.id, v); else st.insert('accounts', v); toast('Account saved'); };
  return html`<${ListPage} title="Chart of accounts" rows=${rows} search=${(a) => `${a.code} ${a.name}`} onRow=${(a) => go(`accounting/reports/gl?account=${a.id}`)}
    filters=${['asset', 'liability', 'equity', 'income', 'expense'].map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1), fn: (a) => SECTIONS[a.type]?.group === g }))}
    actions=${html`<button class="btn primary" onClick=${() => add()}><${Icon} n="i-plus" /> New account</button>`}
    columns=${[{ k: 'code', label: 'Code', m: 'title', render: (a) => html`<span class="mono">${a.code}</span> <span class="only-m">${a.name}</span>` }, { k: 'name', label: 'Name', m: 'hide' }, { k: 'type', label: 'Type', val: (a) => SECTIONS[a.type]?.label, m: 'sub' }, { k: 'bal', label: 'Balance', align: 'r', m: 'right', val: (a) => accountBalance(st, a.code), fmt: 'money' }, { k: 'e', label: '', sort: false, render: (a) => html`<button class="btn ghost sm" onClick=${() => add(a)}>Edit</button>` }]} />`;
}
