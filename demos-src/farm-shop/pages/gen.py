import os
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEAD = '''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#12301c">
{meta}<link rel="preload" href="fonts/fraunces-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/site.css">
{xhead}</head>
<body data-page="{page}">
<main id="main">
'''
FOOT = '''</main>
<script src="vendor/qrcode.js"></script>
{xpre}<script src="js/logistics.js"></script>
<script src="js/data.js"></script>
<script src="js/site.js"></script>
<script src="js/pages.js"></script>
{xfoot}</body>
</html>
'''
def I(n): return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" data-i="%s"></svg>' % n
pages = {}

pages['index'] = ('Sheejec Ventures | Solar-grown vegetables, delivered in Nairobi', 'Vegetables from a solar-irrigated farm, picked to order and delivered across Nairobi on Tuesdays and Fridays.', '''
<section class="hero-car" id="hero" aria-roledescription="carousel" aria-label="Highlights"></section>

<section class="sec">
  <div class="wrap">
    <div class="sec-head rv"><div><span class="kicker">This week&rsquo;s harvest</span><h2>What came in from the beds</h2><p>Each card shows when its batch was cut. Stock is picked to order, so what you see is what goes into the cold room.</p></div><a class="btn btn-ghost" href="shop.html">See all 13 crops</a></div>
    <div class="grid" id="harvest-grid"></div>
  </div>
</section>

<section class="sec-tight sec-mist" id="deliver">
  <div class="wrap deliver">
    <div class="rv"><span class="kicker">Delivery in Nairobi</span><h2>Two rounds a week, cut the same morning</h2><p class="muted">Order by noon the day before. Free delivery on orders over KES 4,000, or collect from Utawala at no charge.</p><ul id="zones" style="list-style:none;padding:0;margin:18px 0 0;display:grid;gap:8px;font-size:.92rem"></ul></div>
    <div class="days rv" id="days"></div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <div class="story rv">
      <div class="img"><img src="img/solar-field.webp" srcset="img/solar-field-960.webp 960w, img/solar-field.webp 1440w" sizes="(max-width: 900px) 100vw, 50vw" alt="Solar panels on open ground beside green hills" loading="lazy"></div>
      <div class="txt"><span class="kicker">Grown with the sun</span><h2>No diesel pump. No flood irrigation.</h2><p>A solar array drives our borehole pump during daylight. Water is filtered and pushed down drip lines to each plant, so leaves stay dry, disease pressure drops and nothing is wasted on the paths.</p>
        <div class="stats"><div><b id="st-water">0</b><span>litres to the roots this week</span></div><div><b id="st-kwh">0</b><span>kWh of solar pumping</span></div><div><b>0</b><span>litres of diesel</span></div></div>
        <div><a class="btn btn-light" href="farm.html">How we grow</a></div>
        <small style="margin-top:16px;color:#9fb3a3">Sample figures from the demo farm records.</small>
      </div>
    </div>
  </div>
</section>

<section class="sec sec-mist">
  <div class="wrap">
    <div class="sec-head rv"><div><span class="kicker">Veg boxes</span><h2>A box that fits how you cook</h2><p>Sized by meals as well as kilos. Swap up to three items, skip a week, or pause while you travel.</p></div><a class="link" href="boxes.html">Manage an existing box ''' + I('arrow') + '''</a></div>
    <div class="boxes rv" id="box-tiles"></div>
  </div>
</section>

<section class="sec" id="trace">
  <div class="wrap trace-band">
    <div class="rv"><span class="kicker">Farm-to-door traceability</span><h2>Every bag has a code. Every code has a story.</h2><p class="muted">Scan the QR on your label or type the code. You&rsquo;ll see the plot it grew on, every spray with its harvest interval, the water and solar power it took, when it was cut and the cold-room temperatures it kept.</p>
      <form class="code-form" id="trace-form"><input id="trace-in" placeholder="e.g. SJ-261226-SUK" aria-label="Batch code"><button class="btn btn-primary">Trace it</button></form>
    </div>
    <div class="label-mock rv"><div><span class="brand-word">Sheejec <i>Ventures</i></span><dl><dt>Crop</dt><dd>Sukuma wiki</dd><dt>Batch</dt><dd class="mono" id="label-code"></dd><dt>Cut</dt><dd id="label-date"></dd><dt>Plot</dt><dd id="label-plot"></dd></dl></div><div class="qr" id="label-qr"></div></div>
  </div>
</section>

<section class="sec-tight" id="trade" style="padding-bottom:88px">
  <div class="wrap trade">
    <a class="trade-card rv" href="wholesale.html"><img src="img/chef.webp" srcset="img/chef-960.webp 960w, img/chef.webp 1000w" sizes="(max-width: 900px) 100vw, 50vw" alt="Chef plating food in a restaurant kitchen" loading="lazy"><div class="t"><span class="kicker" style="color:#f4cf77">Hotels, restaurants and schools</span><h3>Your dock at 6am, invoiced on account</h3><p>Price lists by the kilo, standing orders and 14 or 30-day terms.</p><span class="link">Open a trade account ''' + I('arrow') + '''</span></div></a>
    <a class="trade-card rv" href="export.html"><img src="img/port.webp" srcset="img/port-960.webp 960w, img/port.webp 1440w" sizes="(max-width: 900px) 100vw, 50vw" alt="Container port with cranes and reefer boxes" loading="lazy"><div class="t"><span class="kicker" style="color:#f4cf77">Importers</span><h3>Europe, the Middle East and Asia</h3><p>FCA, CPT, FOB or CIF, priced in your currency with a pro-forma in minutes.</p><span class="link">Request a pro-forma ''' + I('arrow') + '''</span></div></a>
  </div>
</section>
''')

