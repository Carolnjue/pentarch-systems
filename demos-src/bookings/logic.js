/* Pentarch Bookings — availability, deposits, cancellation and waitlist rules. Pure functions shared by the app and the node checks. by Pentarch Systems */
(function (root) {
  'use strict';
  const MIN = 60e3, HOUR = 36e5, DAY = 864e5;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const ACTIVE = ['held', 'confirmed', 'arrived', 'completed'];
  const isActive = (b, now) => ACTIVE.includes(b.status) && !(b.status === 'held' && b.holdUntil && now > b.holdUntil);

  /* working time for one staff member on one day, minus breaks and time off: [[start,end], ...] in ms */
  const windows = (staff, day) => {
    const dow = new Date(day).getDay(); const out = [];
    (staff.hours[dow] || []).forEach(([a, b]) => { out.push([day + a * MIN, day + b * MIN]); });
    let res = out;
    const cut = (blocks, [s, e]) => blocks.flatMap(([a, b]) => (e <= a || s >= b ? [[a, b]] : [s > a ? [a, s] : null, e < b ? [e, b] : null].filter(Boolean)));
    (staff.breaks && staff.breaks[dow] || []).forEach(([a, b]) => { res = cut(res, [day + a * MIN, day + b * MIN]); });
    (staff.off || []).forEach((o) => { res = cut(res, [o.from, o.to]); });
    return res;
  };
  const overlaps = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
  /* most bookings using a resource at the same moment inside [start,end) — a bay is free again when the car leaves */
  const peak = (bs, start, end) => { const ov = bs.filter((b) => overlaps(start, end, b.start, b.end)); return Math.max(0, ...[start, ...ov.map((b) => b.start).filter((t) => t > start && t < end)].map((t) => ov.filter((b) => b.start <= t && t < b.end).length)); };
  /* can `service` start at `start` with `staff`? checks hours, other bookings (with buffers) and the shared resource (bays, rooms) */
  const fits = ({ service, staff, start, bookings, resources, now, ignoreId }) => {
    const end = start + service.dur * MIN, endB = end + (service.buffer || 0) * MIN;
    if (!staff || !service.staff.includes(staff.id)) return false;
    const w = windows(staff, sod(start)); if (!w.some(([a, b]) => start >= a && end <= b)) return false;
    const mine = bookings.filter((b) => b.id !== ignoreId && isActive(b, now));
    if (mine.some((b) => b.staffId === staff.id && overlaps(start, endB, b.start, b.end + (b.buffer || 0) * MIN))) return false;
    if (service.resource) { const r = resources.find((x) => x.id === service.resource); if (r && peak(mine.filter((b) => b.resourceId === r.id), start, end) >= r.count) return false; }
    return true;
  };
  /* bookable start times. staffId 'any' returns each time once, assigned to the least-busy staff member that day */
  /* closed days (public holidays, business closures): [{day, name}] */
  const closedOn = (day, closed) => (closed || []).find((c) => sod(c.day) === sod(day)) || null;
  /* length for this person (some staff take longer), or the chosen variant (e.g. braid length) */
  const durFor = (service, staffId, variantId) => { const v = variantId && (service.variants || []).find((x) => x.id === variantId); if (v) return v.dur; return (service.staffMins && service.staffMins[staffId]) || service.dur; };
  const priceFor = (service, variantId) => { const v = variantId && (service.variants || []).find((x) => x.id === variantId); return v ? v.price : service.price; };
  const slots = ({ service, staffId, day, staffList, bookings, resources, policy, now, client = false, ignoreId, closed, variantId }) => {
    if (closedOn(day, closed)) return [];
    const cands = staffList.filter((s) => service.staff.includes(s.id) && (staffId === 'any' || s.id === staffId));
    bookings = bookings.filter((b) => b.start < day + DAY + HOUR * 6 && b.end > day - HOUR * 6);
    const step = (policy.step || 15) * MIN; const out = new Map();
    const load = (s) => bookings.filter((b) => b.staffId === s.id && sod(b.start) === day && isActive(b, now)).length;
    const minStart = client ? now + (policy.minNotice || 0) * HOUR : now;
    if (client && day > sod(now) + (policy.maxAdvance || 60) * DAY) return [];
    cands.slice().sort((a, b) => load(a) - load(b)).forEach((s) => {
      if (s.dailyCap && load(s) >= s.dailyCap) return;
      const sv = { ...service, dur: durFor(service, s.id, variantId) };
      windows(s, day).forEach(([a, b]) => { for (let t = Math.ceil(a / step) * step; t + sv.dur * MIN <= b; t += step) { if (t < minStart || out.has(t)) continue; if (fits({ service: sv, staff: s, start: t, bookings, resources, now, ignoreId })) out.set(t, s.id); } });
    });
    return [...out.entries()].sort((x, y) => x[0] - y[0]).map(([start, sid]) => ({ start, staffId: sid }));
  };

  /* deposits and policy */
  // payer: 'cash' (M-Pesa/cash), 'sha' or 'insurer' — no deposit when a scheme or insurer pays (cover is confirmed at reception).
  const depositFor = (service, client, policy, payer, variantId) => {
    if (payer === 'sha' || payer === 'insurer') return { amount: 0, why: payer === 'sha' ? 'No deposit — SHA eligibility is confirmed at reception' : 'No deposit — insurer cover is confirmed at reception' };
    if (variantId) service = { ...service, price: priceFor(service, variantId) };
    if (client && policy.strictAfterNoShows && (client.noShows || 0) >= policy.strictAfterNoShows) return { amount: service.price, why: 'Full prepayment: earlier missed appointments' };
    const dp = service.deposit || { kind: 'none' };
    if (dp.kind === 'pct') return { amount: Math.round(service.price * dp.value / 100), why: dp.value + '% deposit' };
    if (dp.kind === 'fixed') return { amount: Math.min(service.price, dp.value), why: 'Deposit' };
    return { amount: 0, why: 'No deposit' };
  };
  const canBookOnline = (client, policy) => !(client && policy.blockAfterNoShows && (client.noShows || 0) >= policy.blockAfterNoShows);
  // one upcoming online booking per phone number per service, so one person cannot hold several slots
  const onlineCheck = ({ client, policy, bookings, serviceId, now }) => {
    if (!canBookOnline(client, policy)) return { ok: false, why: 'Online booking is closed for this number after missed appointments. Please call us to book.' };
    if (client && policy.onePerService && bookings.some((b) => b.clientId === client.id && b.serviceId === serviceId && b.start > now && ['held', 'confirmed'].includes(b.status) && isActive(b, now))) return { ok: false, why: 'You already have an upcoming booking for this service. Move that one instead of booking another.' };
    return { ok: true };
  };
  const cancelOutcome = (b, now, policy) => {
    const paid = b.deposit && b.deposit.paid ? b.deposit.paid : 0;
    if (now >= b.start) return { allowed: false, late: true, refund: 0, keep: 0, text: 'The appointment time has passed. Mark it completed or as a no-show instead.' };
    if (policy.alwaysRefund) return { allowed: true, late: false, refund: paid, keep: 0, text: paid ? `Deposit of ${paid} refunded in full.` : 'Cancelled, no charge.' };
    const hrs = (b.start - now) / HOUR;
    if (hrs >= policy.freeCancelHours) return { allowed: true, late: false, refund: paid, keep: 0, text: paid ? `Free cancellation: the ${paid} deposit is refunded.` : 'Free cancellation.' };
    return { allowed: true, late: true, refund: policy.lateCancelKeepsDeposit ? 0 : paid, keep: policy.lateCancelKeepsDeposit ? paid : 0, text: `Less than ${policy.freeCancelHours} hours before the appointment: ${policy.lateCancelKeepsDeposit && paid ? 'the deposit is kept.' : 'no charge.'}` };
  };
  const rescheduleCheck = (b, now, policy) => {
    if (!['held', 'confirmed'].includes(b.status)) return { ok: false, why: 'Only upcoming bookings can be moved' };
    if ((b.reschedules || 0) >= policy.maxReschedules) return { ok: false, why: `Already moved ${b.reschedules} times (limit ${policy.maxReschedules})` };
    if ((b.start - now) / HOUR < policy.rescheduleCutoffHours) return { ok: false, why: `Online changes close ${policy.rescheduleCutoffHours} hours before the appointment. Call the business.` };
    return { ok: true };
  };
  const balanceDue = (b) => r2(b.price - ((b.deposit && b.deposit.paid) || 0) - ((b.payment && b.payment.amount) || 0));

  /* weekly series (tutors, physio): same time each week; dates that are closed or taken are reported, not booked */
  const series = ({ start, weeks, check }) => { const ok = [], skip = []; for (let i = 0; i < weeks; i++) { const t = start + i * 7 * DAY; const why = check ? check(t) : ''; (why ? skip : ok).push(why ? { start: t, why } : t); } return { ok, skip }; };
  const seriesFuture = (bookings, seriesId, from) => bookings.filter((b) => b.seriesId === seriesId && b.start >= from && ['held', 'confirmed'].includes(b.status));
  /* no-shows by weekday, Monday first */
  const noShowsByDay = (bookings) => [1, 2, 3, 4, 5, 6, 0].map((dw) => { const bs = bookings.filter((b) => new Date(b.start).getDay() === dw && ['completed', 'no_show'].includes(b.status)); const ns = bs.filter((b) => b.status === 'no_show').length; return { dow: dw, total: bs.length, noShows: ns, rate: bs.length ? ns / bs.length : 0 }; });

  /* waitlist */
  const partOf = (t) => { const h = new Date(t).getHours(); return h < 12 ? 'morning' : h < 16 ? 'afternoon' : 'evening'; };
  const waitMatches = ({ serviceId, staffId, start }, waitlist) => waitlist.filter((w) => w.status === 'waiting' && w.serviceId === serviceId && (w.staffId === 'any' || w.staffId === staffId) && sod(start) >= w.from && sod(start) <= w.to && (w.part === 'any' || w.part === partOf(start))).sort((a, b) => a.created - b.created);

  /* reminders due now: rules [{hours, channel}], booking.sent {hours:true}. A booking made inside a reminder's window skips it (the confirmation covers it). */
  const remindersDue = (bookings, rules, now) => { const out = []; bookings.filter((b) => b.status === 'confirmed' && b.start > now).forEach((b) => rules.forEach((r) => { if (!(b.sent || {})[r.hours] && b.start - now <= r.hours * HOUR && (b.created || 0) <= b.start - r.hours * HOUR) out.push({ b, r }); })); return out; };

  /* reports */
  const report = ({ bookings, staffList, from, to, now }) => {
    const inR = bookings.filter((b) => b.start >= from && b.start < to);
    const by = (s) => inR.filter((b) => b.status === s);
    const done = by('completed'), ns = by('no_show'), canc = by('cancelled');
    const revenue = r2(done.reduce((s, b) => s + b.price, 0));
    const forfeited = r2([...ns, ...canc].reduce((s, b) => s + ((b.deposit && b.deposit.forfeited) || 0), 0));
    const refunded = r2(canc.reduce((s, b) => s + ((b.deposit && b.deposit.refunded) || 0), 0));
    const held = r2(bookings.filter((b) => ['confirmed', 'arrived'].includes(b.status) && b.start >= now).reduce((s, b) => s + ((b.deposit && b.deposit.paid) || 0), 0));
    const util = staffList.map((st) => { let work = 0; for (let d = sod(from); d < to; d += DAY) windows(st, d).forEach(([a, b]) => (work += b - a)); const booked = inR.filter((b) => b.staffId === st.id && ['confirmed', 'arrived', 'completed', 'no_show'].includes(b.status)).reduce((s, b) => s + (b.end - b.start), 0); return { id: st.id, name: st.name, work, booked, pct: work ? booked / work : 0 }; });
    const noShowRate = done.length + ns.length ? ns.length / (done.length + ns.length) : 0;
    return { total: inR.length, completed: done.length, noShows: ns.length, cancelled: canc.length, lateCancels: canc.filter((b) => b.late).length, revenue, forfeited, refunded, held, util, noShowRate };
  };

  const api = { MIN, HOUR, DAY, sod, windows, peak, fits, closedOn, durFor, priceFor, slots, isActive, depositFor, canBookOnline, onlineCheck, series, seriesFuture, noShowsByDay, cancelOutcome, rescheduleCheck, balanceDue, partOf, waitMatches, remindersDue, report, r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKL = api;
})(typeof window !== 'undefined' ? window : globalThis);
