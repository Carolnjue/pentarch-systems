// Sales (quotation → order → invoice) and Purchase (RFQ → order → receipt → bill), plus customers and vendors.
import { html, Icon, useState, useMemo, PageHead, Field, Select, Input, Textarea, StatusBar, Badge, DataTable, Bars, Tabs, Stat, go, toast, tryAct, confirmBox, editRecord, openModal, ModalHead, num, fdate, Demo, printDoc, downloadCSV } from '../shared/ui.js';
import { ListPage, exportXlsx } from './list.js';
import { S, company, pName, prod, userName, projName, today, cur, LinesEditor, printSalesDoc, StateBadge, partnerOptions, projectOptions, invBadge, STATE_LABEL } from './common.js';
import * as op from '../core/erp-ops.js';
import { isCrmDeal, LINK, COMPANY as STORY_CO } from '../core/story.js';
import { r2, sum, addDays, ym, monthLabel, MON, isKraPin } from '../core/util.js';
import { WHT_RATES } from '../core/kenya.js';

const soTotal = (s) => op.docTotals(s.lines).total;
const soStatus = (s) => {
  if (s.state !== 'sale') return s.state;
  const inv = op.invoiceableLines(S.store, s).length;
  const toDeliver = (s.pickingIds || []).some((id) => S.store.get('pickings', id)?.state === 'ready');
  return toDeliver ? 'to_deliver' : inv ? 'to_invoice' : 'done';
};
const SO_STATUS = { to_deliver: ['To deliver', 'amber'], to_invoice: ['To invoice', 'blue'], done: ['Fully invoiced', 'green'] };
const soBadge = (s) => { const k = soStatus(s); return SO_STATUS[k] ? html`<${Badge} tone=${SO_STATUS[k][1]}>${SO_STATUS[k][0]}<//>` : html`<${StateBadge} s=${k} />`; };

const xlsxOrders = (title, rows, partnerLabel) => exportXlsx(`${title.toLowerCase().replace(/\W+/g, '-')}.xlsx`, [{ name: title, title, subtitle: `${S.store.setting('company').name} · exported ${fdate(today())}`,
  columns: [{ header: 'Number', width: 12 }, { header: 'Date', width: 13, fmt: 'date' }, { header: partnerLabel, width: 34 }, { header: 'Currency', width: 9 }, { header: 'Untaxed', fmt: 'money', sum: true }, { header: 'Tax', fmt: 'money', sum: true }, { header: 'Total', fmt: 'money', sum: true }, { header: 'Tax %', fmt: 'pct' }, { header: 'Status', width: 16 }],
  rows: rows.map((s) => { const t = op.docTotals(s.lines); return [s.name, s.date, pName(s.partnerId), s.currency || 'KES', t.untaxed, t.tax, { f: 'E{r}+F{r}' }, { f: 'IF(E{r}=0,0,F{r}/E{r})' }, STATE_LABEL[s.state] || s.state]; }), total: 'Total' }]);

// ---------- quotations and orders ----------
const soCols = (withStatus) => [
  { k: 'name', label: 'Number', m: 'title', render: (s) => html`<span class="mono">${s.name}</span>` },
  { k: 'date', label: 'Date', fmt: 'date', m: 'meta' },
  { k: 'partner', label: 'Customer', val: (s) => pName(s.partnerId), m: 'sub' },
  { k: 'user', label: 'Salesperson', val: (s) => userName(s.salespersonId) },
  { k: 'job', label: 'Job', val: (s) => projName(s.projectId) },
  { k: 'total', label: 'Total', align: 'r', val: soTotal, render: (s) => cur(s.currency, soTotal(s)), m: 'right' },
  { k: 'state', label: 'Status', val: (s) => soStatus(s), render: soBadge, m: 'sub' },
];
export function Quotations() {
  const rows = S.store.where('saleOrders', (s) => ['draft', 'sent', 'cancel'].includes(s.state)).slice().reverse();
  return html`<${ListPage} title="Quotations" rows=${rows} columns=${soCols()} search=${(s) => `${s.name} ${pName(s.partnerId)}`} onRow=${(s) => go(`sales/quotations/${s.id}`)}
    filters=${[{ value: 'draft', label: 'Draft', fn: (s) => s.state === 'draft' }, { value: 'sent', label: 'Sent', fn: (s) => s.state === 'sent' }, { value: 'cancel', label: 'Cancelled', fn: (s) => s.state === 'cancel' }]}
    actions=${html`<button class="btn primary" onClick=${() => go('sales/quotations/new')}><${Icon} n="i-plus" /> New quotation</button>`} xlsx=${(r) => xlsxOrders('Quotations', r, 'Customer')} />`;
}
export function Orders() {
  const rows = S.store.where('saleOrders', (s) => s.state === 'sale').slice().reverse();
  return html`<${ListPage} title="Sales orders" rows=${rows} columns=${soCols()} search=${(s) => `${s.name} ${pName(s.partnerId)} ${projName(s.projectId)}`} onRow=${(s) => go(`sales/orders/${s.id}`)}
    filters=${[{ value: 'td', label: 'To deliver', fn: (s) => soStatus(s) === 'to_deliver' }, { value: 'ti', label: 'To invoice', fn: (s) => soStatus(s) === 'to_invoice' }, { value: 'done', label: 'Fully invoiced', fn: (s) => soStatus(s) === 'done' }]}
    xlsx=${(r) => xlsxOrders('Sales orders', r, 'Customer')} />`;
}
export function ToInvoice() {
  const rows = S.store.where('saleOrders', (s) => s.state === 'sale' && op.invoiceableLines(S.store, s).length).slice().reverse();
  const invoiceAll = () => { let n = 0; for (const s of rows) { if (tryAct(() => { const i = op.createInvoiceFromSO(S.store, s.id, today()); op.postInvoice(S.store, i.id); })) n++; } toast(`${n} invoice${n === 1 ? '' : 's'} created and posted`); };
  return html`<${ListPage} title="Orders to invoice" rows=${rows} columns=${soCols()} onRow=${(s) => go(`sales/orders/${s.id}`)} search=${(s) => `${s.name} ${pName(s.partnerId)}`} empty="Every delivered order has been invoiced."
    actions=${rows.length > 0 && html`<button class="btn primary" onClick=${invoiceAll}><${Icon} n="i-files" /> Invoice all (${rows.length})</button>`} />`;
}