pages['shop'] = ('Shop this week\u2019s harvest | Sheejec Ventures', 'Leafy greens, tomatoes, peppers, beans, roots and herbs from a solar-irrigated farm.', '''
<section class="hero-band">
  <div class="wrap">
    <div><div class="crumbs"><a href="index.html">Home</a> / Shop</div><h1>This week&rsquo;s harvest</h1><p class="muted" style="max-width:460px">Thirteen crops from our beds, greenhouses and one partner orchard. Prices include washing, grading and the cold chain.</p><div class="pill-row"><span class="pill">''' + I('leaf') + '''Harvest date on every item</span><span class="pill sun">''' + I('sun') + '''Solar drip irrigated</span></div></div>
    <div class="mosaic"><img src="img/p-tomato-400.webp" alt="" width="400" height="400"><img src="img/p-sukuma-400.webp" alt="" width="400" height="400"><img src="img/p-capsicum-400.webp" alt="" width="400" height="400"></div>
  </div>
</section>
<section class="sec" style="padding-top:40px">
  <div class="wrap">
    <div class="toolbar"><div class="chips" id="chips"></div><div class="search-in">''' + I('search') + '''<input class="input" id="q" placeholder="Search crops" aria-label="Search crops"></div><select class="input" id="sort" style="width:auto;height:42px;border-radius:999px" aria-label="Sort"><option value="fresh">Freshest first</option><option value="price">Price, low to high</option><option value="name">A to Z</option></select></div>
    <p class="muted" id="count" style="margin:-10px 0 24px;font-size:.88rem"></p>
    <div id="catalogue"></div>
  </div>
</section>
''')

pages['product'] = ('Product | Sheejec Ventures', 'Product details, batch record and storage advice.', '''
<div class="wrap pdp" id="pdp"></div>
<section class="sec sec-mist"><div class="wrap"><div class="sec-head"><h2>Goes well with</h2></div><div class="grid" id="related"></div></div></section>
''')

