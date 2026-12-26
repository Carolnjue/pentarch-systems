# Statutory rules used in Pentarch One, Books and CRM (checked 26 December 2026)

These are the Kenyan rules the demos implement, the figures used, where each figure was checked, and where it lives in the code. Engine: `demos-src/erp/core/kenya.js` (rates), `erp-ops.js` (postings), `test/check-erp.mjs` (independent recalculation).

## Payroll (monthly)

| Item | Rule used | Source |
|---|---|---|
| PAYE bands | 10% on the first 24,000; 25% on the next 8,333; 30% to 500,000; 32.5% to 800,000; 35% above | KRA PAYE brochure 2026 (kra.go.ke/images/publications/PAYE-Brochure-2026.pdf). The 2026 proposal to raise the 10% band to 30,000 was dropped from the Finance Bill 2026 (Eastleigh Voice, "No PAYE cuts for salaried employees earning below Sh50,000 in Finance Bill 2026"); EY and KRA summaries of the Finance Act 2026 list no band change (ey.com "Kenya enacts Finance Act, 2026"; kra.go.ke "Finance Act 2026: what it means for you"). Bands are editable under Payroll › Statutory rules. |
| Personal relief | KES 2,400 a month | KRA PAYE brochure 2026 |
| Insurance relief | 15% of premiums, capped at KES 5,000 a month | KRA PAYE brochure 2026 |
| Pension deduction cap | KES 30,000 a month (NSSF + registered pension) | Income Tax Act s.22A as amended by the Tax Laws (Amendment) Act 2024 |
| NSSF Year 4 (from 1 Feb 2026) | 6% employee + 6% employer. LEL 9,000, UEL 108,000. Tier I max 540 each side; Tier II max 5,940 each side; employee max 6,480 | PwC Kenya tax alert "Year 4 NSSF rates 2026"; KPMG "Phase 4 of NSSF contribution rates effective February 2026". January 2026 payroll uses Year 3 (LEL 8,000, UEL 72,000). |
| SHIF | 2.75% of gross, minimum KES 300, employee only; deductible before PAYE | PwC Tax Summaries Kenya, Individual, Other taxes; aaptaxlaw.com Kenya social security 2026 (minimum 300); Tax Laws (Amendment) Act 2024 (deductibility from 27 Dec 2024) |
| Affordable Housing Levy | 1.5% employee + 1.5% employer on gross; employee part deductible before PAYE | PwC Tax Summaries Kenya, Other taxes |
| NITA | KES 50 per employee a month, employer only | aaptaxlaw.com Kenya social security 2026 |
| Due dates | PAYE, Housing Levy, SHIF and NSSF by the 9th of the following month | KRA PAYE brochure 2026 |
| Returns | P10 monthly (Excel and CSV layout), P9A annual card | KRA iTax P10 template (simplified column set) |

## VAT

| Item | Rule used | Source |
|---|---|---|
| Standard rate | 16% | VAT Act 2013 s.5 |
| Zero-rated | 0% (exports, for example sales to Uganda) | VAT Act Second Schedule |
| Exempt | No VAT, no input VAT recovery (for example financial services, many agricultural inputs) | VAT Act First Schedule; Finance Act 2026 moved some items, see EY alert |
| Return | VAT3 monthly, due by the 20th of the following month | KRA VAT guidelines |
| Input VAT | Claimable only with a valid supplier eTIMS invoice; bills without one are flagged on the VAT report | Tax Procedures Act s.23A / KRA eTIMS FAQ "Learn about eTIMS" |

## Withholding

| Item | Rule used | Source |
|---|---|---|
| Withholding VAT | 2% of the taxable value, deducted by appointed agents; not on zero-rated supplies | KRA "Overview of Withholding VAT", December 2024 |
| Withholding VAT remittance | Within 5 working days of the deduction (the demo says so on the payment and VAT screens) | Same KRA overview |
| Withholding income tax, residents | Management or professional fees 5%; training 5%; contractual and agency 3%; rent of buildings 10% | KRA "Withholding Income Tax" (reviewed) publication; PwC Tax Summaries Kenya, Corporate, Withholding taxes |
| Withholding income tax remittance | By the 20th of the following month | KRA "Withholding Income Tax" publication |
| 2026 changes | Income Tax (Withholding Tax) Rules 2026, effective 28 Aug 2026, change procedure and certificates but not rates | KPMG TaxNewsFlash, October 2026, "Kenya new withholding tax rules" |

## eTIMS invoice content

| Item | Used in the demo | Source |
|---|---|---|
| Tax type codes | A = Exempt, B = 16%, C = 0%, D = Non-VAT, E = 8% | KRA VSCU Specification Document v2.0, section 4.1 "Tax Type" |
| Fields returned by the control unit | Receipt number, total receipt number, internal data, receipt signature, publish date, control unit ID (SDC ID), MRC number | KRA VSCU Specification v2.0, section 3.3.6.1 |
| Printed fields | Seller PIN, buyer PIN, trader invoice number and date, CU serial number, CU invoice number (in bold), CU date and time, per-line tax type, taxable amount and tax per type, total tax, QR code; credit notes cite the original invoice | KRA Revised Electronic Tax Register Specifications v2.0 (sample invoice, Appendix 2); KRA eTIMS FAQ |
| Simulation | Signing is simulated and labelled "demo"; control unit numbers are generated, not issued by KRA | — |

## Other figures

- Corporation tax estimate on the P&L export: 30% resident rate.
- Exchange rates in the sample data are illustrative KES rates, editable under Settings › Currencies and Accounting › Currency revaluation.
