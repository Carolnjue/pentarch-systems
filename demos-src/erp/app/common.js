// Shared helpers for Pentarch One screens.
import { html, Icon, useState, useMobile, Select, Input, Badge, num, fdate, esc, printDoc, toast } from '../shared/ui.js';
import { TAXES, saleTaxes, purchaseTaxes, ETIMS_TYPE, ETIMS_LABEL } from '../core/kenya.js';
import * as op from '../core/erp-ops.js';
import { r2, money } from '../core/util.js';
import qrcode from 'qrcode-generator';

export const S = { store: null };
export const pName = (id) => S.store.get('partners', id)?.name || '—';
export const prod = (id) => S.store.get('products', id);
export const empName = (id) => S.store.get('employees', id)?.name || '—';
export const userName = (id) => S.store.get('users', id)?.name || '—';
export const projName = (id) => S.store.get('projects', id)?.name || '';
export const today = () => S.store.setting('today') && S.store.setting('today') > new Date().toISOString().slice(0, 10) ? S.store.setting('today') : new Date().toISOString().slice(0, 10);
export const cur = (c, n) => (c && c !== 'KES' ? `${c} ${num(n, c === 'UGX' ? 0 : 2)}` : num(n));
export const company = () => S.store.setting('company');

export const STATE_TONE = { draft: 'grey', sent: 'blue', sale: 'green', purchase: 'green', rfq: 'grey', cancel: 'red', cancelled: 'red', posted: 'blue', paid: 'green', partial: 'amber', not_paid: 'amber', ready: 'blue', done: 'green', submitted: 'amber', approved: 'blue', refused: 'red' };
export const STATE_LABEL = { draft: 'Draft', sent: 'Sent', sale: 'Sales order', purchase: 'Purchase order', rfq: 'RFQ', cancel: 'Cancelled', cancelled: 'Cancelled', posted: 'Posted', paid: 'Paid', partial: 'Partly paid', not_paid: 'Not paid', ready: 'Ready', done: 'Done', submitted: 'To approve', approved: 'Approved', refused: 'Refused', overdue: 'Overdue' };
export const StateBadge = ({ s }) => html`<${Badge} tone=${STATE_TONE[s] || 'grey'}>${STATE_LABEL[s] || s}<//>`;
export function invBadge(inv) {
  const ps = op.paymentState(inv);
  if (ps === 'not_paid' || ps === 'partial') { if (inv.dueDate < today()) return html`<${Badge} tone="red">Overdue<//>`; }
  return html`<${StateBadge} s=${ps} />`;
}
export const dueLabel = (d) => { const t = today(); if (!d) return ''; const n = Math.round((new Date(d) - new Date(t)) / 86400000); return n === 0 ? 'Today' : n > 0 ? `In ${n} d` : `${-n} d late`; };

export const partnerOptions = (kind) => S.store.where('partners', (p) => (kind === 'customer' ? p.customer : kind === 'supplier' ? p.supplier : true) && p.active !== false).map((p) => ({ value: p.id, label: p.name }));
export const productOptions = (kind) => S.store.where('products', (p) => p.active !== false && (kind === 'sale' ? p.salePrice > 0 || p.type !== 'service' || p.incomeAccount : true)).map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }));
export const journalOptions = (types = ['bank']) => S.store.where('journals', (j) => types.includes(j.type)).map((j) => ({ value: j.code, label: j.name }));
export const accountOptions = (filter = () => true) => S.store.where('accounts', filter).sort((a, b) => (a.code < b.code ? -1 : 1)).map((a) => ({ value: a.code, label: `${a.code} ${a.name}` }));
export const projectOptions = () => S.store.all('projects').map((p) => ({ value: p.id, label: p.name }));