pages['boxes'] = ('Veg boxes | Sheejec Ventures', 'Weekly or fortnightly vegetable boxes in three sizes, delivered across Nairobi.', '''
<section class="hero-photo"><img src="img/hero-box.webp" srcset="img/hero-box-960.webp 960w, img/hero-box.webp 1440w" sizes="100vw" alt="Cardboard box packed with greens, peppers and a pineapple"><div class="wrap"><div class="in"><span class="kicker">Veg boxes</span><h1>Seasonal, sized by meals, yours to change</h1><p>Pick a size and a day. We fill it with what&rsquo;s best in the beds that week, minus anything you&rsquo;d rather not get. Subscribers save 5% on every box.</p><a class="btn btn-light" href="#builder">Build your box</a></div></div></section>
<section class="sec" id="builder-sec">
  <div class="wrap two-col">
    <form class="panel" id="builder" onsubmit="return false">
      <h3>1. Size</h3><div class="choice-grid" id="size"></div>
      <h3 style="margin-top:28px">2. How often</h3><div class="choice-grid" style="grid-template-columns:1fr 1fr"><label class="choice"><input type="radio" name="freq" value="weekly" checked><span><b>Every week</b><small>Steady supply for the week</small></span></label><label class="choice"><input type="radio" name="freq" value="fortnightly"><span><b>Every other week</b><small>For smaller kitchens</small></span></label></div>
      <h3 style="margin-top:28px">3. Delivery</h3><div class="form-grid"><div class="field"><label for="start">First delivery</label><select class="input" id="start"></select></div><div class="field"><label for="slot">Time</label><select class="input" id="slot"></select></div><div class="field full"><label for="zone">Area</label><select class="input" id="zone"></select></div></div>
      <h3 style="margin-top:28px">4. Anything you don&rsquo;t eat?</h3><p class="muted" style="font-size:.9rem">Pick up to three. We swap them for something else from that week&rsquo;s harvest.</p><div class="choice-grid" id="dislikes"></div>
    </form>
    <aside class="panel summary" id="sum"></aside>
  </div>
</section>
<section class="sec-tight sec-mist" style="padding-bottom:80px">
  <div class="wrap"><div class="sec-head"><div><span class="kicker">Already subscribed?</span><h2>Manage your box</h2><p>Skip, pause or change size up to noon the day before delivery. In the live shop each customer sees only their own box, after signing in with their phone number.</p></div></div>
  <div class="panel" style="padding:8px 20px;overflow-x:auto"><table class="table"><thead><tr><th>Subscriber</th><th>Box</th><th>Status</th><th class="num">Change</th></tr></thead><tbody id="my-subs"></tbody></table></div></div>
</section>
''')

