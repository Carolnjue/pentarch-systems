/* Pentarch Systems Solutions: product library search and filters, and the product-page walk-through player. Written by hand. */
(function () {
  'use strict';
  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------ library */
  var SYN = {
    till: 'pos point of sale', cashier: 'pos till', receipt: 'pos', shop: 'retail', duka: 'retail shop', hmis: 'health hospital medicore',
    hospital: 'health', pharmacy: 'health chemist', chemist: 'health pharmacy', wifi: 'hotspot wi-fi isp', 'wi-fi': 'hotspot isp',
    internet: 'isp hotspot', mpesa: 'm-pesa', accounting: 'accounts ledger books finance', accounts: 'accounting finance',
    erp: 'one accounting inventory payroll', payroll: 'paye finance', school: 'education college', college: 'education school',
    courier: 'logistics delivery parcel', delivery: 'logistics courier', boda: 'rider logistics', solar: 'energy', farm: 'agriculture',
    ngo: 'programme sponsor donor', salon: 'beautysuite', website: 'websites live edit', crm: 'customers sales pipeline', kra: 'etims tax'
  };
  function norm(s) { return (s || '').toLowerCase().replace(/\bm ?pesa\b/g, 'm-pesa').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim(); }

  function library(root) {
    var list = $('[data-lb-list]', root), rows = $$('.lb-row', list), q = $('[data-lb-q]'), form = $('[data-lb-form]');
    var sort = $('[data-lb-sort]', root), count = $('[data-lb-count]', root), empty = $('[data-lb-empty]', root), active = $('[data-lb-active]', root);
    var fd = $('[data-lb-fd]', root), nf = $('[data-lb-nf]', root), boxes = $$('[data-f]', root), chips = $$('[data-chip]');
    var labels = {};
    boxes.forEach(function (b) { labels[b.getAttribute('data-f') + ':' + b.value] = b.parentElement.querySelector('span').textContent; });
    if (fd && window.innerWidth < 960) fd.open = false;
    if (q && window.innerWidth < 600) q.placeholder = 'Search products';

    function state() {
      var s = { q: q ? q.value : '', i: [], t: [], d: false };
      boxes.forEach(function (b) { if (b.checked) { if (b.dataset.f === 'd') s.d = true; else s[b.dataset.f].push(b.value); } });
      return s;
    }
    function score(r, toks) {
      if (!toks.length) return 1;
      var hay = r.getAttribute('data-s'), name = r.getAttribute('data-name'), total = 0;
      for (var k = 0; k < toks.length; k++) {
        var t = toks[k], alts = [t].concat((SYN[t] || '').split(' ').filter(Boolean)), best = 0;
        for (var j = 0; j < alts.length; j++) {
          var a = alts[j];
          if (name.indexOf(a) > -1) best = Math.max(best, j ? 6 : 10);
          else if ((' ' + hay).indexOf(' ' + a) > -1) best = Math.max(best, j ? 3 : 5);
          else if (a.length > 3 && hay.indexOf(a) > -1) best = Math.max(best, j ? 1 : 2);
        }
        if (!best) return 0;
        total += best;
      }
      return total;
    }
    function apply(push) {
      var s = state(), toks = norm(s.q).split(' ').filter(function (x) { return x.length > 1; }), shown = [];
      rows.forEach(function (r) {
        var ri = r.getAttribute('data-i').split(' '), ok = true;
        if (s.i.length && !s.i.some(function (x) { return ri.indexOf(x) > -1; })) ok = false;
        if (ok && s.t.length && s.t.indexOf(r.getAttribute('data-t')) < 0) ok = false;
        if (ok && s.d && r.getAttribute('data-d') !== '1') ok = false;
        var sc = ok ? score(r, toks) : 0;
        r._sc = sc; r.hidden = !sc;
        if (sc) shown.push(r);
      });
      var mode = sort ? sort.value : 'f';
      var ord = rows.slice().sort(function (a, b) {
        if (mode === 'a') return a.getAttribute('data-name').localeCompare(b.getAttribute('data-name'));
        if (mode === 'n') return (+b.getAttribute('data-u')) - (+a.getAttribute('data-u')) || (+a.getAttribute('data-n')) - (+b.getAttribute('data-n'));
        if (mode === 'd') return (+b.getAttribute('data-d')) - (+a.getAttribute('data-d')) || (+a.getAttribute('data-n')) - (+b.getAttribute('data-n'));
        if (toks.length) return (b._sc - a._sc) || (+a.getAttribute('data-n')) - (+b.getAttribute('data-n'));
        return (+a.getAttribute('data-n')) - (+b.getAttribute('data-n'));
      });
      ord.forEach(function (r) { list.appendChild(r); });
      var n = shown.length;
      count.textContent = n === rows.length && !toks.length ? n + ' products' : n + ' of ' + rows.length + ' products' + (toks.length ? ' for \u201c' + s.q.trim() + '\u201d' : '');
      empty.hidden = n > 0; list.hidden = n === 0;
      var nfil = s.i.length + s.t.length + (s.d ? 1 : 0);
      if (nf) { nf.hidden = !nfil; nf.textContent = nfil; }
      chips.forEach(function (c) { c.setAttribute('aria-pressed', s.i.indexOf(c.getAttribute('data-chip')) > -1 ? 'true' : 'false'); });
      active.innerHTML = '';
      boxes.forEach(function (b) {
        if (!b.checked) return;
        var x = d.createElement('button'); x.type = 'button';
        x.textContent = labels[b.dataset.f + ':' + b.value];
        x.setAttribute('aria-label', 'Remove filter: ' + x.textContent);
        x.addEventListener('click', function () { b.checked = false; apply(true); });
        active.appendChild(x);
      });
      active.hidden = !nfil;
      if (push !== false && window.history && history.replaceState) {
        var p = new URLSearchParams();
        if (s.q.trim()) p.set('q', s.q.trim());
        if (s.i.length) p.set('industry', s.i.join(','));
        if (s.t.length) p.set('type', s.t.join(','));
        if (s.d) p.set('demo', '1');
        if (mode !== 'f') p.set('sort', mode);
        var v = list.classList.contains('is-grid') ? 'grid' : '';
        if (v) p.set('view', v);
        var qs = p.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      }
    }
    // initial state from the address
    var u = new URLSearchParams(location.search);
    if (q && u.get('q')) q.value = u.get('q');
    (u.get('industry') || '').split(',').concat((u.get('type') || '').split(',')).forEach(function (v) {
      boxes.forEach(function (b) { if (v && b.value === v && b.dataset.f !== 'd') b.checked = true; });
    });
    if (u.get('demo') === '1') boxes.forEach(function (b) { if (b.dataset.f === 'd') b.checked = true; });
    if (sort && u.get('sort')) sort.value = u.get('sort');
    function view(v) {
      list.classList.toggle('is-grid', v === 'grid');
      $$('[data-lb-view]', root).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lb-view') === v ? 'true' : 'false'); });
    }
    if (u.get('view') === 'grid') view('grid');

    var t;
    if (q) q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(apply, 60); });
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault(); apply();
      var top = root.getBoundingClientRect().top + window.pageYOffset - 90;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    });
    boxes.forEach(function (b) { b.addEventListener('change', function () { apply(); }); });
    if (sort) sort.addEventListener('change', function () { apply(); });
    chips.forEach(function (c) {
      c.setAttribute('aria-pressed', 'false');
      c.addEventListener('click', function () {
        var k = c.getAttribute('data-chip');
        boxes.forEach(function (b) { if (b.dataset.f === 'i' && b.value === k) b.checked = !b.checked; });
        apply();
      });
    });
    $$('[data-lb-clear]', root).forEach(function (b) {
      b.addEventListener('click', function () { boxes.forEach(function (x) { x.checked = false; }); if (q) q.value = ''; if (sort) sort.value = 'f'; apply(); });
    });
    $$('[data-lb-view]', root).forEach(function (b) { b.addEventListener('click', function () { view(b.getAttribute('data-lb-view')); apply(); }); });
    d.addEventListener('keydown', function (ev) {
      if (ev.key === '/' && q && d.activeElement && !/INPUT|TEXTAREA|SELECT/.test(d.activeElement.tagName)) { ev.preventDefault(); q.focus(); }
    });
    apply(false);
    root.classList.add('lb-on');
  }

  /* ------------------------------------------------------------ walk-through player */
  function player(root) {
    var frames = $$('.pd-fr', root), btns = $$('[data-go]', root), prog = $('[data-pdw-prog]', root), tc = $('[data-pdw-tc]', root);
    var i = 0, timer = null, t0 = 0, dur = 0, raf = null, n = frames.length;
    function len(k) {
      var f = frames[k], dd = +f.getAttribute('data-dur');
      if (dd) return Math.min(Math.max(dd, 3), 15) * 1000;
      var w = (f.querySelector('figcaption') || {}).textContent || '';
      return Math.min(Math.max(3.5, 2 + w.split(/\s+/).length * 0.36), 10) * 1000;
    }
    function warm(k) { var im = frames[k] && frames[k].querySelector('img'); if (im && im.loading === 'lazy') im.loading = 'eager'; }
    function show(k) {
      i = (k + n) % n;
      frames.forEach(function (f, j) { if (j === i) f.removeAttribute('data-off'); else f.setAttribute('data-off', ''); });
      btns.forEach(function (b, j) { if (j === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      tc.textContent = (i < 9 ? '0' : '') + (i + 1) + ' / ' + (n < 10 ? '0' : '') + n;
      warm(i + 1);
      dur = len(i);
      frames[i].style.setProperty('--dur', (dur / 1000) + 's');
      prog.style.width = ((i) / n * 100) + '%';
      if (root.classList.contains('playing')) run();
    }
    function tick() {
      var p = Math.min(1, (Date.now() - t0) / dur);
      prog.style.width = ((i + p) / n * 100) + '%';
      if (p < 1) raf = requestAnimationFrame(tick);
    }
    function run() {
      clearTimeout(timer); cancelAnimationFrame(raf); t0 = Date.now();
      raf = requestAnimationFrame(tick);
      timer = setTimeout(function () {
        if (i === n - 1) { stop(); prog.style.width = '100%'; return; }
        show(i + 1);
      }, dur);
    }
    function play() {
      root.classList.add('playing', 'started');
      if (i === n - 1 && prog.style.width === '100%') show(0); else run();
      toggle.setAttribute('aria-label', 'Pause');
    }
    function stop() { root.classList.remove('playing'); clearTimeout(timer); cancelAnimationFrame(raf); toggle.setAttribute('aria-label', 'Play'); }
    var toggle = $('[data-pdw-toggle]', root);
    toggle.addEventListener('click', function () { if (root.classList.contains('playing')) stop(); else play(); });
    $('[data-pdw-play]', root).addEventListener('click', function () { play(); });
    $('[data-pdw-next]', root).addEventListener('click', function () { root.classList.add('started'); show(i + 1); });
    $('[data-pdw-prev]', root).addEventListener('click', function () { root.classList.add('started'); show(i - 1); });
    btns.forEach(function (b) { b.addEventListener('click', function () { root.classList.add('started'); show(+b.getAttribute('data-go')); if (!root.classList.contains('playing')) play(); }); });
    $('[data-pdw-stage]', root).addEventListener('click', function (ev) { if (ev.target.closest('button')) return; if (root.classList.contains('started')) toggle.click(); });
    root.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight') { show(i + 1); } else if (ev.key === 'ArrowLeft') { show(i - 1); }
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting && root.classList.contains('playing')) stop(); }); }, { threshold: 0.15 }).observe(root);
    show(0);
  }

  /* ------------------------------------------------------------ on-page nav */
  function pnav(nav) {
    var links = $$('ul a', nav), map = {};
    links.forEach(function (a) { var s = d.getElementById(a.getAttribute('href').slice(1)); if (s) map[s.id] = a; });
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.removeAttribute('aria-current'); }); map[e.target.id].setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(map).forEach(function (k) { io.observe(d.getElementById(k)); });
  }

  function init() {
    $$('.pss [data-lb]').forEach(library);
    $$('.pss [data-pdw]').forEach(player);
    $$('.pss .pd-nav').forEach(pnav);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
