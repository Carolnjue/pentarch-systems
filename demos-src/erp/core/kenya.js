// Kenyan statutory rules used by payroll, invoicing and tax reports.
// Sources checked Dec 2026: KRA PAYE brochure 2026 (bands unchanged since Finance Act 2023; Finance Act 2026 made no band review),
// NSSF Year 4 notice (from 1 Feb 2026: LEL 9,000, UEL 108,000), SHIF 2.75% (min KES 300), AHL 1.5% + 1.5%,
// Tax Laws (Amendment) Act 2024: SHIF and AHL deductible before PAYE from 27 Dec 2024.
import { r2 } from './util.js';

export const PAYE_BANDS = [
  { upTo: 24000, rate: 0.10 },
  { upTo: 32333, rate: 0.25 },
  { upTo: 500000, rate: 0.30 },
  { upTo: 800000, rate: 0.325 },
  { upTo: Infinity, rate: 0.35 },
];
export const PERSONAL_RELIEF = 2400;
export const INSURANCE_RELIEF_RATE = 0.15;
export const INSURANCE_RELIEF_CAP = 5000;
export const PENSION_DEDUCTION_CAP = 30000; // monthly cap on allowable pension (incl. NSSF)
export const SHIF_RATE = 0.0275;
export const SHIF_MIN = 300;
export const AHL_RATE = 0.015;
export const NITA_PER_EMPLOYEE = 50;

// NSSF Act 2013 phased limits (effective from 1 Feb of each year)
export const NSSF_PHASES = [
  { from: '2024-02-01', lel: 7000, uel: 36000, label: 'Year 2 (Feb 2024)' },
  { from: '2025-02-01', lel: 8000, uel: 72000, label: 'Year 3 (Feb 2025)' },
  { from: '2026-02-01', lel: 9000, uel: 108000, label: 'Year 4 (Feb 2026)' },
];
export const NSSF_RATE = 0.06;
export function nssfPhase(dateIso, phases = NSSF_PHASES) {
  let p = phases[0];
  for (const ph of phases) if (dateIso >= ph.from) p = ph;
  return p;
}

export function payeBeforeRelief(taxable, bands = PAYE_BANDS) {
  let tax = 0, lower = 0;
  for (const b of bands) {
    if (taxable <= lower) break;
    const slice = Math.min(taxable, b.upTo) - lower;
    tax += slice * b.rate;
    lower = b.upTo;
  }
  return r2(tax);
}

// Full monthly computation. `e` carries the employee's pay items for the month.
export function computePayslip(e, periodEnd, rules = {}) {
  const bands = rules.bands || PAYE_BANDS;
  const phase = nssfPhase(periodEnd, rules.nssfPhases);
  const basic = r2(e.basic || 0);
  const allowances = r2((e.house || 0) + (e.transport || 0) + (e.otherAllowance || 0));
  const overtime = r2(e.overtime || 0);
  const bonus = r2(e.bonus || 0);
  const gross = r2(basic + allowances + overtime + bonus);
  const tier1 = r2(NSSF_RATE * Math.min(gross, phase.lel));
  const tier2 = r2(NSSF_RATE * Math.max(0, Math.min(gross, phase.uel) - phase.lel));
  const nssf = r2(tier1 + tier2);
  const shif = r2(Math.max(SHIF_MIN, SHIF_RATE * gross));
  const ahl = r2(AHL_RATE * gross);
  const pensionEmp = r2(e.pension || 0);
  const pensionAllowable = r2(Math.min(nssf + pensionEmp, PENSION_DEDUCTION_CAP));
  const taxable = r2(Math.max(0, gross - pensionAllowable - shif - ahl));
  const taxBeforeRelief = payeBeforeRelief(taxable, bands);
  const insuranceRelief = r2(Math.min(INSURANCE_RELIEF_RATE * (e.insurancePremium || 0), INSURANCE_RELIEF_CAP));
  const relief = r2(PERSONAL_RELIEF + insuranceRelief);
  const paye = r2(Math.max(0, taxBeforeRelief - relief));
  const otherDeductions = r2((e.sacco || 0) + (e.loan || 0) + (e.advance || 0) + (e.helb || 0));
  const totalDeductions = r2(nssf + shif + ahl + paye + pensionEmp + otherDeductions);
  const net = r2(gross - totalDeductions);
  const nssfEr = nssf; // employer matches tiers I and II
  const ahlEr = ahl;
  const nita = NITA_PER_EMPLOYEE;
  const employerCost = r2(gross + nssfEr + ahlEr + nita);
  return { basic, allowances, house: r2(e.house || 0), transport: r2(e.transport || 0), otherAllowance: r2(e.otherAllowance || 0), overtime, bonus, gross,
    tier1, tier2, nssf, shif, ahl, pensionEmp, pensionAllowable, taxable, taxBeforeRelief, personalRelief: PERSONAL_RELIEF, insuranceRelief, relief, paye,
    sacco: r2(e.sacco || 0), loan: r2(e.loan || 0), advance: r2(e.advance || 0), helb: r2(e.helb || 0), otherDeductions, totalDeductions, net,
    nssfEr, ahlEr, nita, employerCost, phase: phase.label, lel: phase.lel, uel: phase.uel };
}

