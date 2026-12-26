"""The product library: /products/ and a generated page per product at /products/<slug>/.

Sources, merged in this order:
  1. CATALOGUE below: products that already have their own page on the site (MediCore, POS ...).
  2. ../demos/<slug>/product.json: every product demo written by the product teams.
     A demo folder with index.html but no product.json yet is listed with its live demo only,
     if its <title> says "by Pentarch Systems".

Outputs (written by build.py):
  blocks/products.html            the library page
  blocks/product-<slug>.html      one Live Edit block per generated product page
  includes/library.json           pages, titles, descriptions, OG images, JSON-LD, lead-form keys, demo list
  assets/img/pss-shot-lib-*.jpg   screenshots copied from demos/<slug>/shots/, cropped and compressed

Re-run any time: python3 build/build.py
"""
import glob, hashlib, html as _html, json, os, re, urllib.parse

from lib import (SITE, PHONE, TEL, WA, MAIL, POS, MEDICORE, SIMLAB, e, ic, btn, tags, ticks, head, section, faq,
                 crumb, shot, img, page, lead_section, URLS, _DIMS)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEMOS = os.environ.get("PSS_DEMOS") or os.path.join(ROOT, "demos")
FIXTURES = os.environ.get("PSS_LIBRARY_FIXTURES", "")  # test only: product.json files used when a demo has none
IMG_DIR = os.path.join(ROOT, "assets", "img")

INDUSTRIES = [
    ("retail", "Retail and shops"), ("health", "Health"), ("education", "Education"), ("isp", "ISP and telecoms"),
    ("logistics", "Logistics"), ("energy", "Energy and solar"), ("agriculture", "Agriculture"),
    ("finance", "Finance and accounting"), ("ngo", "NGOs and programmes"), ("hospitality", "Hospitality"),
    ("services", "Professional services"), ("ai", "AI"),
]
IND = dict(INDUSTRIES)
TYPES = [("system", "System"), ("website", "Website"), ("tool", "Tool"), ("device", "Device")]
TYP = dict(TYPES)

# Words that place a product.json without an "industries" field into the filters.
IND_WORDS = {
    "retail": r"\b(shop|shops|retail|duka|supermarket|boutique|till|point of sale|e-?commerce|wholesale|hardware store)\b",
    "health": r"\b(pharmac\w*|clinic|hospital|patient|health|chemist|medical)\b",
    "education": r"\b(school|college|student|course|learning|university|tvet|teacher|training)\b",
    "isp": r"\b(isp|internet service|hotspot|wi-?fi|subscriber|telecom\w*|fibre|bandwidth|call cent\w*|contact cent\w*)\b",
    "logistics": r"\b(courier|parcel|delivery|deliveries|rider|fleet|logistics|waybill|dispatch|freight)\b",
    "energy": r"\b(solar|energy|inverter|battery|batteries|payg|pay-as-you-go|kwh|irrigation pump)\b",
    "agriculture": r"\b(farm\w*|agri\w*|crop|greenhouse|harvest|livestock|produce|irrigation)\b",
    "finance": r"\b(accounting|ledger|invoice|invoic\w+|payroll|bookkeeping|vat|etims|tax|finance|sacco)\b",
    "ngo": r"\b(ngo|donor|programme|sponsor\w*|beneficiar\w*|charity|grant)\b",
    "hospitality": r"\b(restaurant|bar|hotel|hospitality|guest|lodge|cafe)\b",
    "services": r"\b(salon|workshop|maintenance|calibration|consultanc\w*|agency|service business|crm|helpdesk|field service)\b",
    "ai": r"\b(ai|artificial intelligence|machine learning|labelling|labeling|chatbot|assistant)\b",
}

# Filters for demo slugs we already know about; a product.json "industries" field always wins.
KNOWN = {
    "erp": (["retail", "finance", "services"], "system"), "books": (["finance", "services"], "system"),
    "crm": (["services", "retail"], "system"), "contact": (["isp", "services"], "system"),
    "hotspot": (["isp", "hospitality"], "system"), "isp": (["isp"], "system"),
    "logistics": (["logistics", "retail"], "system"), "maintenance": (["services", "energy"], "system"),
    "farm-ops": (["agriculture", "logistics"], "system"), "farm-grow": (["agriculture", "energy"], "system"),
    "farm-shop": (["agriculture", "retail"], "website"),
    "ai-label": (["ai", "services"], "system"), "ai-agent": (["ai", "retail", "services"], "system"), "ai-academy": (["ai", "education"], "system"),
    "solar-design": (["energy", "services"], "tool"), "solar-field": (["energy", "services"], "system"), "solar-monitor": (["energy"], "system"),
    "solar-payg": (["energy", "finance"], "system"), "solar-irrigation": (["energy", "agriculture"], "system"),
}

# Products that already have a page of their own. They keep it; the library links to it.
# (key, name, purpose, industries, type, page, demo url, demo label, screenshot, lead key, words)
CATALOGUE = [
    ("medicore", "Pentarch MediCore", "Runs a pharmacy, clinic or hospital on one system, with or without internet", ["health"], "system",
     "/medicore/", MEDICORE + "/try", "Start the 30-day online demo", "mc-dashboard", "medicore", "HMIS patients lab wards maternity SHA billing stock queue triage"),
    ("pos", "Pentarch POS", "A till for shops, chemists, hardware stores, restaurants and bars that keeps selling offline", ["retail", "hospitality", "health"], "system",
     "/pos/", POS + "?demo=1&type=duka", "Open the live demo", "pos-sell", "pos", "point of sale M-Pesa receipts KRA stock credit book shifts branches"),
    ("complyscope", "Pentarch ComplyScope", "Every filing, permit and renewal a Kenyan business owes, national and county", ["services", "finance"], "tool",
     "/complyscope/", "https://complyscope.pentarchsystemssolutions.co.ke/#dashboard", "Open the live dashboard", "cs-overview", "complyscope", "ComplyScope Kenya compliance KRA permits county licences deadlines dossier"),
    ("portal", "Pentarch Portal", "College management from admission and fees to exams, certificates and alumni", ["education"], "system",
     "/portal/", "https://glamourvinecollege.com/portal/verify", "Verify a live certificate", "portal-dashboard", "portal", "school college admissions fees LMS gradebook hostel graduation"),
    ("beautysuite", "Pentarch BeautySuite", "Front desk, bookings, bridal packages and fair commissions for salons and spas", ["services", "hospitality", "retail"], "system",
     "/beautysuite/", "https://glamourvinecollege.com/salon/", "See it live at a salon", "salon-desk", "beautysuite", "salon barber spa bookings calendar walk-ins commissions"),
    ("learning", "Pentarch Courses", "Course catalogues with class dates, seats left and registration paid by M-Pesa", ["education"], "website",
     "/learning/", "https://pentarchtraininginstitute.co.ke/classes/", "See it live", "pti-intake", "learning", "training institute catalogue registration intake trainers"),
    ("simlab", "Pentarch SimLab", "More than 50 interactive science and engineering labs that run in any browser", ["education"], "tool",
     "/simlab/", SIMLAB + "/", "Open SimLab", "sim-home", "simlab", "simulations virtual lab physics chemistry engineering health"),
    ("qr", "Pentarch QR Analytics", "Trackable QR codes for printed campaigns, with scans by date, device and place", ["services", "ngo", "retail"], "tool",
     "/qr-analytics/", "", "", "qr-dashboard", "qr", "QR codes campaigns print scans analytics reports"),
    ("liveedit", "Pentarch Live Edit", "Edit a custom-designed website by clicking on the page, with every save kept", ["services"], "tool",
     "/live-edit/", "/live-edit/#try", "Try it on the page", "live-edit", "liveedit", "WordPress page builder editor revisions"),
    ("dashboards", "Pentarch Dashboards", "Interactive dashboards that turn programme and campaign data into decisions", ["ngo", "services"], "tool",
     "/data-maps/#dashboards", "https://pentarchcommunications.com/AGILE-digital-media-and-advocacy-dashboard/", "Open a live dashboard", "agile", "data", "Power BI charts indicators reporting monitoring evaluation"),
    ("storymaps", "Pentarch StoryMaps", "Maps and field stories built on ArcGIS StoryMaps for programmes and reports", ["ngo", "agriculture"], "tool",
     "/data-maps/#storymaps", "https://storymaps.arcgis.com/stories/2f52bd444ef048fb8109f8ca95b92870", "Open a live StoryMap", "sm-map", "data", "GIS maps ArcGIS field data rangeland data maps"),
    ("edusponsor", "Pentarch EduSponsor", "Sponsorship management for education charities: students, fees, letters and impact", ["ngo", "education"], "system",
     "", "", "", "se-dashboard", "custom", "NGO portal sponsors students fees letters impact alumni charity"),
    ("websites", "Pentarch Websites", "Custom-designed websites that the owner edits with Live Edit", ["services"], "website",
     "/websites/", "/websites/", "See ten live sites", "site-glamourvine", "website", "website design revamp WordPress hosting SEO"),
]

