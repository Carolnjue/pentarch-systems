// Pentarch Fleet: independent checks of the money and rule calculations. Run: node demos-src/fleet/test/check-fleet.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const js = path.resolve(here, '../../../demos/fleet/js');
const FL = require(path.join(js, 'logic.js'));
const DATA = require(path.join(js, 'data.js'));

let pass = 0, fail = 0;
const eq = (name, got, want, tol = 0.011) => { const ok = typeof want === 'number' ? Math.abs(got - want) <= tol : JSON.stringify(got) === JSON.stringify(want); if (ok) pass++; else { fail++; console.log('FAIL', name, 'got', got, 'want', want); } };
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };

// M-Pesa Buy Goods charge
eq('till 100', FL.tillCharge(100), 0); eq('till 500', FL.tillCharge(500), 0); eq('till 501', FL.tillCharge(501), 2.76); eq('till 600', FL.tillCharge(600), 3.3);
eq('till 36,363', FL.tillCharge(36363), 200); eq('till 80,000 cap', FL.tillCharge(80000), 200);

// daily result
const settings = { crewWages: { driver: 1000, conductor: 700 }, levies: [] };
const vT = { id: 'X', payModel: 'target', target: 5000, seats: 14, driverId: 'd', conductorId: 'c' };
let r = FL.dayResult({ worked: true, mpesa: 9000, cash: 3000, fuelCash: 5000 }, vT, settings);
eq('target gross', r.gross, 12000); eq('target net', r.net, 7000); eq('target crew share', r.crewPay, 2000); eq('target owner', r.ownerShare, 5000); eq('target shortfall', r.shortfall, 0);
r = FL.dayResult({ worked: true, mpesa: 6000, cash: 1000, fuelCash: 3200 }, vT, settings);
eq('short net', r.net, 3800); eq('short amount', r.shortfall, 1200); eq('short owner not charged', r.ownerShare, 3800); eq('short crew', r.crewPay, 0);
r = FL.dayResult({ worked: true, mpesa: 6000, cash: 1000, fuelCash: 3200, shortfallCharged: true }, vT, settings);
eq('short owner charged', r.ownerShare, 5000);
const vS = { id: 'Y', payModel: 'salary', target: 0, seats: 14, driverId: 'd', conductorId: 'c', expectedNet: 4500 };
r = FL.dayResult({ worked: true, mpesa: 9000, cash: 2000, fuelCash: 4000 }, vS, settings);
eq('salary crew', r.crewPay, 1700); eq('salary owner', r.ownerShare, 5300); eq('salary variance', r.variance, 800);
eq('off day', FL.dayResult({ worked: false, mpesa: 0, cash: 0 }, vT, settings).ownerShare, 0);

// levies
const v = { seats: 14, insurancePremium: 120000, loanMonthly: 30000 };
eq('levy day', FL.levyAmount({ basis: 'day', amount: 150 }, v, 26, 30, 30, 0), 3900);
eq('levy month pro-rata', FL.levyAmount({ basis: 'month', amount: 4500 }, v, 10, 15, 30, 0), 2250);
eq('levy seat', FL.levyAmount({ basis: 'seat', amount: 60 }, v, 10, 31, 31, 0), 840);
eq('levy insurance', FL.levyAmount({ basis: 'insurance', amount: 0 }, v, 10, 30, 30, 0), 10000);
eq('levy loan half', FL.levyAmount({ basis: 'loan', amount: 0 }, v, 10, 15, 30, 0), 15000);
eq('levy pct', FL.levyAmount({ basis: 'pct', amount: 2 }, v, 10, 30, 30, 100000), 2000);

// documents and service
eq('doc expired', FL.docStatus('2026-12-20', '2026-12-27', 30).k, 'expired'); eq('doc today', FL.docStatus('2026-12-27', '2026-12-27', 30).k, 'due');
eq('doc due 30', FL.docStatus('2027-01-26', '2026-12-27', 30).k, 'due'); eq('doc ok 31', FL.docStatus('2027-01-27', '2026-12-27', 30).k, 'ok'); eq('doc missing', FL.docStatus('', '2026-12-27', 30).k, 'missing');
eq('service overdue', FL.serviceStatus({ lastServiceKm: 100000, serviceIntervalKm: 5000, odo: 105100 }).k, 'overdue');
eq('service due', FL.serviceStatus({ lastServiceKm: 100000, serviceIntervalKm: 5000, odo: 104300 }).k, 'due');
eq('service ok', FL.serviceStatus({ lastServiceKm: 100000, serviceIntervalKm: 5000, odo: 104100 }).k, 'ok');