// VAT codes (VAT Act 2013, standard rate 16%)
export const TAXES = {
  VAT16: { code: 'VAT16', name: 'VAT 16%', rate: 0.16, use: 'sale', box: 'standard', etims: 'B' },
  ZR: { code: 'ZR', name: 'Zero-rated 0%', rate: 0, use: 'sale', box: 'zero', etims: 'C' },
  EX: { code: 'EX', name: 'Exempt', rate: 0, use: 'sale', box: 'exempt', etims: 'A' },
  PVAT16: { code: 'PVAT16', name: 'VAT 16% (purchases)', rate: 0.16, use: 'purchase', box: 'standard' },
  PZR: { code: 'PZR', name: 'Zero-rated (purchases)', rate: 0, use: 'purchase', box: 'zero' },
  PEX: { code: 'PEX', name: 'Exempt (purchases)', rate: 0, use: 'purchase', box: 'exempt' },
  PNV: { code: 'PNV', name: 'No VAT: supplier not VAT-registered', rate: 0, use: 'purchase', box: 'nonvat' },
};
export const saleTaxes = () => Object.values(TAXES).filter((t) => t.use === 'sale');
export const purchaseTaxes = () => Object.values(TAXES).filter((t) => t.use === 'purchase');

// Withholding income tax rates for residents (Income Tax Act, Third Schedule)
export const WHT_RATES = [
  { code: 'PROF', name: 'Professional / management / consultancy fees', rate: 0.05 },
  { code: 'CONTR', name: 'Contractual fees', rate: 0.03 },
  { code: 'RENTC', name: 'Rent – commercial property', rate: 0.10 },
  { code: 'TRAIN', name: 'Training fees', rate: 0.05 },
  { code: 'NONE', name: 'Not subject to withholding', rate: 0 },
];
export const WHVAT_RATE = 0.02; // withholding VAT by appointed agents, on taxable value

