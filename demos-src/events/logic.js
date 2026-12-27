/* Pentarch Events & Tickets — pricing, capacity, gate and payout rules. Pure functions, shared by the app and the node checks. by Pentarch Systems */
(function (root) {
  'use strict';
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);

  // Paybill charges paid by the business (Customer Bouquet) — banded table, editable in Settings.
  // Shape follows the published business-pays table (free under KES 100, top band KES 108); confirm the live table with Safaricom.
  const TARIFF = [[100, 0], [500, 8], [1000, 13], [1500, 23], [2500, 33], [3500, 53], [5000, 57], [7500, 78], [10000, 90], [15000, 100], [20000, 105], [35000, 108], [50000, 108], [250000, 108]];
  const charge = (amount, table = TARIFF) => { if (!(amount > 0)) return 0; for (const [max, fee] of table) if (amount <= max) return fee; return table[table.length - 1][1]; };

  /* ---------- tiers ---------- */
  // sold admissions per ticket type (valid + checked-in tickets; void tickets released)
  const soldByType = (tickets) => { const m = {}; tickets.forEach((t) => { if (t.status !== 'void') m[t.typeId] = (m[t.typeId] || 0) + 1; }); return m; };
  // a bundle (e.g. table of 10, group of 4) sells "units"; each unit issues `admits` tickets
  const unitsSold = (type, sold) => Math.floor((sold[type.id] || 0) / (type.admits || 1));
  // types (optional) lets a tier open only after another tier sells out or its sales close ("wave" release).
  const typeState = (type, sold, now, types) => {
    if (type.hidden) return { ok: false, label: 'Hidden', why: 'Issued by the organiser only' };
    if (type.paused) return { ok: false, label: 'Paused', why: type.pauseNote || 'Sales of this ticket are paused' };
    if (type.after && types) { const pre = types.find((x) => x.id === type.after); if (pre) { const pl = pre.qty - unitsSold(pre, sold); const ended = pre.salesEnd && now > pre.salesEnd; if (pl > 0 && !ended) return { ok: false, label: 'Opens after ' + pre.name, why: `On sale when ${pre.name} sells out or closes` }; } }
    if (type.salesStart && now < type.salesStart) return { ok: false, label: 'Not yet on sale', why: 'Sales open later' };
    if (type.salesEnd && now > type.salesEnd) return { ok: false, label: 'Sales ended', why: 'Sales window closed' };
    const left = type.qty - unitsSold(type, sold);
    if (left <= 0) return { ok: false, label: 'Sold out', why: 'All sold' };
    return { ok: true, label: 'On sale', left };
  };
  const eventAdmitted = (tickets, eventId) => tickets.filter((t) => t.eventId === eventId && t.status !== 'void').length;

  /* ---------- quote ---------- */
  // cart: {typeId: units}. Returns lines, discounts, fee and total; errors stop checkout.
  const findPromo = (promos, code, eventId) => promos.find((p) => p.eventId === eventId && p.code.toUpperCase() === String(code || '').trim().toUpperCase());
  const promoUses = (orders, promoId) => orders.filter((o) => o.promoId === promoId && o.status === 'paid').length;
  const promoCheck = (p, { now, orders, typeIds }) => {
    if (!p) return 'That code is not valid for this event';
    if (!p.active) return 'That code is switched off';
    if (p.start && now < p.start) return 'That code is not active yet';
    if (p.end && now > p.end) return 'That code has expired';
    if (p.maxUses && promoUses(orders, p.id) >= p.maxUses) return 'That code has been used up';
    if (p.types && p.types.length && !typeIds.some((t) => p.types.includes(t))) return 'That code does not apply to the tickets you picked';
    return '';
  };
  // tickets already held by one phone number at an event (valid or used; refunded and transferred-away tickets don't count)
  const digits = (p) => String(p || '').replace(/\D/g, '').slice(-9);
  const heldByPhone = (orders, tickets, eventId, phone) => { const ph = digits(phone); if (!ph) return 0; const ids = new Set(orders.filter((o) => o.eventId === eventId && o.channel !== 'comp' && digits(o.buyer.phone) === ph).map((o) => o.id)); return tickets.filter((t) => ids.has(t.orderId) && t.status !== 'void' && !t.transferredTo).length; };
  const quote = ({ event, types, tickets, orders, promos, cart, code, now, settings, phone }) => {
    const sold = soldByType(tickets.filter((t) => t.eventId === event.id));
    const errors = []; const lines = [];
    let admits = 0;
    Object.entries(cart || {}).forEach(([typeId, units]) => {
      units = Math.floor(Number(units) || 0); if (units <= 0) return;
      const t = types.find((x) => x.id === typeId); if (!t) return;
      const st = typeState(t, sold, now, types);
      if (!st.ok) errors.push(`${t.name}: ${st.label.toLowerCase()}`);
      else if (units > st.left) errors.push(`${t.name}: only ${st.left} left`);
      if (t.maxPerOrder && units > t.maxPerOrder) errors.push(`${t.name}: at most ${t.maxPerOrder} per order`);
      const gross = r2(t.price * units);
      const group = t.groupMin && units >= t.groupMin ? r2(gross * (t.groupPct || 0) / 100) : 0;
      lines.push({ typeId, name: t.name, units, admits: units * (t.admits || 1), unit: t.price, gross, group });
      admits += units * (t.admits || 1);
    });
    if (!lines.length) errors.push('Pick at least one ticket');
    const left = event.capacity - eventAdmitted(tickets, event.id);
    if (admits > left) errors.push(`Only ${Math.max(0, left)} places left at this event`);
    const limit = event.perPhone || settings.perPhone || 0;
    if (limit && phone && admits) { const held = heldByPhone(orders, tickets, event.id, phone); if (held + admits > limit) errors.push(held ? `This phone number already has ${held} ticket${held === 1 ? '' : 's'} for this event. The limit is ${limit} per number.` : `At most ${limit} tickets per phone number for this event`); }
    const subtotal = r2(sum(lines, (l) => l.gross));
    const groupDiscount = r2(sum(lines, (l) => l.group));
    let promo = null, promoDiscount = 0, promoError = '';
    if (code) {
      promo = findPromo(promos, code, event.id);
      promoError = promoCheck(promo, { now, orders, typeIds: lines.map((l) => l.typeId) });
      if (promoError) promo = null;
      else {
        const base = r2(sum(lines.filter((l) => !promo.types || !promo.types.length || promo.types.includes(l.typeId)), (l) => l.gross - l.group));
        promoDiscount = promo.kind === 'pct' ? r2(base * promo.value / 100) : Math.min(base, r2(promo.value));
      }
    }
    const ticketsTotal = r2(subtotal - groupDiscount - promoDiscount);
    const fee = settings.feeMode === 'pass' && ticketsTotal > 0 ? r2(settings.bookingFee * admits) : 0;
    const total = r2(ticketsTotal + fee);
    const vat = settings.vatRegistered ? r2(total * 16 / 116) : 0;
    return { lines, admits, subtotal, groupDiscount, promo, promoError, promoDiscount, ticketsTotal, fee, total, vat, errors };
  };

  /* ---------- gate ---------- */
  // ctx: {byCode: {code: ticket}, gate: {types:[]}, eventId}
  const scan = (raw, { byCode, gate, eventId, now, types }) => {
    const code = String(raw || '').trim().toUpperCase().replace(/^PNT:/, '');
    const t = byCode[code];
    if (!t || t.eventId !== eventId) return { result: 'invalid', code, msg: 'Not a ticket for this event' };
    if (t.status === 'void') return { result: 'void', code, ticket: t, msg: t.transferredTo ? 'Ticket was transferred — a new code was issued' : 'Ticket cancelled (refunded)' };
    if (t.checkin) return { result: 'dup', code, ticket: t, msg: 'Already used', at: t.checkin };
    if (gate && gate.types && gate.types.length && !gate.types.includes(t.typeId)) return { result: 'wronggate', code, ticket: t, msg: 'Wrong gate' };
    return { result: 'ok', code, ticket: t, msg: 'Admit', t: now, idCheck: (types && (types.find((x) => x.id === t.typeId) || {}).idCheck) || '' };
  };
  // Offline device: validates against its own snapshot; on sync each queued scan is applied in time order.
  // A ticket already checked in on the server (by another device) becomes a conflict: both entries are reported.
  const sync = (queue, byCode) => {
    const applied = [], conflicts = [];
    queue.slice().sort((a, b) => a.t - b.t).forEach((q) => {
      const t = byCode[q.code]; if (!t) return;
      if (t.checkin) conflicts.push({ code: q.code, holder: t.holder, first: t.checkin, second: { t: q.t, gate: q.gate, device: q.device } });
      else { t.checkin = { t: q.t, gate: q.gate, device: q.device, offline: true }; applied.push(q.code); }
    });
    return { applied, conflicts };
  };

  /* ---------- money ---------- */
  // One statement per event. All amounts VAT-inclusive; VAT content shown for information, not deducted.
  // One statement per event. All amounts VAT-inclusive; VAT content shown for information, not deducted.
  // Refunds can be whole-order or part of an order (one ticket type), so they are read from o.refund on any order.
  // levy: county entertainment levy set aside (% of ticket sales kept, before booking fees) — an estimate the organiser pays the county.
  // reserve: until the event has ended, a share of the net is held back from advance payouts to cover refunds if it is cancelled or postponed.
  const statement = ({ eventId, orders, payouts, sms, settings, event, now }) => {
    const os = orders.filter((o) => o.eventId === eventId && (o.status === 'paid' || o.status === 'refunded') && o.total > 0);
    const gross = r2(sum(os, (o) => o.total));
    const fees = r2(sum(os, (o) => o.fee || 0));
    const rf = os.filter((o) => o.refund && o.refund.amount > 0);
    const refunds = r2(sum(rf, (o) => o.refund.amount));
    const charges = r2(sum(os, (o) => charge(o.total, settings.tariff)) + sum(rf, (o) => (o.refund.parts || [o.refund.amount]).reduce((s2, a) => s2 + charge(a, settings.tariff), 0)));
    const smsCost = r2((sms || 0) * settings.smsRate);
    const net = r2(gross - refunds - charges - smsCost);
    const paidOut = r2(sum(payouts.filter((p) => p.eventId === eventId), (p) => p.amount));
    const balance = r2(net - paidOut);
    const kept = r2(gross - refunds);
    const vat = settings.vatRegistered ? r2(kept * 16 / 116) : 0;
    const levyPct = event ? Number(event.levyPct) || 0 : 0;
    const keptFees = r2(fees * (gross ? kept / gross : 0));
    const levy = r2((kept - keptFees) * levyPct / 100);
    const ended = event ? (event.status === 'ended' || event.status === 'cancelled' || (now || 0) > event.end) : true;
    const reservePct = ended ? 0 : Number(settings.reservePct) || 0;
    const reserve = r2(Math.max(0, net * reservePct / 100));
    const available = r2(Math.max(0, balance - reserve));
    const due = event && settings.settleHours ? event.end + settings.settleHours * 3600e3 : 0;
    const overdue = !!(due && now > due && balance > 0.5 && event.status !== 'cancelled');
    return { orders: os.length, gross, fees, refunds, charges, smsCost, net, paidOut, balance, vat, levyPct, levy, reservePct, reserve, available, due, overdue };
  };
  // Promoter commission: paid orders only, worked on the ticket price received excluding VAT and booking fees; refunded parts come off.
  const commission = (orders, promo, settings = {}) => {
    const os = orders.filter((o) => o.promoId === promo.id && o.status === 'paid' && o.total > 0);
    const sales = r2(sum(os, (o) => o.total - (o.fee || 0) - ((o.refund && o.refund.amount) || 0)));
    const exVat = settings.vatRegistered ? r2(sales * 100 / 116) : sales;
    return { orders: os.length, sales, exVat, due: r2(exVat * (promo.commissionPct || 0) / 100) };
  };

  /* ---------- after-sale changes ---------- */
  // Transfer: a new code goes to the new holder and the old one stops working. One transfer per ticket, closes when the event starts.
  const transferCheck = (t, event, now) => {
    if (!t) return 'Ticket not found';
    if (t.status === 'void') return 'This ticket is no longer valid';
    if (t.checkin) return 'This ticket has already been used at the gate';
    if (t.transferredFrom) return 'This ticket has already been transferred once';
    if (now >= event.start) return 'Transfers close when the event starts';
    return '';
  };
  // Bulk refund plan for a whole event or one ticket type. Checked-in tickets are never refunded automatically.
  // A mixed order gets back the share of what was paid for that ticket type (after its group and promo discounts).
  const bulkRefundPlan = ({ orders, tickets, eventId, typeId }) => {
    const items = [], skipped = [];
    orders.filter((o) => o.eventId === eventId && o.status === 'paid').forEach((o) => {
      const tk = tickets.filter((t) => t.orderId === o.id && t.status !== 'void' && (!typeId || t.typeId === typeId));
      if (!tk.length) return;
      if (tk.some((t) => t.checkin)) { skipped.push({ order: o, why: 'already checked in' }); return; }
      const lines = o.lines.filter((l) => !typeId || l.typeId === typeId);
      const allGross = sum(o.lines, (l) => l.unit * l.units) || 1;
      const part = sum(lines, (l) => l.unit * l.units);
      const paidTickets = o.total - (o.fee || 0) - ((o.refund && o.refund.amount) || 0);
      const whole = !typeId || lines.length === o.lines.length;
      const feeBack = whole ? (o.fee || 0) : r2((o.fee || 0) * part / allGross);
      const amount = o.total ? (whole ? r2(o.total - ((o.refund && o.refund.amount) || 0)) : r2(Math.min(paidTickets, (o.total - (o.fee || 0)) * part / allGross) + feeBack)) : 0;
      items.push({ order: o, tickets: tk.map((t) => t.id), amount, whole });
    });
    return { items, skipped, total: r2(sum(items, (i) => i.amount)), count: items.length };
  };
  // Postponed event: tickets stay valid for the new date; refunds on request until the window closes.
  const refundWindowOpen = (event, now) => !!(event.postponed && now <= event.postponed.refundUntil);
  // STK AccountReference: alphanumeric, at most 12 characters.
  const acctRef = (ref) => String(ref || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 12);

  const api = { TARIFF, charge, soldByType, unitsSold, typeState, eventAdmitted, findPromo, promoUses, promoCheck, heldByPhone, quote, scan, sync, statement, commission, transferCheck, bulkRefundPlan, refundWindowOpen, acctRef, r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EVL = api;
})(typeof window !== 'undefined' ? window : globalThis);