// speeding bands (Traffic (Minor Offences) Rules list)
eq('speed 84', FL.speedingFine(84, 80).amount, 0); eq('speed 86', FL.speedingFine(86, 80).amount, 500); eq('speed 90', FL.speedingFine(90, 80).amount, 500);
eq('speed 91', FL.speedingFine(91, 80).amount, 3000); eq('speed 100', FL.speedingFine(100, 80).amount, 10000); eq('speed 101 court', FL.speedingFine(101, 80).amount, null);

// fuel analysis
const fv = { id: 'F', kmplNorm: 9, tankL: 70 };
const fe = [{ id: 'a', vehicleId: 'F', t: 1 * 864e5, odo: 1000, litres: 30 }, { id: 'b', vehicleId: 'F', t: 2 * 864e5, odo: 1270, litres: 30 }, { id: 'c', vehicleId: 'F', t: 3 * 864e5, odo: 1540, litres: 40 }, { id: 'd', vehicleId: 'F', t: 4 * 864e5, odo: 1500, litres: 20 }, { id: 'e', vehicleId: 'F', t: 5 * 864e5, odo: 2400, litres: 75 }];
const fa = FL.fuelAnalysis(fe, fv, 15);
eq('fuel first no km', fa[0].km, null); eq('fuel kmpl', fa[1].kmpl, 9); eq('fuel ok no flag', fa[1].flags.length, 0);
eq('fuel excess', fa[2].excessL, 10); ok('fuel excess flagged', fa[2].flags.some((f) => f.includes('more than')));
ok('fuel odometer back flagged', fa[3].flags.some((f) => f.includes('Odometer')));
ok('fuel over tank flagged', fa[4].flags.some((f) => f.includes('tank')));
ok('second fill within two hours flagged', FL.fuelAnalysis([{ id: 'p', vehicleId: 'F', t: 0, odo: 100, litres: 20 }, { id: 'q', vehicleId: 'F', t: 3600e3, odo: 120, litres: 15 }], fv, 15)[1].flags.some((f) => f.includes('two hours')));
const fm = FL.fuelMonth({ id: 'F', fuelLimitL: 50, fuelLimitKes: 9000 }, [{ vehicleId: 'F', date: '2026-12-02', litres: 30, amount: 6000 }, { vehicleId: 'F', date: '2026-12-09', litres: 25, amount: 5000 }, { vehicleId: 'F', date: '2026-11-30', litres: 99, amount: 1 }], '2026-12');
eq('fuel month litres', fm.litres, 55); ok('fuel month over litre limit', fm.overL && fm.overKes);
eq('work ticket km', FL.workTicketCharge({ odoOut: 1000, odoIn: 1250, ratePerKm: 140 }).km, 250); eq('work ticket charge', FL.workTicketCharge({ odoOut: 1000, odoIn: 1250, ratePerKm: 140 }).charge, 35000);

// job VAT
const data0 = { garages: [{ id: 'G', vatRegistered: true }, { id: 'H', vatRegistered: false }] };
eq('job VAT', FL.jobTotals({ garageId: 'G', lines: [{ qty: 2, unit: 1000 }, { qty: 1, unit: 500 }] }, data0).total, 2900);
eq('job no VAT', FL.jobTotals({ garageId: 'H', lines: [{ qty: 2, unit: 1000 }] }, data0).total, 2000);

