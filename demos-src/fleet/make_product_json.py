"""Writes demos/fleet/product.json (library page data). Run after taking screenshots."""
import json, os
root = os.path.join(os.path.dirname(__file__), '..', '..', 'demos', 'fleet')
shots = sorted(f for f in os.listdir(os.path.join(root, 'shots')) if f.endswith('.png'))
p = {
  "slug": "fleet",
  "name": "Pentarch Fleet",
  "category": "Fleet and transport management",
  "tagline": "Every vehicle's takings, papers and whereabouts, settled daily.",
  "summary": "Pentarch Fleet runs a matatu SACCO, a transport company or a corporate fleet from one screen. Each vehicle has its own M-Pesa till, so the office sees what every vehicle has collected as passengers pay. Crews declare cash and fuel at the end of the day and the office clears each day against the target, charging any shortfall to the driver. NTSA inspection, insurance, road service licence, speed limiter certificate, PSV badges and driving licences are tracked with alerts before they lapse. A live map shows every vehicle's position and speed against the 80 km/h PSV limit, fuel fills are checked against each vehicle's km/L norm, and job cards take a repair from quote to approval. At month end the SACCO deducts levies, loan and insurance instalments, maintenance and fines, and pays each owner with a statement they can open in their own portal.",
  "targetBuyers": [
    "Matatu SACCOs with member-owned vehicles on Nairobi and upcountry routes",
    "Bus and shuttle companies running long-distance or staff routes",
    "Companies with delivery vans, pickups and trucks that need fuel and maintenance control",
    "Vehicle owners with several matatus who want daily figures without calling the office",
    "Schools, hospitals and NGOs that run their own vehicles and must keep papers current"
  ],
  "featureGroups": [
    {"name": "Daily collections", "features": [
      "One M-Pesa till per vehicle; payments appear against the vehicle as passengers pay",
      "Crews declare cash, trips and fuel bought from takings at the end of the day",
      "Net after fuel compared with the daily target, or with wages for salaried crews",
      "Shortfalls charged to the driver and recovered from later earnings",
      "M-Pesa till charges worked out per payment: free up to KES 500, then 0.55% capped at KES 200",
      "Crew see each payment confirmed by M-Pesa; reversals are taken off the day's takings"
    ]},
    {"name": "Compliance", "features": [
      "NTSA inspection, insurance, road service licence and speed limiter certificate for every vehicle",
      "PSV badge and driving licence for every driver and conductor",
      "Alerts 30 days before expiry, with vehicles running on lapsed papers shown first",
      "Renewals recorded with the new expiry date and certificate number",
      "County seasonal ticket per vehicle, charged on the owner statement by seat band, with the pay-by-the-5th date"
    ]},
    {"name": "Live map and driving", "features": [
      "Leaflet and OpenStreetMap map of every vehicle on its route",
      "Speed alerts above the 80 km/h PSV limit, with the instant-fine band shown",
      "Warn the driver by SMS, record an incident or dismiss",
      "Alert when a tracker or speed limiter stops sending data",
      "Idle time: engine on and not moving, with the fuel it burns"
    ]},
    {"name": "Inspections and crew", "features": [
      "Daily pre-trip check by the driver on their phone and a weekly defect inspection by a mechanic",
      "A failed item opens a job card; inspection records kept for the six months the PSV regulations ask for",
      "Payroll for salaried crews with PAYE, NSSF, SHIF and Housing Levy, and a P10 schedule in Excel",
      "Driver scorecard: speeding per 1,000 km, idle share, fines and days over eight hours",
      "NTSA quarterly return: accidents, complaints, membership, crew changes and traffic offences",
      "Preliminary crash report for NTSA from any accident record, with the driver's licence and badge, vehicle papers and two years of maintenance, and the 24-hour deadline tracked",
      "Evidence for the insurer with each accident: licensed seats, passengers on that day's trips, manifests and speed alerts"
    ]},
    {"name": "Long-distance and charters", "features": [
      "Passenger manifest for every long-distance trip: seat, name, boarding and alighting stage, ticket and payment",
      "Second driver recorded per trip; trips without one are marked on the manifest",
      "Driving hours per driver per day from trip records, warning at 7 hours and flagged over the 8-hour legal limit",
      "Work tickets for charters, staff transport and company trips: request, approve, vehicle out and in, distance charged per km",
      "A vehicle cannot be put on two work tickets at the same time, or given a driver whose licence or badge will have lapsed"
    ]},
    {"name": "Fuel and maintenance", "features": [
      "Fuel log with odometer, litres, price, station and receipt",
      "Each fill checked against the vehicle's km/L norm, tank size and last odometer",
      "Flagged fills reviewed and, where needed, charged to the driver",
      "Fuel cards per vehicle: monthly litre and shilling caps, a per-fill limit and fuelling hours; a stopped card flags any later fill",
      "Service schedule by distance; job cards from open to approved to completed",
      "Garage VAT handled: standard-rated 16% for VAT-registered garages, none for the rest"
    ]},
    {"name": "Owners and money", "features": [
      "Owner statements: gross, fuel, crew pay, levies, loan and insurance instalments, maintenance, fines, net",
      "Levies set per day worked, per month, per seat or as a share of takings",
      "Approve and pay owners in a batch by M-Pesa B2C or bank transfer, with a second officer approving every payout",
      "Owner portal with each vehicle's takings today, documents and statements"
    ]},
    {"name": "Reports", "features": [
      "Revenue per vehicle per day",
      "Cost per km: fuel, maintenance, fines and insurance against revenue per km",
      "Idle time and its fuel cost by vehicle",
      "Targets and shortfalls, levies due, fines and incidents",
      "Every table exports to Excel or CSV; statements and job cards print to PDF"
    ]}
  ],
  "emulates": {
    "company": "Fleetio and Samsara for maintenance, inspections and telematics, combined with the daily collections and owner payouts that Kenyan SACCO software such as SaccoWorks and MatatuHub handle",
    "simplified": [
      "GPS positions come from a simulated tracker feed in the demo",
      "Manifests are kept per trip; there is no online seat booking or parcel service",
      "No SACCO savings, loans appraisal or SASRA returns; loan instalments are deducted only"
    ],
    "addedForKenya": [
      "M-Pesa till per vehicle and owner payouts by M-Pesa B2C",
      "Target and salaried crew pay models, with shortfalls charged to the driver",
      "NTSA inspection, road service licence, speed limiter certificate and PSV badge tracking",
      "Instant-fine bands from the Traffic (Minor Offences) Rules list",
      "Diesel prices following EPRA reviews; KRA advance tax per seat as a levy"
    ],
    "improved": [
      "Collections, compliance, fuel and owner pay in one system instead of three",
      "Owners see their figures daily in their own portal",
      "Fuel fills are checked automatically rather than at month end"
    ]
  },
  "faqs": [
    {"q": "Does it connect to NTSA or eCitizen?", "a": "No. It keeps every expiry date and certificate number and reminds you before they lapse. You renew on eCitizen, with your insurer or with your speed limiter vendor, then record the new date."},
    {"q": "How do till payments reach the system?", "a": "Each vehicle's Lipa na M-Pesa till sends a confirmation for every payment. In the demo the feed is simulated; in live use it comes from Safaricom's Daraja confirmation for each till."},
    {"q": "We pay crews a daily target, others pay salaries. Can we do both?", "a": "Yes, per vehicle. On target vehicles the crew keeps what is left after fuel and the target; on salaried vehicles the SACCO banks everything and pays wages."},
    {"q": "Which tracker does the live map need?", "a": "Any GPS tracker or speed limiter that can send positions to a server. The demo uses a simulated feed on real Nairobi routes."},
    {"q": "Can it stop a vehicle remotely?", "a": "No. Pentarch Fleet does not cut engines or immobilise vehicles. It alerts the office, which decides what to do."},
    {"q": "How are owner statements worked out?", "a": "Gross takings less fuel paid from takings and crew pay give the fare income. Levies, loan and insurance instalments, maintenance charged to the owner, fines charged to the owner and till charges are then deducted. Each line is shown on the statement."},
    {"q": "Does it work for a company fleet with no fares?", "a": "Yes. Set the fleet type to corporate in Settings: collections and owner statements are hidden and the fuel, maintenance, compliance, map and cost-per-km reports remain."},
    {"q": "Our crews work on targets. Does that matter?", "a": "The PSV regulations ask commuter operators to pay crews a regular salary, and the Matatu Owners Association has agreed to move that way. Pentarch Fleet handles both: targets per vehicle, or salaried crews with full statutory payroll, so a SACCO can move vehicle by vehicle."},
    {"q": "How long is tracking data kept?", "a": "You choose, 90 days by default. Long-distance operators must keep 30 days of speed and location data. Phone numbers are shown masked, and the system keeps only what running the fleet needs."},
    {"q": "Does it help with the 8-hour driving limit?", "a": "Yes. Hours at the wheel are worked out from each driver's trips, with time split between two drivers on a shared trip. Drivers close to 8 hours are marked, and anyone over it is flagged on the overview."},
    {"q": "Can a company fleet control fuel cards?", "a": "Each vehicle has a card with a monthly cap, a per-fill limit and fuelling hours. A card can be stopped at once when it is lost; any fill on it after that is flagged for review."},
    {"q": "Can owners and drivers use it on their phones?", "a": "Yes. Owners have a portal for their vehicles and statements, and drivers have a phone screen for their target, till payments, trips and fuel."}
  ],
  "videoScript": {"duration": "75 seconds", "shots": [
    {"t": "0–8 s", "screen": "Overview", "action": "M-Pesa total ticks up as a till payment lands; needs-attention list.", "voice": "Pentarch Fleet shows what every vehicle has collected, as passengers pay."},
    {"t": "8–20 s", "screen": "Collections", "action": "Declare cash and fuel for KDA 214M; clear the day; shortfall charged to the driver.", "voice": "Crews declare cash and fuel. The office clears each day against the target."},
    {"t": "20–30 s", "screen": "Compliance", "action": "Expired insurance at the top; record the renewal.", "voice": "Inspection, insurance, licences and badges are tracked before they lapse."},
    {"t": "30–42 s", "screen": "Live map", "action": "A red pin at 88 km/h; send a warning SMS.", "voice": "See every vehicle's speed against the PSV limit, and act on alerts."},
    {"t": "42–52 s", "screen": "Fuel", "action": "A fill 46% over the norm; review and charge it.", "voice": "Each fuel fill is checked against the vehicle's norm."},
    {"t": "52–64 s", "screen": "Owner statements", "action": "Generate, approve and pay; open one statement.", "voice": "At month end, deduct levies and pay owners with a clear statement."},
    {"t": "64–75 s", "screen": "Owner portal, then Reports", "action": "Owner's vehicles today; revenue per vehicle per day; Excel.", "voice": "Pentarch Fleet, by Pentarch Systems."}
  ]},
  "screenshots": shots,
  "demoUrl": "https://pentarchsystemssolutions.co.ke/demo/fleet/",
  "brandLine": "by Pentarch Systems"
}
json.dump(p, open(os.path.join(root, 'product.json'), 'w'), indent=2, ensure_ascii=False)
print('product.json written with', len(shots), 'screenshots')