# Pages that once had their own address but are now part of the library (see includes/library.php).
EDUSPONSOR = {  # content for the one catalogue product without a page of its own
    "slug": "edusponsor", "name": "Pentarch EduSponsor", "type": "system", "industries": ["ngo", "education"],
    "tagline": "Every sponsored student, fee payment and sponsor letter in one place",
    "summary": "EduSponsor is the system an education charity runs its sponsorship programme on. Each student has a record with school, fees and results; each sponsor sees the students they support, the fees paid and the letters exchanged. Programme staff track fee balances by term, write and send letters, and report impact to donors without rebuilding spreadsheets every term.",
    "buyers": ["Education charities and foundations", "Bursary and scholarship programmes", "Churches and community groups that sponsor students", "NGOs reporting to donors on education outcomes"],
    "features": [
        ("Students", ["A record per student with school, class, guardian and results", "Fee balances by term, paid against invoices", "Documents and photos kept with the record", "Alumni kept after they finish school"]),
        ("Sponsors", ["Each sponsor linked to the students they support", "Letters between students and sponsors, logged and dated", "A sponsor page showing payments and progress"]),
        ("Reporting", ["Impact figures by school, county and year", "Fee and payment reports for the finance team", "Exports to Excel for donor reports"]),
    ],
    "shots": ["se-dashboard", "se-student", "se-sponsor", "se-fees", "se-letters", "se-impact", "se-alumni"],
    "faqs": [
        ("Can sponsors log in?", "Yes. Each sponsor can be given a sign-in that shows only their own students, payments and letters."),
        ("Can we import our current spreadsheet?", "Yes. We import students, sponsors and fee balances from Excel during set-up."),
        ("Is there a public demo?", "Not yet. We walk you through it on a call, using sample students, so no real child's details are shown."),
    ],
}

PAGE_FIELDS = ("name", "tagline", "summary")

# What each product is, in two or three words (the label above its name, as app catalogues do). product.json "category" wins.
CATEGORY = {
    "medicore": "Hospital and pharmacy", "pos": "Point of sale", "complyscope": "Business compliance", "portal": "College management",
    "beautysuite": "Salon and spa", "learning": "Course catalogue", "simlab": "Virtual labs", "qr": "QR campaign tracking",
    "liveedit": "Website editor", "dashboards": "Data dashboards", "storymaps": "Maps and StoryMaps", "edusponsor": "Sponsorship management",
    "websites": "Custom websites", "erp": "ERP", "books": "Accounting", "crm": "Sales CRM", "contact": "Contact centre",
    "hotspot": "Wi-Fi hotspot billing", "isp": "ISP billing and CRM", "logistics": "Courier management", "maintenance": "Maintenance and calibration",
    "farm-shop": "Farm e-commerce", "farm-ops": "Farm back office", "farm-grow": "Greenhouse set-ups", "solar-design": "Solar sizing and quotes",
    "solar-field": "Solar installation jobs", "solar-monitor": "Solar monitoring", "solar-payg": "Pay-as-you-go solar",
    "solar-irrigation": "Solar irrigation", "ai-label": "AI data labelling", "ai-agent": "WhatsApp AI assistant", "ai-academy": "AI training",
}
# "Featured" order: flagships first, then product families together. Slugs not listed follow, in folder order.
FEATURED = ["medicore", "pos", "erp", "books", "crm", "isp", "hotspot", "contact", "logistics", "maintenance",
            "solar-design", "solar-field", "solar-monitor", "solar-payg", "solar-irrigation", "farm-shop", "farm-ops", "farm-grow",
            "ai-agent", "ai-label", "ai-academy", "portal", "learning", "simlab", "beautysuite", "complyscope", "edusponsor",
            "qr", "dashboards", "storymaps", "liveedit", "websites"]


# ----------------------------------------------------------------------------- helpers
def _txt(v):
    """Plain text from a string, list or dict value in product.json."""
    if v is None:
        return ""
    if isinstance(v, str):
        return v.strip()
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return " ".join(_txt(x) for x in v)
    if isinstance(v, dict):
        for k in ("text", "description", "desc", "summary", "value", "name", "title"):
            if k in v:
                return _txt(v[k])
    return ""


def _get(d, *keys, default=None):
    for k in keys:
        if isinstance(d, dict) and k in d and d[k] not in (None, "", [], {}):
            return d[k]
    return default


def _list(v):
    if v is None:
        return []
    if isinstance(v, list):
        return v
    if isinstance(v, str):
        parts = [p.strip(" -•\t") for p in re.split(r"\n|;", v) if p.strip(" -•\t")]
        return parts or [v]
    if isinstance(v, dict):
        return [v]
    return [v]


def _split_top(s):
    """Split "a, b (c, d) and e" on top-level commas only."""
    out, depth, cur = [], 0, ""
    for ch in s:
        depth += ch in "([" ; depth -= ch in ")]"
        if ch == "," and depth == 0:
            out.append(cur.strip()); cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return [x for x in out if x]


def _item(x):
    """(title, description) from a feature or bullet: "text", {"title","desc"}, {"name","description"}."""
    if isinstance(x, str):
        if ":" in x[:60] and not x.startswith("http"):
            a, b = x.split(":", 1)
            return a.strip(), b.strip()
        return x.strip(), ""
    if isinstance(x, dict):
        t = _txt(_get(x, "title", "name", "feature", "label", "q", default=""))
        d = _txt(_get(x, "description", "desc", "detail", "details", "text", "body", "summary", default=""))
        return t, d
    return _txt(x), ""


def _sentence(s, n=170):
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(" ", 1)[0].rstrip(",;:")
    return cut + "…"


def _sentences(s, n=230):
    """Whole sentences up to about n characters (never cut mid-sentence unless the first one is too long)."""
    s = re.sub(r"\s+", " ", s).strip()
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", s)
    out = ""
    for p in parts:
        if out and len(out) + 1 + len(p) > n:
            break
        out = (out + " " + p).strip()
    return out if len(out) <= n + 40 else _sentence(out, n)


def _pname(n):
    n = n.strip()
    n = re.sub(r"\s*[·|–-]\s*by Pentarch Systems.*$", "", n, flags=re.I)
    return n if n.lower().startswith("pentarch") else "Pentarch " + n


def _plain(s):
    return re.sub(r"<[^>]+>", "", s)


def _kes(v):
    """'KES 2,500' from 2500, '2500', 'KES 2,500', 'Ksh 2500'."""
    if v is None or v == "":
        return ""
    if isinstance(v, (int, float)):
        return "Free" if v == 0 else f"KES {v:,.0f}"
    s = str(v).strip()
    m = re.fullmatch(r"(?:KES|KSh|Ksh|Kshs|KShs)?\s*([\d,]+(?:\.\d+)?)", s, flags=re.I)
    if m:
        n = float(m.group(1).replace(",", ""))
        return "Free" if n == 0 else f"KES {n:,.0f}"
    return s


def _num(v):
    if isinstance(v, (int, float)):
        return float(v)
    sv = str(v or "")
    mn = re.search(r"minimum\s+(?:of\s+)?(?:KES|KSh|Ksh)\s*([\d,]+)", sv, re.I)
    if mn:
        return float(mn.group(1).replace(",", ""))
    k = re.search(r"(?:KES|KSh|Ksh)\s*([\d,]+(?:\.\d+)?)", sv)
    if k:
        return float(k.group(1).replace(",", ""))
    if "%" in sv:
        return None
    m = re.search(r"[\d,]+(?:\.\d+)?", sv)
    return float(m.group(0).replace(",", "")) if m else None


def _low(label):
    """First word of an industry label in running text: "Retail and shops" -> "retail", "NGOs and programmes" -> "NGOs"."""
    w = label.split(" and ")[0]
    return {"ISP": "ISPs", "NGOs": "NGOs"}.get(w, w if w.isupper() else w.lower())


def _prices(tiers):
    """Monthly prices for "From KES" and JSON-LD: flat prices first; per-seat prices only when there are no flat ones."""
    rec = [t for t in tiers if t.get("num") and not t.get("once")]
    flat = [t["num"] for t in rec if not t.get("unit")]
    return flat or [t["num"] for t in rec]


def wa_link(text):
    return WA + "?text=" + urllib.parse.quote(text)


# ----------------------------------------------------------------------------- screenshots
def _shots_dir(slug):
    return os.path.join(DEMOS, slug, "shots")


def _resolve_shot(slug, ref):
    """A file in demos/<slug>/shots/ from a name such as "shots/launcher-1440.png", "launcher-1440" or "launcher"."""
    if not ref:
        return None
    if isinstance(ref, dict):
        ref = _get(ref, "file", "src", "path", "name", "image", default="")
    ref = os.path.basename(str(ref))
    d = _shots_dir(slug)
    base = re.sub(r"\.(png|jpe?g|webp)$", "", ref, flags=re.I)
    for c in (ref, base + ".png", base + "-1440.png", base + ".jpg", base + "-1440.jpg"):
        p = os.path.join(d, c)
        if os.path.isfile(p):
            return p
    return None