pages['farm'] = ('How we grow | Sheejec Ventures', 'Solar-powered drip irrigation, a logged spray programme and a cold chain from the first hour.', '''
<section class="hero-split"><div class="l"><div><span class="kicker">How we grow</span><h1>Sun on the panels. <em>Water at the root.</em></h1><p>Our pumps, drip lines and cold room are built around solar power. It keeps running costs steady, uses less water and leaves no diesel smell on your spinach.</p><div class="pill-row" style="margin-top:20px"><a class="btn btn-light" href="#sprays">See our spray log</a><a class="btn btn-line-light" href="trace.html">Trace a batch</a></div></div></div><div class="r"><img src="img/greenhouse-walk.webp" srcset="img/greenhouse-walk-960.webp 960w, img/greenhouse-walk.webp 1000w" sizes="(max-width: 900px) 100vw, 50vw" alt="Grower walking between rows of plants in a greenhouse"></div></section>

<section class="sec">
  <div class="wrap">
    <div class="sec-head rv"><div><span class="kicker">The water</span><h2>From borehole to leaf, on sunlight</h2></div></div>
    <div class="grid g4 rv">
      <div class="panel"><span class="pill sun">''' + I('sun') + '''Step 1</span><h3 style="margin-top:12px">Solar array</h3><p class="muted">Panels feed a solar pump controller. The pump runs while the sun is up and fills a raised tank for the evening.</p></div>
      <div class="panel"><span class="pill">''' + I('drop') + '''Step 2</span><h3 style="margin-top:12px">Filtered and dosed</h3><p class="muted">A disc filter keeps emitters clear. Fertiliser is dosed through the line in small amounts, little and often.</p></div>
      <div class="panel"><span class="pill">''' + I('leaf') + '''Step 3</span><h3 style="margin-top:12px">Drip at each plant</h3><p class="muted">Emitters every 30 cm put water at the root. Leaves stay dry, so we spray less for fungal disease.</p></div>
      <div class="panel"><span class="pill">''' + I('chart') + '''Step 4</span><h3 style="margin-top:12px">Logged per bed</h3><p class="muted">Litres and solar kWh are logged against each batch. This week: <b id="f-water">0</b> litres and <b id="f-kwh">0</b> kWh.</p></div>
    </div>
  </div>
</section>

<section class="sec sec-mist" id="sprays">
  <div class="wrap two-col">
    <div class="rv"><span class="kicker">What we spray, and when</span><h2>Every application logged, every interval respected</h2><p class="muted">We start with biological and botanical controls and reach for a conventional product only when scouting shows we must. Each spray is logged with its pre-harvest interval, and nothing is cut until that interval has passed. The same log travels with export shipments, because European buyers test for residues on every lot.</p><p class="muted">Sample entries from current batches:</p></div>
    <div class="panel rv" style="padding:8px 18px;overflow-x:auto" tabindex="0" role="region" aria-label="Spray log"><table class="table"><thead><tr><th>Crop</th><th>Product</th><th>Applied</th><th class="num">Interval</th><th class="num">Gap to harvest</th></tr></thead><tbody id="spray-rows"></tbody></table></div>
  </div>
</section>

<section class="sec" id="cold">
  <div class="wrap">
    <div class="sec-head rv"><div><span class="kicker">The cold chain</span><h2>Field heat out within five hours</h2><p>Greens wilt fastest in the first hours after cutting. Our routine is built around that.</p></div></div>
    <ol class="timeline rv" style="max-width:760px">
      <li><span class="dot">''' + I('scissors') + '''</span><h4>6am to 9am: cut in the cool</h4><p>Harvest runs before the day heats up. Crates stay in the shade of the packhouse veranda.</p></li>
      <li><span class="dot">''' + I('box') + '''</span><h4>Grade and pack</h4><p>Grade A goes to customers. Grade B goes to processors, schools and staff, so very little is wasted.</p></li>
      <li><span class="dot">''' + I('snow') + '''</span><h4>Into the cold room by 11am</h4><p>Leafy greens, carrots and peas at 0&ndash;2 &deg;C. Beans, peppers, cucumbers and avocados at 7 &deg;C. Tomatoes at 13 &deg;C, because colder spoils their flavour.</p></li>
      <li><span class="dot">''' + I('truck') + '''</span><h4>Refrigerated van to Nairobi</h4><p>Temperatures are logged every 30 minutes from cold room to your door.</p></li>
    </ol>
  </div>
</section>

<section class="sec-tight sec-mist" style="padding-bottom:80px">
  <div class="wrap"><div class="sec-head"><div><span class="kicker">On the farm</span><h2>Where your vegetables start</h2><p>Drip lines in the net-house, the open field and scouting in the greenhouse.</p></div></div>
  <div class="grid g3"><figure style="margin:0"><img src="img/drip-pots.webp" srcset="img/drip-pots-960.webp 960w, img/drip-pots.webp 1000w" sizes="(max-width: 640px) 100vw, 33vw" alt="" style="border-radius:14px;aspect-ratio:4/3;object-fit:cover;width:100%"><figcaption class="muted" style="font-size:.85rem;margin-top:8px">Drip lines in the net-house</figcaption></figure><figure style="margin:0"><img src="img/farmer-field.webp" srcset="img/farmer-field-960.webp 960w, img/farmer-field.webp 1440w" sizes="(max-width: 640px) 100vw, 33vw" alt="" style="border-radius:14px;aspect-ratio:4/3;object-fit:cover;width:100%"><figcaption class="muted" style="font-size:.85rem;margin-top:8px">The open field</figcaption></figure><figure style="margin:0"><img src="img/greenhouse-tablet.webp" srcset="img/greenhouse-tablet-960.webp 960w, img/greenhouse-tablet.webp 1440w" sizes="(max-width: 640px) 100vw, 33vw" alt="" style="border-radius:14px;aspect-ratio:4/3;object-fit:cover;width:100%"><figcaption class="muted" style="font-size:.85rem;margin-top:8px">Scouting in the greenhouse</figcaption></figure></div></div>
</section>
''')

