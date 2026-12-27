// Invoices, transmission queue and credit notes.
import { html, Icon, useState, useMemo, go, toast, tryAct, openModal, ModalHead, PageHead, SearchBox, Chips, DataTable, Field, Input, Select, printDoc, downloadCSV, editRecord, num, fdate, useStore } from '../shared/ui.js';
import { exportXlsx } from '../shared/excel.js';
import { S, cl, can, Status, TT, docTotal, qrSvg, fdt, invoiceHtml, Note, E, op, STATUS as STATUSX } from './common.js';
import { r2 } from '../core/util.js';

const cols = (extra = []) => [
  { k: 'number', label: 'Invoice no.', m: 'title', render: (r) => html`<b>${r.number}</b>${r.type === 'R' ? html` <span class="badge amber">credit note</span>` : r.type === 'D' ? html` <span class="badge blue">debit note</span>` : ''}${r.synced === false ? html` <span class="badge amber">waiting to upload</span>` : ''}` },
  { k: 'date', label: 'Date', fmt: 'date', m: 'meta' },
  { k: 'buyerName', label: 'Buyer', m: 'sub', render: (r) => html`${r.buyerName}${r.buyerPin ? html` <span class="code">${r.buyerPin}</span>` : ''}` },
  { k: 'status', label: 'Status', m: 'sub', render: (r) => html`<${Status} s=${r.status} />` },
  { k: 'cu', label: 'CU invoice no.', render: (r) => (r.signed ? html`<span class="code">${r.signed.cuInvoiceNo}</span>` : html`<span class="muted small">${r.lastError || '—'}</span>`), sort: (r) => r.signed?.totRcptNo || 0 },
  ...extra,
  { k: 'total', label: 'Total (KES)', align: 'r', sum: true, val: (r) => (r.type === 'R' ? -1 : 1) * docTotal(r), fmt: 'money', m: 'right' },
];

