/* Pentarch core: store, router, tables, modals, exports, charts.  by Pentarch Systems */
(function () {
  'use strict';
  const P = (window.P = window.P || {});

  /* ---------- formatting ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  P.esc = esc;
  P.n0 = (n) => (Math.round(Number(n) || 0)).toLocaleString('en-GB');
  P.n1 = (n) => (Number(n) || 0).toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  P.n2 = (n) => (Number(n) || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  P.kes = (n, dp) => { const v = Number(n) || 0; const s = dp ? P.n2(Math.abs(v)) : P.n0(Math.abs(v)); return (v < 0 ? '−' : '') + 'KES ' + s; };
  P.pct = (n, dp = 0) => (Number(n) || 0).toFixed(dp) + '%';
  P.icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  P.MON = MON;
  const pad = (n) => String(n).padStart(2, '0');
  P.iso = (d) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  P.today = () => P.iso(Date.now());
  P.addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return P.iso(d); };
  P.daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  P.dmy = (iso) => { if (!iso) return '—'; const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  P.dm = (iso) => { if (!iso) return '—'; const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  P.dow = (iso) => DOW[new Date(iso + 'T12:00:00').getDay()];
  P.hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  P.dmyhm = (t) => `${P.dm(P.iso(t))} ${P.hm(t)}`;
  P.monthLabel = (ym) => { const [y, m] = ym.split('-'); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1]} ${y}`; };
  P.mask = (phone) => { const s = String(phone || '').replace(/\D/g, ''); return s.length >= 10 ? `${s.slice(0, 2)}•• ••• ${s.slice(-3)}` : '07•• ••• •••'; };
  P.ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); if (s < 60) return s + ' s ago'; const m = Math.round(s / 60); if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + ' h ago'; return Math.round(h / 24) + ' d ago'; };
  P.uid = (p) => p + Math.random().toString(36).slice(2, 8).toUpperCase();
  P.rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  P.sum = (arr, f) => arr.reduce((a, x) => a + (f ? Number(f(x)) || 0 : Number(x) || 0), 0);
  P.round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  P.mpesaCode = (r) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'; let s = 'T'; for (let i = 0; i < 9; i++) s += A[Math.floor((r ? r() : Math.random()) * A.length)]; return s; };

  /* ---------- store ---------- */
  P.Store = function (key, version, seedFn) {
    const st = { key, data: null };
    st.load = () => { try { const raw = localStorage.getItem(key); if (raw) { const d = JSON.parse(raw); if (d && d._v === version) { st.data = d; return st.data; } } } catch (e) { /* fall through */ } st.reset(true); return st.data; };
    st.save = () => { try { localStorage.setItem(key, JSON.stringify(st.data)); } catch (e) { console.warn('save failed', e); } };
    st.reset = (silent) => { st.data = seedFn(); st.data._v = version; st.save(); if (!silent) P.toast('Demo data reset'); };
    return st;
  };

  /* ---------- router ---------- */
  const routes = {}; let current = null; const afterHooks = [];
  P.route = (name, fn) => { routes[name] = fn; };
  P.go = (hash) => { if (location.hash === hash) P.render(); else location.hash = hash; };
  P.parseHash = () => { const h = location.hash.replace(/^#\/?/, ''); const [path, qs] = h.split('?'); const parts = path.split('/').filter(Boolean); const q = {}; (qs || '').split('&').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v || ''); }); return { name: parts[0] || P.defaultRoute, args: parts.slice(1), q }; };
  P.onAfterRender = (fn) => afterHooks.push(fn);
  P.cleanup = []; // functions run before next render (timers, maps)
  P.render = () => {
    P.cleanup.splice(0).forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
    const r = P.parseHash(); current = r;
    const fn = routes[r.name] || routes[P.defaultRoute];
    const main = document.getElementById('main');
    const out = fn(r.args, r.q, main);
    if (typeof out === 'string') main.innerHTML = out;
    document.querySelectorAll('#nav a[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === (P.navAlias[r.name] || r.name)));
    afterHooks.forEach((f) => f(r));
    if (P._scrollTop !== false) window.scrollTo(0, 0);
    P._scrollTop = true;
    const h1 = main.querySelector('h1'); document.title = (h1 ? h1.textContent + ' · ' : '') + P.appTitle;
  };
  P.navAlias = {};
  P.rerender = () => { P._scrollTop = false; P.render(); };

  /* ---------- delegated actions ---------- */
  const actions = {};
  P.action = (name, fn) => { actions[name] = fn; };
  P.actionRun = (name, id) => { if (actions[name]) actions[name](id); };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = actions[el.dataset.act]; if (!fn) return;
    e.preventDefault(); fn(el.dataset.id, el, e);
  });

  /* ---------- toast ---------- */
  P.toast = (msg, kind = 'ok') => {
    let box = document.getElementById('toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = P.icon(kind === 'err' ? 'circle-alert' : 'circle-check') + '<span>' + esc(msg) + '</span>';
    box.appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
  };

  /* ---------- modal ---------- */
  P.modal = ({ title, sub, body, actions: acts = [], wide, onOpen }) => {
    P.closeModal();
    const wrap = document.createElement('div'); wrap.className = 'modal-wrap'; wrap.id = 'modal';
    wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      <div class="modal-head"><div><h2 id="mTitle">${esc(title)}</h2>${sub ? `<div class="muted small">${sub}</div>` : ''}</div><button class="icon-btn" data-close aria-label="Close">${P.icon('x')}</button></div>
      <div class="modal-body">${body}</div>
      ${acts.length ? `<div class="modal-foot">${acts.map((a, i) => `<button class="btn ${a.kind || ''}" data-mi="${i}" type="button">${a.icon ? P.icon(a.icon) : ''}${esc(a.label)}</button>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(wrap); document.body.classList.add('modal-open');
    const prev = document.activeElement;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('[data-close]')) { P.closeModal(); return; }
      const b = e.target.closest('[data-mi]'); if (!b) return;
      const a = acts[+b.dataset.mi]; if (!a) return;
      if (a.onClick) { const res = a.onClick(wrap); if (res !== false) P.closeModal(); } else P.closeModal();
    });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') P.closeModal(); });
    wrap._prev = prev;
    if (onOpen) onOpen(wrap);
    const first = wrap.querySelector('.modal-body input, .modal-body select, .modal-body textarea, .modal-foot .btn.primary'); (first || wrap.querySelector('[data-close]')).focus();
    return wrap;
  };
  P.closeModal = () => { const m = document.getElementById('modal'); if (m) { const prev = m._prev; m.remove(); document.body.classList.remove('modal-open'); if (prev && prev.focus) try { prev.focus(); } catch (e) { /* */ } } };
  P.confirm = (title, text, onYes, yesLabel = 'Confirm', kind = 'primary') => P.modal({ title, body: `<p>${text}</p>`, actions: [{ label: 'Cancel' }, { label: yesLabel, kind, onClick: onYes }] });

  /* ---------- forms ---------- */
  // field: {k,label,type,options,value,req,min,max,step,hint,full,placeholder}
  P.field = (f) => {
    const id = 'f_' + f.k; const v = f.value == null ? '' : f.value; const req = f.req ? ' required' : '';
    let input;
    if (f.type === 'select') input = `<select id="${id}" name="${f.k}"${req}>${(f.options || []).map((o) => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea id="${id}" name="${f.k}" rows="3"${req} placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
    else if (f.type === 'checkbox') return `<label class="check ${f.full ? 'full' : ''}"><input type="checkbox" id="${id}" name="${f.k}" ${v ? 'checked' : ''}/> <span>${esc(f.label)}</span></label>`;
    else input = `<input id="${id}" name="${f.k}" type="${f.type || 'text'}" value="${esc(v)}"${req}${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.step != null ? ` step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}" ${f.readonly ? 'readonly' : ''}/>`;
    return `<div class="fld ${f.full ? 'full' : ''}"><label for="${id}">${esc(f.label)}${f.req ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>${input}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
  };
  P.form = (fields) => `<form class="form-grid" onsubmit="return false">${fields.map(P.field).join('')}</form>`;
  P.readForm = (wrap) => { const o = {}; wrap.querySelectorAll('[name]').forEach((el) => { o[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); }); return o; };
  P.validate = (wrap) => { let ok = true; wrap.querySelectorAll('[required]').forEach((el) => { const bad = el.value === '' || (el.type === 'number' && isNaN(Number(el.value))); el.classList.toggle('invalid', bad); el.setAttribute('aria-invalid', bad ? 'true' : 'false'); if (bad) ok = false; }); wrap.querySelectorAll('input[type=number]').forEach((el) => { if (el.value === '') return; const v = Number(el.value); if ((el.min !== '' && v < Number(el.min)) || (el.max !== '' && v > Number(el.max))) { el.classList.add('invalid'); ok = false; } }); if (!ok) { P.toast('Check the highlighted fields', 'err'); const f = wrap.querySelector('.invalid'); if (f) f.focus(); } return ok; };

  /* ---------- tables ---------- */
  // P.table(id, {rows, cols:[{k,label,num,fmt(row)->html,val(row)->sortable/export,cls,w}], search:[keys], filters:[{k,label,options}], pageSize, rowAct, empty, foot(rows)->html, exportName})
  const tstate = {};
  P.table = (id, o) => {
    const s = (tstate[id] = tstate[id] || { q: '', sort: o.sort || null, dir: o.dir || 1, page: 0, f: {} });
    s.o = o;
    return `<div class="tbl" id="${id}">${tableInner(id)}</div>`;
  };
  function filtered(id) {
    const s = tstate[id], o = s.o; let rows = o.rows.slice();
    if (s.q && o.search) { const q = s.q.toLowerCase(); rows = rows.filter((r) => o.search.some((k) => String(typeof k === 'function' ? k(r) : r[k] || '').toLowerCase().includes(q))); }
    (o.filters || []).forEach((f) => { const v = s.f[f.k]; if (v) rows = rows.filter((r) => String(f.get ? f.get(r) : r[f.k]) === v); });
    if (s.sort) { const c = o.cols.find((c) => c.k === s.sort); if (c) { const g = c.val || ((r) => r[c.k]); rows.sort((a, b) => { const x = g(a), y = g(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * s.dir; }); } }
    return rows;
  }
  P.tableRows = filtered;
  function tableInner(id) {
    const s = tstate[id], o = s.o; const rows = filtered(id); const ps = o.pageSize || 25; const pages = Math.max(1, Math.ceil(rows.length / ps)); if (s.page >= pages) s.page = pages - 1; const view = rows.slice(s.page * ps, s.page * ps + ps);
    const tools = (o.search || o.filters || o.exportName) ? `<div class="tbl-tools">
      ${o.search ? `<div class="search-in">${P.icon('search')}<input type="search" data-tq="${id}" value="${esc(s.q)}" placeholder="${esc(o.searchPh || 'Search')}" aria-label="Search table"/></div>` : ''}
      ${(o.filters || []).map((f) => `<select data-tf="${id}" data-k="${f.k}" aria-label="${esc(f.label)}"><option value="">${esc(f.label)}: all</option>${f.options.map((op) => { const [v, l] = Array.isArray(op) ? op : [op, op]; return `<option value="${esc(v)}" ${s.f[f.k] === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`).join('')}
      <span class="sp"></span><span class="muted small">${rows.length} ${rows.length === 1 ? 'row' : 'rows'}</span>
      ${o.exportName ? `<button class="btn sm" data-texp="${id}" data-fmt="xlsx" type="button">${P.icon('file-spreadsheet')}Excel</button><button class="btn sm" data-texp="${id}" data-fmt="csv" type="button">${P.icon('download')}CSV</button>` : ''}
    </div>` : '';
    const head = `<tr>${o.cols.map((c) => `<th class="${c.num ? 'num' : ''} ${c.cls || ''}" ${c.w ? `style="width:${c.w}"` : ''}>${c.nosort ? esc(c.label) : `<button class="th-sort" data-ts="${id}" data-k="${c.k}" type="button">${esc(c.label)}${s.sort === c.k ? P.icon(s.dir > 0 ? 'arrow-up' : 'arrow-down', 'xs') : ''}</button>`}</th>`).join('')}</tr>`;
    const body = view.length ? view.map((r) => `<tr ${o.rowAct ? `class="click" data-act="${o.rowAct}" data-id="${esc(r.id)}" tabindex="0"` : ''}>${o.cols.map((c) => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}" data-label="${esc(c.label)}">${c.fmt ? c.fmt(r) : esc(r[c.k])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${o.cols.length}" class="empty">${P.icon('inbox')}<div>${esc(o.empty || 'Nothing to show yet')}</div></td></tr>`;
    const foot = o.foot && rows.length ? `<tfoot>${o.foot(rows)}</tfoot>` : '';
    const pager = pages > 1 ? `<div class="pager"><button class="btn sm" data-tp="${id}" data-d="-1" ${s.page === 0 ? 'disabled' : ''} type="button">${P.icon('chevron-left')}Previous</button><span class="muted small">Page ${s.page + 1} of ${pages}</span><button class="btn sm" data-tp="${id}" data-d="1" ${s.page >= pages - 1 ? 'disabled' : ''} type="button">Next${P.icon('chevron-right')}</button></div>` : '';
    return `${tools}<div class="tbl-scroll"><table class="${o.cls || ''} ${o.stack === false ? '' : 'stackable'}"><thead>${head}</thead><tbody>${body}</tbody>${foot}</table></div>${pager}`;
  }
  const refresh = (id) => { const el = document.getElementById(id); if (el) el.innerHTML = tableInner(id); };
  P.refreshTable = refresh;
  document.addEventListener('input', (e) => { const q = e.target.closest('[data-tq]'); if (q) { const id = q.dataset.tq; tstate[id].q = q.value; tstate[id].page = 0; refresh(id); const n = document.querySelector(`[data-tq="${id}"]`); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } });
  document.addEventListener('change', (e) => { const f = e.target.closest('[data-tf]'); if (f) { const id = f.dataset.tf; tstate[id].f[f.dataset.k] = f.value; tstate[id].page = 0; refresh(id); } });
  document.addEventListener('click', (e) => {
    const sb = e.target.closest('[data-ts]'); if (sb) { const s = tstate[sb.dataset.ts]; if (s.sort === sb.dataset.k) s.dir = -s.dir; else { s.sort = sb.dataset.k; s.dir = 1; } refresh(sb.dataset.ts); return; }
    const pb = e.target.closest('[data-tp]'); if (pb) { tstate[pb.dataset.tp].page += Number(pb.dataset.d); refresh(pb.dataset.tp); return; }
    const xb = e.target.closest('[data-texp]'); if (xb) { const id = xb.dataset.texp; const s = tstate[id]; const rows = filtered(id); const cols = s.o.cols.filter((c) => !c.noexport); const data = rows.map((r) => cols.map((c) => (c.val ? c.val(r) : c.text ? c.text(r) : r[c.k]))); const sheet = { name: s.o.exportName, head: cols.map((c) => c.label), rows: data }; if (xb.dataset.fmt === 'csv') P.csv(s.o.exportName, sheet.head, data); else P.xlsx(s.o.exportName, [sheet]); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('tr.click')) e.target.click(); });

  /* ---------- exports ---------- */
  const fname = (s) => String(s).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase();
  P.download = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  P.csv = (name, head, rows) => { const q = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; const txt = '\ufeff' + [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n'); P.download(fname(name) + '.csv', new Blob([txt], { type: 'text/csv;charset=utf-8' })); P.toast('CSV downloaded'); };
  // sheets: [{name, head, rows, title, totals}]
  P.xlsx = async (name, sheets) => {
    if (!window.ExcelJS) { P.toast('Excel library not loaded', 'err'); return; }
    const wb = new ExcelJS.Workbook(); wb.creator = P.appTitle; wb.created = new Date();
    sheets.forEach((s) => {
      const ws = wb.addWorksheet(String(s.name).slice(0, 31).replace(/[\\/?*[\]:]/g, ''), { views: [{ state: 'frozen', ySplit: 3 }] });
      ws.addRow([s.title || s.name]).font = { bold: true, size: 13 };
      ws.addRow([`${P.tenantName()} · ${P.appTitle} · exported ${P.dmyhm(Date.now())}`]).font = { color: { argb: 'FF6B6E76' }, size: 9 };
      const h = ws.addRow(s.head); h.font = { bold: true }; h.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEA' } }; c.border = { bottom: { style: 'thin', color: { argb: 'FFBBBBBB' } } }; });
      s.rows.forEach((r) => ws.addRow(r));
      if (s.totals) { const t = ws.addRow(s.totals); t.font = { bold: true }; t.eachCell((c) => { c.border = { top: { style: 'thin' } }; }); }
      s.head.forEach((_, i) => { const col = ws.getColumn(i + 1); let w = String(s.head[i]).length; s.rows.slice(0, 200).forEach((r) => { w = Math.max(w, String(r[i] == null ? '' : r[i]).length); }); col.width = Math.min(42, Math.max(10, w + 2)); if (s.rows.length && typeof s.rows[0][i] === 'number') col.numFmt = '#,##0.##'; });
    });
    const buf = await wb.xlsx.writeBuffer();
    P.download(fname(name) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); P.toast('Excel file downloaded');
  };
  P.print = (html, title) => {
    if (P._printing && Date.now() - P._printing < 1500) return; P._printing = Date.now();
    let area = document.getElementById('printArea'); if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
    area.innerHTML = `<div class="print-doc">${html}<div class="print-foot">${esc(P.tenantName())} · Printed ${P.dmyhm(Date.now())} · ${esc(P.appTitle)} by Pentarch Systems</div></div>`;
    document.body.classList.add('printing'); const t = document.title; if (title) document.title = title;
    setTimeout(() => { window.print(); document.title = t; document.body.classList.remove('printing'); }, 60);
  };

  /* ---------- charts (SVG) ---------- */
  P.barChart = ({ labels, series, height = 200, fmt = P.n0, stacked = true, target }) => {
    const W = 640, H = height, L = 56, B = 30, T = 10, R = 8; const n = labels.length; const iw = W - L - R, ih = H - T - B;
    const totals = labels.map((_, i) => stacked ? P.sum(series, (s) => s.values[i]) : Math.max(...series.map((s) => s.values[i] || 0)));
    let max = Math.max(1, ...totals, target || 0); const mag = Math.pow(10, Math.floor(Math.log10(max))); max = Math.ceil(max / mag) * mag;
    const bw = iw / n * (stacked ? 0.62 : 0.8);
    let g = '';
    for (let k = 0; k <= 4; k++) { const y = T + ih - ih * k / 4; g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 6}" y="${y + 4}" class="ax" text-anchor="end">${fmt(max * k / 4)}</text>`; }
    labels.forEach((lab, i) => {
      const x0 = L + iw * i / n + (iw / n - bw) / 2; let acc = 0;
      series.forEach((s, si) => { const v = s.values[i] || 0; const h = ih * v / max; const w = stacked ? bw : bw / series.length; const x = stacked ? x0 : x0 + w * si; const y = stacked ? T + ih - ih * (acc + v) / max : T + ih - h; g += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(w - (stacked ? 0 : 1)).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${s.color}" rx="1.5"><title>${esc(lab)} · ${esc(s.name)}: ${fmt(v)}</title></rect>`; if (stacked) acc += v; });
      if (n <= 8 || i % Math.ceil(n / 7) === 0) g += `<text x="${(L + iw * (i + 0.5) / n).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="middle">${esc(lab)}</text>`;
    });
    if (target) { const y = T + ih - ih * target / max; g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="target"/>`; }
    const legend = series.length > 1 || target ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}${target ? '<span><i class="tline"></i>Target</span>' : ''}</div>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart">${g}</svg>${legend}`;
  };
  P.spark = (vals, color = 'currentColor') => { const W = 90, H = 24; const max = Math.max(...vals, 1), min = Math.min(...vals, 0); const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1) * W).toFixed(1)},${(H - 2 - (v - min) / (max - min || 1) * (H - 4)).toFixed(1)}`).join(' '); return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`; };
  P.meter = (v, max, cls = '') => `<div class="meter ${cls}" role="img" aria-label="${Math.round(v / (max || 1) * 100)}%"><i style="width:${Math.min(100, Math.max(0, v / (max || 1) * 100)).toFixed(1)}%"></i></div>`;
  P.badge = (text, kind = '') => `<span class="badge ${kind}">${esc(text)}</span>`;
  P.kpi = (label, value, sub = '', kind = '') => `<div class="kpi ${kind}"><div class="kpi-l">${esc(label)}</div><div class="kpi-v">${value}</div>${sub ? `<div class="kpi-s">${sub}</div>` : ''}</div>`;
  P.card = (title, body, { actions: a = '', sub = '', cls = '', id = '' } = {}) => `<section class="card ${cls}" ${id ? `id="${id}"` : ''}><div class="card-head"><div><h2>${title}</h2>${sub ? `<div class="muted small">${sub}</div>` : ''}</div>${a ? `<div class="card-act">${a}</div>` : ''}</div><div class="card-body">${body}</div></section>`;
  P.head = (title, sub, actionsHtml = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actionsHtml ? `<div class="actions">${actionsHtml}</div>` : ''}</div>`;
  P.tabs = (items, active, base) => `<div class="tabs" role="tablist">${items.map(([k, l]) => `<a role="tab" aria-selected="${k === active}" class="${k === active ? 'on' : ''}" href="${base}${k}">${esc(l)}</a>`).join('')}</div>`;
  P.dl = (pairs) => `<dl class="dl">${pairs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

  /* ---------- shell chrome ---------- */
  P.initShell = () => {
    const html = document.documentElement;
    const saved = localStorage.getItem(P.storeKey + ':theme'); html.dataset.theme = saved === 'dark' ? 'dark' : 'light';
    document.addEventListener('click', (e) => {
      if (e.target.closest('#themeBtn')) { const d = html.dataset.theme === 'dark' ? 'light' : 'dark'; html.dataset.theme = d; localStorage.setItem(P.storeKey + ':theme', d); P.toast(d === 'dark' ? 'Dark mode on' : 'Day mode on'); }
      if (e.target.closest('#menuBtn')) { document.body.classList.toggle('nav-open'); }
      if (e.target.closest('#nav a') || e.target.closest('#scrim')) document.body.classList.remove('nav-open');
      if (e.target.closest('#resetBtn')) P.confirm('Reset the demo?', 'All changes you made in this browser are replaced with fresh sample data.', () => { P.DB.reset(); P.render(); }, 'Reset demo', 'danger');
    });
    window.addEventListener('hashchange', P.render);
  };
})();