def _all_shots(slug, width="1440"):
    return sorted(glob.glob(os.path.join(_shots_dir(slug), f"*-{width}.png")))


def _phone_of(path):
    p = re.sub(r"-1440\.png$", "-390.png", path)
    return p if p != path and os.path.isfile(p) else None


_MADE = set()


def _convert(src, slug, kind="d"):
    """Copy a demo screenshot into assets/img as a compressed JPG; returns the lib shot name (for lib.img)."""
    from PIL import Image
    base = re.sub(r"(-1440|-390)?\.(png|jpe?g)$", "", os.path.basename(src), flags=re.I)
    base = re.sub(r"[^a-z0-9-]+", "-", base.lower()).strip("-")
    h = hashlib.sha1(open(src, "rb").read()).hexdigest()[:6]
    name = f"lib-{slug}-{base}{'-m' if kind == 'm' else ''}-{h}"
    out = os.path.join(IMG_DIR, f"pss-shot-{name}.jpg")
    if not os.path.exists(out):
        im = Image.open(src).convert("RGB")
        w, hgt = im.size
        if kind == "m":  # phone: keep the top screen, 390 x 780 at most
            im = im.crop((0, 0, w, min(hgt, int(w * 2))))
            if im.size[0] > 390 * 2:
                im = im.resize((780, int(im.size[1] * 780 / im.size[0])), Image.LANCZOS)
        else:  # desktop: top of the screen at 16:10, 1280 wide
            im = im.crop((0, 0, w, min(hgt, int(w * 10 / 16))))
            if im.size[0] > 1280:
                im = im.resize((1280, int(im.size[1] * 1280 / im.size[0])), Image.LANCZOS)
        im.save(out, "JPEG", quality=76, optimize=True, progressive=True)
    _MADE.add(os.path.basename(out))
    _DIMS.pop(name, None)
    return name


def clean_images():
    """Remove library screenshots that the current run did not produce."""
    for f in glob.glob(os.path.join(IMG_DIR, "pss-shot-lib-*.jpg")):
        if os.path.basename(f) not in _MADE:
            os.remove(f)


def _caption_from_file(path):
    b = re.sub(r"(-1440|-390)?\.png$", "", os.path.basename(path))
    b = re.sub(r"^(flow|tour)-", "", b).replace("-", " ").strip()
    return b[:1].upper() + b[1:]


# ----------------------------------------------------------------------------- product.json
def _read_json(p):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception as ex:  # a half-written file from a team still at work: skip it this run
        print(f"  library: skipped {p}: {ex}")
        return None


def _demo_title(slug):
    p = os.path.join(DEMOS, slug, "index.html")
    if not os.path.isfile(p):
        return None, None
    s = open(p, encoding="utf-8", errors="ignore").read(20000)
    t = re.search(r"<title>(.*?)</title>", s, re.S | re.I)
    d = re.search(r'<meta\s+name="description"\s+content="([^"]*)"', s, re.I)
    return (_html.unescape(t.group(1)).strip() if t else None), (_html.unescape(d.group(1)).strip() if d else None)


def _industries(raw, slug, text):
    v = _get(raw, "industries", "industry", "sectors", "categories", "category")
    out = []
    for x in _list(v):
        x = _txt(x).lower()
        for k, lab in INDUSTRIES:
            if x == k or x == lab.lower() or x.split()[0] == k or (k == "isp" and ("telecom" in x or "isp" in x)) or \
               (k == "energy" and "solar" in x) or (k == "finance" and "account" in x) or (k == "ngo" and "ngo" in x) or \
               (k == "retail" and "retail" in x) or (k == "services" and "service" in x):
                if k not in out:
                    out.append(k)
    if out:
        return out
    if slug in KNOWN:
        return list(KNOWN[slug][0])
    low = text.lower()
    hits = [(len(re.findall(rx, low)), k) for k, rx in IND_WORDS.items()]
    hits = [h for h in sorted(hits, reverse=True) if h[0] >= 2][:3]
    return [k for _, k in hits] or ["services"]


def _type(raw, slug):
    t = _txt(_get(raw, "type", "kind", "product_type", default="")).lower()
    for k, _ in TYPES:
        if t.startswith(k):
            return k
    if slug in KNOWN:
        return KNOWN[slug][1]
    return "system"


def _features(raw):
    fg = _get(raw, "feature_groups", "featureGroups", "features", "modules", default=[])
    groups = []
    if isinstance(fg, dict):
        fg = [{"name": k, "features": v} for k, v in fg.items()]
    for g in _list(fg):
        if isinstance(g, dict):
            name = _txt(_get(g, "name", "title", "group", "label", default=""))
            items = _get(g, "features", "items", "points", "list", default=[])
            desc = _txt(_get(g, "summary", "description", "desc", "intro", default=""))
            shotref = _get(g, "screenshot", "shot", "image", default=None)
            its = [_item(x) for x in _list(items)]
            its = [x for x in its if x[0]]
            if name and its:
                groups.append({"name": name, "desc": desc, "items": its, "shot": shotref})
        elif isinstance(g, str):  # a flat list of features: one group
            if not groups or groups[-1]["name"] != "Features":
                groups.append({"name": "Features", "desc": "", "items": [], "shot": None})
            groups[-1]["items"].append(_item(g))
    return groups


def _pricing(raw):
    pr = _get(raw, "pricing", "pricing_tiers", "tiers", "plans", "price", default=None)
    tiers, note, hw = [], _txt(_get(raw, "pricing_notes", "pricing_note", default="")), ""
    if isinstance(pr, dict):
        note = note or " ".join(x for x in (_txt(_get(pr, "note", "notes", "footnote", "billing", default="")), _txt(_get(pr, "trial", default=""))) if x)
        b = _get(pr, "hardware_bundle", "hardware", "bundle", default=None)
        if isinstance(b, dict):
            bp = _kes(_get(b, "price_once", "price_kes", "price", default=""))
            hw = (_txt(_get(b, "contents", "items", "description", default="")) + (f" ({bp} once)" if bp else "")).strip()
        elif b:
            hw = _txt(b)
        pr = _get(pr, "tiers", "plans", "options", default=[])
    for t in _list(pr):
        if not isinstance(t, dict):
            continue
        name = _txt(_get(t, "name", "tier", "plan", "title", default=""))
        price = _get(t, "price_kes", "monthly_kes", "price_month", "month_kes", "monthly_price", "kes_per_month", "price_monthly_kes", "monthly", "price", "amount", "kes", default=None)
        period = _txt(_get(t, "period", "billing", "per", "unit", default=""))
        period = {"month": "per month", "monthly": "per month", "year": "per year", "annual": "per year", "yearly": "per year"}.get(period.lower(), period)
        if not period:
            period = "per month" if any(k in t for k in ("monthly_kes", "price_month", "month_kes", "monthly_price", "kes_per_month", "price_monthly_kes", "monthly")) else ""
        setup = _get(t, "setup_kes", "setup", "one_off_kes", "one_off", "setup_fee_kes", "price_once", default=None)
        yearly = _get(t, "annual_kes", "yearly_kes", "price_annual_kes", "price_year", default=None)
        who = _txt(_get(t, "for", "best_for", "who", "audience", "ideal_for", "summary", "description", default=""))
        rawinc = _get(t, "includes", "features", "items", "limits", default=[])
        inc = _split_top(rawinc) if isinstance(rawinc, str) else [_item(x)[0] if isinstance(x, dict) else _txt(x) for x in _list(rawinc)]
        if not name:
            continue
        p_txt = _kes(price)
        if isinstance(price, str) and not re.search(r"\d", price) and price.strip():
            p_txt = price.strip()  # "On quote", "Custom"
        tiers.append({"name": name, "price": p_txt, "num": _num(price) if p_txt and re.search(r"\d", p_txt) else None,
                      "period": period, "setup": _kes(setup) if setup not in (None, "") else "",
                      "yearly": _kes(yearly) if yearly not in (None, "") else "", "who": who, "inc": [x for x in inc if x],
                      "hi": bool(_get(t, "popular", "recommended", "highlight", "featured", default=False)),
                      "unit": bool(re.search(r"\bper\s+(?!month|year)\w+", f"{price} {period}", re.I) and not re.search(r"minimum", f"{price} {period}", re.I)),
                      "once": bool(re.search(r"\bonce\b|one-off", period, re.I)) and not re.search(r"a month|per month|monthly", period, re.I)})
        t_ = tiers[-1]
        mn = re.search(r"minimum\s+(?:of\s+)?KES\s*([\d,]+)", period, re.I)
        if mn and t_["num"]:
            t_["num"] = float(mn.group(1).replace(",", ""))
        if _get(t, "from", default=False) and t_["price"] and not t_["price"].lower().startswith("from"):
            t_["price"] = "From " + t_["price"]
    if tiers and not any(t["hi"] for t in tiers) and len(tiers) >= 3:
        tiers[1]["hi"] = True
    if hw:
        note = (note + " Hardware bundle: " + hw.rstrip(".") + ".").strip()
    return tiers, note


