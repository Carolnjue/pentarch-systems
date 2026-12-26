/* Shared reference data for the Pentarch solar product line.
   Irradiance: indicative long-term peak sun hours (kWh/m²/day), rounded. They sit inside the national 4–6 kWh/m²/day range of the
   Ministry of Energy SWERA assessment, with up to 7 in Turkana, and below profileSOLAR's per-kWp yield estimates for Nairobi, Mombasa and Kisumu. Verify on site.
   Prices: indicative Nairobi trade prices in KES, December 2026. Editable in every product. */
window.SOLAR = (function () {
  const counties = [
    ['Nairobi', -1.286, 36.817, 5.3], ['Kiambu', -1.031, 36.83, 5.1], ['Machakos', -1.517, 37.263, 5.7], ['Kajiado', -1.852, 36.776, 5.8],
    ['Murang\u2019a', -0.721, 37.153, 5.2], ['Nyeri', -0.42, 36.947, 5.0], ['Kirinyaga', -0.5, 37.28, 5.2], ['Embu', -0.531, 37.45, 5.3],
    ['Meru', 0.047, 37.649, 5.4], ['Tharaka-Nithi', -0.3, 37.88, 5.6], ['Kitui', -1.367, 38.011, 5.9], ['Makueni', -1.804, 37.62, 5.8],
    ['Nyandarua', -0.18, 36.52, 5.0], ['Laikipia', 0.2, 36.8, 5.8], ['Nakuru', -0.303, 36.08, 5.6], ['Narok', -1.08, 35.87, 5.6],
    ['Kericho', -0.368, 35.283, 5.1], ['Bomet', -0.78, 35.34, 5.2], ['Uasin Gishu', 0.514, 35.27, 5.5], ['Trans Nzoia', 1.02, 35.0, 5.5],
    ['Nandi', 0.18, 35.12, 5.3], ['Baringo', 0.47, 35.97, 5.9], ['Elgeyo-Marakwet', 0.67, 35.51, 5.6], ['West Pokot', 1.62, 35.39, 6.0],
    ['Kisumu', -0.092, 34.768, 5.6], ['Siaya', 0.061, 34.288, 5.5], ['Homa Bay', -0.527, 34.457, 5.6], ['Migori', -1.063, 34.473, 5.5],
    ['Kisii', -0.681, 34.766, 5.1], ['Nyamira', -0.566, 34.935, 5.1], ['Kakamega', 0.282, 34.752, 5.2], ['Vihiga', 0.08, 34.72, 5.2],
    ['Bungoma', 0.564, 34.56, 5.3], ['Busia', 0.46, 34.11, 5.4], ['Mombasa', -4.043, 39.668, 5.6], ['Kilifi', -3.63, 39.85, 5.7],
    ['Kwale', -4.174, 39.452, 5.5], ['Lamu', -2.27, 40.9, 5.8], ['Tana River', -1.5, 40.03, 6.0], ['Taita-Taveta', -3.396, 38.556, 5.7],
    ['Garissa', -0.453, 39.646, 6.2], ['Wajir', 1.747, 40.057, 6.3], ['Mandera', 3.937, 41.856, 6.3], ['Isiolo', 0.354, 37.582, 6.1],
    ['Marsabit', 2.335, 37.99, 6.5], ['Samburu', 1.1, 36.7, 6.2], ['Turkana', 3.12, 35.6, 6.6]
  ].map(([name, lat, lng, psh]) => ({ name, lat, lng, psh }));

  /* KPLC all-in cost per kWh (energy charge + fuel 3.51 + forex 0.89 + levies + VAT), Dec 2026 */
  const tariffs = [
    { code: 'DC1', label: 'Domestic DC1 (up to 30 kWh/month)', energy: 12.14, allin: 19.68 },
    { code: 'DC2', label: 'Domestic DC2 (30–100 kWh/month)', energy: 16.5, allin: 24.95 },
    { code: 'DC3', label: 'Domestic DC3 (over 100 kWh/month)', energy: 18.57, allin: 27.46 },
    { code: 'SC2', label: 'Small commercial SC2 (30–100 kWh)', energy: 16.3, allin: 24.71 },
    { code: 'SC3', label: 'Small commercial SC3 (over 100 kWh, peak)', energy: 19.0, allin: 27.98 },
    { code: 'GEN', label: 'Diesel generator (approx. KES 62/kWh)', energy: 0, allin: 62 }
  ];

  /* VAT defaults under the VAT Act (KRA consolidated edition, 2026):
     - PV modules: First Schedule Part I item 113, specialised solar equipment (exempt; the item applies on the energy CS's recommendation).
     - Lithium-ion and solar batteries of tariff heading 8507.60.00: Second Schedule item 32 (zero-rated, wording clarified by the Finance Act 2026).
     - Deep-cycle batteries that store solar power: item 113 (exempt).
     - Everything else (inverters with AC output, cable, mounting, protection, pumps, labour): 16% unless the client holds an exemption. */
  const vatDefault = (cat, sku) => (cat === 'Panel' ? 'Exempt' : sku === 'BAT-GEL200' ? 'Exempt' : cat === 'Battery' ? 'Zero-rated' : 'Standard');
  /* catalogue: cat, sku, name, unit, cost, price, spec */
  const cat = [
    ['Panel', 'PV-JA550', 'JA Solar 550 W mono PERC module', 'pc', 10800, 12800, { w: 550, voc: 49.9, isc: 13.9, vmp: 41.96, imp: 13.11 }],
    ['Panel', 'PV-LG450', 'LONGi Hi-MO 450 W mono module', 'pc', 9300, 11200, { w: 450, voc: 41.2, isc: 13.9, vmp: 34.4, imp: 13.1 }],
    ['Panel', 'PV-JK620', 'Jinko Tiger Neo 620 W bifacial module', 'pc', 13200, 15600, { w: 620, voc: 55.4, isc: 14.1, vmp: 46.3, imp: 13.4 }],
    ['Inverter', 'INV-FEL35', 'Felicity IVEM 3.5 kVA 24 V off-grid inverter', 'pc', 42000, 52000, { kw: 3.5, v: 24, kind: 'off', mppt: 1, pvmax: 4000, vocmax: 450, vmin: 120 }],
    ['Inverter', 'INV-GW6', 'Growatt SPF 6000 ES Plus 48 V off-grid inverter', 'pc', 78000, 94000, { kw: 6, v: 48, kind: 'off', mppt: 2, pvmax: 8000, vocmax: 450, vmin: 120 }],
    ['Inverter', 'INV-DY5', 'Deye SUN-5K-SG04LP1 5 kW hybrid inverter', 'pc', 148000, 172000, { kw: 5, v: 48, kind: 'hybrid', mppt: 2, pvmax: 6500, vocmax: 500, vmin: 150 }],
    ['Inverter', 'INV-DY8', 'Deye SUN-8K-SG01LP1 8 kW hybrid inverter', 'pc', 218000, 252000, { kw: 8, v: 48, kind: 'hybrid', mppt: 2, pvmax: 10400, vocmax: 500, vmin: 150 }],
    ['Inverter', 'INV-DY12', 'Deye SUN-12K-SG04LP3 12 kW three-phase hybrid', 'pc', 365000, 418000, { kw: 12, v: 48, kind: 'hybrid', mppt: 2, pvmax: 15600, vocmax: 800, vmin: 200, phase: 3 }],
    ['Inverter', 'INV-GT5', 'Growatt MIN 5000TL-X grid-tie inverter', 'pc', 82000, 98000, { kw: 5, v: 0, kind: 'grid', mppt: 2, pvmax: 7500, vocmax: 550, vmin: 100 }],
    ['Battery', 'BAT-LF24', 'LiFePO4 25.6 V 100 Ah (2.56 kWh) wall battery', 'pc', 54000, 66000, { kwh: 2.56, v: 24, dod: 0.9 }],
    ['Battery', 'BAT-LF48', 'LiFePO4 51.2 V 100 Ah (5.12 kWh) rack battery', 'pc', 102000, 122000, { kwh: 5.12, v: 48, dod: 0.9 }],
    ['Battery', 'BAT-DY51', 'Deye SE-G5.1 Pro 5.12 kWh LiFePO4 battery', 'pc', 128000, 148000, { kwh: 5.12, v: 48, dod: 0.9 }],
    ['Battery', 'BAT-GEL200', 'Gel 12 V 200 Ah deep-cycle battery', 'pc', 27000, 33000, { kwh: 2.4, v: 12, dod: 0.5 }],
    ['Mounting', 'MNT-RAIL', 'Aluminium rail, clamps and hooks (per panel)', 'set', 1700, 2300, {}],
    ['Mounting', 'MNT-GRND', 'Galvanised ground-mount frame (per panel)', 'set', 4200, 5600, {}],
    ['Cable', 'CBL-PV6', 'PV cable 6 mm² single core, red/black', 'm', 140, 180, { mm2: 6 }],
    ['Cable', 'CBL-PV4', 'PV cable 4 mm² single core', 'm', 105, 135, { mm2: 4 }],
    ['Cable', 'CBL-BAT35', 'Battery cable 35 mm² flexible', 'm', 720, 900, { mm2: 35 }],
    ['Cable', 'CBL-BAT50', 'Battery cable 50 mm² flexible', 'm', 980, 1250, { mm2: 50 }],
    ['Cable', 'CBL-AC6', 'AC cable 6 mm² twin and earth', 'm', 300, 380, { mm2: 6 }],
    ['Cable', 'CBL-AC10', 'AC cable 10 mm² twin and earth', 'm', 520, 650, { mm2: 10 }],
    ['Protection', 'PRT-DCB', 'DC breaker 2P 32 A 550 VDC', 'pc', 1100, 1500, {}],
    ['Protection', 'PRT-DCI', 'DC isolator 1000 V 32 A, IP66', 'pc', 2100, 2800, {}],
    ['Protection', 'PRT-SPDDC', 'DC surge protector 1000 V Type II', 'pc', 1900, 2500, {}],
    ['Protection', 'PRT-SPDAC', 'AC surge protector 275 V Type II', 'pc', 1700, 2200, {}],
    ['Protection', 'PRT-FUSE', 'Battery fuse holder and fuse (ANL)', 'set', 1500, 2100, {}],
    ['Protection', 'PRT-ACB', 'AC breaker 2P 40 A', 'pc', 850, 1200, {}],
    ['Protection', 'PRT-CO', 'Changeover switch 63 A', 'pc', 2700, 3500, {}],
    ['Protection', 'PRT-EARTH', 'Earth rod, clamp and 16 mm² earth cable kit', 'set', 3400, 4500, {}],
    ['Protection', 'PRT-COMB', 'PV combiner box, 2 strings with fuses', 'pc', 6200, 8200, {}],
    ['Accessory', 'ACC-MC4', 'MC4 connector pair', 'pair', 160, 250, {}],
    ['Accessory', 'ACC-LOG', 'Pentarch SolarLink Wi-Fi/GSM logger', 'pc', 4800, 7500, {}],
    ['Accessory', 'ACC-CONS', 'Conduit, trunking, glands and lugs (lot)', 'lot', 4500, 6500, {}],
    ['Labour', 'LAB-INST', 'Installation labour (per kWp)', 'kWp', 5000, 8000, {}],
    ['Labour', 'LAB-COMM', 'Testing, commissioning and EPRA paperwork', 'job', 4000, 7500, {}],
    ['Labour', 'LAB-TRANS', 'Transport and logistics', 'trip', 3000, 5000, {}],
    ['Pump', 'PMP-DC750', 'DC solar surface pump 750 W with controller', 'pc', 38000, 48000, { w: 750 }],
    ['Pump', 'PMP-SUB11', 'Solar submersible pump 1.1 kW, 4-inch, with MPPT drive', 'pc', 98000, 125000, { w: 1100 }],
    ['Pump', 'PMP-SUB22', 'Solar submersible pump 2.2 kW, 4-inch, with VFD', 'pc', 165000, 205000, { w: 2200 }]
  ].map(([cat, sku, name, unit, cost, price, spec]) => ({ id: sku, cat, sku, name, unit, cost, price, vat: vatDefault(cat, sku), spec }));

  const appliances = [
    ['LED bulb 9 W', 9, 6, 0.4, 1], ['LED tube 18 W', 18, 8, 0.5, 1], ['Television 43" LED', 85, 5, 0.6, 1], ['Satellite decoder', 15, 5, 0.6, 1],
    ['Fridge 200 L (inverter)', 90, 10, 0.5, 4], ['Fridge 300 L', 150, 10, 0.5, 4], ['Chest freezer 300 L', 180, 12, 0.5, 4], ['Laptop', 65, 6, 0.2, 1],
    ['Desktop PC with monitor', 180, 8, 0.1, 1], ['Wi-Fi router', 12, 24, 0.5, 1], ['CCTV DVR with 4 cameras', 45, 24, 0.5, 1], ['Phone charging', 10, 3, 0.7, 1],
    ['Microwave', 1100, 0.3, 0.3, 1], ['Electric kettle', 2000, 0.25, 0.2, 1], ['Iron box', 1200, 0.4, 0.1, 1], ['Washing machine', 500, 1, 0.1, 3],
    ['Water pump 0.5 hp', 370, 1.5, 0, 3], ['Water pump 1 hp', 750, 2, 0, 3], ['Ceiling fan', 60, 6, 0.4, 1], ['Printer (laser)', 400, 0.5, 0, 2],
    ['Hair dryer (salon)', 1600, 2, 0, 1], ['Barber clipper', 15, 6, 0.2, 1], ['Water dispenser', 500, 3, 0.3, 1], ['Air conditioner 12,000 BTU (inverter)', 1100, 6, 0.3, 3],
    ['Posho mill motor 7.5 kW', 7500, 3, 0, 3], ['Welding machine (inverter)', 4000, 2, 0, 2], ['Electric cooker 2-plate', 2000, 1, 0.3, 1], ['Borehole pump 1.5 kW', 1500, 4, 0, 3]
  ].map(([name, w, h, night, surge]) => ({ name, w, h, night, surge }));

  const names = {
    first: ['Wanjiru', 'Otieno', 'Achieng', 'Kiprotich', 'Njeri', 'Mwangi', 'Fatuma', 'Mutua', 'Chebet', 'Nyambura', 'Omondi', 'Halima', 'Kariuki', 'Wambui', 'Kipchoge', 'Akinyi', 'Mumbua', 'Barasa', 'Jeptoo', 'Kamau', 'Nekesa', 'Wekesa', 'Muthoni', 'Ochieng', 'Zawadi', 'Kibet', 'Atieno', 'Gitau', 'Naliaka', 'Mohamed'],
    last: ['Kamau', 'Odhiambo', 'Atieno', 'Langat', 'Njoroge', 'Hassan', 'Musyoka', 'Koech', 'Gitau', 'Ouma', 'Abdi', 'Waweru', 'Mutiso', 'Ruto', 'Wafula', 'Kilonzo', 'Cheruiyot', 'Owino', 'Maina', 'Simiyu', 'Kirui', 'Ndungu', 'Achola', 'Mwende', 'Kiprono', 'Ali', 'Wanyama', 'Nyaga', 'Onyango', 'Mbugua']
  };
  const places = [
    ['Utawala', 'Nairobi', -1.2841, 36.9634], ['Ruai', 'Nairobi', -1.2667, 37.0], ['Syokimau', 'Machakos', -1.3607, 36.9406], ['Kitengela', 'Kajiado', -1.4766, 36.9617],
    ['Ngong', 'Kajiado', -1.3613, 36.6576], ['Juja', 'Kiambu', -1.1023, 37.0144], ['Thika', 'Kiambu', -1.0388, 37.0834], ['Kangundo', 'Machakos', -1.2985, 37.3457],
    ['Machakos town', 'Machakos', -1.5177, 37.2634], ['Kamulu', 'Nairobi', -1.2833, 37.0833], ['Joska', 'Machakos', -1.3002, 37.1286], ['Embakasi', 'Nairobi', -1.3197, 36.8977],
    ['Nakuru town', 'Nakuru', -0.3031, 36.08], ['Naivasha', 'Nakuru', -0.7167, 36.4333], ['Nyeri town', 'Nyeri', -0.4201, 36.9476], ['Meru town', 'Meru', 0.0475, 37.6491],
    ['Kisumu', 'Kisumu', -0.0917, 34.768], ['Eldoret', 'Uasin Gishu', 0.5143, 35.2698], ['Kitui town', 'Kitui', -1.3667, 38.0106], ['Wote', 'Makueni', -1.7808, 37.6288],
    ['Isinya', 'Kajiado', -1.6667, 36.8333], ['Matuu', 'Machakos', -1.15, 37.5333], ['Mwea', 'Kirinyaga', -0.6333, 37.35], ['Nanyuki', 'Laikipia', 0.0167, 37.0667]
  ].map(([area, county, lat, lng]) => ({ area, county, lat, lng }));
  // Seeded people get a masked number showing only the last three digits, unique within the demo, so no real person's number appears.
  const usedPh = new Set();
  const phone = () => { let n = Math.floor(Math.random() * 1000); for (let i = 0; i < 1000 && usedPh.has(n); i++) n = (n + 1) % 1000; usedPh.add(n); return '07\u2022\u2022 \u2022\u2022\u2022 ' + String(n).padStart(3, '0'); };
  const person = (i) => names.first[i % names.first.length] + ' ' + names.last[(i * 7 + 3) % names.last.length];

  const epra = {
    tech: [['T1', 'Small single-battery DC systems (about 100 Wp)'], ['T2', 'Medium systems with multiple batteries and an inverter'], ['T3', 'Grid-connected and hybrid systems']],
    contractor: [['C1', 'Solar PV contractor (design and installation; needs a T3 technician)'], ['V1', 'Vendor / manufacturer, class 1'], ['V2', 'Vendor / manufacturer, class 2']],
    netMeter: { domestic1: 4, domestic3: 10, ciMaxMW: 1, credit: 0.5 }
  };
  return { vatDefault, counties, tariffs, catalogue: cat, appliances, names, places, phone, person, epra, county: (n) => counties.find((c) => c.name === n) || counties[0] };
})();
