/* Pentarch ISP Suite runtime — store, router, shell, tables, overlays, charts, exports, tour.
   Shared by Pentarch Hotspot, Pentarch ISP and Pentarch Contact Centre. by Pentarch Systems */
(function () {
  'use strict';
  const K = (window.K = {});

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${(window.ICONS || {})[n] || ''}</svg>`;
  let _u = 0;
  const uid = (p = 'x') => p + Date.now().toString(36).slice(-5) + (++_u).toString(36) + Math.random().toString(36).slice(2, 5);
  const num = (n, dp = 0) => Number(n || 0).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const kes = (n, dp = 0) => 'KES ' + num(n, dp);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pad = (n) => String(n).padStart(2, '0');
  const H = 3600e3, D = 86400e3, M = 60e3;
  const sod = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const date = (t) => { if (!t) return '—'; const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const dshort = (t) => { if (!t) return '—'; const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const time = (t) => { if (!t) return '—'; const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const when = (t) => { if (!t) return '—'; if (sod(t) === sod()) return 'Today ' + time(t); if (sod(t) === sod() - D) return 'Yesterday ' + time(t); return dshort(t) + ', ' + time(t); };
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); if (s < 0) return 'in ' + dur(-s * 1000); if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' d ago'; };
  const dur = (ms) => { const m = Math.max(0, Math.round(ms / M)); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); if (h < 48) return h + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); return Math.round(h / 24) + ' days'; };
  const mmss = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };
  const phone = (p) => { if (masked(p)) return String(p); p = String(p || '').replace(/\s/g, ''); if (/^\+?254\d{9}$/.test(p)) { p = p.replace(/^\+?254/, '0'); } return p.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3'); };
  const intl = (p) => { if (masked(p)) return '+254700000' + String(p).slice(-3); p = String(p || '').replace(/\D/g, ''); if (p.startsWith('0')) p = '254' + p.slice(1); return '+' + p; };
  const okPhone = (p) => masked(p) || /^(?:\+?254|0)(7\d{8}|1\d{8})$/.test(String(p || '').replace(/\s/g, ''));
  // Public demos show no number that could be a real person's. Seeded people get a masked number that shows only the
  // last three digits ("07•• ••• 302"); masker() keeps them unique within one seed, so lookups by phone still work.
  const masked = (p) => /\u2022/.test(String(p || ''));
  const masker = (taken) => { const used = new Set(taken || []); return (p) => {
    const s = String(p || '').replace(/\D/g, ''); let pre = /^(2541|01)/.test(s) ? '01' : '07'; const start = +s.slice(-3) || 0; let n = start;
    for (let i = 0; i < 2000; i++) { const k = pre + '\u2022\u2022 \u2022\u2022\u2022 ' + String(n).padStart(3, '0'); if (!used.has(k)) { used.add(k); return k; } n = (n + 1) % 1000; if (n === start) pre = pre === '07' ? '01' : '07'; }
    return pre + '\u2022\u2022 \u2022\u2022\u2022 ' + String(start).padStart(3, '0'); }; };
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const debounce = (fn, ms = 180) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const groupBy = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
  const pct = (a, b, dp = 1) => (b ? ((a / b) * 100).toFixed(dp) : '0.0') + '%';
  // deterministic RNG for seed data
  K.rng = (seed = 7) => { let s = seed >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = (arr) => arr[Math.floor(r() * arr.length)]; r.chance = (p) => r() < p; return r; };
  Object.assign(K, { $, $$, esc, ic, uid, num, kes, MON, DAY, pad, H, D, M, sod, date, dshort, time, when, ago, dur, mmss, phone, intl, okPhone, masked, masker, initials, debounce, sum, groupBy, pct });

  /* ---------- store ---------- */
  K.store = function (key, seed, version) {
    const S = { key, version, data: null };
  /* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
    S.load = () => {
      try { S.data = JSON.parse(scrubPhones(localStorage.getItem(key))); } catch (e) { S.data = null; }
      if (!S.data || S.data._v !== version) { S.data = seed(); S.data._v = version; S.save(); }
      return S.data;
    };
    S.save = () => { try { localStorage.setItem(key, JSON.stringify(S.data)); } catch (e) { console.warn('save failed', e); } };
    S.reset = () => { S.data = seed(); S.data._v = version; S.save(); };
    return S;
  };
  K.log = (msg, kind = 'info') => { const d = K.db.data; d.activity = d.activity || []; d.activity.unshift({ id: uid('a'), t: Date.now(), msg, kind }); d.activity.length = Math.min(d.activity.length, 200); };

  /* ---------- delegated actions ---------- */
  K.act = {};
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = K.act[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-ch]'); if (el && K.act[el.dataset.ch]) K.act[el.dataset.ch](el, e); });
  document.addEventListener('input', (e) => { const el = e.target.closest('[data-in]'); if (el && K.act[el.dataset.in]) K.act[el.dataset.in](el, e); });

  /* ---------- toasts ---------- */
  K.toast = (msg, kind = 'ok', ms = 3200) => {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind;
    t.innerHTML = ic(kind === 'bad' ? 'circle-x' : kind === 'warn' ? 'triangle-alert' : kind === 'info' ? 'info' : 'circle-check') + `<div>${msg}</div>`;
    box.appendChild(t); setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .2s'; setTimeout(() => t.remove(), 220); }, ms);
  };

  /* ---------- modal / drawer / confirm ---------- */
  /* tables inside dialogs and drawers become stacked records on phones: label each cell from its column header */
  K.autoStack = (root) => { $$('table.tbl', root).forEach((t) => { if (t.classList.contains('stack')) return; const hs = $$('thead th', t).map((h) => h.textContent.trim()); if (!hs.length) return; t.classList.add('stack'); $$('tbody tr', t).forEach((tr) => [...tr.children].forEach((td, i) => { if (!td.hasAttribute('data-label')) td.setAttribute('data-label', hs[i] || ''); if (i === 0 && !tr.querySelector('.lead')) td.classList.add('lead'); })); }); };
  K.modal = ({ title, body, foot = '', size = '', onMount, onClose }) => {
    const s = document.createElement('div'); s.className = 'scrim';
    s.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${title}</h3><button class="iconbtn" data-close aria-label="Close">${ic('x')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
    const close = () => { s.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    s.addEventListener('mousedown', (e) => { if (e.target === s) close(); });
    s.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(s);
    const m = s.querySelector('.modal'); m.close = close; K.autoStack(m);
    const f = m.querySelector('input:not([type=hidden]):not([readonly]),select,textarea'); if (f && !('ontouchstart' in window)) setTimeout(() => f.focus(), 30);
    onMount && onMount(m, close);
    return m;
  };
  K.drawer = ({ title, body, foot = '', onMount }) => {
    $$('.drawer,.drawer-scrim').forEach((x) => x.remove());
    const sc = document.createElement('div'); sc.className = 'drawer-scrim';
    const d = document.createElement('aside'); d.className = 'drawer'; d.setAttribute('role', 'dialog');
    d.innerHTML = `<header><h3>${title}</h3><button class="iconbtn" data-close aria-label="Close">${ic('x')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
    const close = () => { d.remove(); sc.remove(); document.removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape' && !$('.scrim')) close(); };
    sc.onclick = close; d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', key);
    document.body.append(sc, d); d.close = close; K.autoStack(d); onMount && onMount(d, close); return d;
  };
  K.closeDrawer = () => $$('.drawer,.drawer-scrim').forEach((x) => x.remove());
  K.confirm = (title, text, okLabel = 'Confirm', danger = false) => new Promise((res) => {
    let done = false;
    K.modal({ title, size: 'narrow', body: `<p style="margin:0" class="muted">${text}</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${okLabel}</button>`,
      onMount: (m, close) => { m.querySelector('[data-ok]').onclick = () => { done = true; close(); res(true); }; }, onClose: () => { if (!done) res(false); } });
  });

  /* ---------- forms ---------- */
  // fields: [{k,label,type,value,options:[[v,l]]|[v],full,hint,req,min,max,step,ph}]
  K.fields = (fs) => `<div class="fgrid">${fs.map((f) => {
    if (f.type === 'html') return `<div class="${f.full ? 'full' : ''}">${f.html}</div>`;
    const v = f.value == null ? '' : f.value; const id = 'f_' + f.k;
    let input;
    if (f.type === 'select') input = `<select class="sel" name="${f.k}" id="${id}" ${f.req ? 'required' : ''}>${(f.options || []).map((o) => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea class="in" name="${f.k}" id="${id}" rows="${f.rows || 3}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
    else if (f.type === 'check') return `<label class="chk ${f.full ? 'full' : ''}"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
    else if (f.type === 'multi') input = `<div class="chips" data-multi="${f.k}">${(f.options || []).map((o) => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<label class="chip ${(v || []).includes(ov) ? 'on' : ''}"><input type="checkbox" class="sr" value="${esc(ov)}" ${(v || []).includes(ov) ? 'checked' : ''} onchange="this.parentNode.classList.toggle('on',this.checked)">${esc(ol)}</label>`; }).join('')}</div>`;
    else input = `<input class="in" name="${f.k}" id="${id}" type="${f.type || 'text'}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${esc(f.ph || '')}" ${f.ro ? 'readonly' : ''}>`;
    return `<label class="field ${f.full ? 'full' : ''}" for="${id}"><span>${esc(f.label)}${f.req ? ' <b class="bad">*</b>' : ''}</span>${input}${f.hint ? `<small>${f.hint}</small>` : ''}</label>`;
  }).join('')}</div>`;
  K.read = (root) => {
    const o = {};
    $$('[name]', root).forEach((el) => { if (el.closest('[data-multi]')) return; if (el.type === 'checkbox') o[el.name] = el.checked; else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value); else o[el.name] = el.value.trim(); });
    $$('[data-multi]', root).forEach((g) => { o[g.dataset.multi] = $$('input:checked', g).map((i) => i.value); });
    return o;
  };
  K.require = (root, keys) => {
    let ok = true; $$('.in,.sel', root).forEach((e) => (e.style.borderColor = ''));
    keys.forEach((k) => { const el = $(`[name="${k}"]`, root); if (el && !String(el.value).trim()) { el.style.borderColor = 'var(--bad)'; ok = false; } });
    if (!ok) K.toast('Fill in the required fields', 'bad');
    return ok;
  };
  // open a CRUD form in a modal
  K.formModal = ({ title, fields, save, del, size = '', note = '' }) => K.modal({
    title, size, body: (note ? `<div class="note mb">${ic('info')}<div>${note}</div></div>` : '') + K.fields(fields),
    foot: `${del ? `<button class="btn danger" data-del style="margin-right:auto">${ic('trash-2')}Delete</button>` : ''}<button class="btn" data-close>Cancel</button><button class="btn pri" data-save>${ic('check')}Save</button>`,
    onMount: (m, close) => {
      m.querySelector('[data-save]').onclick = () => { const req = fields.filter((f) => f.req).map((f) => f.k); if (!K.require(m, req)) return; const r = save(K.read(m), m); if (r !== false) close(); };
      const db = m.querySelector('[data-del]'); if (db) db.onclick = async () => { if (await K.confirm('Delete this record?', 'This cannot be undone in the demo except by resetting demo data.', 'Delete', true)) { del(); close(); } };
      m.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') m.querySelector('[data-save]').click(); });
    },
  });

  /* ---------- tables ---------- */
  // K.table(id, {rows, cols:[{k,label,r,html(row),val(row),sort:false,lead}], search:[keys]|fn, filters:[{k,label,options,fn}], rowA, rowId, empty, per, tools})
  K.tstate = {};
  K.tdefs = {};
  K.table = (id, def) => {
    K.tdefs[id] = def;
    const st = (K.tstate[id] = K.tstate[id] || { q: '', f: {}, sort: def.sort || null, dir: def.dir || -1, page: 0 });
    return `<div class="panel" data-table="${id}">${def.title ? `<header><h3>${def.title}${def.sub ? `<span class="sub">${def.sub}</span>` : ''}</h3>${def.head || ''}</header>` : ''}
      ${def.search !== false || def.filters ? `<div class="tbar">${def.search !== false ? `<div class="tsearch">${ic('search')}<input class="in" placeholder="${esc(def.ph || 'Search')}" value="${esc(st.q)}" data-tq="${id}" aria-label="Search table"></div>` : ''}
      ${(def.filters || []).map((f) => `<select class="sel" data-tf="${id}" data-k="${f.k}" aria-label="${esc(f.label)}"><option value="">${esc(f.label)}: all</option>${f.options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${st.f[f.k] === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`).join('')}
      <span class="grow"></span>${def.tools || ''}</div>` : ''}
      <div data-tbody="${id}">${K.tbody(id)}</div></div>`;
  };
  K.tbody = (id) => {
    const def = K.tdefs[id], st = K.tstate[id];
    let rows = (typeof def.rows === 'function' ? def.rows() : def.rows).slice();
    const q = st.q.toLowerCase().trim();
    if (q) rows = rows.filter((r) => (typeof def.search === 'function' ? def.search(r) : (def.search || def.cols.map((c) => c.k)).map((k) => (typeof k === 'function' ? k(r) : r[k])).join(' ')).toLowerCase().includes(q));
    (def.filters || []).forEach((f) => { const v = st.f[f.k]; if (v) rows = rows.filter((r) => String(f.fn ? f.fn(r) : r[f.k]) === v); });
    if (st.sort) { const c = def.cols.find((c) => c.k === st.sort); if (c) { const g = c.val || ((r) => r[c.k]); rows.sort((a, b) => { const x = g(a), y = g(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; }); } }
    const per = def.per || 12, total = rows.length, pages = Math.max(1, Math.ceil(total / per));
    st.page = Math.min(st.page, pages - 1);
    const view = rows.slice(st.page * per, st.page * per + per);
    if (!total) return `<div class="empty"><b>${def.emptyT || 'Nothing here yet'}</b>${def.empty || (q ? 'No records match your search.' : 'Records you add will appear here.')}</div>`;
    return `<table class="tbl stack"><thead><tr>${def.cols.map((c) => `<th class="${c.r ? 'r' : ''} ${c.sort === false ? '' : 'sortable'}" ${c.sort === false ? '' : `data-ts="${id}" data-k="${c.k}"`}>${c.label}${st.sort === c.k ? `<span class="arr">${st.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${view.map((r) => `<tr class="${def.rowA ? 'click' : ''}" ${def.rowA ? `data-a="${def.rowA}" data-id="${esc(r[def.rowId || 'id'])}"` : ''}>${def.cols.map((c) => `<td class="${c.r ? 'r' : ''} ${c.lead ? 'lead' : ''} ${c.cls || ''}" data-label="${esc(c.label)}">${c.html ? c.html(r) : esc(r[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="tfoot"><span>${total > per ? `${st.page * per + 1}–${Math.min(total, st.page * per + per)} of ` : ''}${num(total)} record${total === 1 ? '' : 's'}${def.foot ? ' · ' + def.foot(rows) : ''}</span>${pages > 1 ? `<span class="row"><button class="btn xs" data-tp="${id}" data-d="-1" ${st.page ? '' : 'disabled'}>${ic('chevron-left')}Prev</button><button class="btn xs" data-tp="${id}" data-d="1" ${st.page < pages - 1 ? '' : 'disabled'}>Next${ic('chevron-right')}</button></span>` : ''}</div>`;
  };
  K.tfiltered = (id) => { const def = K.tdefs[id], st = K.tstate[id]; let rows = typeof def.rows === 'function' ? def.rows() : def.rows; const q = st.q.toLowerCase(); if (q) rows = rows.filter((r) => (typeof def.search === 'function' ? def.search(r) : (def.search || def.cols.map((c) => c.k)).map((k) => (typeof k === 'function' ? k(r) : r[k])).join(' ')).toLowerCase().includes(q)); (def.filters || []).forEach((f) => { const v = st.f[f.k]; if (v) rows = rows.filter((r) => String(f.fn ? f.fn(r) : r[f.k]) === v); }); return rows; };
  K.retable = (id) => { const b = $(`[data-tbody="${id}"]`); if (b) b.innerHTML = K.tbody(id); };
  document.addEventListener('input', debounce((e) => { const id = e.target.dataset && e.target.dataset.tq; if (id) { K.tstate[id].q = e.target.value; K.tstate[id].page = 0; K.retable(id); } }, 120));
  document.addEventListener('change', (e) => { const id = e.target.dataset && e.target.dataset.tf; if (id) { K.tstate[id].f[e.target.dataset.k] = e.target.value; K.tstate[id].page = 0; K.retable(id); } });
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-ts]'); if (s) { const st = K.tstate[s.dataset.ts]; if (st.sort === s.dataset.k) st.dir *= -1; else { st.sort = s.dataset.k; st.dir = 1; } K.retable(s.dataset.ts); return; }
    const p = e.target.closest('[data-tp]'); if (p) { K.tstate[p.dataset.tp].page += Number(p.dataset.d); K.retable(p.dataset.tp); }
  });

  /* ---------- charts (SVG) ---------- */
  const tipEl = () => { let t = $('#ctip'); if (!t) { t = document.createElement('div'); t.id = 'ctip'; t.className = 'ctip'; t.style.position = 'fixed'; document.body.appendChild(t); } return t; };
  document.addEventListener('mousemove', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); const t = tipEl(); if (!el) { t.style.display = 'none'; return; } t.innerHTML = el.dataset.tip; t.style.display = 'block'; t.style.left = e.clientX + 'px'; t.style.top = e.clientY - 8 + 'px'; });
  const nice = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
  const short = (v) => (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'm' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'k' : String(Math.round(v)));
  // series: [{name,data:[],color}] labels: []
  K.charts = {}; let _cid = 0;
  K.chart = (cfg) => { const id = 'c' + (++_cid); K.charts[id] = cfg; return `<div class="chart" data-chart="${id}" style="min-height:${(cfg.h || 220) + (cfg.series.length > 1 ? 26 : 0)}px">${K.drawChart(cfg, 640)}</div>`; };
  K.drawCharts = () => { $$('[data-chart]').forEach((el) => { const c = K.charts[el.dataset.chart]; const w = Math.round(el.clientWidth); if (c && w > 50 && w !== el._w) { el._w = w; el.innerHTML = K.drawChart(c, w); } }); };
  window.addEventListener('resize', debounce(K.drawCharts, 120));
  K.drawChart = ({ labels, series, type = 'bar', h = 220, fmt = (v) => num(v), stacked = false, every = 1 }, W) => {
    const P = { l: 44, r: 8, t: 10, b: 24 }, iw = W - P.l - P.r, ih = h - P.t - P.b;
    const n = labels.length, bw = iw / n;
    if (W < 520 && every < 2 && n > 8) every = Math.ceil(n / 7); else if (W < 520 && n > 12) every = Math.max(every, Math.ceil(n / 7));
    const tot = labels.map((_, i) => (stacked ? sum(series, (s) => s.data[i]) : Math.max(...series.map((s) => s.data[i] || 0))));
    const max = nice(Math.max(4, ...tot) * 1.05);
    let g = '<g class="grid">'; for (let i = 0; i <= 4; i++) { const y = P.t + ih - (ih * i) / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text x="${P.l - 6}" y="${y + 3.5}" text-anchor="end" class="mono">${short((max * i) / 4)}</text>`; } g += '</g>';
    let lab = labels.map((l, i) => (i % every === 0 ? `<text x="${P.l + bw * i + bw / 2}" y="${h - 6}" text-anchor="middle">${esc(l)}</text>` : '')).join('');
    let body = '';
    if (type === 'bar') {
      const gw = Math.min(bw * 0.68, 64), sw = stacked ? gw : gw / series.length;
      labels.forEach((l, i) => { let acc = 0; series.forEach((s, j) => { const v = s.data[i] || 0, bh = (v / max) * ih; const x = P.l + bw * i + (bw - gw) / 2 + (stacked ? 0 : sw * j); const y = P.t + ih - bh - (stacked ? (acc / max) * ih : 0); acc += v; body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, sw - (stacked ? 0 : 1.5)).toFixed(1)}" height="${Math.max(0, bh).toFixed(1)}" rx="1.5" fill="${s.color || 'var(--accent)'}" data-tip="${esc(l)} · ${esc(s.name)}<br><b>${esc(fmt(v))}</b>"/>`; }); });
    } else {
      series.forEach((s) => {
        const pts = s.data.map((v, i) => [P.l + bw * i + bw / 2, P.t + ih - ((v || 0) / max) * ih]);
        const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
        if (s.area !== false) body += `<path d="${d} L${pts[pts.length - 1][0]} ${P.t + ih} L${pts[0][0]} ${P.t + ih} Z" fill="${s.color || 'var(--accent)'}" opacity=".09"/>`;
        body += `<path d="${d}" fill="none" stroke="${s.color || 'var(--accent)'}" stroke-width="2" ${s.dash ? 'stroke-dasharray="4 4"' : ''}/>`;
        body += pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="transparent" data-tip="${esc(labels[i])} · ${esc(s.name)}<br><b>${esc(fmt(s.data[i]))}</b>"/><circle cx="${p[0]}" cy="${p[1]}" r="2.4" fill="${s.color || 'var(--accent)'}" pointer-events="none"/>`).join('');
      });
    }
    const leg = series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color || 'var(--accent)'}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    return `<svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="Chart">${g}${body}${lab}</svg>${leg}`;
  };
  K.hbars = (items, fmt = (v) => num(v), color) => { const max = Math.max(1, ...items.map((i) => i.v)); return `<div class="bar-h">${items.map((i) => `<div class="r"><span class="lab" title="${esc(i.l)}">${esc(i.l)}</span><span class="t"><i style="width:${((i.v / max) * 100).toFixed(1)}%;${i.c || color ? `background:${i.c || color}` : ''}"></i></span><span class="num" style="text-align:right">${esc(fmt(i.v))}</span></div>`).join('')}</div>`; };
  K.spark = (data, color = 'var(--accent)', w = 90, h = 26) => { const max = Math.max(1, ...data), min = Math.min(...data); const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / (max - min || 1)) * (h - 4)).toFixed(1)}`).join(' '); return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`; };
  K.kpis = (items) => `<div class="kpis">${items.map((k) => `<div class="kpi"><label>${k.l}</label><div class="v ${k.txt ? 'txt' : ''}">${k.v}${k.u ? `<small>${k.u}</small>` : ''}</div>${k.d ? `<div class="d">${k.d}</div>` : ''}</div>`).join('')}</div>`;
  K.badge = (txt, kind = '') => `<span class="b ${kind}">${esc(txt)}</span>`;
  K.DEMO = '<span class="demo-tag" title="Simulated integration for this demo">demo</span>';

  /* ---------- exports ---------- */
  K.download = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  K.csv = (name, rows, cols) => { const q = (v) => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; const txt = [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(c.v ? c.v(r) : r[c.k])).join(','))].join('\r\n'); K.download(name, new Blob(['\ufeff' + txt], { type: 'text/csv' })); K.toast('CSV downloaded: ' + esc(name)); };
  // helper to style an ExcelJS sheet header
  K.xhead = (ws, accent = 'FF1D1C18') => { const r = ws.getRow(1); r.font = { bold: true, color: { argb: 'FFFFFFFF' } }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: accent } }; r.alignment = { vertical: 'middle' }; r.height = 20; ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.columns.forEach((c) => { c.width = Math.max(12, (c.header || '').length + 4); }); };
  K.xlsx = async (name, build) => {
    if (!window.ExcelJS) { K.toast('Spreadsheet library not loaded', 'bad'); return; }
    const wb = new ExcelJS.Workbook(); wb.creator = 'Pentarch Systems'; wb.created = new Date();
    await build(wb);
    const buf = await wb.xlsx.writeBuffer();
    K.download(name, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    K.toast('Excel workbook downloaded: ' + esc(name));
  };
  K.print = (title, html, css = '') => {
    const w = window.open('', '_blank');
    if (!w) { K.toast('Allow pop-ups to print', 'warn'); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{margin:12mm}body{font-family:"Onest",system-ui,sans-serif;color:#1d1c18;font-size:12px}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #ddd}th{background:#f3f1ec}.r{text-align:right}.foot{margin-top:14px;color:#87837a;font-size:10px}${css}</style></head><body>${html}<div class="foot">Generated by ${esc(K.cfg ? K.cfg.name : 'Pentarch')} · by Pentarch Systems · ${date(Date.now())} ${time(Date.now())}</div><script>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  };

  /* ---------- theme ---------- */
  K.theme = () => document.documentElement.dataset.theme || 'light';
  K.setTheme = (t) => { document.documentElement.dataset.theme = t; localStorage.setItem('pentarch-suite-theme', t); const b = $('[data-a="theme"]'); if (b) b.innerHTML = ic(t === 'dark' ? 'sun' : 'moon'); };
  K.act.theme = () => K.setTheme(K.theme() === 'dark' ? 'light' : 'dark');

  /* ---------- shell + router ---------- */
  // cfg: {product,name,short,tenant:{name,sub},nav:[{g,items:[{id,label,icon,count:fn}]}],routes:{id:fn(param)},search:fn(q)->[{t,s,href}],tour:[...],home}
  K.boot = (cfg) => {
    K.cfg = cfg;
    document.documentElement.dataset.product = cfg.product;
    document.documentElement.dataset.theme = localStorage.getItem('pentarch-suite-theme') === 'dark' ? 'dark' : 'light';
    K.db.load();
    const app = document.getElementById('app');
    app.innerHTML = `<div class="shell"><aside class="side" id="side">
        <div class="brand"><span class="mark">${esc(cfg.mark)}</span><span class="wm"><small>Pentarch</small><b>${esc(cfg.short)}</b></span></div>
        <div class="tenant" data-tour="tenant"><span class="av">${esc(initials(cfg.tenant().name))}</span><span><b>${esc(cfg.tenant().name)}</b><span>${esc(cfg.tenant().sub)}</span></span></div>
        <nav class="nav" id="nav" aria-label="Main"></nav>
        <div class="side-foot"><span>by <b>Pentarch Systems</b></span><span class="mono">v1.4</span></div></aside>
      <div class="main"><header class="top">
        <button class="iconbtn burger" data-a="burger" aria-label="Open menu">${ic('menu')}</button>
        <div class="gsearch" data-tour="search">${ic('search')}<input id="gq" placeholder="${esc(cfg.searchPh || 'Search')}" autocomplete="off" aria-label="Search everything"><kbd>/</kbd><div class="gresults" id="gres"></div></div>
        <span class="spacer"></span>
        ${cfg.topExtra ? cfg.topExtra() : ''}
        <button class="iconbtn" data-a="theme" aria-label="Toggle dark mode" title="Dark mode">${ic(K.theme() === 'dark' ? 'sun' : 'moon')}</button>
        <button class="iconbtn" data-a="help" aria-label="Help" title="Help" data-tour="help">${ic('circle-help')}</button>
        <span class="me" title="${esc(cfg.user.name)} · ${esc(cfg.user.role)}">${esc(initials(cfg.user.name))}</span>
      </header><main class="view" id="view" tabindex="-1"></main></div></div>`;
    const gq = $('#gq'), gres = $('#gres'); if (innerWidth < 520) gq.placeholder = 'Search';
    gq.addEventListener('input', debounce(() => { const q = gq.value.trim(); if (q.length < 2) { gres.classList.remove('on'); return; } const r = cfg.search(q.toLowerCase()).slice(0, 12); gres.innerHTML = r.length ? r.map((x) => `<a href="${x.href}">${esc(x.t)}<small>${esc(x.s)}</small></a>`).join('') : '<div class="empty" style="padding:16px">No matches</div>'; gres.classList.add('on'); }, 120));
    gq.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = $('a', gres); if (a) { location.hash = a.getAttribute('href'); gres.classList.remove('on'); gq.value = ''; } } if (e.key === 'Escape') gres.classList.remove('on'); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.gsearch')) gres.classList.remove('on'); else if (e.target.closest('.gresults a')) { gres.classList.remove('on'); gq.value = ''; } });
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); gq.focus(); } });
    window.addEventListener('hashchange', K.render);
    K.render();
    if (!localStorage.getItem(cfg.product + '-toured') && !/notour/.test(location.search)) setTimeout(() => K.tour(cfg.tour), 600);
    if (cfg.tick) setInterval(() => { if (!$('.scrim') && !$('.drawer') && !document.hidden) cfg.tick(); }, cfg.tickMs || 1000);
  };
  K.route = () => { const p = (location.hash.replace(/^#\/?/, '') || K.cfg.home).split('/'); return { id: p[0], arg: p.slice(1).map(decodeURIComponent) }; };
  K.renderNav = () => {
    const r = K.route();
    $('#nav').innerHTML = K.cfg.nav.map((g) => `${g.g ? `<h6>${esc(g.g)}</h6>` : ''}${g.items.map((i) => { const c = i.count ? i.count() : 0; return `<a href="#/${i.id}" class="${r.id === i.id ? 'on' : ''}" data-tour="nav-${i.id}">${ic(i.icon)}<span>${esc(i.label)}</span>${c ? `<span class="count">${c}</span>` : ''}</a>`; }).join('')}`).join('');
  };
  K.render = () => {
    const r = K.route(); const fn = K.cfg.routes[r.id] || K.cfg.routes[K.cfg.home];
    K.renderNav(); if (!K._keepScroll) K.closeSide();
    const v = $('#view'); const sy = K._keepScroll ? window.scrollY : 0;
    v.innerHTML = fn(...r.arg);
    K._after && K._after.forEach((f) => f()); K._after = []; K.drawCharts(); K.cfg.onRender && K.cfg.onRender();
    if (!K._keepScroll) window.scrollTo(0, 0); else window.scrollTo(0, sy);
    K._keepScroll = false;
    document.title = (($('.ph h1', v) || {}).textContent || K.cfg.name) + ' · ' + K.cfg.name;
  };
  K.after = (f) => { (K._after = K._after || []).push(f); };
  K.refresh = () => { K._keepScroll = true; K.render(); };
  K.go = (h) => { if (location.hash === h) K.render(); else location.hash = h; };
  K.closeSide = () => { const s = $('#side'); if (s) s.classList.remove('open'); $$('.side-scrim').forEach((x) => x.remove()); };
  K.act.burger = () => { const s = $('#side'); s.classList.add('open'); const sc = document.createElement('div'); sc.className = 'side-scrim'; sc.onclick = K.closeSide; document.body.appendChild(sc); };
  K.ph = (title, sub, acts = '', crumb = '') => `<div class="ph"><div class="t">${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
  K.tabs = (name, list, cur) => `<div class="tabs" role="tablist">${list.map(([id, l, c]) => `<button role="tab" class="${cur === id ? 'on' : ''}" data-a="tab" data-tab="${name}" data-v="${id}">${l}${c != null ? `<span class="count">${c}</span>` : ''}</button>`).join('')}</div>`;
  K.tabv = {};
  K.act.tab = (el) => { K.tabv[el.dataset.tab] = el.dataset.v; K.refresh(); };

  /* ---------- help ---------- */
  K.act.help = (el) => {
    $$('.menu.help').forEach((m) => m.remove());
    const m = document.createElement('div'); m.className = 'menu help';
    const r = el.getBoundingClientRect(); m.style.top = r.bottom + 6 + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px'; m.style.position = 'fixed';
    m.innerHTML = `<button data-a="tourStart">${ic('navigation')}Take the guided tour</button><button data-a="shortcuts">${ic('hash')}Keyboard shortcuts</button><button data-a="about">${ic('info')}About ${esc(K.cfg.name)}</button><hr><button data-a="resetDemo" style="color:var(--bad)">${ic('rotate-ccw')}Reset demo data</button>`;
    document.body.appendChild(m);
    setTimeout(() => document.addEventListener('click', function f(e) { if (!e.target.closest('.menu.help') || e.target.closest('button')) { m.remove(); document.removeEventListener('click', f); } }), 0);
  };
  K.act.tourStart = () => { location.hash = '#/' + K.cfg.home; setTimeout(() => K.tour(K.cfg.tour), 150); };
  K.act.shortcuts = () => K.modal({ title: 'Keyboard shortcuts', size: 'narrow', body: `<dl class="dl"><dt><span class="kbd">/</span></dt><dd>Search everything</dd><dt><span class="kbd">Esc</span></dt><dd>Close a dialog or panel</dd><dt><span class="kbd">Enter</span></dt><dd>Save the open form</dd>${(K.cfg.keys || []).map(([k, l]) => `<dt><span class="kbd">${k}</span></dt><dd>${l}</dd>`).join('')}</dl>` });
  K.act.about = () => K.modal({ title: K.cfg.name, size: 'narrow', body: `<p style="margin-top:0">${esc(K.cfg.about)}</p><p class="muted small">by Pentarch Systems · Nairobi, Kenya. Payments, SMS, WhatsApp, voice and router connections in this demo are simulated and marked ${K.DEMO}. Your changes are saved in this browser only.</p>` });
  K.act.resetDemo = async () => { if (await K.confirm('Reset demo data?', 'All changes you made in this browser are replaced with fresh sample data.', 'Reset', true)) { K.db.reset(); Object.keys(K.tstate).forEach((k) => delete K.tstate[k]); K.tabv = {}; K.cfg.onReset && K.cfg.onReset(); location.hash = '#/' + K.cfg.home; K.render(); K.toast('Demo data reset'); } };

  /* ---------- tour ---------- */
  K.tour = (steps) => {
    if (!steps || !steps.length) return;
    let i = 0; K.endTour && K.endTour();
    const hl = document.createElement('div'); hl.className = 'tour-hl';
    const pop = document.createElement('div'); pop.className = 'tour-pop'; pop.setAttribute('role', 'dialog');
    document.body.append(hl, pop);
    const end = (K.endTour = () => { hl.remove(); pop.remove(); localStorage.setItem(K.cfg.product + '-toured', '1'); window.removeEventListener('resize', show); K.endTour = null; });
    const show = () => {
      const s = steps[i];
      if (s.route && K.route().id !== s.route) { location.hash = '#/' + s.route; setTimeout(show, 120); return; }
      let el = s.sel && $(s.sel);
      if (el && innerWidth <= 860 && el.closest('#side') && !$('#side').classList.contains('open')) el = null;
      if (el) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); Object.assign(hl.style, { display: 'block', left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
        const pw = Math.min(340, innerWidth - 24); let left = r.right + 14, top = r.top; if (left + pw > innerWidth - 12) { left = Math.max(12, Math.min(innerWidth - pw - 12, r.left)); top = r.bottom + 12; if (top + 200 > innerHeight) top = Math.max(12, r.top - 210); }
        Object.assign(pop.style, { left: left + 'px', top: Math.max(12, Math.min(top, innerHeight - 220)) + 'px', transform: 'none' });
      } else { hl.style.display = 'none'; Object.assign(pop.style, { left: '50%', top: '30%', transform: 'translateX(-50%)' }); }
      pop.innerHTML = `<div class="step">Step ${i + 1} of ${steps.length}</div><h4>${s.title}</h4><p>${s.text}</p><div class="row"><button class="btn ghost sm" data-t="skip">Skip tour</button><span class="row">${i ? '<button class="btn sm" data-t="back">Back</button>' : ''}<button class="btn pri sm" data-t="next">${i === steps.length - 1 ? 'Finish' : 'Next'}</button></span></div>`;
    };
    pop.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t; if (t === 'skip') return end(); if (t === 'back') i--; else if (++i >= steps.length) return end(); show(); });
    window.addEventListener('resize', show);
    show();
  };

  /* ---------- simulated phone notification (SMS/WhatsApp) ---------- */
  K.notify = (from, text, channel = 'SMS') => {
    let box = $('.sms-pop-wrap'); if (!box) { box = document.createElement('div'); box.className = 'sms-pop-wrap'; document.body.appendChild(box); }
    const n = document.createElement('div'); n.className = 'sms-pop';
    n.innerHTML = `<div class="sp-h">${ic(channel === 'WhatsApp' ? 'message-circle' : 'message-square')}<b>${esc(from)}</b><span>${esc(channel)} · now</span>${K.DEMO}</div><div class="sp-b">${esc(text)}</div>`;
    box.appendChild(n); setTimeout(() => { n.style.opacity = '0'; setTimeout(() => n.remove(), 250); }, 5200);
  };
  // fill {{vars}}
  K.fill = (tpl, vars) => String(tpl || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  K.smsParts = (txt) => { const n = (txt || '').length; return n <= 160 ? 1 : Math.ceil(n / 153); };
})();