def _emulates(raw):
    em = _get(raw, "emulates", "modelled_on", "modeled_on", "inspired_by", "benchmark", default=None)
    if not em:
        return None
    out = {"model": "", "models": [], "what": "", "simplified": [], "added": [], "improved": []}
    if isinstance(em, str):
        m = re.match(r"\s*([A-Z][\w&.' ]{1,40}?)(?:'s\b|[\s,:;(–-]|$)", em)
        out.update(model=(m.group(1).strip() if m else em[:40]), what=em)
        return out
    if isinstance(em, list):
        em = {"modelled_on": em}
    def L(*k):
        v = _get(em, *k, default=[])
        if isinstance(v, str):
            return [v.strip()]
        return [(_item(x)[0] + (": " + _item(x)[1] if _item(x)[1] else "")) for x in _list(v)]
    models = _get(em, "modelled_on", "models", "companies", default=None)
    if isinstance(models, list):
        for x in models:
            if isinstance(x, dict):
                out["models"].append((_txt(_get(x, "company", "name", "product", default="")), _txt(_get(x, "what", "why", "description", default=""))))
            else:
                out["models"].append((_txt(x), ""))
    company = _txt(_get(em, "company", "name", "product", "model", "who", "brand", default="")) or (models if isinstance(models, str) else "")
    if not company and out["models"]:
        company = out["models"][0][0]
    lead_extra = ""
    m = re.match(r"(.*?)\s*\((.+)\)\s*$", company)
    if m:
        company, lead_extra = m.group(1), m.group(2)
    out["model"] = company.strip()
    what = _txt(_get(em, "what", "why", "why_this_mix", "summary", "description", "notes", "approach", default=""))
    if lead_extra and not what:
        what = lead_extra[:1].upper() + lead_extra[1:] + "."
    out["what"] = what
    out["simplified"] = L("simplified", "simpler", "removed")
    out["added"] = L("added", "added_for_kenya", "kenya", "localised", "localized")
    out["improved"] = L("improved", "improved_for_kenya", "better")
    return out if out["model"] else None


def _faqs(raw):
    out = []
    for f in _list(_get(raw, "faqs", "faq", "questions", default=[])):
        if isinstance(f, dict):
            q = _txt(_get(f, "q", "question", "title", default=""))
            a = _txt(_get(f, "a", "answer", "text", default=""))
        elif isinstance(f, (list, tuple)) and len(f) >= 2:
            q, a = _txt(f[0]), _txt(f[1])
        else:
            continue
        if q and a:
            out.append((q, a))
    return out


def _script(raw):
    sc = _get(raw, "video_script", "videoScript", "usageVideo", "usage_video", "video", "usage_video_script", "script", "walkthrough", default=None)
    title, steps = "", []
    if isinstance(sc, dict):
        title = _txt(_get(sc, "title", "name", default=""))
        sc = _get(sc, "shots", "scenes", "steps", "script", default=[])
    if isinstance(sc, str):
        sc = [x for x in sc.split("\n") if x.strip()]
    for k, s in enumerate(_list(sc)):
        if isinstance(s, dict):
            t = _txt(_get(s, "time", "t", "timecode", "at", "start", default=""))
            say = _txt(_get(s, "voiceover", "voice", "vo", "narration", "say", "audio", "line", "caption", "text", default=""))
            vis = _txt(_get(s, "on_screen", "screen", "visual", "shot", "action", "description", "scene", default=""))
            ttl = _txt(_get(s, "title", "name", "heading", default=""))
            if not ttl and s.get("screen") and s.get("action") and len(_txt(s["screen"])) <= 48:
                ttl, vis = _txt(s["screen"]), _txt(s["action"])
            ref = _get(s, "screenshot", "image", "shot_file", "file", "frame", default=None)
            dur = _num(_get(s, "duration", "seconds", "secs", default=None))
        else:
            t, say, vis, ttl, ref, dur = "", _txt(s), "", "", None, None
            m = re.match(r"\s*\[?(\d{1,2}:\d{2}(?:\s*[–-]\s*\d{1,2}:\d{2})?)\]?\s*[-:]?\s*(.*)", say)
            if m:
                t, say = m.group(1), m.group(2)
        if isinstance(ref, str) and not re.search(r"\.(png|jpe?g)$|-1440$|-390$", ref) and " " in ref:
            vis, ref = vis or ref, None  # a description, not a file name
        if not (say or vis):
            continue
        m = re.match(r"\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*s", t or "")
        if m:  # "6-14s" or "6–18 s": a start time and a length
            a_, b_ = float(m.group(1)), float(m.group(2))
            t, dur = f"{int(a_) // 60}:{int(a_) % 60:02d}", dur or (b_ - a_)
        if not say:  # director's notes only: show the screen's name and any words quoted on screen, not the directions
            hd = re.match(r"\s*([^:.;]{3,40}):\s", vis)
            q = re.search(r"(?:[Cc]aption|[Cc]ard)[^'\u2018\u201c\"]{0,12}['\u2018\u201c\"](.+?)['\u2019\u201d\"](?:\s|\.|$)", vis) or re.search(r"\s'(.{12,}?)'(?:\s|\.|$)", vis)
            ttl = ttl or (hd.group(1).strip() if hd else _sentence(re.split(r"(?<=[.;])\s", vis)[0], 70).rstrip("….;"))
            ttl = ttl[:1].upper() + ttl[1:]
            say = q.group(1) if q else ttl
        steps.append({"t": t, "say": say, "vis": vis, "title": ttl, "ref": ref, "dur": dur})
    return title, steps


def _secs(t):
    m = re.match(r"(\d{1,2}):(\d{2})", t or "")
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None


def normalise(slug, raw, from_fixture=False):
    name = _pname(_txt(_get(raw, "name", "product", "title", default=slug.replace("-", " ").title())))
    tagline = _txt(_get(raw, "tagline", "headline", "strapline", default=""))
    summary = _txt(_get(raw, "summary", "description", "about", "overview", "paragraph", default=""))
    purpose = _txt(_get(raw, "one_line", "oneLine", "purpose", "short", "short_description", default="")) or tagline or _sentence(summary, 110)
    buyers = [_item(x) for x in _list(_get(raw, "target_buyers", "targetBuyers", "buyers", "audience", "who_for", "for", "customers", default=[]))]
    feats = _features(raw)
    tiers, pnote = _pricing(raw)
    emu = _emulates(raw)
    faqs = _faqs(raw)
    stitle, script = _script(raw)
    text = " ".join([name, tagline, summary, purpose, " ".join(b[0] for b in buyers)] + [g["name"] + " " + " ".join(i[0] for i in g["items"]) for g in feats])
    # screenshots: the ones product.json names, then every desktop shot in the folder
    named = []
    for s in _list(_get(raw, "screenshots", "shots", "screens", "images", default=[])):
        p = _resolve_shot(slug, s)
        cap = _txt(_get(s, "caption", "alt", "title", "label", default="")) if isinstance(s, dict) else ""
        if p and "-390" not in os.path.basename(p) and p not in [n[0] for n in named]:
            named.append((p, cap))
    for p in _all_shots(slug):
        if p not in [n[0] for n in named]:
            named.append((p, ""))
    hero_ref = _resolve_shot(slug, _get(raw, "hero_screenshot", "hero", "cover", default=None))
    if hero_ref and "-390" not in hero_ref:
        named = [(hero_ref, "")] + [n for n in named if n[0] != hero_ref]
    return {
        "slug": slug, "name": name, "tagline": tagline or purpose, "summary": summary or purpose, "purpose": _sentence(purpose, 140),
        "buyers": buyers, "features": feats, "tiers": tiers, "pnote": pnote, "emulates": emu, "faqs": faqs,
        "script_title": stitle, "script": script, "shotfiles": named,
        "industries": _industries(raw, slug, text), "type": _type(raw, slug), "text": text,
        "demo": f"/demo/{slug}/" if os.path.isfile(os.path.join(DEMOS, slug, "index.html")) else _txt(_get(raw, "demo_url", "demoUrl", "demo", default="")),
        "category": _txt(_get(raw, "category", default="")) or CATEGORY.get(slug, ""),
        "lead": slug, "page": f"/products/{slug}/", "generated": True, "fixture": from_fixture,
        "updated": os.path.getmtime(os.path.join(DEMOS, slug)) if os.path.isdir(os.path.join(DEMOS, slug)) else 0,
    }