pages['trace'] = ('Trace a batch | Sheejec Ventures', 'Type or scan the code on your bag to see where and how it was grown.', '''
<section class="hero-search"><img src="img/drip-pots.webp" srcset="img/drip-pots-960.webp 960w, img/drip-pots.webp 1000w" sizes="100vw" alt=""><div class="wrap"><span class="kicker" style="color:#f4cf77">Traceability</span><h1>Where did this come from?</h1><p>Type the code printed under the QR on your bag, or scan the QR with your phone camera.</p><form class="code-form" id="trace-form"><input id="trace-in" placeholder="SJ-YYMMDD-CROP" aria-label="Batch code" autocomplete="off"><button class="btn btn-light">Trace it</button></form><div class="examples" id="examples"></div></div></section>
<div id="trace-out"></div>
''')

pages['wholesale'] = ('Wholesale for hotels, restaurants, schools and grocers | Sheejec Ventures', 'Trade prices by the kilo, dock deliveries from 6am and invoices on 14 or 30-day terms.', '''
<section class="hero-frame"><div class="wrap"><div><span class="kicker">Trade accounts</span><h1>Produce your kitchen can plan around</h1><p style="color:#d4e2d6;max-width:520px">Graded to spec, cut the morning you receive it, and on your dock between 6am and 8am, Monday to Saturday. One invoice a week on account.</p><ul class="ticks"><li>''' + I('check') + '''Price list by the kilo, with volume tiers</li><li>''' + I('check') + '''Standing orders, changed by WhatsApp up to noon the day before</li><li>''' + I('check') + '''Delivery note with batch codes on every crate</li><li>''' + I('check') + '''14 or 30-day terms once your account is approved</li></ul><a class="btn btn-light" href="#order">Place a trade order</a> <a class="btn btn-line-light" href="#apply">Open an account</a></div>
<div class="frame"><img src="img/chef.webp" srcset="img/chef-960.webp 960w, img/chef.webp 1000w" sizes="(max-width: 900px) 100vw, 40vw" alt="Chef plating a dish"><div class="card-f"><small class="muted">Minimum trade order</small><b>20 kg</b><small class="muted">Mixed crops allowed</small></div></div></div></section>

<section class="sec" id="order">
  <div class="wrap two-col">
    <div>
      <div class="sec-head" style="margin-bottom:18px"><div><span class="kicker">Quick order</span><h2>Today&rsquo;s trade price list</h2></div><button class="btn btn-ghost btn-s" id="csv">''' + I('doc') + '''Download CSV</button></div>
      <div class="toolbar"><div class="field" style="min-width:260px"><label for="acct">Ordering as</label><select class="input" id="acct"></select></div><div class="chips" id="tiers" style="align-self:end"><button class="chip" data-t="1">Tier 1</button><button class="chip" data-t="2">Tier 2, &minus;5%</button><button class="chip" data-t="3">Tier 3, &minus;10%</button></div></div>
      <p class="tier-note">Tier 1 up to 100 kg a week, tier 2 from 100 kg, tier 3 from 300 kg. Your tier is set on your account and reviewed each month.</p>
      <div class="panel" style="padding:4px 18px;overflow-x:auto"><table class="table stack"><thead><tr><th></th><th>Product</th><th class="c-hide">Freshness</th><th class="num">Price</th><th class="num">kg</th></tr></thead><tbody id="pl"></tbody></table></div>
    </div>
    <aside class="panel summary"><h3>Order</h3><div id="ws-sum"></div><div class="field" style="margin-top:14px"><label for="ws-day">Delivery</label><select class="input" id="ws-day"></select></div><div class="field" style="margin-top:12px"><label for="ws-po">Your PO number (optional)</label><input class="input" id="ws-po" placeholder="PO-"></div><label style="display:flex;gap:10px;align-items:center;margin:14px 0;font-size:.92rem"><input type="checkbox" id="ws-standing"> Repeat this order every week</label><button class="btn btn-primary btn-block" id="ws-go" disabled>Place trade order</button></aside>
  </div>
</section>

<section class="sec sec-mist" id="apply">
  <div class="wrap two-col">
    <div><span class="kicker">New buyers</span><h2>Open a trade account</h2><p class="muted">Tell us what you buy each week. We call back within one working day with a sample crate and your tier.</p><div class="pill-row"><span class="pill">''' + I('check') + '''KRA eTIMS invoices</span><span class="pill">''' + I('check') + '''Delivery notes with batch codes</span></div></div>
    <form class="panel form-grid" id="apply-form"><div class="field"><label>Business name</label><input class="input" name="biz" required></div><div class="field"><label>Type</label><select class="input" name="type"><option>Hotel</option><option>Restaurant</option><option>Supermarket</option><option>Grocer or greengrocer</option><option>School or college</option><option>Hospital</option><option>Caterer</option></select></div><div class="field"><label>Contact person</label><input class="input" name="contact" required></div><div class="field"><label>Phone</label><input class="input" name="phone" required placeholder="07xx xxx xxx"></div><div class="field"><label>Area</label><input class="input" name="area" placeholder="e.g. Westlands"></div><div class="field"><label>About how many kg a week?</label><input class="input" name="kg" type="number" min="20" value="60"></div><div class="full"><button class="btn btn-primary">Send application</button></div></form>
  </div>
</section>
''')