// sample data: statements add up and match an independent recalculation from raw collections
const d = DATA.seed(Date.parse('2026-12-27T10:30:00+03:00'));
ok('seed has 24 vehicles', d.vehicles.length === 24);
ok('seed has November statements', d.statements.length === 9);
let allNet = 0;
d.statements.forEach((s) => {
  s.lines.forEach((l) => {
    const veh = d.vehicles.find((x) => x.id === l.vehicleId);
    const cs = d.collections.filter((c) => c.vehicleId === veh.id && c.date >= s.from && c.date <= s.to && c.worked);
    let gross = 0, fuel = 0, crew = 0, rec = 0;
    cs.forEach((c) => { const g = c.mpesa + c.cash; const n = g - c.fuelCash; gross += g; fuel += c.fuelCash; if (veh.payModel === 'target') { crew += Math.max(0, n - veh.target); if (c.shortfallCharged) rec += Math.max(0, veh.target - n); } else crew += 1700; });
    eq(`${l.reg} gross`, l.gross, gross, 0.5); eq(`${l.reg} fuel`, l.fuel, fuel, 0.5); eq(`${l.reg} crew`, l.crewPay, crew, 0.5); eq(`${l.reg} recovered`, l.recovered, rec, 0.5);
    const identity = l.gross - l.fuel - l.crewPay + l.recovered - l.tillCharges - l.leviesTotal - l.maint - l.finesTotal;
    eq(`${l.reg} net identity`, l.net, identity, 0.05);
    eq(`${l.reg} levies sum`, l.leviesTotal, l.levies.reduce((a, x) => a + x.amount, 0), 0.05);
    ok(`${l.reg} has 7 levy lines or fewer`, l.levies.length <= 7);
  });
  eq(`${s.no} net = sum of vehicles`, s.net, s.lines.reduce((a, l) => a + l.net, 0), 0.05);
  allNet += s.net;
});
ok('November net to owners positive', allNet > 0);
d.trips.filter((t) => t.manifest).forEach((t) => ok(`${t.id} manifest within seats`, t.manifest.length <= d.vehicles.find((v) => v.id === t.vehicleId).seats && new Set(t.manifest.map((m) => m.seat)).size === t.manifest.length));
ok('long-distance trips have manifests', d.trips.filter((t) => t.routeId === 'RNK').every((t) => t.manifest));
ok('only one day ran without a relief driver', d.trips.filter((t) => t.routeId === 'RNK' && !t.driver2Id).every((t) => t.date === d.trips.filter((x) => x.routeId === 'RNK' && !x.driver2Id)[0].date));

// revenue matrix total equals collections total for a 7-day window
const to = '2026-12-26', from = '2026-12-20';
const days = []; for (let x = from; x <= to; x = new Date(new Date(x + 'T12:00:00').getTime() + 864e5).toISOString().slice(0, 10)) days.push(x);
const matrix = d.vehicles.reduce((a, veh) => a + days.reduce((b, dt) => { const c = d.collections.find((x) => x.vehicleId === veh.id && x.date === dt); return b + (c && c.worked ? c.mpesa + c.cash : 0); }, 0), 0);
const direct = d.collections.filter((c) => c.date >= from && c.date <= to && c.worked).reduce((a, c) => a + c.mpesa + c.cash, 0);
eq('revenue matrix = collections', matrix, direct);

// cost per km identity
d.vehicles.slice(0, 6).forEach((veh) => { const c = FL.costPerKm(veh, d, from, to); eq(`${veh.reg} cost total`, c.total, c.fuelCost + c.maint + c.fines + c.insurance, 0.05); if (c.km) eq(`${veh.reg} per km`, c.perKm, c.total / c.km, 0.01); });

// idle summary
d.vehicles.slice(0, 6).forEach((veh) => { const s = FL.idleSummary(veh, d, from, to, 224.76); ok(`${veh.reg} idle <= engine`, s.idleH <= s.engineH); eq(`${veh.reg} idle cost`, s.cost, Math.round(s.litres * 224.76 * 100) / 100, 0.05); });

// till feed today matches the day record
d.vehicles.forEach((veh) => { const c = d.collections.find((x) => x.vehicleId === veh.id && x.date === '2026-12-27'); if (!c || !c.worked) return; const t = d.till.filter((x) => x.vehicleId === veh.id && x.status !== 'reversed'); eq(`${veh.reg} till sum`, c.mpesa, t.reduce((a, x) => a + x.amount, 0)); });