function useDoc(table, id, blank) {
  const existing = id !== 'new' ? S.store.get(table, id) : null;
  const [doc, setDoc] = useState(() => (existing ? JSON.parse(JSON.stringify(existing)) : blank()));
  const [ver, setVer] = useState(S.store.version);
  if (existing && S.store.version !== ver) { setVer(S.store.version); setDoc(JSON.parse(JSON.stringify(existing))); }
  return [existing, doc, setDoc];
}
const smart = (icon, label, n, href) => html`<a class="smart" href=${href}><${Icon} n=${icon} /><span><b>${n}</b> ${label}</span></a>`;

export function SaleForm({ id, screen }) {
  const store = S.store;
  const [rec, doc, setDoc] = useDoc('saleOrders', id, () => ({ name: 'New', partnerId: '', date: today(), validUntil: addDays(today(), 30), state: 'draft', currency: 'KES', warehouseId: store.all('warehouses')[0].id, salespersonId: store.all('users')[0].id, projectId: null, lines: [], notes: 'Prices include delivery within Nairobi. Quotation valid for 30 days.' }));
  if (id !== 'new' && !rec) return html`<p>Order not found.</p>`;
  const editable = ['draft', 'sent'].includes(doc.state);
  const set = (k, v) => setDoc({ ...doc, [k]: v });
  const save = () => {
    if (!doc.partnerId) return toast('Choose a customer', 'err');
    if (!doc.lines.length) return toast('Add at least one product line', 'err');
    if (rec) { const { creditRequest, creditApproved, creditDeclined, ...rest } = doc; store.update('saleOrders', rec.id, { ...rest, partnerId: +doc.partnerId }); toast('Saved'); return rec; }
    const n = store.insert('saleOrders', { ...doc, partnerId: +doc.partnerId, name: store.seq('Q', 5) }); toast(`Quotation ${n.name} created`); go(`sales/quotations/${n.id}`); return n;
  };
  const act = (fn, msg) => { const r = save(); if (!r) return; tryAct(() => fn(r), msg); };
  const send = () => act((r) => store.update('saleOrders', r.id, { state: 'sent', sentAt: today() }), `Quotation emailed to ${pName(doc.partnerId)} (demo)`);
  const confirm = () => { const r = save(); if (!r) return; try { op.confirmSale(store, r.id, today()); toast('Order confirmed. A delivery was created for stocked items.'); store.log('action', { message: `Confirmed ${store.get('saleOrders', r.id).name}` }); go(`sales/orders/${r.id}`); } catch (e) { if (e.credit) creditDialog(r.id, e.credit); else toast(e.message, 'err'); } };
  const invoice = () => tryAct(() => { const i = op.createInvoiceFromSO(store, rec.id, today()); go(`accounting/invoices/${i.id}`); }, 'Draft invoice created');
  const cancel = async () => { if (await confirmBox('Cancel this quotation?', 'It stays on file as cancelled.', 'Cancel quotation', true)) store.update('saleOrders', rec.id, { state: 'cancel' }); };
  const pickings = (doc.pickingIds || []).map((x) => store.get('pickings', x)).filter(Boolean);
  const invs = store.where('invoices', (i) => i.saleOrderId === rec?.id);
  const p = store.get('partners', +doc.partnerId);
  return html`<${PageHead} crumbs=${[{ label: doc.state === 'sale' ? 'Sales orders' : 'Quotations', href: `#/sales/${doc.state === 'sale' ? 'orders' : 'quotations'}` }]} title=${doc.name}
    actions=${html`${editable && html`<button class="btn" onClick=${save}>Save</button><button class="btn" onClick=${send}><${Icon} n="i-send" /> Send by email</button><button class="btn primary" onClick=${confirm}><${Icon} n="i-check" /> Confirm order</button>`}
      ${doc.state === 'sale' && op.invoiceableLines(store, rec).length > 0 && html`<button class="btn primary" onClick=${invoice}><${Icon} n="i-file-plus" /> Create invoice</button>`}
      ${rec && html`<button class="btn" onClick=${() => printSalesDoc(rec, 'quote')}><${Icon} n="i-printer" /> Print</button><button class="btn ghost" onClick=${() => { const n = tryAct(() => store.insert('saleOrders', { ...JSON.parse(JSON.stringify(rec)), id: undefined, name: store.seq('Q', 5), state: 'draft', date: today(), validUntil: addDays(today(), 30), pickingIds: [], invoiceIds: [], creditApproved: null, lines: rec.lines.map((l) => ({ ...l, delivered: undefined, invoiced: undefined })) }), 'Duplicated as a new quotation'); if (n) go(`sales/quotations/${n.id}`); }}><${Icon} n="i-copy" /> Duplicate</button>`}
      ${rec && editable && html`<button class="btn ghost" onClick=${cancel}>Cancel</button>`}`}>
    <div class="row"><${StatusBar} steps=${[{ k: 'draft', label: 'Quotation' }, { k: 'sent', label: 'Quotation sent' }, { k: 'sale', label: 'Sales order' }]} current=${doc.state === 'cancel' ? '' : doc.state} />${doc.state === 'cancel' && html`<${Badge} tone="red">Cancelled<//>`}<span class="grow"></span>
      ${pickings.length > 0 && smart('i-truck', pickings.length === 1 ? 'Delivery' : 'Deliveries', pickings.length, `#/inventory/transfers/${pickings[0].id}`)}
      ${invs.length > 0 && smart('i-file-text', invs.length === 1 ? 'Invoice' : 'Invoices', invs.length, `#/accounting/invoices/${invs[0].id}`)}
      ${doc.leadId && smart('i-handshake', 'Opportunity', 1, `#/crm/leads/${doc.leadId}`)}${rec && company().pin === STORY_CO.pin && isCrmDeal(rec, today(), store) && smart('i-kanban', 'Deal in Pentarch CRM', 1, LINK.crmDealForOrder(rec.name))}</div><//>
  ${rec?.crm && html`<div class="note" style="margin-bottom:12px"><${Icon} n="i-kanban" /><span>From the deal <b>${rec.crm.title}</b>, won by ${rec.crm.owner} in Pentarch CRM${rec.crm.quote ? ` (quote ${rec.crm.quote})` : ''}. ${editable ? 'Check the prices and confirm the order; the invoice follows from the order.' : ''}${p && !p.pin ? html` <b>Add the customer's KRA PIN before invoicing: eTIMS invoices to a business carry the buyer's PIN.</b>` : ''} <a href=${`../crm/index.html#/deals/${rec.crm.dealId}`}>Open the deal</a></span></div>`}
  ${rec?.creditRequest && editable && html`<div class="note warn" style="margin-bottom:12px"><${Icon} n="i-hourglass" /><span>Waiting for credit approval, asked by ${rec.creditRequest.by} on ${fdate(rec.creditRequest.at)}. ${rec.creditRequest.reason}. Accounts approve it under Accounting › Credit approvals.</span></div>`}
  ${rec?.creditDeclined && editable && !rec.creditRequest && html`<div class="note err" style="margin-bottom:12px"><${Icon} n="i-circle-x" /><span>Credit declined by ${rec.creditDeclined.by}${rec.creditDeclined.note ? `: ${rec.creditDeclined.note}` : ''}. Take a deposit or reduce the order.</span></div>`}
  <div class="panel"><div class="panel-b"><div class="grid-form" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
    <${Field} label="Customer" req><${Select} value=${doc.partnerId} onChange=${(v) => { const pp = store.get('partners', +v); setDoc({ ...doc, partnerId: +v, currency: pp?.currency || 'KES' }); }} options=${partnerOptions('customer')} placeholder="Choose a customer" disabled=${!editable} /><//>
    <${Field} label="Quotation date"><${Input} type="date" value=${doc.date} onInput=${(v) => set('date', v)} disabled=${!editable} /><//>
    <${Field} label="Valid until"><${Input} type="date" value=${doc.validUntil} onInput=${(v) => set('validUntil', v)} disabled=${!editable} /><//>
    <${Field} label="Currency"><${Select} value=${doc.currency} onChange=${(v) => set('currency', v)} options=${store.setting('currencies')} disabled=${!editable} /><//>
    <${Field} label="Salesperson"><${Select} value=${doc.salespersonId} onChange=${(v) => set('salespersonId', +v)} options=${store.all('users').map((u) => ({ value: u.id, label: u.name }))} disabled=${!editable} /><//>
    <${Field} label="Deliver from"><${Select} value=${doc.warehouseId} onChange=${(v) => set('warehouseId', +v)} options=${store.all('warehouses').map((w) => ({ value: w.id, label: w.name }))} disabled=${!editable} /><//>
    <${Field} label="Job (for job costing)"><${Select} value=${doc.projectId || ''} onChange=${(v) => set('projectId', v ? +v : null)} options=${projectOptions()} placeholder="Not linked to a job" disabled=${!editable} /><//>
    ${p && html`<${Field} label="Customer details"><div class="small muted">${p.pin ? `PIN ${p.pin}` : 'No KRA PIN'} · ${p.phone || ''} · ${p.paymentTermDays} days${p.withholdingAgent ? ' · withholding VAT agent' : ''}</div>${(() => { const cc = op.creditCheck(store, { ...doc, partnerId: p.id }, today()); return html`<div class=${'small ' + (cc.blocked ? 'neg' : 'muted')}>${cc.limit ? `Credit limit ${num(cc.limit, 0)} · open ${num(cc.open, 0)} · after this order ${num(cc.after, 0)}` : `No credit limit · open ${num(cc.open, 0)}`}${cc.overdue ? ` · ${num(cc.overdue, 0)} over 30 days late` : ''}</div>`; })()}<//>`}
  </div></div></div>
  <div style="margin-top:14px"><${LinesEditor} lines=${doc.lines} onChange=${(l) => set('lines', l)} kind="sale" readOnly=${!editable} currency=${doc.currency} /></div>
  <div class="panel" style="margin-top:14px"><div class="panel-b"><${Field} label="Terms and notes"><${Textarea} value=${doc.notes} onInput=${(v) => set('notes', v)} rows="2" disabled=${!editable} /><//></div></div>`;
}

function creditDialog(soId, cc) {
  const me = S.store.get('users', S.store.setting('currentUser'));
  const canApprove = ['admin', 'accountant'].includes(me?.access);
  openModal((close) => html`<${ModalHead} title="Credit check" sub="The order is above what this customer may owe" close=${close} />
    <div class="modal-body"><div class="note warn" style="margin-bottom:12px"><${Icon} n="i-triangle-alert" /><span>${cc.reason}.</span></div>
      <dl class="kv"><dt>Credit limit</dt><dd class="num">${cc.limit ? num(cc.limit) : 'None set'}</dd><dt>Open balance</dt><dd class="num">${num(cc.open)}</dd><dt>More than 30 days overdue</dt><dd class=${'num ' + (cc.overdue ? 'neg' : '')}>${num(cc.overdue)}</dd><dt>This order (incl. VAT)</dt><dd class="num">${num(cc.order)}</dd><dt>Balance after the order</dt><dd class="num"><b>${num(cc.after)}</b></dd></dl>
      <p class="small muted" style="margin-top:10px">${canApprove ? 'You can approve the order. Your approval is written to the audit log.' : 'Send it to accounts for approval, or take a deposit first. Accounts see it under Accounting › Credit approvals.'}</p></div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Back</button>${!canApprove && html`<button class="btn primary" onClick=${() => { if (tryAct(() => op.requestCreditApproval(S.store, soId, me?.name || '', today()), 'Sent to accounts for credit approval') !== null) close(); }}><${Icon} n="i-send" /> Ask accounts to approve</button>`}${canApprove && html`<button class="btn primary" onClick=${() => { if (tryAct(() => op.confirmSale(S.store, soId, today(), { override: true, by: me.name }), `Order confirmed on credit approval by ${me.name}`) !== null) { S.store.log('action', { message: `Approved credit above limit for ${S.store.get('saleOrders', soId).name}: ${cc.reason}`, table: 'saleOrders', recId: soId }); close(); go(`sales/orders/${soId}`); } }}>Approve and confirm</button>`}</div>`);
}

// ---------- CSV import (contacts and products) ----------
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter((r) => r.some((c) => c.trim())); if (!clean.length) return [];
  const head = clean[0].map((h) => h.replace(/^\ufeff/, '').trim().toLowerCase());
  return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
const TEMPLATES = { contacts: ['name,kra pin,phone,email,location,payment terms,credit limit', 'Kitengela Farm Supplies Ltd,P051234567A,0700 000 456,orders@example.co.ke,Kitengela,30,500000', 'Achieng Hardware,,0700 000 333,,Kisumu,14,'], products: ['sku,name,type,unit,sales price,purchase price,vat,category,costing', 'PNT-GL04,Gloss enamel 4 L,product,tin,2950,1950,VAT16,Paint,average', 'SRV-SURV,Site survey,service,visit,6500,0,VAT16,Services,'] };
export function importCsv(kind, role) {
  openModal((close) => html`<${ImportForm} kind=${kind} role=${role} close=${close} />`, { size: 'lg' });
}
function ImportForm({ kind, role, close }) {
  const st = S.store; const [rows, setRows] = useState(null); const [name, setName] = useState('');
  const read = (f) => { if (!f) return; setName(f.name); const r = new FileReader(); r.onload = () => setRows(parseCsv(String(r.result))); r.readAsText(f); };
  const check = (x) => {
    if (kind === 'contacts') { if (!x.name) return 'Name missing'; if (x['kra pin'] && !isKraPin(x['kra pin'])) return 'KRA PIN format'; if (st.find('partners', (p) => p.name.toLowerCase() === x.name.toLowerCase())) return 'Already exists, skipped'; return ''; }
    if (!x.sku || !x.name) return 'SKU and name required'; if (st.find('products', (p) => p.sku.toLowerCase() === x.sku.toLowerCase())) return 'SKU exists, skipped'; if (x['sales price'] && isNaN(+x['sales price'])) return 'Price is not a number'; if (x.vat && !['VAT16', 'EX', 'ZR'].includes(x.vat.toUpperCase())) return 'VAT must be VAT16, EX or ZR'; return '';
  };
  const good = rows ? rows.filter((x) => !check(x)) : [];
  const run = () => tryAct(() => st.tx(() => { for (const x of good) {
    if (kind === 'contacts') st.insert('partners', { name: x.name, pin: (x['kra pin'] || '').toUpperCase(), phone: x.phone, email: x.email, city: x.location, paymentTermDays: +x['payment terms'] || 30, creditLimit: +x['credit limit'] || 0, currency: 'KES', customer: role === 'customer', supplier: role !== 'customer' });
    else { const t = ['product', 'service', 'consu'].includes((x.type || '').toLowerCase()) ? x.type.toLowerCase() : 'product'; st.insert('products', { sku: x.sku.toUpperCase(), name: x.name, type: t, uom: x.unit || 'pc', salePrice: +x['sales price'] || 0, purchasePrice: +x['purchase price'] || 0, cost: +x['purchase price'] || 0, saleTax: (x.vat || 'VAT16').toUpperCase(), purchaseTax: 'PVAT16', categ: x.category || 'Imported', costMethod: (x.costing || '').toLowerCase() === 'average' ? 'average' : 'fifo', incomeAccount: t === 'service' ? '4010' : '4000', expenseAccount: '5000', active: true }); }
  } close(true); }), `${good.length} ${kind === 'contacts' ? (role === 'customer' ? 'customers' : 'vendors') : 'products'} imported`);
  const tpl = () => downloadCSV(`${kind}-import-template.csv`, TEMPLATES[kind][0].split(','), TEMPLATES[kind].slice(1).map((l) => l.split(',')));
  return html`<${ModalHead} title=${`Import ${kind === 'contacts' ? (role === 'customer' ? 'customers' : 'vendors') : 'products'} from CSV`} sub="Excel: File › Save as › CSV (comma delimited)" close=${close} />
    <div class="modal-body"><div class="row" style="margin-bottom:12px"><label class="btn"><${Icon} n="i-upload" /> Choose CSV file<input type="file" accept=".csv,text/csv" style="display:none" onChange=${(e) => read(e.target.files[0])} /></label><button class="btn ghost" onClick=${tpl}><${Icon} n="i-download" /> Download template</button><span class="small muted">${name}</span></div>
      <p class="small muted">Columns: ${TEMPLATES[kind][0].split(',').join(', ')}. Existing ${kind === 'contacts' ? 'names' : 'SKUs'} are skipped, so importing twice is safe.</p>
      ${rows && html`<${DataTable} rows=${rows.map((x, i) => ({ ...x, id: i }))} sortable=${false} columns=${[{ k: kind === 'contacts' ? 'name' : 'sku', label: kind === 'contacts' ? 'Name' : 'SKU', m: 'title' }, ...(kind === 'products' ? [{ k: 'name', label: 'Name', m: 'sub' }, { k: 'sales price', label: 'Price', align: 'r' }] : [{ k: 'kra pin', label: 'KRA PIN', m: 'sub' }, { k: 'phone', label: 'Phone' }]), { k: 'st', label: 'Check', m: 'right', render: (x) => (check(x) ? html`<${Badge} tone="amber">${check(x)}<//>` : html`<${Badge} tone="green">Ready<//>`) }]} />`}</div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" disabled=${!good.length} onClick=${run}>Import ${good.length || ''}</button></div>`;
}

// ---------- customers and vendors ----------
const partnerFields = (kind) => [
  { k: 'name', label: 'Name', req: true, span: 2 }, { k: 'pin', label: 'KRA PIN', ph: 'P051234567A' }, { k: 'phone', label: 'Phone', ph: '0700 000 000' }, { k: 'email', label: 'Email' }, { k: 'city', label: 'Location' },
  { k: 'paymentTermDays', label: 'Payment terms (days)', type: 'number' }, ...(kind === 'customer' ? [{ k: 'creditLimit', label: 'Credit limit (KES)', type: 'number', hint: 'Orders above it need approval. 0 = no limit' }] : []), { k: 'currency', label: 'Currency', type: 'select', options: ['KES', 'USD', 'UGX'], placeholder: null },
  ...(kind === 'customer' ? [{ k: 'withholdingAgent', label: 'Withholding VAT agent', type: 'check', text: 'Customer withholds 2% VAT when paying' }] : [{ k: 'whtCode', label: 'Withholding tax on payments', type: 'select', options: WHT_RATES.map((w) => ({ value: w.code, label: `${w.name} (${w.rate * 100}%)` })) }]),
];
export async function editPartner(kind, rec) {
  const v = await editRecord({ title: rec ? `Edit ${rec.name}` : kind === 'customer' ? 'New customer' : 'New vendor', fields: partnerFields(kind), value: rec || { paymentTermDays: 30, currency: 'KES' }, validate: (v) => (v.pin && !isKraPin(v.pin) ? 'KRA PIN should look like P051234567A' : '') });
  if (!v) return;
  if (rec) S.store.update('partners', rec.id, v); else { const n = S.store.insert('partners', { ...v, customer: kind === 'customer', supplier: kind !== 'customer', pin: (v.pin || '').toUpperCase() }); toast(`${n.name} added`); }
}
const partnerCols = (kind) => [
  { k: 'name', label: 'Name', m: 'title' }, { k: 'pin', label: 'KRA PIN', m: 'sub', render: (p) => html`<span class="mono">${p.pin || '—'}</span>` }, { k: 'phone', label: 'Phone', m: 'sub' }, { k: 'city', label: 'Location' },
  { k: 'terms', label: 'Terms', val: (p) => `${p.paymentTermDays} days` },
  { k: 'bal', label: kind === 'customer' ? 'Owes us (KES)' : 'We owe (KES)', align: 'r', m: 'right', val: (p) => sum(S.store.where('invoices', (i) => i.partnerId === p.id && i.state === 'posted' && (kind === 'customer' ? i.type.startsWith('out') : i.type.startsWith('in'))), (i) => op.invoiceResidual(i) * (i.rate || 1) * (i.type.endsWith('refund') ? -1 : 1)), fmt: 'money' },
];
export function Customers() {
  const rows = S.store.where('partners', (p) => p.customer);
  return html`<${ListPage} title="Customers" rows=${rows} columns=${partnerCols('customer')} search=${(p) => `${p.name} ${p.pin} ${p.phone}`} onRow=${(p) => go(`sales/customers/${p.id}`)}
    filters=${[{ value: 'owe', label: 'With a balance', fn: (p) => partnerCols('customer')[5].val(p) > 0 }, { value: 'fx', label: 'Foreign currency', fn: (p) => p.currency !== 'KES' }]}
    actions=${html`<button class="btn primary" onClick=${() => editPartner('customer')}><${Icon} n="i-plus" /> New customer</button><button class="btn" onClick=${() => importCsv('contacts', 'customer')}><${Icon} n="i-upload" /> Import</button>`} />`;
}
export function Vendors() {
  const rows = S.store.where('partners', (p) => p.supplier);
  return html`<${ListPage} title="Vendors" rows=${rows} columns=${partnerCols('supplier')} search=${(p) => `${p.name} ${p.pin} ${p.phone}`} onRow=${(p) => go(`purchase/vendors/${p.id}`)}
    actions=${html`<button class="btn primary" onClick=${() => editPartner('supplier')}><${Icon} n="i-plus" /> New vendor</button><button class="btn" onClick=${() => importCsv('contacts', 'supplier')}><${Icon} n="i-upload" /> Import</button>`} />`;
}
export function PartnerForm({ id, app }) {
  const p = S.store.get('partners', id); if (!p) return html`<p>Not found.</p>`;
  const kind = p.customer ? 'customer' : 'supplier';
  const invs = S.store.where('invoices', (i) => i.partnerId === p.id && i.state !== 'cancelled').slice().reverse();
  const orders = S.store.where(kind === 'customer' ? 'saleOrders' : 'purchaseOrders', (o) => o.partnerId === p.id);
  const open = invs.filter((i) => i.state === 'posted' && op.invoiceResidual(i) > 0);
  const owed = sum(open, (i) => op.invoiceResidual(i) * (i.rate || 1) * (i.type.endsWith('refund') ? -1 : 1));
  const overdue = sum(open.filter((i) => i.dueDate < today()), (i) => op.invoiceResidual(i) * (i.rate || 1));
  const billed = sum(invs.filter((i) => i.state === 'posted' && !i.type.endsWith('refund')), (i) => i.totalKES || 0);
  const del = async () => { if (invs.length || orders.length) return toast('This contact has documents, so it can only be archived', 'err'); if (await confirmBox('Delete contact?', p.name, 'Delete', true)) { S.store.remove('partners', p.id); go(app === 'sales' ? 'sales/customers' : 'purchase/vendors'); } };
  const statement = () => { const c = S.store.setting('company'); let run = 0; const rows = invs.filter((i) => i.state === 'posted').slice().reverse().map((i) => { const amt = r2((i.totalKES || 0) * (i.type.endsWith('refund') ? -1 : 1)); const paid = r2(op.invoicePaid(i) * (i.rate || 1) * (i.type.endsWith('refund') ? -1 : 1)); run = r2(run + amt - paid); return `<tr><td>${fdate(i.date)}</td><td>${i.name}</td><td>${fdate(i.dueDate)}</td><td class="r">${num(amt)}</td><td class="r">${num(paid)}</td><td class="r">${num(run)}</td></tr>`; }).join('');
    printDoc(`Statement ${p.name}`, `<div class="doc-head"><div><b style="font-size:17px">${c.name}</b><br>${c.address}<br>${c.phone}<br>KRA PIN ${c.pin}</div><div><h1>Statement of account</h1><div class="doc-meta"><span>Customer</span><b>${p.name}</b><span>As at</span><b>${fdate(today())}</b><span>Balance</span><b>KES ${num(owed)}</b></div></div></div><table><thead><tr><th>Date</th><th>Document</th><th>Due</th><th class="r">Amount</th><th class="r">Paid</th><th class="r">Balance</th></tr></thead><tbody>${rows}</tbody></table><p style="margin-top:14px">Overdue: KES ${num(overdue)}. Pay by M-Pesa Paybill ${c.paybill}.</p>`); };
  return html`<${PageHead} crumbs=${[{ label: kind === 'customer' ? 'Customers' : 'Vendors', href: app === 'sales' ? '#/sales/customers' : '#/purchase/vendors' }]} title=${p.name}
    actions=${html`<button class="btn" onClick=${statement}><${Icon} n="i-printer" /> Statement</button><button class="btn" onClick=${() => editPartner(kind, p)}><${Icon} n="i-pencil" /> Edit</button><button class="btn" onClick=${() => S.store.update('partners', p.id, { active: p.active === false })}>${p.active === false ? 'Restore' : 'Archive'}</button><button class="btn ghost" onClick=${del}>Delete</button>`} />
    <div class="stats"><${Stat} label="Total invoiced" value=${num(billed, 0)} sub="KES, all time" /><${Stat} label="Open balance" value=${num(owed, 0)} sub=${`${open.length} open documents`} tone=${owed > 0 ? 'warn' : ''} /><${Stat} label="Overdue" value=${num(overdue, 0)} tone=${overdue > 0 ? 'err' : 'ok'} /><${Stat} label="Orders" value=${orders.length} /></div>
    <div class="cols-2-1"><div><h2 style="margin-bottom:8px">Invoices and bills</h2><${DataTable} rows=${invs} onRow=${(i) => go(`accounting/${i.type.startsWith('out') ? 'invoices' : 'bills'}/${i.id}`)} columns=${[{ k: 'name', label: 'Number', m: 'title' }, { k: 'date', label: 'Date', fmt: 'date', m: 'sub' }, { k: 'dueDate', label: 'Due', fmt: 'date' }, { k: 't', label: 'Total', align: 'r', m: 'right', render: (i) => cur(i.currency, op.docTotals(i.lines).total), val: (i) => op.docTotals(i.lines).total }, { k: 'res', label: 'Open', align: 'r', render: (i) => cur(i.currency, op.invoiceResidual(i)), val: (i) => op.invoiceResidual(i) }, { k: 's', label: 'Status', render: invBadge, m: 'sub' }]} /></div>
      <div class="panel"><div class="panel-h"><h3>Details</h3></div><div class="panel-b"><dl class="kv"><dt>KRA PIN</dt><dd class="mono">${p.pin || '—'}</dd><dt>Phone</dt><dd>${p.phone || '—'}</dd><dt>Email</dt><dd>${p.email || '—'}</dd><dt>Location</dt><dd>${p.city || '—'}</dd><dt>Terms</dt><dd>${p.paymentTermDays} days</dd><dt>Currency</dt><dd>${p.currency}</dd>
        ${p.withholdingAgent && html`<dt>Withholding</dt><dd>Withholds 2% VAT</dd>`}${p.whtCode && html`<dt>Withholding</dt><dd>${WHT_RATES.find((w) => w.code === p.whtCode)?.name} (${WHT_RATES.find((w) => w.code === p.whtCode)?.rate * 100}%)</dd>`}</dl></div></div></div>`;
}

// ---------- analysis ----------
function monthly(rows, dateOf, valOf, n = 12) {
  const end = today().slice(0, 7); const out = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(end + '-15'); d.setMonth(d.getMonth() - i); const k = d.toISOString().slice(0, 7); out.push({ k, label: MON[+k.slice(5) - 1], v: sum(rows.filter((r) => dateOf(r).slice(0, 7) === k), valOf) }); }
  return out;
}
const top = (rows, keyOf, valOf, n = 8) => { const m = new Map(); for (const r of rows) m.set(keyOf(r), (m.get(keyOf(r)) || 0) + valOf(r)); return [...m.entries()].map(([k, v]) => ({ id: k, k, v: r2(v) })).sort((a, b) => b.v - a.v).slice(0, n); };
function productMargins() {
  const st = S.store; const m = new Map();
  for (const mv of st.all('moves')) { if (mv.state !== 'posted') continue; for (const l of mv.lines) { if (!l.productId) continue; const a = st.get('accounts', l.accountId); if (!a) continue; const p = st.get('products', l.productId); if (!p || p.type !== 'product') continue; const r = m.get(p.id) || { id: p.id, n: p.name, rev: 0, cogs: 0 };
    if (a.type === 'income') r.rev = r2(r.rev + l.credit - l.debit); else if (a.code === '5000') r.cogs = r2(r.cogs + l.debit - l.credit); m.set(p.id, r); } }
  return [...m.values()].filter((r) => r.rev > 0).map((r) => ({ ...r, pct: ((r.rev - r.cogs) / r.rev) * 100 })).sort((a, b) => b.rev - a.rev).slice(0, 15);
}
export function SalesAnalysis() {
  const invs = S.store.where('invoices', (i) => i.state === 'posted' && i.type.startsWith('out'));
  const sign = (i) => (i.type.endsWith('refund') ? -1 : 1);
  const untaxedKES = (i) => r2(op.docTotals(i.lines).untaxed * (i.rate || 1)) * sign(i);
  const data = monthly(invs, (i) => i.date, untaxedKES);
  const lines = invs.flatMap((i) => i.lines.map((l) => ({ ...l, kes: r2(op.lineCalc(l).sub * (i.rate || 1)) * sign(i), user: S.store.get('saleOrders', i.saleOrderId)?.salespersonId })));
  const ytd = sum(data, (d) => d.v);
  const orders = S.store.where('saleOrders', (s) => s.state === 'sale');
  const quotes = S.store.where('saleOrders', (s) => s.date >= addDays(today(), -90));
  const conv = quotes.length ? (quotes.filter((s) => s.state === 'sale').length / quotes.length) * 100 : 0;
  return html`<${PageHead} title="Sales analysis" />
    <div class="stats"><${Stat} label="Invoiced, last 12 months" value=${num(ytd, 0)} sub="KES excluding VAT" /><${Stat} label="Average order" value=${num(orders.length ? sum(orders, (s) => op.docTotals(s.lines).untaxed * op.rateOn(S.store, s.currency, s.date)) / orders.length : 0, 0)} sub="KES excluding VAT" /><${Stat} label="Quote conversion, 90 days" value=${conv.toFixed(0) + '%'} /><${Stat} label="Open quotations" value=${S.store.where('saleOrders', (s) => ['draft', 'sent'].includes(s.state)).length} /></div>
    <div class="panel"><div class="panel-h"><h3>Invoiced sales by month (KES, excl. VAT)</h3></div><div class="panel-b"><${Bars} data=${data} height=${170} /></div></div>
    <div class="cols" style="margin-top:16px">
      <div><h3 style="margin-bottom:8px">Top customers</h3><${DataTable} rows=${top(invs, (i) => i.partnerId, untaxedKES)} columns=${[{ k: 'k', label: 'Customer', render: (r) => pName(r.k), m: 'title' }, { k: 'v', label: 'KES', align: 'r', fmt: 'money', m: 'right' }]} /></div>
      <div><h3 style="margin-bottom:8px">Top products and services</h3><${DataTable} rows=${top(lines, (l) => l.desc, (l) => l.kes)} columns=${[{ k: 'k', label: 'Product', m: 'title' }, { k: 'v', label: 'KES', align: 'r', fmt: 'money', m: 'right' }]} /></div>
      <div><h3 style="margin-bottom:8px">Margin by product</h3><${DataTable} rows=${productMargins()} columns=${[{ k: 'n', label: 'Product', m: 'title' }, { k: 'rev', label: 'Sales', align: 'r', fmt: 'money' }, { k: 'cogs', label: 'Cost', align: 'r', fmt: 'money' }, { k: 'pct', label: 'Margin', align: 'r', m: 'right', render: (r) => html`<span class=${r.pct < 20 ? 'neg' : ''}>${r.pct.toFixed(1)}%</span>` }]} /></div>
      <div><h3 style="margin-bottom:8px">By salesperson</h3><${DataTable} rows=${top(lines, (l) => l.user || 0, (l) => l.kes)} columns=${[{ k: 'k', label: 'Salesperson', render: (r) => (r.k ? S.store.get('users', r.k)?.name : 'No order'), m: 'title' }, { k: 'v', label: 'KES', align: 'r', fmt: 'money', m: 'right' }]} /></div>
    </div>`;
}