pages['export'] = ('Export orders | Sheejec Ventures', 'Kenyan vegetables for importers in Europe, the Middle East and Asia. FCA, CPT, FOB and CIF pro-formas in your currency.', '''
<section class="hero-photo has-facts"><img src="img/port.webp" srcset="img/port-960.webp 960w, img/port.webp 1440w" sizes="100vw" alt="Container port with cranes"><div class="wrap"><div class="in"><span class="kicker">Export</span><h1>Kenyan vegetables, landed on your terms</h1><p>Air from JKIA for beans, peas and peppers; sea reefer from Mombasa for avocados, onions and cabbage. Priced in euros, dirhams, dollars or pounds, with the paperwork done before the truck leaves the farm.</p><a class="btn btn-light" href="#quote">Build a pro-forma</a></div></div>
<div class="facts"><div class="wrap"><div><b>3 lanes</b><span>Europe, the Middle East, Asia</span></div><div><b>300&ndash;500 kg</b><span>Minimum air shipment</span></div><div><b>1&ndash;2 days</b><span>JKIA to Europe door to door</span></div><div><b>Phyto + origin</b><span>Certificates with every shipment</span></div></div></div></section>

<section class="sec" id="lanes">
  <div class="wrap">
    <div class="sec-head"><div><span class="kicker">Lanes</span><h2>How we ship</h2></div></div>
    <div class="boxes" id="lanes">
      <div class="box-tile">''' + I('plane') + '''<h3>Europe and the UK</h3><span class="who">Amsterdam, Li&egrave;ge, London, Frankfurt</span><p class="muted">Air, FCA JKIA or CPT to your airport, for fine beans, snow peas and peppers. Sea reefer FOB Mombasa or CIF Rotterdam for avocados and onions.</p><small class="muted">Minimum 500 kg by air, one 40 ft reefer by sea</small></div>
      <div class="box-tile">''' + I('plane') + '''<h3>Middle East</h3><span class="who">Dubai, Sharjah, Doha, Riyadh, Muscat</span><p class="muted">Daily freighters, about five hours&rsquo; flying. Cabbage, carrots, capsicum and courgettes for wholesale markets and hotel groups.</p><small class="muted">Minimum 300 kg by air</small></div>
      <div class="box-tile">''' + I('ship') + '''<h3>Asia</h3><span class="who">Mumbai, Singapore, Guangzhou</span><p class="muted">Sea reefer for onions and avocados; air through Mumbai for short-life crops in smaller volumes.</p><small class="muted">Minimum 500 kg by air, one 40 ft reefer by sea</small></div>
    </div>
  </div>
</section>

<section class="sec-tight" style="padding-top:0" id="compliance">
  <div class="wrap"><div class="panel comp">
    <div><span class="kicker">Compliance</span><h3>What comes with every consignment</h3><p class="muted" style="margin:0">We say plainly what is in place and what is still in preparation, so your QA team can decide before the first order.</p></div>
    <ul class="comp-list">
      <li><span class="pill"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" data-i="check"></svg>In place</span><b>KEPHIS phytosanitary certificate</b><small>Issued per consignment, within 14 days of dispatch</small></li>
      <li><span class="pill"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" data-i="check"></svg>In place</span><b>Spray log with harvest intervals</b><small>Every batch, shared with the packing list</small></li>
      <li><span class="pill"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" data-i="check"></svg>In place</span><b>Batch traceability</b><small>Plot to pallet, on the national traceability system&rsquo;s fields</small></li>
      <li><span class="pill sun">Per order</span><b>Residue (MRL) test</b><small>Accredited lab result per lot on request</small></li>
      <li><span class="pill sun">In preparation</span><b>GLOBALG.A.P.</b><small>Audit planned. Until then we supply buyers who accept non-certified produce</small></li>
      <li><span class="pill sun">In preparation</span><b>AFA export licence number</b><small>Shown on the pro-forma once issued</small></li>
    </ul>
  </div></div>
</section>

<section class="sec sec-mist" id="quote">
  <div class="wrap two-col">
    <form class="panel" id="x-form" onsubmit="return false">
      <span class="kicker">Pro-forma builder</span><h3>Your shipment</h3>
      <div class="form-grid"><div class="field"><label>Company</label><input class="input" name="company" placeholder="Importer name"></div><div class="field"><label>Contact</label><input class="input" name="contact"></div><div class="field"><label>Email</label><input class="input" name="email" type="email"></div><div class="field"><label for="x-dest">Destination</label><select class="input" id="x-dest" name="dest"></select></div><div class="field"><label for="x-cur">Currency</label><select class="input" id="x-cur" name="cur"></select></div><div class="field"><label for="x-date">Needed at destination by</label><input class="input" type="date" id="x-date" name="date"></div></div>
      <h3 style="margin-top:26px">Incoterm</h3><p class="muted" style="font-size:.88rem">FCA and CPT are the correct terms for air freight. FOB and CIF are sea terms and open up only when the mix can survive the sea transit.</p><div class="choice-grid" style="grid-template-columns:1fr 1fr" id="x-inc"></div>
      <h3 style="margin-top:26px">Crops and quantities</h3><div style="overflow-x:auto"><table class="table stack"><thead><tr><th></th><th>Product</th><th class="num c-hide">Price</th><th class="num">kg</th></tr></thead><tbody id="x-lines"></tbody></table></div>
    </form>
    <aside class="panel summary"><h3>Estimate</h3><div id="x-sum"></div></aside>
  </div>
</section>
''')

