// Shared UI kit (Preact + htm), copied from the Pentarch suite kit for this product.
import { h, render, Fragment } from 'preact';
import { useState, useEffect, useMemo, useRef, useCallback } from 'preact/hooks';
import htm from 'htm';
import { ICONS } from './icons.gen.js';
import { num, money, fdate, esc } from '../core/util.js';

export const html = htm.bind(h);
export { h, render, Fragment, useState, useEffect, useMemo, useRef, useCallback };

// ---------- icons ----------
export function Icon({ n, size = 16, cls = '' }) {
  const body = ICONS[n.replace(/^i-/, '')] || '';
  return html`<svg class=${'ic ' + cls} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: body }}></svg>`;
}

// ---------- store hook ----------
export function useStore(store) {
  const [, set] = useState(0);
  useEffect(() => store.subscribe((v) => set(v)), [store]);
  return store;
}

// ---------- router (hash) ----------
const routeSubs = new Set();
export function parseHash() { const p = (location.hash || '#/').slice(2).split('?'); return { parts: p[0].split('/').filter(Boolean).map(decodeURIComponent), query: Object.fromEntries(new URLSearchParams(p[1] || '')) }; }
window.addEventListener('hashchange', () => routeSubs.forEach((f) => f(parseHash())));
export function useRoute() {
  const [r, set] = useState(parseHash());
  useEffect(() => { routeSubs.add(set); return () => routeSubs.delete(set); }, []);
  return r;
}
export const go = (path) => { location.hash = '#/' + path.replace(/^\/+/, ''); };

// ---------- media ----------
export function useMobile(bp = 760) {
  const [m, set] = useState(() => window.innerWidth < bp);
  useEffect(() => { const f = () => set(window.innerWidth < bp); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return m;
}

// ---------- toasts ----------
let toastSet = null;
export function toast(msg, kind = 'ok') {
  if (!toastSet) return; const id = Math.random();
  toastSet((t) => [...t.slice(-2), { id, msg, kind }]);
  setTimeout(() => toastSet && toastSet((t) => t.filter((x) => x.id !== id)), kind === 'err' ? 5200 : 3400);
}
export function Toasts() {
  const [items, set] = useState([]);
  toastSet = set;
  return html`<div class="toasts" role="status">${items.map((t) => html`<div class=${'toast ' + t.kind} key=${t.id}><${Icon} n=${t.kind === 'err' ? 'i-circle-alert' : 'i-circle-check'} />${t.msg}</div>`)}</div>`;
}
let actionLogger = null;
export const setActionLogger = (fn) => { actionLogger = fn; };
export function tryAct(fn, okMsg) {
  try { const r = fn(); if (okMsg) { toast(okMsg); if (actionLogger) actionLogger(okMsg); } return r; } catch (e) { console.error(e); toast(e.message || String(e), 'err'); return null; }
}
// errors thrown from plain click handlers (for example a permission refusal) still reach the user
if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => { if (e.error && e.error.permission) { e.preventDefault(); toast(e.error.message, 'err'); } });
}

// ---------- modal layer ----------
let modalSet = null;
export function openModal(render, opts = {}) { return new Promise((resolve) => { modalSet && modalSet((m) => [...m, { id: Math.random(), render, opts, resolve }]); }); }
export function ModalHost() {
  const [stack, set] = useState([]);
  modalSet = set;
  const close = (m, v) => { set((s) => s.filter((x) => x !== m)); m.resolve(v); };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && stack.length) close(stack[stack.length - 1], undefined); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [stack]);
  return html`${stack.map((m) => html`<div class="modal-back" key=${m.id} onMouseDown=${(e) => { if (e.target === e.currentTarget && !m.opts.sticky) close(m); }}>
    <div class=${'modal ' + (m.opts.size || '')} role="dialog" aria-modal="true">
      ${m.render((v) => close(m, v))}
    </div></div>`)}`;
}
export function ModalHead({ title, sub, close }) {
  return html`<div class="modal-head"><div><h2>${title}</h2>${sub && html`<p class="muted">${sub}</p>`}</div><button class="icon-btn" aria-label="Close" onClick=${() => close()}><${Icon} n="i-x" /></button></div>`;
}
export function confirmBox(title, body, okLabel = 'Confirm', danger = false) {
  return openModal((close) => html`<${ModalHead} title=${title} close=${close} /><div class="modal-body"><p>${body}</p></div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close(false)}>Cancel</button><button class=${'btn ' + (danger ? 'danger' : 'primary')} onClick=${() => close(true)}>${okLabel}</button></div>`, { size: 'sm' });
}