// ---------- line editor ----------
export function LinesEditor({ lines, onChange, kind, readOnly, currency, showProject, showAccount }) {
  const mobile = useMobile();
  const taxes = kind === 'purchase' ? purchaseTaxes() : saleTaxes();
  const set = (i, patch) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pick = (i, id) => { const p = prod(+id); if (!p) return set(i, { productId: null }); set(i, { productId: p.id, desc: p.name, price: kind === 'purchase' ? p.purchasePrice : p.salePrice, taxCode: kind === 'purchase' ? p.purchaseTax || 'PVAT16' : p.saleTax || 'VAT16' }); };
  const add = () => onChange([...lines, { productId: null, desc: '', qty: 1, price: 0, discount: 0, taxCode: kind === 'purchase' ? 'PVAT16' : 'VAT16' }]);
  const del = (i) => onChange(lines.filter((_, j) => j !== i));
  const t = op.docTotals(lines);
  const totals = html`<div class="totals"><span class="muted">Untaxed amount</span><span class="r">${cur(currency, t.untaxed)}</span>
    ${Object.entries(t.byTax).filter(([k, v]) => k !== 'none').map(([k, v]) => html`<span class="muted">${TAXES[k]?.name || k} on ${num(v.base)}</span><span class="r">${cur(currency, v.tax)}</span>`)}
    <span class="t">Total</span><span class="t r">${cur(currency, t.total)}</span></div>`;
  if (readOnly) {
    if (mobile) return html`<div class="stack">${lines.map((l) => html`<div class="mline"><div class="span2"><b>${l.desc}</b>${l.projectId ? html`<div class="small muted">Job: ${projName(l.projectId)}</div>` : ''}</div><span class="muted">${num(l.qty)} × ${num(l.price)}${l.discount ? ` −${l.discount}%` : ''}</span><span class="r"><b>${num(op.lineCalc(l).sub)}</b><div class="small muted">${TAXES[l.taxCode]?.name || ''}</div></span>
      ${l.delivered != null && html`<span class="small muted span2">Delivered ${num(l.delivered || 0)} · Invoiced ${num(l.invoiced || 0)}</span>`}${l.received != null && html`<span class="small muted span2">Received ${num(l.received || 0)} · Billed ${num(l.billed || 0)}</span>`}</div>`)}${totals}</div>`;
    return html`<div class="tablewrap"><table class="dt"><thead><tr><th>Product</th>${showProject && html`<th>Job</th>`}<th class="r">Quantity</th>${lines.some((l) => l.delivered != null) && html`<th class="r">Delivered</th><th class="r">Invoiced</th>`}${lines.some((l) => l.received != null) && html`<th class="r">Received</th><th class="r">Billed</th>`}<th class="r">Unit price</th><th class="r">Disc. %</th><th>Tax</th><th class="r">Subtotal</th></tr></thead>
      <tbody>${lines.map((l) => html`<tr><td>${l.desc}</td>${showProject && html`<td class="small">${projName(l.projectId)}</td>`}<td class="num">${num(l.qty)} <span class="muted small">${prod(l.productId)?.uom || ''}</span></td>${lines.some((x) => x.delivered != null) && html`<td class="num">${num(l.delivered || 0)}</td><td class="num">${num(l.invoiced || 0)}</td>`}${lines.some((x) => x.received != null) && html`<td class="num">${num(l.received || 0)}</td><td class="num">${num(l.billed || 0)}</td>`}<td class="num">${num(l.price)}</td><td class="num">${l.discount || ''}</td><td class="small">${TAXES[l.taxCode]?.name || ''}</td><td class="num">${num(op.lineCalc(l).sub)}</td></tr>`)}</tbody></table></div>${totals}`;
  }
  const accSel = (l, i) => html`<${Select} value=${l.accountCode || ''} onChange=${(v) => set(i, { accountCode: v || null })} options=${accountOptions((a) => (kind === 'purchase' ? ['expense', 'cogs', 'fixed_asset', 'current_asset', 'other_expense'] : ['income', 'other_income']).includes(a.type))} placeholder="From product" />`;
  const projSel = (l, i) => html`<${Select} value=${l.projectId || ''} onChange=${(v) => set(i, { projectId: v ? +v : null })} options=${projectOptions()} placeholder="No job" />`;
  if (mobile) return html`<div class="stack">${lines.map((l, i) => html`<div class="mline">
      <div class="span2"><${Select} value=${l.productId || ''} onChange=${(v) => pick(i, v)} options=${productOptions(kind)} placeholder="Choose a product" /></div>
      <div class="span2"><${Input} value=${l.desc} onInput=${(v) => set(i, { desc: v })} placeholder="Description" /></div>
      <label class="field"><span class="lbl">Quantity</span><${Input} type="number" value=${l.qty} onInput=${(v) => set(i, { qty: v })} /></label>
      <label class="field"><span class="lbl">Unit price</span><${Input} type="number" value=${l.price} onInput=${(v) => set(i, { price: v })} /></label>
      <label class="field"><span class="lbl">Discount %</span><${Input} type="number" value=${l.discount} onInput=${(v) => set(i, { discount: v })} /></label>
      <label class="field"><span class="lbl">Tax</span><${Select} value=${l.taxCode} onChange=${(v) => set(i, { taxCode: v })} options=${taxes.map((x) => ({ value: x.code, label: x.name }))} /></label>
      ${showProject && html`<div class="span2">${projSel(l, i)}</div>`}${showAccount && html`<div class="span2">${accSel(l, i)}</div>`}
      <div class="span2 row"><b>${num(op.lineCalc(l).sub)}</b><span class="grow"></span><button class="btn ghost sm" onClick=${() => del(i)}><${Icon} n="i-trash-2" /> Remove</button></div></div>`)}
    <button class="btn" onClick=${add}><${Icon} n="i-plus" /> Add a line</button>${totals}</div>`;
  return html`<div class="tablewrap"><table class="lines"><thead><tr><th style="width:30%">Product</th><th>Description</th>${showAccount && html`<th>Account</th>`}${showProject && html`<th>Job</th>`}<th style="width:80px">Qty</th><th style="width:110px">Unit price</th><th style="width:70px">Disc. %</th><th style="width:150px">Tax</th><th class="r" style="width:110px">Subtotal</th><th style="width:36px"></th></tr></thead>
    <tbody>${lines.map((l, i) => html`<tr>
      <td><${Select} value=${l.productId || ''} onChange=${(v) => pick(i, v)} options=${productOptions(kind)} placeholder="Choose a product" /></td>
      <td><${Input} value=${l.desc} onInput=${(v) => set(i, { desc: v })} /></td>
      ${showAccount && html`<td>${accSel(l, i)}</td>`}${showProject && html`<td>${projSel(l, i)}</td>`}
      <td><${Input} type="number" value=${l.qty} onInput=${(v) => set(i, { qty: v })} /></td>
      <td><${Input} type="number" value=${l.price} onInput=${(v) => set(i, { price: v })} /></td>
      <td><${Input} type="number" value=${l.discount} onInput=${(v) => set(i, { discount: v })} /></td>
      <td><${Select} value=${l.taxCode} onChange=${(v) => set(i, { taxCode: v })} options=${taxes.map((x) => ({ value: x.code, label: x.name }))} /></td>
      <td class="num">${num(op.lineCalc(l).sub)}</td><td><button class="icon-btn sm" aria-label="Remove line" onClick=${() => del(i)}><${Icon} n="i-trash-2" size=${14} /></button></td></tr>`)}
      <tr><td colspan="11"><button class="btn ghost sm" onClick=${add}><${Icon} n="i-plus" /> Add a line</button></td></tr></tbody></table></div>${totals}`;
}

