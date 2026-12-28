// Pentarch Charge: independent checks of pricing, VAT, settlement, utilisation, uptime and the sample data. Run: node demos-src/charge/test/check-charge.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const js = path.resolve(here, '../../../demos/charge/js');
const CH = require(path.join(js, 'logic.js'));
const DATA = require(path.join(js, 'data.js'));
let pass = 0, fail = 0;
const eq = (name, got, want, tol = 0.011) => { const ok = typeof want === 'number' ? Math.abs(got - want) <= tol : JSON.stringify(got) === JSON.stringify(want); if (ok) pass++; else { fail++; console.log('FAIL', name, 'got', got, 'want', want); } };
const ok = (name, c) => { if (c) pass++; else { fail++; console.log('FAIL', name); } };

// VAT: prices include 16%
eq('vat 116 net', CH.vatSplit(116).net, 100); eq('vat 116 vat', CH.vatSplit(116).vat, 16); eq('vat 300', CH.vatSplit(300).vat, 41.38); eq('vat parts add', CH.vatSplit(300).net + CH.vatSplit(300).vat, 300);

const s = { tariffs: { AC: { peak: 38, offPeak: 30 }, DC: { peak: 48, offPeak: 40 } }, offPeakFrom: 1320, offPeakTo: 360, idleGraceMin: 15, idleFeePerMin: 10, sessionFee: 0, swapPricing: 'flat', swapFlat: 300, swapPerKwh: 120, swapMin: 100, sohRetire: 80, gridPeak: 16, gridOff: 8 };
const at = (h, m = 0) => new Date(2026, 11, 27, h, m).getTime();
// off-peak window crosses midnight
ok('22:00 off-peak', CH.isOffPeak(at(22), s)); ok('05:59 off-peak', CH.isOffPeak(at(5, 59), s)); ok('06:00 peak', !CH.isOffPeak(at(6), s)); ok('21:59 peak', !CH.isOffPeak(at(21, 59), s));
eq('DC peak price', CH.kwhPrice('DC', at(14), s), 48); eq('AC off-peak price', CH.kwhPrice('AC', at(23), s), 30);

// EPRA time-of-use calendar
const se2 = Object.assign({}, s, { touMode: 'epra' });
ok('EPRA Sunday noon off-peak', CH.isOffPeak(new Date(2026, 11, 27, 12).getTime(), se2));
ok('EPRA Saturday 10:00 peak', !CH.isOffPeak(new Date(2026, 11, 19, 10).getTime(), se2)); ok('EPRA Saturday 15:00 off-peak', CH.isOffPeak(new Date(2026, 11, 19, 15).getTime(), se2));
ok('EPRA Monday 10:00 peak', !CH.isOffPeak(new Date(2026, 11, 21, 10).getTime(), se2)); ok('EPRA Monday 23:00 off-peak', CH.isOffPeak(new Date(2026, 11, 21, 23).getTime(), se2));
ok('EPRA public holiday treated as Saturday', CH.isOffPeak(new Date(2026, 11, 25, 15).getTime(), se2) && !CH.isOffPeak(new Date(2026, 11, 25, 10).getTime(), se2));
// idle cap and prepaid
eq('idle fee capped', CH.sessionCost({ kind: 'AC', kwh: 10, idleMin: 200, start: at(12) }, Object.assign({}, s, { idleFeeCap: 500 })).idle, 500);
eq('prepaid max kWh', CH.maxKwhFor(1000, 50), 20);
eq('day pass bought', CH.swapPrice(95, 20, 3.07, Object.assign({}, s, { dayPass: 350 }), { buyPass: true }).gross, 350);
eq('day pass swap free', CH.swapPrice(95, 20, 3.07, s, { passToday: true }).gross, 0);
ok('fault owner known', CH.FAULT_OWNER.ConnectorLockFailure.startsWith('Driver'));
// sessions
let c = CH.sessionCost({ kind: 'DC', kwh: 30, idleMin: 10, start: at(14) }, s);
eq('DC energy', c.energy, 1440); eq('DC idle within grace', c.idle, 0); eq('DC total', c.total, 1440); eq('DC VAT', c.vat, 198.62);
c = CH.sessionCost({ kind: 'AC', kwh: 12.5, idleMin: 40, start: at(23, 30) }, s);
eq('AC off-peak energy', c.energy, 375); eq('AC idle billable minutes', c.idleBill, 25); eq('AC idle fee', c.idle, 250); eq('AC total', c.total, 625);
c = CH.sessionCost({ kind: 'DC', kwh: 20, idleMin: 0, start: at(23), rate: 48 }, s);
eq('stored rate wins', c.energy, 960);
eq('session fee added', CH.sessionCost({ kind: 'AC', kwh: 10, idleMin: 0, start: at(12) }, Object.assign({}, s, { sessionFee: 50 })).total, 430);