// fuel odometers rise
d.vehicles.forEach((veh) => { const f = d.fuel.filter((x) => x.vehicleId === veh.id).sort((a, b) => a.t - b.t); ok(`${veh.reg} odometers rise`, f.every((x, i) => i === 0 || x.odo >= f[i - 1].odo)); });

// payroll (independent of the app's function)
{ const p = FL.payslip(30000, '2026-12-31'); eq('payroll NSSF', p.nssf, 1800); eq('payroll SHIF', p.shif, 825); eq('payroll AHL', p.ahl, 450); eq('payroll PAYE', p.paye, 731.25); eq('payroll net', p.net, 26193.75); eq('payroll employer', p.employerCost, 32300); eq('payroll SHIF minimum', FL.payslip(8000, '2026-12-31').shif, 300); eq('payroll no PAYE below relief', FL.payslip(20000, '2026-12-31').paye, 0); eq('payroll NSSF cap', FL.payslip(200000, '2026-12-31').nssf, 6480); }
// driver scores
d.crew.filter((c) => c.role === 'driver').slice(0, 8).forEach((c) => { const sc = FL.driverScore(c.id, d, '2026-11-29', '2026-12-26'); ok(`${c.name} score range`, sc.score === null || (sc.score >= 50 && sc.score <= 100)); if (sc.km) eq(`${c.name} per 1000`, sc.per1000, Math.round(sc.speeding / sc.km * 1000 * 100) / 100); });
// weekly inspection due
eq('inspection due 7 days', FL.inspectionDue('X', [{ vehicleId: 'X', kind: 'weekly', date: '2026-12-20' }], '2026-12-27').due, '2026-12-27');
ok('one vehicle overdue for weekly inspection', d.vehicles.some((v) => FL.inspectionDue(v.id, d.inspections, '2026-12-27').due < '2026-12-27'));
// GPS simulation stays on the route and states are valid
d.routes.forEach((rt) => { const p = FL.prepRoute(rt); const lats = rt.path.map((x) => x[0]), lngs = rt.path.map((x) => x[1]); for (let k = 0; k < 50; k++) { const s = FL.simPos(p, k * 7.3e5, 17, 1, 12); ok(`${rt.code} pos in box`, s.pos.length === 2 && s.pos[0] >= Math.min(...lats) - 1e-9 && s.pos[0] <= Math.max(...lats) + 1e-9 && s.pos[1] >= Math.min(...lngs) - 1e-9 && s.pos[1] <= Math.max(...lngs) + 1e-9); ok(`${rt.code} state`, ['stage', 'moving', 'idle'].includes(s.state)); } });


