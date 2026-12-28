/* Pentarch Shop — pure business rules (prices, delivery, COD, discounts, stock, VAT, reports).
   Used by the app and by the unit checks (node). by Pentarch Systems */
(function (root) {
  'use strict';
  const L = {};
  const r0 = (n) => Math.round(Number(n) || 0);

  /* ---------- stock ---------- */
  // variant: {onHand, committed, damaged}; reservations: [{vid, qty, until}]
  L.reserved = (vid, reservations, now) => (reservations || []).filter((r) => r.vid === vid && r.until > now).reduce((s, r) => s + r.qty, 0);
  L.available = (v, reservations, now) => Math.max(0, (v.onHand || 0) - (v.committed || 0) - L.reserved(v.id, reservations, now));
  L.RESERVE_MIN = 15;

  /* ---------- discounts ---------- */
  // code: {code, type:'pct'|'fixed'|'ship', value, min, start, end, limit, used, perPhone, active}
  // returns {ok, amount, freeShip, reason}
  L.checkCode = (code, ctx) => {
    if (!code) return { ok: false, reason: 'Enter a code' };
    const { subtotal, phone, now, usesByPhone } = ctx;
    if (!code.active) return { ok: false, reason: 'This code is not active' };
    if (code.start && now < code.start) return { ok: false, reason: 'This code has not started yet' };
    if (code.end && now > code.end) return { ok: false, reason: 'This code has expired' };
    if (code.limit && (code.used || 0) >= code.limit) return { ok: false, reason: 'This code has been fully used' };
    if (code.min && subtotal < code.min) return { ok: false, reason: `Spend KES ${code.min.toLocaleString('en-GB')} or more to use this code` };
    if (code.perPhone && phone && (usesByPhone || 0) >= code.perPhone) return { ok: false, reason: 'This code has already been used with this phone number' };
    if (code.type === 'pct') return { ok: true, amount: r0((subtotal * code.value) / 100), freeShip: false };
    if (code.type === 'fixed') return { ok: true, amount: Math.min(subtotal, r0(code.value)), freeShip: false };
    if (code.type === 'ship') return { ok: true, amount: 0, freeShip: true };
    return { ok: false, reason: 'Unknown code' };
  };

  /* ---------- delivery ---------- */
  // zone: {id, name, kind:'rider'|'pickup'|'courier'|'collect', fee, freeOver, days:[min,max], cutoff:'HH:MM', cod, codLimit, sunday}
  L.deliveryFee = (zone, subtotalAfterDiscount, freeShip) => {
    if (!zone) return 0;
    if (freeShip) return 0;
    if (zone.freeOver && subtotalAfterDiscount >= zone.freeOver) return 0;
    return r0(zone.fee);
  };
  // earliest/latest delivery dates honouring cut-off and no Sunday dispatch for couriers
  L.deliveryWindow = (zone, now) => {
    const d = new Date(now);
    const [h, m] = String(zone.cutoff || '12:00').split(':').map(Number);
    let start = new Date(d); start.setHours(0, 0, 0, 0);
    const past = d.getHours() * 60 + d.getMinutes() >= h * 60 + m;
    const add = (dt, n) => { const x = new Date(dt); let k = 0; while (k < n) { x.setDate(x.getDate() + 1); if (zone.sunday === false && x.getDay() === 0) continue; k++; } return x; };
    let base = past ? add(start, 1) : start;
    if (zone.sunday === false && base.getDay() === 0) base = add(base, 1);
    const a = add(base, zone.days[0]), b = add(base, zone.days[1]);
    return { from: (zone.days[0] === 0 ? base : a).getTime(), to: (zone.days[1] === 0 ? base : b).getTime(), sameDay: zone.days[0] === 0 && !past };
  };

  /* ---------- cash on delivery ---------- */
  // returns {ok, reason, commitment}
  L.codCheck = (zone, total, customer, settings) => {
    if (!zone || !zone.cod) return { ok: false, reason: 'Pay on delivery is not offered for this delivery option' };
    if (customer && (customer.refusals || 0) >= settings.refusalLimit) return { ok: false, reason: 'Pay on delivery is paused for this number after earlier refused deliveries — please pay by M-Pesa' };
    const limit = zone.codLimit || settings.codLimit;
    if (total > limit) return { ok: true, commitment: settings.commitmentFee, reason: `Orders above KES ${limit.toLocaleString('en-GB')} need a KES ${settings.commitmentFee} commitment payment by M-Pesa now; the rest is paid on delivery` };
    return { ok: true, commitment: 0 };
  };

  /* ---------- VAT ---------- */
  // mode: 'vat' (VAT-registered, prices VAT-inclusive at 16%), 'tot' (Turnover Tax 1.5% of gross, prices carry no VAT), 'none'
  L.vatOf = (grossInclusive, mode) => (mode === 'vat' ? Math.round((grossInclusive * 16) / 116 * 100) / 100 : 0);
  L.totOf = (gross, mode) => (mode === 'tot' ? Math.round(gross * 0.015 * 100) / 100 : 0);

  /* ---------- order totals ---------- */
  // lines: [{price, qty}] ; returns {subtotal, discount, delivery, total}
  L.totals = (lines, discount, deliveryFee) => {
    const subtotal = lines.reduce((s, l) => s + r0(l.price) * (l.qty || 0), 0);
    const disc = Math.min(subtotal, r0(discount));
    const delivery = r0(deliveryFee);
    return { subtotal, discount: disc, delivery, total: subtotal - disc + delivery };
  };

  /* ---------- reports ---------- */
  // orders: paid/collected orders with {subtotal, discount, delivery, total, refunded, status, payment}
  L.report = (orders, mode) => {
    const counted = orders.filter((o) => o.payStatus === 'paid' || o.payStatus === 'part-refunded' || o.payStatus === 'refunded');
    const gross = counted.reduce((s, o) => s + o.subtotal, 0);
    const discounts = counted.reduce((s, o) => s + o.discount, 0);
    const delivery = counted.reduce((s, o) => s + o.delivery, 0);
    const refunds = counted.reduce((s, o) => s + (o.refunded || 0), 0);
    const net = gross - discounts + delivery - refunds;
    const collected = counted.reduce((s, o) => s + o.total - (o.refunded || 0), 0);
    return { orders: counted.length, gross, discounts, delivery, refunds, net, collected, vat: L.vatOf(net, mode), tot: L.totOf(net, mode) };
  };

  /* ---------- returns ---------- */
  L.RETURN_DAYS = 7;
  L.canReturn = (order, now, nonReturnable) => {
    if (!order.deliveredAt) return { ok: false, reason: 'Not delivered yet' };
    if (now - order.deliveredAt > L.RETURN_DAYS * 864e5) return { ok: false, reason: `Returns close ${L.RETURN_DAYS} days after delivery` };
    const lines = order.lines.filter((l) => !nonReturnable(l));
    if (!lines.length) return { ok: false, reason: 'These items cannot be returned for hygiene reasons unless faulty' };
    return { ok: true };
  };

  /* ---------- was/now pricing (CPA s.12: no fake "was" price) ---------- */
  // history: [{price, from}] sorted ascending; a "was" price is shown only if it was charged within the last 30 days
  L.wasPrice = (history, current, now) => {
    const cutoff = now - 30 * 864e5;
    const prev = (history || []).filter((h) => h.price > current && h.to && h.to >= cutoff);
    return prev.length ? Math.max(...prev.map((h) => h.price)) : null;
  };

  /* ---------- rider run close ---------- */
  L.runClose = (stops) => {
    const expected = stops.reduce((s, x) => s + (x.cod || 0), 0);
    const got = stops.reduce((s, x) => s + (x.cash || 0) + (x.mpesa || 0), 0);
    return { expected, got, gap: got - expected };
  };

  /* ---------- catalogue CSV rows ---------- */
  L.metaRow = (p, v, opts) => ({
    id: v.sku, title: `${p.name} – ${v.colour} – ${v.size}`, description: p.desc, availability: v.avail > 0 || p.madeToOrder ? 'in stock' : 'out of stock',
    condition: 'new', price: `${(p.price).toFixed(2)} KES`, link: `${opts.base}#/p/${p.id}?v=${v.id}&src=fb`, image_link: `${opts.base}img/${p.id}.png`,
    brand: opts.brand, item_group_id: p.id, color: v.colour, size: v.size, gender: p.gender || 'female', age_group: 'adult',
  });
  L.tiktokRow = (p, v, opts) => ({
    sku_id: v.sku, title: `${p.name} – ${v.colour} – ${v.size}`, description: p.desc,
    availability: v.avail > 0 ? 'in stock' : p.madeToOrder ? 'preorder' : 'out of stock', condition: 'new', price: `${(p.price).toFixed(2)} KES`,
    link: `${opts.base}#/p/${p.id}?v=${v.id}&src=tt`, image_link: `${opts.base}img/${p.id}.png`, brand: opts.brand, item_group_id: p.id, color: v.colour, size: v.size,
  });

  /* ---------- messaging rules ---------- */
  // promotional sends only 07:00–19:00, only with consent; returns {send, at, reason}
  L.canPromote = (customer, now) => {
    if (!customer || !customer.consent || !customer.consent.marketing) return { send: false, reason: 'No marketing consent' };
    if (customer.consent.stopped) return { send: false, reason: 'Customer replied STOP' };
    const d = new Date(now), h = d.getHours();
    if (h >= 7 && h < 19) return { send: true, at: now };
    const next = new Date(d); if (h >= 19) next.setDate(next.getDate() + 1); next.setHours(7, 0, 0, 0);
    return { send: false, at: next.getTime(), reason: 'Held until 07:00 (promotional messages go out 07:00–19:00 only)' };
  };

  /* ---------- phone ---------- */
  L.normPhone = (p) => { p = String(p || '').replace(/[\s-]/g, ''); if (/^\+?254[17]\d{8}$/.test(p)) return '0' + p.replace(/^\+?254/, ''); return p; };
  L.validPhone = (p) => /^0[17]\d{8}$/.test(L.normPhone(p));
  L.waNumber = (p) => '254' + L.normPhone(p).slice(1);

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.SHOPL = L;
})(typeof window !== 'undefined' ? window : globalThis);
