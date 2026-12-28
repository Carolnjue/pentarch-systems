/* Pentarch Shop — shared state and helpers for the storefront and the seller back office. by Pentarch Systems */
(function () {
  'use strict';
  const L = window.SHOPL;
  K.db = K.store('pentarch-shop', SHOP_SEED, 3);
  const S = (window.SHOP = {});
  S.d = () => K.db.data;
  S.save = () => K.db.save();
  S.P = (id) => S.d().products.find((p) => p.id === id);
  S.V = (id) => S.d().variants.find((v) => v.id === id);
  S.Z = (id) => S.d().zones.find((z) => z.id === id);
  S.C = (id) => S.d().customers.find((c) => c.id === id);
  S.O = (no) => S.d().orders.find((o) => o.no === no || o.id === no);
  S.custByPhone = (ph) => S.d().customers.find((c) => L.normPhone(c.phone) === L.normPhone(ph) || c.phone === ph);
  S.avail = (v) => L.available(v, S.d().reservations, Date.now());
  S.priceOf = (p, size) => (p.priceBySize && p.priceBySize[size]) || p.price;
  S.colourHex = (p, c) => (p.colours.find((x) => x[0] === c) || p.colours[0])[1];
  S.art = (p, colour, view = 0, size = '') => SHOPART.svg(p, S.colourHex(p, colour || p.colours[0][0]), view, size || colour || '');
  S.nonReturnable = (l) => { const p = S.P(l.pid); return p && (p.beauty || p.cat === 'Swimwear'); };
  S.STEPS = { rider: ['confirmed', 'packed', 'out', 'delivered'], pickup: ['confirmed', 'packed', 'courier', 'delivered'], courier: ['confirmed', 'packed', 'courier', 'delivered'], collect: ['confirmed', 'packed', 'delivered'] };
  S.LABEL = { new: 'New', confirmed: 'Confirmed', packed: 'Packed', out: 'Out for delivery', courier: 'With courier', delivered: 'Delivered', cancelled: 'Cancelled', failed: 'Delivery failed' };
  S.LABEL_COLLECT = { delivered: 'Collected', packed: 'Ready to collect' };
  S.statusLabel = (o) => { const z = S.Z(o.zone); if (z && z.kind === 'collect' && S.LABEL_COLLECT[o.fulfil]) return S.LABEL_COLLECT[o.fulfil]; if (z && z.kind === 'pickup' && o.fulfil === 'delivered') return 'Collected at pickup point'; return S.LABEL[o.fulfil] || o.fulfil; };
  S.PAY = { mpesa: 'M-Pesa', airtel: 'Airtel Money', cod: 'Pay on delivery', card: 'Card' };
  S.PAYST = { paid: 'Paid', pending: 'Pending — pay on delivery', 'deposit-paid': 'Deposit paid — balance due', refunded: 'Refunded', 'part-refunded': 'Part refunded', void: 'Not charged' };
  S.SRC = { ig: 'Instagram', tt: 'TikTok', wa: 'WhatsApp', fb: 'Facebook', direct: 'Direct / other', dm: 'Logged from a DM' };
  S.receiptNo = (pre = 'TK') => pre + Math.random().toString(36).slice(2, 10).toUpperCase().padEnd(8, 'Q');
  S.nextNo = () => { const n = Math.max(1040, ...S.d().orders.map((o) => +o.no.split('-')[1])) + 1; return 'KL-' + n; };
  S.event = (o, s) => { o.events.push({ t: Date.now(), s }); };
  S.wa = (text, num) => `https://wa.me/${num ? L.waNumber(num) : ''}${num ? '' : ''}?text=${encodeURIComponent(text)}`;
  S.shopWa = (text) => `https://wa.me/${L.waNumber(S.d().settings.whatsapp.replace(/\s/g, ''))}?text=${encodeURIComponent(text)}`;
  S.cleanRes = () => { const n = Date.now(); S.d().reservations = S.d().reservations.filter((r) => r.until > n); };
  // stock movement + side effects
  S.move = (vid, type, qty, note, extra) => { const v = S.V(vid); const m = Object.assign({ id: K.uid('m'), t: Date.now(), vid, type, qty, note: note || '' }, extra || {}); S.d().moves.unshift(m);
    if (type === 'received' || type === 'returned') v.onHand += qty; if (type === 'sold') { v.onHand -= qty; v.committed = Math.max(0, v.committed - qty); } if (type === 'adjusted') v.onHand += qty; if (type === 'damaged') { v.onHand -= qty; v.damaged += qty; } return m; };
  // place an order from a cart (storefront or manual). opts: {phone,name,zone,landmark,window,pay,codeObj,discount,source,consent,status}
  S.placeOrder = (lines, o) => {
    const d = S.d(); const z = S.Z(o.zone);
    const disc = o.discount || 0; const tot = L.totals(lines, disc, o.deliveryFee);
    let c = S.custByPhone(o.phone);
    if (!c) { c = { id: K.uid('c'), name: o.name, phone: o.phone, zone: o.zone, landmark: o.landmark, source: o.source || 'direct', refusals: 0, consent: { marketing: false, channel: '', at: 0, source: '', wording: 'v2', stopped: false }, created: Date.now() }; d.customers.unshift(c); }
    c.name = o.name || c.name; c.zone = o.zone; c.landmark = o.landmark || c.landmark;
    if (o.consent) c.consent = { marketing: true, channel: 'SMS', at: Date.now(), source: o.consentSource || 'checkout', wording: 'v2', stopped: false };
    const ord = { id: K.uid('o'), no: S.nextNo(), t: Date.now(), cust: c.id, name: c.name, phone: o.phone, zone: z.id, landmark: o.landmark || '', window: o.window || '', lines: lines.map((l) => Object.assign({}, l)), subtotal: tot.subtotal, discount: tot.discount, code: o.code || null, delivery: tot.delivery, total: tot.total, pay: o.pay, source: o.source || 'direct',
      payStatus: o.payStatus, fulfil: 'new', refunded: 0, returnStatus: '', events: [{ t: Date.now(), s: o.manual ? 'Order logged by seller from a ' + (o.manualFrom || 'DM') : 'Order placed' }], deliveryCode: String(1000 + Math.floor(Math.random() * 9000)), rider: '', courier: '', waybill: '', receipt: o.receipt || '', payerMasked: o.receipt ? o.phone : '', deliveredAt: 0, commitment: o.commitment || 0, deposit: o.deposit || 0, consentAtOrder: !!o.consent };
    if (o.receipt) S.event(ord, `${S.PAY[o.pay]} payment confirmed · ${o.receipt}`);
    if (o.commitment) S.event(ord, `Commitment payment KES ${o.commitment} received · ${o.receipt}`);
    if (o.deposit) S.event(ord, `Deposit KES ${K.num(o.deposit)} received · ${o.receipt}`);
    lines.forEach((l) => { const v = S.V(l.vid); const p = S.P(l.pid); if (!p.madeToOrder) v.committed += l.qty; });
    d.reservations = d.reservations.filter((r) => r.key !== o.resKey);
    if (o.code) { const cd = d.codes.find((x) => x.code === o.code); if (cd) cd.used = (cd.used || 0) + 1; }
    const cart = d.carts.find((k) => L.normPhone(k.phone) === L.normPhone(o.phone) && !k.recovered); if (cart) { cart.recovered = ord.no; if (cart.reminders.length) S.event(ord, 'Recovered from an abandoned-cart reminder'); }
    d.orders.unshift(ord); K.log(`Order ${ord.no} placed — ${K.kes(ord.total)} (${S.PAY[ord.pay]})`, 'ok');
    S.save(); return ord;
  };
  S.usesByPhone = (code, phone) => S.d().orders.filter((o) => o.code === code && L.normPhone(o.phone) === L.normPhone(phone) && o.fulfil !== 'cancelled').length;
  S.codeObj = (code) => S.d().codes.find((c) => c.code.toUpperCase() === String(code || '').trim().toUpperCase());
  S.isAdmin = () => /^#\/a-/.test(location.hash);
  window.addEventListener('hashchange', () => { if (S.isAdmin() !== S.mode) location.reload(); });
  document.addEventListener('DOMContentLoaded', () => { S.mode = S.isAdmin(); if (S.mode) window.SHOPADMIN(); else window.SHOPSTORE(); });
})();
