/* Pentarch Shop — the buyer-facing storefront (phone-first). by Pentarch Systems */
window.SHOPSTORE = function () {
  'use strict';
  const { $, $$, esc, ic, kes, num, date, dshort, time, D } = K;
  const L = SHOPL, S = SHOP;
  K.db.load();
  document.documentElement.dataset.product = 'shop';
  document.documentElement.dataset.theme = localStorage.getItem('pentarch-suite-theme') === 'dark' ? 'dark' : 'light';
  document.body.classList.add('store');
  const d = S.d;
  const CART_KEY = 'pentarch-shop-cart';
  let cart = []; try { cart = JSON.parse(sessionStorage.getItem(CART_KEY) || '[]'); } catch (e) { cart = []; }
  const saveCart = () => { sessionStorage.setItem(CART_KEY, JSON.stringify(cart)); renderBadge(); };
  const src = () => { const m = location.hash.match(/[?&]src=(\w+)/); if (m) sessionStorage.setItem('pentarch-shop-src', m[1]); return sessionStorage.getItem('pentarch-shop-src') || 'direct'; };
  const st = { pick: {}, cat: 'All', co: { phone: '', name: '', zone: 'z2', landmark: '', window: 'Afternoon (12–5pm)', pay: 'mpesa', code: '', consent: false } };
  const app = $('#app');
  app.innerHTML = `<div class="demobar" role="note"><span><b>Demo store</b> · Pentarch Shop by Pentarch Systems · payments and messages are simulated ${K.DEMO}</span><span class="row"><a class="btn xs" href="#/a-home">${ic('store')}Seller back office</a><button class="btn xs" data-a="sreset">${ic('rotate-ccw')}Reset demo</button><button class="iconbtn sm" data-a="theme" aria-label="Toggle dark mode">${ic(K.theme() === 'dark' ? 'sun' : 'moon')}</button></span></div>
  <header class="sf-top"><a href="#/" class="sf-brand" aria-label="Kitambaa Lane home"><b>Kitambaa</b><span>Lane</span></a><nav class="sf-nav" aria-label="Shop"><a href="#/">Shop</a><a href="#/track">Track order</a><a href="#/help">Help</a></nav><a href="#/cart" class="sf-cart" aria-label="Cart">${ic('package')}<span id="cartN">0</span></a></header>
  <main id="sf" class="sf" tabindex="-1"></main>
  <footer class="sf-foot"><div><b>Kitambaa Lane</b><span>${esc(d().settings.address)}</span><span>WhatsApp ${esc(d().settings.whatsapp)} · ${esc(d().settings.email)}</span></div><div><a href="#/help">Delivery & returns</a><a href="#/help/privacy">Privacy</a><a href="#/help/about">About us</a></div><div class="muted small">Shop powered by Pentarch Shop · by Pentarch Systems</div></footer>`;
  const renderBadge = () => { const n = cart.reduce((s, l) => s + l.qty, 0); $('#cartN').textContent = n; };
  K.act.theme = () => { K.setTheme(K.theme() === 'dark' ? 'light' : 'dark'); };
  K.act.sreset = async () => { if (await K.confirm('Reset demo data?', 'Products, orders and settings go back to the sample shop.', 'Reset', true)) { K.db.reset(); cart = []; saveCart(); go('#/'); K.toast('Demo data reset'); } };
  const go = (h) => { if (location.hash === h) render(); else location.hash = h; };

  /* ---------- pieces ---------- */
  const price = (p, size) => { const now = S.priceOf(p, size); const was = L.wasPrice(p.priceHistory, now, Date.now()); return `<span class="pr">${kes(now)}</span>${was ? ` <s class="was" aria-label="Was ${kes(was)}">${kes(was)}</s>` : ''}`; };
  const stockOf = (p) => d().variants.filter((v) => v.pid === p.id).reduce((s, v) => s + S.avail(v), 0);
  const card = (p) => { const left = stockOf(p); return `<a class="pcard" href="#/p/${p.id}">${S.art(p, p.colours[0][0])}<div class="pc-b"><b>${esc(p.name)}</b><span>${price(p, p.sizes[0])}</span><small>${p.madeToOrder ? 'Made to order · ' + p.leadDays + ' days' : left ? (p.colours.length > 1 ? p.colours.length + ' colours' : p.colours[0][0]) : 'Sold out'}</small></div>${(p.tags || []).includes('new') ? '<i class="tag-new">New drop</i>' : ''}</a>`; };
  const trust = () => `<section class="trust" aria-label="Why buy here"><div>${ic('shield-check')}<span><b>Pay to our business till</b>The M-Pesa prompt shows <i>${esc(d().settings.legal)}</i>. Never pay a personal number.</span></div><div>${ic('package')}<span><b>Delivery shown before you pay</b>Nairobi riders, pickup points and courier offices countrywide.</span></div><div>${ic('rotate-ccw')}<span><b>${d().settings.returnDays}-day returns</b>Unworn with tags. Exchanges for size are free.</span></div></section>`;

  /* ---------- pages ---------- */
  const home = () => {
    const cats = ['All', ...new Set(d().products.filter((p) => p.active).map((p) => p.cat))];
    const list = d().products.filter((p) => p.active && (st.cat === 'All' || p.cat === st.cat));
    return `<section class="sf-hero"><div><p class="eyebrow">Made in Nairobi · sizes S to 3XL</p><h1>Easy pieces for long days and good evenings.</h1><p>Order here, pay by M-Pesa, and track your parcel. Or message us on WhatsApp.</p><div class="row"><a class="btn pri" href="#sf-grid" data-a="toGrid">Shop the collection</a><a class="btn" href="${S.shopWa('Hello Kitambaa Lane, I have a question about an item.')}" target="_blank" rel="noopener">${ic('message-circle')}WhatsApp us</a></div></div></section>
      ${src() === 'ig' || src() === 'tt' ? `<div class="note sf-note">${ic('info')}<div>Opened from ${src() === 'ig' ? 'Instagram' : 'TikTok'}? You can pay right here — no account or sign-in needed.</div></div>` : ''}
      <div class="chips sf-cats" role="tablist" aria-label="Categories">${cats.map((c) => `<button class="chip ${st.cat === c ? 'on' : ''}" data-a="cat" data-v="${esc(c)}" role="tab" aria-selected="${st.cat === c}">${esc(c)}</button>`).join('')}</div>
      <section id="sf-grid" class="pgrid">${list.map(card).join('')}</section>${trust()}`;
  };
  K.act.cat = (el) => { st.cat = el.dataset.v; render(); };
  K.act.toGrid = () => { const g = $('#sf-grid'); g && g.scrollIntoView({ behavior: 'smooth' }); };

  const sizeChart = (p) => {
    if (p.beauty || p.cat === 'Accessories') return '';
    if (p.sizes[0] === 'Free size') return `<p class="muted small">Free size: bust up to 130 cm, length 140 cm.</p>`;
    const rows = [['S', '8–10', 86, 70, 94], ['M', '12', 92, 76, 100], ['L', '14', 98, 82, 106], ['XL', '16', 104, 88, 112], ['2XL', '18', 112, 96, 120], ['3XL', '20–22', 120, 104, 128]].filter((r) => p.sizes.includes(r[0]));
    return `<details class="schart"><summary>${ic('list')}Size chart (body measurements, cm)</summary><table class="tbl"><caption class="sr">Size chart for ${esc(p.name)}</caption><thead><tr><th>Size</th><th>UK</th><th class="r">Bust</th><th class="r">Waist</th><th class="r">Hip</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="r">${r[2]}</td><td class="r">${r[3]}</td><td class="r">${r[4]}</td></tr>`).join('')}</tbody></table><p class="muted small">How to measure: bust at the fullest point, waist at the narrowest, hip at the widest. Between sizes? Pick by your hip measurement for dresses and trousers.</p></details>`;
  };
  const product = (id) => {
    const p = S.P(id); if (!p) return `<div class="empty"><b>That item is no longer listed</b><a href="#/">Back to the shop</a></div>`;
    const pk = (st.pick[id] = st.pick[id] || { colour: (location.hash.match(/v=(v\d+)/) && S.V(location.hash.match(/v=(v\d+)/)[1]) || {}).colour || p.colours[0][0], size: (location.hash.match(/v=(v\d+)/) && S.V(location.hash.match(/v=(v\d+)/)[1]) || {}).size || (p.sizes.length === 1 ? p.sizes[0] : ''), view: 0, qty: 1 });
    const vs = d().variants.filter((v) => v.pid === p.id && v.colour === pk.colour);
    const v = vs.find((x) => x.size === pk.size); const av = v ? S.avail(v) : 0;
    const z = S.Z(st.co.zone) || S.Z('z2'); const w = L.deliveryWindow(z, Date.now());
    const shareLink = `${location.origin + location.pathname}#/p/${p.id}${v ? '?v=' + v.id + '&' : '?'}src=wa`;
    const msg = `Hello Kitambaa Lane, I'd like to order: ${p.name}, ${pk.colour}${pk.size ? ', size ' + pk.size : ''}, qty ${pk.qty}. ${shareLink}`;
    return `<nav class="crumb"><a href="#/">Shop</a> / ${esc(p.cat)}</nav><div class="pdp">
      <div class="gallery"><div class="gmain">${S.art(p, pk.colour, pk.view, pk.size)}</div><div class="gthumbs" role="group" aria-label="Pictures">${[0, 1, 2, 3].map((i) => `<button class="${pk.view === i ? 'on' : ''}" data-a="view" data-id="${p.id}" data-v="${i}" aria-label="${['Front', 'Back', 'Fabric close-up', 'Styled'][i]}">${S.art(p, pk.colour, i, pk.size)}</button>`).join('')}</div></div>
      <div class="pinfo"><h1>${esc(p.name)}</h1><div class="pprice">${price(p, pk.size || p.sizes[0])}</div>
        <div class="opt"><span class="lab">Colour: <b>${esc(pk.colour)}</b></span><div class="swatches">${p.colours.map(([c, hex]) => `<button class="sw ${pk.colour === c ? 'on' : ''}" data-a="pickC" data-id="${p.id}" data-v="${esc(c)}" aria-pressed="${pk.colour === c}"><i style="background:${hex}"></i>${esc(c)}</button>`).join('')}</div></div>
        <div class="opt"><span class="lab">${p.beauty ? 'Size' : 'Size'}${pk.size ? ': <b>' + esc(pk.size) + '</b>' : ' — choose one'}</span><div class="sizes">${p.sizes.map((s) => { const vv = vs.find((x) => x.size === s); const a = vv ? S.avail(vv) : 0; const out = !p.madeToOrder && !a; return `<button class="sz ${pk.size === s ? 'on' : ''} ${out ? 'out' : ''}" data-a="pickS" data-id="${p.id}" data-v="${esc(s)}" aria-pressed="${pk.size === s}" ${out ? 'aria-label="' + esc(s) + ' sold out"' : ''}>${esc(s)}${p.sizes.length > 1 && !p.beauty && p.sizes[0] !== 'Free size' && s !== 'One size' ? `<small>UK ${({ S: '8–10', M: '12', L: '14', XL: '16', '2XL': '18', '3XL': '20–22' })[s] || ''}</small>` : ''}</button>`; }).join('')}</div>${sizeChart(p)}</div>
        <p class="stockline">${!pk.size ? '<span class="muted">Choose a size to see stock</span>' : p.madeToOrder ? `${ic('clock')} Made to order — ready in ${p.leadDays} working days. 50% deposit now, balance before dispatch.` : av ? (av <= 3 ? `${ic('triangle-alert')} Only ${av} left in ${esc(pk.size)}` : `${ic('circle-check')} In stock`) : `${ic('circle-x')} Sold out in ${esc(pk.size)}`}</p>
        <div class="buy">${pk.size && !p.madeToOrder && !av ? `<button class="btn" data-a="notify" data-id="${p.id}">${ic('bell')}Tell me when it’s back</button>` : `<div class="qty" role="group" aria-label="Quantity"><button class="iconbtn" data-a="q" data-id="${p.id}" data-v="-1" aria-label="Less">−</button><span>${pk.qty}</span><button class="iconbtn" data-a="q" data-id="${p.id}" data-v="1" aria-label="More">+</button></div><button class="btn pri grow" data-a="add" data-id="${p.id}" ${pk.size ? '' : 'disabled'}>${ic('plus')}Add to cart</button>`}</div>
        <div class="row wrap"><a class="btn sm" href="${S.shopWa(msg)}" target="_blank" rel="noopener">${ic('message-circle')}Order on WhatsApp</a><button class="btn sm" data-a="share" data-link="${esc(shareLink)}">${ic('share-2')}Copy link</button></div>
        <div class="deliv">${ic('package')}<div>Delivery to <select class="sel sm" data-ch="zoneP" aria-label="Delivery area">${d().zones.map((x) => `<option value="${x.id}" ${x.id === z.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><span>${z.fee ? kes(z.fee) : 'Free'}${z.freeOver ? ` · free over ${kes(z.freeOver)}` : ''} · ${w.sameDay ? 'today if you order before ' + z.cutoff : 'arrives ' + dshort(w.from) + (w.to !== w.from ? '–' + dshort(w.to) : '')}${z.cod ? ' · pay on delivery available' : ''}</span></div></div>
        <dl class="pdl"><dt>Fit</dt><dd>${esc(p.fit)}</dd><dt>${p.beauty ? 'Ingredients' : 'Fabric'}</dt><dd>${esc(p.material)}</dd>${p.care ? `<dt>Care</dt><dd>${esc(p.care)}</dd>` : ''}${p.beauty ? `<dt>Batch</dt><dd>${esc(p.batch)} · best before ${date(p.bestBefore)}</dd>` : ''}<dt>About</dt><dd>${esc(p.desc)}</dd><dt>Returns</dt><dd>${p.beauty ? 'Opened beauty products can’t be returned unless faulty.' : d().settings.returnDays + ' days, unworn with tags. Size exchanges are free.'}</dd></dl>
      </div></div>`;
  };
  K.act.view = (el) => { st.pick[el.dataset.id].view = +el.dataset.v; render(true); };
  K.act.pickC = (el) => { const pk = st.pick[el.dataset.id]; pk.colour = el.dataset.v; render(true); };
  K.act.pickS = (el) => { const pk = st.pick[el.dataset.id]; pk.size = el.dataset.v; pk.qty = 1; render(true); };
  K.act.q = (el) => { const pk = st.pick[el.dataset.id]; const p = S.P(el.dataset.id); const v = d().variants.find((x) => x.pid === p.id && x.colour === pk.colour && x.size === pk.size); const max = p.madeToOrder ? 5 : v ? S.avail(v) : 1; pk.qty = Math.max(1, Math.min(max || 1, pk.qty + +el.dataset.v)); render(true); };
  K.act.zoneP = (el) => { st.co.zone = el.value; render(true); };
  K.act.share = (el) => { const t = el.dataset.link; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => K.toast('Link copied — paste it in WhatsApp, Instagram or TikTok'), () => K.toast('Copy this link: ' + esc(t), 'info', 6000)); };
  K.act.add = (el) => {
    const p = S.P(el.dataset.id), pk = st.pick[p.id]; if (!pk.size) return K.toast('Choose a size first', 'warn');
    const v = d().variants.find((x) => x.pid === p.id && x.colour === pk.colour && x.size === pk.size);
    const inCart = cart.filter((l) => l.vid === v.id).reduce((s, l) => s + l.qty, 0);
    if (!p.madeToOrder && inCart + pk.qty > S.avail(v)) return K.toast(`Only ${S.avail(v)} available in ${esc(pk.size)}`, 'warn');
    const ex = cart.find((l) => l.vid === v.id); if (ex) ex.qty += pk.qty; else cart.push({ vid: v.id, pid: p.id, name: p.name, colour: pk.colour, size: pk.size, sku: v.sku, price: S.priceOf(p, pk.size), qty: pk.qty });
    saveCart(); K.toast(`Added: ${esc(p.name)} (${esc(pk.colour)}, ${esc(pk.size)}) · <a href="#/cart">View cart</a>`);
  };
  K.act.notify = (el) => {
    const p = S.P(el.dataset.id), pk = st.pick[p.id];
    K.modal({ title: 'Tell me when it’s back', size: 'narrow', body: `<p class="muted" style="margin-top:0">${esc(p.name)} · ${esc(pk.colour)} · ${esc(pk.size)}</p>${K.fields([{ k: 'phone', label: 'Phone number', type: 'tel', req: true, ph: '07XX XXX XXX', hint: 'We send one SMS when it’s back. Reply STOP to cancel.' }, { k: 'ok', type: 'check', label: 'Yes, send me one restock message for this item', full: true }])}`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn pri" data-ok>Notify me</button>`,
      onMount: (m, close) => { m.querySelector('[data-ok]').onclick = () => { const f = K.read(m); if (!L.validPhone(f.phone)) return K.toast('Enter a Kenyan mobile number, e.g. 0712 345 678', 'bad'); if (!f.ok) return K.toast('Tick the box so we may message you', 'warn'); const v = d().variants.find((x) => x.pid === p.id && x.colour === pk.colour && x.size === pk.size); (d().restock = d().restock || []).push({ id: K.uid('n'), t: Date.now(), vid: v.id, phone: L.normPhone(f.phone), consent: true }); S.save(); close(); K.toast('Done — we’ll text you once when it’s back'); }; } });
  };

  const cartPage = () => {
    if (!cart.length) return `<div class="empty sf-empty"><b>Your cart is empty</b><a class="btn pri" href="#/">Browse the shop</a></div>`;
    const t = L.totals(cart, 0, 0);
    const pidCounts = cart.reduce((m, l) => ((m[l.pid] = (m[l.pid] || new Set()).add(l.size)), m), {});
    const twoSizes = Object.entries(pidCounts).filter(([, s]) => s.size > 1).map(([pid]) => S.P(pid));
    return `<h1 class="sf-h">Your cart</h1><div class="cartwrap"><ul class="cartlist">${cart.map((l, i) => { const p = S.P(l.pid); return `<li>${S.art(p, l.colour, 0, l.size)}<div><b>${esc(l.name)}</b><span class="muted">${esc(l.colour)} · ${esc(l.size)}</span><span>${kes(l.price)}</span><div class="row"><div class="qty sm"><button class="iconbtn" data-a="cq" data-i="${i}" data-v="-1" aria-label="Less">−</button><span>${l.qty}</span><button class="iconbtn" data-a="cq" data-i="${i}" data-v="1" aria-label="More">+</button></div><button class="btn xs ghost" data-a="crm" data-i="${i}">${ic('trash-2')}Remove</button></div></div></li>`; }).join('')}</ul>
      <aside class="sumbox">${twoSizes.length ? `<div class="note">${ic('info')}<div>Choosing between sizes for ${esc(twoSizes[0].name)}? <a href="#/p/${twoSizes[0].id}">See the size chart</a> — exchanges for size are free.</div></div>` : ''}<div class="srow"><span>Items</span><b>${kes(t.subtotal)}</b></div><div class="srow muted"><span>Delivery</span><span>from ${kes(150)} — chosen at checkout</span></div><a class="btn pri block" href="#/checkout">Checkout · ${kes(t.subtotal)}</a><a class="btn block ghost" href="#/">Keep shopping</a></aside></div>`;
  };
  K.act.cq = (el) => { const l = cart[+el.dataset.i]; const v = S.V(l.vid); const p = S.P(l.pid); const max = p.madeToOrder ? 5 : S.avail(v); l.qty = Math.max(1, Math.min(max, l.qty + +el.dataset.v)); saveCart(); render(true); };
  K.act.crm = (el) => { cart.splice(+el.dataset.i, 1); saveCart(); render(true); };

  /* ---------- checkout ---------- */
  const quote = () => {
    const co = st.co, z = S.Z(co.zone); const t0 = L.totals(cart, 0, 0);
    let disc = { ok: false, amount: 0, freeShip: false };
    const cobj = co.code ? S.codeObj(co.code) : null;
    if (co.code) disc = cobj ? L.checkCode(cobj, { subtotal: t0.subtotal, phone: co.phone, now: Date.now(), usesByPhone: S.usesByPhone(cobj.code, co.phone) }) : { ok: false, reason: 'We don’t recognise that code' };
    const discount = disc.ok ? disc.amount : 0;
    const fee = L.deliveryFee(z, t0.subtotal - discount, disc.ok && disc.freeShip);
    const t = L.totals(cart, discount, fee);
    const cust = co.phone && L.validPhone(co.phone) ? S.custByPhone(co.phone) : null;
    const cod = L.codCheck(z, t.total, cust, d().settings);
    const mto = cart.some((l) => S.P(l.pid).madeToOrder);
    const deposit = mto ? Math.round(t.total * 0.5) : 0;
    return { z, t, disc, cobj, cod, mto, deposit, w: L.deliveryWindow(z, Date.now()) };
  };
  const checkout = () => {
    if (!cart.length) return cartPage();
    const co = st.co, q = quote(), z = q.z;
    if (co.pay === 'cod' && (!q.cod.ok || q.mto)) co.pay = 'mpesa';
    const groups = K.groupBy(d().zones, (x) => x.area);
    const payNow = co.pay === 'cod' ? q.cod.commitment : q.mto ? q.deposit : q.t.total;
    return `<h1 class="sf-h">Checkout</h1><form class="cowrap" id="co" onsubmit="return false" novalidate>
      <section class="coform"><h2>1. Your details</h2>
        <label class="field"><span>Phone number <b class="bad">*</b></span><input class="in" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(co.phone)}" placeholder="07XX XXX XXX" data-in="coIn" required><small>For the M-Pesa prompt and delivery updates. Spaces are fine.</small></label>
        <label class="field"><span>Full name <b class="bad">*</b></span><input class="in" name="name" autocomplete="name" value="${esc(co.name)}" data-in="coIn" required></label>
        <h2>2. Delivery</h2>
        <label class="field"><span>Where should we deliver? <b class="bad">*</b></span><select class="sel" name="zone" data-ch="coZone">${Object.entries(groups).map(([g, zs]) => `<optgroup label="${esc(g)}">${zs.map((x) => `<option value="${x.id}" ${x.id === co.zone ? 'selected' : ''}>${esc(x.name)} — ${x.fee ? kes(x.fee) : 'free'}</option>`).join('')}</optgroup>`).join('')}</select><small>${z.kind === 'rider' ? 'Rider delivery to your door' : z.kind === 'pickup' ? 'Collect at a pickup point with the code we SMS you' : z.kind === 'collect' ? 'Collect from our studio — bring your order number' : 'Sent by courier to the town office; collect with your ID and the waybill number'} · ${q.w.sameDay ? 'today if ordered before ' + z.cutoff : dshort(q.w.from) + (q.w.to !== q.w.from ? '–' + dshort(q.w.to) : '')}${z.sunday === false ? ' · no Sunday dispatch' : ''}</small></label>
        ${z.kind === 'collect' ? '' : `<label class="field"><span>${z.kind === 'rider' ? 'Estate, street and landmark' : 'Town and preferred office / pickup agent'} <b class="bad">*</b></span><textarea class="in" name="landmark" rows="2" autocomplete="street-address" placeholder="${z.kind === 'rider' ? 'e.g. Muthithi Road, Green Court flats, gate B — opposite the Total station' : 'e.g. Nakuru town office'}" data-in="coIn">${esc(co.landmark)}</textarea></label>`}
        ${z.kind === 'rider' ? `<div class="field"><span>Delivery time</span><div class="seg" role="group" aria-label="Delivery time">${['Morning (9am–12)', 'Afternoon (12–5pm)', 'Evening (5–8pm)'].map((x) => `<button type="button" class="${co.window === x ? 'on' : ''}" data-a="coWin" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>` : ''}
        <h2>3. Payment</h2>
        <div class="paylist" role="radiogroup" aria-label="Payment method">
          <label class="payopt ${co.pay === 'mpesa' ? 'on' : ''}"><input type="radio" name="pay" value="mpesa" data-ch="coPay" ${co.pay === 'mpesa' ? 'checked' : ''}><b>M-Pesa</b><span>We send a prompt to your phone — enter your PIN to pay.</span></label>
          <label class="payopt ${co.pay === 'airtel' ? 'on' : ''}"><input type="radio" name="pay" value="airtel" data-ch="coPay" ${co.pay === 'airtel' ? 'checked' : ''}><b>Airtel Money ${K.DEMO}</b><span>Prompt to your Airtel line.</span></label>
          <label class="payopt ${co.pay === 'cod' ? 'on' : ''} ${q.cod.ok && !q.mto ? '' : 'dis'}"><input type="radio" name="pay" value="cod" data-ch="coPay" ${co.pay === 'cod' ? 'checked' : ''} ${q.cod.ok && !q.mto ? '' : 'disabled'}><b>Pay on delivery</b><span>${q.mto ? 'Not for made-to-order items.' : q.cod.ok ? (q.cod.commitment ? esc(q.cod.reason) : 'Cash or M-Pesa to the rider. We call to confirm before dispatch.') : esc(q.cod.reason)}</span></label></div>
        <div class="field"><span>Discount code</span><div class="row"><input class="in" name="code" value="${esc(co.code)}" placeholder="e.g. KARIBU10" aria-label="Discount code" autocapitalize="characters"><button type="button" class="btn" data-a="coCode">Apply</button></div>${co.code ? `<small class="${q.disc.ok ? 'ok' : 'bad'}">${q.disc.ok ? (q.disc.freeShip ? 'Free delivery applied' : kes(q.disc.amount) + ' off applied') : esc(q.disc.reason)}${co.code ? ' · <button type="button" class="linkbtn" data-a="coCodeX">remove</button>' : ''}</small>` : '<small>One code per order.</small>'}</div>
        <label class="chk"><input type="checkbox" name="consent" data-ch="coConsent" ${co.consent ? 'checked' : ''}> Send me new drops and offers by SMS (optional — not needed to buy; reply STOP any time)</label>
      </section>
      <aside class="sumbox" aria-label="Order summary"><h2>Review your order</h2>
        <ul class="mini">${cart.map((l) => `<li><span>${l.qty} × ${esc(l.name)} <small>${esc(l.colour)}, ${esc(l.size)}</small></span><b>${kes(l.price * l.qty)}</b></li>`).join('')}</ul><a href="#/cart" class="small">Edit items</a>
        <div class="srow"><span>Items</span><span>${kes(q.t.subtotal)}</span></div>${q.t.discount ? `<div class="srow ok"><span>Discount (${esc(q.cobj.code)})</span><span>− ${kes(q.t.discount)}</span></div>` : ''}
        <div class="srow"><span>Delivery · ${esc(z.name.split('(')[0])}</span><span>${q.t.delivery ? kes(q.t.delivery) : 'Free'}</span></div>
        <div class="srow total"><span>Total</span><b>${kes(q.t.total)}</b></div>
        ${q.mto ? `<div class="srow"><span>Deposit now (50%)</span><b>${kes(q.deposit)}</b></div><div class="srow muted"><span>Balance before dispatch</span><span>${kes(q.t.total - q.deposit)}</span></div>` : ''}
        ${co.pay === 'cod' ? `<div class="srow"><span>${q.cod.commitment ? 'Pay now (commitment)' : 'Pay now'}</span><b>${kes(q.cod.commitment)}</b></div><div class="srow muted"><span>On delivery</span><span>${kes(q.t.total - q.cod.commitment)}</span></div>` : ''}
        <p class="small muted">Returns: ${d().settings.returnDays} days, unworn with tags; opened beauty items only if faulty. Your order confirmation is sent by SMS and can be printed.</p>
        <button type="button" class="btn pri block lg" data-a="pay">${co.pay === 'cod' && !q.cod.commitment ? 'Place order · pay on delivery' : 'Pay ' + kes(payNow) + ' with ' + (co.pay === 'airtel' ? 'Airtel Money' : 'M-Pesa')}</button>
        <a class="small block-c" href="${S.shopWa('Hello, I need help with checkout.')}" target="_blank" rel="noopener">${ic('message-circle')}Need help? WhatsApp us</a></aside></form>`;
  };
  const readCo = () => { const f = $('#co'); if (!f) return; ['phone', 'name', 'landmark'].forEach((k) => { const el = f.querySelector(`[name=${k}]`); if (el) st.co[k] = el.value; }); const c = f.querySelector('[name=code]'); if (c) st.co.codeDraft = c.value; };
  // capture an abandoned cart as soon as a valid phone is typed
  const capture = K.debounce(() => { const co = st.co; if (!L.validPhone(co.phone) || !cart.length) return; const ph = L.normPhone(co.phone); let k = d().carts.find((x) => L.normPhone(x.phone) === ph && !x.recovered); const c = S.custByPhone(ph); if (!k) { k = { id: K.uid('k'), t: Date.now(), phone: ph, name: co.name, cust: c ? c.id : '', lines: [], reminders: [], recovered: '', consent: co.consent }; d().carts.unshift(k); } k.lines = cart.map((l) => Object.assign({}, l)); k.name = co.name || k.name; k.consent = co.consent; k.t = Date.now(); S.save(); }, 600);
  K.act.coIn = () => { readCo(); capture(); };
  K.act.coZone = (el) => { readCo(); st.co.zone = el.value; render(true); };
  K.act.coPay = (el) => { readCo(); st.co.pay = el.value; render(true); };
  K.act.coWin = (el) => { readCo(); st.co.window = el.dataset.v; render(true); };
  K.act.coConsent = (el) => { readCo(); st.co.consent = el.checked; capture(); };
  K.act.coCode = () => { readCo(); st.co.code = (st.co.codeDraft || '').trim().toUpperCase(); render(true); };
  K.act.coCodeX = () => { readCo(); st.co.code = ''; render(true); };
  K.act.pay = () => {
    readCo(); const co = st.co; const q = quote(); const z = q.z;
    const f = $('#co'); $$('.in', f).forEach((e) => (e.style.borderColor = ''));
    const bad = (n, m) => { const el = f.querySelector(`[name=${n}]`); if (el) { el.style.borderColor = 'var(--bad)'; el.focus(); } K.toast(m, 'bad'); return false; };
    if (!L.validPhone(co.phone)) return bad('phone', 'Enter a Kenyan mobile number, e.g. 0712 345 678');
    if (!co.name.trim()) return bad('name', 'Enter your name');
    if (z.kind !== 'collect' && !co.landmark.trim()) return bad('landmark', 'Tell us where to deliver — estate, street or a landmark');
    if (co.code && !q.disc.ok) return K.toast('Remove or fix the discount code first', 'bad');
    // stock re-check and reservation
    S.cleanRes();
    for (const l of cart) { const p = S.P(l.pid); if (p.madeToOrder) continue; const v = S.V(l.vid); if (S.avail(v) < l.qty) return K.toast(`${esc(l.name)} (${esc(l.size)}) just sold out — only ${S.avail(v)} left. Update your cart.`, 'bad', 6000); }
    const resKey = K.uid('r'); cart.forEach((l) => { if (!S.P(l.pid).madeToOrder) d().reservations.push({ key: resKey, vid: l.vid, qty: l.qty, until: Date.now() + L.RESERVE_MIN * 6e4 }); }); S.save();
    const base = { phone: L.normPhone(co.phone), name: co.name.trim(), zone: z.id, landmark: co.landmark.trim(), window: z.kind === 'rider' ? co.window : '', code: q.disc.ok ? q.cobj.code : null, discount: q.t.discount, deliveryFee: q.t.delivery, source: src(), consent: co.consent, resKey };
    const finish = (extra) => { const o = S.placeOrder(cart, Object.assign(base, extra)); cart = []; saveCart(); st.co.code = ''; K.notify('KITAMBAA', `Thank you ${o.name.split(' ')[0]}! Order ${o.no} received. Total ${kes(o.total)}. Track: ${location.pathname}#/order/${o.no}`, 'SMS'); go('#/order/' + o.no + '?new=1'); };
    if (co.pay === 'cod' && !q.cod.commitment) return finish({ pay: 'cod', payStatus: 'pending' });
    const amount = co.pay === 'cod' ? q.cod.commitment : q.mto ? q.deposit : q.t.total;
    stk(amount, base.phone, co.pay === 'airtel' ? 'airtel' : 'mpesa', base, (rc) => finish(co.pay === 'cod' ? { pay: 'cod', payStatus: 'pending', commitment: amount, receipt: rc } : q.mto ? { pay: co.pay, payStatus: 'deposit-paid', deposit: amount, receipt: rc } : { pay: co.pay, payStatus: 'paid', receipt: rc }));
  };
  // simulated STK push: progressive status, outcome picker, resend after 30 s, paybill fallback
  const OUT = { ok: ['0', 'Paid'], 1032: ['1032', 'You cancelled the prompt.'], 1: ['1', 'Not enough balance on that line.'], 1037: ['1037', 'We couldn’t reach your phone — check it is on and has network.'], 1019: ['1019', 'The prompt expired before a PIN was entered.'], 1001: ['1001', 'Another payment request is open on your phone — finish or cancel it, then resend.'] };
  const stk = (amount, ph, net, base, done) => {
    let sent = Date.now(), timer;
    const ref = base.resKey.slice(-6).toUpperCase();
    const m = K.modal({ title: (net === 'airtel' ? 'Airtel Money' : 'M-Pesa') + ' payment', size: 'narrow', body: `<div class="stk"><div class="stk-st" id="stkSt" aria-live="polite"><span class="pp-spin"></span><b>Sending a payment prompt to ${esc(K.phone(ph))}…</b></div>
      <div class="stk-box"><span>Pay</span><b>${kes(amount)}</b><span>to <b>${esc(d().settings.legal)}</b> (${net === 'airtel' ? 'Airtel merchant' : 'till ' + esc(d().settings.till)})</span></div>
      <fieldset class="stk-sim"><legend>Demo: what happens on the buyer’s phone ${K.DEMO}</legend><div class="row wrap">${[['ok', 'Enter PIN'], ['1032', 'Cancel'], ['1', 'Low balance'], ['1037', 'Phone off'], ['1019', 'Let it expire'], ['1001', 'Another request open']].map(([k, l]) => `<button class="btn xs ${k === 'ok' ? 'pri' : ''}" data-o="${k}">${l}</button>`).join('')}</div></fieldset>
      <div id="stkAlt" hidden><p class="small"><b>Or pay by Paybill:</b> business number ${esc(d().settings.paybill)}, account <b class="mono">${ref}</b>, amount ${kes(amount)}. We confirm your order once the payment shows on our statement.</p></div></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn" id="stkRe" disabled>Resend prompt (30)</button>`,
      onClose: () => clearInterval(timer),
      onMount: (mm, close) => {
        const st = $('#stkSt', mm), re = $('#stkRe', mm);
        const showWait = () => { st.innerHTML = `<span class="pp-spin"></span><div><b>Check your phone and enter your ${net === 'airtel' ? 'Airtel Money' : 'M-Pesa'} PIN.</b><small>Your items are held for 15 minutes.</small></div>`; };
        setTimeout(showWait, 900);
        timer = setInterval(() => { const s = 30 - Math.floor((Date.now() - sent) / 1000); if (s > 0) { re.textContent = `Resend prompt (${s})`; re.disabled = true; if (s === 18) st.innerHTML = `<span class="pp-spin"></span><div><b>Taking longer than usual…</b><small>Make sure your phone is unlocked. You can resend in a moment.</small></div>`; } else { re.textContent = 'Resend prompt'; re.disabled = false; } }, 500);
        re.onclick = () => { sent = Date.now(); showWait(); K.toast('A new prompt was sent'); };
        mm.addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b) return; const k = b.dataset.o;
          if (k === 'ok') { const rc = S.receiptNo(net === 'airtel' ? 'TA' : 'TK'); st.innerHTML = `${ic('circle-check', 'ok')}<div><b>Payment received</b><small>Receipt ${rc}</small></div>`; setTimeout(() => { close(); done(rc); }, 700); return; }
          const [code, txt] = OUT[k]; st.innerHTML = `${ic('circle-x', 'bad')}<div><b>Not paid</b><small>${esc(txt)} <span class="mono">(${code})</span></small></div>`; $('#stkAlt', mm).hidden = false; if (k === '1001' || k === '1019' || k === '1037') { re.disabled = false; re.textContent = 'Resend prompt'; } });
      } });
    return m;
  };

  /* ---------- order confirmation & tracking ---------- */
  const steps = (o) => { const z = S.Z(o.zone); const list = S.STEPS[z.kind]; const idx = o.fulfil === 'new' ? -1 : list.indexOf(o.fulfil); return `<ol class="track">${list.map((s, i) => { const lab = z.kind === 'collect' && S.LABEL_COLLECT[s] ? S.LABEL_COLLECT[s] : s === 'delivered' && z.kind === 'pickup' ? 'Collected' : S.LABEL[s]; const ev = o.events.find((e) => e.s.startsWith(S.LABEL[s]) || e.s.startsWith(lab)); return `<li class="${i <= idx ? 'done' : i === idx + 1 && o.fulfil !== 'cancelled' ? 'next' : ''}"><i></i><b>${esc(lab)}</b>${ev ? `<small>${K.when(ev.t)}</small>` : ''}</li>`; }).join('')}</ol>`; };
  const orderPage = (no) => {
    const o = S.O(no); if (!o) return `<div class="empty sf-empty"><b>We can’t find order ${esc(no)}</b><a class="btn" href="#/track">Look up an order</a></div>`;
    const z = S.Z(o.zone), fresh = /new=1/.test(location.hash);
    const rt = L.canReturn(o, Date.now(), S.nonReturnable);
    return `${fresh ? `<div class="okbanner">${ic('circle-check')}<div><b>Thank you — order ${esc(o.no)} is in.</b><span>We’ve sent the details by SMS to ${esc(K.phone(o.phone))}. ${o.pay === 'cod' ? 'We’ll call to confirm before dispatch.' : ''}</span></div></div>` : ''}
      <h1 class="sf-h">Order ${esc(o.no)}</h1><div class="cowrap"><section class="coform">
      ${o.fulfil === 'cancelled' ? `<div class="note warn">${ic('circle-x')}<div>This order was cancelled${o.refunded ? ' and refunded' : ''}.</div></div>` : steps(o)}
      ${o.fulfil !== 'cancelled' && o.fulfil !== 'delivered' && z.kind !== 'courier' ? `<div class="dcode"><span>Your delivery code</span><b class="mono">${esc(o.deliveryCode)}</b><small>Give this code to the ${z.kind === 'rider' ? 'rider' : 'pickup agent'} only when you have your parcel.</small></div>` : ''}
      ${o.waybill ? `<p>${ic('package')} ${esc(o.courier)} · waybill <b class="mono">${esc(o.waybill)}</b></p>` : ''}
      <h2>Updates</h2><ul class="feed">${o.events.slice().reverse().map((e) => `<li><span class="dot"></span><span class="txt">${esc(e.s)}</span><time>${K.when(e.t)}</time></li>`).join('')}</ul>
      ${o.returnStatus ? `<div class="note">${ic('rotate-ccw')}<div>Return ${esc(o.returnStatus)}${o.returnReq ? ' — ' + esc(o.returnReq.reason) : ''}. We reply within 48 hours.</div></div>` : rt.ok ? `<button class="btn" data-a="retReq" data-no="${o.no}">${ic('rotate-ccw')}Request a return or size exchange</button>` : ''}
      </section><aside class="sumbox"><h2>Summary</h2><ul class="mini">${o.lines.map((l) => `<li><span>${l.qty} × ${esc(l.name)} <small>${esc(l.colour)}, ${esc(l.size)}</small></span><b>${kes(l.price * l.qty)}</b></li>`).join('')}</ul>
      ${o.discount ? `<div class="srow ok"><span>Discount</span><span>− ${kes(o.discount)}</span></div>` : ''}<div class="srow"><span>Delivery</span><span>${o.delivery ? kes(o.delivery) : 'Free'}</span></div><div class="srow total"><span>Total</span><b>${kes(o.total)}</b></div>
      <div class="srow"><span>Payment</span><span>${esc(S.PAY[o.pay])} · ${esc(S.PAYST[o.payStatus] || o.payStatus)}</span></div>${o.receipt && o.receipt !== 'CASH' ? `<div class="srow"><span>Receipt</span><span class="mono">${esc(o.receipt)}</span></div>` : ''}
      <div class="srow"><span>Deliver to</span><span>${esc(z.name.split('(')[0])}${o.landmark ? ' — ' + esc(o.landmark) : ''}</span></div>
      <button class="btn block" data-a="printR" data-no="${o.no}">${ic('printer')}Print receipt</button><a class="btn block ghost" href="${S.shopWa('Hello, I need help with order ' + o.no + '.')}" target="_blank" rel="noopener">${ic('message-circle')}Help with this order</a></aside></div>`;
  };
  K.act.printR = (el) => { const o = S.O(el.dataset.no), s = d().settings; K.print('Receipt ' + o.no, `<h1>${esc(s.legal)}</h1><p>${esc(s.address)} · KRA PIN ${esc(s.pin)} · ${esc(s.regNo)}</p><p><b>Receipt for order ${esc(o.no)}</b> · ${date(o.t)} ${time(o.t)}<br>${esc(o.name)} · ${esc(K.phone(o.phone))}</p><table><thead><tr><th>Item</th><th>SKU</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${o.lines.map((l) => `<tr><td>${esc(l.name)} (${esc(l.colour)}, ${esc(l.size)})</td><td>${esc(l.sku)}</td><td class="r">${l.qty}</td><td class="r">${num(l.price)}</td><td class="r">${num(l.price * l.qty)}</td></tr>`).join('')}${o.discount ? `<tr><td colspan="4">Discount ${esc(o.code || '')}</td><td class="r">−${num(o.discount)}</td></tr>` : ''}<tr><td colspan="4">Delivery</td><td class="r">${num(o.delivery)}</td></tr><tr><td colspan="4"><b>Total (KES)</b></td><td class="r"><b>${num(o.total)}</b></td></tr></tbody></table><p>Payment: ${esc(S.PAY[o.pay])} ${esc(o.receipt || '')} · ${esc(S.PAYST[o.payStatus] || '')}</p><p>${s.taxMode === 'vat' ? 'Prices include VAT at 16% (Standard-rated): KES ' + num(L.vatOf(o.total, 'vat'), 2) : 'Seller not registered for VAT (Turnover Tax).'} eTIMS invoice: issued separately by the seller ${'(demo)'}.</p><p>Returns: ${s.returnDays} days, unworn with tags. Keep this receipt.</p>`); };
  K.act.retReq = (el) => { const o = S.O(el.dataset.no); K.formModal({ title: 'Return or exchange · ' + o.no, fields: [{ k: 'line', label: 'Item', type: 'select', options: o.lines.filter((l) => !S.nonReturnable(l)).map((l) => [l.vid, `${l.name} (${l.colour}, ${l.size})`]), full: true }, { k: 'reason', label: 'Reason', type: 'select', options: ['Too small', 'Too big', 'Not as pictured', 'Faulty', 'Changed my mind'] }, { k: 'want', label: 'You would like', type: 'select', options: [['exchange', 'A different size'], ['refund', 'A refund'], ['credit', 'Store credit']] }, { k: 'note', label: 'Anything else (optional)', type: 'textarea', full: true }], note: 'Unworn items with tags, within ' + d().settings.returnDays + ' days of delivery. We reply within 48 hours with drop-off or pickup details.',
    save: (f) => { o.returnStatus = 'requested'; o.returnReq = { t: Date.now(), reason: f.reason, note: f.note, want: f.want, vid: f.line }; S.event(o, 'Return requested — ' + f.reason); S.save(); K.toast('Return request sent — we’ll reply within 48 hours'); render(true); } }); };
  const track = () => `<h1 class="sf-h">Track an order</h1><form class="coform narrow" onsubmit="return false"><label class="field"><span>Order number</span><input class="in" id="tNo" placeholder="KL-1088" autocapitalize="characters"></label><label class="field"><span>Phone number used</span><input class="in" id="tPh" type="tel" autocomplete="tel" placeholder="07XX XXX XXX"></label><button class="btn pri" data-a="tFind">Find my order</button><p class="small muted">Sample: try any order in the seller back office, e.g. ${esc(d().orders[0].no)} with its phone ending ${esc(String(d().orders[0].phone).slice(-3))}.</p></form>`;
  K.act.tFind = () => { const no = $('#tNo').value.trim().toUpperCase(), ph = $('#tPh').value.trim(); const o = S.O(no.startsWith('KL-') ? no : 'KL-' + no); if (!o) return K.toast('No order with that number', 'bad'); const last3 = ph.replace(/\D/g, '').slice(-3); if (!last3 || String(o.phone).replace(/\D/g, '').slice(-3) !== last3) return K.toast('That phone number doesn’t match the order', 'bad'); go('#/order/' + o.no); };
  const help = (part) => { const s = d().settings; const z = d().zones; return `<h1 class="sf-h">${part === 'privacy' ? 'Privacy' : part === 'about' ? 'About us' : 'Delivery & returns'}</h1><div class="prose">${part === 'privacy' ? `<p>We use your name, phone and delivery details to deliver your order and send order updates. Offers are sent only if you tick the box at checkout, between 07:00 and 19:00, and stop when you reply STOP. We keep abandoned-checkout details for ${s.retention.carts} days and customer details for ${s.retention.customers} months after your last order; sales records are kept as tax law requires. To see or delete your details, WhatsApp ${esc(s.whatsapp)}.</p>` : part === 'about' ? `<p><b>${esc(s.legal)}</b> trading as Kitambaa Lane · ${esc(s.regNo)} · KRA PIN ${esc(s.pin)}.</p><p>${esc(s.address)}. Studio open Mon–Sat, 9am–6pm. WhatsApp ${esc(s.whatsapp)}.</p>` : `<h3>Delivery</h3><table class="tbl"><thead><tr><th>Option</th><th class="r">Fee</th><th>Time</th></tr></thead><tbody>${z.map((x) => `<tr><td>${esc(x.name)}${x.cod ? ' · pay on delivery' : ''}</td><td class="r">${x.fee ? kes(x.fee) : 'Free'}${x.freeOver ? ` <small>(free over ${kes(x.freeOver)})</small>` : ''}</td><td>${x.days[0] === 0 ? 'Same day before ' + x.cutoff : x.days[0] + '–' + x.days[1] + ' days'}</td></tr>`).join('')}</tbody></table><p>Pay on delivery is offered in Nairobi for orders up to ${kes(s.codLimit)}; above that we ask a ${kes(s.commitmentFee)} commitment by M-Pesa. We call to confirm before dispatch. Couriers don’t dispatch on Sundays or public holidays.</p><h3>Returns</h3><p>Return or exchange unworn items with tags within ${s.returnDays} days of delivery — request it from your order page. Size exchanges are free; refunds go back by M-Pesa within 3 working days of us receiving the item. For hygiene, opened beauty products, earrings and lingerie can’t be returned unless faulty. If an order arrives late or not at all you can cancel for a full refund.</p>`}</div>`; };

  /* ---------- router ---------- */
  const render = (keep) => {
    const sy = window.scrollY; const h = location.hash.replace(/^#\/?/, '').split('?')[0]; const [r, a] = h.split('/');
    const v = $('#sf');
    v.innerHTML = r === 'p' ? product(a) : r === 'cart' ? cartPage() : r === 'checkout' ? checkout() : r === 'order' ? orderPage(a) : r === 'track' ? track() : r === 'help' ? help(a) : home();
    $$('.sf-nav a').forEach((x) => x.classList.toggle('on', x.getAttribute('href') === '#/' + (r || '')));
    document.title = ((v.querySelector('h1') || {}).textContent || 'Shop') + ' · Kitambaa Lane';
    window.scrollTo(0, keep === true ? sy : 0);
  };
  window.addEventListener('hashchange', () => { if (!S.isAdmin()) render(); });
  src(); renderBadge(); render();
  setInterval(() => { S.cleanRes(); }, 30000);
};