pages['cart'] = ('Basket and checkout | Sheejec Ventures', 'Review your basket, pick a delivery slot and pay with M-Pesa.', '''
<section class="hero-slim"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Basket</div><h1>Basket and checkout</h1></div></section>
<section class="sec" style="padding-top:36px">
  <div class="wrap two-col">
    <div>
      <div id="cart-page"></div>
      <form id="co-form" class="panel" style="margin-top:26px">
        <h3>Delivery</h3>
        <div class="form-grid"><div class="field"><label for="co-date">Day</label><select class="input" id="co-date" name="date"></select></div><div class="field"><label for="co-slot">Time</label><select class="input" id="co-slot" name="slot"></select></div><div class="field full"><label for="co-zone">Area or collection</label><select class="input" id="co-zone" name="zone"></select></div>
        <div class="field full" id="addr-wrap"><label>Address and directions</label><input class="input" name="address" placeholder="Building, floor, gate colour, landmark"><div class="form-grid" style="margin-top:10px"><input class="input" name="area" placeholder="Estate or area, e.g. Kilimani"></div></div></div>
        <h3 style="margin-top:26px">Your details</h3>
        <div class="form-grid"><div class="field"><label>Name</label><input class="input" name="name" required autocomplete="name"></div><div class="field"><label>M-Pesa phone number</label><input class="input" name="phone" required inputmode="tel" placeholder="0700 000 678" autocomplete="tel"></div><div class="field"><label>Email for the receipt (optional)</label><input class="input" type="email" name="email"></div><div class="field"><label>Notes for the driver</label><input class="input" name="notes" placeholder="e.g. call on arrival"></div></div>
        <div style="display:flex;gap:12px;align-items:center;margin-top:22px;flex-wrap:wrap"><button class="btn btn-primary">Pay with M-Pesa</button><span class="tag-demo">demo</span><small class="muted">You&rsquo;ll get a prompt on your phone to enter your PIN.</small></div>
      </form>
    </div>
    <aside class="panel summary" id="co-sum"></aside>
  </div>
</section>
''')