// driving hours: two drivers share a trip's time; more than 8 hours is a breach
const hT = FL.driverHours([{ date: '2026-12-26', dep: 0, arr: 3 * 36e5, driverId: 'A', driver2Id: 'B' }, { date: '2026-12-26', dep: 4 * 36e5, arr: 10 * 36e5, driverId: 'A' }, { date: '2026-12-25', dep: 0, arr: 9 * 36e5, driverId: 'A' }], '2026-12-26');
eq('hours A', hT.find((x) => x.crewId === 'A').hours, 7.5); eq('hours B', hT.find((x) => x.crewId === 'B').hours, 1.5); ok('A near the limit', hT[0].state === 'near');
ok('9 hours is a breach', FL.driverHours([{ date: 'x', dep: 0, arr: 9 * 36e5, driverId: 'A' }], 'x')[0].state === 'breach');
ok('exactly 8 hours not a breach', FL.driverHours([{ date: 'x', dep: 0, arr: 8 * 36e5, driverId: 'A' }], 'x')[0].state === 'near');
const yd = d.trips.find((t) => t.routeId === 'RNK' && !t.driver2Id).date; ok('seed has one hours breach on the day without a relief driver', FL.driverHours(d.trips, yd).filter((x) => x.state === 'breach').length === 1);
// fuel card rules
const vc = { fuelCard: { status: 'active', perFillL: 100, hoursFrom: '05:00', hoursTo: '22:00' } };
ok('card: cash fill not checked', !FL.cardFlags({ paidBy: 'Cash from collections', litres: 500, t: new Date(2026, 11, 1, 23).getTime() }, vc).length);
eq('card: per-fill and hours flags', FL.cardFlags({ paidBy: 'Fuel card', litres: 120, t: new Date(2026, 11, 1, 23, 30).getTime() }, vc).length, 2);
ok('card: 22:00 is outside', FL.cardFlags({ paidBy: 'Fuel card', litres: 50, t: new Date(2026, 11, 1, 22, 0).getTime() }, vc).length === 1);
ok('card: 05:00 is inside', !FL.cardFlags({ paidBy: 'Fuel card', litres: 50, t: new Date(2026, 11, 1, 5, 0).getTime() }, vc).length);
ok('card: stopped card flags later fills only', FL.cardFlags({ paidBy: 'Fuel card', litres: 50, t: 2000 }, { fuelCard: { status: 'stopped', stoppedAt: 1000 } }).includes('Fill on a stopped card') && !FL.cardFlags({ paidBy: 'Fuel card', litres: 50, t: 500 }, { fuelCard: { status: 'stopped', stoppedAt: 1000 } }).length);
ok('every vehicle has a fuel card', d.vehicles.every((v) => v.fuelCard && v.fuelCard.perFillL === v.tankL));
// work ticket clash
const tk = [{ id: 'a', vehicleId: 'V1', status: 'Approved', depart: '2026-12-30T07:00', ret: '2026-12-30T18:00' }, { id: 'b', vehicleId: 'V1', status: 'Closed', depart: '2026-12-31T07:00', ret: '2026-12-31T18:00' }];
ok('clash found', FL.wtClash(tk, { id: 'n', depart: '2026-12-30T12:00', ret: '2026-12-30T20:00' }, 'V1').id === 'a');
ok('back-to-back is no clash', !FL.wtClash(tk, { id: 'n', depart: '2026-12-30T18:00', ret: '2026-12-30T20:00' }, 'V1'));
ok('closed ticket is no clash', !FL.wtClash(tk, { id: 'n', depart: '2026-12-31T08:00', ret: '2026-12-31T09:00' }, 'V1'));
ok('other vehicle is no clash', !FL.wtClash(tk, { id: 'n', depart: '2026-12-30T12:00', ret: '2026-12-30T20:00' }, 'V2'));
// crash report deadline
const cr = FL.crashReportDue({ type: 'Accident', date: '2026-12-25' }, new Date('2026-12-26T11:00:00').getTime()); ok('crash report due within 24 h', !cr.late && !cr.reported);
ok('crash report late after 24 h', FL.crashReportDue({ type: 'Accident', date: '2026-12-25' }, new Date('2026-12-26T13:00:00').getTime()).late);
ok('not an accident: no report', FL.crashReportDue({ type: 'Traffic fine', date: '2026-12-25' }, 0) === null);
ok('passenger and till phones are fictional', d.till.every((x) => /^0700 000 \d{3}$/.test(x.phone)) && d.trips.filter((t) => t.manifest).every((t) => t.manifest.every((m) => /^0700 000 \d{3}$/.test(m.phone))));


// county seasonal ticket by seats (KRA/Nairobi notice) and pay-by-the-5th status
const band = { basis: 'band', bands: [{ maxSeats: 14, amount: 3650 }, { maxSeats: 42, amount: 5280 }, { maxSeats: 62, amount: 7200 }] };
eq('band 14 seats full month', FL.levyAmount(band, { seats: 14 }, 20, 31, 31, 0), 3650); eq('band 33 seats full month', FL.levyAmount(band, { seats: 33 }, 20, 31, 31, 0), 5280); eq('band 50 seats half month', FL.levyAmount(band, { seats: 50 }, 10, 15, 30, 0), 3600);
ok('county paid this month', FL.countyTicket({ countyPaid: '2026-12' }, '2026-12-27', 5).k === 'ok'); ok('county due by the 5th', FL.countyTicket({ countyPaid: '2026-11' }, '2026-12-03', 5).k === 'due'); ok('county unpaid after the 5th', FL.countyTicket({ countyPaid: '2026-11' }, '2026-12-06', 5).k === 'expired');
ok('seed has one vehicle with an unpaid county ticket', d.vehicles.filter((v) => FL.countyTicket(v, '2026-12-27', 5).k !== 'ok').length === 1);

console.log(`Pentarch Fleet checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
