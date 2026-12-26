// Inventory: transfers, products, FIFO/average valuation, reorder rules, moves, warehouses.
import { html, Icon, useState, PageHead, Field, Select, Input, StatusBar, Badge, DataTable, Stat, go, toast, tryAct, confirmBox, editRecord, openModal, ModalHead, num, fdate, printDoc, esc } from '../shared/ui.js';
import { ListPage, exportXlsx } from './list.js';
import { S, pName, prod, today, StateBadge, projectOptions, projName, company } from './common.js';
import * as op from '../core/erp-ops.js';
import { importCsv } from './sales.js';
import { accountBalance } from '../core/ledger.js';
import { r2, sum } from '../core/util.js';

const TYPE = { in: 'Receipt', out: 'Delivery', internal: 'Internal transfer', issue: 'Issue to job', adjust: 'Stock count' };
const whName = (id) => S.store.get('warehouses', id)?.name || '';

export function Overview() {
  const st = S.store; const t = today();
  const ready = st.where('pickings', (p) => p.state === 'ready');
  const card = (type, label, icon) => { const list = ready.filter((p) => p.type === type); const late = list.filter((p) => p.scheduledDate < t).length;
    return html`<a class="op-card" href=${`#/inventory/transfers?type=${type}`}><div class="row"><${Icon} n=${icon} /><b>${label}</b></div><div class="op-n">${list.length}<span> to process</span></div>${late ? html`<${Badge} tone="red">${late} late<//>` : html`<span class="small muted">On schedule</span>`}</a>`; };
  const low = op.replenishment(st);
  const value = sum(st.all('layers'), (l) => l.remainingValue);
  return html`<${PageHead} title="Inventory overview" actions=${html`<button class="btn" onClick=${() => newTransfer('internal')}><${Icon} n="i-arrow-left-right" /> Transfer</button><button class="btn" onClick=${() => newTransfer('issue')}><${Icon} n="i-hard-hat" /> Issue to job</button><button class="btn" onClick=${() => newTransfer('adjust')}><${Icon} n="i-clipboard-check" /> Stock count</button>`} />
    <div class="op-cards">${card('in', 'Receipts', 'i-package-plus')}${card('out', 'Deliveries', 'i-truck')}${card('internal', 'Internal transfers', 'i-arrow-left-right')}</div>
    <div class="stats"><${Stat} label="Stock value" value=${num(value, 0)} sub="KES at FIFO / average cost" onClick=${() => go('inventory/valuation')} /><${Stat} label="Below reorder level" value=${low.length} tone=${low.length ? 'warn' : 'ok'} onClick=${() => go('inventory/replenish')} /><${Stat} label="Stocked products" value=${st.where('products', (p) => p.type === 'product').length} /><${Stat} label="Warehouses" value=${st.all('warehouses').length} /></div>
    ${low.length > 0 && html`<div class="panel"><div class="panel-h"><h3>Needs reordering</h3><a href="#/inventory/replenish">Replenishment</a></div><div class="panel-b"><ul class="plain">${low.slice(0, 6).map((r) => html`<li><a href=${`#/inventory/products/${r.product.id}`}>${r.product.name}</a><span class="muted small"> ${r.warehouse.code} · forecast ${num(r.forecast, 0)}, minimum ${r.min}</span><b class="r">order ${num(r.orderQty, 0)}</b></li>`)}</ul></div></div>`}`;
}

export function Transfers({ route }) {
  const rows = S.store.all('pickings').slice().reverse();
  const t = route.query.type;
  return html`<${ListPage} title="Transfers" rows=${rows} search=${(p) => `${p.name} ${p.origin || ''} ${pName(p.partnerId)}`} onRow=${(p) => go(`inventory/transfers/${p.id}`)} defaultFilter=${t ? 'type-' + t : 'ready'}
    filters=${[{ value: 'ready', label: 'To process', fn: (p) => p.state === 'ready' }, { value: 'late', label: 'Late', fn: (p) => p.state === 'ready' && p.scheduledDate < today() }, ...Object.entries(TYPE).map(([k, l]) => ({ value: 'type-' + k, label: l, fn: (p) => p.type === k }))]}
    actions=${html`<button class="btn primary" onClick=${() => newTransfer('internal')}><${Icon} n="i-plus" /> New transfer</button>`}
    columns=${[{ k: 'name', label: 'Reference', m: 'title', render: (p) => html`<span class="mono">${p.name}</span>` }, { k: 'type', label: 'Type', val: (p) => TYPE[p.type], m: 'sub' }, { k: 'p', label: 'Partner / job', val: (p) => (p.partnerId ? pName(p.partnerId) : projName(p.projectId) || (p.destWarehouseId ? `To ${whName(p.destWarehouseId)}` : '')), m: 'sub' }, { k: 'scheduledDate', label: 'Scheduled', fmt: 'date' }, { k: 'origin', label: 'Source', val: (p) => p.origin || '' }, { k: 'state', label: 'Status', render: (p) => (p.state === 'ready' && p.scheduledDate < today() ? html`<${Badge} tone="red">Late<//>` : html`<${StateBadge} s=${p.state} />`), m: 'right' }]} />`;
}

export function PickingForm({ id }) {
  const st = S.store; const pk = st.get('pickings', id); if (!pk) return html`<p>Not found.</p>`;
  const [done, setDone] = useState(pk.lines.map((l) => l.done ?? l.qty));
  const qn = (x) => num(x, Number.isInteger(+x) ? 0 : 2);
  const validate = async () => {
    let d = done.map((x) => +x || 0);
    if (['out', 'issue'].includes(pk.type)) { // not enough stock: offer to send what is there and keep the rest on a backorder
      const left = new Map(); const short = [];
      d = d.map((q, i) => { const l = pk.lines[i]; const p0 = prod(l.productId); if (p0.type !== 'product') return q; if (!left.has(l.productId)) left.set(l.productId, Math.max(0, op.onHand(st, l.productId, pk.warehouseId))); const a = left.get(l.productId); const take = Math.min(q, a); left.set(l.productId, a - take); if (take < q) short.push(`${p0.name}: ${qn(take)} of ${qn(q)} ${p0.uom || ''}`.trim()); return take; });
      if (short.length) { if (!(await confirmBox('Not enough stock for the full delivery', `Deliver what is in stock now and keep the rest on a backorder for when stock arrives? ${short.join('; ')}.`, 'Deliver what is in stock'))) return; setDone(d); }
      if (d.every((q, i) => !q && prod(pk.lines[i].productId).type === 'product')) return toast('Nothing in stock to deliver yet. Receive stock first, then validate.', 'err');
    }
    const r = tryAct(() => st.tx(() => { pk.lines.forEach((l, i) => (l.done = d[i])); op.validatePicking(st, pk.id, today()); return true; }), `${TYPE[pk.type]} validated${pk.type === 'in' ? '; stock valued at the order price' : pk.type === 'out' || pk.type === 'issue' ? '; cost of sales posted' : ''}`);
    if (r && st.get('pickings', pk.id).backorderId) toast(`Backorder ${st.get('pickings', st.get('pickings', pk.id).backorderId).name} holds the rest`);
  };
  const print = () => { const c = company(); printDoc(`Delivery note ${pk.name}`, `<div class="doc-head"><div><b style="font-size:17px">${esc(c.name)}</b><br />${esc(c.address)}<br />${esc(c.phone)}</div><div><h1>${pk.type === 'in' ? 'Goods received note' : 'Delivery note'}</h1><div class="doc-meta"><span>Reference</span><b>${pk.name}</b><span>Date</span><b>${fdate(pk.doneDate || pk.scheduledDate)}</b><span>Source</span><b>${esc(pk.origin || '')}</b></div></div></div>
    <p><b>${esc(pName(pk.partnerId))}</b></p><table><thead><tr><th>Product</th><th>SKU</th><th class="r">Quantity</th><th>Unit</th></tr></thead><tbody>${pk.lines.map((l) => `<tr><td>${esc(prod(l.productId).name)}</td><td>${prod(l.productId).sku}</td><td class="r">${num(l.done ?? l.qty)}</td><td>${prod(l.productId).uom}</td></tr>`).join('')}</tbody></table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:50px"><div style="border-top:1px solid #333;padding-top:4px">Issued by (name, signature)</div><div style="border-top:1px solid #333;padding-top:4px">Received by (name, ID no., signature)</div></div>`); };
  const ready = pk.state === 'ready';
  return html`<${PageHead} crumbs=${[{ label: 'Transfers', href: '#/inventory/transfers' }]} title=${pk.name} actions=${html`${ready && html`<button class="btn primary" onClick=${validate}><${Icon} n="i-check" /> Validate</button><button class="btn ghost" onClick=${async () => { if (await confirmBox('Cancel this transfer?', '', 'Cancel transfer', true)) st.update('pickings', pk.id, { state: 'cancel' }); }}>Cancel</button>`}<button class="btn" onClick=${print}><${Icon} n="i-printer" /> Print</button>`}>
    <div class="row"><${StatusBar} steps=${[{ k: 'ready', label: 'Ready' }, { k: 'done', label: 'Done' }]} current=${pk.state} />${pk.state === 'cancel' && html`<${Badge} tone="red">Cancelled<//>`}${pk.moveId && html`<a class="smart" href=${`#/accounting/entries/${pk.moveId}`}><${Icon} n="i-book-open" /><span>Valuation entry</span></a>`}</div><//>
    <div class="panel"><div class="panel-b"><dl class="kv"><dt>Type</dt><dd>${TYPE[pk.type]}</dd>${pk.partnerId && html`<dt>${pk.type === 'in' ? 'Vendor' : 'Customer'}</dt><dd>${pName(pk.partnerId)}</dd>`}<dt>Warehouse</dt><dd>${whName(pk.warehouseId)}${pk.destWarehouseId ? ` → ${whName(pk.destWarehouseId)}` : ''}</dd>${pk.projectId && html`<dt>Job</dt><dd><a href=${`#/projects/jobs/${pk.projectId}`}>${projName(pk.projectId)}</a></dd>`}<dt>Scheduled</dt><dd>${fdate(pk.scheduledDate)}</dd>${pk.doneDate && html`<dt>Done</dt><dd>${fdate(pk.doneDate)}</dd>`}${pk.origin && html`<dt>Source</dt><dd>${pk.origin}</dd>`}</dl></div></div>
    <div style="margin-top:14px"><${DataTable} sortable=${false} rows=${pk.lines.map((l, i) => ({ ...l, id: i }))} columns=${[{ k: 'p', label: 'Product', m: 'title', render: (l) => html`<a href=${`#/inventory/products/${l.productId}`}>${prod(l.productId).name}</a>` },
      { k: 'oh', label: 'On hand', align: 'r', val: (l) => op.onHand(st, l.productId, pk.warehouseId), fmt: 'money', m: 'sub' }, { k: 'qty', label: pk.type === 'adjust' ? 'Counted' : 'Demand', align: 'r', fmt: 'money' },
      { k: 'done', label: pk.type === 'adjust' ? 'Counted quantity' : 'Done', align: 'r', m: 'right', render: (l) => (ready ? html`<input class="inp sm" style="width:90px;text-align:right" type="number" value=${done[l.id]} onInput=${(e) => setDone(done.map((d, j) => (j === l.id ? e.target.value : d)))} aria-label="Done quantity" />` : num(l.done ?? l.qty)) },
      ...(pk.type === 'adjust' && !ready ? [{ k: 'diff', label: 'Difference', align: 'r', fmt: 'money' }] : []), { k: 'uom', label: 'Unit', val: (l) => prod(l.productId).uom }]} /></div>`;
}

export function newTransfer(type) {
  return openModal((close) => html`<${TransferForm} type=${type} close=${close} />`, { size: 'lg' });
}
function TransferForm({ type: t0, close }) {
  const st = S.store;
  const [v, setV] = useState({ type: t0, warehouseId: st.all('warehouses')[0].id, destWarehouseId: st.all('warehouses')[1]?.id, projectId: '', date: today(), lines: [{ productId: '', qty: 1 }] });
  const set = (k, x) => setV({ ...v, [k]: x });
  const prods = st.where('products', (p) => p.type === 'product').map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }));
  const submit = () => tryAct(() => {
    const lines = v.lines.filter((l) => l.productId).map((l) => ({ productId: +l.productId, qty: +l.qty }));
    if (!lines.length) throw new Error('Add a product');
    if (v.type === 'issue' && !v.projectId) throw new Error('Choose the job');
    const pk = op.createPicking(st, { type: v.type, warehouseId: +v.warehouseId, destWarehouseId: v.type === 'internal' ? +v.destWarehouseId : null, projectId: v.projectId ? +v.projectId : null, origin: v.type === 'issue' ? projName(+v.projectId) : v.type === 'adjust' ? 'Stock count' : '', scheduledDate: v.date, lines });
    close(true); go(`inventory/transfers/${pk.id}`);
  }, 'Transfer created. Check the quantities and validate.');
  return html`<${ModalHead} title=${{ internal: 'Internal transfer', issue: 'Issue materials to a job', adjust: 'Stock count' }[v.type]} sub=${v.type === 'adjust' ? 'Enter the counted quantity; the difference posts to stock count adjustments.' : v.type === 'issue' ? 'Materials leave stock at cost and are charged to the job.' : 'Moves stock between warehouses without changing its value.'} close=${close} />
    <div class="modal-body"><div class="grid-form">
      <${Field} label="Type"><${Select} value=${v.type} onChange=${(x) => set('type', x)} options=${[{ value: 'internal', label: 'Internal transfer' }, { value: 'issue', label: 'Issue to job' }, { value: 'adjust', label: 'Stock count' }]} /><//>
      <${Field} label=${v.type === 'internal' ? 'From warehouse' : 'Warehouse'}><${Select} value=${v.warehouseId} onChange=${(x) => set('warehouseId', +x)} options=${st.all('warehouses').map((w) => ({ value: w.id, label: w.name }))} /><//>
      ${v.type === 'internal' && html`<${Field} label="To warehouse"><${Select} value=${v.destWarehouseId} onChange=${(x) => set('destWarehouseId', +x)} options=${st.all('warehouses').map((w) => ({ value: w.id, label: w.name }))} /><//>`}
      ${v.type === 'issue' && html`<${Field} label="Job"><${Select} value=${v.projectId} onChange=${(x) => set('projectId', x)} options=${projectOptions()} placeholder="Choose a job" /><//>`}
      <${Field} label="Date"><${Input} type="date" value=${v.date} onInput=${(x) => set('date', x)} /><//></div>
      <div class="stack" style="margin-top:14px">${v.lines.map((l, i) => html`<div class="row"><div class="grow" style="min-width:200px"><${Select} value=${l.productId} onChange=${(x) => set('lines', v.lines.map((y, j) => (j === i ? { ...y, productId: x, qty: v.type === 'adjust' ? op.onHand(st, +x, v.warehouseId) : y.qty } : y)))} options=${prods} placeholder="Product" /></div>
        <div style="width:110px"><${Input} type="number" value=${l.qty} onInput=${(x) => set('lines', v.lines.map((y, j) => (j === i ? { ...y, qty: x } : y)))} aria-label="Quantity" /></div>${l.productId && html`<span class="small muted">on hand ${num(op.onHand(st, +l.productId, v.warehouseId), 0)}</span>`}</div>`)}
        <button class="btn sm" style="justify-self:start" onClick=${() => set('lines', [...v.lines, { productId: '', qty: 1 }])}><${Icon} n="i-plus" /> Add product</button></div></div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" onClick=${submit}>Create</button></div>`;
}

const prodFields = [{ k: 'name', label: 'Name', req: true, span: 2 }, { k: 'sku', label: 'SKU', req: true }, { k: 'barcode', label: 'Barcode' }, { k: 'type', label: 'Type', type: 'select', options: [{ value: 'product', label: 'Stocked product' }, { value: 'consu', label: 'Consumable' }, { value: 'service', label: 'Service' }], placeholder: null },
  { k: 'categ', label: 'Category' }, { k: 'uom', label: 'Unit of measure' }, { k: 'salePrice', label: 'Sales price (KES, excl. VAT)', type: 'number' }, { k: 'purchasePrice', label: 'Purchase price (KES, excl. VAT)', type: 'number' },
  { k: 'saleTax', label: 'Sales tax', type: 'select', options: [{ value: 'VAT16', label: 'VAT 16%' }, { value: 'ZR', label: 'Zero-rated' }, { value: 'EX', label: 'Exempt' }], placeholder: null },
  { k: 'costMethod', label: 'Costing method', type: 'select', options: [{ value: 'fifo', label: 'FIFO' }, { value: 'average', label: 'Average cost (AVCO)' }], placeholder: null, show: (v) => v.type === 'product' },
  { k: 'reorderMin', label: 'Reorder minimum', type: 'number', show: (v) => v.type === 'product' }, { k: 'reorderMax', label: 'Reorder maximum', type: 'number', show: (v) => v.type === 'product' },
  { k: 'vendorId', label: 'Preferred vendor', type: 'select', num: true, options: () => S.store.where('partners', (p) => p.supplier).map((p) => ({ value: p.id, label: p.name })) }];
export async function editProduct(rec) {
  const v = await editRecord({ title: rec ? `Edit ${rec.name}` : 'New product', fields: prodFields, value: rec || { type: 'product', costMethod: 'fifo', saleTax: 'VAT16', purchaseTax: 'PVAT16', uom: 'pc' }, validate: (v) => (S.store.find('products', (p) => p.sku === v.sku && p.id !== rec?.id) ? 'That SKU is already used' : '') });
  if (!v) return;
  if (rec) { if (rec.costMethod !== v.costMethod && op.stockQtyValued(S.store, rec.id) > 0) { toast('Costing method can only change when the product has no stock', 'err'); v.costMethod = rec.costMethod; } S.store.update('products', rec.id, v); toast('Product saved'); }
  else { const p = S.store.insert('products', { ...v, cost: v.purchasePrice || 0, active: true, incomeAccount: v.type === 'service' ? '4010' : '4000', expenseAccount: '5000', purchaseTax: 'PVAT16' }); go(`inventory/products/${p.id}`); toast('Product created'); }
}
export function Products() {
  const st = S.store; const whs = st.all('warehouses');
  const rows = st.where('products', (p) => p.active !== false);
  const xlsx = (r) => exportXlsx('products.xlsx', [{ name: 'Products', title: 'Products and stock', subtitle: `${company().name} · ${fdate(today())}`, columns: [{ header: 'SKU', width: 12 }, { header: 'Product', width: 40 }, { header: 'Type', width: 10 }, { header: 'Unit', width: 9 }, ...whs.map((w) => ({ header: `On hand ${w.code}`, fmt: 'qty', sum: true })), { header: 'Total on hand', fmt: 'qty', sum: true }, { header: 'Unit cost', fmt: 'money' }, { header: 'Stock value', fmt: 'money', sum: true }, { header: 'Sales price', fmt: 'money' }, { header: 'Margin %', fmt: 'pct' }],
    rows: r.map((p) => { const n = whs.length; const c = (i) => String.fromCharCode(69 + i); return [p.sku, p.name, p.type, p.uom, ...whs.map((w) => (p.type === 'product' ? op.onHand(st, p.id, w.id) : 0)), { f: `SUM(E{r}:${c(n - 1)}{r})` }, op.unitCost(st, p.id), { f: `${c(n)}{r}*${c(n + 1)}{r}` }, p.salePrice, { f: `IF(${c(n + 3)}{r}=0,0,(${c(n + 3)}{r}-${c(n + 1)}{r})/${c(n + 3)}{r})` }]; }), total: 'Total' }]);
  return html`<${ListPage} title="Products" rows=${rows} search=${(p) => `${p.sku} ${p.name} ${p.categ} ${p.barcode || ''}`} onRow=${(p) => go(`inventory/products/${p.id}`)} xlsx=${xlsx}
    filters=${[{ value: 'product', label: 'Stocked', fn: (p) => p.type === 'product' }, { value: 'service', label: 'Services', fn: (p) => p.type === 'service' }, { value: 'low', label: 'Below minimum', fn: (p) => p.type === 'product' && p.reorderMin != null && op.onHand(st, p.id) < p.reorderMin }]}
    actions=${html`<button class="btn primary" onClick=${() => editProduct()}><${Icon} n="i-plus" /> New product</button><button class="btn" onClick=${() => importCsv('products')}><${Icon} n="i-upload" /> Import</button>`}
    columns=${[{ k: 'sku', label: 'SKU', render: (p) => html`<span class="mono">${p.sku}</span>`, m: 'sub' }, { k: 'name', label: 'Product', m: 'title' }, { k: 'categ', label: 'Category' }, ...whs.map((w) => ({ k: 'w' + w.id, label: w.code, align: 'r', val: (p) => (p.type === 'product' ? op.onHand(st, p.id, w.id) : null), render: (p) => (p.type === 'product' ? num(op.onHand(st, p.id, w.id), 0) : '') })),
      { k: 'oh', label: 'On hand', align: 'r', m: 'right', val: (p) => (p.type === 'product' ? op.onHand(st, p.id) : 0), render: (p) => (p.type === 'product' ? html`${num(op.onHand(st, p.id), 0)} <span class="muted small">${p.uom}</span>` : html`<span class="muted small">${p.type === 'service' ? 'Service' : 'Consumable'}</span>`) },
      { k: 'cost', label: 'Unit cost', align: 'r', val: (p) => op.unitCost(st, p.id), fmt: 'money' }, { k: 'salePrice', label: 'Sales price', align: 'r', fmt: 'money' }]} />`;
}
export function ProductForm({ id }) {
  const st = S.store; const p = st.get('products', id); if (!p) return html`<p>Not found.</p>`;
  const moves = st.where('stockMoves', (m) => m.productId === p.id).slice().reverse();
  const loc = (lid) => st.get('locations', lid)?.name;
  const layers = st.where('layers', (l) => l.productId === p.id && l.remainingQty > 0);
  return html`<${PageHead} crumbs=${[{ label: 'Products', href: '#/inventory/products' }]} title=${p.name} actions=${html`<button class="btn" onClick=${() => editProduct(p)}><${Icon} n="i-pencil" /> Edit</button>${p.type === 'product' && html`<button class="btn" onClick=${() => newTransfer('adjust')}>Count stock</button>`}<button class="btn ghost" onClick=${() => { st.update('products', p.id, { active: false }); go('inventory/products'); toast('Product archived'); }}>Archive</button>`} />
    ${p.type === 'product' && html`<div class="stats">${st.all('warehouses').map((w) => { const f = op.forecast(st, p.id, w.id); return html`<${Stat} label=${w.name} value=${`${num(op.onHand(st, p.id, w.id), 0)} ${p.uom}`} sub=${`Forecast ${num(f.forecast, 0)} · in ${num(f.incoming, 0)} · out ${num(f.outgoing, 0)}`} />`; })}<${Stat} label="Stock value" value=${num(op.stockValue(st, p.id))} sub=${`${p.costMethod === 'average' ? 'Average' : 'FIFO'} unit cost ${num(op.unitCost(st, p.id))}`} /></div>`}
    <div class="cols-2-1"><div>${p.type === 'product' && html`<h3 style="margin-bottom:8px">Stock moves</h3><${DataTable} rows=${moves.slice(0, 80)} columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'ref', label: 'Reference', m: 'title' }, { k: 'from', label: 'From', val: (m) => loc(m.from), m: 'sub' }, { k: 'to', label: 'To', val: (m) => loc(m.to), m: 'sub' }, { k: 'qty', label: 'Quantity', align: 'r', fmt: 'money', m: 'right' }, { k: 'value', label: 'Value', align: 'r', fmt: 'money' }]} />`}
      ${p.type === 'product' && p.costMethod === 'fifo' && html`<h3 style="margin:16px 0 8px">Open FIFO layers</h3><${DataTable} rows=${layers} columns=${[{ k: 'date', label: 'Received', fmt: 'date', m: 'sub' }, { k: 'ref', label: 'Reference', m: 'title' }, { k: 'unitCost', label: 'Unit cost', align: 'r', fmt: 'money' }, { k: 'remainingQty', label: 'Remaining', align: 'r', fmt: 'money', sum: true }, { k: 'remainingValue', label: 'Value', align: 'r', fmt: 'money', sum: true, m: 'right' }]} />`}</div>
      <div class="panel"><div class="panel-h"><h3>Details</h3></div><div class="panel-b"><dl class="kv"><dt>SKU</dt><dd class="mono">${p.sku}</dd><dt>Barcode</dt><dd class="mono">${p.barcode || '—'}</dd><dt>Category</dt><dd>${p.categ}</dd><dt>Type</dt><dd>${{ product: 'Stocked product', consu: 'Consumable', service: 'Service' }[p.type]}</dd><dt>Sales price</dt><dd>KES ${num(p.salePrice)} + ${p.saleTax === 'VAT16' ? 'VAT 16%' : p.saleTax === 'EX' ? 'exempt' : 'zero-rated'}</dd><dt>Purchase price</dt><dd>KES ${num(p.purchasePrice)}</dd>${p.type === 'product' && html`<dt>Reorder rule</dt><dd>${p.reorderMin != null ? `min ${p.reorderMin}, max ${p.reorderMax} (Mombasa Road at 35%)` : 'None'}</dd>`}<dt>Vendor</dt><dd>${p.vendorId ? pName(p.vendorId) : '—'}</dd></dl></div></div></div>`;
}

export function Valuation() {
  const st = S.store;
  const rows = st.where('products', (p) => p.type === 'product').map((p) => ({ id: p.id, p, qty: op.stockQtyValued(st, p.id), value: op.stockValue(st, p.id), unit: op.unitCost(st, p.id) }));
  const total = sum(rows, (r) => r.value); const gl = accountBalance(st, '1300');
  const xlsx = () => exportXlsx('stock-valuation.xlsx', [{ name: 'Valuation', title: 'Stock valuation', subtitle: `${company().name} · as at ${fdate(today())} · KES`, columns: [{ header: 'SKU', width: 12 }, { header: 'Product', width: 40 }, { header: 'Method', width: 10 }, { header: 'Quantity', fmt: 'qty', sum: true }, { header: 'Unit cost', fmt: 'money' }, { header: 'Value', fmt: 'money', sum: true }, { header: 'Share of total', fmt: 'pct' }],
    rows: rows.map((r) => [r.p.sku, r.p.name, r.p.costMethod.toUpperCase(), r.qty, { f: 'IF(D{r}=0,0,F{r}/D{r})' }, r.value, { f: 'IF(F{tot}=0,0,F{r}/F{tot})' }]), total: 'Total', after: [['Inventory account 1300 (ledger)', null, null, null, null, gl], ['Difference (should be zero)', null, null, null, null, { f: 'ROUND(F{tot}-F{a},2)' }]] }]);
  return html`<${PageHead} title="Stock valuation" actions=${html`<button class="btn" onClick=${xlsx}><${Icon} n="i-file-spreadsheet" /> Excel</button>`} />
    <div class=${'note ' + (Math.abs(total - gl) < 0.05 ? 'ok' : 'err')} style="margin-bottom:12px"><${Icon} n="i-scale" />Valuation ${num(total)} ${Math.abs(total - gl) < 0.05 ? 'agrees with' : 'differs from'} the inventory account (1300) balance of ${num(gl)}.</div>
    <${DataTable} rows=${rows} onRow=${(r) => go(`inventory/products/${r.id}`)} columns=${[{ k: 'sku', label: 'SKU', val: (r) => r.p.sku, m: 'sub' }, { k: 'n', label: 'Product', val: (r) => r.p.name, m: 'title' }, { k: 'm', label: 'Method', val: (r) => (r.p.costMethod === 'average' ? 'AVCO' : 'FIFO') }, { k: 'qty', label: 'Quantity', align: 'r', fmt: 'money', sum: true }, { k: 'unit', label: 'Unit cost', align: 'r', fmt: 'money' }, { k: 'value', label: 'Value', align: 'r', fmt: 'money', sum: true, m: 'right' }]} />`;
}

export function Replenish() {
  const st = S.store; const rows = op.replenishment(st).map((r, i) => ({ ...r, id: i }));
  const [sel, setSel] = useState(rows.map((r) => r.id));
  const order = () => { const items = rows.filter((r) => sel.includes(r.id)); if (!items.length) return toast('Select at least one line', 'err'); const pos = op.createRfqFromReorder(st, items, today()); toast(`${pos.length} request${pos.length > 1 ? 's' : ''} for quotation created`); go('purchase/rfqs'); };
  return html`<${PageHead} title="Replenishment" actions=${rows.length > 0 && html`<button class="btn primary" onClick=${order}><${Icon} n="i-shopping-cart" /> Order selected (${sel.length})</button>`} />
    <p class="muted small">Forecast = on hand + incoming receipts − waiting deliveries. Lines appear when the forecast falls below the reorder minimum; the suggested quantity brings it back to the maximum.</p>
    <${DataTable} rows=${rows} empty="Every product is above its reorder minimum." columns=${[{ k: 's', label: '', sort: false, render: (r) => html`<label class="cbx" aria-label="Select"><input type="checkbox" checked=${sel.includes(r.id)} onChange=${(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))} aria-label="Select" /></label>` }, { k: 'p', label: 'Product', m: 'title', val: (r) => r.product.name }, { k: 'w', label: 'Warehouse', val: (r) => r.warehouse.code, m: 'sub' }, { k: 'onHand', label: 'On hand', align: 'r', fmt: 'money' }, { k: 'forecast', label: 'Forecast', align: 'r', fmt: 'money', m: 'sub' }, { k: 'min', label: 'Min', align: 'r' }, { k: 'max', label: 'Max', align: 'r' }, { k: 'v', label: 'Vendor', val: (r) => pName(r.vendorId) }, { k: 'orderQty', label: 'To order', align: 'r', fmt: 'money', m: 'right' }]} />`;
}
export function Moves() {
  const st = S.store; const rows = st.all('stockMoves').slice().reverse();
  const loc = (id) => st.get('locations', id)?.name;
  return html`<${ListPage} title="Moves history" rows=${rows} search=${(m) => `${m.ref} ${prod(m.productId)?.name}`} columns=${[{ k: 'date', label: 'Date', fmt: 'date', m: 'meta' }, { k: 'ref', label: 'Reference', m: 'sub' }, { k: 'p', label: 'Product', val: (m) => prod(m.productId)?.name, m: 'title' }, { k: 'from', label: 'From', val: (m) => loc(m.from) }, { k: 'to', label: 'To', val: (m) => loc(m.to) }, { k: 'qty', label: 'Quantity', align: 'r', fmt: 'money', m: 'right' }, { k: 'value', label: 'Value (KES)', align: 'r', fmt: 'money' }]} />`;
}
export function Warehouses() {
  const st = S.store;
  const add = async (w) => { const v = await editRecord({ title: w ? 'Edit warehouse' : 'New warehouse', fields: [{ k: 'name', label: 'Name', req: true }, { k: 'code', label: 'Short code', req: true, hint: 'Three letters, used in transfer references' }, { k: 'address', label: 'Address', span: 2 }, { k: 'reorderFactor', label: 'Reorder levels as a share of the main store', type: 'number', step: '0.05', hint: '1 = same as the main store' }], value: w || { reorderFactor: 0.5 } });
    if (!v) return; if (w) st.update('warehouses', w.id, v); else { const n = st.insert('warehouses', { ...v, code: v.code.toUpperCase().slice(0, 4) }); st.insert('locations', { name: `${n.code}/Stock`, type: 'internal', warehouseId: n.id }); } toast('Warehouse saved'); };
  return html`<${PageHead} title="Warehouses" actions=${html`<button class="btn primary" onClick=${() => add()}><${Icon} n="i-plus" /> New warehouse</button>`} />
    <${DataTable} rows=${st.all('warehouses')} onRow=${add} columns=${[{ k: 'name', label: 'Warehouse', m: 'title' }, { k: 'code', label: 'Code', m: 'sub' }, { k: 'address', label: 'Address', m: 'sub' }, { k: 'v', label: 'Stock lines', align: 'r', val: (w) => st.where('products', (p) => p.type === 'product' && op.onHand(st, p.id, w.id) > 0).length, m: 'right' }]} />`;
}
