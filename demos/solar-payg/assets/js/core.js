/* Pentarch Systems — solar product line core (shell, store, tables, dialogs, exports, tour, simulated integrations). */
(function () {
  'use strict';
  const K = (window.K = {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  K.$ = $; K.$$ = $$;

  /* ---------- formatting ---------- */
  K.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  K.icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${(window.KIT_ICONS || {})[n] || ''}</svg>`;
  const nf0 = new Intl.NumberFormat('en-KE', { maximumFractionDigits: 0 });
  K.n = (v, d = 0) => (v == null || isNaN(v) ? '—' : new Intl.NumberFormat('en-KE', { minimumFractionDigits: d, maximumFractionDigits: d }).format(+v));
  K.kes = (v, d = 0) => (v == null || isNaN(v) ? '—' : 'KES ' + (d ? K.n(v, d) : nf0.format(Math.round(+v))));
  K.pct = (v, d = 1) => (v == null || isNaN(v) ? '—' : K.n(v * 100, d) + '%');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  K.MON = MON;
  K.date = (d) => { if (!d) return '—'; const x = new Date(d); if (isNaN(x)) return '—'; return `${x.getDate()} ${MON[x.getMonth()]} ${x.getFullYear()}`; };
  K.dt = (d) => { if (!d) return '—'; const x = new Date(d); return `${K.date(x)}, ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
  K.time = (d) => { const x = new Date(d); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
  K.iso = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  K.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  K.daysBetween = (a, b) => Math.round((new Date(K.iso(b)) - new Date(K.iso(a))) / 864e5);
  K.ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago'; };
  K.uid = (p = '') => p + Math.random().toString(36).slice(2, 8).toUpperCase();
  K.seq = (col, prefix, pad = 4) => { const n = (K.db.meta.seq[col] = (K.db.meta.seq[col] || 0) + 1); return prefix + String(n).padStart(pad, '0'); };
  K.masked = (p) => /\u2022/.test(String(p || ''));
  // A masked demo number cannot receive a prompt, so payment fields get the obviously fictional 0700 000 form.
  K.stkPhone = (p) => (K.masked(p) ? '0700 000 ' + String(p).slice(-3) : p);
  K.phone = (p) => { if (K.masked(p)) return String(p); p = String(p || '').replace(/\s/g, ''); if (/^0\d{9}$/.test(p)) return '+254 ' + p.slice(1, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7); return p; };
  K.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  K.rnd = (a, b) => a + Math.random() * (b - a);
  K.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  K.sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  K.badge = (txt, kind = '') => `<span class="b ${kind}">${K.esc(txt)}</span>`;
  K.demo = '<span class="demo-tag" title="Simulated for this demo">demo</span>';

  /* ---------- store ---------- */
  K.initDB = function (key, seed) {
    K.dbKey = 'pss:' + key;
    K.seedFn = seed;
    /* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
    try { K.db = JSON.parse(scrubPhones(localStorage.getItem(K.dbKey))); } catch (e) { K.db = null; }
    if (!K.db || !K.db.meta) { K.db = seed(); K.db.meta = Object.assign({ seq: {}, created: Date.now() }, K.db.meta || {}); K.save(); }
    return K.db;
  };
  let saveT = null;
  K.save = function () {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try { localStorage.setItem(K.dbKey, JSON.stringify(K.db)); }
      catch (e) { K.toast('Browser storage is full. Remove some photos or reset the demo data.', 'bad'); }
    }, 60);
  };
  K.saveNow = () => { clearTimeout(saveT); try { localStorage.setItem(K.dbKey, JSON.stringify(K.db)); } catch (e) {} };
  window.addEventListener('beforeunload', () => K.saveNow());
  K.resetDB = function () { localStorage.removeItem(K.dbKey); K.db = K.seedFn(); K.db.meta = Object.assign({ seq: {}, created: Date.now() }, K.db.meta || {}); K.saveNow(); };
  K.find = (col, id) => (K.db[col] || []).find((x) => x.id === id);
  K.upsert = (col, obj) => { const a = (K.db[col] = K.db[col] || []); const i = a.findIndex((x) => x.id === obj.id); if (i >= 0) a[i] = obj; else a.unshift(obj); K.save(); return obj; };
  K.remove = (col, id) => { K.db[col] = (K.db[col] || []).filter((x) => x.id !== id); K.save(); };
  K.log = (text, kind = 'info') => { (K.db.activity = K.db.activity || []).unshift({ id: K.uid('A'), at: Date.now(), text, kind }); K.db.activity = K.db.activity.slice(0, 200); K.save(); };

  /* ---------- theme ---------- */
  K.theme = () => document.documentElement.getAttribute('data-theme') || 'light';
  K.setTheme = (t) => { if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); localStorage.setItem('pss-theme', t); if (K._onTheme) K._onTheme(); };
  if (localStorage.getItem('pss-theme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  K.css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  /* ---------- toasts ---------- */
  K.toast = function (msg, kind = 'good', ms = 3600) {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind;
    t.innerHTML = K.icon(kind === 'bad' ? 'circle-alert' : kind === 'warn' ? 'triangle-alert' : kind === 'info' ? 'info' : 'circle-check') + `<div>${msg}</div>`;
    box.appendChild(t); setTimeout(() => t.remove(), ms);
  };

  /* ---------- dialogs ---------- */
  K.dialog = function ({ title, body = '', wide = false, foot = null, onMount = null, onClose = null }) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${K.esc(title)}"><div class="hd"><h3>${K.esc(title)}</h3><button class="btn ghost sm icon" data-x aria-label="Close">${K.icon('x')}</button></div><div class="bd">${body}</div>${foot != null ? `<div class="ft">${foot}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    const api = { el: ov, dlg: $('.dlg', ov), close() { ov.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); } };
    const esc = (e) => { if (e.key === 'Escape') api.close(); };
    document.addEventListener('keydown', esc);
    $('[data-x]', ov).onclick = () => api.close();
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) api.close(); });
    onMount && onMount(api);
    const f = $('.bd input:not([type=hidden]):not([readonly]),.bd select,.bd textarea', ov); if (f && window.innerWidth > 640) setTimeout(() => f.focus(), 30);
    return api;
  };
  K.confirm = (msg, { title = 'Please confirm', ok = 'Confirm', danger = false } = {}) => new Promise((res) => {
    const d = K.dialog({ title, body: `<p>${msg}</p>`, foot: `<button class="btn" data-n>Cancel</button><button class="btn ${danger ? 'danger' : 'pri'}" data-y>${K.esc(ok)}</button>`, onClose: () => res(false) });
    $('[data-n]', d.el).onclick = () => d.close();
    $('[data-y]', d.el).onclick = () => { d.el.remove(); res(true); };
  });

  /* field: {k,l,type:text|number|date|select|textarea|tel|email|checkbox|file|readonly|html, opts:[[v,l]]|[v], req, hint, full, step, min, max, placeholder} */
  K.fieldHTML = function (f, v) {
    const id = 'f_' + f.k;
    const val = v == null ? (f.def != null ? f.def : '') : v;
    const attrs = `id="${id}" name="${f.k}" ${f.req ? 'required' : ''} ${f.placeholder ? `placeholder="${K.esc(f.placeholder)}"` : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step != null ? `step="${f.step}"` : ''} ${f.pattern ? `pattern="${f.pattern}"` : ''}`;
    let ctl;
    if (f.type === 'html') return `<div class="${f.full ? 'full' : ''}">${f.html}</div>`;
    if (f.type === 'select') ctl = `<select class="inp" ${attrs}>${(f.opts || []).map((o) => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${K.esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${K.esc(ol)}</option>`; }).join('')}</select>`;
    else if (f.type === 'textarea') ctl = `<textarea class="inp" ${attrs}>${K.esc(val)}</textarea>`;
    else if (f.type === 'checkbox') return `<label class="chk ${f.full ? 'full' : ''}"><input type="checkbox" ${attrs} ${val ? 'checked' : ''}> ${K.esc(f.l)}</label>`;
    else ctl = `<input class="inp ${f.type === 'number' ? 'num' : ''}" type="${f.type || 'text'}" value="${K.esc(val)}" ${attrs} ${f.readonly ? 'readonly' : ''}>`;
    return `<label class="f ${f.full ? 'full' : ''}" for="${id}"><span>${K.esc(f.l)}${f.req ? ' <span class="muted" aria-hidden="true">*</span>' : ''}</span>${ctl}${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</label>`;
  };
  K.readFields = function (root, fields) {
    const out = {};
    for (const f of fields) {
      if (f.type === 'html') continue;
      const el = $(`[name="${f.k}"]`, root); if (!el) continue;
      if (f.type === 'checkbox') out[f.k] = el.checked;
      else if (f.type === 'number') out[f.k] = el.value === '' ? null : +el.value;
      else out[f.k] = el.value.trim();
    }
    return out;
  };
  K.form = ({ title, fields, values = {}, submit = 'Save', wide = false, cols = 2, intro = '', onMount, validate }) => new Promise((res) => {
    const body = `${intro ? `<div class="note" style="margin-bottom:14px">${intro}</div>` : ''}<form class="fgrid ${cols === 3 ? 'c3' : ''}" novalidate>${fields.map((f) => K.fieldHTML(f, values[f.k])).join('')}<button type="submit" hidden></button></form>`;
    let done = false;
    const d = K.dialog({ title, body, wide, foot: `<button class="btn" data-n type="button">Cancel</button><button class="btn pri" data-y type="button">${K.esc(submit)}</button>`, onClose: () => { if (!done) res(null); } });
    const form = $('form', d.el);
    const go = () => {
      const missing = fields.filter((f) => f.req && f.type !== 'checkbox' && !String(($(`[name="${f.k}"]`, form) || {}).value || '').trim());
      $$('.inp', form).forEach((i) => (i.style.borderColor = ''));
      if (missing.length) { missing.forEach((f) => ($(`[name="${f.k}"]`, form).style.borderColor = 'var(--bad)')); K.toast('Fill in: ' + missing.map((f) => f.l).join(', '), 'warn'); return; }
      const v = K.readFields(form, fields);
      if (validate) { const err = validate(v); if (err) { K.toast(err, 'warn'); return; } }
      done = true; d.close(); res(v);
    };
    $('[data-n]', d.el).onclick = () => d.close();
    $('[data-y]', d.el).onclick = go;
    form.onsubmit = (e) => { e.preventDefault(); go(); };
    onMount && onMount(d, form);
  });

  /* ---------- popover menu ---------- */
  K.menu = function (anchor, items) {
    $$('.pop').forEach((p) => p.remove());
    const p = document.createElement('div'); p.className = 'pop';
    p.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button data-i="${i}" ${it.danger ? 'style="color:var(--bad)"' : ''}>${it.icon ? K.icon(it.icon) : ''}${K.esc(it.label)}</button>`)).join('');
    document.body.appendChild(p);
    const r = anchor.getBoundingClientRect();
    const w = p.offsetWidth;
    p.style.top = window.scrollY + r.bottom + 4 + 'px';
    p.style.left = Math.max(8, Math.min(window.scrollX + r.right - w, window.innerWidth - w - 8)) + 'px';
    p.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; p.remove(); items[+b.dataset.i].run(); };
    setTimeout(() => document.addEventListener('mousedown', function h(e) { if (!p.contains(e.target)) { p.remove(); document.removeEventListener('mousedown', h); } }), 0);
  };

  /* ---------- data table ---------- */
  /* opts: {el, rows (array or fn), cols:[{k,l,v(row),s(row),r,first,cls}], search:[keys]|fn, filters:[{k,l,opts:[...], v(row)}], actions(row)->html, onAction(act,row,btn), onRow(row), pageSize, empty, toolbarExtra, id, foot(rows)->html} */
  K.table = function (o) {
    const st = (K._tblState = K._tblState || {})[o.id || 'x'] || { q: '', f: {}, sort: o.sort || null, dir: o.dir || 1, page: 0 };
    K._tblState[o.id || 'x'] = st;
    const ps = o.pageSize || 12;
    function data() {
      let rows = (typeof o.rows === 'function' ? o.rows() : o.rows).slice();
      const q = st.q.toLowerCase().trim();
      if (q) rows = rows.filter((r) => (typeof o.search === 'function' ? o.search(r) : (o.search || []).map((k) => r[k]).join(' ')).toLowerCase().includes(q));
      for (const fl of o.filters || []) { const fv = st.f[fl.k]; if (fv) rows = rows.filter((r) => String(fl.v ? fl.v(r) : r[fl.k]) === fv); }
      if (st.sort) { const c = o.cols.find((c) => c.k === st.sort); if (c) { const sv = c.s || ((r) => r[c.k]); rows.sort((a, b) => { const x = sv(a), y = sv(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; }); } }
      return rows;
    }
    function draw() {
      const all = data();
      const pages = Math.max(1, Math.ceil(all.length / ps)); if (st.page >= pages) st.page = pages - 1;
      const rows = all.slice(st.page * ps, st.page * ps + ps);
      const tb = $('tbody', o.el);
      tb.innerHTML = rows.length ? rows.map((r) => `<tr class="${o.onRow ? 'click' : ''}" data-id="${K.esc(r.id)}">${o.cols.map((c, i) => `<td class="${c.r ? 'r' : ''} ${c.first || i === 0 ? 'first' : ''} ${c.cls || ''}" data-l="${K.esc(c.l)}">${c.v ? c.v(r) : K.esc(r[c.k])}</td>`).join('')}${o.actions ? `<td class="acts">${o.actions(r)}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${o.cols.length + (o.actions ? 1 : 0)}"><div class="empty"><b>${o.empty || 'Nothing here yet'}</b>${st.q || Object.values(st.f).some(Boolean) ? 'Try clearing the search or filters.' : ''}</div></td></tr>`;
      const tf = $('tfoot', o.el); if (tf) tf.innerHTML = o.foot ? o.foot(all) : '';
      $('.pager', o.el).innerHTML = `<span>${all.length ? `${st.page * ps + 1}–${Math.min(all.length, st.page * ps + ps)} of ${all.length}` : '0 records'}</span><span class="row"><button class="btn sm" data-pg="-1" ${st.page === 0 ? 'disabled' : ''} aria-label="Previous page">${K.icon('chevron-left')}</button><button class="btn sm" data-pg="1" ${st.page >= pages - 1 ? 'disabled' : ''} aria-label="Next page">${K.icon('chevron-right')}</button></span>`;
      $$('th.sort', o.el).forEach((th) => { th.querySelector('.arr').textContent = st.sort === th.dataset.k ? (st.dir > 0 ? '▲' : '▼') : ''; });
    }
    o.el.innerHTML = `<div class="toolbar">${o.search ? `<div class="search">${K.icon('search')}<input class="inp" type="search" placeholder="${K.esc(o.placeholder || 'Search')}" value="${K.esc(st.q)}" aria-label="Search"></div>` : ''}${(o.filters || []).map((fl) => `<select class="inp" data-f="${fl.k}" aria-label="${K.esc(fl.l)}"><option value="">${K.esc(fl.l)}: all</option>${fl.opts.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${K.esc(v)}" ${st.f[fl.k] === String(v) ? 'selected' : ''}>${K.esc(l)}</option>`; }).join('')}</select>`).join('')}${o.toolbarExtra || ''}</div><div class="tbl-wrap"><table class="t resp"><thead><tr>${o.cols.map((c) => `<th class="${c.r ? 'r' : ''} ${c.nosort ? '' : 'sort'}" data-k="${c.k}">${K.esc(c.l)}<span class="arr"></span></th>`).join('')}${o.actions ? '<th></th>' : ''}</tr></thead><tbody></tbody>${o.foot ? '<tfoot></tfoot>' : ''}</table><div class="pager"></div></div>`;
    const s = $('.search input', o.el); if (s) s.oninput = () => { st.q = s.value; st.page = 0; draw(); };
    $$('[data-f]', o.el).forEach((sel) => (sel.onchange = () => { st.f[sel.dataset.f] = sel.value; st.page = 0; draw(); }));
    $$('th.sort', o.el).forEach((th) => (th.onclick = () => { if (st.sort === th.dataset.k) st.dir = -st.dir; else { st.sort = th.dataset.k; st.dir = 1; } draw(); }));
    o.el.addEventListener('click', (e) => {
      const pg = e.target.closest('[data-pg]'); if (pg) { st.page += +pg.dataset.pg; draw(); return; }
      const act = e.target.closest('[data-act]');
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      const rowsAll = typeof o.rows === 'function' ? o.rows() : o.rows;
      const row = rowsAll.find((r) => String(r.id) === tr.dataset.id);
      if (act && o.onAction) { e.stopPropagation(); o.onAction(act.dataset.act, row, act); return; }
      if (e.target.closest('button,a,input,select,label')) return;
      if (o.onRow && row) o.onRow(row);
    });
    draw();
    return { draw, data };
  };

  /* ---------- exports ---------- */
  K.download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  K.csv = (name, rows) => { const s = rows.map((r) => r.map((c) => { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\r\n'); K.download(new Blob(['\ufeff' + s], { type: 'text/csv' }), name); K.toast('CSV downloaded: ' + name); };
  /* sheets: [{name, title, cols:[{h, w, fmt:'kes'|'num'|'pct'|'date'|'int'}], rows:[[v | {f:'B2*C2', v}]], totals:{colIndex: 'SUM'|formula-fn(r1,rN,colLetter)}, notes:[]}] */
  K.colL = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  K.xlsx = async function (name, sheets, meta = {}) {
    if (!window.ExcelJS) { K.toast('Excel engine not loaded', 'bad'); return; }
    const wb = new ExcelJS.Workbook(); wb.creator = 'Pentarch Systems'; wb.created = new Date();
    const NAVY = 'FF0F2554';
    const FMT = { kes: '#,##0;[Red]-#,##0', kes2: '#,##0.00', num: '#,##0.0', num2: '#,##0.00', int: '#,##0', pct: '0.0%', date: 'd mmm yyyy' };
    for (const sh of sheets) {
      const ws = wb.addWorksheet(sh.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: sh.title ? 4 : 1 }] });
      let r0 = 1;
      if (sh.title) {
        ws.getCell('A1').value = sh.title; ws.getCell('A1').font = { bold: true, size: 14, color: { argb: NAVY } };
        ws.getCell('A2').value = (meta.company || 'Dynamic Smart Systems') + (sh.sub ? ' · ' + sh.sub : '') + ' · generated ' + K.dt(new Date());
        ws.getCell('A2').font = { size: 9, color: { argb: 'FF6C7686' } };
        r0 = 4;
      }
      const hr = ws.getRow(r0);
      sh.cols.forEach((c, i) => { const cell = hr.getCell(i + 1); cell.value = c.h; cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; cell.alignment = { vertical: 'middle', wrapText: true }; ws.getColumn(i + 1).width = c.w || 14; });
      hr.height = 20;
      sh.rows.forEach((row, ri) => {
        const r = ws.getRow(r0 + 1 + ri);
        row.forEach((v, ci) => {
          const cell = r.getCell(ci + 1);
          if (v && typeof v === 'object' && !(v instanceof Date) && v.f) { const f = v.f.replace(/\{r\}/g, r0 + 1 + ri); cell.value = { formula: f, result: v.v }; }
          else cell.value = v instanceof Date ? v : v;
          const fm = sh.cols[ci] && sh.cols[ci].fmt; if (fm && FMT[fm]) cell.numFmt = FMT[fm];
          cell.border = { bottom: { style: 'hair', color: { argb: 'FFDDE1E7' } } };
        });
      });
      const first = r0 + 1, last = r0 + sh.rows.length;
      if (sh.totals && sh.rows.length) {
        const tr = ws.getRow(last + 1);
        tr.getCell(1).value = sh.totalsLabel || 'Total';
        Object.entries(sh.totals).forEach(([ci, how]) => {
          const L = K.colL(+ci); const cell = tr.getCell(+ci + 1);
          cell.value = { formula: typeof how === 'function' ? how(first, last, L) : `${how}(${L}${first}:${L}${last})` };
          const fm = sh.cols[ci] && sh.cols[ci].fmt; if (fm && FMT[fm]) cell.numFmt = FMT[fm];
        });
        tr.font = { bold: true }; tr.eachCell((c) => { c.border = { top: { style: 'thin', color: { argb: NAVY } } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F3F7' } }; });
      }
      if (sh.extra) sh.extra(ws, { first, last, r0, FMT, NAVY });
      (sh.notes || []).forEach((n, i) => { const c = ws.getCell(`A${last + 3 + i + (sh.totals ? 1 : 0)}`); c.value = n; c.font = { size: 9, italic: true, color: { argb: 'FF6C7686' } }; });
      if (sh.rows.length) ws.autoFilter = { from: { row: r0, column: 1 }, to: { row: r0, column: sh.cols.length } };
    }
    const buf = await wb.xlsx.writeBuffer();
    K.download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
    K.toast('Excel workbook downloaded: ' + name);
  };
  K.print = function (html, title) {
    let root = $('#print-root'); if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
    root.innerHTML = html; document.body.classList.add('printing');
    const old = document.title; if (title) document.title = title;
    setTimeout(() => { window.print(); setTimeout(() => { document.body.classList.remove('printing'); document.title = old; }, 400); }, 80);
  };
  K.letterhead = function (title, metaHTML) {
    const c = K.db.company || {};
    return `<div class="lh"><div><div class="co">${K.esc(c.name || 'Dynamic Smart Systems')}</div><div style="font-size:11px;color:#4a5464;margin-top:3px">${K.esc(c.address || 'Genesis House, Utawala, Nairobi, Kenya')}<br>Tel ${K.esc(c.phone || '0712 936 685')}${c.email ? ' · ' + K.esc(c.email) : ''}${c.pin ? '<br>KRA PIN ' + K.esc(c.pin) : ''}</div></div><div class="meta"><div style="font-size:17px;font-weight:700;color:#0f2554;letter-spacing:.02em">${K.esc(title)}</div>${metaHTML || ''}</div></div>`;
  };

  /* ---------- photos ---------- */
  K.readPhoto = (file, max = 960, q = 0.72) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; img.onerror = rej; img.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
  /* signature pad */
  K.sigPad = function (canvas) {
    const ctx = canvas.getContext('2d'); let draw = false, dirty = false;
    const fit = () => { const r = canvas.getBoundingClientRect(); canvas.width = r.width * 2; canvas.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = '#0f2554'; };
    fit();
    const pos = (e) => { const r = canvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [p.clientX - r.left, p.clientY - r.top]; };
    const start = (e) => { e.preventDefault(); draw = true; dirty = true; ctx.beginPath(); ctx.moveTo(...pos(e)); };
    const move = (e) => { if (!draw) return; e.preventDefault(); ctx.lineTo(...pos(e)); ctx.stroke(); };
    const end = () => (draw = false);
    canvas.addEventListener('mousedown', start); canvas.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false }); canvas.addEventListener('touchmove', move, { passive: false }); canvas.addEventListener('touchend', end);
    return { clear() { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; }, data() { return dirty ? canvas.toDataURL('image/png') : null; }, get dirty() { return dirty; } };
  };

  /* ---------- simulated integrations ---------- */
  const rc = () => 'TL' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'[Math.floor(Math.random() * 34)]).join('');
  K.mpesaRef = rc;
  K.sms = function (to, text, meta = {}) {
    (K.db.sms = K.db.sms || []).unshift(Object.assign({ id: K.uid('S'), at: Date.now(), to, text, status: 'Delivered' }, meta));
    K.db.sms = K.db.sms.slice(0, 300); K.save();
    K.toast(`SMS sent to ${K.esc(K.phone(to))} ${K.demo}`, 'info');
  };
  /* STK push: resolves {ok, receipt, amount, phone} */
  K.stk = ({ phone, amount, account, paybill = '4123987', title = 'M-Pesa payment' }) => new Promise((res) => {
    const d = K.dialog({
      title: title, body: `<div class="between" style="margin-bottom:12px"><div><div class="muted small">Daraja STK push ${K.demo}</div><div style="font-size:22px;font-weight:650" class="num">${K.kes(amount)}</div></div><span class="b info">Paybill ${paybill}</span></div>
      <div class="fgrid"><label class="f">Customer phone<input class="inp" name="ph" value="${K.esc(K.stkPhone(phone) || '')}"></label><label class="f">Account<input class="inp" name="ac" value="${K.esc(account || '')}" readonly></label></div>
      <div id="stk-st" class="note" style="margin-top:14px">Press <b>Send prompt</b>. The customer gets the M-Pesa PIN prompt on their phone.</div>`,
      foot: `<button class="btn" data-n>Cancel</button><button class="btn pri" data-y>${K.icon('send')}Send prompt</button>`,
      onClose: () => res({ ok: false })
    });
    let busy = false;
    $('[data-n]', d.el).onclick = () => d.close();
    $('[data-y]', d.el).onclick = () => {
      if (busy) return; const ph = $('[name=ph]', d.el).value.replace(/\s/g, '');
      if (!/^(0|\+?254)?7\d{8}$|^(0|\+?254)?1\d{8}$/.test(ph)) { K.toast('Enter a valid Safaricom number', 'warn'); return; }
      busy = true; const st = $('#stk-st', d.el);
      st.innerHTML = `${K.icon('smartphone')} Prompt sent to <b>${K.esc(K.phone(ph))}</b>. Waiting for the customer to enter their PIN…`;
      setTimeout(() => {
        st.className = 'note good';
        const receipt = rc();
        st.innerHTML = `${K.icon('circle-check')} Payment confirmed. M-Pesa receipt <b class="mono">${receipt}</b>`;
        $('[data-y]', d.el).style.display = 'none'; $('[data-n]', d.el).textContent = 'Close';
        setTimeout(() => { d.el.remove(); res({ ok: true, receipt, amount, phone: ph }); }, 1100);
      }, 1800);
    };
  });
  /* GPS with demo fallback */
  K.gps = (fallback) => new Promise((res) => {
    const fb = () => res(Object.assign({ demo: true, acc: 12 }, fallback || { lat: -1.2746, lng: 36.9817 }));
    if (!navigator.geolocation) return fb();
    let done = false; const t = setTimeout(() => { if (!done) { done = true; fb(); } }, 4000);
    navigator.geolocation.getCurrentPosition((p) => { if (done) return; done = true; clearTimeout(t); res({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) }); }, () => { if (!done) { done = true; clearTimeout(t); fb(); } }, { timeout: 3500 });
  });

  /* ---------- maps ---------- */
  K.map = function (el, { center = [-0.6, 37.6], zoom = 6, fit = null } = {}) {
    if (!window.L) { el.innerHTML = '<div class="empty">Map unavailable</div>'; return null; }
    const m = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(center, zoom);
    const outline = window.KENYA_OUTLINE ? L.geoJSON(window.KENYA_OUTLINE, { style: { color: '#0f2554', weight: 1.2, fillColor: '#0f2554', fillOpacity: 0.04 }, interactive: false }).addTo(m) : null;
    let errs = 0, shown = false;
    const tl = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' });
    tl.on('tileerror', () => { errs++; if (errs > 6 && !shown) { shown = true; el.classList.add('offline'); const n = L.control({ position: 'bottomleft' }); n.onAdd = () => { const d = L.DomUtil.create('div'); d.style.cssText = 'background:var(--surface);border:1px solid var(--line);padding:4px 8px;border-radius:5px;font-size:11px;color:var(--ink-3)'; d.textContent = 'Offline map: county outline only'; return d; }; n.addTo(m); } });
    tl.addTo(m);
    if (fit && fit.length) m.fitBounds(fit, { padding: [30, 30], maxZoom: 12 });
    setTimeout(() => m.invalidateSize(), 120);
    m._outline = outline;
    return m;
  };
  K.pin = (color, label = '') => L.divIcon({ className: 'kpin', html: `<span style="display:block;width:16px;height:16px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>${label ? `<b style="position:absolute;left:20px;top:-1px;white-space:nowrap;font:600 11px var(--font);color:#141a24;background:rgba(255,255,255,.9);padding:0 4px;border-radius:3px">${K.esc(label)}</b>` : ''}`, iconSize: [16, 16], iconAnchor: [8, 8] });

  /* ---------- charts ---------- */
  K.charts = [];
  K.chart = function (canvas, cfg) {
    if (!window.Chart) return null;
    const ink = K.css('--ink-3'), line = K.css('--line');
    Chart.defaults.font.family = K.css('--font'); Chart.defaults.font.size = 11.5; Chart.defaults.color = ink;
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 250 }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#141a24', padding: 9, cornerRadius: 6, titleFont: { weight: 600 } } } }, cfg.options || {});
    const sc = cfg.options.scales || {};
    if (cfg.type !== 'doughnut' && cfg.type !== 'pie') {
      cfg.options.scales = { x: Object.assign({ grid: { display: false }, border: { color: line }, ticks: { maxRotation: 0, autoSkipPadding: 14 } }, sc.x || {}), y: Object.assign({ grid: { color: line }, border: { display: false }, beginAtZero: true, ticks: { maxTicksLimit: 6 } }, sc.y || {}) };
      Object.keys(sc).forEach((k) => { if (k !== 'x' && k !== 'y') cfg.options.scales[k] = sc[k]; });
    }
    const c = new Chart(canvas, cfg); K.charts.push(c); return c;
  };
  K.killCharts = () => { K.charts.forEach((c) => { try { c.destroy(); } catch (e) {} }); K.charts = []; };

  /* ---------- tour ---------- */
  K.tour = function (steps, { force = false } = {}) {
    const key = K.dbKey + ':tour';
    if (!force && localStorage.getItem(key)) return;
    let i = 0; let hl, card;
    const end = () => { hl && hl.remove(); card && card.remove(); localStorage.setItem(key, '1'); window.removeEventListener('resize', place); };
    function place() {
      const s = steps[i]; let el = s.sel ? $(s.sel) : null;
      if (el && el.offsetParent === null && s.alt) el = $(s.alt);
      if (el && el.offsetParent !== null) { el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); Object.assign(hl.style, { display: 'block', left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
        const cw = Math.min(320, window.innerWidth - 24); let x = r.right + 14, y = r.top; if (x + cw > window.innerWidth - 12) { x = Math.max(12, Math.min(r.left, window.innerWidth - cw - 12)); y = r.bottom + 12; } if (y + 190 > window.innerHeight) y = Math.max(12, r.top - 200); Object.assign(card.style, { left: x + 'px', top: y + 'px' }); }
      else { hl.style.display = 'none'; Object.assign(card.style, { left: Math.max(12, (window.innerWidth - 320) / 2) + 'px', top: Math.max(60, window.innerHeight / 2 - 110) + 'px' }); }
    }
    function show() {
      const s = steps[i];
      if (s.go && location.hash !== s.go) { location.hash = s.go; setTimeout(show, 260); return; }
      card.innerHTML = `<div class="st">Step ${i + 1} of ${steps.length}</div><h4>${K.esc(s.title)}</h4><p>${s.text}</p><div class="row" style="justify-content:space-between"><button class="btn ghost sm" data-skip>Skip tour</button><span class="row">${i ? '<button class="btn sm" data-prev>Back</button>' : ''}<button class="btn pri sm" data-next>${i === steps.length - 1 ? 'Finish' : 'Next'}</button></span></div>`;
      $('[data-skip]', card).onclick = end; $('[data-next]', card).onclick = () => { if (i < steps.length - 1) { i++; show(); } else end(); };
      const pv = $('[data-prev]', card); if (pv) pv.onclick = () => { i--; show(); };
      setTimeout(place, 30);
    }
    hl = document.createElement('div'); hl.className = 'tour-hl'; card = document.createElement('div'); card.className = 'tour-card'; card.setAttribute('role', 'dialog');
    document.body.append(hl, card); window.addEventListener('resize', place);
    show();
  };

  /* ---------- DSS workspace: one shared key across the solar apps (same origin) ---------- */
  K.WS_KEY = 'pss:dss-workspace';
  K.SUITE = [['solar-design', 'Design', 'calculator'], ['solar-field', 'Field', 'hard-hat'], ['solar-monitor', 'Monitor', 'map'], ['solar-payg', 'PayGo', 'wallet'], ['solar-irrigation', 'FarmFlow', 'sprout']];
  K.wsRead = () => { try { return Object.assign({ jobs: [], calls: [], feed: [] }, JSON.parse(localStorage.getItem(K.WS_KEY)) || {}); } catch (e) { return { jobs: [], calls: [], feed: [] }; } };
  K.wsWrite = (w) => { try { localStorage.setItem(K.WS_KEY, JSON.stringify(w)); } catch (e) {} };
  /* push an item for another app; status 'new' until that app takes it */
  K.wsPush = (box, item, feedText) => { const w = K.wsRead(); const it = Object.assign({ wid: K.uid('W'), at: Date.now(), from: K.cfg.key, status: 'new' }, item); w[box].unshift(it); if (feedText) w.feed.unshift({ at: Date.now(), app: K.cfg.short, text: feedText }); w.feed = w.feed.slice(0, 60); K.wsWrite(w); return it; };
  /* take new items of a box: fn(item) returns a result note; items are marked taken */
  K.wsTake = (box, fn) => { const w = K.wsRead(); let n = 0; w[box].forEach((it) => { if (it.status === 'new') { const r = fn(it); if (r !== false) { it.status = 'taken'; it.takenAt = Date.now(); it.result = r || ''; n++; } } }); if (n) K.wsWrite(w); return n; };
  K.wsFind = (box, pred) => K.wsRead()[box].find(pred);
  window.addEventListener('storage', (e) => { if (e.key === K.WS_KEY && K.cfg && K.cfg.onWorkspace) { K.cfg.onWorkspace(); } });

  /* ---------- app shell ---------- */
  /* cfg: {key, name, short, tagline, tenant:{name,sub}, nav:[{grp, items:[{id,label,icon,count()}]}], routes:{id:fn(el,params)}, seed, tour:[], home, topActions()} */
  K.app = function (cfg) {
    K.cfg = cfg;
    K.initDB(cfg.key, cfg.seed);
    if (cfg.migrate) cfg.migrate(K.db);
    document.body.innerHTML = `<a href="#main" class="btn sm" style="position:absolute;left:-999px" onfocus="this.style.left='8px'" onblur="this.style.left='-999px'">Skip to content</a>
    <div class="app"><aside class="side" id="side"><div class="wm"><span class="k">PENTARCH</span><span class="n">${K.esc(cfg.short)}<i></i></span></div>
      <div class="tenant"><span class="av">DSS</span><div><b>${K.esc((K.db.company && K.db.company.name) || 'Dynamic Smart Systems')}</b><span>${K.esc(cfg.tenantSub || 'Utawala, Nairobi')}</span></div></div>
      <nav class="nav" id="nav"></nav>
      <div class="suite" aria-label="DSS workspace"><div class="grp">DSS workspace</div>${K.SUITE.map(([slug, label, ic]) => `<a href="../${slug}/" title="Pentarch ${label === 'Design' || label === 'Field' || label === 'Monitor' ? 'Solar ' + label : label}" class="${slug === cfg.key ? 'on' : ''}" ${slug === cfg.key ? 'aria-current="page"' : ''}>${K.icon(ic)}<span>${label}</span></a>`).join('')}</div>
      <div class="side-foot"><span>by <b>Pentarch Systems</b></span><span class="row" style="gap:2px"><button class="btn ghost sm icon" id="k-help" title="Help and tour" aria-label="Help">${K.icon('circle-help')}</button><button class="btn ghost sm icon" id="k-theme" title="Switch theme" aria-label="Switch theme">${K.icon(K.theme() === 'dark' ? 'sun' : 'moon')}</button></span></div></aside>
      <div class="main"><header class="top"><button class="btn ghost icon menu-btn" id="k-menu" aria-label="Open menu">${K.icon('menu')}</button><div class="crumb" id="crumb"></div><div class="sp"></div><div class="row" id="topacts" style="flex-wrap:nowrap"></div></header><main class="page" id="main" tabindex="-1"></main></div></div>`;
    $('#k-menu').onclick = () => document.body.classList.toggle('nav-open');
    document.addEventListener('click', (e) => { if (document.body.classList.contains('nav-open') && !e.target.closest('#side') && !e.target.closest('#k-menu')) document.body.classList.remove('nav-open'); });
    $('#k-theme').onclick = () => { K.setTheme(K.theme() === 'dark' ? 'light' : 'dark'); $('#k-theme').innerHTML = K.icon(K.theme() === 'dark' ? 'sun' : 'moon'); K.route(); };
    $('#k-help').onclick = () => K.help();
    window.addEventListener('hashchange', () => K.route());
    if (cfg.onWorkspace) cfg.onWorkspace(true);
    K.route();
    if (cfg.tour) setTimeout(() => K.tour(cfg.tour), 700);
    if (cfg.tick) setInterval(() => { try { cfg.tick(); } catch (e) { console.error(e); } }, cfg.tickMs || 3000);
  };
  K.navDraw = function (cur) {
    $('#nav').innerHTML = K.cfg.nav.map((g) => `${g.grp ? `<div class="grp">${K.esc(g.grp)}</div>` : ''}${g.items.map((it) => { const c = it.count ? it.count() : 0; return `<a href="#${it.id}" class="${cur === it.id ? 'on' : ''}" data-nav="${it.id}">${K.icon(it.icon)}<span>${K.esc(it.label)}</span>${c ? `<span class="ct">${c}</span>` : ''}</a>`; }).join('')}`).join('');
  };
  K.go = (h) => { if (location.hash === '#' + h) K.route(); else location.hash = h; };
  K.route = function () {
    const raw = (location.hash || '').slice(1) || K.cfg.home;
    const [id, ...rest] = raw.split('/');
    const fn = K.cfg.routes[id] || K.cfg.routes[K.cfg.home];
    const navId = (K.cfg.navOf && K.cfg.navOf[id]) || id;
    K.navDraw(navId);
    const item = K.cfg.nav.flatMap((g) => g.items).find((x) => x.id === navId);
    $('#crumb').innerHTML = `<span>${K.esc(K.cfg.short)} /</span> ${K.esc(item ? item.label : '')}`;
    $('#topacts').innerHTML = (K.cfg.topActions ? K.cfg.topActions() : '');
    K.killCharts(); if (K._maps) { K._maps.forEach((m) => { try { m.remove(); } catch (e) {} }); } K._maps = [];
    K.onTick = null;
    const main = $('#main'); main.innerHTML = ''; const el = document.createElement('div'); el.className = 'view'; main.appendChild(el);
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
    fn(el, rest.map(decodeURIComponent));
    if (K.cfg.afterRoute) K.cfg.afterRoute();
  };
  K.trackMap = (m) => { if (m) K._maps.push(m); return m; };
  K.help = function () {
    const d = K.dialog({ title: 'Help', body: `<p><b>${K.esc(K.cfg.name)}</b> ${K.esc(K.cfg.tagline || '')}</p><p class="muted">This is a working demo. Everything you add is saved in this browser only. Items marked ${K.demo} are simulated: M-Pesa, SMS, telemetry and maps run without live connections.</p><hr class="hr"><div class="row"><button class="btn" data-tour>${K.icon('circle-play')}Restart the guided tour</button><button class="btn danger" data-reset>${K.icon('rotate-ccw')}Reset demo data</button></div><hr class="hr"><p class="small muted">${K.esc(K.cfg.name)} by Pentarch Systems · pentarchsystemssolutions.co.ke</p>` });
    $('[data-tour]', d.el).onclick = () => { d.close(); K.go(K.cfg.home); setTimeout(() => K.tour(K.cfg.tour, { force: true }), 300); };
    $('[data-reset]', d.el).onclick = async () => { d.close(); if (await K.confirm('This removes every change you made and restores the sample data.', { title: 'Reset demo data?', ok: 'Reset', danger: true })) { K.resetDB(); K.toast('Demo data restored'); K.route(); } };
  };
  K.ph = (title, sub, acts = '') => `<div class="ph"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
  K.kpis = (arr) => `<div class="kpis">${arr.map((k) => `<div class="kpi"><div class="l">${k.icon ? K.icon(k.icon) : ''}${K.esc(k.l)}</div><div class="v">${k.v}</div>${k.d ? `<div class="d ${k.dc || ''}">${k.d}</div>` : ''}</div>`).join('')}</div>`;
  K.card = (title, body, { acts = '', foot = '', cls = '', bd = true, id = '' } = {}) => `<section class="card ${cls}" ${id ? `id="${id}"` : ''}><div class="hd"><h3>${title}</h3>${acts ? `<div class="row">${acts}</div>` : ''}</div>${bd ? `<div class="bd">${body}</div>` : body}${foot ? `<div class="ft">${foot}</div>` : ''}</section>`;
  K.bind = (root, map) => { root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || !root.contains(b)) return; const fn = map[b.dataset.do]; if (fn) { e.preventDefault(); fn(b.dataset.arg, b, e); } }); };
})();