// ---------- form controls ----------
export function Field({ label, hint, children, span, req }) {
  return html`<label class=${'field' + (span ? ' span' + span : '')}><span class="lbl">${label}${req && html`<i class="req">*</i>`}</span>${children}${hint && html`<span class="hint">${hint}</span>`}</label>`;
}
export function Input({ value, onInput, type = 'text', ...p }) {
  return html`<input class="inp" type=${type} value=${value ?? ''} onInput=${(e) => onInput(type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value)} ...${p} />`;
}
export function Select({ value, onChange, options, placeholder, ...p }) {
  return html`<select class="inp" value=${value ?? ''} onChange=${(e) => onChange(e.target.value)} ...${p}>
    ${placeholder != null && html`<option value="">${placeholder}</option>`}
    ${options.map((o) => (typeof o === 'object' ? html`<option value=${o.value}>${o.label}</option>` : html`<option value=${o}>${o}</option>`))}
  </select>`;
}
export function Textarea({ value, onInput, ...p }) { return html`<textarea class="inp" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} ...${p}></textarea>`; }

// Generic record form in a modal. fields: [{k,label,type:'text'|'number'|'date'|'select'|'textarea'|'check', options, req, span, hint}]
export function editRecord({ title, fields, value = {}, okLabel = 'Save', validate }) {
  return openModal((close) => html`<${RecordForm} title=${title} fields=${fields} value=${value} okLabel=${okLabel} validate=${validate} close=${close} />`);
}
function RecordForm({ title, fields, value, okLabel, validate, close }) {
  const [v, setV] = useState({ ...value });
  const [err, setErr] = useState('');
  const set = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const submit = (e) => {
    e.preventDefault();
    for (const f of fields) if (f.req && (v[f.k] === '' || v[f.k] == null)) return setErr(`${f.label} is required`);
    const m = validate && validate(v); if (m) return setErr(m);
    close(v);
  };
  return html`<form onSubmit=${submit}><${ModalHead} title=${title} close=${close} />
    <div class="modal-body"><div class="grid-form">
      ${fields.filter((f) => !f.show || f.show(v)).map((f) => html`<${Field} label=${f.label} hint=${f.hint} span=${f.span} req=${f.req}>
        ${f.type === 'select' ? html`<${Select} value=${v[f.k]} onChange=${(x) => set(f.k, f.num ? (x === '' ? '' : +x) : x)} options=${typeof f.options === 'function' ? f.options(v) : f.options} placeholder=${f.placeholder ?? (f.req ? null : '—')} />`
        : f.type === 'textarea' ? html`<${Textarea} value=${v[f.k]} onInput=${(x) => set(f.k, x)} rows="3" />`
        : f.type === 'check' ? html`<span class="check"><input type="checkbox" checked=${!!v[f.k]} onChange=${(e) => set(f.k, e.target.checked)} /> ${f.text || ''}</span>`
        : html`<${Input} type=${f.type || 'text'} value=${v[f.k]} onInput=${(x) => set(f.k, x)} step=${f.step || (f.type === 'number' ? 'any' : undefined)} placeholder=${f.ph} />`}
      <//>`)}
    </div>${err && html`<p class="form-err"><${Icon} n="i-circle-alert" /> ${err}</p>`}</div>
    <div class="modal-foot"><button type="button" class="btn ghost" onClick=${() => close()}>Cancel</button><button class="btn primary" type="submit">${okLabel}</button></div></form>`;
}

// ---------- badges / status ----------
export function Badge({ tone = 'grey', children }) { return html`<span class=${'badge ' + tone}>${children}</span>`; }
export function StatusBar({ steps, current }) {
  const i = steps.findIndex((s) => s.k === current);
  return html`<ol class="statusbar">${steps.map((s, j) => html`<li class=${j === i ? 'on' : j < i ? 'done' : ''}>${s.label}</li>`)}</ol>`;
}
export function Demo() { return html`<span class="demo-tag" title="Simulated integration for this demo">demo</span>`; }

// ---------- control panel ----------
export function PageHead({ crumbs = [], title, actions, children }) {
  return html`<div class="pagehead">
    <div class="ph-top">
      <div class="ph-title">${crumbs.length > 0 && html`<nav class="crumbs">${crumbs.map((c, i) => html`<a href=${c.href}>${c.label}</a><${Icon} n="i-chevron-right" size=${12} />`)}</nav>`}<h1>${title}</h1></div>
      ${actions && html`<div class="ph-actions">${actions}</div>`}
    </div>${children}</div>`;
}
export function SearchBox({ value, onInput, placeholder = 'Search…' }) {
  return html`<div class="search"><${Icon} n="i-search" /><input value=${value} placeholder=${placeholder} onInput=${(e) => onInput(e.target.value)} aria-label=${placeholder} />${value && html`<button class="icon-btn sm" aria-label="Clear" onClick=${() => onInput('')}><${Icon} n="i-x" size=${14} /></button>`}</div>`;
}
export function Chips({ options, value, onChange }) {
  return html`<div class="chips">${options.map((o) => html`<button class=${'chip' + (value === o.value ? ' on' : '')} onClick=${() => onChange(value === o.value && o.value !== '' ? '' : o.value)}>${o.label}${o.count != null && html`<b>${o.count}</b>`}</button>`)}</div>`;
}

// ---------- data table (stacks on phones: no horizontal scrolling) ----------
// columns: [{k, label, render(row), align:'r', sum:true, fmt:'money'|'num', m:'title'|'sub'|'meta'|'right'|'hide', sort:fn|key, w}]
export function DataTable({ rows, columns, onRow, empty = 'Nothing here yet.', totals, footLabel = 'Total', rowKey = (r) => r.id, sortable = true, dense, rowClass }) {
  const mobile = useMobile();
  const [sort, setSort] = useState(null);
  const [limit, setLimit] = useState(100);
  const sortedAll = useMemo(() => {
    if (!sort) return rows;
    const c = columns.find((x) => x.k === sort.k); if (!c) return rows;
    const val = (r) => (typeof c.sort === 'function' ? c.sort(r) : c.val ? c.val(r) : r[c.k]);
    return [...rows].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.d; });
  }, [rows, sort, columns]);
  const sorted = sortedAll.length > limit ? sortedAll.slice(0, limit) : sortedAll;
  const more = sortedAll.length > limit ? html`<div class="more"><span class="muted small">Showing ${limit} of ${sortedAll.length}</span><button class="btn sm" onClick=${() => setLimit(limit + 200)}>Show more</button><button class="btn sm ghost" onClick=${() => setLimit(1e9)}>Show all</button></div>` : null;
  const money0 = (v) => (Math.abs(+v || 0) < 0.005 ? '–' : num(v));
  const cell = (c, r) => (c.render ? c.render(r) : c.fmt === 'money' ? money0(c.val ? c.val(r) : r[c.k]) : c.fmt === 'date' ? fdate(r[c.k]) : (c.val ? c.val(r) : r[c.k]));
  const sums = totals || columns.some((c) => c.sum) ? Object.fromEntries(columns.filter((c) => c.sum).map((c) => [c.k, rows.reduce((a, r) => a + (+(c.val ? c.val(r) : r[c.k]) || 0), 0)])) : null;
  if (!rows.length) return html`<div class="empty"><${Icon} n="i-inbox" size=${28} /><p>${empty}</p></div>`;
  if (mobile) {
    const t = columns.find((c) => c.m === 'title') || columns[0];
    const right = columns.find((c) => c.m === 'right' && c.mobileOnly) || columns.find((c) => c.m === 'right') || columns.filter((c) => c.align === 'r').slice(-1)[0];
    const subs = columns.filter((c) => c.m === 'sub' || c.m === 'meta');
    return html`<ul class="mlist">${sorted.map((r) => html`<li key=${rowKey(r)} class=${(onRow ? 'tap ' : '') + (rowClass ? rowClass(r) : '')} onClick=${() => onRow && onRow(r)}>
      <div class="ml-main"><div class="ml-title">${cell(t, r)}</div>${subs.length > 0 && html`<div class="ml-sub">${subs.map((c) => html`<span>${c.m === 'meta' && c.label ? html`<em>${c.label}</em> ` : ''}${cell(c, r)}</span>`)}</div>`}</div>
      ${right && right !== t && html`<div class="ml-right">${cell(right, r)}</div>`}</li>`)}
      ${sums && right && sums[right.k] != null && html`<li class="ml-total"><div class="ml-main"><b>${footLabel}</b></div><div class="ml-right"><b>${num(sums[right.k])}</b></div></li>`}</ul>${more}`;
  }
  return html`<div class="tablewrap" tabindex="0" role="region" aria-label="Table"><table class=${"dt" + (dense ? " dense" : "")}>
    <thead><tr>${columns.filter((c) => !c.mobileOnly).map((c) => html`<th class=${(c.align === 'r' ? 'r ' : '') + (sortable && c.sort !== false ? 'sortable' : '')} style=${c.w ? `width:${c.w}` : ''} onClick=${() => sortable && c.sort !== false && setSort((s) => (s && s.k === c.k ? (s.d === 1 ? { k: c.k, d: -1 } : null) : { k: c.k, d: 1 }))}>${c.label}${sort && sort.k === c.k && html`<${Icon} n=${sort.d === 1 ? 'i-arrow-up' : 'i-arrow-down'} size=${12} />`}</th>`)}</tr></thead>
    <tbody>${sorted.map((r) => html`<tr key=${rowKey(r)} class=${(onRow ? 'tap ' : '') + (rowClass ? rowClass(r) : '')} onClick=${(e) => { if (onRow && !e.target.closest('button,a,input,select')) onRow(r); }}>${columns.filter((c) => !c.mobileOnly).map((c) => html`<td class=${c.align === 'r' ? 'r num' : ''}>${cell(c, r)}</td>`)}</tr>`)}</tbody>
    ${sums && html`<tfoot><tr>${columns.filter((c) => !c.mobileOnly).map((c, i) => html`<td class=${c.align === 'r' ? 'r num' : ''}>${i === 0 ? footLabel : sums[c.k] != null ? num(sums[c.k]) : ''}</td>`)}</tr></tfoot>`}
  </table></div>${more}`;
}

// ---------- kanban (drag on desktop, stage picker on phones) ----------
export function Kanban({ stages, items, stageOf, card, onMove, onOpen, colFoot }) {
  const mobile = useMobile();
  const [tab, setTab] = useState(stages[0]?.k);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  if (mobile) {
    const list = items.filter((i) => stageOf(i) === tab);
    return html`<div class="kb-m"><div class="kb-tabs">${stages.map((s) => html`<button class=${'chip' + (tab === s.k ? ' on' : '')} onClick=${() => setTab(s.k)}>${s.label}<b>${items.filter((i) => stageOf(i) === s.k).length}</b></button>`)}</div>
      ${colFoot && html`<div class="kb-foot">${colFoot(tab, list)}</div>`}
      <div class="kb-mlist">${list.length ? list.map((i) => html`<div class="kcard tap" data-id=${i.id} key=${i.id} onClick=${() => onOpen && onOpen(i)}>${card(i)}
        ${onMove && html`<div class="kc-move" onClick=${(e) => e.stopPropagation()}><${Icon} n="i-move-right" size=${14} /><select class="inp sm" value=${stageOf(i)} onChange=${(e) => onMove(i, e.target.value)} aria-label="Move to stage">${stages.map((s) => html`<option value=${s.k}>${s.label}</option>`)}</select></div>`}</div>`) : html`<div class="empty sm"><p>No records in this stage.</p></div>`}</div></div>`;
  }
  return html`<div class="kanban">${stages.map((s) => {
    const list = items.filter((i) => stageOf(i) === s.k);
    return html`<section class=${'kcol' + (over === s.k ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(s.k); }} onDragLeave=${() => setOver(null)} onDrop=${(e) => { e.preventDefault(); setOver(null); if (drag && stageOf(drag) !== s.k) onMove && onMove(drag, s.k); setDrag(null); }}>
      <header><span>${s.label}</span><b>${list.length}</b></header>${colFoot && html`<div class="kb-foot">${colFoot(s.k, list)}</div>`}
      <div class="kcol-body">${list.map((i) => html`<div class="kcard tap" data-id=${i.id} key=${i.id} draggable=${!!onMove} onDragStart=${() => setDrag(i)} onClick=${() => onOpen && onOpen(i)}>${card(i)}</div>`)}</div></section>`;
  })}</div>`;
}

// ---------- tabs ----------
export function Tabs({ tabs, value, onChange }) {
  return html`<div class="tabs" role="tablist">${tabs.map((t) => html`<button role="tab" aria-selected=${value === t.k} class=${value === t.k ? 'on' : ''} onClick=${() => onChange(t.k)}>${t.label}${t.count != null && html`<b>${t.count}</b>`}</button>`)}</div>`;
}

// ---------- stat strip (varied, not identical cards) ----------
export function Stat({ label, value, sub, tone, onClick }) {
  return html`<div class=${'stat ' + (tone || '') + (onClick ? ' tap' : '')} onClick=${onClick}><span class="st-l">${label}</span><span class="st-v">${value}</span>${sub && html`<span class="st-s">${sub}</span>`}</div>`;
}

// ---------- tiny bar chart (SVG) ----------
export function Bars({ data, height = 140, fmt = (v) => num(v, 0), series = [{ k: 'v', label: '', cls: 'b1' }] }) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Math.abs(d[s.k] || 0))));
  const w = 100 / data.length;
  return html`<div class="bars" style=${`height:${height}px`}>${data.map((d) => html`<div class="bar-g" style=${`width:${w}%`} title=${series.map((s) => `${s.label} ${fmt(d[s.k] || 0)}`).join('  ')}>
    <div class="bar-stack">${series.map((s) => html`<div class=${'bar ' + s.cls} style=${`height:${(Math.abs(d[s.k] || 0) / max) * 100}%`}></div>`)}</div><span>${d.label}</span></div>`)}</div>`;
}

// ---------- tour ----------
export function Tour({ steps, storageKey, open, onClose }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  useEffect(() => { if (open) setI(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const s = steps[i]; if (s.before) s.before();
    const t = setTimeout(() => { const el = s.sel && document.querySelector(s.sel); if (el) { el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); setRect({ x: r.left, y: r.top, w: r.width, h: r.height }); } else setRect(null); }, 260);
    return () => clearTimeout(t);
  }, [open, i]);
  if (!open) return null;
  const s = steps[i];
  const done = () => { localStorage.setItem(storageKey, '1'); onClose(); };
  const mob = window.innerWidth < 760;
  let pos = { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' };
  if (rect && !mob) { const below = rect.y + rect.h + 12; pos = below + 200 < window.innerHeight ? { left: Math.min(Math.max(12, rect.x), window.innerWidth - 352) + 'px', top: below + 'px' } : { left: Math.min(Math.max(12, rect.x), window.innerWidth - 352) + 'px', top: Math.max(12, rect.y - 212) + 'px' }; }
  if (mob) pos = { left: '12px', right: '12px', bottom: '12px' };
  return html`<div class="tour-layer">${rect && html`<div class="tour-ring" style=${`left:${rect.x - 4}px;top:${rect.y - 4}px;width:${rect.w + 8}px;height:${rect.h + 8}px`}></div>`}
    <div class="tour-card" style=${pos} role="dialog" aria-label="Guided tour">
      <div class="tour-n">Step ${i + 1} of ${steps.length}</div><h3>${s.title}</h3><p>${s.body}</p>
      <div class="tour-foot"><button class="btn ghost sm" onClick=${done}>Skip tour</button><span class="grow"></span>
        ${i > 0 && html`<button class="btn sm" onClick=${() => setI(i - 1)}>Back</button>`}
        ${i < steps.length - 1 ? html`<button class="btn primary sm" onClick=${() => setI(i + 1)}>Next</button>` : html`<button class="btn primary sm" onClick=${done}>Finish</button>`}</div></div></div>`;
}

// ---------- theme ----------
export function initTheme(key) { const t = localStorage.getItem(key) || 'light'; document.documentElement.dataset.theme = t; return t; }
export function toggleTheme(key) { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem(key, t); return t; }

// ---------- print preview ----------
export function printDoc(title, bodyHtml) {
  openModal((close) => html`<${ModalHead} title=${title} sub="Print or save as PDF from your browser" close=${close} />
    <div class="modal-body print-wrap"><div class="paper" id="print-paper" dangerouslySetInnerHTML=${{ __html: bodyHtml }}></div></div>
    <div class="modal-foot"><button class="btn ghost" onClick=${() => close()}>Close</button><button class="btn primary" onClick=${() => { document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 400); }}><${Icon} n="i-printer" /> Print / PDF</button></div>`, { size: 'xl' });
}

// ---------- CSV ----------
export function downloadBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
export function downloadCSV(name, header, rows) {
  const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [header, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  downloadBlob(new Blob(['\ufeff' + text], { type: 'text/csv' }), name);
}

export function downloadJSON(name, data) { downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name); }

export { num, money, fdate, esc };
