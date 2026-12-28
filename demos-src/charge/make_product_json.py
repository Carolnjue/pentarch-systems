"""Writes demos/charge/product.json (library page data). Run after taking screenshots."""
import json, os
root = os.path.join(os.path.dirname(__file__), '..', '..', 'demos', 'charge')
shots = sorted(f for f in os.listdir(os.path.join(root, 'shots')) if f.endswith('.png'))
p = {
  "slug": "charge",
  "name": "Pentarch Charge",
  "category": "EV charging and battery swap operations",
  "tagline": "Run a swap and charging network riders can count on.",
  "summary": "Pentarch Charge runs battery-swap cabinets for e-bodas and charging points for electric cars from one system. Every connector and cabinet reports its status as it changes, with the OCPP messages behind it. Each battery has its own ID, charge, health and swap history, and packs below 80% health are flagged for retirement. Riders top up a wallet by M-Pesa, see which stations have charged batteries or free connectors, reserve a battery, and see the price before every swap or session; drivers can also pay by M-Pesa for a single session that stops when the amount is used. Faults become tickets for field technicians, uptime is tracked per port, and at month end each site host gets a settlement for their share of revenue and the electricity their meter supplied.",
  "targetBuyers": [
    "Battery-swap operators running cabinets at stages, petrol stations and shopping centres",
    "EV charging networks with AC and DC chargers at malls, offices and fuel stations",
    "Petrol stations and property owners hosting chargers or swap cabinets for a revenue share",
    "Delivery and ride-hailing fleets that run their own swap or charging points",
    "E-motorcycle assemblers and distributors who operate a swap network for their riders"
  ],
  "featureGroups": [
    {"name": "Live network status", "features": [
      "Every connector's OCPP status: Available, Preparing, Charging, Finishing, Reserved, Unavailable, Faulted",
      "Swap cabinets slot by slot: charged, charging, empty or faulty",
      "OCPP message log per charger: heartbeats, start and stop, meter values, status changes",
      "Remote start and stop, reset, unlock connector, take a connector offline",
      "An automatic soft reset is tried before a fault ticket is raised"
    ]},
    {"name": "Fleet accounts", "features": [
      "Delivery firms, taxi fleets and cooperatives billed on account instead of riders' wallets",
      "Monthly spending limit per account; swaps stop with a clear message when it is reached or the account is on hold",
      "Weekly tax invoice, Monday to Sunday, itemised by rider, with the account discount and VAT at 16%",
      "Record M-Pesa or bank payment; invoices print to PDF or export to Excel"
    ]},
    {"name": "Compliance register", "features": [
      "Per site: EPRA retail supply licence, completion certificate and next inspection, electrical contractor licence",
      "County single business permit, NEMA EIA licence and fire safety certificate",
      "KEBS type approval for every charger and swap cabinet",
      "Technicians' EPRA electrical worker licences with renewal reminders",
      "Expired, due and missing documents listed in one place, with Excel export"
    ]},
    {"name": "Batteries", "features": [
      "Each battery's ID, charge, health, cycles, temperature and location",
      "Swap history kept against every battery for its whole life",
      "Packs below 80% health flagged; retire or send to the workshop",
      "Retirement records the NEMA-licensed refurbisher, collection centre or recycler, the transporter's licence and the handover note",
      "Riders who have not swapped for five days are listed for a phone call; holds for illness or repairs; nothing is locked automatically",
      "Thermal protection events per cabinet slot",
      "Cabinets hand out only batteries at the minimum charge you set",
      "Lock a battery reported lost or stolen, with a reason; never a rider's motorbike"
    ]},
    {"name": "Riders and payments", "features": [
      "Wallets topped up by M-Pesa STK push",
      "Price per swap, per kWh used, or a day pass for unlimited swaps",
      "Charging priced per kWh with peak and off-peak rates on the EPRA time-of-use calendar",
      "Idle fee after a grace period, capped per session, shown as its own line",
      "Pay by M-Pesa for one session: charging stops when the amount is used and the rest goes to the wallet",
      "Receipts with VAT at 16%, refunds and credits from the office"
    ]},
    {"name": "Rider app", "features": [
      "Nearby stations with charged batteries or free connectors, live",
      "Reserve a battery for 15 minutes",
      "Price shown before every swap or session: per kWh, per minute and per session",
      "Report a fault from the station; it becomes a ticket",
      "Wallet history and receipts"
    ]},
    {"name": "Field operations", "features": [
      "Fault tickets from charger faults and rider reports",
      "Assign technicians, mark on site, resolve with parts cost",
      "Each error code shows who usually resolves it, so drivers are asked first when it is a vehicle-side fault",
      "Uptime per connector and cabinet, and time to repair against the SLA"
    ]},
    {"name": "Money and reports", "features": [
      "Site host settlements: share of revenue excluding VAT, electricity reimbursed from the host's meter, fixed rent",
      "Approve and pay hosts by bank transfer or M-Pesa B2C; host portal with their figures",
      "Utilisation, revenue by station, energy and margin, uptime, battery health",
      "Open station data with the fields the EPRA charging guidelines ask for, as Excel or JSON",
      "Every table exports to Excel or CSV; receipts and settlements print to PDF"
    ]}
  ],
  "emulates": {
    "company": "Charging management platforms such as AMPECO and Driivz, combined with the swap-network tools run by Spiro, ARC Ride and Gogoro",
    "simplified": [
      "Chargers and cabinets are simulated in the demo; a live system connects them over OCPP 1.6J",
      "No roaming between networks and no smart charging or load management",
    ],
    "addedForKenya": [
      "M-Pesa wallet top-ups and pay-per-session by STK push",
      "E-mobility tariff and EPRA time-of-use calendar for off-peak rates and electricity cost",
      "Price per kWh, per minute and per session shown before charging, as the EPRA guidelines ask",
      "Battery IDs with lifetime usage history",
      "VAT at 16% on charging and swaps, with eTIMS receipts"
    ],
    "improved": [
      "Charged-battery counts live per station, so riders do not wait at empty cabinets",
      "Energy-based swap pricing and day passes so riders pay for what they use",
      "Site host settlements worked out from the same records as the network reports"
    ]
  },
  "faqs": [
    {"q": "Which chargers does it work with?", "a": "Chargers that speak OCPP 1.6J. Swap cabinets connect through the cabinet maker's interface. The demo simulates both."},
    {"q": "How do riders pay?", "a": "From a wallet topped up by M-Pesa, or, for a car charging session, by M-Pesa for that session only. In live use payments come through Safaricom Daraja; in the demo they are simulated."},
    {"q": "Can riders see the price before paying?", "a": "Yes. Every swap and session shows the price first: per kWh, per minute after the idle grace period, and any session fee."},
    {"q": "Does it disable riders' motorbikes?", "a": "No. A low wallet stops a new swap until the rider tops up. Staff can lock a single battery reported lost or stolen, with a recorded reason; the system never locks a motorbike or a battery for inactivity."},
    {"q": "How are site hosts paid?", "a": "Each month the system works out the host's share of revenue excluding VAT, adds electricity from the host's meter at the e-mobility tariff and any fixed rent, and produces a statement to approve and pay."},
    {"q": "How is uptime measured?", "a": "From each charger-reported fault until its ticket is resolved, per connector and cabinet. Port status and uptime history are kept as the EPRA charging guidelines ask."},
    {"q": "Can we price swaps by energy?", "a": "Yes. Choose a flat price per swap, a price per kWh used since the last swap with a minimum, and a day pass for unlimited swaps."},
    {"q": "Can a delivery company pay for its riders?", "a": "Yes. Link riders to a fleet account and their swaps and charging go on the company's weekly invoice, within a monthly limit you set, instead of coming out of their wallets."},
    {"q": "Which licences does it track?", "a": "For each site: the EPRA retail supply licence, the completion certificate and next inspection, the installer's licence, the county permit, the NEMA EIA licence, the fire certificate and KEBS type approval for each charger and cabinet. Technicians' EPRA licences too."},
    {"q": "What happens to retired batteries?", "a": "Each retired pack keeps its ID. The handover records who took it, a refurbisher for second-life storage, a collection centre or a licensed recycler, with their NEMA licence, the transporter's licence and the handover note."},
        {"q": "What does it need from the batteries?", "a": "A battery management system that reports charge, health, cycles and temperature, and a unique ID per pack."}
  ],
  "videoScript": {"duration": "75 seconds", "shots": [
    {"t": "0–8 s", "screen": "Network overview", "action": "Map of stations with charged-battery counts; revenue today.", "voice": "Pentarch Charge runs your swap cabinets and chargers from one screen."},
    {"t": "8–20 s", "screen": "Live status", "action": "A connector goes to Charging; the OCPP log scrolls.", "voice": "See every connector and cabinet as it reports, with the messages behind it."},
    {"t": "20–34 s", "screen": "Rider app", "action": "Top up by M-Pesa, reserve a battery, swap with the price shown first.", "voice": "Riders top up by M-Pesa, find a charged battery and see the price before they swap."},
    {"t": "34–44 s", "screen": "Rider app, car", "action": "Pay KES 500 by M-Pesa; charging stops at the limit; receipt with VAT.", "voice": "Drivers can pay for one session by M-Pesa. Unused money goes to the wallet."},
    {"t": "44–54 s", "screen": "Fault tickets", "action": "A fault becomes a ticket; technician resolves; connector Available.", "voice": "Faults become tickets for your technicians, and uptime is tracked for every port."},
    {"t": "54–64 s", "screen": "Batteries", "action": "Packs below 80% health; retire one.", "voice": "Every battery's health and history, kept against its own ID."},
    {"t": "64–75 s", "screen": "Site host settlements", "action": "Generate, approve and pay; open one statement.", "voice": "Pay site hosts their share every month. Pentarch Charge, by Pentarch Systems."}
  ]},
  "screenshots": shots,
  "demoUrl": "https://pentarchsystemssolutions.co.ke/demo/charge/",
  "brandLine": "by Pentarch Systems"
}
json.dump(p, open(os.path.join(root, 'product.json'), 'w'), indent=2, ensure_ascii=False)
print('product.json written with', len(shots), 'screenshots')
