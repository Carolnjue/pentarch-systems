"""Writes product.json for the three ISP-suite demos (Hotspot, ISP, Contact Centre).
Run after the Playwright screenshots so the screenshot list matches demos/<slug>/shots/.
Usage: python3 demos-src/isp/make_product_json.py   (from the pentarch-systems folder)"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

P = {}
P['hotspot'] = {
  "slug": "hotspot", "name": "Pentarch Hotspot",
  "tagline": "Pay-to-browse Wi-Fi from KES 5, paid by M-Pesa, run from one screen.",
  "summary": "Pentarch Hotspot turns a MikroTik router into a Wi-Fi business. Buyers join your network, pick a package from KES 5 for 30 minutes up to a monthly pass, pay with an M-Pesa prompt and are online in seconds, with an SMS receipt and a reconnect code. You see every site, router and online device live, kick abusers, print voucher cards for cash sales, pay resellers their commission, run happy hours and reward repeat buyers with points. Reports show revenue by site, package and hour, and export to Excel with live formulas for your accountant.",
  "target_buyers": ["Estate Wi-Fi operators and landlords (Utawala, Kahawa, Rongai, Kitengela)", "Cafés, restaurants and guest houses selling Wi-Fi", "Hostel and campus Wi-Fi providers (Juja, Kahawa, Ruiru)", "Matatu stage and market Wi-Fi kiosks", "Small ISPs adding a hotspot product next to PPPoE"],
  "feature_groups": [
    {"name": "Captive portal and payments", "features": ["Branded login page with packages from KES 5 (30 min), hourly, daily, weekly and monthly", "M-Pesa STK push checkout with PIN prompt, Daraja callback log and failed/cancelled handling (demo)", "Auto-login after payment, plus a reconnect code by SMS for a second device", "Voucher code login and loyalty-point redemption on the same page", "Night packages that only sell in their time window", "QR login link for posters and table tents"]},
    {"name": "Network control (MikroTik)", "features": ["Sites and routers with online status, CPU load, RouterOS version and uptime", "Bandwidth per package sent as a RADIUS Mikrotik-Rate-Limit with burst", "Live sessions with time left, data used, MAC and IP; kick or add time", "One-click router test and a ready-to-paste RouterOS setup script (WireGuard, RADIUS, walled garden)", "Offline and high-load alerts on the overview"]},
    {"name": "Vouchers and resellers", "features": ["Generate batches of up to 500 codes per package, site and reseller", "Print an A4 sheet of 40 QR voucher slips per page, or large counter cards (12 per page)", "Void lost batches; search any code and see who used it", "Reseller commission with an optional bonus tier above a monthly sales target, balance due and M-Pesa B2C payout (demo)", "Commission statement in Excel with COUNTIFS/SUMIFS formulas", "Agent phone app: sell codes for cash, see commission, request stock and withdraw to M-Pesa, with admin approval"]},
    {"name": "SMS automation", "features": ["Purchase receipt, expiry warning (minutes before), session ended, renewal nudge and voucher messages", "Editable templates with variables and live character / SMS-part count", "Full SMS log with delivery status, filters and CSV export", "Credit balance and bundle top-up", "Win-back campaign to lapsed repeat buyers in one click"]},
    {"name": "Growth tools", "features": ["Happy hours (bonus minutes or % off by day and time)", "First-purchase discount for new numbers", "Bundles (six daily passes priced as a week)", "Loyalty points per KES spent, rewards redeemable on the portal", "Buyer list with segments (new, repeat, loyal), spend and favourite package"]},
    {"name": "Reports", "features": ["Revenue by day, site, package, payment channel and hour of day", "Repeat-buyer rate and average ticket", "Excel workbook: transactions plus By site, By package, By hour and Summary sheets built with SUMIFS, COUNTIFS, INDEX/MATCH", "CSV exports of sales, sessions, buyers and SMS"]}
  ],
  "pricing": {
    "currency": "KES", "trial": "One month free on every plan; set-up on your own router or with a Pentarch-supplied MikroTik.",
    "tiers": [
      {"name": "Kiosk", "price": "2.5% of hotspot revenue, minimum KES 500 a month", "for": "One café, stage or small estate (up to 2 routers)", "includes": ["Captive portal and M-Pesa checkout", "Vouchers", "SMS automation (SMS at KES 0.60 each)", "Basic reports"]},
      {"name": "Growth", "price": "KES 4,500 a month flat", "for": "Operators with several sites (up to 15 routers)", "includes": ["Everything in Kiosk", "Resellers and commissions", "Offers and loyalty points", "Excel exports", "Priority WhatsApp support"]},
      {"name": "Network", "price": "KES 12,000 a month flat", "for": "ISPs and estate networks (unlimited routers)", "includes": ["Everything in Growth", "Multiple branches and staff roles", "API and webhooks", "Custom portal domain", "Hardware bundle option (MikroTik + set-up)"]}
    ],
    "reasoning": "Kenyan hotspot operators compare against revenue-share billing (a widely used Kenyan product charges 3% of hotspot revenue). Kiosk undercuts that at 2.5% with a small floor so tiny sites start cheaply. Growth switches to a flat fee once a network earns about KES 180,000 a month, the point where a percentage starts to hurt. Network covers ISPs who want branches, API access and hardware. SMS is passed through at cost-plus so the platform fee stays predictable."
  },
  "emulates": {
    "company": "Centipid Billing (Kenya), with Splynx's hotspot module as the global benchmark",
    "simplified": ["One screen per job instead of deep settings trees", "Packages, offers and loyalty set up in minutes without RADIUS knowledge"],
    "added_for_kenya": ["KES 5 micro-packages and night windows suited to stages and hostels", "Reseller commissions and B2C payouts for stage agents", "Printable QR voucher cards for cash-only spots", "Loyalty points tied to the phone number, no app needed"],
    "improved": ["Live portal preview that runs the full M-Pesa flow", "Excel exports with real formulas rather than flat CSV", "Plain British English and light mode by default"]
  },
  "faqs": [
    {"q": "Which routers does it work with?", "a": "MikroTik RouterOS 6.49 and 7.x (hAP, hEX, cAP, RB4011, RB5009, CCR). The setup script connects the router over a WireGuard tunnel and RADIUS."},
    {"q": "How do M-Pesa payments reach my account?", "a": "Buyers pay your own Till or Paybill through Daraja STK push. The money goes straight to you; Pentarch never holds it. In this demo the M-Pesa prompt is simulated."},
    {"q": "Can I sell for cash where there is no M-Pesa on the counter?", "a": "Yes. Generate a voucher batch, print the cards and sell them over the counter or through resellers."},
    {"q": "What happens when a buyer's time runs out?", "a": "They get an SMS a few minutes before (you choose how many), the router disconnects them on time, and the portal offers a top-up."},
    {"q": "Can one payment cover two devices?", "a": "Set devices per package. Weekly and monthly passes allow two devices by default; buyers use the reconnect code on the second device."},
    {"q": "Do buyers need to create an account?", "a": "No. Their phone number is the account: it holds their history and loyalty points."},
    {"q": "Is my data safe?", "a": "Each operator's data is separate, staff have roles, and phone numbers are handled under the Data Protection Act, 2019."},
    {"q": "Can I remove the sample data?", "a": "Yes. Settings has 'Clear sample sales', and Help has 'Reset demo data'."}
  ],
  "video_script": [
    {"shot": 1, "seconds": "0–6", "screen": "Overview at 1440 px", "action": "Slow push-in on the KPI band: revenue today, packages sold, online now.", "voiceover": "This is a Wi-Fi business on one screen."},
    {"shot": 2, "seconds": "6–16", "screen": "Captive portal", "action": "Tap '1 Hour · KES 10', type 0700 000 678, tap Pay.", "voiceover": "A buyer joins your Wi-Fi, picks a package from five shillings and pays with M-Pesa."},
    {"shot": 3, "seconds": "16–24", "screen": "M-Pesa prompt, then 'You're online'", "action": "Enter PIN, show the countdown and the SMS receipt sliding in.", "voiceover": "They're online in seconds, with a receipt and a reconnect code by SMS."},
    {"shot": 4, "seconds": "24–32", "screen": "Live sessions", "action": "Search the number, click Kick, confirm.", "voiceover": "You see every device live, and can kick anyone abusing the network."},
    {"shot": 5, "seconds": "32–42", "screen": "Vouchers", "action": "Generate 40 codes for a reseller; print preview of QR cards.", "voiceover": "For cash sales, print voucher cards and let resellers earn a commission."},
    {"shot": 6, "seconds": "42–50", "screen": "Offers", "action": "Toggle the afternoon happy hour on; cut to the portal showing '+30 min free'.", "voiceover": "Fill quiet hours with happy hours and bundles."},
    {"shot": 7, "seconds": "50–58", "screen": "Sites and routers", "action": "Open the RouterOS setup script, then the router test log.", "voiceover": "Your MikroTik routers, their load and speeds per package, in one place."},
    {"shot": 8, "seconds": "58–70", "screen": "Reports, then Excel", "action": "Switch to 30 days, click Excel workbook, open the 'By site' sheet with SUMIFS visible.", "voiceover": "And reports your accountant can audit. Pentarch Hotspot, by Pentarch Systems. Try it free for a month."}
  ]
}
P['isp'] = {
  "slug": "isp", "name": "Pentarch ISP",
  "tagline": "Run a fibre or fixed-wireless ISP from one place: map, billing, field jobs and support.",
  "summary": "Pentarch ISP is the operating system for a growing Kenyan internet provider. Every subscriber sits on a map at their GPS position with their phones, WhatsApp, address landmarks, equipment serials, PPPoE login and plan. Leads move through site survey and installation, and the finished job creates the account and first invoice. Monthly billing runs in one click; M-Pesa Paybill payments match themselves by account or phone, even when the account is mistyped, and suspended customers reconnect automatically. Tickets carry SLA clocks, outages are broadcast to every affected customer, and an automation centre runs SMS, WhatsApp zone groups, reminder calls and the IVR. Reports give MRR, ARPU, churn and debt ageing, with an Excel export built on formulas.",
  "target_buyers": ["Fibre ISPs with 100 to 20,000 home and business subscribers", "Fixed-wireless and estate networks moving off spreadsheets", "Regional ISPs outside Nairobi (Kitengela, Ruiru, Thika, Nakuru, Kisumu)", "Hotspot operators adding PPPoE home connections"],
  "feature_groups": [
    {"name": "Customers and map", "features": ["Leaflet map of every subscriber with status colours, OLT/POP markers and leads", "Filter by zone, plan and status; export the filtered list", "Profiles with several phones, WhatsApp, email, landmark address and GPS with directions", "Equipment serials (ONU, router, CPE), PPPoE credentials, IP and POP", "Bulk SMS or WhatsApp to any filtered list"]},
    {"name": "Sales and installations", "features": ["Lead pipeline: new, survey booked, surveyed, installation booked, installed, lost", "Site survey results: feasibility, nearest FAT, drop length, expected signal", "Installation jobs by technician with en route / on site / complete steps", "Completing a job creates the account, PPPoE login, first invoice and welcome message", "Daily run sheet for the field team; directions and call buttons per job", "Jobs map with numbered stops and a route per technician"]},
    {"name": "Billing and collections", "features": ["Monthly billing run with VAT and eTIMS hook (demo)", "M-Pesa Paybill C2B matching by account, corrected account (O→0) or phone number", "Unmatched queue with ranked suggestions and refunds", "Automatic suspension after a grace period and automatic reconnection on payment", "Promise-to-pay extensions, one-off invoices and printable tax invoices"]},
    {"name": "Support and outages", "features": ["Tickets with P1–P3 SLA clocks for response and resolution", "Assignment, replies by WhatsApp or SMS, internal notes and CSAT on resolve", "Send a technician from a ticket in one click", "Declare an outage by zone, OLT/POP or estate, preview who is affected, notify by SMS and WhatsApp, post updates and credit them on resolution"]},
    {"name": "Automation centre", "features": ["SMS and WhatsApp rules for invoice, reminder, due, overdue, suspended, payment, reconnected, welcome and outage", "WhatsApp zone groups with auto-add for new customers and scheduled broadcasts (demo)", "Automated reminder-call campaigns with text-to-speech and press-1-to-pay (demo)", "IVR designer with a live tester that reads balances and outages"]},
    {"name": "Network (MikroTik and RADIUS)", "features": ["Router (NAS) list with status, sessions, CPU and RouterOS scripts", "Live PPPoE sessions with CoA disconnect", "Plans pushed to RADIUS as rate limits with burst and fair-use (FUP) downgrade", "Wireless CPE signal and CCQ with one-click re-align job", "Simulated today and labelled; live connector on the roadmap"]},
    {"name": "Customer self-care app", "features": ["Phone login by SMS code, no passwords (demo)", "Balance, due date and M-Pesa STK payment that reconnects suspended accounts automatically (demo)", "Daily data usage for the month and connection status", "Report a fault (with outage notice for the zone) that opens a ticket with the right priority", "Upgrade or downgrade plan, and refer a friend for KES 500 bill credit", "Bills, payments and account details; every action shows in the admin"]},
    {"name": "Growth and reports", "features": ["Promo codes, referral rewards credited to the bill, loyalty points redeemable as credit", "MRR, ARPU, churn by zone, collection rate and debt ageing", "Excel workbook: Customers and Invoices data with By zone, Ageing and Summary sheets using SUMIFS, COUNTIFS and IF, driven by a period cell"]}
  ],
  "pricing": {
    "currency": "KES", "trial": "One month free. Migration from spreadsheets or another system included on Growth and above.",
    "tiers": [
      {"name": "Starter", "price": "KES 3,500 a month", "for": "Up to 150 active subscribers", "includes": ["Customers, map and billing", "Paybill matching and auto suspend/reconnect", "Tickets and SMS rules"]},
      {"name": "Growth", "price": "KES 25 per active subscriber a month (minimum KES 8,000)", "for": "150 to 2,000 subscribers", "includes": ["Everything in Starter", "Leads, surveys and field jobs", "WhatsApp groups, reminder calls and IVR", "Offers, referrals and loyalty", "Excel reporting"]},
      {"name": "Enterprise", "price": "From KES 18 per active subscriber a month", "for": "2,000+ subscribers or several towns", "includes": ["Everything in Growth", "Multiple companies and branches", "Dedicated onboarding and API access", "Service level agreement"]}
    ],
    "reasoning": "Local ISP billing is priced per active PPPoE subscriber (a widely used Kenyan product charges US$0.25, about KES 32). Growth comes in below that at KES 25 while adding field jobs, WhatsApp and voice automation that ISPs usually pay for separately. Starter gives small estate networks a flat, predictable fee, and Enterprise rewards scale. Messaging and call minutes are billed at cost-plus on top."
  },
  "emulates": {
    "company": "Splynx (with Sonar as a second reference for maps and field work)",
    "simplified": ["One settings page instead of dozens of modules", "Plain-language suspension rules instead of scripting"],
    "added_for_kenya": ["Paybill C2B matching that fixes common account typos and falls back to the phone number", "WhatsApp zone groups and scheduled broadcasts", "Kiswahili/English reminder calls with press-1-to-pay", "Landmark-style addresses and estate names alongside GPS"],
    "improved": ["Lead → survey → installation flow that creates the account automatically", "Outage broadcasts with automatic bill credit", "Excel reports built on live formulas"]
  },
  "faqs": [
    {"q": "Does it control my routers?", "a": "It works with MikroTik and other RADIUS/PPPoE setups: plans map to speed profiles, and suspension disables the PPPoE login. Router actions are simulated in this demo."},
    {"q": "How does Paybill matching work?", "a": "Safaricom posts each C2B payment to us. We match the account number, then a corrected version (letter O to zero, spaces removed), then the sender's phone. Anything left goes to an Unmatched queue with suggestions."},
    {"q": "Will customers be reconnected automatically?", "a": "Yes, if the payment clears their balance and auto-reconnect is on. They get an SMS within a couple of minutes."},
    {"q": "Can technicians use it on their phones?", "a": "Yes. Jobs, directions, calls and completion forms all work on a phone with no horizontal scrolling."},
    {"q": "Is WhatsApp automation allowed?", "a": "Broadcasts use the WhatsApp Business Platform with approved templates; group membership uses invite links where direct adds are blocked. It is simulated in this demo."},
    {"q": "Can I import my existing customers?", "a": "Yes. We import from Excel or CSV, including GPS points, PPPoE usernames and opening balances."},
    {"q": "Are invoices KRA compliant?", "a": "Invoices show VAT and are designed to be signed through KRA eTIMS on issue; the eTIMS link is simulated in this demo."},
    {"q": "How is churn calculated?", "a": "Disconnected accounts in the window divided by billable plus disconnected accounts. The Excel export shows the exact formula per zone."}
  ],
  "video_script": [
    {"shot": 1, "seconds": "0–7", "screen": "Customer map", "action": "Map of Nairobi zones, pins in green and amber; filter to Suspended in Kahawa West.", "voiceover": "Every customer, on the map, with who is paid and who is not."},
    {"shot": 2, "seconds": "7–16", "screen": "Customer profile", "action": "Open a profile: phones, WhatsApp, GPS, ONU serial, PPPoE.", "voiceover": "Each profile holds contacts, location, equipment and the PPPoE login."},
    {"shot": 3, "seconds": "16–28", "screen": "Leads board", "action": "Book a survey, record 'Feasible', book the installation.", "voiceover": "New connections move from enquiry to survey to installation."},
    {"shot": 4, "seconds": "28–36", "screen": "Field jobs", "action": "Technician taps En route, On site, Complete; the new account opens.", "voiceover": "When the technician finishes, the account, login and first invoice are created."},
    {"shot": 5, "seconds": "36–48", "screen": "Billing", "action": "Simulate a Paybill payment with account TF1O09; toast shows corrected match and reconnection.", "voiceover": "Paybill payments match themselves, even with a typo, and suspended customers come back online automatically."},
    {"shot": 6, "seconds": "48–56", "screen": "Outages", "action": "Declare a Kitengela outage and notify 45 customers.", "voiceover": "When a fibre is cut, every affected customer hears from you first."},
    {"shot": 7, "seconds": "56–66", "screen": "Automation centre", "action": "Run the reminder-call campaign; results bar fills. Then the IVR tester reads a balance.", "voiceover": "Reminder calls and WhatsApp groups chase payments while you sleep."},
    {"shot": 8, "seconds": "66–80", "screen": "Reports and Excel", "action": "Open the workbook, change the period cell, figures recalculate.", "voiceover": "MRR, ARPU, churn and ageing, in Excel with real formulas. Pentarch ISP, by Pentarch Systems."}
  ]
}
P['contact'] = {
  "slug": "contact", "name": "Pentarch Contact Centre",
  "tagline": "One public number, answered by your whole team.",
  "summary": "Pentarch Contact Centre gives a Kenyan business one number customers can remember, and routes every call to the right person. An IVR greets callers in English or Kiswahili and sends them to ring groups that ring everyone at once, in turn, or whoever has been idle longest. Agents answer in a browser softphone that recognises the caller, shows past calls and open tickets, and lets them hold, mute, transfer and wrap up with an outcome. Missed and abandoned calls become call-back tasks automatically. WhatsApp and SMS land in the same inbox, and any call or chat can become a ticket. A live wallboard, recordings, satisfaction surveys and agent performance reports, with an Excel export built on formulas, keep service levels honest.",
  "target_buyers": ["Solar, CCTV and IT companies running a customer support line (built with DSS's planned support company in mind)", "ISPs and hotspot operators handling billing and fault calls", "Outsourced support centres serving several clients", "Clinics, schools and SACCOs with one busy front-office number"],
  "feature_groups": [
    {"name": "Numbers and routing", "features": ["Regular, toll-free 0800, premium 0900 and SIP trunk options with indicative Kenyan costs", "Monthly cost estimator for line rental, minutes and seats", "IVR designer with sub-menus, call-back option, after-hours voicemail and a keypad tester", "Ring groups: simultaneous, round-robin or least recently called, with timeout and overflow"]},
    {"name": "Agent softphone", "features": ["Browser softphone with status (available, break, offline)", "Caller recognised by number with history and open tickets before answering", "Hold, mute, warm or cold transfer to an agent or ring group, DTMF keypad", "Notes during the call, wrap-up outcome, ticket and call-back in one step", "Click-to-call from call-back tasks and tickets", "Keyboard shortcuts: A to answer, H to hang up, M to mute"]},
    {"name": "Supervisor wallboard", "features": ["Calls waiting with longest wait and who rings next", "Agents' live status and handle time", "Service level against target, abandonment and answered today", "Ring-group performance and calls by hour; TV mode for an office screen", "Supervisor alerts plus listen, whisper and barge on live calls (demo)"]},
    {"name": "Inbox and tickets", "features": ["WhatsApp Business and SMS conversations in one inbox (demo)", "Quick replies, assignment, close with CSAT", "Create a ticket from any call or chat, with priority, owner and notes", "After-hours auto-reply"]},
    {"name": "Quality", "features": ["Call log with filters, recordings and voicemail with transcript (demo playback)", "Missed, abandoned and voicemail calls create call-back tasks automatically", "CSAT by SMS after calls and chats, comments and daily trend", "Data-protection settings for recording retention and access", "QA scoring on a weighted scorecard with a compliance cap, coaching notes, agent acknowledgement and Excel export"]},
    {"name": "Reports", "features": ["Agent performance: calls, average handle time, talk time, service level, CSAT, tickets solved", "Excel workbook with a Calls sheet and Agents and Ring groups sheets built from COUNTIFS, SUMIFS, AVERAGEIFS and IF, driven by the service-level setting cell", "CSV exports of calls, tickets and contacts"]}
  ],
  "pricing": {
    "currency": "KES", "trial": "One month free for up to 3 agents. Numbers and call minutes are billed at the carrier's rate plus a small handling fee.",
    "tiers": [
      {"name": "Team", "price": "KES 1,800 per agent a month", "for": "2 to 10 agents on one number", "includes": ["IVR and ring groups", "Softphone and call log", "Call backs", "Wallboard"]},
      {"name": "Plus", "price": "KES 2,900 per agent a month", "for": "Support teams that also chat", "includes": ["Everything in Team", "WhatsApp and SMS inbox", "Tickets and CSAT", "Recordings kept 12 months", "Excel reports"]},
      {"name": "Centre", "price": "From KES 2,400 per agent a month (20+ agents)", "for": "Outsourced centres serving several clients", "includes": ["Everything in Plus", "Several companies, numbers and IVRs", "Supervisor roles and API", "Desk-phone and headset bundles"]}
    ],
    "reasoning": "Line costs in Kenya are fixed by carriers (indicatively KES 2,000 a month for a regular number, KES 15,000 for toll-free, KES 2.50 a minute outbound, excluding VAT), so the platform is priced per seat in shillings, well below international per-user tools billed in US dollars. Team covers voice only; Plus adds the WhatsApp inbox and tickets that most Kenyan support teams need; Centre gives volume pricing for outsourced support companies."
  },
  "emulates": {
    "company": "Aircall (softphone, ring groups, wallboard), with Freshdesk as the reference for tickets and the inbox",
    "simplified": ["One product for voice, WhatsApp, SMS and tickets instead of three subscriptions", "Plain ring strategies with a live 'who rings next' preview"],
    "added_for_kenya": ["Kenyan number options and costs (regular, 0800, 0900, SIP) with an estimator", "Kiswahili/English IVR prompts and SMS CSAT", "M-Pesa Paybill details in quick replies and the IVR", "Data Protection Act, 2019 settings for recordings"],
    "improved": ["Missed and abandoned calls become call-back tasks automatically", "IVR tester that shows real routing and overflow", "Excel reports built on live formulas"]
  },
  "faqs": [
    {"q": "Do agents need desk phones?", "a": "No. Agents answer in the browser with a headset; calls can also forward to their mobile when they are away. Voice is simulated in this demo."},
    {"q": "Can we keep our existing number?", "a": "Yes, by forwarding it or connecting your PBX over a SIP trunk. New regular numbers are usually live in a few working days; toll-free numbers need operator approval."},
    {"q": "What is the difference between the ring strategies?", "a": "Simultaneous rings everyone; round-robin rings one at a time starting after the last person who answered; least-recent rings whoever has been idle longest."},
    {"q": "What happens to calls nobody answers?", "a": "They overflow to another group, voicemail or the call-back list. Every missed, abandoned or voicemail call becomes a call-back task."},
    {"q": "Are calls recorded?", "a": "If you switch recording on, callers hear a notice in the greeting. You set retention and who may play recordings."},
    {"q": "Does WhatsApp work with our current number?", "a": "WhatsApp Business Platform needs a number registered to it; we help with verification. It is simulated in this demo."},
    {"q": "How much will calls cost?", "a": "Use the estimator on Numbers and pricing. Figures are indicative carrier rates; we confirm a quote before you commit."},
    {"q": "Can a support company run several clients?", "a": "On the Centre plan each client gets its own number, IVR, ring groups and reports."}
  ],
  "video_script": [
    {"shot": 1, "seconds": "0–7", "screen": "Wallboard", "action": "Queue fills, an agent card turns red 'On a call'.", "voiceover": "One number. Your whole team behind it."},
    {"shot": 2, "seconds": "7–17", "screen": "IVR designer", "action": "Press 2 then 1 in the tester; log shows the ring group and who rings.", "voiceover": "Callers choose sales, support or billing, and ring the right people."},
    {"shot": 3, "seconds": "17–29", "screen": "Softphone", "action": "Incoming call rings with the caller's name and history; answer; type a note.", "voiceover": "Agents see who is calling before they answer."},
    {"shot": 4, "seconds": "29–37", "screen": "Transfer dialog", "action": "Warm transfer to Billing, then wrap-up with 'Ticket created'.", "voiceover": "Transfer in a click, and wrap up with an outcome and a ticket."},
    {"shot": 5, "seconds": "37–46", "screen": "Call backs", "action": "An abandoned call appears; click Call back.", "voiceover": "Missed a call? It is already on the call-back list."},
    {"shot": 6, "seconds": "46–56", "screen": "Inbox", "action": "WhatsApp message arrives; quick reply; create ticket.", "voiceover": "WhatsApp and SMS sit in the same inbox, so nothing slips."},
    {"shot": 7, "seconds": "56–66", "screen": "Numbers and pricing", "action": "Switch the estimator from regular to toll-free; total updates.", "voiceover": "Choose a Kenyan number and know the monthly cost up front."},
    {"shot": 8, "seconds": "66–80", "screen": "Agents and performance, then Excel", "action": "Open the workbook's Agents sheet with AVERAGEIFS showing.", "voiceover": "Service levels and satisfaction you can prove. Pentarch Contact Centre, by Pentarch Systems."}
  ]
}
# Product pages show no Pentarch pricing (owner's rule). The JSON files in demos/<slug>/ are the
# source of truth now (they carry later copy edits); this script only refreshes their screenshot lists.
for slug in P:
    path = os.path.join(ROOT, 'demos', slug, 'product.json')
    with open(path) as f: data = json.load(f)
    data.pop('pricing', None)
    data['screenshots'] = sorted(x for x in os.listdir(os.path.join(ROOT, 'demos', slug, 'shots')) if x.endswith('.png'))
    src = os.path.join(ROOT, 'demos-src', 'isp', 'app', 'product.json') if slug == 'isp' else os.path.join(ROOT, 'demos-src', slug, 'product.json')
    for p in (path, src):
        with open(p, 'w') as f: json.dump(data, f, indent=2, ensure_ascii=False)
    print(slug, len(data['screenshots']), 'screenshots')
