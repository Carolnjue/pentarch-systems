/* Site chrome for the Sheejec Ventures storefront and grow pages. Pentarch FarmGate, by Pentarch Systems. */
(function () {
  'use strict';
  const P = {
    phone: '<path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wa: '<path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 8.6c.2-.5.5-.6.9-.6h.5c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .5-.1.6l-.5.6c.6 1.1 1.4 1.9 2.5 2.5l.6-.5c.2-.2.4-.2.6-.1l1.5.6c.3.1.4.3.4.5v.5c0 .4-.2.7-.6.9-.5.3-1.4.4-2.6-.1a8 8 0 0 1-4.1-4c-.5-1.3-.4-2.3-.2-2.8z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    cart: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    drop: '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/>',
    truck: '<path d="M2 6h11v10H2zM13 9h4l3 3.5V16h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    plane: '<path d="M10.5 13.5 3 11l1.5-1.5 8 1L17 6a2.1 2.1 0 0 1 3 3l-4.5 4.5 1 8L15 23l-2.5-7.5L9 19v2.5L7.5 23 6 19l-4-1.5L3.5 16H6z"/>',
    ship: '<path d="M3 17h18l-2 4H5zM5 17V9h14v8M9 9V5h6v4"/><path d="M2 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1"/>',
    snow: '<path d="M12 2v20M4.9 7l14.2 10M19.1 7 4.9 17M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v1M14 20h1M17 17h4v4h-4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    seed: '<path d="M12 21v-8"/><path d="M12 13c0-4 3-7 8-7 0 4-3 7-8 7zM12 13c0-3-2.5-6-7-6 0 3.5 2.5 6 7 6z"/>',
    scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 18M8 16.5 20 6"/>',
    spray: '<path d="M9 9h6v12H9zM10 9V6h4v3M14 6h3M19 3v2M21 5h-2M19 7v-2"/>',
    building: '<path d="M4 21V5l8-2v18M12 8l8 2v11M8 9h.01M8 13h.01M8 17h.01M16 13h.01M16 17h.01M2 21h20"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    therm: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17.5h.01"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4L15 12l-3-3z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    house: '<path d="M3 10.5 12 4l9 6.5V20H3zM9 20v-6h6v6"/>',
    pause: '<path d="M9 5v14M15 5v14"/>', play: '<path d="M7 5l12 7-12 7z"/>',
  };
  // Tie every visible label to its field (forms are built in several places).
  let lid = 0;
  function linkLabels(root) {
    (root || document).querySelectorAll('.field > label:not([for]), .f > label:not([for])').forEach((l) => {
      const c = l.parentElement.querySelector('input, select, textarea'); if (!c) return;
      if (!c.id) c.id = 'fld-' + (++lid); l.htmlFor = c.id;
    });
  }
  function ico(name, cls) { return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>'; }

  const C = () => SJ.db.config;
  const B = /\/farm-grow\//.test(location.pathname) ? '../farm-shop/' : '';
  const here = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';

  function topbar() {
    const c = C();
    const days = SJ.nextDeliveryDays(1)[0];
    const next = days ? SJ.fmtDay(days.date) : '';
    return '<div class="topbar"><div class="wrap">'
      + '<div class="contacts"><a class="call-pair" href="tel:' + c.phoneIntl + '" aria-label="Call or WhatsApp">' + ico('phone') + ico('wa') + '<span>' + c.phone + '</span></a>'
      + '<a class="email" href="mailto:' + c.email + '">' + ico('mail') + c.email + '</a></div>'
      + '<span class="note">' + ico('truck') + 'Next Nairobi delivery <b>' + next + '</b>, order by noon the day before</span>'
      + '</div></div>';
  }

  function megaShop() {
    const links = SJ.CATS.map((c) => {
      const p = SJ.PRODUCTS.find((x) => x.cat === c.id);
      return '<a class="mega-link" href="' + B + 'shop.html#' + c.id + '"><img src="img/t-' + p.img + '" alt="" width="64" height="64" loading="lazy"><div><b>' + c.name + '</b><span>' + c.blurb + '</span></div></a>';
    }).join('') + '<a class="mega-link" href="' + B + 'boxes.html"><img src="img/t-p-box.webp" alt="" width="64" height="64" loading="lazy"><div><b>Weekly veg boxes</b><span>Three sizes, skip or pause any week</span></div></a>';
    return '<div class="mega"><div class="wrap"><div class="mega-intro"><span class="kicker">This week</span><h4>Harvested to order</h4><p>We cut on the morning of delivery and move everything through the cold room. Every bag carries its batch code.</p><a class="link" href="' + B + 'shop.html">See everything ' + ico('arrow') + '</a></div><div class="mega-links">' + links + '</div></div></div>';
  }
  function megaFarm() {
    const l = [
      [B + 'farm.html', 'sun', 'Solar-powered irrigation', 'How the sun runs our pumps and drip lines'],
      [B + 'farm.html#sprays', 'shield', 'What we spray, and when', 'Our spray log and harvest intervals'],
      [B + 'farm.html#cold', 'snow', 'From field to cold room', 'Pre-cooling within five hours of cutting'],
      [B + 'trace.html', 'qr', 'Trace your batch', 'Type the code on your bag'],
      ['../farm-grow/index.html', 'seed', 'Start a farm like ours', 'Greenhouses, solar drip and trained teams'],
    ];
    return '<div class="mega"><div class="wrap"><div class="mega-intro"><span class="kicker">How we grow</span><h4>Grown green, on purpose</h4><p>No diesel pumps and no guesswork. Water goes to the root, and every spray is logged.</p></div><div class="mega-links">'
      + l.map((x) => '<a class="mega-link" href="' + x[0] + '"><span class="ic">' + ico(x[1]) + '</span><div><b>' + x[2] + '</b><span>' + x[3] + '</span></div></a>').join('') + '</div></div></div>';
  }
  function megaTrade() {
    return '<div class="mega"><div class="wrap"><div class="mega-intro"><span class="kicker">Trade</span><h4>Supply for kitchens, shops and importers</h4><p>Price lists by the kilo, standing orders and invoices on account. Export by air or sea reefer.</p></div><div class="mega-links">'
      + '<a class="mega-link" href="' + B + 'wholesale.html"><img src="img/t-chef.webp" alt="" width="64" height="64" loading="lazy"><div><b>Hotels, restaurants and schools</b><span>6am dock deliveries, 14 or 30-day terms</span></div></a>'
      + '<a class="mega-link" href="' + B + 'wholesale.html#apply"><span class="ic">' + ico('building') + '</span><div><b>Open a trade account</b><span>Approved within one working day</span></div></a>'
      + '<a class="mega-link" href="' + B + 'export.html"><img src="img/t-port.webp" alt="" width="64" height="64" loading="lazy"><div><b>Export orders</b><span>Europe, the Middle East and Asia</span></div></a>'
      + '<a class="mega-link" href="' + B + 'export.html#quote"><span class="ic">' + ico('doc') + '</span><div><b>Get a pro-forma invoice</b><span>FCA, CPT, FOB or CIF in your currency</span></div></a>'
      + '</div></div></div>';
  }

  function megaExport() {
    return '<div class="mega"><div class="wrap"><div class="mega-intro"><span class="kicker">Export</span><h4>For importers in Europe, the Gulf and Asia</h4><p>Prices in your currency, Incoterm-correct pro-formas, and a portal that tracks every shipment to your cold store.</p></div><div class="mega-links">'
      + '<a class="mega-link" href="' + B + 'export.html#quote"><span class="ic">' + ico('doc') + '</span><div><b>Build a pro-forma</b><span>FCA, CPT, FOB or CIF, in EUR, USD, AED or GBP</span></div></a>'
      + '<a class="mega-link" href="' + B + 'buyer.html"><span class="ic">' + ico('pin') + '</span><div><b>Buyer portal</b><span>Milestones, temperature log and documents</span></div></a>'
      + '<a class="mega-link" href="' + B + 'export.html#lanes"><img src="img/t-port.webp" alt="" width="64" height="64" loading="lazy"><div><b>Lanes and transit times</b><span>Air from JKIA, sea reefer from Mombasa</span></div></a>'
      + '<a class="mega-link" href="' + B + 'export.html#compliance"><span class="ic">' + ico('shield') + '</span><div><b>Compliance</b><span>Phyto, spray log, MRL testing, certification status</span></div></a>'
      + '</div></div></div>';
  }

  function header() {
    const cur = (p) => (here === p ? ' aria-current="page"' : '');
    return '<header class="site-header"><div class="wrap">'
      + '<a class="brand" href="' + B + 'index.html" aria-label="Sheejec Ventures home"><span class="brand-word">Sheejec <i>Ventures</i></span></a>'
      + '<nav class="nav" aria-label="Main">'
      + '<div class="item"><a href="' + B + 'shop.html"' + cur('shop') + '>Shop ' + ico('chev', 'chev') + '</a>' + megaShop() + '</div>'
      + '<div class="item"><a href="' + B + 'boxes.html"' + cur('boxes') + '>Veg boxes</a></div>'
      + '<div class="item"><a href="' + B + 'farm.html"' + cur('farm') + '>How we grow ' + ico('chev', 'chev') + '</a>' + megaFarm() + '</div>'
      + '<div class="item"><a href="' + B + 'wholesale.html"' + cur('wholesale') + '>Trade ' + ico('chev', 'chev') + '</a>' + megaTrade() + '</div>'
      + '<div class="item"><a href="' + B + 'export.html"' + cur('export') + '>Export ' + ico('chev', 'chev') + '</a>' + megaExport() + '</div>'
      + '</nav>'
      + '<div class="header-actions">'
      + '<a class="icon-btn" href="' + B + 'trace.html" title="Trace a batch" aria-label="Trace a batch">' + ico('qr') + '</a>'
      + '<button class="icon-btn" data-cart-open aria-label="Open basket">' + ico('cart') + '<span class="cart-count" data-n="0">0</span></button>'
      + '<button class="icon-btn menu-btn" data-menu-open aria-label="Open menu">' + ico('menu') + '</button>'
      + '</div></div></header>';
  }

  function mobileNav() {
    const c = C();
    return '<div class="drawer" id="m-drawer" aria-hidden="true" inert><div class="scrim" data-close></div><div class="panel"><div class="panel-head"><span class="brand-word">Sheejec <i>Ventures</i></span><button class="icon-btn" data-close aria-label="Close menu">' + ico('x') + '</button></div>'
      + '<nav class="m-nav"><details><summary>Shop ' + ico('chev') + '</summary><a href="' + B + 'shop.html">Everything</a>' + SJ.CATS.map((x) => '<a href="' + B + 'shop.html#' + x.id + '">' + x.name + '</a>').join('') + '</details>'
      + '<a href="' + B + 'boxes.html">Veg boxes ' + ico('right') + '</a>'
      + '<details><summary>How we grow ' + ico('chev') + '</summary><a href="' + B + 'farm.html">Solar-powered irrigation</a><a href="' + B + 'farm.html#sprays">What we spray</a><a href="' + B + 'farm.html#cold">Cold chain</a><a href="' + B + 'trace.html">Trace your batch</a><a href="../farm-grow/index.html">Start a farm like ours</a></details>'
      + '<details><summary>Trade ' + ico('chev') + '</summary><a href="' + B + 'wholesale.html">Hotels, restaurants and schools</a><a href="' + B + 'wholesale.html#apply">Open a trade account</a></details>'
      + '<details><summary>Export ' + ico('chev') + '</summary><a href="' + B + 'export.html#quote">Build a pro-forma</a><a href="' + B + 'buyer.html">Buyer portal</a><a href="' + B + 'export.html#compliance">Compliance</a></details>'
      + '<div class="m-contacts"><a class="btn btn-primary" href="tel:' + c.phoneIntl + '">' + ico('phone') + ico('wa') + c.phone + '</a><a class="btn btn-ghost" href="mailto:' + c.email + '">' + ico('mail') + 'Email us</a></div>'
      + '</nav></div></div>';
  }

  function cartDrawer() {
    return '<div class="drawer" id="c-drawer" aria-hidden="true" inert><div class="scrim" data-close></div><div class="panel"><div class="panel-head"><h3>Your basket</h3><button class="icon-btn" data-close aria-label="Close basket">' + ico('x') + '</button></div><div class="cart-list" id="cart-list"></div><div class="cart-foot" id="cart-foot"></div></div></div>';
  }

  function footer() {
    const c = C();
    return '<footer class="site-footer"><div class="wrap"><div class="cols">'
      + '<div><span class="brand-word">Sheejec <i>Ventures</i></span><p style="margin-top:12px;max-width:340px">' + c.line + '. Picked to order and delivered across Nairobi on Tuesdays and Fridays.</p>'
      + '<div class="call-pair">' + ico('phone') + ico('wa') + '<a href="tel:' + c.phoneIntl + '">' + c.phone + '</a></div><div>' + c.hours + '</div></div>'
      + '<div><h4>Shop</h4><ul><li><a href="' + B + 'shop.html">This week\u2019s harvest</a></li><li><a href="' + B + 'boxes.html">Veg boxes</a></li><li><a href="' + B + 'trace.html">Trace a batch</a></li><li><a href="' + B + 'cart.html">Basket and checkout</a></li></ul></div>'
      + '<div><h4>Trade</h4><ul><li><a href="' + B + 'wholesale.html">Wholesale</a></li><li><a href="' + B + 'export.html">Export</a></li><li><a href="' + B + 'buyer.html">Buyer portal</a></li><li><a href="../farm-grow/index.html">Start a farm like ours</a></li><li><a href="' + B + 'farm.html">How we grow</a></li></ul></div>'
      + '<div><h4>Visit and collect</h4><ul><li>' + ico('pin') + ' ' + c.collection + '</li><li>' + c.farmLocation + '</li><li><a href="mailto:' + c.email + '">' + c.email + '</a></li></ul></div>'
      + '</div><div class="legal"><span>\u00a9 ' + new Date().getFullYear() + ' Sheejec Ventures. Sample site with demo data. <button data-tour-restart>Restart the guided tour</button> \u00b7 <button data-theme-toggle>Dark mode</button> \u00b7 <button data-reset>Reset demo data</button></span>'
      + '<span class="pss">Built on Pentarch FarmGate, <b>by Pentarch Systems</b></span></div></div></footer>';
  }

  // ---------- cart ----------
  function cart() { return SJ.db.cart; }
  function itemOf(id) { return SJ.product(id) || SJ.box(id); }
  function cartTotal() { return cart().reduce((s, l) => s + l.qty * (itemOf(l.id) ? itemOf(l.id).price : 0), 0); }
  function addToCart(id, qty, opts) {
    const c = cart(); const l = c.find((x) => x.id === id && !x.sub);
    if (l) l.qty += qty; else c.push(Object.assign({ id, qty }, opts || {}));
    SJ.save(); renderCart();
    const it = itemOf(id); toast(ico('check') + (it ? it.name : 'Item') + ' added to your basket');
  }
  function setQty(id, qty) { const c = cart(); const i = c.findIndex((x) => x.id === id); if (i < 0) return; if (qty <= 0) c.splice(i, 1); else c[i].qty = qty; SJ.save(); renderCart(); document.dispatchEvent(new CustomEvent('cart:change')); }
  function renderCart() {
    const n = cart().reduce((s, l) => s + l.qty, 0);
    document.querySelectorAll('.cart-count').forEach((e) => { e.textContent = n; e.dataset.n = n; });
    const list = document.getElementById('cart-list'); const foot = document.getElementById('cart-foot');
    if (!list) return;
    if (!cart().length) { list.innerHTML = '<div class="empty">' + ico('cart') + '<p style="margin-top:10px">Your basket is empty.</p><a class="btn btn-primary btn-s" href="' + B + 'shop.html">Shop this week\u2019s harvest</a></div>'; foot.innerHTML = ''; return; }
    list.innerHTML = cart().map((l) => { const it = itemOf(l.id); if (!it) return ''; return '<div class="cart-line"><img src="img/t-' + (it.img || 'p-box.webp') + '" alt="" width="64" height="64"><div><b>' + SJ.esc(it.name) + '</b><small>' + SJ.esc(it.unit || it.who) + (l.sub ? ' \u00b7 ' + l.sub : '') + '</small><div style="margin-top:6px">' + stepper(l.id, l.qty) + '</div></div><b>' + SJ.money(it.price * l.qty) + '</b></div>'; }).join('');
    const tot = cartTotal(); const left = Math.max(0, SJ.FREE_DELIVERY_OVER - tot);
    foot.innerHTML = '<div class="row"><span>Subtotal</span><b>' + SJ.money(tot) + '</b></div>'
      + '<div class="free-bar"><i style="width:' + Math.min(100, tot / SJ.FREE_DELIVERY_OVER * 100) + '%"></i></div><small class="muted">' + (tot < SJ.MIN_DELIVERY_ORDER ? 'Delivery orders start at ' + SJ.money(SJ.MIN_DELIVERY_ORDER) + '; collection has no minimum' : left ? 'Add ' + SJ.money(left) + ' for free delivery' : 'Free delivery unlocked') + '</small>'
      + '<a class="btn btn-primary btn-block" style="margin-top:14px" href="' + B + 'cart.html">Checkout ' + ico('arrow') + '</a>';
  }
  function stepper(id, qty) { return '<span class="stepper" data-step="' + id + '"><button type="button" data-d="-1" aria-label="Fewer">' + ico('minus') + '</button><input type="number" min="0" value="' + qty + '" aria-label="Quantity"><button type="button" data-d="1" aria-label="More">' + ico('plus') + '</button></span>'; }

  // ---------- ui helpers ----------
  let toastT;
  function toast(html) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  function openDrawer(id) { const d = document.getElementById(id); d.removeAttribute('inert'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); setTimeout(() => { const f = d.querySelector('.panel button, .panel a'); if (f) f.focus(); }, 50); document.body.style.overflow = 'hidden'; }
  function closeDrawers() { document.querySelectorAll('.drawer.open').forEach((d) => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('inert', ''); }); document.body.style.overflow = ''; }
  function modal(html, wide) {
    let m = document.getElementById('sj-modal');
    if (!m) { m = document.createElement('div'); m.id = 'sj-modal'; m.className = 'modal'; document.body.appendChild(m); }
    m.innerHTML = '<div class="scrim" data-mclose></div><div class="box' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true"><button class="icon-btn x" data-mclose aria-label="Close">' + ico('x') + '</button>' + html + '</div>';
    m.classList.add('open');
    m.querySelectorAll('[data-mclose]').forEach((b) => b.addEventListener('click', closeModal));
    return m.querySelector('.box');
  }
  function closeModal() { const m = document.getElementById('sj-modal'); if (m) m.classList.remove('open'); }
  function qrSvg(text, cell) { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell || 3, margin: 2, scalable: true }); } catch (e) { return ''; } }
  function freshLabel(d) { const n = SJ.daysSince(d); return n <= 0 ? 'Harvested today' : n === 1 ? 'Harvested yesterday' : 'Harvested ' + n + ' days ago'; }
  function productCard(p) {
    const b = SJ.latestBatch(p.id); const n = b ? SJ.daysSince(b.harvested) : 9;
    return '<article class="card"><a class="ph" href="' + B + 'product.html?id=' + p.id + '"><img src="img/' + p.img.replace('.webp', '-400.webp') + '" srcset="img/' + p.img.replace('.webp', '-400.webp') + ' 400w, img/' + p.img + ' 800w" sizes="(max-width: 640px) 46vw, (max-width: 1100px) 31vw, 290px" width="400" height="400" alt="' + SJ.esc(p.name) + '" loading="lazy"><span class="fresh' + (n >= 2 ? ' d2' : '') + '"><i></i>' + (b ? freshLabel(b.harvested) : '') + '</span></a>'
      + '<div class="body"><h3><a href="' + B + 'product.html?id=' + p.id + '">' + SJ.esc(p.name) + '</a></h3><span class="unit">' + SJ.esc(p.unit) + '</span>'
      + '<div class="buy"><span class="price">' + SJ.money(p.price) + '</span><button class="add-btn" data-add="' + p.id + '">' + ico('plus') + 'Add</button></div></div></article>';
  }

  // ---------- tour ----------
  function tour(steps, key) {
    let i = 0; let ring, card;
    const end = () => { localStorage.setItem(key, '1'); ring && ring.remove(); card && card.remove(); };
    const show = () => {
      const s = steps[i]; const el = s.el ? document.querySelector(s.el) : null;
      if (s.el && !el) { i++; if (i < steps.length) return show(); return end(); }
      if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' in window ? 'instant' : 'auto' });
      ring = ring || Object.assign(document.createElement('div'), { className: 'tour-ring' });
      card = card || Object.assign(document.createElement('div'), { className: 'tour' });
      document.body.append(ring, card);
      setTimeout(() => {
        const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 1, top: innerHeight / 2 - 1, width: 2, height: 2 };
        Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px', display: el ? 'block' : 'none' });
        card.innerHTML = '<h4>' + s.t + '</h4><p>' + s.b + '</p><div class="t-foot"><small>' + (i + 1) + ' of ' + steps.length + '</small><span><button class="btn btn-ghost btn-s" data-t="skip">Skip</button> <button class="btn btn-primary btn-s" data-t="next">' + (i === steps.length - 1 ? 'Finish' : 'Next') + '</button></span></div>';
        const cw = card.offsetWidth, ch = card.offsetHeight;
        let top = r.top + r.height + 16; if (top + ch > innerHeight - 10) top = Math.max(10, r.top - ch - 16);
        let left = Math.min(Math.max(10, r.left), innerWidth - cw - 10);
        if (!el) { top = innerHeight / 2 - ch / 2; left = innerWidth >= 900 ? Math.min(innerWidth - cw - 40, innerWidth * .62) : innerWidth / 2 - cw / 2; }
        Object.assign(card.style, { top: top + 'px', left: left + 'px' });
        card.querySelector('[data-t=skip]').onclick = end;
        card.querySelector('[data-t=next]').onclick = () => { i++; if (i >= steps.length) end(); else show(); };
      }, 60);
    };
    show();
  }

  function reveal() {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -60px 0px' }) : null;
    document.querySelectorAll('.rv').forEach((e) => (io ? io.observe(e) : e.classList.add('in')));
  }

  function mount() {
    SJ.load();
    if (localStorage.getItem('sj.theme') === 'dark') document.documentElement.dataset.theme = 'dark';
    document.querySelectorAll('svg[data-i]').forEach((e) => { e.innerHTML = P[e.dataset.i] || ''; });
    document.body.insertAdjacentHTML('afterbegin', '<a class="skip" href="#main">Skip to content</a>' + topbar() + header());
    document.body.insertAdjacentHTML('beforeend', footer() + mobileNav() + cartDrawer());
    renderCart();
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-cart-open],[data-menu-open],[data-close],[data-add],[data-step] button,[data-reset],[data-theme-toggle],[data-tour-restart]');
      if (!t) return;
      if (t.matches('[data-cart-open]')) openDrawer('c-drawer');
      else if (t.matches('[data-menu-open]')) openDrawer('m-drawer');
      else if (t.matches('[data-close]')) closeDrawers();
      else if (t.matches('[data-add]')) { addToCart(t.dataset.add, +(t.dataset.qty || 1)); t.classList.add('added'); setTimeout(() => t.classList.remove('added'), 900); }
      else if (t.matches('[data-step] button')) { const s = t.closest('[data-step]'); const inp = s.querySelector('input'); const v = Math.max(0, (+inp.value || 0) + (+t.dataset.d)); inp.value = v; if (s.closest('#cart-list,#cart-page')) setQty(s.dataset.step, v); s.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (t.matches('[data-reset]')) { if (confirm('Reset all demo data? Orders, basket and settings go back to the sample set.')) { SJ.reset(); location.reload(); } }
      else if (t.matches('[data-theme-toggle]')) { const dark = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : ''; localStorage.setItem('sj.theme', dark ? 'dark' : 'light'); t.textContent = dark ? 'Light mode' : 'Dark mode'; }
      else if (t.matches('[data-tour-restart]')) { localStorage.removeItem('sj.tour.' + here); location.href = B ? 'index.html?tour=1' : 'index.html?tour=1'; }
    });
    document.addEventListener('change', (e) => { const s = e.target.closest('#cart-list [data-step] input'); if (s) setQty(s.closest('[data-step]').dataset.step, +s.value || 0); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawers(); closeModal(); } });
    const tt = document.querySelector('[data-theme-toggle]'); if (tt && document.documentElement.dataset.theme === 'dark') tt.textContent = 'Light mode';
    setTimeout(reveal, 30);
    linkLabels(); new MutationObserver(() => linkLabels()).observe(document.body, { childList: true, subtree: true });
    const mn = document.getElementById('main'); if (mn) mn.setAttribute('tabindex', '-1');
  }

  window.UI = { linkLabels, ico, P, mount, addToCart, setQty, renderCart, cart, cartTotal, itemOf, toast, modal, closeModal, qrSvg, freshLabel, productCard, stepper, tour, here, reveal };
})();
