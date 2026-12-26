# Solar devices DSS can build or resell

Eight device concepts for Dynamic Smart Systems (Genesis House, Utawala, Nairobi; 0712 936 685). Each one feeds a Pentarch Systems dashboard that already exists as a working demo. The shared core is the same in every device: an ESP32 microcontroller, a sensor or meter interface, and a link home over Wi-Fi or a Safaricom GSM SIM. That keeps firmware, spares and technician training simple.

## How to read the prices

- **Retail parts** means single units bought in Nairobi in December 2026, with the shop named and linked in the source list at the end. Several Nerokas lines showed "out of stock" on the day; Jumia and Jiji carry the same modules.
- **Estimate** means no Kenyan listing was found for that exact part, so the figure is a typical Nairobi trade price. Confirm it before quoting.
- **Volume cost** is the expected cost per unit at 100+ units. It assumes a custom PCB with a bare ESP32-WROOM module and imported modules (LCSC or AliExpress). It is usually 40–55% of the retail-parts total.
- **Sell price** is a proposed DSS price to the client, excluding VAT. Installation is quoted separately unless stated. "+ plan" means a DSS service plan the client pays DSS; Pentarch software costs are not shown.
- **VAT.** These devices are monitoring and control electronics, so they carry VAT at 16%. The exemption in the VAT Act (First Schedule Part I item 113) covers specialised solar generation equipment such as photovoltaic modules, and the zero rate (Second Schedule item 32) covers solar and lithium-ion batteries of tariff heading 8507.60.00 (KRA consolidated VAT Act, 2026: https://www.kra.go.ke/images/publications/Value-Added-Tax-Act-2026.pdf).

| # | Device | BOM at retail parts (KES) | Volume cost (KES) | Proposed sell price (KES) | Feeds |
|---|---|---|---|---|---|
| 1 | SolarLink inverter logger | 6,739 | 3,200 | 7,500 + plan | Solar Monitor |
| 2 | PlotMeter landlord sub-meter (4 units) | 29,629 | 16,500 | 45,000 installed | Solar Monitor / PayGo token engine |
| 3 | FarmFlow pump and drip controller | 15,829 | 9,000 | 18,500 | FarmFlow |
| 4 | ColdGuard cold-room and fridge monitor | 9,389 | 5,200 | 14,500 + plan | Solar Monitor alarms |
| 5 | GreenHouse climate controller | 12,579 | 7,000 | 22,000 installed | FarmFlow |
| 6 | PAYG lock module | 4,069 | 1,800 | 3,500–4,500 to PAYG firms | PayGo |
| 7 | GridWatch outage and generator monitor | 12,699 | 6,800 | 16,500 + plan | Solar Monitor and Solar Design |
| 8 | SunHeat solar water heater controller | 7,919 | 4,300 | 12,500 installed | Solar Monitor |

---

## 1. SolarLink inverter logger

**What it does.** It reads any inverter with an RS485 Modbus port (Deye, Growatt, Felicity, most hybrids sold in Kenya) every 60 seconds. It records PV power, battery voltage, state of charge, load, grid status, fault codes and temperature, and sends them to Pentarch Solar Monitor over Wi-Fi or, where there is no Wi-Fi, a Safaricom M2M SIM. Readings are kept on the device with timestamps from a real-time clock and sent when the link returns.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board, USB-C | 1 | 1,499 | 1,499 | Jiji (Viroh Store) [S1] |
| MAX485 TTL-to-RS485 module | 1 | 150 | 150 | Nerokas [S2] |
| SIM800L V2.0 GSM module with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| Hi-Link 5 V 5 W AC-DC module | 1 | 650 | 650 | Nerokas [S4] |
| DS3231 real-time clock | 1 | 450 | 450 | Nerokas [S5] |
| IP65 junction box 150 × 100 × 70 mm | 1 | 1,200 | 1,200 | Nerokas [S6] |
| PG13.5 cable gland | 2 | 120 | 240 | Nerokas [S6] |
| PCB, terminals, fuse, TVS diodes, RJ45 | 1 | 600 | 600 | Estimate |
| **Total** | | | **6,739** | |

**Build notes.** Use one Modbus register map per inverter brand and pick it during commissioning. The SIM800L is a 2G module, which works on Safaricom today; version 2 should move to a 4G Cat-1 module such as the SIMCom A7670, at an estimated KES 3,500–4,500 in Nairobi, before 2G is switched off. Budget KES 100–250 a month for M2M data (estimate).

**Dashboard.** Pentarch Solar Monitor: the fleet map, site power flow, alarms and the client savings app. An alarm can be sent straight to Pentarch Solar Field as a service call for the crew.

**Pitch.** Every DSS system with a SolarLink logger tells you it has a problem before the client calls you. A battery running low, an inverter fault, a Kenya Power outage or panels losing a fifth of their output to dust all show on one map for every brand you install. The client gets a phone view of what the sun saved them this month. You get a reason to sell a yearly service plan instead of waiting for a breakdown call.

---

## 2. PlotMeter landlord sub-meter

**What it does.** One board serves four rental units. Each unit has its own energy meter and its own contactor. Tenants buy units by M-Pesa; when a unit's balance runs out, its contactor opens. The landlord sees use per unit, and tenants get an SMS with their balance. It uses the same token and M-Pesa engine as Pentarch PayGo.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| PZEM-004T 100 A energy meter with CT | 4 | 2,800 | 11,200 | Nerokas [S7] |
| Contactor 25 A 2-pole, 230 V coil | 4 | 2,200 | 8,800 | Estimate |
| Relay 12 V 10 A (contactor drivers) | 4 | 120 | 480 | Nerokas [S8] |
| Hi-Link 12 V and 5 V 5 W modules | 2 | 650 | 1,300 | Nerokas [S4] |
| SIM800L V2.0 with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| OLED 128 × 64 display | 1 | 550 | 550 | Nerokas [S9] |
| 4 × 3 keypad (balance check, token entry) | 1 | 450 | 450 | Nerokas [S10] |
| IP65 enclosure 220 × 170 × 110 mm | 1 | 2,500 | 2,500 | Nerokas [S6] |
| PCB, DIN rail, terminals, MCBs, fuses | 1 | 900 | 900 | Estimate |
| **Total (4 units)** | | | **29,629** | |

**Billing-grade option.** For landlords who need an approved meter, replace the PZEM modules with Eastron SDM120 Modbus DIN-rail meters on the RS485 bus. They sell for about US$24 abroad [S11], an estimated KES 4,500 each landed. That adds about KES 6,800 to the four-unit board.

**Compliance.** Reselling electricity is regulated under the Energy Act, 2019. Sell PlotMeter for cost-sharing at the landlord's own Kenya Power rate. Get EPRA's written position before any landlord charges tenants more than the Kenya Power cost.

**Dashboard.** A plot view in Solar Monitor (use per unit, balance, cut-offs), with payments through the PayGo M-Pesa and token engine. It is the seed of a future product, Pentarch PlotPower.

**Pitch.** Shared meters are one of the most common quarrels in Utawala, Ruai and Embakasi rentals. PlotMeter gives each tenant their own prepaid supply behind the landlord's single Kenya Power meter. Tenants pay by M-Pesa for what they use, landlords stop chasing water-and-light money, and DSS earns a fee on every board plus a small monthly charge per unit.

---

## 3. FarmFlow pump and drip controller

**What it does.** It starts and stops a solar borehole or surface pump, watches the tank level, protects the pump from running dry, and opens drip valves by soil moisture, by schedule or by SMS. It is the hardware behind the Pentarch FarmFlow demo, and the DSS farm is the first site.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| SIM800L V2.0 with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| 5 V 8-channel relay board (pump run, valves) | 1 | 600 | 600 | Nerokas [S8] |
| Soil moisture sensor | 2 | 350 | 700 | Nerokas [S12] |
| JSN-SR04T waterproof ultrasonic tank sensor | 1 | 1,000 | 1,000 | Jiji [S13] |
| Stainless borehole level electrodes (dry-run) | 1 set | 500 | 500 | Estimate |
| 20 W panel, 12 V 7 Ah battery and PWM controller | 1 | 4,800 | 4,800 | Estimate |
| DS3231 real-time clock | 1 | 450 | 450 | Nerokas [S5] |
| OLED 128 × 64 display | 1 | 550 | 550 | Nerokas [S9] |
| IP65 enclosure 220 × 170 × 110 mm | 1 | 2,500 | 2,500 | Nerokas [S6] |
| PG13.5 cable gland | 4 | 120 | 480 | Nerokas [S6] |
| PCB, terminals, fuses, surge protection | 1 | 800 | 800 | Estimate |
| **Total** | | | **15,829** | |

Valves are sold per zone: a 12 V ½-inch solenoid is KES 1,200 at Nerokas [S14], and a 1-inch irrigation valve about KES 6,800 on Jiji [S15].

**Build notes.** Use capacitive probes rather than the bare resistive type in production, because resistive probes corrode within a season. The controller's own small panel and battery keep it alive at night, when the pump array gives no power. The pump drive's own MPPT stays in charge of speed; FarmFlow only gives it run and stop.

**Dashboard.** Pentarch FarmFlow: tank gauge, pump card, zones with moisture targets, schedules, SMS console and water records.

**Pitch.** A solar pump saves the fuel. FarmFlow saves the pump and the water. It stops the pump before the borehole runs dry, waters each drip zone only when the soil needs it, and lets the farmer check the tank or open a valve by SMS from any phone. Every DSS solar pump sale can carry a FarmFlow controller, and the DSS farm is the live showroom.

---

## 4. ColdGuard cold-room and fridge monitor

**What it does.** It watches the temperature in a cold room, chest freezer or vaccine fridge, the door and the compressor current. It sends an SMS when the temperature leaves its band, when the door is left open or when power fails. A small backup battery means it can still report a power cut.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| DS18B20 waterproof temperature probe | 2 | 400 | 800 | Jiji [S16] |
| Magnetic door reed switch | 1 | 250 | 250 | Estimate |
| Non-invasive AC current sensor 30 A (compressor) | 1 | 1,500 | 1,500 | Nerokas [S17] |
| SIM800L V2.0 with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| Hi-Link 5 V 5 W module | 1 | 650 | 650 | Nerokas [S4] |
| 18650 cell, holder and charger board | 1 | 700 | 700 | Estimate |
| IP65 junction box 150 × 100 × 70 mm | 1 | 1,200 | 1,200 | Nerokas [S6] |
| PG13.5 cable gland | 2 | 120 | 240 | Nerokas [S6] |
| PCB, buzzer, terminals | 1 | 600 | 600 | Estimate |
| **Total** | | | **9,389** | |

**Dashboard.** Solar Monitor alarms and tickets. Sites with solar-powered cold rooms show storage temperature beside the power flow.

**Pitch.** Milk, fish, vaccines and fresh produce are lost in hours when a cold room fails quietly overnight. ColdGuard sends the owner an SMS the moment the temperature climbs, the door is left open or the power goes. For DSS it pairs with every solar cold-room and freezer job, and it opens doors with dairies, pharmacies and clinics that are not ready to buy solar yet.

---

## 5. GreenHouse climate controller

**What it does.** It keeps a greenhouse inside its temperature and humidity band by switching extractor fans, misting and drip, and it logs light and soil moisture. It runs on its own rules and reports to FarmFlow.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| DHT22 temperature and humidity sensor | 2 | 950 | 1,900 | Nerokas [S18] |
| Soil moisture sensor | 2 | 350 | 700 | Nerokas [S12] |
| Light sensor (BH1750 or LDR) | 1 | 300 | 300 | Estimate |
| 5 V 8-channel relay board | 1 | 600 | 600 | Nerokas [S8] |
| SIM800L V2.0 with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| OLED 128 × 64 display | 1 | 550 | 550 | Nerokas [S9] |
| Hi-Link 12 V and 5 V 5 W modules | 2 | 650 | 1,300 | Nerokas [S4] |
| IP65 enclosure 220 × 170 × 110 mm | 1 | 2,500 | 2,500 | Nerokas [S6] |
| PG13.5 cable gland | 4 | 120 | 480 | Nerokas [S6] |
| PCB, terminals, fuses | 1 | 800 | 800 | Estimate |
| **Total** | | | **12,579** | |

Fans, misting pumps and contactors for loads above 5 A are quoted per greenhouse.

**Dashboard.** Pentarch FarmFlow, as a zone with climate readings and its own rules.

**Pitch.** Tomatoes and capsicum in a Kenyan greenhouse can lose a crop to one hot, humid afternoon that invites blight. The GreenHouse controller opens the fans and starts the misting at the right moment, keeps the drip in step with the soil, and records every hour for the agronomist. Sold with a solar kit, it runs the whole greenhouse off-grid.

---

## 6. PAYG lock module

**What it does.** It sits between a battery and an inverter or kit and enables the output only while the customer has credit. The customer types a 9-digit token from an SMS on the keypad. The module checks it against its own secret key and counter, using the same counter-based scheme as the PayGo demo (in the spirit of OpenPAYGO Token), and counts down days from its real-time clock with no network needed.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| 4 × 3 membrane keypad | 1 | 450 | 450 | Nerokas [S10] |
| OLED 128 × 32 display | 1 | 500 | 500 | Nerokas [S9] |
| Relay 12 V 10 A (small kits) or signal output to inverter enable | 1 | 120 | 120 | Nerokas [S8] |
| DS3231 real-time clock | 1 | 450 | 450 | Nerokas [S5] |
| Tamper switch | 1 | 100 | 100 | Estimate |
| Enclosure 85 × 55 × 35 mm IP54 | 1 | 300 | 300 | Nerokas [S6] |
| LM2596 buck converter | 1 | 250 | 250 | Nerokas [S19] |
| PCB, terminals, potting | 1 | 400 | 400 | Estimate |
| **Total** | | | **4,069** | |

**Build notes.** For inverter systems, switch the inverter's remote on/off input or the battery's BMS enable line, not the battery current; that avoids a 100 A relay. Turn on ESP32 flash encryption and secure boot so the device key cannot be read out. Volume units should move to an ESP32-C3 or a low-cost microcontroller with a segment display.

**Dashboard.** Pentarch PayGo: accounts, tokens, the keypad simulator and arrears.

**Pitch.** Pay-as-you-go is how most Kenyan households buy solar, but most locks are tied to one manufacturer's kit. A DSS lock module turns any battery-and-inverter system into a PAYG product: DSS can finance its own installs with a SACCO partner, and sell the module to other distributors who want to offer daily payments.

---

## 7. GridWatch outage and generator monitor

**What it does.** It records every Kenya Power outage (start, end, voltage dips), the generator's running hours and load, and the fuel level. After a month the business has hard numbers on what outages and diesel are costing it, which become the input to a solar quote.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| PZEM-004T 100 A meter (grid voltage, energy) | 1 | 2,800 | 2,800 | Nerokas [S7] |
| Non-invasive AC current sensor 30 A (generator) | 1 | 1,500 | 1,500 | Nerokas [S17] |
| Float-type fuel level sender | 1 | 1,800 | 1,800 | Estimate |
| SIM800L V2.0 with antenna | 1 | 1,950 | 1,950 | Nerokas [S3] |
| 18650 cell, holder and charger board | 1 | 700 | 700 | Estimate |
| Hi-Link 5 V 5 W module | 1 | 650 | 650 | Nerokas [S4] |
| IP65 junction box 150 × 100 × 70 mm | 1 | 1,200 | 1,200 | Nerokas [S6] |
| PCB, terminals, fuses | 1 | 600 | 600 | Estimate |
| **Total** | | | **12,699** | |

An ultrasonic sensor is not used in the fuel tank because it is not rated for diesel vapour.

**Dashboard.** Solar Monitor (outage log, generator hours, fuel) with a one-click export of the measured load profile into Pentarch Solar Design.

**Pitch.** Ask a hotel, school or factory how much its outages cost and you get a guess. Install GridWatch for a month and you get the answer: hours without power, litres of diesel and shillings per kWh from the generator. DSS rents it for a month or sells it outright, and the data turns into a solar quote the client can trust because it is built on their own numbers.

---

## 8. SunHeat solar water heater controller

**What it does.** It reads the temperature at the top of the hot-water tank and at the collector. It runs the circulation pump only when the collector is hotter than the tank, and lets the electric backup element run only when the sun has not done the job by a set time. It reports the kWh the sun saved.

| Part | Qty | Unit (KES) | Line (KES) | Source |
|---|---|---|---|---|
| ESP32 development board | 1 | 1,499 | 1,499 | Jiji [S1] |
| DS18B20 temperature sensor | 2 | 600 | 1,200 | Nerokas [S20] |
| Contactor 25 A 2-pole (backup element) | 1 | 2,200 | 2,200 | Estimate |
| Relay 12 V 10 A (circulation pump) | 1 | 120 | 120 | Nerokas [S8] |
| Hi-Link 5 V 5 W module | 1 | 650 | 650 | Nerokas [S4] |
| OLED 128 × 64 display | 1 | 550 | 550 | Nerokas [S9] |
| IP65 junction box 150 × 100 × 70 mm | 1 | 1,200 | 1,200 | Nerokas [S6] |
| PCB, terminals, fuse | 1 | 500 | 500 | Estimate |
| **Total** | | | **7,919** | |

**Context.** The Energy (Solar Water Heating) Regulations, 2025 [S21] and EPRA's licensing notice for solar water heating technicians and contractors [S22] put solar water heating back on the agenda for buildings with high hot-water demand. DSS would need an EPRA SHW contractor licence (SHC1 or SHC2) to install the heaters themselves.

**Dashboard.** Solar Monitor, as a site with water temperature and "electricity avoided" in KES.

**Pitch.** Many solar water heaters in Kenyan homes, guest houses and hospitals still burn Kenya Power units, because the backup element runs all day by default. SunHeat lets it run only when the sun has not done the job, and shows the owner in shillings what the system saves each month. It is a quick add-on sale for every solar water heater DSS installs or services.

---

## What to build first

1. **SolarLink logger.** It turns the existing installed base into recurring service income and has the smallest BOM. It also feeds the monitor demo that already works.
2. **FarmFlow controller.** DSS has its own farm as a live reference site, and every solar pump sale can carry one.
3. **GridWatch monitor.** It is a lead generator for commercial solar and can be rented, so it pays for itself quickly.

Prototype each on stripboard with the retail parts above (about KES 35,000 for the three), then order one batch of 50 PCBs once firmware is stable.

## Sources (accessed December 2026)

- [S1] ESP32 Type-C development board, KSh 1,499, Viroh Store Kenya on Jiji: https://jiji.co.ke/nairobi-central/accessories-and-supplies-for-electronics/esp32-type-c-development-board-fDruYo3qTNoy1UYqCAIzaeTk.html
- [S2] MAX485 TTL to RS485 module, KES 150, Nerokas: https://store.nerokas.co.ke/SKU-3777
- [S3] SIM800L V2.0 5V GPRS GSM module with antenna, KES 1,950; GSM antenna u.fl KES 200; T-Call SIM800L ESP32 KES 5,500, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=sim800
- [S4] Hi-Link 5 V / 12 V 5 W SMPS modules, KES 650 each, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=hi-link
- [S5] DS3231 RTC module, KES 450, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=ds3231
- [S6] Enclosures: IP65 junction box 150 × 100 × 70 mm KES 1,200; IP65 220 × 170 × 110 mm KES 2,500; IP54 85 × 55 × 35 mm KES 300; PG13.5 gland KES 120, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=enclosure
- [S7] PZEM-004T AC energy metering module, KES 2,800, Nerokas: https://store.nerokas.co.ke/SKU-3993
- [S8] Relays: 12 V 10 A HF46F KES 120; 5 V 8-channel relay board KES 600; 5 V SSR KES 380, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=relay
- [S9] OLED 128 × 32 KES 500; OLED 128 × 64 KES 550, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=oled
- [S10] Keypads: 12-button 4 × 3 KES 450; 4 × 3 membrane KES 200, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=keypad
- [S11] Eastron SDM120C Modbus meter at about US$24, CNX Software: https://www.cnx-software.com/2018/03/31/24-eastron-sdm120c-smart-meter-supports-rs485-modbus-up-to-45a-load/
- [S12] Soil moisture sensor, KES 350, Nerokas: https://store.nerokas.co.ke/SKU-836
- [S13] JSN-SR04T waterproof ultrasonic sensor, KSh 1,000, Jiji: https://jiji.co.ke/nairobi-central/accessories-and-supplies-for-electronics/jsn-sr04t-aj-sr04m-waterproof-ultrasonic-distance-sensor-a6ewq5IqxHUoDZrvIy1h1x50.html
- [S14] 12 V ½-inch plastic water solenoid valve, KES 1,200, Nerokas: https://store.nerokas.co.ke/SKU-2737
- [S15] 1-inch solenoid valve, KSh 6,800, Jiji: https://jiji.co.ke/nairobi-central/garden/solenoid-valve-1inch-Bjlj8QNDbaogtIccotFG5LzI.html
- [S16] DS18B20 waterproof temperature sensor, KSh 400, Jiji: https://jiji.co.ke/nairobi-central/accessories-and-supplies-for-electronics/ds18b20-waterproof-temperature-sensor-1l2cahqHMZ1dpV2PMdXzm4dY.html
- [S17] Non-invasive AC current sensor (30 A max), KES 1,500, Nerokas: https://store.nerokas.co.ke/SKU-3567
- [S18] DHT22 AM2302 temperature and humidity sensor, KES 950, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=dht22
- [S19] LM2596 DC-DC buck converter, KES 250, Nerokas search: https://store.nerokas.co.ke/index.php?route=product/search&search=buck
- [S20] DS18B20 digital temperature sensor, KES 600, Nerokas: https://store.nerokas.co.ke/SKU-214
- [S21] The Energy (Solar Water Heating) Regulations, 2025 (LN 115 of 2025), Kenya Law: https://new.kenyalaw.org/akn/ke/act/ln/2025/115/eng@2025-07-09
- [S22] EPRA licensing notice for renewable energy technicians, contractors and vendors (T1–T3, C1, V1–V2, SHW1–2, SHC1–2), The Star, 22 June 2026: https://www.the-star.co.ke/news/2026-06-22-epra-issues-fresh-notice-for-renewable-energy-contractors-and-manufacturers
- LoRa option for farms without GSM cover: SX1278 Ra-02 433 MHz module, KES 1,000, Nerokas: https://store.nerokas.co.ke/SKU-2923