def load():
    """All products for the library, in display order."""
    out, seen = [], set()
    legacy_keys = {c[0] for c in CATALOGUE}
    for c in CATALOGUE:
        key, name, purpose, inds, typ, pg, demo, dlabel, sh, lead, words = c
        out.append({"slug": key, "name": name, "purpose": purpose, "industries": inds, "type": typ, "page": pg,
                    "demo": demo, "demo_label": dlabel, "thumb": sh, "lead": lead, "text": f"{name} {purpose} {words}",
                    "generated": False, "updated": 0})
        seen.add(key)
    # EduSponsor has no page of its own: it gets a generated one from EDUSPONSOR.
    for p in out:
        if p["slug"] == "edusponsor":
            p.update({"page": "/products/edusponsor/", "generated": True, "legacy_content": EDUSPONSOR})
    demos = sorted(d for d in os.listdir(DEMOS) if os.path.isdir(os.path.join(DEMOS, d))) if os.path.isdir(DEMOS) else []
    for slug in demos:
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
            continue
        pj = os.path.join(DEMOS, slug, "product.json")
        raw, fx = None, False
        if os.path.isfile(pj):
            raw = _read_json(pj)
        elif FIXTURES and os.path.isfile(os.path.join(FIXTURES, slug, "product.json")):
            raw, fx = _read_json(os.path.join(FIXTURES, slug, "product.json")), True
        if raw is not None and isinstance(raw, dict):
            p = normalise(slug, raw, fx)
            if slug in legacy_keys:  # an existing product's demo: keep its page, add the demo
                for q in out:
                    if q["slug"] == slug:
                        q["demo"], q["demo_label"] = p["demo"] or q["demo"], "Open the live demo"
                continue
            out.append(p)
            continue
        title, desc = _demo_title(slug)
        if title and re.search(r"by Pentarch Systems", title, re.I) and slug not in legacy_keys:
            nm = _pname(re.split(r"\s+[·|]\s+", title)[0])
            rest = [x for x in re.split(r"\s+[·|]\s+", title)[1:] if not re.search(r"Pentarch Systems", x, re.I)]
            purpose = desc or (rest[0][:1].upper() + rest[0][1:] if rest else "Live demo")
            purpose = re.sub(r"\s*[Bb]y Pentarch Systems\.?\s*$|\s*Demo\.?\s*$", "", purpose).strip()
            purpose = re.sub(r"^" + re.escape(nm) + r"\s*:\s*", "", purpose)
            purpose = purpose[:1].upper() + purpose[1:]
            shots = _all_shots(slug)
            out.append({"slug": slug, "name": nm, "purpose": _sentence(purpose, 140), "industries": _industries({}, slug, nm + " " + purpose),
                        "type": KNOWN.get(slug, (None, "system"))[1], "page": "", "demo": f"/demo/{slug}/", "demo_label": "Open the live demo",
                        "thumb_file": shots[0] if shots else None, "lead": slug, "text": f"{nm} {purpose}", "generated": False,
                        "updated": os.path.getmtime(os.path.join(DEMOS, slug))})
    rank = {k: i for i, k in enumerate(FEATURED)}
    pos0 = {id(p): i for i, p in enumerate(out)}
    out.sort(key=lambda p: (rank.get(p["slug"], len(FEATURED)), pos0[id(p)]))
    for p in out:
        p.setdefault("category", CATEGORY.get(p["slug"], ""))
    # thumbnails for generated pages
    for p in out:
        if p.get("generated") and p.get("shotfiles"):
            p["thumb"] = _convert(p["shotfiles"][0][0], p["slug"])
        elif p.get("thumb_file"):
            p["thumb"] = _convert(p["thumb_file"], p["slug"])
    return out


# ----------------------------------------------------------------------------- the library page
def _row(p, n):
    inds = "".join(f"<li>{IND[k]}</li>" for k in p["industries"] if k in IND)
    links = ""
    if p.get("demo"):
        ext = p["demo"].startswith("http")
        dl = p.get("demo_label") or "Live demo"
        lab = "Live demo" if re.search(r"demo|dashboard|try", dl, re.I) else ("Open it" if re.search(r"open", dl, re.I) else "See it live")
        links += f'<a class="lb-l lb-demo" href="{e(p["demo"])}"{" target=_blank rel=noopener" if ext else ""}>{ic("play")}{lab}<span class="sr"> of {p["name"]}</span></a>'
    else:
        links += f'<a class="lb-l lb-req" href="/contact/?product={e(p["lead"])}">{ic("cal")}Demo on request<span class="sr"> for {p["name"]}</span></a>'
    if p.get("page"):
        links += f'<a class="lb-l lb-det" href="{e(p["page"])}">Details<span class="sr"> about {p["name"]}</span>{ic("arrow")}</a>'
    thumb = img(p["thumb"], f'{p["name"]} screen') if p.get("thumb") else ""
    href = p.get("page") or p.get("demo") or "#"
    words = re.sub(r"\s+", " ", _plain(p["text"] + " " + (p.get("category") or "") + " " + " ".join(IND.get(k, "") for k in p["industries"]) + " " + TYP[p["type"]])).lower()
    return (f'<li class="lb-row" data-i="{" ".join(p["industries"])}" data-t="{p["type"]}" data-n="{n}" data-u="{int(p.get("updated") or 0)}"'
            f' data-d="{1 if p.get("demo") else 0}" data-name="{e(p["name"].replace("Pentarch ", "").lower())}" data-s="{e(words)}">'
            f'<a class="lb-th" href="{e(href)}" tabindex="-1" aria-hidden="true">{thumb}</a>'
            f'<div class="lb-tx"><p class="lb-ty mono">{e(p.get("category") or TYP[p["type"]])}</p><h3><a href="{e(href)}">{e(p["name"])}</a></h3>'
            f'<p class="lb-pu">{e(p["purpose"])}</p><ul class="lb-tg" aria-label="Industries">{inds}</ul></div>'
            f'<div class="lb-ac">{links}</div></li>')


def library_page(prods):
    n = len(prods)
    live = sum(1 for p in prods if p.get("demo"))
    counts = {k: sum(1 for p in prods if k in p["industries"]) for k, _ in INDUSTRIES}
    tcounts = {k: sum(1 for p in prods if p["type"] == k) for k, _ in TYPES}
    popular = [k for k, _ in sorted(((k, counts[k]) for k in counts if counts[k]), key=lambda x: -x[1])][:5]
    chips = "".join(f'<button type="button" class="lb-chip" data-chip="{k}">{IND[k]}</button>' for k in popular)
    hero = f'''<section class="hero lb-hero t-paper"><div class="wrap">
{crumb("Products")}
<div class="lb-hg"><div><h1>The Pentarch product library</h1>
<p class="hero-p">{n} products for Kenyan shops, clinics, schools, farms, solar installers, internet providers, couriers and programmes. Each one has a live demo or a walk-through, prices in shillings and a free first month.</p></div>
<dl class="lb-stats"><div><dt>Products</dt><dd>{n}</dd></div><div><dt>Live demos</dt><dd>{live}</dd></div><div><dt>Industries</dt><dd>{sum(1 for k in counts if counts[k])}</dd></div></dl></div>
<form class="lb-search" role="search" action="/products/" data-lb-form><label for="lb-q" class="sr">Search products</label>{ic("search")}
<input id="lb-q" name="q" type="search" autocomplete="off" placeholder="Search, for example M-Pesa till, school fees, hotspot, courier" data-lb-q>
<button type="submit" class="btn btn-d btn-s">Search</button></form>
<p class="lb-pop"><span>Popular:</span>{chips}</p>
</div></section>'''

    ind_opts = "".join(f'<li><label><input type="checkbox" name="industry" value="{k}" data-f="i"><span>{lab}</span><b class="mono">{counts[k]}</b></label></li>'
                       for k, lab in INDUSTRIES if counts[k])
    typ_opts = "".join(f'<li><label><input type="checkbox" name="type" value="{k}" data-f="t"><span>{lab}</span><b class="mono">{tcounts[k]}</b></label></li>'
                       for k, lab in TYPES if tcounts[k])
    rows = "".join(_row(p, i) for i, p in enumerate(prods))
    lib = f'''<div class="lb" data-lb>
<aside class="lb-side" aria-label="Filters"><details class="lb-fd" open data-lb-fd><summary>{ic("layers")}<span>Filters</span><b class="mono" data-lb-nf hidden></b>{ic("chev")}</summary>
<div class="lb-fb"><fieldset><legend>Industry</legend><ul>{ind_opts}</ul></fieldset>
<fieldset><legend>Type</legend><ul>{typ_opts}</ul></fieldset>
<fieldset><legend>Try it</legend><ul><li><label><input type="checkbox" name="demo" value="1" data-f="d"><span>Has a live demo</span><b class="mono">{live}</b></label></li></ul></fieldset>
<button type="button" class="lb-clear" data-lb-clear>Clear all filters</button></div></details></aside>
<div class="lb-main"><div class="lb-bar"><p class="lb-count" aria-live="polite" data-lb-count>{n} products</p>
<div class="lb-tools"><label class="lb-sort"><span>Sort</span><select data-lb-sort><option value="f">Featured</option><option value="a">Name A to Z</option><option value="n">Newest first</option><option value="d">Live demo first</option></select></label>
<div class="lb-view" role="group" aria-label="Layout"><button type="button" aria-pressed="true" data-lb-view="list">List</button><button type="button" aria-pressed="false" data-lb-view="grid">Grid</button></div></div></div>
<p class="lb-active" data-lb-active hidden></p>
<ol class="lb-list" data-lb-list>{rows}</ol>
<div class="lb-empty" data-lb-empty hidden><h3>Nothing matches yet</h3><p>Try fewer filters or another word. If what you need is not here, we may already be building it, or we can build it for you.</p>
<div class="btns"><button type="button" class="btn btn-g btn-s" data-lb-clear>Clear the search</button>{btn("/contact/?product=custom", "Ask about a custom system", "d", "arrow")}</div></div>
</div></div>'''
    lib_s = section(lib, cls="sec-lb", sid="compare", tone="white")

    how = section(f'''<div class="lb-how">{head("How buying works", "The same path for every product, whether it is a till for one shop or a system for a whole college.", "every product")}
<ol class="lb-steps"><li><b class="mono">01</b><h3>Try the demo</h3><p>Open the live demo with sample Kenyan data, or ask us for a walk-through.</p></li>
<li><b class="mono">02</b><h3>Start a free month</h3><p>We set it up with your items, staff or students. You pay nothing for the first month.</p></li>
<li><b class="mono">03</b><h3>Choose your devices</h3><p>Use your own computers, or take a bundle with a receipt printer, scanner and a desktop we supply.</p></li>
<li><b class="mono">04</b><h3>Stay supported</h3><p>A monthly or annual plan covers updates, backups and help on WhatsApp from Nairobi.</p></li></ol></div>''', tone="paper", cls="sec-lbhow")
    build = section(f'''<div class="lb-band"><div><h2>Need something that is not in the library?</h2><p>Most of these products started as one client's system. Tell us how your organisation works and we will tell you honestly whether to adapt one of them or build new.</p></div>
<div class="btns">{btn("/services/#systems", "Custom systems", "g", "arrow")}{btn("/contact/?product=agent", "Become a sales agent", "g")}</div></div>''', tone="white", cls="sec-lbband")
    cta = lead_section("other", "Book my demo", "Not sure which one fits?", "Tell us how your organisation works today. We will suggest the smallest set-up that solves it.",
                       ["One call, no obligation", "A demo with your kind of data", "A written quote in shillings"])
    return page("products", hero + lib_s + how + build + cta)