// swaps
eq('flat swap', CH.swapPrice(95, 20, 3.07, s).gross, 300); eq('flat swap VAT', CH.swapPrice(95, 20, 3.07, s).vat, 41.38); eq('flat swap energy', CH.swapPrice(95, 20, 3.07, s).usedKwh, 2.3);
const se = Object.assign({}, s, { swapPricing: 'energy' });
eq('energy swap price', CH.swapPrice(95, 20, 3.07, se).gross, Math.round(2.3 * 120)); eq('energy swap minimum', CH.swapPrice(95, 80, 3.07, se).gross, 100); eq('energy swap never negative', CH.swapPrice(50, 60, 3.07, se).usedKwh, 0);

// battery pick and health
const bats = [{ id: 'a', soc: 92, soh: 90, status: 'in service' }, { id: 'b', soc: 99, soh: 85, status: 'in service' }, { id: 'c', soc: 99, soh: 95, status: 'in service' }, { id: 'd', soc: 80, soh: 99, status: 'in service' }, { id: 'e', soc: 100, soh: 70, status: 'retired' }];
const slots = bats.map((b, i) => ({ n: i + 1, batteryId: b.id }));
eq('picks fullest, healthiest', CH.pickBattery(slots, bats, 90).b.id, 'c'); eq('none below minimum', CH.pickBattery([{ n: 1, batteryId: 'd' }], bats, 90), null); eq('never hands out retired', CH.pickBattery([{ n: 1, batteryId: 'e' }], bats, 90), null);
eq('health retire', CH.batteryHealth({ soh: 79.9, status: 'in service' }, s).k, 'retire'); eq('health watch', CH.batteryHealth({ soh: 83, status: 'in service' }, s).k, 'watch'); eq('health ok', CH.batteryHealth({ soh: 90, status: 'in service' }, s).k, 'ok');

// utilisation and uptime
eq('utilisation', CH.utilisation(720, 2, 1440), 25);
const T0 = at(0), T1 = at(0) + 864e5 * 10;
const tks = [{ assetId: 'X', source: 'Charger fault (OCPP)', t: T0 + 864e5, resolvedAt: T0 + 864e5 + 6 * 3600e3 }, { assetId: 'X', source: 'Rider report', t: T0 + 2 * 864e5, resolvedAt: T0 + 3 * 864e5 }, { assetId: 'X', source: 'Charger fault (OCPP)', t: T1 - 3600e3, resolvedAt: null }];
const u = CH.uptime('X', tks, T0, T1);
eq('downtime minutes', u.downMin, 420); eq('uptime pct', u.pct, Math.round((1 - 7 / 240) * 10000) / 100);

// charge step tapers above 80% on DC
const a = CH.chargeStep(50, 60, 50, 6, true), b2 = CH.chargeStep(90, 60, 50, 6, true);
eq('step kWh', a.kwh, 5); ok('taper above 80', b2.kwh < a.kwh); eq('never past 100', CH.chargeStep(99.5, 60, 50, 60, false).soc, 100);

// settlement
const host = { id: 'H', share: { swap: 10, ac: 15, dc: 12 }, meter: 'host', rentMonthly: 5000 };
const stations = [{ id: 'S', hostId: 'H' }, { id: 'O', hostId: 'Z' }];
const stats = [{ date: '2026-11-03', stationId: 'S', swapRevenue: 11600, acRevenue: 2320, dcRevenue: 5800, gridKwh: 100, gridKwhOff: 25 }, { date: '2026-11-04', stationId: 'S', swapRevenue: 0, acRevenue: 0, dcRevenue: 0, gridKwh: 0, gridKwhOff: 0 }, { date: '2026-11-03', stationId: 'O', swapRevenue: 99999, acRevenue: 0, dcRevenue: 0, gridKwh: 500, gridKwhOff: 0 }, { date: '2026-12-01', stationId: 'S', swapRevenue: 99999, acRevenue: 0, dcRevenue: 0, gridKwh: 5, gridKwhOff: 0 }];
const st = CH.settlement(host, stations, stats, s, '2026-11-01', '2026-11-30');
eq('swap share on net of VAT', st.streams.find((x) => x.k === 'swap').share, 1000); eq('ac share', st.streams.find((x) => x.k === 'ac').share, 300); eq('dc share', st.streams.find((x) => x.k === 'dc').share, 600);
eq('share total', st.shareTotal, 1900); eq('electricity rate blended', st.elecRate, 14); eq('reimburse', st.reimburse, 1400); eq('payable', st.payable, 1900 + 1400 + 5000);
eq('operator meter: no reimbursement', CH.settlement(Object.assign({}, host, { meter: 'operator' }), stations, stats, s, '2026-11-01', '2026-11-30').reimburse, 0);