export function Invoices({ route }) {
  useStore(S.store);
  const c = cl(); const [q, setQ] = useState(''); const [f, setF] = useState(route.query.status || ''); const [m, setM] = useState('');
  const all = op.mine(S.store, 'invoices', (x) => x.type === 'S' || x.type === 'D');
  const months = [...new Set(all.map((x) => x.date.slice(0, 7)))].sort().reverse();
  const rows = all.filter((x) => (!f || x.status === f || (f === 'problem' && ['failed', 'blocked'].includes(x.status))) && (!m || x.date.startsWith(m)) && (!q || `${x.number} ${x.buyerName} ${x.buyerPin} ${x.signed?.cuInvoiceNo || ''}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  const count = (s) => all.filter((x) => x.status === s).length;
  const exp = () => downloadCSV(`etims-invoices-${c.prefix}.csv`, ['Invoice no', 'Date', 'Buyer', 'Buyer PIN', 'Status', 'CU invoice no', 'Receipt sign', 'Taxable', 'VAT', 'Total'], rows.map((r) => { const t = E.docTotals(r.lines); return [r.number, r.date, r.buyerName, r.buyerPin, r.status, r.signed?.cuInvoiceNo || '', r.signed?.rcptSign || '', t.taxable, t.tax, t.total]; }));
  return html`<${PageHead} title="Invoices" actions=${html`<button class="btn" onClick=${exp}><${Icon} n="i-download" /> CSV</button><a class="btn" href="#/import"><${Icon} n="i-file-up" /> Import</a><a class="btn primary" href="#/invoices/new"><${Icon} n="i-plus" /> New invoice</a>`}>
    <p class="page-sub">Every sales invoice for ${c.name}, from imports and manual entry. Signed invoices are locked; correct them with a credit note.</p>
    <div class="toolbar"><${SearchBox} value=${q} onInput=${setQ} placeholder="Search number, buyer, PIN or CU number" />
      <select class="inp" style="width:auto" value=${m} onChange=${(e) => setM(e.target.value)} aria-label="Month"><option value="">All months</option>${months.map((x) => html`<option value=${x}>${x}</option>`)}</select></div>
    <${Chips} value=${f} onChange=${setF} options=${[{ value: '', label: 'All', count: all.length }, { value: 'signed', label: 'Signed', count: count('signed') }, ...(op.approvalOn(S.store, c.id) || count('awaiting') ? [{ value: 'awaiting', label: 'Awaiting approval', count: count('awaiting') }] : []), { value: 'queued', label: 'Queued', count: count('queued') }, { value: 'retrying', label: 'Retrying', count: count('retrying') }, { value: 'problem', label: 'Needs fixing', count: count('failed') + count('blocked') }]} />
  <//><${DataTable} rows=${rows} columns=${cols()} onRow=${(r) => go('invoices/' + r.id)} empty="No invoices match." />`;
}

export function CreditNotes() {
  useStore(S.store);
  const rows = op.mine(S.store, 'invoices', (x) => x.type === 'R').sort((a, b) => (a.date < b.date ? 1 : -1));
  return html`<${PageHead} title="Credit notes"><p class="page-sub">A signed invoice cannot be edited or cancelled. To correct one, open it and choose Credit note: it must cite the original, give a KRA reason, and cannot exceed what is left to credit. Credit notes must be issued within six months of the invoice.</p><//>
    <${DataTable} rows=${rows} columns=${[...cols([{ k: 'orig', label: 'Credits', m: 'sub', render: (r) => html`<a href=${'#/invoices/' + r.origId} onClick=${(e) => e.stopPropagation()}>${r.origNumber}</a>` }, { k: 'reason', label: 'Reason', m: 'meta', render: (r) => `${r.reason} ${E.REFUND_REASONS[r.reason] || ''}` }])]} onRow=${(r) => go('invoices/' + r.id)} empty="No credit notes yet. Open a signed invoice and choose Credit note." />`;
}

// ---------- queue ----------
export function Queue() {
  useStore(S.store);
  const c = cl(); const dev = op.device(S.store);
  const rows = op.queue(S.store, c.id).sort((a, b) => (a.status === b.status ? (a.date < b.date ? -1 : 1) : ['blocked', 'failed', 'retrying', 'queued'].indexOf(a.status) - ['blocked', 'failed', 'retrying', 'queued'].indexOf(b.status)));
  const ready = rows.filter((r) => r.status === 'queued' || r.status === 'retrying');
  const sendAll = () => tryAct(() => { const res = op.sendMany(S.store, ready); toast(`Sent ${ready.length}: ${res.signed || 0} signed${res.retrying ? `, ${res.retrying} waiting to retry` : ''}${res.failed ? `, ${res.failed} failed` : ''}${res.blocked ? `, ${res.blocked} blocked by checks` : ''}${res.awaiting ? `, ${res.awaiting} waiting for approval` : ''}`, res.failed || res.blocked ? 'err' : 'ok'); });
  const wait = op.awaiting(S.store, c.id); const meId = S.store.setting('user');
  const approve = (r) => tryAct(() => { const x = op.approveInvoice(S.store, r); toast(x.status === 'signed' ? `${x.number} approved and signed: ${x.signed.cuInvoiceNo}` : `${x.number} approved: ${x.lastError || STATUSX[x.status]}`, x.status === 'signed' ? 'ok' : 'err'); });
  const giveBack = async (r) => { const v = await editRecord({ title: `Return ${r.number} to ${r.preparedBy}`, okLabel: 'Return', fields: [{ k: 'note', label: 'What needs changing', type: 'textarea', req: true, span: 2 }] }); if (v) tryAct(() => op.returnInvoice(S.store, r, v.note), `${r.number} returned`); };
  const retry = (r) => tryAct(() => { const x = op.send(S.store, r); toast(x.status === 'signed' ? `${x.number} signed: ${x.signed.cuInvoiceNo}` : x.status === 'awaiting' ? `${x.number} is waiting for approval by a finance manager` : `${x.number}: ${x.lastError}`, x.status === 'signed' || x.status === 'awaiting' ? 'ok' : 'err'); });
  return html`<${PageHead} title="Transmission queue" actions=${html`<button class="btn primary" disabled=${!ready.length} onClick=${sendAll}><${Icon} n="i-send" /> Send ${ready.length || ''} to eTIMS</button>`}>
    <p class="page-sub">Invoices waiting to be signed. Failed sends are retried automatically after 1, 2, 4, 8 and 16 minutes. After a time-out the system first asks KRA whether the invoice arrived, so nothing is sent twice.</p><//>
    ${dev.online === false && html`<${Note} tone="warn" icon="i-wifi-off"><b>KRA is unreachable.</b> Invoices stay here and are sent when the link returns. Keep a record of sales made meanwhile; KRA must be notified in writing within 24 hours of a system failure. <a href="#/device">Open the outage log</a></${Note}>`}
    ${(op.approvalOn(S.store, c.id) || wait.length > 0) && html`<div class="panel" style="margin-top:12px"><div class="panel-h"><h2>Awaiting approval</h2><span class="small muted">${wait.length} · status 01 Wait for Approval</span></div>
      <div class="panel-b"><p class="small muted" style="margin:0">Approval before sending is on for ${c.short || c.name}: documents a clerk prepares are sent to eTIMS only after a finance manager or the accountant approves them. Nobody approves their own work. This is a control you chose, not a KRA rule.</p></div>
      <${DataTable} dense rows=${wait} columns=${[{ k: 'number', label: 'Document', m: 'title', render: (r) => html`<b>${r.number}</b>${r.type === 'R' ? html` <span class="badge amber">credit note</span>` : ''}` }, { k: 'buyerName', label: 'Buyer', m: 'sub' }, { k: 'prep', label: 'Prepared', m: 'meta', render: (r) => html`${r.preparedBy} · ${fdt(r.preparedAt)}` }, { k: 'total', label: 'Total', align: 'r', val: docTotal, fmt: 'money', m: 'right' },
        { k: 'act', label: '', sort: false, m: 'sub', render: (r) => (can('approve') && r.preparedById !== meId ? html`<span class="inline-actions"><button class="btn sm primary" onClick=${(e) => { e.stopPropagation(); approve(r); }}>Approve and send</button><button class="btn sm" onClick=${(e) => { e.stopPropagation(); giveBack(r); }}>Return</button></span>` : html`<span class="small muted">${can('approve') ? 'You prepared this' : 'Waiting for a finance manager'}</span>`) }]} onRow=${(r) => go('invoices/' + r.id)} empty="Nothing waiting for approval." /></div>`}
    <div style="height:12px"></div>
    <${DataTable} rows=${rows} columns=${[
      { k: 'number', label: 'Invoice no.', m: 'title', render: (r) => html`<b>${r.number}</b>${r.type === 'R' ? html` <span class="badge amber">credit note</span>` : ''}` },
      { k: 'date', label: 'Date', fmt: 'date', m: 'meta' },
      { k: 'buyerName', label: 'Buyer', m: 'sub' },
      { k: 'status', label: 'Status', m: 'sub', render: (r) => html`<${Status} s=${r.status} />` },
      { k: 'why', label: 'Last result', render: (r) => html`<span class="small">${r.lastError || 'Not sent yet'}${r.status === 'retrying' && r.nextAt ? html`<br /><span class="muted">Next try ${fdt(r.nextAt)} UTC · attempt ${(r.attempts || []).length + 1}</span>` : ''}</span>` },
      { k: 'total', label: 'Total', align: 'r', val: docTotal, fmt: 'money' },
      { k: 'act', label: '', sort: false, m: 'right', mobileOnly: false, render: (r) => html`<span class="inline-actions">${['failed', 'blocked'].includes(r.status) ? html`<a class="btn sm" href=${'#/invoices/' + r.id}>Fix</a>` : html`<button class="btn sm" onClick=${(e) => { e.stopPropagation(); retry(r); }}>${r.status === 'retrying' ? 'Retry now' : 'Send'}</button>`}</span>` },
    ]} onRow=${(r) => go('invoices/' + r.id)} empty="Nothing waiting. Every invoice for this client is signed." />`;
}

// ---------- detail ----------
export function InvoiceDetail({ id }) {
  useStore(S.store);
  const inv = S.store.get('invoices', id); if (!inv) return html`<div class="empty"><p>Invoice not found.</p><a class="btn" href="#/invoices">Back to invoices</a></div>`;
  const c = S.store.get('clients', inv.clientId); const dev = op.device(S.store, inv.clientId);
  const t = E.docTotals(inv.lines);
  const issues = inv.status === 'signed' ? [] : op.checks(S.store, inv);
  const orig = inv.origId ? S.store.get('invoices', inv.origId) : null;
  const credits = S.store.where('invoices', (x) => x.origId === inv.id);
  const doSend = () => tryAct(() => { const x = op.send(S.store, inv); toast(x.status === 'signed' ? `Signed: ${x.signed.cuInvoiceNo}` : x.status === 'awaiting' ? `${x.number} is waiting for approval by a finance manager` : `${x.lastError}`, x.status === 'signed' || x.status === 'awaiting' ? 'ok' : 'err'); });
  const edit = async () => { const v = await editInvoiceModal(inv); if (v) tryAct(() => S.store.update('invoices', inv.id, { ...v, status: 'queued', issues: [], lastError: null }), 'Invoice updated and queued'); };
  const remove = () => tryAct(() => { S.store.remove('invoices', inv.id); go('invoices'); }, 'Invoice removed from the queue');
  const isExp = op.isExportSale(S.store, inv);
  const debit = async () => { const v = await editRecord({ title: `Debit note on ${inv.number}`, okLabel: 'Raise and send', fields: [{ k: 'line', label: 'Line undercharged', type: 'select', num: true, span: 2, options: inv.lines.map((l, i) => ({ value: i, label: `${l.desc} (${l.taxType})` })) }, { k: 'amount', label: 'Amount to add, before VAT (KES)', type: 'number', req: true }, { k: 'note', label: 'Reason', req: true, span: 2 }], value: { line: 0 }, validate: (x) => (!(x.amount > 0) ? 'Enter the amount undercharged.' : '') }); if (!v) return; const l = inv.lines[v.line]; const dn = tryAct(() => op.makeDebitNote(S.store, inv, { lines: [{ ...l, qty: 1, price: +v.amount, discount: 0 }], note: v.note })); if (dn) { const x = op.send(S.store, dn); toast(x.status === 'signed' ? `Debit note ${x.number} signed` : `${x.number}: ${x.lastError}`, x.status === 'signed' ? 'ok' : 'err'); go('invoices/' + dn.id); } };
  const fixPin = async () => { const v = await editRecord({ title: `Correct the buyer PIN on ${inv.number}`, okLabel: 'Credit and reissue', fields: [{ k: 'pin', label: 'Correct KRA PIN', req: true, hint: 'A signed invoice cannot be edited: this raises a full credit note (reason 07 Wrong customer PIN on a VSCU; 06 Refund with a note on an OSCU, whose list stops at 06) and queues the same sale with the right PIN' }], value: { pin: inv.buyerPin || '' } }); if (!v) return; const r = tryAct(() => op.fixBuyerPin(S.store, inv, v.pin)); if (r) { const a = op.send(S.store, r.cn); const b = op.send(S.store, r.re); toast(`Credit note ${a.number} ${a.status === 'signed' ? 'signed' : a.status}; reissued as ${b.number} (${b.status})`, a.status === 'signed' && b.status === 'signed' ? 'ok' : 'err'); go('invoices/' + r.re.id); } };
  const link = async () => { const v = await editRecord({ title: `Customs entry for ${inv.number}`, okLabel: 'Link entry', fields: [{ k: 'entry', label: 'iCMS export entry number', req: true, hint: 'From the export declaration or certificate of export, e.g. 2026MSA4471820' }] }); if (v) tryAct(() => op.linkExport(S.store, inv, v.entry), 'Export linked: it now counts as a zero-rated sale in the VAT3'); };
  const resync = () => tryAct(() => { const x = op.resyncSeries(S.store, inv); const y = op.send(S.store, x); toast(y.status === 'signed' ? `Renumbered to ${y.number} and signed` : `Renumbered to ${y.number}: ${y.lastError || y.status}`, y.status === 'signed' ? 'ok' : 'err'); });
  const request = () => openModal((close) => html`<${ModalHead} title=${`Request body · ${inv.number}`} sub="saveTrnsSalesOsdc, as the OSCU/VSCU specification names the fields" close=${close} /><div class="modal-body"><pre class="payload" tabindex="0">${JSON.stringify(E.payload(inv, c, dev), null, 2)}</pre></div><div class="modal-foot"><button class="btn primary" onClick=${() => close()}>Close</button></div>`, { size: 'lg' });
  const credit = async () => { const v = await creditModal(inv); if (v) { const cn = tryAct(() => op.makeCreditNote(S.store, inv, v)); if (cn) { const x = op.send(S.store, cn); toast(x.status === 'signed' ? `Credit note ${x.number} signed` : `Credit note ${x.number}: ${x.status === 'awaiting' ? 'waiting for approval' : x.lastError}`, x.status === 'signed' ? 'ok' : 'err'); go('invoices/' + cn.id); } } };
  return html`<${PageHead} crumbs=${[{ href: inv.type === 'R' ? '#/credit-notes' : '#/invoices', label: inv.type === 'R' ? 'Credit notes' : 'Invoices' }]} title=${html`${inv.number} <${Status} s=${inv.status} />`}
    actions=${html`${inv.status === 'signed' && html`<button class="btn" onClick=${() => printDoc(`${inv.number} · A4`, invoiceHtml(inv, c, dev, 'a4'))}><${Icon} n="i-printer" /> A4</button><button class="btn" onClick=${() => printDoc(`${inv.number} · 80 mm`, invoiceHtml(inv, c, dev, '80'))}><${Icon} n="i-receipt" /> 80 mm</button>${inv.type === 'S' && can('credit') && html`<button class="btn" onClick=${credit}><${Icon} n="i-file-minus" /> Credit note</button><button class="btn" onClick=${debit}><${Icon} n="i-file-plus" /> Debit note</button><button class="btn ghost" onClick=${fixPin}><${Icon} n="i-user-pen" /> Wrong buyer PIN</button>`}${isExp && !inv.exportEntry && can('vat') && html`<button class="btn primary" onClick=${link}><${Icon} n="i-ship" /> Link customs entry</button>`}`}<button class="btn ghost" onClick=${request}><${Icon} n="i-braces" /> Request</button>
      ${inv.status !== 'signed' && html`${can('send') && html`<button class="btn" onClick=${edit}><${Icon} n="i-pencil" /> Edit</button><button class="btn ghost" onClick=${remove}><${Icon} n="i-trash-2" /> Remove</button>`}${inv.status === 'failed' && /^994/.test(inv.lastError || '') ? html`<button class="btn primary" disabled=${!can('send')} onClick=${resync}><${Icon} n="i-list-restart" /> Resync number series</button>` : html`<button class="btn primary" disabled=${!can('send')} onClick=${doSend}><${Icon} n="i-send" /> ${inv.status === 'retrying' ? 'Retry now' : 'Send to eTIMS'}</button>`}`}`} />
    ${inv.synced === false && html`<${Note} tone="warn" icon="i-cloud-off">Signed by the VSCU while KRA was unreachable. The buyer can use it, but KRA's invoice checker will not find it until the VSCU uploads it when the link returns.</${Note}><div style="height:12px"></div>`}
    ${op.isServiceExport(S.store, inv) && html`<${Note} tone="ok" icon="i-globe">Exported service, zero-rated: the transmitted eTIMS invoice is the evidence, so no customs entry is needed.</${Note}><div style="height:12px"></div>`}
    ${isExp && html`<${Note} tone=${inv.exportEntry ? 'ok' : 'warn'} icon="i-ship">${inv.exportEntry ? html`Export linked to customs entry <span class="code">${inv.exportEntry}</span>: counted as a zero-rated sale.` : 'Zero-rated export with no customs entry linked: held out of the VAT3 until the iCMS entry is linked (iTax pre-fills exports from customs data since May 2026).'}</${Note}><div style="height:12px"></div>`}
    ${inv.renumberedFrom && html`<${Note} icon="i-list-restart">Renumbered from ${inv.renumberedFrom} after KRA reported that number as already used.</${Note}><div style="height:12px"></div>`}
    <div class="cols-2-1">
      <div class="stack">
        ${issues.length > 0 && html`<div class="panel"><div class="panel-h"><h2>Checks before sending</h2><span class="muted small">${issues.filter((x) => x.level === 'error').length} to fix · ${issues.filter((x) => x.level === 'warn').length} warnings</span></div><div class="panel-b"><ul class="issues">${issues.map((x) => html`<li class=${x.level}><${Icon} n=${x.level === 'error' ? 'i-circle-x' : 'i-triangle-alert'} /><span>${x.msg}${x.msg.includes('not been sent to eTIMS') ? html` <a href="#/items">Register it</a>` : ''}</span></li>`)}</ul></div></div>`}
        <div class="panel"><div class="panel-h"><h2>${inv.type === 'R' ? 'Credit note' : inv.type === 'D' ? 'Debit note' : 'Invoice'} details</h2><span class="muted small">${inv.source === 'import' ? 'Imported' : inv.source === 'credit' ? 'Raised here' : 'Entered here'}</span></div>
          <div class="panel-b"><dl class="kv"><dt>Seller</dt><dd>${c.name} · <span class="code">${c.pin}</span></dd><dt>Buyer</dt><dd>${inv.buyerName || '—'} ${inv.buyerPin ? html`<span class="code">${inv.buyerPin}</span>` : html`<span class="muted">${isExp || S.store.get('customers', inv.customerId)?.export ? 'foreign buyer (no Kenyan PIN)' : 'no PIN (final consumer)'}</span>`}</dd><dt>Date</dt><dd>${fdate(inv.date)}</dd><dt>Payment</dt><dd>${E.PAYMENT_TYPES[inv.payment] || '—'}</dd>${inv.preparedBy ? html`<dt>Prepared by</dt><dd>${inv.preparedBy} · ${fdt(inv.preparedAt)}</dd>` : ''}${inv.approvedBy ? html`<dt>Approved by</dt><dd>${inv.approvedBy} · ${fdt(inv.approvedAt)}</dd>` : ''}${inv.returnNote ? html`<dt>Returned</dt><dd>by ${inv.returnedBy}: ${inv.returnNote}</dd>` : ''}
            ${orig && html`<dt>${inv.type === 'D' ? 'Adds to' : 'Credits'}</dt><dd><a href=${'#/invoices/' + orig.id}>${orig.number}</a> · <span class="code">${orig.signed?.cuInvoiceNo}</span></dd>${inv.type === 'R' ? html`<dt>Reason</dt><dd>${inv.reason} ${E.REFUND_REASONS[inv.reason]}${inv.note ? ` · ${inv.note}` : ''}</dd><dt>Stock</dt><dd>${inv.returnToStock ? 'Goods returned to stock (code 03)' : 'No goods returned'}</dd>` : html`<dt>Reason</dt><dd>${inv.note || '—'}</dd>`}`}</dl></div>
          <${DataTable} sortable=${false} rows=${inv.lines.map((l, i) => ({ ...l, id: i, ...E.lineCalc(l) }))} columns=${[
            { k: 'desc', label: 'Item', m: 'title', render: (l) => html`${l.desc}<br /><span class="code">${l.code || 'no item code'}</span>` },
            { k: 'qty', label: 'Qty', align: 'r', m: 'meta', render: (l) => num(l.qty, 0) }, { k: 'price', label: 'Unit price', align: 'r', fmt: 'money', m: 'meta' },
            { k: 'taxType', label: 'Tax', render: (l) => html`<${TT} t=${l.taxType} />`, m: 'sub' }, { k: 'tax', label: 'VAT', align: 'r', fmt: 'money' }, { k: 'total', label: 'Total', align: 'r', fmt: 'money', m: 'right' }]} />
          <div class="panel-b"><div class="totals"><span>Taxable</span><span>${num(t.taxable)}</span><span>VAT</span><span>${num(t.tax)}</span><span class="t">Total KES</span><span class="t">${num(t.total)}</span></div></div></div>
        ${credits.length > 0 && html`<div class="panel"><div class="panel-h"><h2>Credit notes against this invoice</h2></div><${DataTable} rows=${credits} columns=${cols()} onRow=${(r) => go('invoices/' + r.id)} /></div>`}
      </div>
      <div class="stack">
        <div class="cu-box"><div class="cu-h"><${Icon} n=${inv.signed ? 'i-shield-check' : 'i-shield'} /> Control unit${inv.signed && html`<span class="demo-tag">training</span>`}</div>
          ${inv.signed ? html`<div class="cu-grid"><dl class="cu-kv"><dt>CU invoice no.</dt><dd><b>${inv.signed.cuInvoiceNo}</b></dd><dt>SCU ID</dt><dd>${inv.signed.sdcId}</dd><dt>Receipt no.</dt><dd>${inv.signed.curRcptNo} of ${inv.signed.totRcptNo}</dd><dt>Internal data</dt><dd>${inv.signed.intrlData}</dd><dt>Signature</dt><dd>${inv.signed.rcptSign}</dd><dt>CU date</dt><dd>${inv.signed.sdcDateTime}</dd><dt>MRC</dt><dd>${inv.signed.mrcNo}</dd></dl>
            <div class="qr" aria-label="QR code for KRA verification" dangerouslySetInnerHTML=${{ __html: qrSvg(inv.signed.qr) }}></div></div>` : html`<div class="panel-b muted">Not signed yet. Numbers, signature and QR code appear here once KRA accepts the invoice.</div>`}</div>
        <div class="panel"><div class="panel-h"><h2>Transmission history</h2></div><div class="panel-b">${(inv.attempts || []).length ? html`<ol class="timeline">${inv.attempts.map((a) => html`<li class=${a.code === '000' ? 'ok' : a.timeout || ['921', '999'].includes(a.code) ? 'warn' : 'err'}><b>${a.code}</b> ${a.msg}<br /><span class="muted small">${fdt(a.at)}</span>${a.code !== '000' && E.explain(a.code) ? html`<br /><span class="small">${E.explain(a.code)}</span>` : ''}</li>`)}</ol>` : html`<p class="muted">No attempts yet.</p>`}</div></div>
      </div></div>`;
}

// ---------- manual invoice ----------
export function NewInvoice() {
  const s = S.store; const c = cl();
  const items = op.mine(s, 'items'); const custs = op.mine(s, 'customers');
  const [v, setV] = useState({ number: `${c.prefix}-${String(c.nextNo).padStart(5, '0')}`, date: op.today(s), customerId: '', buyerName: '', buyerPin: '', payment: '06', lines: [{ itemId: '', qty: 1, price: 0, taxType: 'B', discount: 0 }] });
  const set = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const setLine = (i, patch) => setV((o) => ({ ...o, lines: o.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const pickItem = (i, id) => { const it = s.get('items', id); setLine(i, it ? { itemId: it.id, code: it.code, desc: it.name, price: it.price, taxType: it.taxType } : { itemId: '' }); };
  const pickCust = (id) => { const x = s.get('customers', id); setV((o) => ({ ...o, customerId: id, buyerName: x?.name || '', buyerPin: x?.pin || '', b2b: !!x?.b2b, lines: x?.export ? o.lines.map((l) => ({ ...l, taxType: 'C' })) : o.lines })); };
  const draft = { ...v, clientId: c.id, type: 'S', lines: v.lines.filter((l) => l.itemId !== '').map((l) => ({ ...l, itemId: +l.itemId })) };
  const issues = op.checks(s, draft);
  const t = E.docTotals(draft.lines);
  const save = (sendNow) => tryAct(() => {
    if (issues.some((x) => x.level === 'error')) throw new Error(issues.find((x) => x.level === 'error').msg);
    const inv = s.tx(() => { s.update('clients', c.id, { nextNo: c.nextNo + 1 }); return s.insert('invoices', { ...draft, customerId: v.customerId ? +v.customerId : null, status: 'queued', source: 'manual', attempts: [] }); });
    if (sendNow) { const x = op.send(s, inv); toast(x.status === 'signed' ? `Signed: ${x.signed.cuInvoiceNo}` : x.status === 'awaiting' ? `${x.number} is waiting for approval by a finance manager` : x.lastError, x.status === 'signed' || x.status === 'awaiting' ? 'ok' : 'err'); } else toast(`${inv.number} queued`);
    go('invoices/' + inv.id);
  });
  return html`<${PageHead} crumbs=${[{ href: '#/invoices', label: 'Invoices' }]} title="New invoice" actions=${html`<button class="btn" onClick=${() => save(false)}>Save to queue</button><button class="btn primary" onClick=${() => save(true)}><${Icon} n="i-send" /> Save and send</button>`} />
    <div class="cols-2-1"><div class="panel"><div class="panel-b"><div class="grid-form">
      <${Field} label="Invoice number" req><${Input} value=${v.number} onInput=${(x) => set('number', x)} /><//>
      <${Field} label="Date" req><${Input} type="date" value=${v.date} onInput=${(x) => set('date', x)} /><//>
      <${Field} label="Customer"><${Select} value=${v.customerId} onChange=${pickCust} placeholder="Choose a customer" options=${custs.map((x) => ({ value: x.id, label: `${x.name}${x.pin ? ' · ' + x.pin : ''}` }))} /><//>
      <${Field} label="Payment"><${Select} value=${v.payment} onChange=${(x) => set('payment', x)} options=${Object.entries(E.PAYMENT_TYPES).map(([k, l]) => ({ value: k, label: l }))} /><//>
      <${Field} label="Buyer name"><${Input} value=${v.buyerName} onInput=${(x) => set('buyerName', x)} /><//>
      <${Field} label="Buyer KRA PIN" hint="Needed when the buyer will claim input VAT"><${Input} value=${v.buyerPin} onInput=${(x) => set('buyerPin', x.toUpperCase())} /><//>
    </div><hr class="sep" />
    <div class="stack">${v.lines.map((l, i) => html`<div class="mline"><div class="span2"><${Field} label=${`Line ${i + 1}: item`}><${Select} value=${l.itemId} onChange=${(x) => pickItem(i, x)} placeholder="Choose a registered item" options=${items.map((x) => ({ value: x.id, label: `${x.name}${x.registered ? '' : ' (not registered)'}` }))} /><//></div>
      <${Field} label="Quantity"><${Input} type="number" value=${l.qty} onInput=${(x) => setLine(i, { qty: x })} /><//><${Field} label="Unit price excl. VAT"><${Input} type="number" value=${l.price} onInput=${(x) => setLine(i, { price: x })} /><//>
      <${Field} label="Tax type"><${Select} value=${l.taxType} onChange=${(x) => setLine(i, { taxType: x })} options=${Object.values(E.TAX_TYPES).map((x) => ({ value: x.code, label: `${x.code} · ${x.name}` }))} /><//>
      <div class="field"><span class="lbl">Line total</span><b style="line-height:36px">${num(E.lineCalc(l).total)}</b></div>
      ${v.lines.length > 1 && html`<div class="span2"><button class="btn sm ghost" onClick=${() => setV((o) => ({ ...o, lines: o.lines.filter((_, j) => j !== i) }))}><${Icon} n="i-trash-2" /> Remove line</button></div>`}</div>`)}
      <button class="btn" onClick=${() => setV((o) => ({ ...o, lines: [...o.lines, { itemId: '', qty: 1, price: 0, taxType: 'B', discount: 0 }] }))}><${Icon} n="i-plus" /> Add line</button></div>
    <div class="totals"><span>Taxable</span><span>${num(t.taxable)}</span><span>VAT</span><span>${num(t.tax)}</span><span class="t">Total KES</span><span class="t">${num(t.total)}</span></div></div></div>
    <div class="panel"><div class="panel-h"><h2>Checks</h2></div><div class="panel-b">${issues.length ? html`<ul class="issues">${issues.map((x) => html`<li class=${x.level}><${Icon} n=${x.level === 'error' ? 'i-circle-x' : 'i-triangle-alert'} />${x.msg}</li>`)}</ul>` : html`<${Note} tone="ok" icon="i-circle-check">Ready to send.</${Note}>`}</div></div></div>`;
}

function editInvoiceModal(inv) { return openModal((close) => html`<${EditForm} inv=${inv} close=${close} />`, { size: 'lg' }); }
function EditForm({ inv, close }) {{
    const [v, setV] = useState({ number: inv.number, date: inv.date, buyerName: inv.buyerName, buyerPin: inv.buyerPin || '', lines: inv.lines.map((l) => ({ ...l })) });
    const items = S.store.where('items', (x) => x.clientId === inv.clientId);
    const setLine = (i, p) => setV((o) => ({ ...o, lines: o.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) }));
    const draft = { ...inv, ...v, b2b: inv.b2b && !!v.buyerPin ? true : inv.b2b };
    const issues = op.checks(S.store, draft);
    return html`<${ModalHead} title=${`Fix ${inv.number}`} sub="Correct the fields the checks name, then queue it again." close=${close} />
      <div class="modal-body"><div class="grid-form"><${Field} label="Invoice number"><${Input} value=${v.number} onInput=${(x) => setV({ ...v, number: x })} /><//><${Field} label="Date"><${Input} type="date" value=${v.date} onInput=${(x) => setV({ ...v, date: x })} /><//>
        <${Field} label="Buyer name"><${Input} value=${v.buyerName} onInput=${(x) => setV({ ...v, buyerName: x })} /><//><${Field} label="Buyer KRA PIN"><${Input} value=${v.buyerPin} onInput=${(x) => setV({ ...v, buyerPin: x.toUpperCase() })} /><//></div><hr class="sep" />
        <div class="stack">${v.lines.map((l, i) => html`<div class="mline"><div class="span2"><${Field} label=${`Line ${i + 1}`}><${Select} value=${l.itemId ?? ''} onChange=${(x) => { const it = S.store.get('items', x); setLine(i, it ? { itemId: it.id, code: it.code, desc: it.name, taxType: l.taxType || it.taxType } : { itemId: null }); }} placeholder=${`Not matched: ${l.desc}`} options=${items.map((x) => ({ value: x.id, label: x.name }))} /><//></div>
          <${Field} label="Quantity"><${Input} type="number" value=${l.qty} onInput=${(x) => setLine(i, { qty: x })} /><//><${Field} label="Tax type"><${Select} value=${l.taxType} onChange=${(x) => setLine(i, { taxType: x })} options=${Object.values(E.TAX_TYPES).map((x) => ({ value: x.code, label: `${x.code} · ${x.name}` }))} /><//></div>`)}</div>
        ${issues.length > 0 && html`<ul class="issues" style="margin-top:12px">${issues.map((x) => html`<li class=${x.level}>${x.msg}</li>`)}</ul>`}</div>
      <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" onClick=${() => close(v)}>Save and queue</button></div>`;
}}

function creditModal(orig) { return openModal((close) => html`<${CreditForm} orig=${orig} close=${close} />`, { size: 'lg' }); }
function CreditForm({ orig, close }) {{
    const credits = S.store.where('invoices', (x) => x.type === 'R' && x.origId === orig.id && x.status === 'signed');
    const lim = E.creditLimit(orig, credits);
    const [reason, setReason] = useState('');
    const [full, setFull] = useState(true);
    const [qty, setQty] = useState(orig.lines.map((l, i) => lim.lines[i].qty));
    const [price, setPrice] = useState(orig.lines.map((l) => l.price));
    const [ret, setRet] = useState(false); const [note, setNote] = useState('');
    const lines = orig.lines.map((l, i) => ({ ...l, origLine: i, qty: full ? lim.lines[i].qty : +qty[i] || 0, price: full ? l.price : +price[i] || 0 })).filter((l) => l.qty > 0);
    const tot = E.docTotals(lines).total;
    const over = lines.some((l) => l.qty > lim.lines[l.origLine].qty || l.price > orig.lines[l.origLine].price) || tot - lim.total > 0.005;
    const err = !reason ? 'Choose a reason' : !lines.length ? 'Nothing to credit' : over ? 'A credit note cannot exceed the original quantities, prices or the amount left to credit' : '';
    return html`<${ModalHead} title=${`Credit note for ${orig.number}`} sub=${`Left to credit: KES ${num(lim.total)} · original CU no. ${orig.signed?.cuInvoiceNo}`} close=${close} />
      <div class="modal-body"><div class="grid-form"><${Field} label="KRA reason" req><${Select} value=${reason} onChange=${setReason} placeholder="Choose a reason" options=${Object.entries(E.reasonsFor((op.device(S.store, orig.clientId) || {}).kind)).map(([k, l]) => ({ value: k, label: `${k} · ${l}` }))} /><//>
        <div class="field"><span class="lbl">Type</span><div class="btn-group" role="group" aria-label="Credit note type"><button class=${'btn' + (full ? ' on' : '')} aria-pressed=${full} onClick=${() => setFull(true)}>Full</button><button class=${'btn' + (!full ? ' on' : '')} aria-pressed=${!full} onClick=${() => setFull(false)}>Partial</button></div></div>
        <${Field} label="Note" span="2"><${Input} value=${note} onInput=${setNote} placeholder="For your records" /><//></div>
        ${!full && html`<div class="stack" style="margin-top:12px">${orig.lines.map((l, i) => html`<div class="mline"><div class="span2"><b>${l.desc}</b> <span class="muted small">up to ${num(lim.lines[i].qty, 0)} at ${num(l.price)}</span></div><${Field} label="Quantity to credit"><${Input} type="number" value=${qty[i]} onInput=${(x) => setQty(qty.map((q, j) => (j === i ? x : q)))} /><//><${Field} label="Unit price"><${Input} type="number" value=${price[i]} onInput=${(x) => setPrice(price.map((q, j) => (j === i ? x : q)))} /><//></div>`)}</div>`}
        <label class="check"><input type="checkbox" checked=${ret} onChange=${(e) => setRet(e.target.checked)} /> Goods came back into stock (reported as stock in, code 03)</label>
        <div class="totals"><span class="t">Credit total</span><span class="t">${num(tot)}</span></div>
        ${err && reason && html`<p class="form-err"><${Icon} n="i-circle-alert" /> ${err}</p>`}</div>
      <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" disabled=${!!err} onClick=${() => close({ reason, lines: lines.map((l) => ({ ...l, price: r2(l.price) })), returnToStock: ret, note })}>Sign credit note</button></div>`;
}}
export { exportXlsx };