# ----------------------------------------------------------------------------- a product page
def _browser_url(slug):
    return f"pentarchsystemssolutions.co.ke/demo/{slug}/"


def _frame(name, alt, url, cls=""):
    return shot(name, alt, ("shot-n " + cls).strip(), url)


def product_page(p, prods):
    slug, name = p["slug"], p["name"]
    short = name.replace("Pentarch ", "")
    url = _browser_url(slug)
    files = p.get("shotfiles", [])
    shots = []  # (lib name, caption, phone lib name or None)
    for k, (f, cap) in enumerate(files[:10]):
        ph = _phone_of(f) if k < 3 and not any(s[2] for s in shots) else None  # one phone screen, for the hero
        shots.append((_convert(f, slug), cap or _caption_from_file(f), _convert(ph, slug, "m") if ph else None))
    legacy = p.get("legacy_content")
    if legacy:  # EduSponsor: screenshots already in assets/img
        shots = [(s, s.split("-", 1)[1].replace("-", " ").capitalize(), None) for s in legacy["shots"]]
        url = "edusponsor · sample programme"
    has_demo = bool(p.get("demo"))
    inds = [IND[k] for k in p["industries"] if k in IND]
    demo_btn = btn(p["demo"], "Open the live demo", "p", "play") if has_demo else btn("#demo", "Book a walk-through", "p", "cal")

    # hero
    vis = ""
    if shots:
        main = _frame(shots[0][0], f"{name}: {shots[0][1]}", url, "pd-hs")
        phone = next((s[2] for s in shots if s[2]), None)
        ph = f'<figure class="pd-phone" aria-hidden="true">{img(phone, "", lazy=False)}</figure>' if phone else ""
        vis = f'<div class="pd-hv{" has-ph" if ph else ""}">{main}{ph}</div>'
    kicker = f'{TYP[p["type"]]} for {" and ".join(_low(x) for x in inds[:2])}' if inds else TYP[p["type"]]
    pts = []
    if has_demo:
        pts.append("Live demo, no sign-up")
    if p.get("tiers"):
        lows = _prices(p["tiers"])
        flat_ok = any(t.get("num") and not t.get("unit") and not t.get("once") for t in p["tiers"])
        if any(t["price"] == "Free" for t in p["tiers"]):
            pts.append("Free plan available")
        elif lows and flat_ok:
            pts.append(f"From KES {min(lows):,.0f} a month")
    pts.append("First month free")
    tl_parts = re.split(r"(?<=[.!?])\s+(?=[A-Z])", p["tagline"].strip(), maxsplit=1)
    if len(tl_parts) == 2 and len(p["tagline"]) > 60:
        h1, lede = tl_parts[0], tl_parts[1] + " " + _sentences(p["summary"], 150)
    else:
        h1, lede = p["tagline"], _sentences(p["summary"], 230 if len(p["tagline"]) <= 90 else 140)
    hero = f'''<section class="hero pd-hero t-white"><div class="wrap pd-hg{"" if vis else " pd-solo"}"><div class="pd-ht">
{crumb(("Products", "/products/"), short)}<p class="hs-k pd-k">{e(name)} · {e(p.get("category") or kicker)}</p>
<h1{" class=pd-xlong" if len(h1) > 90 else (" class=pd-long" if len(h1) > 52 else "")}>{e(h1)}</h1><p class="hero-p">{e(lede)}</p>
<div class="btns">{demo_btn}{btn("#pricing", "Start a free month", "g", "arrow")}</div>
<ul class="pd-pts">{"".join(f"<li>{ic('check')}{x}</li>" for x in pts)}</ul></div>{vis}</div></section>'''

    nav_items = [("overview", "Overview"), ("features", "Features")]
    if p.get("script") or len(shots) > 1:
        nav_items.append(("watch", "How it works"))
    if p.get("emulates"):
        nav_items.append(("model", "Compare"))
    nav_items += [("pricing", "Pricing"), ("faqs", "FAQs")]
    subnav = '<nav class="pd-nav" aria-label="On this page"><div class="wrap"><b>' + e(short) + '</b><ul>' + "".join(
        f'<li><a href="#{k}">{v}</a></li>' for k, v in nav_items) + f'</ul>{btn(p["demo"] if has_demo else "#demo", "Live demo" if has_demo else "Book a demo", "d", "", attrs=" data-pd-cta")}</div></nav>'

    # overview: what it does + who it is for
    buyers = p.get("buyers") or []
    who = "".join(f'<li>{ic("check")}<span><b>{e(t)}</b>{(" " + e(d)) if d else ""}</span></li>' for t, d in buyers[:8])
    para = "".join(f"<p>{e(x.strip())}</p>" for x in re.split(r"\n\s*\n", p["summary"]) if x.strip())
    ov = section(f'''<div class="pd-ov"><div class="pd-ovt"><p class="lab mono">Overview</p><h2>What {e(name)} does</h2>{para}
<dl class="pd-facts"><div><dt>Type</dt><dd>{TYP[p["type"]]}</dd></div><div><dt>Industries</dt><dd>{e(", ".join(inds))}</dd></div><div><dt>Try it</dt><dd>{f'<a href="{e(p["demo"])}">Live demo at {e(p["demo"])}</a>' if has_demo else "Walk-through on request"}</dd></div><div><dt>Made by</dt><dd>Pentarch Systems, Nairobi</dd></div></dl></div>
{f'<div class="pd-who"><h3>Who it is for</h3><ul>{who}</ul></div>' if who else ""}</div>''', sid="overview", tone="paper", cls="sec-pdov")

    # features: one tab per group, each with a screenshot
    groups = p.get("features") or []
    feat_s = ""
    if groups:
        used = {0}
        tabs_l, tabs_p = "", ""
        for k, g in enumerate(groups[:8]):
            sh = None
            if g.get("shot"):
                f = _resolve_shot(slug, g["shot"])
                if f and "-390" not in f:
                    sh = (_convert(f, slug), g["name"])
            if not sh and shots:
                idx = next((i for i in range(len(shots)) if i not in used), (k + 1) % len(shots))
                used.add(idx)
                sh = (shots[idx][0], shots[idx][1])
            items = "".join(f'<li>{ic("check")}<span><b>{e(t)}</b>{("<small>" + e(d) + "</small>") if d else ""}</span></li>' for t, d in g["items"][:6])
            on = k == 0
            tabs_l += (f'<button type="button" role="tab" class="pd-ft" id="pdf-t{k}" aria-controls="pdf-p{k}" aria-selected="{"true" if on else "false"}" tabindex="{0 if on else -1}">'
                       f'<b class="mono">{k + 1:02d}</b><span>{e(g["name"])}</span></button>')
            vis = _frame(sh[0], f"{name}: {sh[1]}", url) if sh else ""
            tabs_p += (f'<div class="tab-panel pd-fp{"" if vis else " pd-fp-solo"}" role="tabpanel" id="pdf-p{k}" aria-labelledby="pdf-t{k}"{"" if on else " data-off"}>'
                       f'<div class="pd-fpt"><h3>{e(g["name"])}</h3>{("<p>" + e(g["desc"]) + "</p>") if g.get("desc") else ""}<ul class="pd-fl">{items}</ul></div><div class="pd-fpv">{vis}</div></div>')
        feat_s = section(head("Everything it does", f"{len(groups)} areas, {sum(len(g['items']) for g in groups)} features. Choose an area to see the screen it lives on.", "features") +
                         f'<div class="pd-tabs" data-tabs><div class="pd-tl" role="tablist" aria-label="Feature areas">{tabs_l}</div><div class="pd-tp">{tabs_p}</div></div>', sid="features", tone="white", cls="sec-pdf")

    # watch how it works: the usage-video script played over the real screens
    watch_s = ""
    steps_ = p.get("script") or []
    if not steps_ and len(shots) > 1:
        steps_ = [{"t": "", "say": s[1], "vis": "", "title": s[1], "ref": None, "dur": None} for s in shots[:7]]
    if steps_:
        frames, lst = "", ""
        si = 0
        total = 0
        times = []
        bases = [(f, re.sub(r"(-1440)?\.png$", "", os.path.basename(f)).lower()) for f, _ in files]
        used_f = set()
        SYNW = {"roi": "return payback calculator profit", "pos": "till sell", "mpesa": "m-pesa stk", "stk": "m-pesa pay", "cod": "cash delivery",
                "pod": "proof delivery", "kpi": "dashboard", "overview": "dashboard home", "home": "hero landing", "grow": "hero landing"}
        last = [None]
        def pick(text, k):
            low = text.lower()
            best, bf = 0, None
            for f, b in bases:
                toks = [x for x in re.split(r"[-_]", b) if len(x) > 2 and x not in ("flow", "tour", "step", "1440")]
                sc = 0
                for x in toks:
                    stem = x[:max(4, len(x) - 3)] if len(x) > 4 else x
                    if re.search(r"\b" + re.escape(stem), low):
                        sc += 2
                    elif any(re.search(r"\b" + re.escape(w), low) for w in SYNW.get(x, "").split()):
                        sc += 1
                sc -= 0.5 if f in used_f else 0
                if sc > best:
                    best, bf = sc, f
            if not bf:  # nothing named: keep the screen we are on, or move to the next one if there are enough screens
                if len(bases) >= len(steps_) or last[0] is None:
                    bf = next((f for f, _ in bases if f not in used_f), None) if len(bases) >= len(steps_) else bases[0][0] if bases else None
                    bf = bf or last[0]
                else:
                    bf = last[0]
            if bf:
                used_f.add(bf)
                last[0] = bf
            return bf
        for k, s in enumerate(steps_[:14]):
            f = _resolve_shot(slug, s["ref"]) if s.get("ref") else None
            if f and "-390" in f:
                f = None
            if not f and files:
                f = pick(" ".join([s.get("title", ""), s.get("vis", ""), s.get("say", "")]), k)
            if f:
                nm = _convert(f, slug)
            elif shots:
                nm = shots[si % len(shots)][0]
                si += 1
            else:
                nm = None
            st = _secs(s["t"])
            times.append(st)
            say = s["say"] or s["vis"]
            dur = s.get("dur")
            frames += (f'<figure class="pd-fr" data-fr="{k}"{"" if k == 0 else " data-off"}{(" data-dur=" + chr(34) + str(int(dur)) + chr(34)) if dur else ""}>'
                       f'{img(nm, (s["title"] or s["vis"] or say)[:120], lazy=k > 0) if nm else ""}<figcaption>{e(say)}</figcaption></figure>')
            label = s["title"] or _sentence(say or s["vis"], 80)
            lst += (f'<li><button type="button" data-go="{k}"{" aria-current=true" if k == 0 else ""}><b class="mono">{e(s["t"]) if s["t"] else f"{k + 1:02d}"}</b>'
                    f'<span>{e(label)}</span></button></li>')
        ttl = p.get("script_title") or f"See {short} at work"
        if 'class="pd-fr"' in frames and "{{media:" not in frames:  # no screenshots yet: the script as numbered steps
            items = "".join(f'<li><b class="mono">{e(s["t"]) if s["t"] else f"{k + 1:02d}"}</b><div><h3>{e(s["title"] or _sentence(s["say"] or s["vis"], 60))}</h3>'
                            f'<p>{e(s["say"] or s["vis"])}</p></div></li>' for k, s in enumerate(steps_[:14]))
            watch_s = section(head(e(ttl), f"How {short} is used, step by step." + (f' <a href="{e(p["demo"])}">Try each step in the live demo</a>.' if has_demo else ""), "how it works") +
                              f'<ol class="pd-steps">{items}</ol>', sid="watch", tone="paper", cls="sec-pdw2")
            frames = ""
    if steps_ and frames:
        watch_s = section(head(e(ttl), f"A {len(steps_[:14])}-step walk-through of the real screens, narrated as in the product video. Press play, or pick a step.", "how it works") + f'''<div class="pd-w" data-pdw>
<div class="pd-wv"><div class="pd-wbar" aria-hidden="true"><i></i><i></i><i></i><span>{e(url)}</span></div><div class="pd-stage" data-pdw-stage>{frames}
<button type="button" class="pd-big" data-pdw-play aria-label="Play the walk-through">{ic("play")}<span>Play the walk-through</span></button></div>
<div class="pd-ctl"><button type="button" class="pd-pp" data-pdw-toggle aria-label="Play">{ic("play")}</button><span class="pd-tc mono" data-pdw-tc>01 / {len(steps_[:14]):02d}</span>
<span class="pd-prog" aria-hidden="true"><i data-pdw-prog></i></span><button type="button" class="pd-nx" data-pdw-prev aria-label="Previous step">{ic("arrow")}</button><button type="button" class="pd-nx" data-pdw-next aria-label="Next step">{ic("arrow")}</button></div></div>
<ol class="pd-wl" data-pdw-list>{lst}</ol></div>''', sid="watch", tone="ink", cls="sec-pdw")

    # compare: built on the proven model of ...
    model_s = ""
    em = p.get("emulates")
    if em:
        cols = ""
        for lab, key, icon in (("What we kept simple", "simplified", "layers"), ("What we added for Kenya", "added", "pin"), ("What we improved", "improved", "spark")):
            if em.get(key):
                cols += f'<div class="pd-mc"><h3>{ic(icon)}{lab}</h3><ul>' + "".join(f"<li>{e(x)}</li>" for x in em[key][:6]) + "</ul></div>"
        mods = ""
        if len(em.get("models") or []) > 1 or any(w for _, w in em.get("models") or []):
            mods = '<dl class="pd-mm">' + "".join(f"<div><dt>{e(c)}</dt><dd>{e(w)}</dd></div>" for c, w in em["models"][:6] if c) + "</dl>"
        lead = em["what"] or f"{short} follows the way established software in its field already works, so your team learns it quickly, and fits it to Kenyan organisations."
        model_s = section(f'''<div class="pd-m"><div class="pd-mh">{head("Built on the proven model of " + e(em["model"]), e(lead), "how it compares")}</div>{mods}
{f'<div class="pd-mg">{cols}</div>' if cols else ""}
<p class="small pd-tm">Company and product names on this page belong to their owners and are used only to describe what {e(name)} is modelled on. {e(name)} is an independent product by Pentarch Systems, not affiliated with or endorsed by any of them.</p></div>''', sid="model", tone="paper", cls="sec-pdm")

    # pricing
    tiers = p.get("tiers") or []
    pr_rows = ""
    wa_try = wa_link(f"Hello Pentarch Systems, I would like to start a free month of {name}.")
    for t in tiers:
        per = f'<small>{e(t["period"])}</small>' if t["period"] and t["price"] not in ("Free",) and re.search(r"\d", t["price"]) else ""
        extra = ""
        if t["yearly"]:
            extra += f'<p class="pd-py">{e(t["yearly"])} a year</p>'
        if t["setup"]:
            extra += f'<p class="pd-py">Set-up {e(t["setup"])} once</p>'
        inc = "".join(f'<li>{ic("check")}<span>{e(x)}</span></li>' for x in t["inc"][:8])
        wa_t = wa_link(f"Hello Pentarch Systems, I would like to start a free month of {name} on the {t['name']} plan.")
        pr_rows += (f'<div class="pd-tier{" hi" if t["hi"] else ""}">{"<p class=pd-pop>Most chosen</p>" if t["hi"] else ""}<h3>{e(t["name"])}</h3>'
                    f'{("<p class=pd-who2>" + e(_sentence(t["who"], 120)) + "</p>") if t["who"] else ""}<p class="pd-pr{" pd-prl" if len(t["price"] or "") > 16 else ""}"><b>{e(t["price"] or "On quote")}</b>{per}</p>{extra}'
                    f'<ul>{inc}</ul><div class="pd-tb"><a class="btn {"btn-p" if t["hi"] else "btn-d"}" href="{e(wa_t)}" target="_blank" rel="noopener">{ic("wa")}Start a free month</a>'
                    f'<a class="pd-bd" href="#demo">Book a demo</a></div></div>')
    if not pr_rows:
        pr_rows = (f'<div class="pd-tier hi"><h3>Priced for your set-up</h3><p class="pd-who2">A one-off set-up, then a monthly plan for support and updates. You get a written quote in shillings after the demo.</p>'
                   f'<div class="pd-tb"><a class="btn btn-p" href="{e(wa_try)}" target="_blank" rel="noopener">{ic("wa")}Start a free month</a><a class="pd-bd" href="#demo">Book a demo</a></div></div>')
    pn = p.get("pnote") or ""
    hw = "Prices are in Kenya shillings."
    if not re.search(r"free (month|trial)|one-month|first month|month free|months? free", pn, re.I):
        hw += " The first month is free on every plan."
    if p["type"] in ("system", "device") and not re.search(r"hardware|bundle|printer", pn, re.I):
        hw += " Use your own devices, or ask about a hardware bundle we supply and set up."
    pr_s = section(head("Pricing", "Start free for a month, then pay monthly. No contract and no card needed to begin.", "plans") +
                   f'<div class="pd-tiers n{min(len(tiers), 4) or 1}">{pr_rows}</div><p class="small pd-hw">{e(hw)}{(" " + e(pn)) if pn else ""} Talk to us on <a href="{WA}" target="_blank" rel="noopener">WhatsApp {PHONE}</a> or <a href="mailto:{MAIL}">{MAIL}</a>.</p>',
                   sid="pricing", tone="white", cls="sec-pdp")

    # FAQs
    fq = list(p.get("faqs") or [])
    if not any(re.search(r"free|trial|try it|before paying", q, re.I) for q, _ in fq):
        fq.append(("How does the free month work?", f"We set {short} up with your own details and train your team. You use it for a month without paying. If it is not right for you, you stop, and you can export your records."))
    faq_s = section(f'<div class="split">{head("Questions buyers ask", f"Anything else? Ask us on WhatsApp <span class=nw>{PHONE}</span>.")}{faq(fq[:12])}</div>', sid="faqs", tone="paper", cls="sec-pdq")

    # related products in the same industry
    rel = [q for q in prods if q["slug"] != slug and set(q["industries"]) & set(p["industries"])][:4]
    rel_s = ""
    if rel:
        rows = "".join(_row(q, i) for i, q in enumerate(rel))
        rel_s = section(head("Often used alongside", "Other Pentarch products for the same kind of organisation.") + f'<ol class="lb-list lb-rel">{rows}</ol><div class="center">{btn("/products/", "Browse the whole library", "g", "arrow")}</div>', tone="white", cls="sec-pdr")

    cta = lead_section(p["lead"], "Book my demo", f"See {short} set up for you", "Tell us about your organisation and when suits you. We call to confirm, then show it working with your kind of data.",
                       ["A demo for your type of organisation", "Honest advice on devices and set-up", "A written quote in shillings"])
    body = hero + subnav + ov + feat_s + watch_s + model_s + pr_s + faq_s + rel_s + cta
    return page(f"product pg-pd pd-{slug}", body)


