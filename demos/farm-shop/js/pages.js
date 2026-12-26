/* Sheejec Ventures storefront pages. Pentarch FarmGate, by Pentarch Systems. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const ico = (n, c) => UI.ico(n, c);
  const E = (s) => SJ.esc(s);
  const L = window.FarmLogistics;
  const page = document.body.dataset.page;
  const qs = new URLSearchParams(location.search);

  function stockList() { return SJ.PRODUCTS.map((p) => ({ p, b: SJ.latestBatch(p.id) })).sort((a, b) => new Date(b.b.harvested) - new Date(a.b.harvested)); }
  // Zone areas are too long for a phone-width select, so the chosen zone's areas show under the field.
  function zoneHint(sel) { if (!sel) return; let h = sel.parentElement.querySelector('.zone-hint'); if (!h) { h = document.createElement('small'); h.className = 'zone-hint'; h.id = sel.id + '-hint'; sel.setAttribute('aria-describedby', h.id); sel.insertAdjacentElement('afterend', h); } const up = () => { const z = SJ.ZONES.find((x) => x.id === sel.value); h.textContent = z ? z.areas : ''; }; sel.addEventListener('change', up); up(); }

  // ---------- HOME ----------
  function home() {
    const crops = new Set(SJ.db.batches.filter((b) => SJ.daysSince(b.harvested) <= 1).map((b) => b.product)).size;
    const slides = [
      { img: 'hero-greens.webp', alt: 'A grower smiling with an armful of freshly cut greens', pos: '78% 40%', k: 'Picked to order', h: 'Cut this morning. <br><em>On your table tonight.</em>', p: 'Sukuma, spinach, tomatoes and more from our farm, cooled within hours of cutting and delivered across Nairobi on Tuesdays and Fridays.', c: '<a class="btn btn-light" href="shop.html">Shop this week\u2019s harvest</a><a class="btn btn-line-light" href="boxes.html">See veg boxes</a>' },
      { img: 'hero-drip.webp', alt: 'Young seedlings in rows with drip lines between them', k: 'Solar-powered drip', h: 'The sun pumps <br><em>every drop.</em>', p: 'Our borehole pump and drip lines run on solar panels. Water goes to the roots, not the paths, and no diesel is burnt to grow your greens.', c: '<a class="btn btn-light" href="farm.html">How we grow</a><a class="btn btn-line-light" href="trace.html">Trace a batch</a>' },
      { img: 'hero-box.webp', alt: 'A delivery box packed with greens, peppers and fruit', k: 'Veg boxes', h: 'One box. <br><em>A week of cooking.</em>', p: 'Small, medium or large, every week or every other week. Swap what you don\u2019t eat and skip a week when you travel.', c: '<a class="btn btn-light" href="boxes.html">Choose your box</a>', right: true },
      { img: 'port.webp', alt: 'A container port with cranes and reefer boxes', k: 'For importers', h: 'From our farm <br><em>to your market.</em>', p: 'Europe, the Middle East and Asia, by air from JKIA or sea reefer from Mombasa. Phytosanitary certificate and full batch records with every shipment.', c: '<a class="btn btn-light" href="export.html#quote">Request a pro-forma</a><a class="btn btn-line-light" href="wholesale.html">Local trade accounts</a>' },
    ];
    const hero = $('#hero');
    hero.innerHTML = slides.map((s, i) => '<div class="slide' + (i === 0 ? ' on' : '') + (s.right ? ' right' : '') + '" aria-hidden="' + (i ? 'true' : 'false') + '"><img ' + (i ? 'data-' : '') + 'src="img/' + s.img + '" ' + (i ? 'data-' : '') + 'srcset="img/' + s.img.replace('.webp', '-960.webp') + ' 960w, img/' + s.img + ' 1440w" sizes="100vw" alt="' + s.alt + '" style="object-position:' + (s.pos || '50% 50%') + '" ' + (i ? 'loading="lazy"' : 'fetchpriority="high"') + '><div class="wrap copy"><div class="copy-in"><span class="kicker">' + s.k + '</span>' + (i ? '<p class="h1" role="heading" aria-level="2">' : '<h1>') + s.h + (i ? '</p>' : '</h1>') + '<p>' + s.p + '</p><div class="ctas">' + s.c + '</div></div></div></div>').join('')
      + '<div class="harvest-chip"><span class="pulse"></span>Harvesting ' + crops + ' crops today</div>'
      + '<div class="ctrl"><div class="wrap"><div class="dots">' + slides.map((_, i) => '<button aria-label="Slide ' + (i + 1) + '" class="' + (i === 0 ? 'on' : '') + '"><i></i></button>').join('') + '<button class="pause" aria-label="Pause slideshow" data-pause>' + ico('pause') + '</button></div><div class="arrows"><button data-dir="-1" aria-label="Previous">' + ico('left') + '</button><button data-dir="1" aria-label="Next">' + ico('right') + '</button></div></div></div>';
    // later slides load once the page has finished, so the first paint only fetches slide one
    const wake = () => $$('img[data-src]', hero).forEach((im) => { im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute('data-src'); });
    if (document.readyState === 'complete') setTimeout(wake, 800); else window.addEventListener('load', () => setTimeout(wake, 800));
    let cur = 0, timer;
    const next = () => go(document.querySelector('.tour') ? cur : cur + 1);
    const go = (n) => {
      wake();
      const ss = $$('.slide', hero), ds = $$('.dots button', hero);
      ss[cur].classList.remove('on'); ss[cur].setAttribute('aria-hidden', 'true'); ds[cur].classList.remove('on');
      cur = (n + ss.length) % ss.length;
      ss[cur].classList.add('on'); ss[cur].setAttribute('aria-hidden', 'false'); void ds[cur].offsetWidth; ds[cur].classList.add('on');
      clearTimeout(timer); if (!paused) timer = setTimeout(next, 6500);
    };
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = false;
    const pb = hero.querySelector('[data-pause]');
    const setPause = (v) => { paused = v; hero.classList.toggle('paused', v); pb.innerHTML = ico(v ? 'play' : 'pause'); pb.setAttribute('aria-label', v ? 'Play slideshow' : 'Pause slideshow'); clearTimeout(timer); if (!v) timer = setTimeout(next, 4000); };
    pb.onclick = () => setPause(!paused);
    if (still) setPause(true); else timer = setTimeout(next, 6500);
    hero.addEventListener('focusin', () => { clearTimeout(timer); hero.classList.add('paused'); });
    $$('.dots button', hero).forEach((b, i) => b.onclick = () => go(i));
    $$('.arrows button', hero).forEach((b) => b.onclick = () => go(cur + +b.dataset.dir));
    hero.addEventListener('mouseenter', () => { clearTimeout(timer); hero.classList.add('paused'); });
    hero.addEventListener('mouseleave', () => { if (paused) return; hero.classList.remove('paused'); clearTimeout(timer); timer = setTimeout(next, 4000); });
    let sx = null; hero.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1)); sx = null; });

    $('#harvest-grid').innerHTML = stockList().slice(0, 8).map((x) => UI.productCard(x.p)).join('');

    const days = SJ.nextDeliveryDays(4);
    $('#days').innerHTML = days.map((d) => '<div class="day"><b>' + d.date.toLocaleDateString('en-GB', { weekday: 'long' }) + '</b><span>' + d.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) + '</span><div class="cut">' + ico('clock') + '<span data-cut="' + d.cutoff.toISOString() + '"></span></div></div>').join('');
    const tick = () => $$('[data-cut]').forEach((e) => { const ms = new Date(e.dataset.cut) - Date.now(); const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); e.textContent = ms <= 0 ? 'Orders closed' : h >= 48 ? 'Order by ' + new Date(e.dataset.cut).toLocaleDateString('en-GB', { weekday: 'short' }) + ' noon' : 'Order in ' + h + 'h ' + String(m).padStart(2, '0') + 'm'; });
    tick(); setInterval(tick, 30000);
    $('#zones').innerHTML = SJ.ZONES.map((z) => '<li><b>' + z.name + (z.fee ? ' \u00b7 ' + SJ.money(z.fee) : ' \u00b7 free') + '</b><span class="muted"> ' + z.areas + '</span></li>').join('');

    const wk = SJ.db.batches.filter((b) => SJ.daysSince(b.harvested) <= 7);
    $('#st-water').textContent = Math.round(wk.reduce((s, b) => s + b.waterL, 0) / 1000).toLocaleString('en-GB') + 'k';
    $('#st-kwh').textContent = Math.round(wk.reduce((s, b) => s + b.solarKWh, 0)).toLocaleString('en-GB');

    $('#box-tiles').innerHTML = SJ.BOXES.map((b, i) => boxTile(b, i === 1)).join('');
    const sb = SJ.latestBatch('sukuma');
    $('#label-qr').innerHTML = UI.qrSvg(location.href.replace(/[^/]*$/, '') + 'trace.html?b=' + sb.code, 3);
    $('#label-code').textContent = sb.code;
    $('#label-date').textContent = SJ.fmtDate(sb.harvested, { day: 'numeric', month: 'short' });
    $('#label-plot').textContent = sb.plot;
    $('#trace-form').addEventListener('submit', (e) => { e.preventDefault(); location.href = 'trace.html?b=' + encodeURIComponent($('#trace-in').value.trim()); });

    if (!localStorage.getItem('sj.tour.index') || qs.get('tour')) {
      setTimeout(() => UI.tour([
        { t: 'A working demo storefront', b: 'This is a sample shop for a solar-irrigated vegetable farm. Everything you do here is saved in this browser.' },
        { el: '#harvest-grid', t: 'Harvest dates on every item', b: 'Each product shows when its batch was cut. Add a few to your basket.' },
        { el: '[data-cart-open]', t: 'Basket and M-Pesa checkout', b: 'Checkout runs a simulated M-Pesa STK push. The order then appears in the back office.' },
        { el: '#deliver', t: 'Delivery days and cut-offs', b: 'Tuesday and Friday rounds across Nairobi, with a live countdown to each cut-off.' },
        { el: '#trace', t: 'Trace any batch', b: 'The code on every bag opens its record: plot, sprays and intervals, solar irrigation, harvest and cold-room temperatures.' },
        { el: '#trade', t: 'Trade and export', b: 'Hotels order by the kilo on account. Importers build a pro-forma invoice with Incoterms and their own currency.' },
      ], 'sj.tour.index'), 900);
    }
  }

  function boxTile(b, pop) {
    const names = b.items.slice(0, 6).map((id) => SJ.product(id).name);
    return '<div class="box-tile' + (pop ? ' pop' : '') + '">' + (pop ? '<span class="flag">A good place to start</span>' : '') + '<h3>' + b.name + '</h3><span class="who">' + b.who + ' \u00b7 ' + b.meals + ', about ' + b.kg + ' kg</span>'
      + '<div class="bp">' + SJ.money(b.price) + ' <small>a delivery</small></div><ul>' + names.map((n) => '<li>' + ico('check') + n + '</li>').join('') + '<li>' + ico('check') + '+ ' + (b.items.length - 6) + ' more, changing with the harvest</li></ul>'
      + '<a class="btn ' + (pop ? 'btn-primary' : 'btn-ghost') + '" href="boxes.html?size=' + b.id + '">Choose ' + b.name.toLowerCase() + '</a></div>';
  }

  // ---------- SHOP ----------
  function shop() {
    let cat = (location.hash || '').slice(1) || 'all'; let q = ''; let sort = 'fresh';
    const chips = $('#chips');
    chips.innerHTML = '<button class="chip" data-c="all">Everything</button>' + SJ.CATS.map((c) => '<button class="chip" data-c="' + c.id + '">' + c.name + '</button>').join('');
    const render = () => {
      $$('.chip', chips).forEach((c) => c.classList.toggle('on', c.dataset.c === cat));
      let list = stockList();
      if (q) list = list.filter((x) => (x.p.name + ' ' + x.p.alt).toLowerCase().includes(q));
      if (sort === 'price') list.sort((a, b) => a.p.price - b.p.price);
      if (sort === 'name') list.sort((a, b) => a.p.name.localeCompare(b.p.name));
      const cats = cat === 'all' ? SJ.CATS : SJ.CATS.filter((c) => c.id === cat);
      const html = cats.map((c) => { const items = list.filter((x) => x.p.cat === c.id); if (!items.length) return ''; return '<div class="cat-block" id="cat-' + c.id + '"><h2>' + c.name + '</h2><p>' + c.blurb + '</p><div class="grid">' + items.map((x) => UI.productCard(x.p)).join('') + '</div></div>'; }).join('');
      $('#catalogue').innerHTML = html || '<div class="empty"><p>No match for \u201c' + E(q) + '\u201d. Try \u201ctomato\u201d or \u201cgreens\u201d.</p></div>';
      $('#count').textContent = list.filter((x) => cat === 'all' || x.p.cat === cat).length + ' items';
    };
    chips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.c; history.replaceState(null, '', cat === 'all' ? 'shop.html' : '#' + cat); render(); });
    $('#q').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); render(); });
    $('#sort').addEventListener('change', (e) => { sort = e.target.value; render(); });
    window.addEventListener('hashchange', () => { cat = location.hash.slice(1) || 'all'; render(); });
    render();
  }

  // ---------- PRODUCT ----------
  function product() {
    const p = SJ.product(qs.get('id')) || SJ.PRODUCTS[0];
    const b = SJ.latestBatch(p.id); const c = L.CROPS[p.crop];
    document.title = p.name + ' \u00b7 Sheejec Ventures';
    const md = document.querySelector('meta[name=description]'); if (md) md.content = p.name + ' (' + p.unit + ') from Sheejec Ventures, ' + UI.freshLabel(b.harvested).toLowerCase() + ', grown with solar-powered drip irrigation. Delivered across Nairobi.';
    const cn = document.querySelector('link[rel=canonical]'); if (cn) cn.href = cn.href.replace(/product\.html.*$/, 'product.html?id=' + p.id);
    const trace = location.href.replace(/[^/]*$/, '') + 'trace.html?b=' + b.code;
    const cat = SJ.CATS.find((x) => x.id === p.cat);
    $('#pdp').innerHTML = '<div class="gal"><div class="main"><img src="img/' + p.img + '" alt="' + E(p.name) + '"></div><div class="slot">' + ico('leaf') + E(p.grown) + ' \u00b7 batch ' + b.code + '</div></div>'
      + '<div><div class="crumbs"><a href="shop.html">Shop</a> / <a href="shop.html#' + cat.id + '">' + cat.name + '</a></div><h1>' + E(p.name) + '</h1><div class="alt">' + E(p.alt) + ' \u00b7 ' + E(p.unit) + '</div>'
      + '<div class="pill-row"><span class="pill">' + ico('leaf') + UI.freshLabel(b.harvested) + '</span><span class="pill sun">' + ico('sun') + 'Solar drip irrigated</span><span class="pill">' + ico('snow') + 'Cold room ' + b.roomTemp + ' \u00b0C</span></div>'
      + '<div class="pp">' + SJ.money(p.price) + '</div><small class="muted">' + SJ.money(p.price / p.kgPerUnit) + ' per kg</small>'
      + '<p style="margin-top:16px">' + E(p.note) + '</p>'
      + '<div class="buyrow">' + UI.stepper('pdp', 1) + '<button class="btn btn-primary" id="pdp-add">' + ico('cart') + 'Add to basket</button><a class="btn btn-ghost" href="boxes.html">Add to a weekly box</a></div>'
      + '<div class="batch-card"><div><span class="kicker" style="margin:0 0 6px">Batch on your bag</span><div class="mono" style="font-size:1.05rem">' + b.code + '</div><small class="muted">' + E(b.plot) + ' \u00b7 cut ' + SJ.fmtDate(b.harvested, { weekday: 'short', day: 'numeric', month: 'short' }) + '</small><div style="margin-top:10px"><a class="link" href="trace.html?b=' + b.code + '">Open the full record ' + ico('arrow') + '</a></div></div><div class="qr">' + UI.qrSvg(trace, 3) + '</div></div>'
      + '<div class="facts-list"><details open><summary>Keeping it fresh ' + ico('chev') + '</summary><div class="in">Store at ' + c.t + ', humidity ' + c.rh + '. Expect ' + c.shelf[0] + '\u2013' + c.shelf[1] + ' days at that temperature' + (p.crop === 'tomato' ? '. A home fridge is colder than tomatoes like, so keep them in a bowl on the counter and eat within four or five days.' : '. In a home fridge, keep it in the crisper drawer in a loosely closed bag.') + '</div></details>'
      + '<details><summary>How it was grown ' + ico('chev') + '</summary><div class="in">' + E(p.grown) + '. Irrigated by drip from a solar-pumped borehole: this batch used about ' + b.waterL.toLocaleString('en-GB') + ' litres, pumped with ' + b.solarKWh + ' kWh of solar power. Sprays on this batch: ' + b.sprays.map((s) => E(s.product)).join('; ') + '.</div></details>'
      + '<details><summary>Delivery and collection ' + ico('chev') + '</summary><div class="in">Nairobi deliveries on Tuesdays and Fridays, order by noon the day before. Free over ' + SJ.money(SJ.FREE_DELIVERY_OVER) + '. Collect free from ' + E(SJ.db.config.collection) + '.</div></details>'
      + (p.exp ? '<details><summary>Buying in volume? ' + ico('chev') + '</summary><div class="in">Trade price from ' + SJ.money(p.ws) + ' per kg for hotels and shops. Export grade available from US$' + p.exp.toFixed(2) + ' per kg FCA JKIA. <a class="link" href="export.html?p=' + p.id + '#quote">Get a pro-forma</a></div></details>' : '')
      + '</div></div>';
    $('#pdp-add').onclick = () => UI.addToCart(p.id, Math.max(1, +$('[data-step=pdp] input').value || 1));
    $('#related').innerHTML = SJ.PRODUCTS.filter((x) => x.cat === p.cat && x.id !== p.id).concat(SJ.PRODUCTS.filter((x) => x.cat !== p.cat)).slice(0, 4).map(UI.productCard).join('');
  }

  // ---------- BOXES ----------
  function boxes() {
    const pre = qs.get('size') || 'box-m';
    $('#size').innerHTML = SJ.BOXES.map((b) => '<label class="choice"><input type="radio" name="size" value="' + b.id + '"' + (b.id === pre ? ' checked' : '') + '><span><b>' + b.name + '</b><small>' + b.who + '<br>' + b.meals + ' \u00b7 ' + SJ.money(b.price) + '</small></span></label>').join('');
    const days = SJ.nextDeliveryDays(6);
    $('#start').innerHTML = days.map((d) => '<option value="' + d.date.toISOString() + '">' + SJ.fmtDay(d.date) + '</option>').join('');
    $('#slot').innerHTML = SJ.SLOTS.map((s) => '<option>' + s + '</option>').join('');
    $('#zone').innerHTML = SJ.ZONES.map((z) => '<option value="' + z.id + '">' + z.name + (z.fee ? ' (' + SJ.money(z.fee) + ')' : ' (free)') + '</option>').join(''); zoneHint($('#zone'));
    const swaps = () => { const b = SJ.box($('input[name=size]:checked').value); $('#dislikes').innerHTML = b.items.map((id) => '<label class="choice"><input type="checkbox" value="' + id + '"><span><b>' + SJ.product(id).name + '</b><small>Swap it out</small></span></label>').join(''); };
    const calc = () => {
      const b = SJ.box($('input[name=size]:checked').value); const freq = $('input[name=freq]:checked').value;
      const disc = Math.round(b.price * 0.05); const z = SJ.ZONES.find((x) => x.id === $('#zone').value);
      const fee = b.price - disc >= SJ.FREE_DELIVERY_OVER ? 0 : z.fee;
      const dis = $$('#dislikes input:checked').map((i) => SJ.product(i.value).name);
      if (dis.length > 3) { $$('#dislikes input:checked').slice(3).forEach((i) => (i.checked = false)); UI.toast('Up to three swaps per box'); }
      $('#sum').innerHTML = '<h3>' + b.name + '</h3><div class="row"><span>Box, ' + (freq === 'weekly' ? 'every week' : 'every other week') + '</span><b>' + SJ.money(b.price) + '</b></div><div class="row"><span>Subscriber saving, 5%</span><b>\u2212' + SJ.money(disc) + '</b></div><div class="row"><span>Delivery</span><b>' + (fee ? SJ.money(fee) : 'Free') + '</b></div>'
        + (dis.length ? '<div class="row"><span>Swapped out</span><span>' + dis.slice(0, 3).join(', ') + '</span></div>' : '')
        + '<div class="row total"><span>Each delivery</span><span>' + SJ.money(b.price - disc + fee) + '</span></div><p class="muted" style="font-size:.86rem">First box ' + SJ.fmtDay($('#start').value) + ', ' + $('#slot').value + '. Skip, pause or change size any time before the cut-off.</p>'
        + '<button class="btn btn-primary btn-block" id="sub-go">Start my box ' + ico('arrow') + '</button>';
      $('#sub-go').onclick = () => {
        const c = UI.cart(); const ex = c.findIndex((l) => l.sub); if (ex >= 0) c.splice(ex, 1);
        c.push({ id: b.id, qty: 1, sub: freq === 'weekly' ? 'weekly box' : 'fortnightly box', subCfg: { box: b.id, freq, start: $('#start').value, slot: $('#slot').value, zone: $('#zone').value, dislikes: $$('#dislikes input:checked').map((i) => i.value).slice(0, 3) } });
        SJ.save(); location.href = 'cart.html';
      };
    };
    $('#builder').addEventListener('change', (e) => { if (e.target.name === 'size') swaps(); calc(); });
    swaps(); calc();
    renderSubs();
  }
  function renderSubs() {
    const el = $('#my-subs'); if (!el) return;
    const subs = SJ.db.subs;
    el.innerHTML = subs.length ? subs.map((s) => {
      const b = SJ.box(s.box); const next = SJ.nextDeliveryDays(6).find((d) => d.date.getDay() === s.day && !s.skip.includes(d.date.toISOString()));
      return '<tr><td><b>' + E(s.customer) + '</b><br><small class="muted">' + s.id + (s.sample ? ' \u00b7 sample' : '') + '</small></td><td>' + b.name + '<br><small class="muted">' + (s.freq === 'weekly' ? 'Weekly' : 'Fortnightly') + ', ' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][s.day] + ' ' + s.slot + '</small></td>'
        + '<td>' + (s.status === 'active' ? '<span class="pill">' + ico('check') + 'Active</span>' : '<span class="pill sun">Paused</span>') + '<br><small class="muted">' + (s.status === 'active' && next ? 'Next: ' + SJ.fmtDay(next.date) : '') + '</small></td>'
        + '<td class="num"><button class="btn btn-ghost btn-s" data-sub="skip" data-id="' + s.id + '"' + (s.status !== 'active' ? ' disabled' : '') + '>Skip next</button> <button class="btn btn-ghost btn-s" data-sub="toggle" data-id="' + s.id + '">' + (s.status === 'active' ? 'Pause' : 'Resume') + '</button> <select class="input" style="width:auto;height:38px;display:inline-block" data-sub="size" data-id="' + s.id + '" aria-label="Box size for ' + E(s.customer) + '">' + SJ.BOXES.map((x) => '<option value="' + x.id + '"' + (x.id === s.box ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></td></tr>';
    }).join('') : '<tr><td colspan="4" class="muted">No subscriptions yet.</td></tr>';
    el.onclick = (e) => {
      const b = e.target.closest('button[data-sub]'); if (!b) return; const s = SJ.db.subs.find((x) => x.id === b.dataset.id);
      if (b.dataset.sub === 'toggle') { s.status = s.status === 'active' ? 'paused' : 'active'; UI.toast(s.status === 'active' ? 'Box resumed' : 'Box paused. Nothing will be charged until you resume.'); }
      if (b.dataset.sub === 'skip') { const next = SJ.nextDeliveryDays(6).find((d) => d.date.getDay() === s.day && !s.skip.includes(d.date.toISOString())); if (next) { s.skip.push(next.date.toISOString()); UI.toast('Skipped ' + SJ.fmtDay(next.date)); } }
      SJ.save(); renderSubs();
    };
    el.onchange = (e) => { const sel = e.target.closest('select[data-sub]'); if (!sel) return; SJ.db.subs.find((x) => x.id === sel.dataset.id).box = sel.value; SJ.save(); UI.toast('Box size changed from the next delivery'); renderSubs(); };
  }

  // ---------- FARM ----------
  function farm() {
    const wk = SJ.db.batches.filter((b) => SJ.daysSince(b.harvested) <= 7);
    $('#f-water').textContent = Math.round(wk.reduce((s, b) => s + b.waterL, 0)).toLocaleString('en-GB');
    $('#f-kwh').textContent = Math.round(wk.reduce((s, b) => s + b.solarKWh, 0)).toLocaleString('en-GB');
    const rows = SJ.db.batches.filter((b) => b.status === 'in stock').slice(0, 8).flatMap((b) => b.sprays.map((s) => ({ b, s })));
    $('#spray-rows').innerHTML = rows.slice(0, 10).map(({ b, s }) => { const gap = Math.round((new Date(b.harvested) - new Date(s.date)) / 864e5); return '<tr><td>' + SJ.product(b.product).name + '</td><td>' + E(s.product) + '</td><td>' + SJ.fmtDate(s.date, { day: 'numeric', month: 'short' }) + '</td><td class="num">' + s.phiDays + ' days</td><td class="num">' + gap + ' days ' + (gap >= s.phiDays ? '<span class="pill">' + ico('check') + 'OK</span>' : '<span class="pill sun">Hold</span>') + '</td></tr>'; }).join('');
  }

  // ---------- TRACE ----------
  function trace() {
    const ex = SJ.db.batches.filter((b) => b.status === 'in stock').slice(0, 3);
    $('#examples').innerHTML = 'Try ' + ex.map((b) => '<button data-ex="' + b.code + '">' + b.code + '</button>').join('');
    $('#examples').onclick = (e) => { const b = e.target.closest('[data-ex]'); if (b) { $('#trace-in').value = b.dataset.ex; show(b.dataset.ex); } };
    $('#trace-form').addEventListener('submit', (e) => { e.preventDefault(); show($('#trace-in').value); });
    const show = (code) => {
      const b = SJ.batch(code); const out = $('#trace-out');
      history.replaceState(null, '', 'trace.html?b=' + encodeURIComponent(code || ''));
      if (!code) { out.innerHTML = ''; return; }
      if (!b) { out.innerHTML = '<div class="wrap" style="padding:50px 0"><div class="panel"><h3>We could not find batch \u201c' + E(code) + '\u201d</h3><p class="muted">Check the code on your bag: it starts with SJ, then the harvest date and a crop code, for example ' + ex[0].code + '. Or WhatsApp us a photo of the label on ' + E(SJ.db.config.phone) + '.</p></div></div>'; return; }
      const p = SJ.product(b.product); const c = L.CROPS[p.crop];
      const temps = Array.from({ length: 48 }, (_, i) => b.roomTemp + Math.sin(i / 5) * 0.5 + ((i * 7919) % 10) / 25 - 0.2);
      const max = Math.max(...temps), min = Math.min(...temps);
      const pts = temps.map((t, i) => (i / 47 * 300).toFixed(1) + ',' + (70 - (t - min) / (max - min || 1) * 56).toFixed(1)).join(' ');
      const step = (icon, h, t, body) => '<li><span class="dot">' + ico(icon) + '</span><h4>' + h + '</h4><time>' + t + '</time>' + (body ? '<p>' + body + '</p>' : '') + '</li>';
      const sprayT = '<div class="spray-scroll" role="region" tabindex="0" aria-label="Spray record"><table class="spray-table"><thead><tr><th>Product</th><th>Applied</th><th>Interval needed</th><th>Gap to harvest</th></tr></thead><tbody>' + b.sprays.map((s) => { const g = Math.round((new Date(b.harvested) - new Date(s.date)) / 864e5); return '<tr><td>' + E(s.product) + '</td><td>' + SJ.fmtDate(s.date, { day: 'numeric', month: 'short' }) + '</td><td>' + s.phiDays + ' days</td><td>' + g + ' days ' + (g >= s.phiDays ? '\u2713' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      out.innerHTML = '<div class="wrap trace-wrap"><div><span class="kicker">Batch record</span><h2 class="mono" style="font-size:1.6rem;font-weight:400">' + b.code + '</h2><p class="muted">' + p.name + ' from ' + E(b.plot) + '. Records follow the fields of the national horticulture traceability system.</p><ol class="timeline" style="margin-top:28px">'
        + step('seed', 'Planted', SJ.fmtDate(b.planted), E(b.plot) + ', ' + E(p.grown) + '.')
        + step('spray', 'Crop protection', b.sprays.length + ' applications logged', sprayT)
        + step('drop', 'Solar drip irrigation', 'Through the season', b.waterL.toLocaleString('en-GB') + ' litres delivered to the root zone, pumped with ' + b.solarKWh + ' kWh from the solar array. No diesel used.')
        + step('scissors', 'Harvested', new Date(b.harvested).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), b.kgHarvested + ' kg cut. ' + Math.round(b.gradeA * 100) + '% packed as grade A, the rest sold to processors and staff.')
        + step('snow', 'Into the cold room', new Date(b.coldIn).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), (b.roomTemp === 1 ? 'Held in the greens room, set to 1 \u00b0C. ' + c.name + ' keeps best at ' + c.t + '; the room runs one degree warmer so leaves near the cooling coil never freeze. ' : b.roomTemp === 12 ? 'Held in the tomato and cucumber room at 12 \u00b0C, with an ethylene filter running. Any colder and the fruit suffers chilling injury. ' : b.roomTemp === 4 ? 'Sun-cured, then held in the dry store at 4 \u00b0C and 65\u201370% humidity, so the skins stay papery and the bulbs do not sprout. ' : 'Held in the beans and peppers room at 7 \u00b0C, where the safe ranges for beans (4\u20137 \u00b0C) and peppers (7\u201313 \u00b0C) meet. This crop keeps best at ' + c.t + '. ') + '<svg class="spark" viewBox="0 0 300 80" preserveAspectRatio="none"><polyline fill="none" stroke="#2c6340" stroke-width="2" points="' + pts + '"/></svg><small class="muted">Logged every 30 minutes: ' + min.toFixed(1) + '\u2013' + max.toFixed(1) + ' \u00b0C</small>')
        + step('truck', 'Out for delivery', 'On your delivery day', 'Leaves the farm in a refrigerated van on the Tuesday or Friday round.')
        + '</ol></div><aside class="side-card"><img src="img/' + p.img.replace('.webp', '-400.webp') + '" alt="' + p.name + '"><h3>' + p.name + '</h3><span class="muted">' + p.alt + '</span><dl><dt>Batch</dt><dd class="mono">' + b.code + '</dd><dt>Harvested</dt><dd>' + SJ.fmtDate(b.harvested) + '</dd><dt>Best before</dt><dd>' + SJ.fmtDate(new Date(b.harvested).getTime() + c.shelf[0] * 864e5) + '</dd><dt>Grade A</dt><dd>' + Math.round(b.gradeA * 100) + '%</dd><dt>Store at</dt><dd>' + c.t + '</dd></dl><a class="btn btn-primary btn-block" style="margin-top:18px" href="product.html?id=' + p.id + '">Buy ' + p.name.toLowerCase() + '</a></aside></div>';
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if (qs.get('b')) { $('#trace-in').value = qs.get('b'); setTimeout(() => show(qs.get('b')), 50); }
  }

  // ---------- WHOLESALE ----------
  function wholesale() {
    let tier = 1;
    const mult = () => [1, 0.95, 0.9][tier - 1];
    const accts = SJ.db.customers.filter((c) => c.type === 'b2b');
    $('#acct').innerHTML = accts.map((a) => '<option value="' + a.id + '">' + E(a.name) + ' (' + a.kind + ', ' + a.terms + ' days)</option>').join('');
    const setTier = () => { const a = SJ.db.customers.find((c) => c.id === $('#acct').value); tier = a ? a.tier : 1; $$('#tiers .chip').forEach((c) => c.classList.toggle('on', +c.dataset.t === tier)); render(); };
    const render = () => {
      $('#pl').innerHTML = SJ.PRODUCTS.map((p) => { const pr = Math.round(p.ws * mult()); return '<tr data-id="' + p.id + '"><td class="c-img"><img src="img/t-' + p.img + '" alt="" width="44" height="44"></td><td><b>' + p.name + '</b><br><small class="muted">' + p.alt + '</small></td><td class="c-hide">' + UI.freshLabel(SJ.latestBatch(p.id).harvested) + '</td><td class="num">' + SJ.money(pr) + '<small class="muted"> /kg</small></td><td class="num"><input class="input" type="number" min="0" step="1" value="" placeholder="0" aria-label="kg of ' + E(p.name) + '"></td></tr>'; }).join('');
      tally();
    };
    const tally = () => {
      let kg = 0, tot = 0; const lines = [];
      $$('#pl tr').forEach((r) => { const v = +r.querySelector('input').value || 0; if (v > 0) { const p = SJ.product(r.dataset.id); const pr = Math.round(p.ws * mult()); kg += v; tot += v * pr; lines.push({ id: p.id, name: p.name, qty: v, unit: 'kg', price: pr }); } });
      $('#ws-sum').innerHTML = '<div class="row"><span>Items</span><b>' + lines.length + '</b></div><div class="row"><span>Weight</span><b>' + kg.toLocaleString('en-GB') + ' kg</b></div><div class="row"><span>VAT</span><span class="muted">Exempt (fresh produce)</span></div><div class="row total"><span>Order value</span><span>' + SJ.money(tot) + '</span></div>' + (kg && kg < 20 ? '<p class="muted" style="font-size:.85rem">Trade orders start at 20 kg. Smaller orders go through the shop.</p>' : '');
      $('#ws-go').disabled = kg < 20; return { lines, kg, tot };
    };
    $('#tiers').onclick = (e) => { const c = e.target.closest('.chip'); if (!c) return; tier = +c.dataset.t; $$('#tiers .chip').forEach((x) => x.classList.toggle('on', x === c)); render(); };
    $('#pl').addEventListener('input', tally);
    $('#acct').onchange = setTier;
    const days = SJ.nextDeliveryDays(4); $('#ws-day').innerHTML = days.map((d) => '<option value="' + d.date.toISOString() + '">' + SJ.fmtDay(d.date) + ', 6am\u20138am</option>').join('');
    $('#ws-go').onclick = () => {
      const { lines, tot } = tally(); const a = SJ.db.customers.find((c) => c.id === $('#acct').value);
      const id = 'SJ-' + SJ.nextId('order');
      SJ.db.orders.unshift({ id, channel: 'b2b', customerId: a.id, customer: a.name, phone: a.phone, area: a.area, lines, subtotal: tot, delivery: 0, total: tot, currency: 'KES', pay: { method: 'Invoice, ' + a.terms + ' days', status: 'on account' }, standing: $('#ws-standing').checked ? 'Every ' + new Date($('#ws-day').value).toLocaleDateString('en-GB', { weekday: 'long' }) : null, slot: { date: $('#ws-day').value, window: '6am\u20138am (receiving dock)' }, stage: 'new', created: new Date().toISOString(), po: $('#ws-po').value || null });
      SJ.save();
      UI.modal('<span class="kicker">Order received</span><h3>' + id + ' for ' + E(a.name) + '</h3><p class="muted">' + lines.length + ' lines, ' + SJ.money(tot) + ', delivery ' + SJ.fmtDay($('#ws-day').value) + ' 6am\u20138am. A delivery note and invoice follow on ' + a.terms + '-day terms.</p><div class="pill-row" style="margin-bottom:16px"><span class="pill">' + ico('check') + 'Sent to the farm office</span>' + ($('#ws-standing').checked ? '<span class="pill sun">Standing order set</span>' : '') + '</div><a class="btn btn-primary" href="../farm-ops/index.html#orders">See it in the back office</a> <button class="btn btn-ghost" data-mclose>Close</button>');
      $$('#pl input').forEach((i) => (i.value = '')); tally();
    };
    $('#csv').onclick = () => {
      const rows = [['Product', 'Variety', 'Tier ' + tier + ' price KES per kg']].concat(SJ.PRODUCTS.map((p) => [p.name, p.alt, Math.round(p.ws * mult())]));
      const blob = new Blob([rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sheejec-ventures-trade-prices.csv'; a.click();
    };
    $('#apply-form').addEventListener('submit', (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      SJ.db.enquiries.unshift({ id: 'ENQ-' + Date.now().toString(36).toUpperCase(), kind: 'Trade account', name: f.get('biz'), contact: f.get('contact'), phone: f.get('phone'), detail: f.get('type') + ', ' + f.get('kg') + ' kg a week, ' + f.get('area'), created: new Date().toISOString(), status: 'new' });
      SJ.save(); e.target.reset(); UI.toast(ico('check') + 'Application sent. We call back within one working day.');
    });
    setTier();
  }

  // ---------- EXPORT ----------
  function exportPage() {
    const dests = Object.entries(L.DESTS).filter(([, d]) => ['europe', 'gulf', 'asia'].includes(d.region));
    $('#x-dest').innerHTML = ['europe', 'gulf', 'asia'].map((r) => '<optgroup label="' + SJ.LANES.find((l) => l.id === r).name + '">' + dests.filter(([, d]) => d.region === r).map(([k, d]) => '<option value="' + k + '" title="' + d.name + '">' + d.name.replace(/, [^,]+$/, '') + '</option>').join('') + '</optgroup>').join('');
    $('#x-cur').innerHTML = ['EUR', 'USD', 'AED', 'GBP', 'KES'].map((c) => '<option>' + c + '</option>').join('');
    $('#x-inc').innerHTML = SJ.INCOTERMS.map((i) => '<label class="choice"><input type="radio" name="inc" value="' + i.id + '"' + (i.id === 'FCA' ? ' checked' : '') + '><span><b>' + i.name + '</b><small>' + i.desc + '</small></span></label>').join('');
    const expP = SJ.PRODUCTS.filter((p) => p.exp);
    const pre = qs.get('p');
    $('#x-lines').innerHTML = expP.map((p) => '<tr data-id="' + p.id + '"><td class="c-img"><img src="img/t-' + p.img + '" alt="" width="44" height="44"></td><td><b>' + p.name + '</b><br><small class="muted">' + HS[p.id] + ' \u00b7 ' + PACK[p.id] + '</small></td><td class="num c-hide" data-pr></td><td class="num"><input class="input" type="number" min="0" step="10" placeholder="0" value="' + (pre ? (pre === p.id ? 500 : '') : ({ beans: 600, capsicum: 200 })[p.id] || '') + '" aria-label="kg of ' + E(p.name) + '"></td></tr>').join('');
    const arrive = new Date(Date.now() + 10 * 864e5); $('#x-date').value = arrive.toISOString().slice(0, 10);
    const lanePick = () => { const d = L.DESTS[$('#x-dest').value]; const lane = SJ.LANES.find((l) => l.id === d.region); if (!$('#x-cur').dataset.touched) $('#x-cur').value = lane.currency; return { d, lane }; };
    $('#x-cur').addEventListener('change', () => ($('#x-cur').dataset.touched = 1));
    const calc = () => {
      const { d, lane } = lanePick(); const cur = $('#x-cur').value; const fx = SJ.db.fx; const inc = $('input[name=inc]:checked').value;
      $$('#x-lines tr').forEach((r) => { const p = SJ.product(r.dataset.id); r.querySelector('[data-pr]').textContent = SJ.money(p.exp * fx.USD / fx[cur], cur) + ' /kg FCA'; });
      const lines = $$('#x-lines tr').map((r) => ({ p: SJ.product(r.dataset.id), kg: +r.querySelector('input').value || 0 })).filter((x) => x.kg > 0);
      const kg = lines.reduce((s, x) => s + x.kg, 0);
      const goodsKES = lines.reduce((s, x) => s + x.kg * x.p.exp * fx.USD, 0);
      const deadline = Math.max(1, Math.round((new Date($('#x-date').value) - Date.now()) / 864e5));
      let res = null, freightKES = 0, note = '', opt = null;
      if (kg > 0) {
        res = L.analyse({ destination: $('#x-dest').value, weightKg: kg, crops: lines.map((x) => ({ id: x.p.crop, kg: x.kg })), deadlineDays: deadline }, SJ.db.rateOverrides, SJ.roadOpts());
        const air = res.options.find((o) => o.mode === 'air'); const sea = res.options.find((o) => o.mode === 'sea' || o.mode === 'rail_sea');
        const seaOK = res.options.some((o) => (o.mode === 'sea' || o.mode === 'rail_sea') && o.viable);
        $$('input[name=inc]').forEach((i) => { const t = SJ.INCOTERMS.find((x) => x.id === i.value); i.disabled = t.sea && !seaOK; });
        if ($('input[name=inc]:checked').disabled) { $('input[name=inc][value=FCA]').checked = true; }
        const inc2 = $('input[name=inc]:checked').value;
        if (inc2 === 'CPT') { opt = air; freightKES = air.legs.filter((l) => l.mode === 'air').reduce((s, l) => s + l.costKES, 0); note = 'Air freight to ' + d.airport + ', ' + air.transitDays.toFixed(1) + ' days door to door.'; }
        if (inc2 === 'CIF') { opt = res.options.filter((o) => (o.mode === 'sea' || o.mode === 'rail_sea') && o.viable).sort((a, b) => a.costKES - b.costKES)[0] || sea; freightKES = opt.legs.filter((l) => l.mode === 'sea' || l.mode === 'rail' || l.mode === 'port').reduce((s, l) => s + l.costKES, 0) + goodsKES * 0.004; note = opt.label + ' to ' + d.port + ', about ' + Math.round(opt.transitDays) + ' days. Insurance at 0.4% of goods value.'; }
        if (inc2 === 'FOB') { const s2 = res.options.filter((o) => (o.mode === 'sea' || o.mode === 'rail_sea')).sort((a, b) => a.costKES - b.costKES)[0]; freightKES = s2.legs.filter((l) => l.mode === 'reefer' && l.to !== res.input.destination || l.mode === 'rail' || l.mode === 'port').reduce((s, l) => s + l.costKES, 0); note = 'Includes haulage to Mombasa and port charges; ocean freight is yours.'; }
        if (inc2 === 'FCA') { freightKES = air.legs[0].costKES; note = 'Includes the refrigerated run to JKIA and export clearance; your forwarder books the flight.'; }
      }
      const docsKES = kg ? Math.max(100, 500 + 0.5 * kg) + 6500 : 0;
      const total = goodsKES + freightKES + docsKES;
      const warn = [];
      if (kg && kg < lane.moqKg) warn.push('Minimum for ' + lane.name + ' is ' + lane.moqKg + ' kg per shipment.');
      const seaTerm = ['FOB', 'CIF'].includes($('input[name=inc]:checked').value);
      if (res) res.warnings.filter((w) => seaTerm || !/^Sea times/.test(w)).forEach((w) => warn.push(w));
      if (res && !res.best) warn.push('This arrival date is too tight. Move it later or choose fewer short-life crops.');
      const v = (k) => SJ.money(k / fx[cur], cur);
      $('#x-sum').innerHTML = '<div class="row"><span>Goods, ' + kg.toLocaleString('en-GB') + ' kg</span><b>' + v(goodsKES) + '</b></div><div class="row"><span>' + ({ FCA: 'Delivery to JKIA, cleared', CPT: 'Air freight', FOB: 'Haulage and port, Mombasa', CIF: 'Sea freight and insurance' })[$('input[name=inc]:checked').value] + '</span><b>' + v(freightKES) + '</b></div><div class="row"><span>Phytosanitary certificate and export documents</span><b>' + v(docsKES) + '</b></div>'
        + '<div class="row total"><span>' + $('input[name=inc]:checked').value + ' total</span><span>' + v(total) + '</span></div>' + (note ? '<p class="muted" style="font-size:.86rem">' + note + '</p>' : '')
        + (warn.length ? '<div style="margin:8px 0 14px;display:grid;gap:6px">' + warn.map((w) => '<span class="pill sun" style="border-radius:8px;white-space:normal">' + E(w) + '</span>').join('') + '</div>' : '')
        + (res && res.best ? '<p style="font-size:.86rem"><b>Our logistics check:</b> ' + res.best.label.toLowerCase() + ' is the best fit for this mix and date (score ' + res.best.score + '/100, ' + Math.max(0, res.best.shelfMarginDays).toFixed(0) + ' spare days of shelf life on arrival).</p>' : '')
        + '<button class="btn btn-primary btn-block" id="x-pf"' + (kg && kg >= lane.moqKg ? '' : ' disabled') + '>' + ico('doc') + 'Prepare pro-forma invoice</button><small class="muted" style="display:block;margin-top:8px">Rates are indicative and confirmed on the pro-forma. Exchange rates: demo values.</small>';
      $('#x-pf') && ($('#x-pf').onclick = () => proforma({ lines, kg, goodsKES, freightKES, docsKES, total, cur, d, inc: $('input[name=inc]:checked').value, note, res }));
    };
    const ro = qs.get('reorder') && SJ.db.orders.find((o) => o.id === qs.get('reorder') && o.channel === 'export');
    if (ro) {
      const f = $('#x-form'); f.company.value = ro.customer || ''; f.contact.value = ro.contact || ''; f.email.value = ro.email || '';
      $('#x-dest').value = ro.dest; $('#x-cur').value = ro.currency; $('#x-cur').dataset.touched = 1;
      const r = $('input[name=inc][value=' + ro.incoterm + ']'); if (r) r.checked = true;
      $$('#x-lines tr').forEach((tr) => { const l = ro.lines.find((x) => x.id === tr.dataset.id); tr.querySelector('input').value = l ? l.qty : ''; });
      UI.toast('Filled in from ' + ro.id + '. Change anything before you send.');
    }
    const priceField = (e) => !['company', 'contact', 'email'].includes(e.target.name);
    $('#x-form').addEventListener('input', (e) => priceField(e) && calc()); $('#x-form').addEventListener('change', (e) => priceField(e) && calc());
    calc();
    // real road legs arrive with the deferred route scripts; price again once they are in
    window.addEventListener('load', () => { if (window.FarmRoads) calc(); });
  }
  const HS = { cabbage: 'HS 0704.90', capsicum: 'HS 0709.60', cucumber: 'HS 0707.00', courgette: 'HS 0709.93', beans: 'HS 0708.20', snowpeas: 'HS 0708.10', carrots: 'HS 0706.10', onion: 'HS 0703.10', avocado: 'HS 0804.40' };
  const PACK = { cabbage: '20 kg mesh bag', capsicum: '5 kg carton', cucumber: '6 kg carton', courgette: '5 kg carton', beans: '4 kg carton, 250 g punnets on request', snowpeas: '3 kg carton', carrots: '10 kg carton', onion: '25 kg mesh bag', avocado: '4 kg carton, counts 12\u201024' };

  function proforma(q) {
    const f = new FormData($('#x-form'));
    const num = 'PF-' + new Date().getFullYear() + '-' + String(SJ.nextId('exp')).padStart(4, '0');
    const fx = SJ.db.fx; const v = (k) => SJ.money(k / fx[q.cur], q.cur);
    const valid = new Date(Date.now() + 7 * 864e5);
    const html = '<div id="pf-doc" style="font-size:.9rem"><div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:2px solid var(--leaf);padding-bottom:14px;margin-bottom:16px"><div><span class="brand-word">Sheejec <i>Ventures</i></span><div class="muted" style="font-size:.8rem">' + E(SJ.db.config.collection) + '<br>' + E(SJ.db.config.phone) + ' \u00b7 ' + E(SJ.db.config.email) + '<br>AFA export licence no.: to be added \u00b7 KRA PIN: to be added</div></div><div style="text-align:right"><h3 style="margin:0">Pro-forma invoice</h3><div class="mono">' + num + '</div><div class="muted" style="font-size:.8rem">Issued ' + SJ.fmtDate(new Date()) + '<br>Valid until ' + SJ.fmtDate(valid) + '</div></div></div>'
      + '<div class="form-grid" style="margin-bottom:14px"><div><b>Buyer</b><br>' + E(f.get('company') || 'Buyer company') + '<br>' + E(f.get('contact') || '') + '<br>' + E(f.get('email') || '') + '<br>' + E(q.d.name) + '</div><div><b>Terms</b><br>Incoterm: ' + q.inc + ' ' + (q.inc === 'FCA' ? 'JKIA, Nairobi' : q.inc === 'FOB' ? 'Mombasa' : q.inc === 'CPT' ? q.d.airport : q.d.port) + ' (Incoterms 2020)<br>Required arrival: ' + SJ.fmtDate(f.get('date')) + '<br>Payment: 50% advance, balance against shipping documents, or irrevocable letter of credit<br>Currency: ' + q.cur + '</div></div>'
      + '<table class="table"><thead><tr><th>Product</th><th>HS code</th><th>Packing</th><th class="num">kg</th><th class="num">Price/kg</th><th class="num">Amount</th></tr></thead><tbody>' + q.lines.map((x) => '<tr><td>' + x.p.name + ', Kenya origin</td><td>' + HS[x.p.id].replace('HS ', '') + '</td><td>' + PACK[x.p.id] + '</td><td class="num">' + x.kg.toLocaleString('en-GB') + '</td><td class="num">' + v(x.p.exp * fx.USD) + '</td><td class="num">' + v(x.kg * x.p.exp * fx.USD) + '</td></tr>').join('')
      + '<tr><td colspan="5">' + (q.inc === 'FCA' ? 'Delivery to JKIA and export clearance' : q.inc === 'FOB' ? 'Haulage to Mombasa and port charges' : q.inc === 'CPT' ? 'Air freight to destination airport' : 'Sea freight and insurance to destination port') + '</td><td class="num">' + v(q.freightKES) + '</td></tr><tr><td colspan="5">Phytosanitary certificate (KEPHIS), certificate of origin, export documents</td><td class="num">' + v(q.docsKES) + '</td></tr>'
      + '<tr><td colspan="5"><b>Total ' + q.inc + '</b></td><td class="num"><b>' + v(q.total) + '</b></td></tr></tbody></table>'
      + '<p class="muted" style="font-size:.8rem;margin-top:12px">' + E(q.note) + ' Documents supplied: phytosanitary certificate, certificate of origin, commercial invoice, packing list and ' + (q.inc === 'FCA' || q.inc === 'CPT' ? 'air waybill' : 'bill of lading') + '. Prices exclude import duties and taxes at destination. Exchange rate used: 1 ' + q.cur + ' = KES ' + fx[q.cur] + '. Bank details on the commercial invoice.</p></div>'
      + '<div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn btn-primary" id="pf-send">' + ico('check') + 'Send enquiry with this pro-forma</button><button class="btn btn-ghost" onclick="window.print()">' + ico('print') + 'Print or save as PDF</button></div>';
    const box = UI.modal(html, true);
    box.querySelector('#pf-send').onclick = () => {
      const id = 'SJX-' + (+num.slice(-4));
      SJ.db.orders.unshift({ id, channel: 'export', customer: f.get('company') || 'New importer', contact: f.get('contact'), email: f.get('email'), area: q.d.name, dest: $('#x-dest').value, lines: q.lines.map((x) => ({ id: x.p.id, name: x.p.name, qty: x.kg, unit: 'kg', priceUSD: x.p.exp })), incoterm: q.inc, currency: q.cur, subtotalUSD: q.goodsKES / fx.USD, freightUSD: q.freightKES / fx.USD, totalUSD: q.total / fx.USD, total: Math.round(q.total), stage: 'enquiry', ship: { by: f.get('date') }, created: new Date().toISOString(), pay: { method: '50% advance / LC', status: 'pending' }, proforma: num });
      SJ.save(); UI.closeModal();
      UI.modal('<span class="kicker">Enquiry sent</span><h3>' + num + '</h3><p class="muted">Thank you. We confirm availability and space on the next ' + (q.inc === 'CPT' || q.inc === 'FCA' ? 'flight' : 'vessel') + ' within one working day, by email.</p><div class="panel" style="padding:14px;margin:0 0 16px"><b>Follow it in the buyer portal</b><p class="muted" style="margin:4px 0 0;font-size:.9rem">Sign in with <b>' + E(f.get('email') || 'your email') + '</b> and <b class="mono">' + id + '</b> to see the quote, accept it, then track the shipment and download every document.</p></div><a class="btn btn-primary" href="buyer.html">Open the buyer portal</a> <a class="btn btn-ghost" href="../farm-ops/index.html#orders">Back office</a>');
    };
  }

  // ---------- CART / CHECKOUT ----------
  function cartPage() {
    const days = SJ.nextDeliveryDays(4);
    $('#co-date').innerHTML = days.map((d) => '<option value="' + d.date.toISOString() + '">' + SJ.fmtDay(d.date) + '</option>').join('');
    $('#co-slot').innerHTML = SJ.SLOTS.map((s) => '<option>' + s + '</option>').join('');
    $('#co-zone').innerHTML = SJ.ZONES.map((z) => '<option value="' + z.id + '">' + z.name + (z.fee ? ' (' + SJ.money(z.fee) + ')' : ' (free)') + '</option>').join(''); zoneHint($('#co-zone'));
    const sub = UI.cart().find((l) => l.sub);
    if (sub) { $('#co-zone').value = sub.subCfg.zone; $('#co-slot').value = sub.subCfg.slot; $('#co-zone').dispatchEvent(new Event('change')); }
    const render = () => {
      const c = UI.cart();
      $('#cart-page').innerHTML = c.length ? '<table class="table stack"><thead><tr><th></th><th>Item</th><th class="c-hide">Price</th><th>Quantity</th><th class="num">Total</th></tr></thead><tbody>' + c.map((l) => { const it = UI.itemOf(l.id); return '<tr><td class="c-img"><img src="img/t-' + (it.img || 'p-box.webp') + '" alt="" width="44" height="44"></td><td><b>' + E(it.name) + '</b><br><small class="muted">' + E(it.unit || it.who) + (l.sub ? ' \u00b7 <span class="pill sun">' + l.sub + '</span>' : '') + '</small></td><td class="c-hide">' + SJ.money(it.price) + '</td><td>' + UI.stepper(l.id, l.qty) + '</td><td class="num"><b>' + SJ.money(it.price * l.qty) + '</b></td></tr>'; }).join('') + '</tbody></table>'
        : '<div class="empty"><p>Your basket is empty.</p><a class="btn btn-primary" href="shop.html">Shop this week\u2019s harvest</a></div>';
      $('#co-form').style.display = c.length ? '' : 'none';
      $('#co-sum').style.display = c.length ? '' : 'none';
      totals();
    };
    const totals = () => {
      const c = UI.cart(); const st = UI.cartTotal(); const subL = c.find((l) => l.sub); const disc = subL ? Math.round(UI.itemOf(subL.id).price * 0.05) : 0;
      const z = SJ.ZONES.find((x) => x.id === $('#co-zone').value); const fee = st - disc >= SJ.FREE_DELIVERY_OVER ? 0 : z.fee;
      $('#addr-wrap').style.display = z.id === 'col' ? 'none' : '';
      $('#co-sum').innerHTML = '<h3>Order summary</h3><div class="row"><span>Subtotal</span><b>' + SJ.money(st) + '</b></div>' + (disc ? '<div class="row"><span>Subscriber saving</span><b>\u2212' + SJ.money(disc) + '</b></div>' : '') + '<div class="row"><span>' + (z.id === 'col' ? 'Collection, Utawala' : 'Delivery, ' + z.name) + '</span><b>' + (fee ? SJ.money(fee) : 'Free') + '</b></div><div class="row"><span>VAT</span><span class="muted">Exempt (fresh produce)</span></div><div class="row total"><span>To pay</span><span>' + SJ.money(st - disc + fee) + '</span></div>'
        + '<p class="muted" style="font-size:.85rem">' + (z.id === 'col' ? 'Collect ' : 'Delivery ') + SJ.fmtDay($('#co-date').value) + ', ' + $('#co-slot').value + '.' + (z.id !== 'col' && st - disc < SJ.MIN_DELIVERY_ORDER ? ' Delivery orders start at ' + SJ.money(SJ.MIN_DELIVERY_ORDER) + '.' : '') + '</p>';
      return { st, disc, fee, total: st - disc + fee, z };
    };
    document.addEventListener('cart:change', render);
    $('#cart-page').addEventListener('change', (e) => { const s = e.target.closest('[data-step] input'); if (s) UI.setQty(s.closest('[data-step]').dataset.step, +s.value || 0); });
    $('#co-form').addEventListener('change', totals);
    $('#co-form').addEventListener('submit', (e) => {
      e.preventDefault(); const f = new FormData(e.target); const t = totals();
      if (t.z.id !== 'col' && t.st - t.disc < SJ.MIN_DELIVERY_ORDER) { UI.toast('Delivery orders start at ' + SJ.money(SJ.MIN_DELIVERY_ORDER) + '. Add a little more, or collect free from Utawala.'); return; }
      if (!/^(0|\+?254)?7\d{8}$|^(0|\+?254)?1\d{8}$/.test(String(f.get('phone')).replace(/\s/g, ''))) { UI.toast('Enter a Safaricom number, for example 0700 000 678'); return; }
      stk(f, t);
    });
    render();
  }
  function stk(f, t) {
    const phone = String(f.get('phone')).replace(/\s/g, '');
    const box = UI.modal('<div class="stk"><span class="tag-demo">demo</span><h3 style="margin-top:10px">M-Pesa payment</h3><p class="muted">We\u2019ve sent a request to ' + E(phone) + ' for ' + SJ.money(t.total) + '. Enter your M-Pesa PIN on your phone.</p><div class="phone"><div class="sim">M-PESA</div>Pay <b>' + SJ.money(t.total) + '</b> to <b>SHEEJEC VENTURES</b> (Till number, demo)?<br>Account: basket<input type="password" maxlength="4" inputmode="numeric" placeholder="PIN" id="stk-pin" aria-label="M-Pesa PIN (demo, any four digits)"><button class="btn btn-primary btn-s btn-block" id="stk-ok">Send</button></div><small class="muted">Demo: type any four digits. No money moves.</small></div>');
    box.querySelector('#stk-pin').focus();
    box.querySelector('#stk-ok').onclick = () => {
      if (box.querySelector('#stk-pin').value.length < 4) { box.querySelector('#stk-pin').focus(); return; }
      box.querySelector('.stk').innerHTML = '<h3>Confirming payment</h3><div class="spinner"></div><p class="muted">Waiting for M-Pesa to confirm\u2026</p>';
      setTimeout(() => place(f, t, phone), 1600);
    };
  }
  function place(f, t, phone) {
    const c = UI.cart(); const id = 'SJ-' + SJ.nextId('order');
    const ref = 'S' + Math.random().toString(36).slice(2, 11).toUpperCase();
    let cust = SJ.db.customers.find((x) => String(x.phone || '').replace(/\s/g, '') === phone);
    if (!cust) { cust = { id: 'C' + (1100 + SJ.db.customers.length), type: 'retail', name: f.get('name'), phone, area: f.get('area') || 'Collection', zone: t.z.id, email: f.get('email'), since: new Date().toISOString() }; SJ.db.customers.push(cust); }
    const lines = c.map((l) => { const it = UI.itemOf(l.id); return { id: l.id, name: it.name + (l.sub ? ' (' + l.sub + ')' : ''), qty: l.qty, unit: it.unit || it.who, price: it.price }; });
    SJ.db.orders.unshift({ id, channel: 'local', customerId: cust.id, customer: f.get('name'), phone, area: f.get('area') || 'Collection, Utawala', address: f.get('address'), zone: t.z.id, lines, subtotal: t.st - t.disc, delivery: t.fee, total: t.total, currency: 'KES', pay: { method: 'M-Pesa', status: 'paid', ref }, slot: { date: f.get('date'), window: f.get('slot') }, stage: 'new', created: new Date().toISOString(), notes: f.get('notes') });
    const subL = c.find((l) => l.sub);
    if (subL) { const s = subL.subCfg; SJ.db.subs.unshift({ id: 'S-' + (300 + SJ.db.subs.length + 1), customerId: cust.id, customer: f.get('name'), box: s.box, freq: s.freq, day: new Date(s.start).getDay(), slot: s.slot, zone: s.zone, status: 'active', skip: [], dislikes: s.dislikes, since: new Date().toISOString() }); }
    SJ.db.cart = []; SJ.save(); UI.renderCart();
    UI.modal('<span class="kicker">Paid \u00b7 M-Pesa ' + ref + '</span><h3>Thank you, ' + E(String(f.get('name')).split(' ')[0]) + '. Order ' + id + ' is in.</h3><p class="muted">We\u2019ll cut it on the morning of ' + SJ.fmtDay(f.get('date')) + ' and deliver ' + E(f.get('slot')) + '. You\u2019ll get an SMS with the driver\u2019s name when it leaves the farm.</p>' + (subL ? '<p><span class="pill sun">Your box subscription is active</span></p>' : '') + '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-primary" href="shop.html">Keep shopping</a><a class="btn btn-ghost" href="../farm-ops/index.html#orders">See it in the back office</a></div>');
    document.dispatchEvent(new CustomEvent('cart:change'));
  }

  UI.mount();
  ({ home, shop, product, boxes, farm, trace, wholesale, export: exportPage, cart: cartPage })[page]?.();
})();