// ---------- purchase ----------
const poStatus = (p) => {
  if (p.state !== 'purchase') return p.state;
  const toRecv = (p.pickingIds || []).some((id) => S.store.get('pickings', id)?.state === 'ready');
  return toRecv ? 'to_receive' : op.billableLines(S.store, p).length ? 'to_bill' : 'done';
};
const PO_STATUS = { to_receive: ['To receive', 'amber'], to_bill: ['To bill', 'blue'], done: ['Fully billed', 'green'] };
const poBadge = (p) => { const k = poStatus(p); return PO_STATUS[k] ? html`<${Badge} tone=${PO_STATUS[k][1]}>${PO_STATUS[k][0]}<//>` : html`<${StateBadge} s=${k} />`; };
const poCols = [
  { k: 'name', label: 'Number', m: 'title', render: (s) => html`<span class="mono">${s.name}</span>` }, { k: 'date', label: 'Date', fmt: 'date', m: 'meta' },
  { k: 'partner', label: 'Vendor', val: (s) => pName(s.partnerId), m: 'sub' }, { k: 'origin', label: 'Source', val: (s) => s.origin || '' },
  { k: 'total', label: 'Total', align: 'r', val: soTotal, render: (s) => cur(s.currency, soTotal(s)), m: 'right' }, { k: 'state', label: 'Status', val: poStatus, render: poBadge, m: 'sub' },
];
export function Rfqs() {
  const rows = S.store.where('purchaseOrders', (p) => ['rfq', 'sent', 'cancel'].includes(p.state)).slice().reverse();
  return html`<${ListPage} title="Requests for quotation" rows=${rows} columns=${poCols} search=${(s) => `${s.name} ${pName(s.partnerId)}`} onRow=${(s) => go(`purchase/rfqs/${s.id}`)}
    actions=${html`<button class="btn primary" onClick=${() => go('purchase/rfqs/new')}><${Icon} n="i-plus" /> New RFQ</button>`} xlsx=${(r) => xlsxOrders('RFQs', r, 'Vendor')} />`;
}
export function PurchaseOrders() {
  const rows = S.store.where('purchaseOrders', (p) => p.state === 'purchase').slice().reverse();
  return html`<${ListPage} title="Purchase orders" rows=${rows} columns=${poCols} search=${(s) => `${s.name} ${pName(s.partnerId)} ${s.origin || ''}`} onRow=${(s) => go(`purchase/orders/${s.id}`)}
    filters=${[{ value: 'r', label: 'To receive', fn: (p) => poStatus(p) === 'to_receive' }, { value: 'b', label: 'To bill', fn: (p) => poStatus(p) === 'to_bill' }, { value: 'd', label: 'Fully billed', fn: (p) => poStatus(p) === 'done' }]} xlsx=${(r) => xlsxOrders('Purchase orders', r, 'Vendor')} />`;
}
export function ToBill() {
  const rows = S.store.where('purchaseOrders', (p) => p.state === 'purchase' && op.billableLines(S.store, p).length).slice().reverse();
  return html`<${ListPage} title="Orders to bill" rows=${rows} columns=${poCols} onRow=${(s) => go(`purchase/orders/${s.id}`)} empty="All received goods have been billed." />`;
}
export function PurchaseForm({ id }) {
  const store = S.store;
  const [rec, doc, setDoc] = useDoc('purchaseOrders', id, () => ({ name: 'New', partnerId: '', date: today(), expectedDate: addDays(today(), 5), state: 'rfq', currency: 'KES', warehouseId: store.all('warehouses')[0].id, lines: [], origin: '' }));
  if (id !== 'new' && !rec) return html`<p>Not found.</p>`;
  const editable = ['rfq', 'sent'].includes(doc.state);
  const set = (k, v) => setDoc({ ...doc, [k]: v });
  const save = () => {
    if (!doc.partnerId) return toast('Choose a vendor', 'err'); if (!doc.lines.length) return toast('Add at least one line', 'err');
    if (rec) { store.update('purchaseOrders', rec.id, { ...doc, partnerId: +doc.partnerId }); toast('Saved'); return rec; }
    const n = store.insert('purchaseOrders', { ...doc, partnerId: +doc.partnerId, name: store.seq('P', 5) }); toast(`${n.name} created`); go(`purchase/rfqs/${n.id}`); return n;
  };
  const act = (fn, msg) => { const r = save(); if (r) tryAct(() => fn(r), msg); };
  const bill = async () => { const ref = await editRecord({ title: 'Create vendor bill', fields: [{ k: 'ref', label: "Vendor's invoice number", req: true }, { k: 'etims', label: 'Vendor eTIMS invoice number', hint: 'Needed to claim input VAT and the expense deduction' }, { k: 'date', label: 'Bill date', type: 'date', req: true }], value: { date: today() }, okLabel: 'Create bill' });
    if (!ref) return; tryAct(() => { const b = op.createBillFromPO(store, rec.id, ref.date, ref.ref); b.etimsRef = ref.etims || ''; store.changed(); go(`accounting/bills/${b.id}`); }, 'Draft bill created'); };
  const pickings = (doc.pickingIds || []).map((x) => store.get('pickings', x)).filter(Boolean);
  const bills = store.where('invoices', (i) => i.purchaseOrderId === rec?.id);
  return html`<${PageHead} crumbs=${[{ label: doc.state === 'purchase' ? 'Purchase orders' : 'RFQs', href: `#/purchase/${doc.state === 'purchase' ? 'orders' : 'rfqs'}` }]} title=${doc.name}
    actions=${html`${editable && html`<button class="btn" onClick=${save}>Save</button><button class="btn" onClick=${() => act((r) => store.update('purchaseOrders', r.id, { state: 'sent' }), `RFQ emailed to ${pName(doc.partnerId)} (demo)`)}><${Icon} n="i-send" /> Send RFQ</button><button class="btn primary" onClick=${() => act((r) => { op.confirmPurchase(store, r.id, today()); go(`purchase/orders/${r.id}`); }, 'Order confirmed. A receipt is waiting in Inventory.')}><${Icon} n="i-check" /> Confirm order</button>`}
      ${doc.state === 'purchase' && pickings.some((p) => p.state === 'ready') && html`<a class="btn primary" href=${`#/inventory/transfers/${pickings.find((p) => p.state === 'ready').id}`}><${Icon} n="i-package-check" /> Receive products</a>`}
      ${doc.state === 'purchase' && op.billableLines(store, rec).length > 0 && html`<button class="btn primary" onClick=${bill}><${Icon} n="i-file-plus" /> Create bill</button>`}
      ${rec && html`<button class="btn" onClick=${() => printSalesDoc(rec, 'po')}><${Icon} n="i-printer" /> Print</button>`}${rec && editable && html`<button class="btn ghost" onClick=${() => store.update('purchaseOrders', rec.id, { state: 'cancel' })}>Cancel</button>`}`}>
    <div class="row"><${StatusBar} steps=${[{ k: 'rfq', label: 'RFQ' }, { k: 'sent', label: 'RFQ sent' }, { k: 'purchase', label: 'Purchase order' }]} current=${doc.state} /><span class="grow"></span>
      ${pickings.length > 0 && smart('i-package', 'Receipt', pickings.length, `#/inventory/transfers/${pickings[0].id}`)}${bills.length > 0 && smart('i-file-text', 'Bill', bills.length, `#/accounting/bills/${bills[0].id}`)}</div><//>
  <div class="panel"><div class="panel-b"><div class="grid-form" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
    <${Field} label="Vendor" req><${Select} value=${doc.partnerId} onChange=${(v) => set('partnerId', +v)} options=${partnerOptions('supplier')} placeholder="Choose a vendor" disabled=${!editable} /><//>
    <${Field} label="Order date"><${Input} type="date" value=${doc.date} onInput=${(v) => set('date', v)} disabled=${!editable} /><//>
    <${Field} label="Expected arrival"><${Input} type="date" value=${doc.expectedDate} onInput=${(v) => set('expectedDate', v)} disabled=${!editable} /><//>
    <${Field} label="Receive into"><${Select} value=${doc.warehouseId} onChange=${(v) => set('warehouseId', +v)} options=${store.all('warehouses').map((w) => ({ value: w.id, label: w.name }))} disabled=${!editable} /><//>
    <${Field} label="Currency"><${Select} value=${doc.currency} onChange=${(v) => set('currency', v)} options=${store.setting('currencies')} disabled=${!editable} /><//>
    <${Field} label="Source document"><${Input} value=${doc.origin} onInput=${(v) => set('origin', v)} disabled=${!editable} /><//>
  </div><p class="small muted" style="margin:10px 0 0">Charge services and materials bought for a job to that job: they appear in its job costing.</p></div></div>
  <div style="margin-top:14px"><${LinesEditor} lines=${doc.lines} onChange=${(l) => set('lines', l)} kind="purchase" readOnly=${!editable} currency=${doc.currency} showProject /></div>`;
}
export function PurchaseAnalysis() {
  const bills = S.store.where('invoices', (i) => i.state === 'posted' && i.type.startsWith('in'));
  const kes = (i) => r2(op.docTotals(i.lines).untaxed * (i.rate || 1)) * (i.type.endsWith('refund') ? -1 : 1);
  const data = monthly(bills, (i) => i.date, kes);
  const pos = S.store.where('purchaseOrders', (p) => p.state === 'purchase');
  const late = S.store.where('pickings', (p) => p.type === 'in' && p.state === 'ready' && p.scheduledDate < today());
  return html`<${PageHead} title="Purchase analysis" />
    <div class="stats"><${Stat} label="Billed, last 12 months" value=${num(sum(data, (d) => d.v), 0)} sub="KES excluding VAT" /><${Stat} label="Purchase orders" value=${pos.length} /><${Stat} label="Late receipts" value=${late.length} tone=${late.length ? 'warn' : 'ok'} /><${Stat} label="Bills without eTIMS number" value=${bills.filter((b) => !b.etimsRef && op.docTotals(b.lines).tax > 0).length} tone="warn" /></div>
    <div class="panel"><div class="panel-h"><h3>Vendor bills by month (KES, excl. VAT)</h3></div><div class="panel-b"><${Bars} data=${data} height=${170} /></div></div>
    <div style="margin-top:16px"><h3 style="margin-bottom:8px">Spend by vendor</h3><${DataTable} rows=${top(bills, (i) => i.partnerId, kes, 15)} columns=${[{ k: 'k', label: 'Vendor', render: (r) => pName(r.k), m: 'title' }, { k: 'v', label: 'KES', align: 'r', fmt: 'money', m: 'right' }]} /></div>`;
}