def _legacy_to_product(p):
    c = p["legacy_content"]
    q = dict(p)
    q.update({"tagline": c["tagline"], "summary": c["summary"], "buyers": [(b, "") for b in c["buyers"]],
              "features": [{"name": n, "desc": "", "items": [(x, "") for x in its], "shot": None} for n, its in c["features"]],
              "tiers": [], "pnote": "", "emulates": None, "faqs": c["faqs"], "script": [], "script_title": "", "shotfiles": []})
    return q


# ----------------------------------------------------------------------------- data for the plugin
def page_meta(p):
    short = p["name"].replace("Pentarch ", "")
    inds = [IND[k].lower() for k in p["industries"] if k in IND]
    title = ""
    tl = p["tagline"].strip()
    sent = re.split(r"(?<=[.!?])\s+", tl)[0]
    clause = re.split(r"[,;:\u2014]|\s[-\u2013]\s", tl)[0]
    for x in (tl, sent, clause if len(clause) >= 30 else "", p["purpose"]):
        x = x.rstrip(".…")
        if x and len(p["name"]) + 2 + len(x) <= 68:
            w0 = x.split()[0]
            title = f'{p["name"]}: {x if (w0.isupper() and len(w0) > 1) or any(c.isupper() for c in w0[1:]) else x[:1].lower() + x[1:]}'
            break
    if not title:
        first = [_low(IND[k]) for k in p["industries"] if k in IND][:2]
        title = f'{p["name"]}: {TYP[p["type"]].lower()} for {" and ".join(first) or "Kenyan organisations"} in Kenya'
    desc = _sentence(f'{p["tagline"].rstrip(".")}. {p["summary"]}', 158)
    return title, desc


