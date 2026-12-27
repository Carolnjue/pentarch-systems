// Shared helpers for Pentarch Payroll & HR screens.
import { html, Icon, num, fdate, esc } from '../shared/ui.js';
import * as P from '../core/payroll.js';
import * as op from '../core/ops.js';

export const S = { store: null };
export const st = () => S.store;
export const me = () => op.user(S.store);
export const co = () => op.company(S.store);
export const can = (p) => op.can(S.store, p);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (ym) => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
export const curYm = () => op.today(S.store).slice(0, 7);
export const RUN_STATUS = { draft: ['Draft', 'grey'], submitted: ['Awaiting approval', 'amber'], approved: ['Approved', 'blue'], paid: ['Paid', 'green'] };
export const RunStatus = ({ s }) => html`<span class=${'badge ' + RUN_STATUS[s][1]}>${RUN_STATUS[s][0]}</span>`;
export const LEAVE_STATUS = { pending: ['Pending', 'amber'], approved: ['Approved', 'green'], declined: ['Declined', 'red'] };
export function Note({ tone = '', icon = 'i-info', children }) { return html`<div class=${'note ' + tone}><${Icon} n=${icon} /><div>${children}</div></div>`; }
export const initials = (n) => n.split(' ').map((w) => w[0]).slice(0, 2).join('');

export function slipHtml(c, e, line, period) {
  const s = line.slip;
  const row = (a, b, neg) => `<tr><td>${esc(a)}</td><td class="r">${neg ? '−' : ''}${num(Math.abs(b))}</td></tr>`;
  const pay = line.payment;
  return `<div class="doc-head"><div><h1>Payslip</h1><div style="margin-top:4px">${esc(c.name)}<br>${esc(c.town)} · PIN ${c.pin}</div></div><div class="doc-meta"><span>Period</span><b>${monthName(period)}</b><span>Employee</span><span>${esc(e.name)} (${e.no})</span><span>Job title</span><span>${esc(e.title)}</span><span>Department</span><span>${esc(e.dept)}</span><span>KRA PIN</span><span>${e.kraPin || '—'}</span><span>NSSF no.</span><span>${e.nssfNo}</span><span>SHIF no.</span><span>${e.shifNo}</span></div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px"><div><table><thead><tr><th>Earnings</th><th class="r">KES</th></tr></thead><tbody>${s.earnings.map((x) => row(x.name, x.amount, x.amount < 0)).join('')}<tr><td><b>Gross pay</b></td><td class="r"><b>${num(s.gross)}</b></td></tr></tbody></table>
  <table style="margin-top:16px"><thead><tr><th>Tax workings</th><th class="r">KES</th></tr></thead><tbody>${row('NSSF and pension allowed', s.pensionAllowable)}${row('SHIF', s.shif)}${row('Housing Levy', s.ahl)}${s.mortgage ? row('Mortgage interest', s.mortgage) : ''}${s.benefitsTaxable ? row('Taxable benefits', s.benefitsTaxable) : ''}${row('Taxable pay', s.taxable)}${s.pwdExempt ? row('Disability exemption', s.pwdExempt) : ''}${row('Tax charged', s.taxCharged)}${row('Personal relief', s.personalRelief)}${s.insuranceRelief ? row('Insurance relief', s.insuranceRelief) : ''}</tbody></table></div>
  <div><table><thead><tr><th>Deductions</th><th class="r">KES</th></tr></thead><tbody>${s.statutory.map((x) => row(x.name, x.amount)).join('')}${s.other.map((x) => row(x.name, x.amount)).join('')}<tr><td><b>Total deductions</b></td><td class="r"><b>${num(s.totalDeductions)}</b></td></tr></tbody></table>
  <div style="margin-top:16px;padding:12px;border:1.5px solid #222;display:flex;justify-content:space-between"><b>Net pay</b><b style="font-family:monospace;font-size:18px">KES ${num(s.net)}</b></div>
  <p style="font-size:11.5px;margin-top:8px">Paid by ${e.payMethod === 'mpesa' ? `M-Pesa to ${esc(e.mpesa)}` : `bank transfer to ${esc(e.bank?.name || '')} account ending ${String(e.bank?.account || '').slice(-4)}`}${pay && pay.status === 'paid' ? ` · reference ${esc(pay.ref)}` : ''}</p>
  <table style="margin-top:12px"><thead><tr><th>Employer contributions</th><th class="r">KES</th></tr></thead><tbody>${row('NSSF (employer)', s.nssfEr)}${row('Housing Levy (employer)', s.ahlEr)}${row('NITA levy', s.nita)}</tbody></table></div></div>
  <p style="font-size:11px;color:#555;margin-top:18px">${esc(s.taxBasis || '')}. Statutory rates: ${esc(s.rules)}. PAYE after SHIF, Housing Levy and NSSF deductions as allowed from December 2024. Sample company; demo payslip.</p>`;
}
export { P, op, num, fdate, esc };