pages['buyer'] = ('Buyer portal | Sheejec Ventures', 'Order tracking, shipment milestones, temperature logs and export documents for overseas buyers.', '''
<section class="hero-portal"><div class="wrap"><div><span class="kicker">For importers</span><h1 id="portal-hero-title">Buyer portal</h1><p id="portal-hero-sub"></p><div class="btns-row" id="portal-hero-actions"></div></div><div class="hp-facts"><div>''' + I('pin') + '''<span><b>Live milestones</b><small>Farm to your cold store</small></span></div><div>''' + I('therm') + '''<span><b>Temperature log</b><small>Readings all the way</small></span></div><div>''' + I('doc') + '''<span><b>Documents as PDF</b><small>Invoices, packing list, phyto, spray record, residue test</small></span></div></div></div></section>
<section class="sec" style="padding-top:36px"><div class="wrap" id="portal"></div></section>
''')
ROADS = '<script defer src="vendor/pc-routes.js"></script>\n<script defer src="js/route-engine.js"></script>\n<script defer src="js/roads.js"></script>\n'
EXTRA = {
  'export': ('', '', ROADS),
  'buyer': ('<link rel="stylesheet" href="vendor/leaflet.css">\n', '<script src="vendor/leaflet.js"></script>\n<script src="js/exportdocs.js"></script>\n<script src="js/portal.js"></script>\n', ''),
}
def META(name, title, desc):
    base = 'https://pentarchsystemssolutions.co.ke/demo/farm-shop/'
    url = base + ('' if name == 'index' else name + '.html')
    img = 'og-export' if name in ('export', 'buyer') else 'og-shop'
    e = lambda t: t.replace('&', '&amp;').replace('"', '&quot;')
    return ('<link rel="canonical" href="%s">\n<link rel="icon" href="favicon.svg" type="image/svg+xml">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Sheejec Ventures">\n<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n<meta property="og:image" content="%simg/%s.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:locale" content="en_GB">\n<meta name="twitter:card" content="summary_large_image">\n' % (url, e(title), e(desc), url, base, img)).replace('{', '{{').replace('}', '}}')
def fill_icons(html):
    import re
    return html
for name, (title, desc, body) in pages.items():
    xh, xf, xp = EXTRA.get(name, ('', '', ''))
    html = HEAD.replace('{xhead}', xh).replace('{meta}', META(name, title, desc)).format(title=title, desc=desc, page=name if name != 'index' else 'home') + body + FOOT.replace('{xfoot}', xf).replace('{xpre}', xp)
    open(os.path.join(OUT, name + '.html'), 'w').write(html)
print('ok', list(pages))