// ---------- printed documents ----------
const head = (title, meta) => { const c = company(); return `<div class="doc-head"><div><div style="font:700 18px var(--display)">${esc(c.name)}</div><div>${esc(c.address)}<br />${esc(c.postal)}<br />${esc(c.phone)} · ${esc(c.email)}<br />KRA PIN ${esc(c.pin)}</div></div><div><h1>${esc(title)}</h1><div class="doc-meta">${meta.map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div></div></div>`; };
const qrSvg = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 2, margin: 0 }); };
export function printSalesDoc(doc, kind) {
  const p = S.store.get('partners', doc.partnerId); const t = op.docTotals(doc.lines); const c = company();
  const titles = { quote: doc.state === 'sale' ? 'Sales order' : 'Quotation', po: doc.state === 'purchase' ? 'Purchase order' : 'Request for quotation', out: c.vat ? 'Tax invoice' : 'Invoice', out_refund: 'Credit note', in: 'Supplier bill', in_refund: 'Supplier credit note' };
  const isInv = ['out', 'out_refund', 'in', 'in_refund'].includes(kind); const sale = kind === 'out' || kind === 'out_refund';
  const orig = kind === 'out_refund' && doc.reversedId ? S.store.get('invoices', doc.reversedId) : null;
  const meta = [['Number', doc.name], ['Date', fdate(doc.date)], ...(isInv ? [['Due', fdate(doc.dueDate)]] : doc.validUntil ? [['Valid until', fdate(doc.validUntil)]] : []), ['Currency', doc.currency || 'KES'], ...(orig ? [['Credit for invoice', orig.name]] : []), ...(doc.origin && !orig ? [['Source', doc.origin]] : [])];
  const code = (l) => ETIMS_TYPE[l.taxCode] || (TAXES[l.taxCode]?.use === 'purchase' ? '' : 'D');
  const lines = doc.lines.map((l) => { const x = op.lineCalc(l); return `<tr><td>${esc(l.desc)}</td><td class="r">${num(l.qty)}</td><td class="r">${num(l.price)}</td><td class="r">${l.discount || ''}</td><td>${sale ? `<b>${code(l)}</b> ` : ''}${esc(TAXES[l.taxCode]?.name || '')}</td><td class="r">${num(x.sub)}</td></tr>`; }).join('');
  // tax summary by eTIMS tax type: taxable amount and tax per type, then total tax (KRA ETR specification sample invoice)
  const byType = {}; doc.lines.forEach((l) => { const k = sale ? code(l) : (l.taxCode || ''); const x = op.lineCalc(l); byType[k] = byType[k] || { base: 0, tax: 0 }; byType[k].base = r2(byType[k].base + x.sub); byType[k].tax = r2(byType[k].tax + x.tax); });
  const summary = Object.entries(byType).sort().map(([k, v]) => `<tr><td>Taxable ${esc(sale ? ETIMS_LABEL[k] || k : TAXES[k]?.name || k)}</td><td class="r">${num(v.base)}</td></tr>${v.tax ? `<tr><td>Tax ${esc(sale ? ETIMS_LABEL[k] || k : TAXES[k]?.name || k)}</td><td class="r">${num(v.tax)}</td></tr>` : ''}`).join('');
  const e = doc.etims;
  const etims = e ? `<div style="display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start;margin-top:20px;border-top:1px solid #ccc;padding-top:12px">${qrSvg(e.qrUrl)}<div style="font-size:11px;line-height:1.55"><b>${kind === 'out_refund' ? 'CREDIT NOTE' : 'TAX INVOICE'} · KRA eTIMS</b> (demo signing)<br>CU serial no. ${esc(e.cuSerial || e.cuNumber)} · MRC ${esc(e.mrcNo || '')}<br><b>CU invoice number ${esc(e.cuInvoiceNo)}</b><br>CU date and time ${new Date(e.signedAt).toLocaleString('en-GB')}<br>Receipt no. ${esc(e.receiptNo)} · trader invoice ${esc(doc.name)}<br>Internal data ${esc(e.internalData || '')}<br>Receipt signature ${esc(e.signature)}${e.originalCu ? `<br>Original CU invoice ${esc(e.originalCu)}` : ''}</div></div>` : '';
  const pay = kind === 'out' ? `<p style="margin-top:16px;font-size:11.5px"><b>How to pay:</b> M-Pesa Paybill ${esc(c.paybill)} · ${esc(c.bank)}</p>` : '';
  const html2 = `${head(titles[kind], meta)}<div style="display:flex;justify-content:space-between;gap:20px;margin-bottom:16px"><div><div style="font-size:11px;color:#666">${kind.startsWith('in') || kind === 'po' ? 'Supplier' : 'Bill to'}</div><b>${esc(p?.name)}</b><br>${esc(p?.city || '')}${p?.phone ? `<br>${esc(p.phone)}` : ''}</div><div style="text-align:right;font-size:11.5px">${sale ? `Seller PIN <b>${esc(c.pin)}</b><br>Buyer PIN <b>${esc(p?.pin || 'Not provided')}</b>` : p?.pin ? `Supplier PIN <b>${esc(p.pin)}</b>` : ''}${doc.etimsRef ? `<br>Supplier eTIMS ${esc(doc.etimsRef)}` : ''}</div></div>
   <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Disc. %</th><th>${sale ? 'Tax type' : 'Tax'}</th><th class="r">Amount</th></tr></thead><tbody>${lines}</tbody></table>
   <table style="width:320px;margin:14px 0 0 auto">${summary}<tr><td><b>Total tax</b></td><td class="r"><b>${num(t.tax)}</b></td></tr><tr><td><b>Total ${esc(doc.currency || 'KES')}</b></td><td class="r"><b>${num(t.total)}</b></td></tr>
   ${isInv && doc.state === 'posted' ? `<tr><td>Paid</td><td class="r">${num(op.invoicePaid(doc))}</td></tr><tr><td><b>Balance due</b></td><td class="r"><b>${num(op.invoiceResidual(doc))}</b></td></tr>` : ''}</table>${pay}${etims}
   ${doc.notes ? `<p style="margin-top:14px">${esc(doc.notes)}</p>` : ''}<p style="margin-top:22px;font-size:10.5px;color:#777">Sample document from the Pentarch One demo. eTIMS signing is simulated; control unit numbers are not issued by KRA.</p>`;
  printDoc(`${titles[kind]} ${doc.name}`, html2);
}
export function printPayslip(run, slip) {
  const e = S.store.get('employees', slip.employeeId); const r = slip.result;
  const row = (k, v, b) => `<tr><td>${b ? '<b>' : ''}${esc(k)}${b ? '</b>' : ''}</td><td class="r">${b ? '<b>' : ''}${num(v)}${b ? '</b>' : ''}</td></tr>`;
  const body = `${head('Payslip', [['Period', run.period], ['Employee', e.name], ['Job title', e.jobTitle], ['KRA PIN', e.kraPin], ['NSSF no.', e.nssfNo], ['SHA no.', e.shaNo]])}
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px"><div><h3 style="margin-bottom:6px">Earnings</h3><table>${row('Basic salary', r.basic)}${row('House allowance', r.house)}${row('Transport allowance', r.transport)}${r.otherAllowance ? row('Other allowances', r.otherAllowance) : ''}${r.overtime ? row('Overtime', r.overtime) : ''}${r.bonus ? row('Bonus', r.bonus) : ''}${row('Gross pay', r.gross, true)}</table>
  <h3 style="margin:16px 0 6px">Tax computation</h3><table>${row('Gross pay', r.gross)}${row('Less NSSF / pension (allowable)', -r.pensionAllowable)}${row('Less SHIF', -r.shif)}${row('Less Housing Levy', -r.ahl)}${row('Taxable pay', r.taxable, true)}${row('Tax charged', r.taxBeforeRelief)}${row('Personal relief', -r.personalRelief)}${r.insuranceRelief ? row('Insurance relief', -r.insuranceRelief) : ''}${row('PAYE', r.paye, true)}</table></div>
  <div><h3 style="margin-bottom:6px">Deductions</h3><table>${row('PAYE', r.paye)}${row(`NSSF Tier I`, r.tier1)}${row('NSSF Tier II', r.tier2)}${row('SHIF (2.75%)', r.shif)}${row('Housing Levy (1.5%)', r.ahl)}${r.pensionEmp ? row('Pension (employee)', r.pensionEmp) : ''}${r.sacco ? row('SACCO', r.sacco) : ''}${r.helb ? row('HELB', r.helb) : ''}${r.loan ? row('Loan', r.loan) : ''}${r.advance ? row('Salary advance recovery', r.advance) : ''}${row('Total deductions', r.totalDeductions, true)}</table>
  <div style="margin-top:18px;padding:12px;border:1.5px solid #222"><div style="font-size:11px">Net pay</div><div style="font:700 22px var(--display)">KES ${num(r.net)}</div><div style="font-size:11px">Paid by ${e.payMethod === 'mpesa' ? 'M-Pesa to ' + esc(e.phone) : 'bank transfer'}</div></div>
  <p style="font-size:11px;margin-top:12px">Employer contributions: NSSF ${num(r.nssfEr)}, Housing Levy ${num(r.ahlEr)}, NITA ${num(r.nita)}. ${esc(r.phase)} NSSF limits (LEL ${num(r.lel, 0)}, UEL ${num(r.uel, 0)}).</p></div></div>`;
  printDoc(`Payslip ${e.name} ${run.period}`, body);
}
export { money, r2 };