// sample data
const d = DATA.seed(Date.parse('2026-12-27T10:30:00+03:00'));
ok('10 stations', d.stations.length === 10); ok('November settlements', d.settlements.length === 10);
d.settlements.forEach((x) => { eq(`${x.no} payable`, x.payable, x.shareTotal + x.reimburse + x.rent, 0.02); eq(`${x.no} share`, x.shareTotal, x.streams.reduce((a2, y) => a2 + y.share, 0), 0.05); x.streams.forEach((y) => eq(`${x.no} ${y.k} vat parts`, y.net + y.vat, y.gross, 0.02)); });
// detailed days add up to the daily stats
const days = [...new Set(d.swaps.map((x) => new Date(x.t).toISOString().slice(0, 10)))];
const localDay = (t) => { const z = new Date(t); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
d.stations.forEach((stn) => {
  const detDays = [...new Set(d.swaps.filter((x) => x.stationId === stn.id).map((x) => localDay(x.t)))];
  detDays.forEach((dt) => { const sw = d.swaps.filter((x) => x.stationId === stn.id && localDay(x.t) === dt); const row = d.stats.find((x) => x.stationId === stn.id && x.date === dt); eq(`${stn.id} ${dt} swaps`, row.swaps, sw.length); eq(`${stn.id} ${dt} swap revenue`, row.swapRevenue, sw.reduce((a2, x) => a2 + x.price, 0), 0.05); });
  const sesDays = [...new Set(d.sessions.filter((x) => x.stationId === stn.id && x.status === 'completed').map((x) => localDay(x.start)))];
  sesDays.forEach((dt) => { const ss = d.sessions.filter((x) => x.stationId === stn.id && x.status === 'completed' && localDay(x.start) === dt); const row = d.stats.find((x) => x.stationId === stn.id && x.date === dt); eq(`${stn.id} ${dt} session revenue`, row.acRevenue + row.dcRevenue, ss.reduce((a2, x) => a2 + x.total, 0), 0.05); eq(`${stn.id} ${dt} kWh`, row.acKwh + row.dcKwh, ss.reduce((a2, x) => a2 + x.kwh, 0), 0.05); });
});
// every completed session is priced by the rule
d.sessions.filter((x) => x.status === 'completed').slice(0, 120).forEach((x) => eq(`${x.id} total`, x.total, CH.sessionCost({ kind: x.kind, kwh: x.kwh, idleMin: x.idleMin, start: x.start, rate: x.rate }, d.settings).total));
// wallets never go negative, and balances follow the ledger
ok('no negative wallet balance', d.wallet.every((w) => w.after >= -0.001));
d.riders.slice(0, 40).forEach((r) => { const tx = d.wallet.filter((w) => w.riderId === r.id); if (!tx.length) return; const last = tx[tx.length - 1]; eq(`${r.id} wallet = last balance`, r.wallet, last.after, 0.02); });
// battery locations are consistent
const held = new Set(); d.riders.filter((r) => r.batteryId).forEach((r) => { const b = d.batteries.find((x) => x.id === r.batteryId); ok(`${r.id} battery points back`, b.loc.kind === 'rider' && b.loc.riderId === r.id); ok(`${b.id} held once`, !held.has(b.id)); held.add(b.id); });
d.cabinets.forEach((cab) => cab.slots.forEach((sl) => { if (!sl.batteryId) return; const b = d.batteries.find((x) => x.id === sl.batteryId); ok(`${b.id} slot points back`, b.loc.kind === 'slot' && b.loc.cabinetId === cab.id && b.loc.slot === sl.n); ok(`${b.id} not also with a rider`, !held.has(b.id)); }));
ok('every battery in exactly one place', d.batteries.every((b) => ['rider', 'slot', 'workshop', 'retired'].includes(b.loc.kind)));
ok('swaps hand out charged batteries', d.swaps.every((x) => x.outSoc >= d.settings.minSocOut));
// connector state matches live sessions
d.sessions.filter((x) => x.status === 'charging').forEach((x) => { const cp = d.chargers.find((y) => y.id === x.chargerId); const k = cp.connectors.find((y) => y.id === x.connectorId); ok(`${x.id} connector charging`, k.status === 'Charging' && k.sessionId === x.id); });

// fleet accounts: billed to the account, never the wallet; invoices add up
const iso = (t) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
ok('account riders exist', d.riders.some((r) => r.accountId));
ok('account swaps billed to account', d.swaps.filter((x) => d.riders.find((r) => r.id === x.riderId).accountId).every((x) => x.billedTo));
ok('account usage not in wallets', d.wallet.every((w) => !d.swaps.some((x) => x.id === w.ref && x.billedTo) && !d.sessions.some((x) => x.id === w.ref && x.billedTo)));
d.accounts.forEach((a) => { const inv = CH.accountInvoice(a, d.swaps, d.sessions, '2000-01-01', '2100-01-01', iso);
  eq(`${a.id} gross = swaps + sessions`, inv.gross, inv.swapTotal + inv.sessTotal); eq(`${a.id} discount`, inv.discount, Math.round(inv.gross * a.discountPct) / 100, 0.011); eq(`${a.id} due`, inv.due, inv.gross - inv.discount); eq(`${a.id} VAT parts`, inv.net + inv.vat, inv.due); });
d.invoices.forEach((x) => { eq(`${x.no} gross`, x.gross, x.swapTotal + x.sessTotal); eq(`${x.no} due`, x.due, x.gross - x.discount); eq(`${x.no} VAT`, x.vat, CH.vatSplit(x.due).vat); ok(`${x.no} swaps priced flat`, !x.swaps || x.swapTotal === x.swaps * d.settings.swapFlat); });
const accT = { id: 'X', discountPct: 10 }; const swT = [{ billedTo: 'X', t: new Date(2026, 11, 2, 9).getTime(), price: 300 }, { billedTo: 'X', t: new Date(2026, 11, 9, 9).getTime(), price: 300 }, { billedTo: 'Y', t: new Date(2026, 11, 2, 9).getTime(), price: 300 }]; const seT = [{ billedTo: 'X', status: 'completed', start: new Date(2026, 11, 3, 9).getTime(), total: 1160 }, { billedTo: 'X', status: 'charging', start: new Date(2026, 11, 3, 9).getTime(), total: 999 }];
const invT = CH.accountInvoice(accT, swT, seT, '2026-12-01', '2026-12-07', iso);
eq('invoice window swaps', invT.swaps, 1); eq('invoice ignores running session', invT.sessions, 1); eq('invoice gross', invT.gross, 1460); eq('invoice discount 10%', invT.discount, 146); eq('invoice due', invT.due, 1314); eq('invoice VAT', invT.vat, 181.24);
eq('month spend', CH.accountMonthSpend(accT, swT, seT, '2026-12', iso), 1760);

// station compliance register
const stT = { docs: { licence: { ref: 'L', expiry: '2027-01-10' }, completion: { ref: 'C', nextInspection: '2026-12-20' }, installer: { ref: 'I', expiry: '2028-01-01' }, permit: { ref: 'P', expiry: '2026-12-31' }, eia: { ref: 'E' }, fire: {} } };
const cT = CH.stationCompliance(stT, [{ id: 'CP-1', kebs: 'K1' }, { id: 'CP-2', kebs: '' }], { id: 'CAB-1', kebs: 'K2' }, '2026-12-27', 30);
eq('compliance expired', cT.expired, 1); eq('compliance due (licence 14 days, permit 4 days)', cT.due, 2); eq('compliance missing (fire, KEBS CP-2)', cT.missing, 2); ok('compliance not ok', !cT.ok); eq('compliance items', cT.items.length, 9);
eq('licence days left', cT.items[0].left, 14);
d.stations.forEach((st) => { const c = CH.stationCompliance(st, d.chargers.filter((x) => x.stationId === st.id), d.cabinets.find((x) => x.stationId === st.id), iso(Date.now()), 30); ok(`${st.id} register has core documents`, c.items.filter((x) => x.kind !== 'kebs').length === 6); });
ok('seed has an expired document', d.stations.some((st) => CH.stationCompliance(st, d.chargers.filter((x) => x.stationId === st.id), d.cabinets.find((x) => x.stationId === st.id), iso(Date.now()), 30).expired));
ok('seed has a charger missing KEBS approval', d.chargers.some((c) => !c.kebs));
ok('technicians hold licences', d.techs.every((t) => t.licence && t.licence.ref && t.licence.expiry));

// dormant batteries: listed, never locked
const dz = CH.dormantRiders(d.riders, Date.now(), 5);
ok('dormant riders listed', dz.length >= 3); ok('dormant riders hold batteries', dz.every((x) => x.rider.batteryId)); ok('dormant batteries not locked', dz.every((x) => d.batteries.find((b) => b.id === x.rider.batteryId).status === 'in service'));
ok('dormant sorted longest first', dz.every((x, i) => !i || dz[i - 1].days >= x.days));
eq('dormant threshold', CH.dormantRiders([{ batteryId: 'B', lastSwapAt: 1 }, { batteryId: 'B2', lastSwapAt: 4.9 * 864e5 }, { batteryId: null, lastSwapAt: 0 }], 10 * 864e5, 5).length, 2);

// retired batteries keep their handover record
d.batteries.filter((b) => b.status === 'retired').forEach((b) => { ok(`${b.id} retired record`, b.retired && b.retired.date); if (b.retired.handover) ok(`${b.id} handover licences`, /^NEMA\//.test(b.retired.handover.licence) && /^NEMA\//.test(b.retired.handover.transporter)); });

console.log(`Pentarch Charge checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