def jsonld(p, img_url):
    tiers = p.get("tiers") or []
    nums = _prices(tiers)
    d = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": p["name"],
         "applicationCategory": "BusinessApplication", "operatingSystem": "Web browser; Windows, macOS, Android",
         "description": _sentence(p["summary"], 300), "url": SITE + p["page"], "image": img_url,
         "publisher": {"@type": "Organization", "name": "Pentarch Systems Solutions", "url": SITE + "/"},
         "countriesSupported": "KE", "inLanguage": "en-GB"}
    if nums:
        d["offers"] = {"@type": "AggregateOffer", "priceCurrency": "KES", "lowPrice": f"{min(nums):.0f}", "highPrice": f"{max(nums):.0f}", "offerCount": str(len(nums))}
    else:
        d["offers"] = {"@type": "Offer", "priceCurrency": "KES", "price": "0", "description": "First month free; a written quote after the demo"}
    if p.get("demo"):
        d["sameAs"] = [SITE + p["demo"]] if p["demo"].startswith("/") else [p["demo"]]
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": "Products", "item": SITE + "/products/"},
        {"@type": "ListItem", "position": 3, "name": p["name"], "item": SITE + p["page"]}]}
    out = [d, crumbs]
    if p.get("faqs"):
        out.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faqs"][:10]]})
    return out


def build(blocks_dir):
    """Write the library blocks and includes/library.json. Returns the list of (block slug, html)."""
    os.makedirs(IMG_DIR, exist_ok=True)
    _MADE.clear()
    prods = load()
    out = [("products", library_page(prods))]
    pages, leads, demos = [], {}, []
    gen = []
    for p in prods:
        if p.get("legacy_content"):
            p = _legacy_to_product(p)
        if p.get("generated"):
            gen.append(p)
    for p in gen:
        html = product_page(p, prods)
        bslug = f"product-{p['slug']}"
        out.append((bslug, html))
        title, desc = page_meta(p)
        thumb = p.get("thumb") or (p.get("legacy_content") or {}).get("shots", [None])[0]
        og = f"assets/img/pss-shot-{thumb}.jpg" if thumb else "assets/img/pss-share-card.jpg"
        pages.append({"slug": p["slug"], "path": "products/" + p["slug"], "block": bslug, "title": p["name"], "doc_title": title,
                      "description": desc, "og": og, "jsonld": jsonld(p, SITE + "/wp-content/plugins/pentarch-systems/" + og)})
    for p in prods:
        if p["lead"] not in ("medicore", "pos", "complyscope", "portal", "beautysuite", "learning", "simlab", "qr", "liveedit", "website", "data", "custom"):
            leads[p["lead"]] = p["name"]
    for d in sorted(os.listdir(DEMOS)) if os.path.isdir(DEMOS) else []:
        if os.path.isfile(os.path.join(DEMOS, d, "index.html")):
            demos.append(d)
    n = len(prods)
    data = {"generated_by": "build/library.py", "count": n,
            "index": {"description": f"The Pentarch product library: {n} systems, websites and tools for Kenyan businesses, schools, clinics and ISPs. Search by industry, open a live demo, and start a free month."},
            "pages": pages, "leads": leads, "demos": demos}
    inc = os.path.join(os.path.dirname(blocks_dir), "includes")
    with open(os.path.join(inc, "library.json"), "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    clean_images()
    print(f"library: {n} products, {len(gen)} generated pages, {len(demos)} demos")
    return out, prods


def count():
    return len(CATALOGUE) + sum(1 for d in (os.listdir(DEMOS) if os.path.isdir(DEMOS) else [])
                                if d not in {c[0] for c in CATALOGUE} and (os.path.isfile(os.path.join(DEMOS, d, "product.json")) or
                                                                           re.search(r"by Pentarch Systems", (_demo_title(d)[0] or ""), re.I)))