export const PUBLIC_HOLIDAYS = {
  '2026-01-01': "New Year's Day", '2026-03-20': 'Idd-ul-Fitr', '2026-04-03': 'Good Friday', '2026-04-06': 'Easter Monday', '2026-05-01': 'Labour Day',
  '2026-05-27': 'Idd-ul-Azha', '2026-06-01': 'Madaraka Day', '2026-10-10': 'Mazingira Day', '2026-10-20': 'Mashujaa Day', '2026-12-12': 'Jamhuri Day',
  '2026-12-25': 'Christmas Day', '2026-12-26': 'Boxing Day', '2027-01-01': "New Year's Day", '2027-03-26': 'Good Friday', '2027-03-29': 'Easter Monday',
  '2027-05-01': 'Labour Day', '2027-06-01': 'Madaraka Day', '2027-10-11': 'Mazingira Day (observed)', '2027-10-20': 'Mashujaa Day', '2027-12-13': 'Jamhuri Day (observed)', '2027-12-25': 'Christmas Day', '2027-12-27': 'Boxing Day (observed)',
};
export function workingDays(from, to) {
  let n = 0; const d = new Date(from + 'T12:00:00'); const end = new Date(to + 'T12:00:00');
  while (d <= end) { const wd = d.getDay(); const k = d.toISOString().slice(0, 10); if (wd !== 0 && wd !== 6 && !PUBLIC_HOLIDAYS[k]) n++; d.setDate(d.getDate() + 1); }
  return n;
}
export const LEAVE_TYPES = [
  { code: 'ANN', name: 'Annual leave', days: 21, paid: true, note: 'Employment Act s.28: at least 21 working days a year' },
  { code: 'SICK', name: 'Sick leave', days: 14, paid: true, note: '7 days full pay, then 7 days half pay, after 2 months of service' },
  { code: 'MAT', name: 'Maternity leave', days: 90, paid: true, note: 'Three months with full pay' },
  { code: 'PAT', name: 'Paternity leave', days: 14, paid: true, note: 'Two weeks with full pay' },
  { code: 'COMP', name: 'Compassionate leave', days: 5, paid: true, note: 'Company policy' },
  { code: 'UNP', name: 'Unpaid leave', days: 0, paid: false, note: 'By agreement' },
];

// Simulated eTIMS signing (demo): control unit number, receipt number and verification URL
export function etimsSign(inv, companyPin, counter) {
  // Mirrors the fields an eTIMS control unit returns (KRA VSCU specification v2.0, 3.3.6.1); values are simulated.
  const sdcId = `KRACU0${String(100000000 + ((companyPin || 'P0').charCodeAt(4) || 5) * 1000003).slice(0, 9)}`;
  const mrcNo = `WIS0${String(1000000 + ((companyPin || 'P0').charCodeAt(6) || 7) * 7919).slice(0, 7)}`;
  const rcpt = String(counter);
  const hash = Array.from(`${inv.name}|${inv.total}|${inv.invoiceDate}|${counter}`).reduce((h, c) => ((h * 31 + c.charCodeAt(0)) >>> 0), 7);
  const mix = (n, k) => (Math.imul(n ^ k, 2654435761) >>> 0).toString(36).toUpperCase().padStart(7, '0');
  const sig = (mix(hash, 1) + mix(hash, 2) + mix(hash, 3)).slice(0, 16); // CU receipt signatures are 16 characters
  const internal = (mix(hash, 5) + mix(hash, 6) + mix(hash, 7) + mix(hash, 8)).slice(0, 26);
  // The control unit stamps the moment it signs; backdated sample invoices are stamped on their own date.
  const now = new Date(); const d0 = inv.invoiceDate || ''; const signedAt = d0 && d0 < now.toISOString().slice(0, 10) ? `${d0}T${now.toISOString().slice(11)}` : now.toISOString();
  const url = `https://etims.kra.go.ke/common/link/etims/receipt/indexEtimsReceiptData?Data=${companyPin}00${sdcId.slice(-6)}${sig}`;
  return { cuNumber: sdcId, cuSerial: sdcId, mrcNo, receiptNo: rcpt, totalReceiptNo: rcpt, cuInvoiceNo: `${sdcId}/${counter}`, signature: sig.match(/.{1,4}/g).join('-'), internalData: internal.match(/.{1,4}/g).join('-'), qrUrl: url, signedAt, demo: true, kind: inv.kind || 'invoice', originalCu: inv.originalCu || null };
}
export const ETIMS_TYPE = { VAT16: 'B', EX: 'A', ZR: 'C', NV: 'D', VAT8: 'E' };
export const ETIMS_LABEL = { A: 'A-Exempt', B: 'B-16.00%', C: 'C-0% (Zero-rated)', D: 'D-Non-VAT', E: 'E-8%' };

// Simulated M-Pesa transaction code (10 chars, like SLK4H7Q2XT)
export function mpesaCode(r) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  const yr = 'TU'[0];
  let s = yr; for (let i = 0; i < 9; i++) s += A[Math.floor(r.next() * A.length)];
  return s;
}
