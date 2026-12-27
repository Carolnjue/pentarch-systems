// Shared bits for the eTIMS Connect screens.
import qrcode from 'qrcode-generator';
import { html, Icon, num, fdate, esc } from '../shared/ui.js';
import * as E from '../core/etims.js';
import * as op from '../core/ops.js';

export const S = { store: null };
export const st = () => S.store;
export const cl = () => op.client(S.store);
export const me = () => op.user(S.store);
export const can = (p) => op.can(S.store, p);

export const STATUS = { draft: 'Draft', awaiting: 'Awaiting approval', queued: 'Queued', retrying: 'Retrying', failed: 'Failed', blocked: 'Blocked by checks', signed: 'Signed' };
export const Status = ({ s }) => html`<span class=${'st ' + s}>${STATUS[s] || s}</span>`;
export const PStatus = ({ s }) => html`<span class=${'st p' + s}>${E.PURCHASE_STATUS[s]}</span>`;
export const TT = ({ t }) => html`<span class=${'tt ' + t} title=${E.TAX_TYPES[t]?.name || ''}>${t}</span>`;
export const kes = (v) => num(v);
export const docTotal = (d) => E.docTotals(d.lines).total;
export const qrSvg = (text, cell = 3) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true }); };
export const fdt = (s) => (s ? `${fdate(s.slice(0, 10))}, ${s.slice(11, 16)}` : '');
export const ym = (d) => d.slice(0, 7);
export const monthName = (m) => { const [y, mm] = m.split('-'); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+mm - 1]} ${y}`; };
export const Mode = () => html`<span class="demo-tag" title="Training mode: simulated sandbox, nothing reaches KRA">training</span>`;
export function Note({ tone = '', icon = 'i-info', children }) { return html`<div class=${'note ' + tone}><${Icon} n=${icon} /><div>${children}</div></div>`; }

// printable invoice (A4 or 80 mm)
export function invoiceHtml(inv, c, dev, size = 'a4') {
  const t = E.docTotals(inv.lines);
  const sg = inv.signed || {};
  const title = inv.type === 'R' ? 'CREDIT NOTE' : 'TAX INVOICE';
  const rows = inv.lines.map((l) => { const x = E.lineCalc(l); return { ...l, ...x }; });
  const taxRows = Object.entries(t.by).filter(([, v]) => v.taxable || v.tax).map(([k, v]) => `<tr><td>${k} · ${esc(E.TAX_TYPES[k].name)}</td><td class="r">${num(v.taxable)}</td><td class="r">${num(v.tax)}</td></tr>`).join('');
  const qr = sg.qr ? qrSvg(sg.qr, size === 'a4' ? 3 : 2) : '';
  const train = '<div style="border:2px solid #b8860b;color:#7a5600;font:700 11px monospace;letter-spacing:.12em;text-align:center;padding:4px;margin-bottom:10px">TRAINING MODE · NOT A VALID TAX INVOICE</div>';
  if (size === '80') {
    return `<div class="receipt80">${train}<div class="c"><b>${esc(c.name)}</b><br>PIN ${c.pin}<br>${esc(c.town)}</div><hr><div class="c"><b>${title}</b></div>
      <div>No: ${esc(inv.number)}<br>Date: ${fdate(inv.date)}<br>Buyer: ${esc(inv.buyerName || '')}<br>Buyer PIN: ${inv.buyerPin || '—'}${inv.type === 'R' ? `<br>Original: ${esc(inv.origNumber || '')}<br>Reason: ${esc(E.REFUND_REASONS[inv.reason] || '')}` : ''}</div><hr>
      <table style="width:100%">${rows.map((l) => `<tr><td colspan="2">${esc(l.desc)}</td></tr><tr><td>${num(l.qty, 0)} × ${num(l.price)} ${l.taxType}</td><td class="r">${num(l.taxable)}</td></tr>`).join('')}</table><hr>
      <table style="width:100%">${Object.entries(t.by).filter(([, v]) => v.taxable).map(([k, v]) => `<tr><td>Taxable ${k}</td><td class="r">${num(v.taxable)}</td></tr><tr><td>VAT ${k}</td><td class="r">${num(v.tax)}</td></tr>`).join('')}<tr><td><b>TOTAL</b></td><td class="r"><b>${num(t.total)}</b></td></tr></table><hr>
      <div>SCU ID: ${sg.sdcId || ''}<br>CU invoice no: <b>${sg.cuInvoiceNo || 'not signed'}</b><br>Receipt no: ${sg.curRcptNo ?? ''}/${sg.totRcptNo ?? ''}<br>Internal data: ${sg.intrlData || ''}<br>Signature: ${sg.rcptSign || ''}<br>Date: ${sg.sdcDateTime || ''}<br>MRC: ${sg.mrcNo || ''}</div>
      <div class="c" style="margin-top:8px;width:120px;margin-left:auto;margin-right:auto">${qr}</div></div>`;
  }
  return `${train}<div class="doc-head"><div><h1>${title}</h1><div style="margin-top:6px"><b>${esc(c.name)}</b><br>${esc(c.town)}, Kenya<br>KRA PIN ${c.pin}</div></div>
    <div class="doc-meta"><span>Invoice no.</span><b>${esc(inv.number)}</b><span>Date</span><span>${fdate(inv.date)}</span><span>Buyer</span><span>${esc(inv.buyerName || '')}</span><span>Buyer PIN</span><span>${inv.buyerPin || '—'}</span>${inv.type === 'R' ? `<span>Credits</span><span>${esc(inv.origNumber || '')}</span><span>Original CU no.</span><span>${esc(inv.origCu || '')}</span><span>Reason</span><span>${inv.reason} ${esc(E.REFUND_REASONS[inv.reason] || '')}</span>` : ''}<span>Payment</span><span>${esc(E.PAYMENT_TYPES[inv.payment] || '')}</span></div></div>
    <table><thead><tr><th>Item code</th><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th>Tax</th><th class="r">Taxable</th><th class="r">VAT</th></tr></thead><tbody>
    ${rows.map((l) => `<tr><td style="font-family:monospace;font-size:11px">${esc(l.code || '')}</td><td>${esc(l.desc)}</td><td class="r">${num(l.qty, 0)}</td><td class="r">${num(l.price)}</td><td>${l.taxType}</td><td class="r">${num(l.taxable)}</td><td class="r">${num(l.tax)}</td></tr>`).join('')}</tbody></table>
    <div style="display:flex;justify-content:space-between;gap:24px;margin-top:16px;flex-wrap:wrap"><table style="width:auto;min-width:300px"><thead><tr><th>Tax type</th><th class="r">Taxable</th><th class="r">VAT</th></tr></thead><tbody>${taxRows}<tr><td><b>Total</b></td><td class="r"><b>${num(t.taxable)}</b></td><td class="r"><b>${num(t.tax)}</b></td></tr></tbody></table>
    <div style="text-align:right"><div style="font-size:12px;color:#555">Amount due (KES)</div><div style="font:700 22px monospace">${num(t.total)}</div></div></div>
    <div style="display:flex;gap:18px;align-items:flex-start;margin-top:22px;border-top:1px solid #ccc;padding-top:14px"><div style="width:120px;flex:none">${qr}</div>
    <div style="font-size:11.5px;line-height:1.6">Control unit information<br>SCU ID: ${sg.sdcId || ''} · CU serial: ${esc(dev?.serial || '')}<br><b style="font-size:13px">CU invoice number: ${sg.cuInvoiceNo || 'not signed'}</b><br>CU date and time: ${sg.sdcDateTime || ''}<br>Receipt no. ${sg.curRcptNo ?? ''} of ${sg.totRcptNo ?? ''} · Internal data: ${sg.intrlData || ''}<br>Receipt signature: ${sg.rcptSign || ''} · MRC: ${sg.mrcNo || ''}</div></div>`;
}
export { E, op };
