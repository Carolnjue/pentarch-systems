/* Pentarch Maintain — reference data and sample plant (removable).  by Pentarch Systems */
(function () {
  'use strict';
  const PM = window.PM;
  const H = 3600e3, DAY = 864e5, MIN = 60e3;

  PM.WO_FLOW = ['reported', 'assigned', 'arrived', 'in_progress', 'parts_needed', 'parts_ordered', 'parts_received', 'completed', 'closed'];
  PM.WO_LABEL = { reported: 'Reported', assigned: 'Assigned', arrived: 'Arrival logged', in_progress: 'Repair started', parts_needed: 'Parts needed', parts_ordered: 'Parts ordered', parts_received: 'Parts received', completed: 'Completed', closed: 'Verified and closed', on_hold: 'On hold', cancelled: 'Cancelled' };
  PM.WO_TYPES = { corrective: 'Corrective', preventive: 'Preventive', calibration: 'Calibration', inspection: 'Inspection' };
  PM.PRI = { 1: 'P1 · Critical, line stopped', 2: 'P2 · High', 3: 'P3 · Normal', 4: 'P4 · Low' };
  PM.PO_FLOW = ['requested', 'approved', 'ordered', 'delivered', 'issued'];
  PM.PO_LABEL = { requested: 'Requested', approved: 'Approved', ordered: 'Ordered (PO)', delivered: 'Delivered', issued: 'Issued', rejected: 'Rejected' };
  PM.LOCATIONS = { 'S-RUI': ['Milk reception', 'Processing hall', 'Packing hall', 'Boiler house', 'Utilities', 'Cold rooms', 'QC laboratory', 'Workshop', 'Dispatch yard', 'Water and effluent'], 'S-NKR': ['Collection centre', 'Generator room'] };
  // failure coding (problem / cause / remedy), after ISO 14224-style classes, simplified
  PM.FAIL = {
    problem: ['Will not start', 'Stopped while running', 'Overheating', 'Abnormal noise or vibration', 'Leak (product, oil, steam, air)', 'Low output or pressure', 'Reading out of tolerance', 'Electrical trip', 'Seal failure', 'Structural damage'],
    cause: ['Wear and tear', 'Lack of lubrication', 'Misalignment', 'Contamination or blockage', 'Electrical fault (cable, contactor, motor)', 'Operator error', 'Power supply fluctuation (KPLC)', 'Poor installation or previous repair', 'Design or material defect', 'Calibration drift', 'Unknown'],
    remedy: ['Replaced part', 'Repaired part', 'Adjusted or realigned', 'Cleaned and flushed', 'Lubricated', 'Reset and tested', 'Recalibrated', 'Temporary repair, follow-up raised', 'Replaced whole unit'],
  };
  PM.SKILL_OF = { System: 'Mechanical', Processing: 'Mechanical', Packing: 'Mechanical', Boiler: 'Boilers', Utilities: 'Mechanical', Refrigeration: 'Refrigeration', Electrical: 'Electrical', Vehicles: 'Mechanical', Instrument: 'Instrumentation', Water: 'Mechanical' };

  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const ASSETS = [
    // tag, name, category, make/model, site, location, criticality, meter unit, use per day, opts
    ['PAS-001', 'HTST pasteuriser, 10,000 L/h', 'Processing', 'Plate heat exchanger, SS316', 'S-RUI', 'Processing hall', 'A', 'h', 18],
    ['HOM-001', 'Homogeniser, 10,000 L/h', 'Processing', 'Three-piston, 160 bar', 'S-RUI', 'Processing hall', 'A', 'h', 17],
    ['SEP-001', 'Cream separator', 'Processing', 'Self-cleaning disc bowl', 'S-RUI', 'Processing hall', 'A', 'h', 14],
    ['CIP-001', 'CIP skid, 3-tank', 'Processing', 'Acid / caustic / water, 10 m³/h', 'S-RUI', 'Processing hall', 'B', 'h', 6],
    ['FIL-001', 'Pouch filler, line 1 (500 ml)', 'Packing', 'Vertical form-fill-seal, 4,000 pouches/h', 'S-RUI', 'Packing hall', 'A', 'cycles', 52000],
    ['FIL-002', 'Pouch filler, line 2 (500 ml)', 'Packing', 'Vertical form-fill-seal, 4,000 pouches/h', 'S-RUI', 'Packing hall', 'A', 'cycles', 48000],
    ['YOG-001', 'Yoghurt cup filler', 'Packing', 'Rotary, 2,400 cups/h', 'S-RUI', 'Packing hall', 'B', 'cycles', 18000],
    ['BLR-001', 'Steam boiler, 3 t/h', 'Boiler', 'Fire-tube, briquette fired, 10 bar', 'S-RUI', 'Boiler house', 'A', 'h', 20],
    ['BLR-002', 'Standby boiler, 2 t/h', 'Boiler', 'Fire-tube, diesel fired, 10 bar', 'S-RUI', 'Boiler house', 'B', 'h', 2],
    ['CMP-001', 'Air compressor, 37 kW', 'Utilities', 'Oil-injected screw, 7.5 bar', 'S-RUI', 'Utilities', 'A', 'h', 19],
    ['CMP-002', 'Air compressor, 22 kW', 'Utilities', 'Oil-injected screw, 7.5 bar', 'S-RUI', 'Utilities', 'B', 'h', 6],
    ['CHL-001', 'Ice-water chiller 1, 350 kW', 'Refrigeration', 'Ammonia, screw compressor', 'S-RUI', 'Utilities', 'A', 'h', 20],
    ['CHL-002', 'Ice-water chiller 2, 250 kW', 'Refrigeration', 'R404A, scroll compressors', 'S-RUI', 'Utilities', 'B', 'h', 9],
    ['GEN-001', 'Standby generator, 500 kVA', 'Electrical', 'Diesel, auto-start with ATS', 'S-RUI', 'Utilities', 'A', 'h', 1.6],
    ['CRM-001', 'Cold room 1, finished goods', 'Refrigeration', '2–4 °C, 400 m³', 'S-RUI', 'Cold rooms', 'B', 'h', 24],
    ['FLT-001', 'Forklift 1, 2.5 t', 'Vehicles', 'Diesel counterbalance', 'S-RUI', 'Dispatch yard', 'B', 'h', 7],
    ['FLT-002', 'Forklift 2, 2.5 t', 'Vehicles', 'Diesel counterbalance', 'S-RUI', 'Dispatch yard', 'B', 'h', 6],
    ['TRK-001', 'Milk tanker KCY 412M, 12,000 L', 'Vehicles', 'Insulated SS tank on 4×2 chassis', 'S-RUI', 'Dispatch yard', 'B', 'km', 290],
    ['TRK-002', 'Delivery truck KDA 908H', 'Vehicles', '3.5 t refrigerated box body', 'S-RUI', 'Dispatch yard', 'C', 'km', 160],
    ['WTP-001', 'Reverse-osmosis water plant', 'Water', '5 m³/h, two-pass', 'S-RUI', 'Water and effluent', 'B', 'h', 16],
    ['ETP-001', 'Effluent treatment plant', 'Water', 'DAF + aerobic, 120 m³/day', 'S-RUI', 'Water and effluent', 'B', 'h', 24],
    ['BMC-501', 'Bulk milk cooler, 5,000 L', 'Refrigeration', 'Direct expansion, R404A', 'S-NKR', 'Collection centre', 'A', 'h', 14],
    ['GEN-002', 'Generator, 60 kVA', 'Electrical', 'Diesel, manual start', 'S-NKR', 'Generator room', 'B', 'h', 1.2],
    // instruments
    ['TT-101', 'Holding-tube temperature transmitter', 'Instrument', 'PT100, 4–20 mA, 0–100 °C', 'S-RUI', 'Processing hall', 'A', null, 0, { cal: { interval: 180, unit: '°C', tol: 0.5, unc: 0.12, points: [60, 72, 85], provider: 'In-house', range: '0–100 °C' } }],
    ['PG-201', 'Boiler 1 drum pressure gauge', 'Instrument', 'Bourdon tube, 0–16 bar, class 1.0', 'S-RUI', 'Boiler house', 'A', null, 0, { cal: { interval: 180, unit: 'bar', tol: 0.25, unc: 0.05, points: [4, 8, 12], provider: 'In-house', range: '0–16 bar' } }],
    ['PG-202', 'Steam header pressure gauge', 'Instrument', 'Bourdon tube, 0–16 bar, class 1.6', 'S-RUI', 'Boiler house', 'B', null, 0, { cal: { interval: 180, unit: 'bar', tol: 0.25, unc: 0.05, points: [4, 8, 12], provider: 'In-house', range: '0–16 bar' } }],
    ['WB-001', 'Weighbridge, 60 t', 'Instrument', 'Pit-less, 4 load cells, d = 20 kg', 'S-RUI', 'Milk reception', 'A', null, 0, { cal: { interval: 365, unit: 'kg', tol: 20, unc: 6, points: [10000, 30000, 50000], provider: 'External lab', range: '0–60,000 kg' } }],
    ['BAL-301', 'Analytical balance, 220 g', 'Instrument', 'd = 0.1 mg', 'S-RUI', 'QC laboratory', 'A', null, 0, { cal: { interval: 180, unit: 'g', tol: 0.0005, unc: 0.00012, points: [10, 100, 200], provider: 'External lab', range: '0–220 g' } }],
    ['PH-302', 'Benchtop pH meter', 'Instrument', 'Glass electrode with ATC', 'S-RUI', 'QC laboratory', 'B', null, 0, { cal: { interval: 90, unit: 'pH', tol: 0.05, unc: 0.02, points: [4.01, 7.0, 10.01], provider: 'In-house', range: '0–14 pH' } }],
    ['TH-303', 'Reference thermometer', 'Instrument', 'Digital PRT, 0.01 °C resolution', 'S-RUI', 'QC laboratory', 'A', null, 0, { cal: { interval: 365, unit: '°C', tol: 0.2, unc: 0.05, points: [4, 37, 72], provider: 'External lab', range: '−20–150 °C' } }],
    ['FLW-401', 'Milk reception flow meter', 'Instrument', 'Electromagnetic, DN80', 'S-RUI', 'Milk reception', 'A', null, 0, { cal: { interval: 365, unit: '%', tol: 0.5, unc: 0.15, points: [25, 50, 75], provider: 'External lab', range: '0–40 m³/h (error % of reading)' } }],
    ['TW-501', 'Torque wrench, 20–200 N·m', 'Instrument', 'Click type, ½" drive', 'S-RUI', 'Workshop', 'C', null, 0, { cal: { interval: 365, unit: 'N·m', tol: 4, unc: 1, points: [40, 100, 160], provider: 'In-house', range: '20–200 N·m (tolerance ±4% of setting)' } }],
    ['THR-102', 'Cold room 1 temperature logger', 'Instrument', 'Wireless logger, ±0.5 °C', 'S-RUI', 'Cold rooms', 'B', null, 0, { cal: { interval: 180, unit: '°C', tol: 0.5, unc: 0.1, points: [0, 4, 10], provider: 'In-house', range: '−10–50 °C' } }],
    ['SC-303', 'Bench scale, 30 kg', 'Instrument', 'd = 1 g', 'S-RUI', 'Packing hall', 'B', null, 0, { cal: { interval: 180, unit: 'g', tol: 5, unc: 1.2, points: [1000, 10000, 25000], provider: 'In-house', range: '0–30 kg' } }],
  ];
  const TECHS = [
    ['T-01', 'Peter Mwangi', 'Maintenance manager', ['Mechanical', 'Electrical', 'Boilers'], 2400, '+254722410118'],
    ['T-02', 'Lucy Wanjiku', 'Maintenance supervisor', ['Mechanical', 'Refrigeration'], 1600, '+254733902551'],
    ['T-03', 'Daniel Otieno', 'Electrical technician', ['Electrical'], 950, '+254711338204'],
    ['T-04', 'John Kiprono', 'Mechanical fitter', ['Mechanical'], 900, '+254720774613'],
    ['T-05', 'Faith Mutheu', 'Instrumentation and metrology technician', ['Instrumentation', 'Electrical'], 1100, '+254716205447'],
    ['T-06', 'Samuel Odhiambo', 'Refrigeration technician', ['Refrigeration', 'Electrical'], 1000, '+254745119062'],
    ['T-07', 'Moses Kamau', 'Boiler and steam technician', ['Boilers', 'Mechanical'], 950, '+254724663980'],
    ['T-08', 'Brian Chege', 'Electrical technician (night shift)', ['Electrical', 'Mechanical'], 950, '+254710552174'],
    ['T-09', 'Agnes Chebet', 'Technician, Nakuru centre', ['Refrigeration', 'Electrical', 'Mechanical'], 850, '+254727401339'],
  ];
  const SUPPLIERS = [
    ['SUP-01', 'Viwanda Bearings & Seals Ltd', 'Lunga Lunga Rd, Industrial Area', '+254720300411', 'sales@viwandabearings.co.ke', 2],
    ['SUP-02', 'Mlolongo Hydraulics & Pneumatics', 'Mombasa Rd, Mlolongo', '+254733561277', 'orders@mlolongohydraulics.co.ke', 3],
    ['SUP-03', 'Baridi Refrigeration Supplies', 'Kampala Rd, Industrial Area', '+254711904532', 'info@baridirefrigeration.co.ke', 4],
    ['SUP-04', 'Kiwanja Electricals Ltd', 'Likoni Rd, Industrial Area', '+254722118930', 'sales@kiwanjaelectricals.co.ke', 1],
    ['SUP-05', 'Thika Road Lubricants', 'Kasarani, Thika Rd', '+254745772018', 'orders@trlubricants.co.ke', 1],
    ['SUP-06', 'Process Spares East Africa', 'Baba Dogo Rd, Ruaraka', '+254716448803', 'spares@processspares.co.ke', 14],
  ];
  const PARTS = [
    // partNo, name, category, bin, onHand, reorderLevel, reorderQty, unitCost, supplier, for categories
    ['BRG-6205', 'Bearing 6205-2RS', 'Bearings', 'A1-03', 14, 6, 20, 650, 'SUP-01'],
    ['BRG-6308', 'Bearing 6308-ZZ', 'Bearings', 'A1-04', 5, 4, 10, 2100, 'SUP-01'],
    ['BLT-SPA1250', 'V-belt SPA 1250', 'Belts', 'A2-01', 3, 4, 10, 1450, 'SUP-01'],
    ['SEA-M35', 'Mechanical seal, 35 mm (CIP pump)', 'Seals', 'A2-06', 0, 2, 4, 18500, 'SUP-06'],
    ['SEA-HOM', 'Homogeniser piston seal kit', 'Seals', 'A2-07', 2, 1, 2, 64000, 'SUP-06'],
    ['GSK-PAS', 'Pasteuriser plate gasket set (section 3)', 'Seals', 'A3-01', 1, 1, 1, 145000, 'SUP-06'],
    ['ORK-EPDM', 'O-ring kit, EPDM food grade', 'Seals', 'A3-02', 6, 3, 6, 4200, 'SUP-01'],
    ['OIL-CMP20', 'Compressor oil, 20 L', 'Lubricants', 'B1-01', 4, 2, 4, 21500, 'SUP-05'],
    ['OIL-HYD20', 'Hydraulic oil ISO 46, 20 L', 'Lubricants', 'B1-02', 3, 2, 4, 9800, 'SUP-05'],
    ['FLT-AIR37', 'Air filter element, 37 kW compressor', 'Filters', 'B2-01', 2, 2, 4, 7400, 'SUP-02'],
    ['FLT-SEP37', 'Oil separator element, 37 kW compressor', 'Filters', 'B2-02', 1, 1, 2, 26500, 'SUP-02'],
    ['FLT-GENF', 'Generator fuel filter set', 'Filters', 'B2-03', 4, 2, 4, 6200, 'SUP-05'],
    ['FLT-GENO', 'Generator oil filter', 'Filters', 'B2-04', 3, 2, 4, 4100, 'SUP-05'],
    ['ELC-CT32', 'Contactor 32 A, 230 V coil', 'Electrical', 'C1-01', 4, 2, 4, 5600, 'SUP-04'],
    ['ELC-OL25', 'Thermal overload relay 18–25 A', 'Electrical', 'C1-02', 2, 2, 4, 4800, 'SUP-04'],
    ['ELC-PRX18', 'Inductive proximity sensor M18', 'Electrical', 'C1-03', 5, 2, 4, 3900, 'SUP-04'],
    ['INS-PT100', 'PT100 sensor, 6 mm × 100 mm', 'Instrumentation', 'C2-01', 2, 2, 4, 7800, 'SUP-04'],
    ['INS-PG16', 'Pressure gauge 0–16 bar, 100 mm', 'Instrumentation', 'C2-02', 2, 1, 2, 6500, 'SUP-02'],
    ['VLV-SOL12', 'Solenoid valve ½", steam rated', 'Valves', 'C3-01', 2, 1, 2, 12400, 'SUP-02'],
    ['HTR-JAW', 'Filler sealing-jaw heater element', 'Packing spares', 'D1-01', 3, 2, 4, 9200, 'SUP-06'],
    ['REF-R404', 'Refrigerant R404A, 10.9 kg', 'Refrigeration', 'D2-01', 2, 1, 2, 17500, 'SUP-03'],
    ['REF-CONT', 'Compressor contactor 40 A (chiller)', 'Refrigeration', 'D2-02', 1, 1, 2, 8900, 'SUP-03'],
    ['VEH-BRK', 'Brake pads, tanker axle set', 'Vehicle spares', 'E1-01', 2, 1, 2, 14800, 'SUP-02'],
    ['VEH-TYR', 'Forklift solid tyre, front', 'Vehicle spares', 'E1-02', 2, 2, 2, 23500, 'SUP-02'],
  ];
  const PM_PLANS = [
    ['PAS-001', 'Plate pack inspection and gasket check', 'calendar', 30, 'days', 240, ['Isolate, lock out and drain [photo]', 'Open plate pack, inspect plates for cracks and deposits [photo]', 'Check gaskets for hardening and tears', 'Measure tightening dimension [reading 812-818 mm]', 'Pressure test and record [reading 4.5-5.5 bar]']],
    ['HOM-001', 'Piston seal and valve inspection', 'meter', 500, 'h', 180, ['Lock out motor and fit tag [photo]', 'Remove valve block covers', 'Inspect seals and valve seats [photo]', 'Check crankcase oil level and condition', 'Run up and check homogenising pressure [reading 150-170 bar]']],
    ['SEP-001', 'Bowl clean and disc inspection', 'calendar', 30, 'days', 150, ['Dismantle bowl', 'Clean discs and inspect for damage', 'Check bowl seals', 'Check vibration after reassembly']],
    ['FIL-001', 'Sealing jaws and film path check', 'calendar', 7, 'days', 60, ['Clean jaws', 'Check heater resistance [reading 38-46 ohm]', 'Check PTFE tape [photo]', 'Test seal strength on 10 pouches']],
    ['FIL-002', 'Sealing jaws and film path check', 'calendar', 7, 'days', 60, ['Clean jaws', 'Check heater resistance [reading 38-46 ohm]', 'Check PTFE tape [photo]', 'Test seal strength on 10 pouches']],
    ['BLR-001', 'Blowdown, water test and safety valve check', 'calendar', 7, 'days', 90, ['Bottom blowdown', 'Test water TDS [reading 0-2500 ppm]', 'Lift safety valve by hand [photo]', 'Test low-water alarm and cut-out']],
    ['BLR-001', 'Statutory boiler examination preparation', 'calendar', 12, 'months', 960, ['Cool down and open boiler', 'Clean fire side and water side', 'Book Approved Person examination (OSHA 2007)', 'File examination report']],
    ['CMP-001', '2,000-hour service', 'meter', 2000, 'h', 180, ['Change oil [photo]', 'Change oil filter and air filter', 'Check separator differential pressure [reading 0-0.8 bar]', 'Check belt and coupling']],
    ['CMP-001', 'Drain and intake check', 'calendar', 1, 'months', 30, ['Check auto-drain', 'Clean intake grille', 'Record discharge temperature']],
    ['CHL-001', 'Condenser clean and refrigerant check', 'calendar', 3, 'months', 240, ['Clean condenser coils [photo]', 'Check oil level', 'Leak test with detector', 'Record discharge pressure [reading 12-16 bar]']],
    ['CHL-002', 'Condenser clean and refrigerant check', 'calendar', 3, 'months', 180, ['Clean condenser coils', 'Leak test', 'Record pressures']],
    ['GEN-001', '250-hour service', 'meter', 250, 'h', 150, ['Change engine oil and oil filter', 'Change fuel filters [photo]', 'Check coolant and belts', 'Load test 30 minutes, record voltage [reading 395-425 V]']],
    ['GEN-001', 'Weekly test run and ATS check', 'calendar', 7, 'days', 30, ['Run off load for 15 minutes', 'Simulate mains failure to test ATS', 'Check battery voltage and fuel level']],
    ['FLT-001', '250-hour service', 'meter', 250, 'h', 120, ['Change oil and filter', 'Check hydraulic hoses', 'Grease mast', 'Check brakes and horn']],
    ['FLT-002', '250-hour service', 'meter', 250, 'h', 120, ['Change oil and filter', 'Check hydraulic hoses', 'Grease mast', 'Check brakes and horn']],
    ['TRK-001', '10,000 km service', 'meter', 10000, 'km', 300, ['Change engine oil and filters', 'Check brakes and pads', 'Check tank valves and seals', 'Check tyres and lights']],
    ['TRK-002', '10,000 km service', 'meter', 10000, 'km', 240, ['Change engine oil and filters', 'Check fridge unit', 'Check brakes and tyres']],
    ['WTP-001', 'Membrane and pre-filter check', 'calendar', 1, 'months', 90, ['Change cartridge pre-filters', 'Record permeate conductivity', 'Check high-pressure pump']],
    ['CRM-001', 'Evaporator defrost and door seal check', 'calendar', 1, 'months', 60, ['Check defrost cycle', 'Inspect door seals and curtains', 'Check drain lines']],
    ['BMC-501', 'Condenser clean and agitator check', 'calendar', 1, 'months', 90, ['Clean condenser', 'Check agitator gearbox', 'Verify milk temperature reaches 4 °C within 3 h']],
    ['GEN-002', 'Monthly test run', 'calendar', 1, 'months', 30, ['Run for 15 minutes', 'Check battery and fuel']],
  ];
  const STANDARDS = [
    ['STD-01', 'Reference PRT and dry-block calibrator', 'TC-4471-26', 'External accredited laboratory (sample certificate)', 365, '°C'],
    ['STD-02', 'Dead-weight pressure tester, 0–60 bar', 'PR-1182-26', 'External accredited laboratory (sample certificate)', 365, 'bar'],
    ['STD-03', 'Test weight set, E2, 1 mg–200 g', 'MA-0930-26', 'External accredited laboratory (sample certificate)', 365, 'g'],
    ['STD-04', 'pH buffer solutions 4.01 / 7.00 / 10.01 (CRM)', 'LOT 25-118A', 'Certified reference material, supplier certificate', 180, 'pH'],
    ['STD-05', 'Torque transducer and readout', 'TQ-2215-26', 'External accredited laboratory (sample certificate)', 365, 'N·m'],
    ['STD-06', 'Test weights M1, 1–20 kg', 'MA-0931-26', 'External accredited laboratory (sample certificate)', 365, 'kg'],
  ];

  const CORR = {
    Processing: [['Product leak at plate pack', 'Leak (product, oil, steam, air)', 'Wear and tear', 'Replaced part', 'ORK-EPDM'], ['Abnormal knocking from crankcase', 'Abnormal noise or vibration', 'Lack of lubrication', 'Lubricated', null], ['Separator vibration alarm', 'Abnormal noise or vibration', 'Contamination or blockage', 'Cleaned and flushed', null], ['Motor tripped on overload', 'Electrical trip', 'Electrical fault (cable, contactor, motor)', 'Replaced part', 'ELC-OL25']],
    Packing: [['Sealing jaw not heating, pouches leaking', 'Stopped while running', 'Electrical fault (cable, contactor, motor)', 'Replaced part', 'HTR-JAW'], ['Film tracking off, rejects rising', 'Low output or pressure', 'Misalignment', 'Adjusted or realigned', null], ['Photo-eye not detecting registration mark', 'Stopped while running', 'Contamination or blockage', 'Cleaned and flushed', 'ELC-PRX18']],
    Boiler: [['Feed pump not delivering', 'Low output or pressure', 'Wear and tear', 'Replaced part', 'BRG-6205'], ['Steam leak at gauge glass', 'Leak (product, oil, steam, air)', 'Wear and tear', 'Replaced part', 'ORK-EPDM'], ['Burner flame failure', 'Will not start', 'Contamination or blockage', 'Cleaned and flushed', null]],
    Utilities: [['High discharge temperature trip', 'Overheating', 'Contamination or blockage', 'Cleaned and flushed', 'FLT-AIR37'], ['Air leak at receiver drain', 'Leak (product, oil, steam, air)', 'Wear and tear', 'Replaced part', 'VLV-SOL12'], ['V-belt slipping, low pressure', 'Low output or pressure', 'Wear and tear', 'Replaced part', 'BLT-SPA1250']],
    Refrigeration: [['Ice-water temperature rising', 'Low output or pressure', 'Contamination or blockage', 'Cleaned and flushed', null], ['Compressor contactor burnt', 'Electrical trip', 'Power supply fluctuation (KPLC)', 'Replaced part', 'REF-CONT'], ['Refrigerant leak at service valve', 'Leak (product, oil, steam, air)', 'Poor installation or previous repair', 'Repaired part', 'REF-R404']],
    Electrical: [['Failed to auto-start on mains loss', 'Will not start', 'Electrical fault (cable, contactor, motor)', 'Reset and tested', null], ['Battery charger fault', 'Electrical trip', 'Electrical fault (cable, contactor, motor)', 'Replaced part', 'ELC-CT32']],
    Vehicles: [['Hydraulic hose leaking on mast', 'Leak (product, oil, steam, air)', 'Wear and tear', 'Replaced part', 'OIL-HYD20'], ['Brakes grinding', 'Abnormal noise or vibration', 'Wear and tear', 'Replaced part', 'VEH-BRK'], ['Front tyre chunking', 'Structural damage', 'Wear and tear', 'Replaced part', 'VEH-TYR']],
    Water: [['Low permeate flow', 'Low output or pressure', 'Contamination or blockage', 'Cleaned and flushed', null], ['Blower tripping', 'Electrical trip', 'Electrical fault (cable, contactor, motor)', 'Replaced part', 'ELC-CT32']],
  };

  const CAL_EXTRA = { 'TT-101': { res: 0.01, stdU: 0.06, rep: 0.04 }, 'PG-201': { res: 0.05, stdU: 0.02, rep: 0.015 }, 'PG-202': { res: 0.05, stdU: 0.02, rep: 0.02 }, 'WB-001': { res: 10, stdU: 2, rep: 3 }, 'BAL-301': { res: 0.0001, stdU: 0.00005, rep: 0.00004 }, 'PH-302': { res: 0.01, stdU: 0.01, rep: 0.006 }, 'TH-303': { res: 0.01, stdU: 0.03, rep: 0.01 }, 'FLW-401': { res: 0.01, stdU: 0.1, rep: 0.06 }, 'TW-501': { res: 1, stdU: 0.6, rep: 0.8 }, 'THR-102': { res: 0.1, stdU: 0.06, rep: 0.05 }, 'SC-303': { res: 1, stdU: 0.6, rep: 0.6 } };
  /* GUM-style uncertainty budget: reference standard (normal, k = 2), resolution (rectangular), repeatability (normal, 1 s), temperature effect (rectangular) */
  PM.budget = function (c, repOverride) {
    const rd = (v) => Math.round(v * 1e6) / 1e6; const rep = repOverride != null ? repOverride : c.rep || 0;
    const comps = [
      { name: 'Reference standard (from its certificate)', source: 'U = ' + c.stdU + ', k = 2', dist: 'Normal', div: 2, value: c.stdU || 0 },
      { name: 'Resolution of the instrument', source: 'd = ' + c.res, dist: 'Rectangular', div: Math.sqrt(12), value: c.res || 0 },
      { name: 'Repeatability (standard deviation of 3 readings)', source: 's = ' + rep, dist: 'Normal', div: 1, value: rep },
      { name: 'Temperature effect over ±2 °C', source: 'a = ' + rd((c.tol || 0) * 0.04), dist: 'Rectangular', div: Math.sqrt(3), value: (c.tol || 0) * 0.04 },
    ].map((x) => Object.assign(x, { u: rd(x.value / x.div) }));
    const uc = Math.sqrt(comps.reduce((s, x) => s + x.u * x.u, 0)); const U = rd(2 * uc);
    return { comps, uc: rd(uc), k: 2, U, tur: U ? Math.round(((c.tol || 0) / U) * 10) / 10 : null };
  };
  PM.defaultSettings = () => ({ speed: 30, escalation: { 1: { ack: 10, l1: 10, l2: 25 }, 2: { ack: 30, l1: 30, l2: 90 }, 3: { ack: 240, l1: 240, l2: 720 }, 4: { ack: 1440, l1: 1440, l2: 2880 } }, channel: 'whatsapp', voiceOnL2: true, autoPM: true, calWarnDays: 14, approvalLimit: 50000, wrench: 0.6, feedHoursPerTick: 1 });

  PM.seed = function () {
    const r = rng(17025); const pick = (a) => a[Math.floor(r() * a.length)];
    const now = Date.now();
    const d = {
      version: 1, seq: { wo: 10380, po: 2210, pr: 5520, cal: 940 }, seededAt: now,
      tenant: { name: 'Savanna Dairies Ltd', plant: 'Ruiru processing plant', kra: 'P051XXXXXXB', phone: '+254709118200', address: 'Eastern Bypass, Ruiru', note: 'Fictional dairy used as sample data' },
      settings: PM.defaultSettings(),
      sites: [{ id: 'S-RUI', name: 'Ruiru processing plant' }, { id: 'S-NKR', name: 'Nakuru collection centre' }],
      assets: [], techs: [], suppliers: [], parts: [], plans: [], standards: [], workOrders: [], partOrders: [], calRecords: [], alerts: [],
    };
    PM.DB.data = d;
    d.techs = TECHS.map(([id, name, role, skills, rate, phone]) => ({ id, name, role, skills, rate, phone, onShift: id !== 'T-08', site: id === 'T-09' ? 'S-NKR' : 'S-RUI' }));
    d.suppliers = SUPPLIERS.map(([id, name, address, phone, email, leadDays]) => ({ id, name, address, phone, email, leadDays }));
    d.parts = PARTS.map(([partNo, name, category, bin, onHand, reorderLevel, reorderQty, unitCost, supplierId]) => ({ id: 'P-' + partNo, partNo, name, category, bin, onHand, reorderLevel, reorderQty, unitCost, supplierId, moves: [] }));
    d.standards = STANDARDS.map(([id, name, certNo, issuer, interval, unit], i) => ({ id, name, certNo, issuer, chain: 'Calibrated by an accredited laboratory against its working standards, which are traceable to national measurement standards and the SI (sample chain).', calibrated: now - (40 + i * 25) * DAY, due: now - (40 + i * 25) * DAY + interval * DAY, unit }));
    ASSETS.forEach(([tag, name, category, model, site, location, crit, meterUnit, perDay, opts], i) => {
      const installed = now - (400 + Math.floor(r() * 2600)) * DAY;
      const a = { id: 'A-' + tag, tag: 'SD-' + tag, name, category, model, siteId: site, location, criticality: crit, status: 'running', installed, serial: 'SN' + (102300 + Math.floor(r() * 899000)), costCentre: { Processing: 'CC-PROC', Packing: 'CC-PACK', Boiler: 'CC-UTIL', Utilities: 'CC-UTIL', Refrigeration: 'CC-UTIL', Electrical: 'CC-UTIL', Vehicles: 'CC-LOG', Water: 'CC-UTIL', Instrument: 'CC-QA' }[category], notes: '' };
      if (meterUnit) { const age = (now - installed) / DAY; const v = Math.round(perDay * age * (0.85 + r() * 0.1)); a.meter = { unit: meterUnit, value: v, perDay, readings: [] }; for (let k = 12; k >= 0; k--) a.meter.readings.push({ t: now - k * 7 * DAY - 6 * H, v: Math.round(v - perDay * k * 7 * (0.9 + r() * 0.2)), by: 'Shift operator' }); a.meter.value = a.meter.readings[a.meter.readings.length - 1].v; }
      if (opts && opts.cal) { a.cal = Object.assign({ last: null, due: null, status: 'pass' }, opts.cal, CAL_EXTRA[tag] || {}); a.cal.unc = PM.budget(a.cal).U; }
      d.assets.push(a);
    });
    const SYS = [['PROC', 'Milk processing line 1', 'Processing hall', 'A', ['PAS-001', 'HOM-001', 'SEP-001', 'CIP-001']], ['RCV', 'Milk reception', 'Milk reception', 'A', ['WB-001', 'FLW-401']], ['PACK', 'Packing lines', 'Packing hall', 'A', ['FIL-001', 'FIL-002', 'YOG-001', 'SC-303']], ['STEAM', 'Steam system', 'Boiler house', 'A', ['BLR-001', 'BLR-002', 'PG-202']], ['AIR', 'Compressed air system', 'Utilities', 'A', ['CMP-001', 'CMP-002']], ['COOL', 'Refrigeration plant', 'Utilities', 'A', ['CHL-001', 'CHL-002', 'CRM-001']], ['PWR', 'Standby power', 'Utilities', 'A', ['GEN-001']], ['FLEET', 'Vehicles and handling', 'Dispatch yard', 'B', ['FLT-001', 'FLT-002', 'TRK-001', 'TRK-002']], ['WTR', 'Water and effluent', 'Water and effluent', 'B', ['WTP-001', 'ETP-001']], ['LAB', 'QC laboratory instruments', 'QC laboratory', 'B', ['BAL-301', 'PH-302', 'TH-303']], ['WSH', 'Workshop tools', 'Workshop', 'C', ['TW-501']], ['NKR', 'Nakuru collection centre', 'Collection centre', 'A', ['BMC-501', 'GEN-002']]];
    SYS.forEach(([k, name, loc, crit, kids]) => { const id = 'A-SYS-' + k; d.assets.push({ id, tag: 'SD-SYS-' + k, name, category: 'System', model: 'System (groups ' + kids.length + ' assets)', siteId: k === 'NKR' ? 'S-NKR' : 'S-RUI', location: loc, criticality: crit, status: 'running', installed: now - 2900 * DAY, serial: '—', costCentre: 'CC-SYS', notes: '', parentId: null }); kids.forEach((t) => { const c = d.assets.find((a) => a.tag === 'SD-' + t); if (c) c.parentId = id; }); });
    [['TT-101', 'PAS-001'], ['PG-201', 'BLR-001'], ['THR-102', 'CRM-001']].forEach(([c, p]) => { d.assets.find((a) => a.tag === 'SD-' + c).parentId = 'A-' + p; });
    d.assets.forEach((a) => { if (a.parentId === undefined) a.parentId = null; if (a.meter) a.meter.feed = { source: ['CMP-001', 'GEN-001', 'HOM-001', 'CHL-001', 'TRK-001', 'FIL-002'].includes(a.tag.replace('SD-', '')) ? 'iot' : 'manual', gateway: a.tag.startsWith('SD-TRK') ? 'Telematics unit (demo)' : 'Plant IoT gateway GW-01 (demo)', on: true }; });
    const sens = (tag, key, label, unit, base, lo, hi, alarm, dir) => { const a = d.assets.find((x) => x.tag === 'SD-' + tag); a.sensors = a.sensors || []; const hist = []; let v = base; for (let k = 0; k < 40; k++) { v = Math.max(lo - (hi - lo), Math.min(hi + (hi - lo) * 0.3, v + (r() - 0.5) * (hi - lo) * 0.25)); hist.push(Math.round(v * 100) / 100); } a.sensors.push({ key, label, unit, value: hist[hist.length - 1], normal: [lo, hi], alarm, dir: dir || 'high', history: hist, over: 0, drift: 0 }); };
    sens('CMP-001', 'temp', 'Discharge temperature', '°C', 87, 82, 92, 100); sens('CHL-001', 'water', 'Ice-water supply temperature', '°C', 1.8, 1, 2.5, 4); sens('BMC-501', 'milk', 'Milk temperature', '°C', 3.9, 3.5, 4.3, 6); sens('BLR-001', 'press', 'Drum pressure', 'bar', 9.6, 9, 10, 10.6); sens('HOM-001', 'vib', 'Crankcase vibration', 'mm/s', 3.1, 2, 4.5, 7.1);
    const asset = (tag) => d.assets.find((a) => a.tag === 'SD-' + tag);
    const tech = (id) => d.techs.find((t) => t.id === id);
    const techFor = (a) => { const sk = PM.SKILL_OF[a.category]; const c = d.techs.filter((t) => t.skills.includes(sk) && t.site === a.siteId && !/manager|supervisor/i.test(t.role)); return c.length ? pick(c) : tech('T-04'); };
    d.plans = PM_PLANS.map(([tag, title, trigger, every, unit, estMins, tasks], i) => ({ id: 'PMP-' + String(i + 1).padStart(3, '0'), assetId: asset(tag).id, title, trigger, every, unit, estMins, tasks, leadDays: trigger === 'calendar' ? (every >= 3 && unit === 'months' ? 7 : every >= 30 || unit === 'months' ? 3 : 1) : 0, leadMeter: trigger === 'meter' ? Math.round(every * 0.05) : 0, active: true, assignTo: null }));

    // ---------------- history
    const wo = (o) => { d.seq.wo++; const w = Object.assign({ id: PM.uid('wo'), no: 'WO-' + d.seq.wo, events: [], labour: [], parts: [], photos: [], checklist: [], assignees: [], failure: null, downtime: null, escalation: 0 }, o); d.workOrders.push(w); return w; };
    const ev = (w, s, t, by, note) => { w.events.push({ s, t, by, note: note || '' }); if (!['note', 'escalated', 'ack'].includes(s)) w.status = s; };
    const corrective = (a, t0, i) => {
      const lib = CORR[a.category] || CORR.Processing; const [title, problem, cause, remedy, part] = pick(lib);
      const t = techFor(a); const pri = a.criticality === 'A' ? (r() < 0.45 ? 1 : 2) : a.criticality === 'B' ? (r() < 0.6 ? 2 : 3) : 3;
      const w = wo({ type: 'corrective', priority: pri, assetId: a.id, title, description: title + '. Reported by the shift operator.', reportedBy: { name: pick(['Shift operator, line ' + (1 + Math.floor(r() * 2)), 'Nancy Wairimu (production)', 'Kevin Mutua (QA)', 'Joseph Ngugi (stores)']), via: r() < 0.6 ? 'QR' : 'Desk' }, createdAt: t0 });
      const resp = (pri === 1 ? 5 + r() * 15 : pri === 2 ? 15 + r() * 50 : 60 + r() * 300) * MIN;
      const tA = t0 + resp * 0.4, tArr = t0 + resp, tStart = tArr + (5 + r() * 15) * MIN; let tC = tStart + (0.5 + r() * (pri === 1 ? 4 : 7)) * H;
      ev(w, 'reported', t0, w.reportedBy.name, 'Fault reported via ' + (w.reportedBy.via === 'QR' ? 'asset QR tag' : 'maintenance desk'));
      ev(w, 'assigned', tA, 'Lucy Wanjiku', 'Assigned to ' + t.name); w.assignees = [t.id]; w.ackAt = tA + 2 * MIN; ev(w, 'ack', w.ackAt, t.name, 'Alert acknowledged');
      ev(w, 'arrived', tArr, t.name, 'Arrival logged by scanning the asset tag'); ev(w, 'in_progress', tStart, t.name, '');
      const usesPart = part && r() < 0.75; let waited = 0;
      if (usesPart) {
        const p = d.parts.find((x) => x.partNo === part); const inStock = r() < 0.7;
        if (!inStock) { const tN = tStart + 40 * MIN; ev(w, 'parts_needed', tN, t.name, p.name + ' not in stores'); ev(w, 'parts_ordered', tN + 2 * H, 'Lucy Wanjiku', 'PO raised to ' + d.suppliers.find((s) => s.id === p.supplierId).name); const tR = tN + (6 + r() * 30) * H; ev(w, 'parts_received', tR, 'Stores', 'Received and issued'); waited = tR - tN; ev(w, 'in_progress', tR + 20 * MIN, t.name, 'Repair resumed'); tC += waited + 20 * MIN; }
        w.parts.push({ partId: p.id, qty: 1, unitCost: p.unitCost, issuedAt: tStart + (inStock ? 10 * MIN : waited) });
      }
      ev(w, 'completed', tC, t.name, remedy);
      w.labour.push({ techId: t.id, start: tStart, end: tC - waited, mins: Math.round((tC - waited - tStart) / MIN) });
      w.failure = { problem, cause, remedy, notes: { 'Wear and tear': 'Normal end of life for the part. Kept to the PM interval.', 'Lack of lubrication': 'Lubrication point missed. Added to the weekly PM checklist.', 'Power supply fluctuation (KPLC)': 'Voltage dip recorded on the main incomer. Surge protection review raised.', 'Misalignment': 'Realigned with a dial gauge. Check again at the next PM.' }[cause] || 'See remedy.' };
      const stopped = pri <= 2 || r() < 0.3; if (stopped) { w.downtime = { start: t0, end: tC + 10 * MIN }; }
      if (tC + 2 * H < now) { ev(w, 'closed', tC + (1 + r() * 20) * H, 'Lucy Wanjiku', 'Verified with production; asset running'); w.verifiedBy = 'Lucy Wanjiku'; }
      w.completedAt = tC; w.startedAt = tStart; w.due = t0 + (pri === 1 ? 4 : pri === 2 ? 24 : 72) * H;
      return w;
    };
    // corrective history: weighted by criticality
    const fleet = d.assets.filter((a) => !['Instrument', 'System'].includes(a.category));
    for (let k = 0; k < 74; k++) { const a = pick(fleet.filter((x) => x.criticality === 'A').concat(fleet)); const t0 = now - (2 + r() * 118) * DAY; corrective(a, t0, k); }
    // PM history
    d.plans.forEach((pl) => {
      const a = d.assets.find((x) => x.id === pl.assetId);
      const days = pl.trigger === 'calendar' ? (pl.unit === 'days' ? pl.every : pl.unit === 'weeks' ? pl.every * 7 : pl.every * 30.4) : pl.every / a.meter.perDay;
      let due = now - Math.min(120, days * Math.floor(120 / days)) * DAY + (r() * 0.5 - 0.25) * days * DAY;
      if (days > 120) due = now - (20 + r() * 60) * DAY;
      let last = null;
      while (due < now - 1 * DAY) {
        const t = techFor(a); const created = due - pl.leadDays * DAY; const late = r() < 0.12; const done = due + (late ? (1 + r() * 4) * DAY : -(r() * 0.8) * DAY);
        if (done > now - 2 * H) break;
        const w = wo({ type: 'preventive', priority: 3, assetId: a.id, planId: pl.id, title: pl.title, description: 'Planned maintenance generated from ' + pl.id + '.', reportedBy: { name: 'PM scheduler', via: 'PM' }, createdAt: created, due, checklist: pl.tasks.map((x) => Object.assign(PM.parseStep(x), { done: true, value: PM.parseStep(x).reading ? Math.round(((PM.parseStep(x).reading.min + PM.parseStep(x).reading.max) / 2) * 10) / 10 : undefined })) });
        ev(w, 'reported', created, 'PM scheduler', `Generated ${pl.leadDays} day(s) before due`); ev(w, 'assigned', created + 5 * MIN, 'Lucy Wanjiku', 'Assigned to ' + t.name); w.assignees = [t.id];
        const st = done - pl.estMins * MIN * (0.8 + r() * 0.5); ev(w, 'arrived', st - 10 * MIN, t.name, ''); ev(w, 'in_progress', st, t.name, ''); ev(w, 'completed', done, t.name, 'All checklist items done');
        w.labour.push({ techId: t.id, start: st, end: done, mins: Math.round((done - st) / MIN) }); w.completedAt = done; w.startedAt = st;
        if (done + 3 * H < now) ev(w, 'closed', done + (1 + r() * 6) * H, 'Lucy Wanjiku', 'Checked and closed');
        if (pl.unit === 'h' || pl.unit === 'km' || pl.unit === 'cycles') w.meterAt = Math.round(a.meter.value - ((now - done) / DAY) * a.meter.perDay);
        last = { t: done, meter: w.meterAt };
        due += days * DAY;
      }
      if (last) { pl.lastDoneAt = last.t; pl.lastDoneMeter = last.meter; } else { pl.lastDoneAt = now - days * 0.6 * DAY; pl.lastDoneMeter = a.meter ? Math.round(a.meter.value - pl.every * 0.6) : null; }
    });
    // calibration history
    d.assets.filter((a) => a.cal).forEach((a, i) => {
      const iv = a.cal.interval; const offsets = { 'SD-PH-302': iv + 5, 'SD-TW-501': iv + 20, 'SD-PG-202': iv - 3, 'SD-THR-102': iv - 10 };
      const lastAgo = offsets[a.tag] != null ? offsets[a.tag] : 20 + Math.floor(r() * (iv - 40));
      [lastAgo + iv, lastAgo].forEach((ago, k) => { if (ago > 400) return; const t = now - ago * DAY; const rec = PM.makeCalRecord(a, t, r, k === 0 && a.tag === 'SD-TT-101'); d.calRecords.push(rec); a.cal.last = t; a.cal.due = t + iv * DAY; a.cal.status = rec.result === 'fail' ? 'fail' : 'pass'; });
    });

    // ---------------- today: live work
    const T = (m) => now - m * MIN;
    const live = (tag, o) => { const a = asset(tag); return wo(Object.assign({ assetId: a.id, createdAt: T(o.ago), due: T(o.ago) + (o.priority === 1 ? 4 : o.priority === 2 ? 24 : 72) * H, reportedBy: o.reportedBy || { name: 'Shift operator', via: 'QR' } }, o)); };
    // 1. P1 fresh from QR, not acknowledged, line stopped
    let w = live('FIL-002', { ago: 7, type: 'corrective', priority: 1, title: 'Sealing jaw not heating, line 2 stopped', description: 'Pouches coming out unsealed on the cross jaw. Line stopped at 09:40 shift B. Photo attached.', reportedBy: { name: 'Nancy Wairimu (line 2 operator)', phone: '+254712660431', via: 'QR' } });
    ev(w, 'reported', T(7), 'Nancy Wairimu', 'Reported by scanning the QR tag on the filler'); w.assignees = ['T-03']; ev(w, 'assigned', T(7), 'Auto-assign', 'Assigned to Daniel Otieno (Electrical, on shift)'); w.downtime = { start: T(9), end: null }; asset('FIL-002').status = 'down'; w.photos.push({ t: T(7), by: 'Nancy Wairimu', sample: 'jaw' });
    // 2. P2 compressor high temp: acknowledged and arrived
    w = live('CMP-001', { ago: 48, type: 'corrective', priority: 2, title: 'High discharge temperature warning (104 °C)', description: 'Controller showing 104 °C, normal is 85–90 °C.' });
    ev(w, 'reported', T(48), 'Utilities operator', 'Reported at the maintenance desk'); ev(w, 'assigned', T(45), 'Lucy Wanjiku', 'Assigned to John Kiprono'); w.assignees = ['T-04']; w.ackAt = T(43); ev(w, 'ack', T(43), 'John Kiprono', 'Alert acknowledged'); ev(w, 'arrived', T(30), 'John Kiprono', 'Arrival logged by scanning SD-CMP-001');
    // 3. P2 homogeniser in progress
    w = live('HOM-001', { ago: 140, type: 'corrective', priority: 2, title: 'Knocking noise from crankcase', description: 'Rhythmic knock at full pressure, oil looks dark.' });
    ev(w, 'reported', T(140), 'Shift supervisor, processing', ''); ev(w, 'assigned', T(135), 'Lucy Wanjiku', 'Assigned to John Kiprono and Moses Kamau'); w.assignees = ['T-04', 'T-07']; w.ackAt = T(133); ev(w, 'ack', T(133), 'John Kiprono', 'Alert acknowledged'); ev(w, 'arrived', T(120), 'John Kiprono', ''); ev(w, 'in_progress', T(105), 'John Kiprono', 'Oil drained for inspection'); w.startedAt = T(105); w.downtime = { start: T(110), end: null }; asset('HOM-001').status = 'down';
    // 4. CIP pump seal: parts needed, request waiting approval
    w = live('CIP-001', { ago: 300, type: 'corrective', priority: 2, title: 'Caustic leaking at supply pump seal', description: 'Steady drip at the mechanical seal of the CIP supply pump.' });
    ev(w, 'reported', T(300), 'CIP operator', ''); ev(w, 'assigned', T(290), 'Lucy Wanjiku', 'Assigned to John Kiprono'); w.assignees = ['T-04']; w.ackAt = T(288); ev(w, 'ack', T(288), 'John Kiprono', ''); ev(w, 'arrived', T(270), 'John Kiprono', ''); ev(w, 'in_progress', T(255), 'John Kiprono', ''); ev(w, 'parts_needed', T(215), 'John Kiprono', 'Mechanical seal 35 mm needed; none in stores'); w.startedAt = T(255); w.labour.push({ techId: 'T-04', start: T(255), end: T(215), mins: 40 });
    const prCip = { woId: w.id, partId: 'P-SEA-M35', qty: 1 };
    // 5. Forklift hydraulic leak: parts ordered
    w = live('FLT-002', { ago: 60 * 26, type: 'corrective', priority: 3, title: 'Hydraulic hose leaking on the mast', description: 'Oil on the floor under the mast; lift is slow.' });
    ev(w, 'reported', T(60 * 26), 'Dispatch supervisor', ''); ev(w, 'assigned', T(60 * 25.5), 'Lucy Wanjiku', 'Assigned to Brian Chege'); w.assignees = ['T-08']; w.ackAt = T(60 * 25.4); ev(w, 'ack', w.ackAt, 'Brian Chege', ''); ev(w, 'arrived', T(60 * 25), 'Brian Chege', ''); ev(w, 'in_progress', T(60 * 24.8), 'Brian Chege', ''); ev(w, 'parts_needed', T(60 * 24), 'Brian Chege', 'Hose assembly 3/8" × 1.4 m'); ev(w, 'parts_ordered', T(60 * 22), 'Lucy Wanjiku', 'PO raised'); w.startedAt = T(60 * 24.8); w.downtime = { start: T(60 * 26), end: null }; asset('FLT-002').status = 'down';
    const prFlt = { woId: w.id, partId: 'P-OIL-HYD20', qty: 1, note: 'Plus hose assembly 3/8" × 1.4 m (non-stock)' };
    // 6. Chiller 2 contactor: parts received, ready to resume
    w = live('CHL-002', { ago: 60 * 7, type: 'corrective', priority: 2, title: 'Compressor 2 not starting, contactor burnt', description: 'Burnt smell at the panel after a power dip.' });
    ev(w, 'reported', T(420), 'Utilities operator', ''); ev(w, 'assigned', T(410), 'Lucy Wanjiku', 'Assigned to Samuel Odhiambo'); w.assignees = ['T-06']; w.ackAt = T(408); ev(w, 'ack', T(408), 'Samuel Odhiambo', ''); ev(w, 'arrived', T(390), 'Samuel Odhiambo', ''); ev(w, 'in_progress', T(380), 'Samuel Odhiambo', ''); ev(w, 'parts_needed', T(350), 'Samuel Odhiambo', 'Contactor 40 A'); ev(w, 'parts_ordered', T(330), 'Lucy Wanjiku', 'PO raised to Baridi Refrigeration Supplies'); ev(w, 'parts_received', T(25), 'Stores', 'Delivered, ready to issue'); w.startedAt = T(380); w.labour.push({ techId: 'T-06', start: T(380), end: T(350), mins: 30 });
    const prChl = { woId: w.id, partId: 'P-REF-CONT', qty: 1 };
    // 7. Boiler feed pump: completed awaiting verification
    w = live('BLR-001', { ago: 60 * 5, type: 'corrective', priority: 2, title: 'Feed pump bearing noisy', description: 'Grinding from the feed pump motor end.' });
    ev(w, 'reported', T(300), 'Boiler attendant', ''); ev(w, 'assigned', T(295), 'Lucy Wanjiku', 'Assigned to Moses Kamau'); w.assignees = ['T-07']; w.ackAt = T(293); ev(w, 'ack', T(293), 'Moses Kamau', ''); ev(w, 'arrived', T(280), 'Moses Kamau', ''); ev(w, 'in_progress', T(270), 'Moses Kamau', 'Switched to standby pump'); ev(w, 'completed', T(150), 'Moses Kamau', 'Replaced bearing 6205-2RS, aligned coupling'); w.startedAt = T(270); w.completedAt = T(150); w.labour.push({ techId: 'T-07', start: T(270), end: T(150), mins: 120 }); w.parts.push({ partId: 'P-BRG-6205', qty: 2, unitCost: 650, issuedAt: T(250) }); w.failure = { problem: 'Abnormal noise or vibration', cause: 'Lack of lubrication', remedy: 'Replaced part', notes: 'Grease nipple blocked. Cleared and added to the weekly PM.' };
    // 8. P1 at Nakuru escalated earlier (acknowledged late)
    w = live('BMC-501', { ago: 95, type: 'corrective', priority: 1, title: 'Milk not cooling below 9 °C', description: 'Evening milk at 9 °C after 3 hours. Risk of rejection.', reportedBy: { name: 'Nakuru centre clerk', via: 'QR' } });
    ev(w, 'reported', T(95), 'Nakuru centre clerk', 'Reported by scanning the QR tag'); w.assignees = ['T-09']; ev(w, 'assigned', T(95), 'Auto-assign', 'Assigned to Agnes Chebet'); ev(w, 'escalated', T(85), 'System', 'Not acknowledged in 10 min, escalated to Lucy Wanjiku (supervisor)'); w.escalation = 1; w.ackAt = T(80); ev(w, 'ack', T(80), 'Agnes Chebet', 'Acknowledged after escalation'); ev(w, 'arrived', T(55), 'Agnes Chebet', ''); ev(w, 'in_progress', T(50), 'Agnes Chebet', 'Condenser fan not turning'); w.startedAt = T(50); w.downtime = { start: T(100), end: null }; asset('BMC-501').status = 'down';
    // PM due / overdue now — generated by the scheduler on first run
    d.plans.forEach((pl) => { if (pl.trigger === 'calendar' && ['FIL-001', 'BLR-001', 'GEN-001'].some((t) => pl.assetId === 'A-' + t) && pl.every === 7) pl.lastDoneAt = now - (pl.assetId === 'A-GEN-001' ? 9 : 6) * DAY; });
    const hm = d.plans.find((p) => p.assetId === 'A-HOM-001'); hm.lastDoneMeter = asset('HOM-001').meter.value - 488;
    const g = d.plans.find((p) => p.assetId === 'A-GEN-001' && p.trigger === 'meter'); g.lastDoneMeter = asset('GEN-001').meter.value - 262;
    const cp = d.plans.find((p) => p.assetId === 'A-CMP-001' && p.trigger === 'meter'); cp.lastDoneMeter = asset('CMP-001').meter.value - (cp.every - cp.leadMeter - 6); cp.lastDoneAt = now - 100 * DAY;
    d.workOrders.filter((w) => w.planId === cp.id && PM.isOpenSeed(w)).forEach((w) => { w.status = 'closed'; });

    // part orders
    const po = (o, stage, ago) => {
      const p = d.parts.find((x) => x.id === o.partId); d.seq.pr++;
      const x = Object.assign({ id: PM.uid('po'), reqNo: 'PR-' + d.seq.pr, poNo: null, supplierId: p.supplierId, unitCost: p.unitCost, status: 'requested', events: [], createdAt: T(ago), requestedBy: 'John Kiprono' }, o);
      const steps = PM.PO_FLOW.slice(0, PM.PO_FLOW.indexOf(stage) + 1); let t = T(ago);
      steps.forEach((s, i) => { if (s === 'ordered') { d.seq.po++; x.poNo = 'PO-' + d.seq.po; x.expected = t + d.suppliers.find((s2) => s2.id === x.supplierId).leadDays * DAY; } x.events.push({ s, t, by: s === 'requested' ? x.requestedBy : s === 'approved' ? 'Peter Mwangi' : s === 'ordered' ? 'Lucy Wanjiku' : 'Stores (Joseph Ngugi)' }); x.status = s; t += (i === 0 ? 30 : 90) * MIN; });
      d.partOrders.push(x); return x;
    };
    po(prCip, 'requested', 210);
    po(prFlt, 'ordered', 60 * 22).requestedBy = 'Brian Chege';
    po(prChl, 'delivered', 345).requestedBy = 'Samuel Odhiambo';
    po({ partId: 'P-BLT-SPA1250', qty: 10, woId: null, requestedBy: 'Lucy Wanjiku', note: 'Below reorder level' }, 'approved', 60 * 30);
    // history of completed orders
    for (let k = 0; k < 18; k++) { const p = pick(d.parts); const x = po({ partId: p.id, qty: p.reorderQty, woId: null, requestedBy: 'Lucy Wanjiku', note: 'Restock' }, 'issued', 60 * 24 * (5 + r() * 110)); x.events.forEach((e, i) => (e.t = x.createdAt + i * (i === 3 ? p.reorderQty * 0 + 2 * DAY : 3 * H))); }
    d.partOrders.sort((a, b) => b.createdAt - a.createdAt);
    d.workOrders.sort((a, b) => b.createdAt - a.createdAt);
    // seed alerts for today's work
    d.workOrders.filter((x) => x.createdAt > now - DAY && x.type === 'corrective').forEach((x) => x.assignees.forEach((tid) => PM.alert(x, tid, 0, x.createdAt + MIN, d)));
    const bmc = d.workOrders.find((x) => x.assetId === 'A-BMC-501' && x.createdAt > now - DAY); PM.alert(bmc, 'T-02', 1, T(85), d);
    return d;
  };

  PM.isOpenSeed = (w) => !['closed', 'cancelled'].includes(w.status);
  PM.parseStep = function (s) { const o = { text: String(s), photo: false, reading: null }; o.text = o.text.replace(/\s*\[photo\]/i, () => { o.photo = true; return ''; }).replace(/\s*\[reading ([\d.]+)-([\d.]+) ([^\]]+)\]/i, (_, a, b, u) => { o.reading = { min: Number(a), max: Number(b), unit: u.trim() }; return ''; }).trim(); return o; };
  PM.stepToText = (st) => st.text + (st.photo ? ' [photo]' : '') + (st.reading ? ` [reading ${st.reading.min}-${st.reading.max} ${st.reading.unit}]` : '');
  PM.makeCalRecord = function (a, t, r = Math.random, forceAdjust) {
    const c = a.cal; const std = { '°C': 'STD-01', bar: 'STD-02', g: c.unit === 'g' && c.tol < 0.01 ? 'STD-03' : 'STD-06', pH: 'STD-04', 'N·m': 'STD-05', kg: 'STD-06', '%': 'STD-01' }[c.unit] || 'STD-01';
    const pts = c.points.map((n) => { const drift = (r() - 0.45) * c.tol * (forceAdjust ? 2.6 : 1.3); const found = round(n + drift, dp(c)); const left = Math.abs(found - n) > c.tol * 0.6 ? round(n + (r() - 0.5) * c.tol * 0.3, dp(c)) : found; return { nominal: n, asFound: found, asLeft: left }; });
    const bud = PM.budget(c);
    const rec = { budget: bud, id: PM.uid('cal'), no: 'CAL-' + new Date(t).getFullYear().toString().slice(2) + String(++PM.DB.data.seq.cal).padStart(4, '0'), assetId: a.id, t, techId: c.provider === 'External lab' ? null : 'T-05', provider: c.provider, lab: c.provider === 'External lab' ? 'External accredited laboratory (sample)' : 'Savanna Dairies in-house metrology', standardId: std, env: { temp: round(20 + r() * 4, 1), rh: Math.round(45 + r() * 15) }, points: pts, tol: c.tol, unc: bud.U, unit: c.unit, method: methodFor(c.unit), approvedBy: 'Peter Mwangi', standardCert: (PM.DB.data.standards.find((s) => s.id === std) || {}).certNo };
    PM.evalCal(rec); return rec;
  };
  function methodFor(u) { return { '°C': 'Comparison against reference PRT in a dry-block calibrator (internal method MT-01)', bar: 'Comparison against dead-weight tester, rising and falling (MT-02)', g: 'Direct loading with certified weights (MT-03, after OIML R 76)', kg: 'Direct loading with certified weights and build-up (MT-03)', pH: 'Two-point slope and offset check with certified buffers (MT-04)', 'N·m': 'Torque transducer comparison, 5 clicks per point (MT-05, after ISO 6789)', '%': 'Master meter comparison at three flow rates (MT-06)' }[u] || 'Comparison method'; }
  function dp(c) { return c.tol < 0.001 ? 4 : c.tol < 0.1 ? 3 : c.tol < 1 ? 2 : c.tol < 10 ? 1 : 0; }
  PM.calDp = dp;
  function round(v, p) { const f = Math.pow(10, p); return Math.round(v * f) / f; }
  PM.evalCal = function (rec) {
    rec.points.forEach((p) => { p.errFound = round(p.asFound - p.nominal, 6); p.errLeft = round(p.asLeft - p.nominal, 6); p.passFound = Math.abs(p.errFound) <= rec.tol + 1e-12; p.passLeft = Math.abs(p.errLeft) <= rec.tol + 1e-12; });
    const found = rec.points.every((p) => p.passFound), left = rec.points.every((p) => p.passLeft);
    rec.asFoundResult = found ? 'pass' : 'fail'; rec.result = left ? (found ? 'pass' : 'adjusted') : 'fail';
    return rec;
  };

  PM.alert = function (w, techId, level, t = Date.now(), d = PM.DB.data, kind) {
    const tc = d.techs.find((x) => x.id === techId); const a = d.assets.find((x) => x.id === w.assetId);
    const lvl = ['', 'ESCALATION 1: ', 'ESCALATION 2: '][level] || '';
    const text = kind === 'cal' ? `Calibration ${w.overdue ? 'OVERDUE' : 'due'}: ${a.tag} ${a.name}, due ${PM.fmtDate(a.cal.due)}.` : kind === 'pm' ? `PM due: ${w.no} ${a.tag} ${w.title}. Due ${PM.fmtDate(w.due)}.` : `${lvl}${w.no} P${w.priority} ${a.tag} ${a.name} (${a.location}): ${w.title}. ${level ? 'Not acknowledged yet. ' : ''}Reply 1 to accept.`;
    d.alerts.unshift({ id: PM.uid('al'), t, techId, channel: level === 2 && d.settings.voiceOnL2 ? 'voice' : d.settings.channel, woId: w.id || null, assetId: a.id, level, text, kind: kind || 'wo', ackAt: null });
    if (d.alerts.length > 500) d.alerts.length = 500;
  };
})();
