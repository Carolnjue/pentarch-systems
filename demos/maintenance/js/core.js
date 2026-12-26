/* Pentarch Maintain — core runtime: store, router, UI kit, exports, tour.  by Pentarch Systems */
(function () {
  'use strict';
  const PM = (window.PM = window.PM || {});

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const kes = (n, dp = 0) => 'KES ' + Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const num = (n, dp = 0) => Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  const fmtDate = (t) => { if (!t) return '—'; const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  const fmtTime = (t) => { if (!t) return '—'; const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fmtDT = (t) => (t ? `${fmtDate(t)}, ${fmtTime(t)}` : '—');
  const isToday = (t) => new Date(t).toDateString() === new Date().toDateString();
  const fmtWhen = (t) => (t ? (isToday(t) ? 'Today ' + fmtTime(t) : fmtDT(t)) : '—');
  const ago = (t) => {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' d ago';
  };
  const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); return h + ' h ' + (m % 60) + ' min'; };
  const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const phoneFmt = (p) => String(p || '').replace(/^\+?254/, '0').replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  Object.assign(PM, { $, $$, esc, icon, uid, kes, num, fmtDate, fmtTime, fmtDT, fmtWhen, ago, dur, startOfDay, debounce, phoneFmt, isToday, MONTHS, pad });

  /* ---------- store (localStorage, versioned) ---------- */
  const KEY = 'pentarch-maintain-v3';
  const DB = {
    data: null,
    load() {
      /* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
      try { this.data = JSON.parse(scrubPhones(localStorage.getItem(KEY))); } catch (e) { this.data = null; }
      if (!this.data || !this.data.version) { this.data = PM.seed(); this.save(true); }
      return this.data;
    },
    save: (function () {
      let t;
      return function (now) {
        const write = () => { try { localStorage.setItem(KEY, JSON.stringify(DB.data)); } catch (e) { DB.trim(); try { localStorage.setItem(KEY, JSON.stringify(DB.data)); } catch (e2) { console.warn('Storage full', e2); } } };
        clearTimeout(t); if (now === true) write(); else t = setTimeout(write, 120);
      };
    })(),
    trim() { // drop oldest photos & messages if storage gets tight
      const d = this.data; d.messages = d.messages.slice(-400);
      d.parcels.filter((p) => p.status === 'delivered' && Date.now() - p.updatedAt > 3 * 864e5).forEach((p) => { if (p.pod) { p.pod.photo = null; p.pod.signature = p.pod.signature ? null : null; } });
    },
    reset() { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-tour'); this.data = PM.seed(); this.save(true); },
    col(name) { return this.data[name]; },
    get(name, id) { return this.data[name].find((x) => x.id === id); },
    insert(name, obj) { if (!obj.id) obj.id = uid(name.slice(0, 3)); obj.createdAt = obj.createdAt || Date.now(); obj.updatedAt = Date.now(); this.data[name].unshift(obj); this.save(); PM.emit('change', name); return obj; },
    update(name, id, patch) { const o = this.get(name, id); if (!o) return null; Object.assign(o, patch, { updatedAt: Date.now() }); this.save(); PM.emit('change', name); return o; },
    remove(name, id) { const i = this.data[name].findIndex((x) => x.id === id); if (i > -1) this.data[name].splice(i, 1); this.save(); PM.emit('change', name); },
  };
  PM.DB = DB;

  /* ---------- events ---------- */
  const handlers = {};
  PM.on = (e, f) => { (handlers[e] = handlers[e] || []).push(f); };
  PM.off = (e, f) => { handlers[e] = (handlers[e] || []).filter((x) => x !== f); };
  PM.emit = (e, ...a) => (handlers[e] || []).slice().forEach((f) => { try { f(...a); } catch (err) { console.error(err); } });

  /* ---------- router ---------- */
  const routes = {};
  PM.route = (name, def) => { routes[name] = def; };
  PM.go = (hash) => { if (location.hash === hash) PM.render(); else location.hash = hash; };
  PM.current = { name: '', params: [] };
  PM.cleanup = [];
  PM.render = function () {
    const raw = (location.hash || '#/overview').slice(2);
    const [path, query] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    let name = parts[0] || 'overview';
    if (!routes[name]) name = 'overview';
    const def = routes[name];
    PM.cleanup.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); PM.cleanup = []; PM.renderId = (PM.renderId || 0) + 1;
    PM.current = { name, params: parts.slice(1), query: new URLSearchParams(query || '') };
    document.body.dataset.layout = def.layout || 'app';
    document.body.dataset.route = name;
    $$('.nav a[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === (def.nav || name)));
    $$('.drawer-back,.modal-back').forEach((x) => x.remove());
    const main = $('#main');
    main.innerHTML = '';
    main.scrollTop = 0; window.scrollTo(0, 0);
    document.title = (def.title ? def.title + ' · ' : '') + 'Pentarch Maintain';
    def.render(main, PM.current);
    document.body.classList.remove('nav-open');
  };
  window.addEventListener('hashchange', PM.render);

  /* ---------- UI kit ---------- */
  PM.toast = function (msg, kind = 'ok', ms = 3200) {
    let wrap = $('#toasts'); if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; document.body.appendChild(wrap); }
    const el = document.createElement('div'); el.className = 'toast ' + kind;
    el.innerHTML = `${icon(kind === 'err' ? 'circle-x' : kind === 'info' ? 'info' : 'circle-check')}<span>${msg}</span>`;
    wrap.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, ms);
  };

  PM.modal = function ({ title, body, actions = [], size = '', onOpen, dismiss = true }) {
    const back = document.createElement('div'); back.className = 'modal-back';
    back.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Close">${icon('x')}</button></header>
      <div class="modal-body">${body}</div>
      ${actions.length ? `<footer>${actions.map((a, i) => `<button class="btn ${a.kind || ''}" data-a="${i}">${a.icon ? icon(a.icon) : ''}${esc(a.label)}</button>`).join('')}</footer>` : ''}</div>`;
    document.body.appendChild(back);
    requestAnimationFrame(() => back.classList.add('in'));
    const close = () => { back.classList.remove('in'); setTimeout(() => back.remove(), 200); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape' && dismiss) close(); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', (e) => { if (e.target === back && dismiss) close(); });
    $('[data-x]', back).onclick = close;
    actions.forEach((a, i) => { $(`[data-a="${i}"]`, back).onclick = () => { const r = a.onClick ? a.onClick(back, close) : true; if (r !== false) close(); }; });
    const first = $('input:not([type=hidden]),select,textarea', back); if (first && !('ontouchstart' in window)) setTimeout(() => first.focus(), 60);
    if (onOpen) onOpen(back, close);
    return { el: back, close };
  };
  PM.confirm = (title, text, label = 'Confirm', kind = 'danger') => new Promise((res) => {
    PM.modal({ title, body: `<p class="muted">${text}</p>`, actions: [{ label: 'Cancel', onClick: () => res(false) }, { label, kind, onClick: () => res(true) }] });
  });

  PM.drawer = function ({ title, sub = '', body, onOpen, wide }) {
    $$('.drawer-back').forEach((d) => d.remove());
    const back = document.createElement('div'); back.className = 'drawer-back';
    back.innerHTML = `<aside class="drawer ${wide ? 'wide' : ''}" role="dialog" aria-label="${esc(title)}"><header><div><h3>${title}</h3>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="icon-btn" data-x aria-label="Close">${icon('x')}</button></header><div class="drawer-body">${body}</div></aside>`;
    document.body.appendChild(back);
    requestAnimationFrame(() => back.classList.add('in'));
    const onEsc = (e) => { if (e.key === 'Escape' && !document.querySelector('.modal-back')) close(); }; document.addEventListener('keydown', onEsc);
    const close = () => { document.removeEventListener('keydown', onEsc); back.classList.remove('in'); setTimeout(() => back.remove(), 220); PM.emit('drawer-close'); };
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    $('[data-x]', back).onclick = close;
    if (onOpen) onOpen(back, close);
    return { el: back, close };
  };

  PM.formData = (root) => {
    const o = {};
    $$('input[name],select[name],textarea[name]', root).forEach((el) => {
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value);
      else o[el.name] = el.value.trim();
    });
    return o;
  };
  PM.validate = (root) => {
    let ok = true;
    $$('[required]', root).forEach((el) => {
      const bad = el.type === 'checkbox' ? !el.checked : !String(el.value).trim();
      el.closest('.field')?.classList.toggle('invalid', bad); if (bad && ok) { el.focus(); ok = false; }
    });
    $$('input[type=tel]', root).forEach((el) => {
      if (!el.value) return; const v = el.value.replace(/\s/g, '');
      const bad = !/\u2022/.test(v) && !/^(\+?254|0)[17]\d{8}$/.test(v); // masked demo numbers stay as they are el.closest('.field')?.classList.toggle('invalid', bad); if (bad && ok) { el.focus(); ok = false; PM.toast('Enter a Kenyan mobile number, e.g. 0700 000 678', 'err'); }
    });
    return ok;
  };
  PM.normPhone = (p) => { const v = String(p || '').replace(/\s/g, ''); if (/^0[17]\d{8}$/.test(v)) return '+254' + v.slice(1); if (/^254/.test(v)) return '+' + v; return v; };

  /* table: columns [{key,label,render,sort,cls,num}] */
  PM.table = function (el, { columns, rows, empty = 'Nothing to show yet.', onRow, sortKey, sortDir = 'desc', pageSize = 25, rowClass }) {
    let key = sortKey, dir = sortDir, page = 0;
    const draw = () => {
      const col = columns.find((c) => c.key === key);
      let data = rows.slice();
      if (col) { const f = col.sort || ((r) => r[key]); data.sort((a, b) => { const x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'asc' ? 1 : -1); }); }
      const pages = Math.max(1, Math.ceil(data.length / pageSize)); if (page >= pages) page = pages - 1;
      const slice = data.slice(page * pageSize, page * pageSize + pageSize);
      el.innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr>${columns.map((c) => `<th class="${c.num ? 'num' : ''} ${c.cls || ''}" ${c.nosort ? '' : `data-k="${c.key}"`}>${c.label}${key === c.key ? icon(dir === 'asc' ? 'chevron-down' : 'chevron-down', 'sort ' + dir) : ''}</th>`).join('')}</tr></thead>
        <tbody>${slice.length ? slice.map((r, i) => `<tr data-i="${i}" class="${onRow ? 'click' : ''} ${rowClass ? rowClass(r) : ''}">${columns.map((c) => `<td data-label="${esc(c.label.replace(/<[^>]+>/g, ''))}" class="${c.num ? 'num' : ''} ${c.cls || ''}"><span class="cv">${c.render ? c.render(r) : esc(r[c.key])}</span></td>`).join('')}</tr>`).join('') : `<tr class="empty"><td colspan="${columns.length}"><div class="empty-state">${icon('box')}<p>${empty}</p></div></td></tr>`}</tbody></table></div>
        ${pages > 1 ? `<div class="pager"><span class="muted">${page * pageSize + 1}–${Math.min(data.length, (page + 1) * pageSize)} of ${data.length}</span><button class="btn sm" data-p="-1" ${page === 0 ? 'disabled' : ''}>${icon('chevron-left')}Previous</button><button class="btn sm" data-p="1" ${page >= pages - 1 ? 'disabled' : ''}>Next${icon('chevron-right')}</button></div>` : ''}`;
      $$('th[data-k]', el).forEach((th) => (th.onclick = () => { if (key === th.dataset.k) dir = dir === 'asc' ? 'desc' : 'asc'; else { key = th.dataset.k; dir = 'asc'; } draw(); }));
      $$('[data-p]', el).forEach((b) => (b.onclick = () => { page += Number(b.dataset.p); draw(); }));
      if (onRow) $$('tbody tr.click', el).forEach((tr) => (tr.onclick = (e) => { if (e.target.closest('button,a,input,label')) return; onRow(slice[Number(tr.dataset.i)]); }));
    };
    draw();
    return { redraw: (r) => { if (r) rows = r; draw(); } };
  };

  /* ---------- SVG charts ---------- */
  PM.barChart = function ({ labels, series, height = 200, stacked = true, fmt = (v) => num(v) }) {
    const W = 640, H = height, pl = 40, pb = 26, pt = 10, pr = 8;
    const totals = labels.map((_, i) => (stacked ? series.reduce((s, se) => s + (se.data[i] || 0), 0) : Math.max(...series.map((se) => se.data[i] || 0))));
    const max = Math.max(1, ...totals); const step = niceStep(max); const top = Math.ceil(max / step) * step;
    const bw = (W - pl - pr) / labels.length; const y = (v) => H - pb - (v / top) * (H - pb - pt);
    let g = '';
    for (let v = 0; v <= top; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${pl - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`;
    labels.forEach((l, i) => {
      let base = 0; const x = pl + i * bw + bw * 0.18, w = bw * 0.64;
      series.forEach((se, si) => {
        const v = se.data[i] || 0; if (!v) return;
        const y0 = stacked ? y(base) : y(0), y1 = stacked ? y(base + v) : y(v);
        const xx = stacked ? x : x + (w / series.length) * si, ww = stacked ? w : w / series.length;
        g += `<rect x="${xx.toFixed(1)}" y="${y1.toFixed(1)}" width="${ww.toFixed(1)}" height="${Math.max(0, y0 - y1).toFixed(1)}" class="${se.cls}"><title>${esc(l)} · ${esc(se.name)}: ${fmt(v)}</title></rect>`;
        base += v;
      });
      if (labels.length <= 16 || i % 2 === 0) g += `<text x="${x + w / 2}" y="${H - 8}" class="ax" text-anchor="middle">${esc(l)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${g}</svg><div class="legend">${series.map((s) => `<span><i class="${s.cls}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  };
  function niceStep(max) { const raw = max / 4; const p = Math.pow(10, Math.floor(Math.log10(raw))); const n = raw / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
  PM.spark = (data, cls = 's1') => { const W = 120, H = 32, max = Math.max(1, ...data); const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - 2 - (v / max) * (H - 4)}`).join(' '); return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" class="${cls}"/></svg>`; };

  /* ---------- exports ---------- */
  PM.download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  PM.csv = (name, header, rows) => {
    const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = [header, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
    PM.download(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), name);
  };
  /* Excel builder. sheets: [{name, columns:[{header,key,width,fmt}], rows:[{...}], formulas:{key:(rowNumber)=>'=...'}, totals:{key:'SUM'|'formula string with {r1},{r2}'}, extra:(ws, info)=>{}}] */
  PM.xlsx = async function (fileName, sheets, meta = {}) {
    if (!window.ExcelJS) { PM.toast('Excel library not loaded', 'err'); return; }
    const wb = new ExcelJS.Workbook(); wb.creator = 'Pentarch Maintain'; wb.created = new Date();
    const brand = meta.brand || 'FF0E6E63';
    for (const s of sheets) {
      const ws = wb.addWorksheet(s.name, { views: [{ state: 'frozen', ySplit: (s.titleRows || 3) + 1 }] });
      const title = s.title || s.name;
      ws.getCell('A1').value = title; ws.getCell('A1').font = { bold: true, size: 14, name: 'Calibri' };
      ws.getCell('A2').value = (meta.company || 'Savanna Dairies Ltd (sample data)') + ' · exported ' + fmtDT(Date.now()) + ' · Pentarch Maintain'; ws.getCell('A2').font = { size: 9, color: { argb: 'FF6B6E76' } };
      const hr = (s.titleRows || 3) + 1; const cols = s.columns;
      cols.forEach((c, i) => { const cell = ws.getRow(hr).getCell(i + 1); cell.value = c.header; cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF15171C' } }; cell.alignment = { vertical: 'middle', wrapText: true }; ws.getColumn(i + 1).width = c.width || 14; });
      ws.getRow(hr).height = 22;
      const first = hr + 1; let r = first;
      for (const row of s.rows) {
        cols.forEach((c, i) => {
          const cell = ws.getRow(r).getCell(i + 1);
          if (s.formulas && s.formulas[c.key]) cell.value = { formula: s.formulas[c.key](r, row).replace(/^=/, '') };
          else { let v = row[c.key]; if (c.date && v) v = new Date(v); cell.value = v == null ? '' : v; }
          if (c.fmt) cell.numFmt = c.fmt; if (c.date) cell.numFmt = 'dd mmm yyyy hh:mm';
        });
        r++;
      }
      const last = r - 1;
      if (s.totals && s.rows.length) {
        const tr = ws.getRow(r);
        tr.getCell(1).value = 'Total'; tr.font = { bold: true };
        cols.forEach((c, i) => {
          const t = s.totals[c.key]; if (!t) return; const L = colLetter(i + 1); const cell = tr.getCell(i + 1);
          const f = t === 'SUM' ? `SUM(${L}${first}:${L}${last})` : t === 'AVERAGE' ? `AVERAGE(${L}${first}:${L}${last})` : t.replace(/\{r1\}/g, first).replace(/\{r2\}/g, last).replace(/\{L\}/g, L).replace(/^=/, '');
          cell.value = { formula: f }; if (c.fmt) cell.numFmt = c.fmt;
          cell.border = { top: { style: 'thin' } };
        });
      }
      ws.autoFilter = { from: { row: hr, column: 1 }, to: { row: hr, column: cols.length } };
      if (s.extra) s.extra(ws, { first, last, header: hr, colLetter, cols, totalRow: r });
    }
    const buf = await wb.xlsx.writeBuffer();
    PM.download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
    PM.toast('Excel file downloaded — formulas recalculate when opened');
  };
  const colLetter = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  PM.colLetter = colLetter;
  PM.colOf = (cols, key) => colLetter(cols.findIndex((c) => c.key === key) + 1);

  /* print a HTML document in a hidden frame */
  PM.print = function (html, title = 'Print') {
    const f = document.createElement('iframe'); f.className = 'print-frame'; f.title = title;
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    f.contentDocument.open(); f.contentDocument.write(`<!doctype html><html><head><meta charset="utf-8"><base href="${base}"><title>${esc(title)}</title><link rel="stylesheet" href="css/print.css"></head><body>${html}</body></html>`); f.contentDocument.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* ignore */ } setTimeout(() => f.remove(), 60000); };
    f.onload = () => setTimeout(go, 250);
  };

  /* ---------- guided tour ---------- */
  PM.tour = function (steps, { force } = {}) {
    if (!force && localStorage.getItem(KEY + '-tour')) return;
    let i = 0; const back = document.createElement('div'); back.className = 'tour-layer'; document.body.appendChild(back);
    const end = () => { localStorage.setItem(KEY + '-tour', '1'); back.remove(); $$('.tour-hl').forEach((e) => e.classList.remove('tour-hl')); };
    const show = () => {
      $$('.tour-hl').forEach((e) => e.classList.remove('tour-hl'));
      const s = steps[i]; if (!s) return end();
      if (s.go && PM.current.name !== s.go) { PM.go('#/' + s.go); setTimeout(show, 450); return; }
      const t = s.el ? $(s.el) : null;
      if (t) { t.classList.add('tour-hl'); t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      back.innerHTML = `<div class="tour-card" role="dialog" aria-label="Guided tour"><div class="tour-step">Step ${i + 1} of ${steps.length}</div><h4>${esc(s.title)}</h4><p>${s.text}</p><div class="tour-actions"><button class="btn ghost sm" data-t="skip">Skip tour</button><span class="sp"></span>${i ? '<button class="btn sm" data-t="prev">Back</button>' : ''}<button class="btn primary sm" data-t="next">${i === steps.length - 1 ? 'Finish' : 'Next'}</button></div></div>`;
      const card = $('.tour-card', back);
      if (t && window.innerWidth > 720) {
        const r = t.getBoundingClientRect(); const cw = 340;
        let left = Math.min(window.innerWidth - cw - 16, Math.max(16, r.left));
        let top = r.bottom + 12; if (top + 210 > window.innerHeight) top = Math.max(16, r.top - 222);
        card.style.left = left + 'px'; card.style.top = top + 'px';
      } else card.classList.add('docked');
      $('[data-t=skip]', back).onclick = end; $('[data-t=next]', back).onclick = () => { i++; show(); };
      const p = $('[data-t=prev]', back); if (p) p.onclick = () => { i--; show(); };
    };
    show();
  };

  /* ---------- theme ---------- */
  PM.applyTheme = () => { document.documentElement.dataset.theme = localStorage.getItem(KEY + '-theme') === 'dark' ? 'dark' : 'light'; };
  PM.toggleTheme = () => { localStorage.setItem(KEY + '-theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); PM.applyTheme(); PM.emit('theme'); };
  PM.applyTheme();
  PM.KEY = KEY;
})();
