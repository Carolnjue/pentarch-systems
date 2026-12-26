/* Sheejec Ventures Grow: packages, bookings, site assessments and the return calculator. Pentarch FarmGate, by Pentarch Systems. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const ico = (n) => UI.ico(n); const E = (s) => SJ.esc(s); const M = (v) => SJ.money(v);

  // Indicative ranges in KES. lo/hi build up from published list prices plus our install and training.
  const PKGS = [
    { id: 'gh-start', name: 'Greenhouse starter', size: 'One 8 \u00d7 15 m steel greenhouse', lo: 250000, hi: 340000, img: 'greenhouse-walk.webp', plants: 450,
      items: ['Steel structure, 200-micron UV cover, insect net', 'Drip kit with filter, 1,000 L tank and stand', 'Solar pump for up to 1 acre, sun-only controller', 'Seedlings and a first-crop plan', 'Four agronomist visits to first harvest'],
      basis: 'Greenhouse kit KES 180,000\u2013270,000 at Kenyan list prices + solar pump from KES 44,999 + install and training (estimate)' },
    { id: 'nh-leafy', name: 'Net-house for greens', size: '8 \u00d7 30 m shade-net house, 55% net', lo: 190000, hi: 260000, img: 'drip-pots.webp', plants: 1400,
      items: ['Galvanised poles and 55% shade net, the density suited to vegetables', 'Drip lines every 30 cm', '2,000 L tank and solar pump', 'Planting plan for sukuma, spinach and dhania', 'Two agronomist visits'],
      basis: 'Shade net KES 15,000 per 4 \u00d7 50 m roll + structure and drip (estimate) + solar pump from KES 44,999' },
    { id: 'unit-2', name: 'Two-house production unit', size: 'Two 8 \u00d7 30 m greenhouses', lo: 1050000, hi: 1250000, img: 'p-tomato-vine.webp', plants: 1800, pop: true,
      items: ['Two 8 \u00d7 30 m greenhouses with drip fertigation', 'Solar pump with battery for cloudy days', '10,000 L raised tank', 'A trained farm hand for the first 90 days', 'Weekly agronomist visits and an offtake option'],
      basis: '8 \u00d7 30 m greenhouse about KES 400,000 each + solar pump with battery about KES 105,000 + tank, labour and training (estimate)' },
    { id: 'field-1ac', name: 'Open-field solar drip', size: 'One acre of drip-irrigated beds', lo: 320000, hi: 420000, img: 'hero-drip.webp', plants: 9000,
      items: ['Drip lines and sub-mains for one acre', 'Solar pump for up to 2 acres', '10,000 L tank and filter station', 'Bed layout for beans, cabbage or onions', 'Soil test and fertiliser plan'],
      basis: 'Two-acre solar pump about KES 65,000 + one-acre drip and tank (estimate)' },
  ];
  const CROPS = {
    tomato: { name: 'Tomatoes (greenhouse)', yield: 10, price: 80, cycles: 1.5, cost: 45, loss: 10, note: 'Up to 15 kg a plant is possible; we default to 10.' },
    capsicum: { name: 'Capsicum (greenhouse)', yield: 4, price: 120, cycles: 1.5, cost: 45, loss: 10 },
    cucumber: { name: 'Cucumbers (greenhouse)', yield: 6, price: 60, cycles: 3, cost: 40, loss: 10 },
    sukuma: { name: 'Sukuma wiki (net-house)', yield: 3, price: 40, cycles: 2, cost: 35, loss: 12 },
    beans: { name: 'French beans (open field)', yield: 0.25, price: 90, cycles: 3, cost: 50, loss: 15 },
  };
  const ROLES = [
    { id: 'agro', name: 'Agronomist', what: 'Soil and water tests, crop plan, scouting and spray advice', rate: 6000, icon: 'seed' },
    { id: 'ght', name: 'Greenhouse technician', what: 'Builds and repairs structures, covers and nets', rate: 3500, icon: 'tool' },
    { id: 'irr', name: 'Solar and irrigation technician', what: 'Sizes and installs pumps, panels, tanks and drip lines', rate: 4500, icon: 'sun' },
    { id: 'hand', name: 'Trained farm hand', what: 'Planting, pruning, harvesting and record keeping, trained on our farm', rate: 1100, icon: 'user' },
  ];

  function packages() {
    $('#from-price').textContent = M(Math.min(...PKGS.map((p) => p.lo)));
    $('#pkgs').innerHTML = PKGS.map((p) => '<article class="pkg"><div class="pi"><img src="img/' + (p.img.startsWith('p-') ? p.img.replace('.webp', '-400.webp') : p.img.replace('.webp', '-960.webp')) + '" alt="' + p.name + '" width="480" height="300" loading="lazy"></div><div class="pb">' + (p.pop ? '<span class="pill sun" style="width:max-content">Full production unit</span>' : '') + '<h3>' + p.name + '</h3><span class="size">' + p.size + '</span><div class="pp">' + M(p.lo) + ' \u2013 ' + M(p.hi).replace('KES ', '') + '</div><ul>' + p.items.map((x) => '<li>' + ico('check') + x + '</li>').join('') + '</ul><small class="muted" style="font-size:.78rem">' + E(p.basis) + '</small><div class="btns"><a class="btn btn-primary btn-s" href="#assess" data-pk="' + p.id + '">Book assessment</a><a class="btn btn-ghost btn-s" href="#roi" data-roi="' + p.id + '">See the return</a></div></div></article>').join('');
    $('#pkgs').addEventListener('click', (e) => { const r = e.target.closest('[data-roi]'); if (r) { $('#r-pkg').value = r.dataset.roi; setDefaults(); calc(); } const a = e.target.closest('[data-pk]'); if (a) { const f = $('#assess-form'); f.dataset.pkg = a.dataset.pk; } });
  }

  function team() {
    $('#roles').innerHTML = ROLES.map((r) => '<div class="role"><span class="ri">' + ico(r.icon) + '</span><div><b>' + r.name + '</b><small>' + r.what + '</small></div><div class="rate">' + M(r.rate) + '<small> a day</small></div></div>').join('') + '<small class="muted">Day rates are proposed figures for the pilot, before transport for sites more than 100 km from Nairobi.</small>';
    $('#b-role').innerHTML = ROLES.map((r) => '<option value="' + r.id + '">' + r.name + ' \u00b7 ' + M(r.rate) + ' a day</option>').join('');
    const d = new Date(Date.now() + 3 * 864e5); $('#b-date').value = d.toISOString().slice(0, 10);
    const sum = () => { const r = ROLES.find((x) => x.id === $('#b-role').value); const n = Math.max(1, +$('#b-days').value || 1); $('#book-sum').innerHTML = r.name + ', ' + n + ' day' + (n > 1 ? 's' : '') + ': <b>' + M(r.rate * n) + '</b> before transport. We confirm by phone within one working day.'; };
    $('#book-form').addEventListener('input', sum); sum();
    $('#book-form').addEventListener('submit', (e) => {
      e.preventDefault(); const f = new FormData(e.target); const r = ROLES.find((x) => x.id === f.get('role'));
      SJ.db.bookings.unshift({ id: 'BK-' + Date.now().toString(36).toUpperCase(), role: r.name, days: +f.get('days'), date: f.get('date'), place: f.get('place'), name: f.get('name'), phone: f.get('phone'), value: r.rate * (+f.get('days') || 1), created: new Date().toISOString(), status: 'new' });
      SJ.db.enquiries.unshift({ id: 'ENQ-' + Date.now().toString(36).toUpperCase(), kind: 'Booking: ' + r.name, name: f.get('name'), phone: f.get('phone'), detail: f.get('days') + ' days from ' + f.get('date') + ', ' + f.get('place'), created: new Date().toISOString(), status: 'new' });
      SJ.save(); e.target.reset(); sum(); UI.toast(ico('check') + 'Booking request sent for ' + r.name.toLowerCase());
    });
  }

  function setDefaults() {
    const p = PKGS.find((x) => x.id === $('#r-pkg').value); const cropFor = { 'gh-start': 'tomato', 'nh-leafy': 'sukuma', 'unit-2': 'tomato', 'field-1ac': 'beans' }[p.id];
    if (!$('#r-crop').dataset.touched) $('#r-crop').value = cropFor;
    const c = CROPS[$('#r-crop').value];
    $('#r-plants').value = p.id === 'field-1ac' ? 9000 : p.id === 'nh-leafy' ? 1400 : p.plants;
    $('#r-yield').value = c.yield; $('#r-price').value = c.price; $('#r-cycles').value = c.cycles; $('#r-cost').value = c.cost; $('#r-loss').value = c.loss;
  }
  function calc() {
    const p = PKGS.find((x) => x.id === $('#r-pkg').value); const capex = (p.lo + p.hi) / 2;
    const n = +$('#r-plants').value || 0, y = +$('#r-yield').value || 0, pr = +$('#r-price').value || 0, cy = +$('#r-cycles').value || 0, co = (+$('#r-cost').value || 0) / 100, lo = (+$('#r-loss').value || 0) / 100;
    const kg = n * y * (1 - lo); const rev = kg * pr; const prof = rev * (1 - co); const yr = prof * cy;
    const months = yr > 0 ? capex / (yr / 12) : Infinity;
    // cumulative cash by month, income starts after month 3 (first harvest)
    const pts = []; let cash = -capex; for (let m = 0; m <= 24; m++) { if (m > 3) cash += yr / 12; pts.push(cash); }
    const mn = Math.min(...pts), mx = Math.max(0, ...pts); const W = 600, H = 190; const yv = (v) => 12 + (mx - v) / ((mx - mn) || 1) * (H - 34);
    const bars = pts.map((v, i) => { const x = 18 + i * (W - 30) / 25; const y0 = yv(0); return '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y0, yv(v)).toFixed(1) + '" width="' + ((W - 30) / 25 * 0.7).toFixed(1) + '" height="' + Math.abs(yv(v) - y0).toFixed(1) + '" rx="2" fill="' + (v < 0 ? '#c9d3c3' : '#2c6340') + '"><title>Month ' + i + ': ' + M(v) + '</title></rect>'; }).join('');
    $('#roi-out').innerHTML = '<h3>' + p.name + ', ' + CROPS[$('#r-crop').value].name.toLowerCase() + '</h3><div class="big"><div><small>Sales a cycle</small><b>' + M(rev) + '</b></div><div><small>Profit a year</small><b>' + M(yr) + '</b></div><div><small>Payback</small><b>' + (isFinite(months) ? Math.ceil(months + 3) + ' months' : 'Not on these numbers') + '</b></div></div>'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Cumulative cash over 24 months"><line x1="10" x2="' + W + '" y1="' + yv(0) + '" y2="' + yv(0) + '" stroke="var(--line-2)"/>' + bars + '<text x="18" y="' + (H - 4) + '" font-size="11" fill="var(--muted)">Month 0</text><text x="' + (W - 60) + '" y="' + (H - 4) + '" font-size="11" fill="var(--muted)">Month 24</text></svg>'
      + '<p class="muted" style="font-size:.86rem;margin-top:10px">Cumulative cash after the build cost of about ' + M(capex) + ' (middle of the package range). Income starts at month 4, after the first harvest. ' + Math.round(kg).toLocaleString('en-GB') + ' kg of saleable crop a cycle. ' + (CROPS[$('#r-crop').value].note || '') + '</p>'
      + '<a class="btn btn-primary" href="#assess">Get a real number from a site visit</a>';
  }
  function roi() {
    $('#r-pkg').innerHTML = PKGS.map((p) => '<option value="' + p.id + '">' + p.name + '</option>').join('');
    // The price range is too long for the select on a phone, so it shows under the field.
    { const sel = $('#r-pkg'); const h = document.createElement('small'); h.className = 'zone-hint'; h.id = 'r-pkg-hint'; sel.setAttribute('aria-describedby', h.id); sel.insertAdjacentElement('afterend', h); const up = () => { const p = PKGS.find((x) => x.id === sel.value); h.textContent = p ? 'Indicative set-up cost ' + M(p.lo) + '\u2013' + M(p.hi).replace('KES ', '') : ''; }; sel.addEventListener('change', up); $('#pkgs').addEventListener('click', () => setTimeout(up)); up(); }
    $('#r-crop').innerHTML = Object.entries(CROPS).map(([k, c]) => '<option value="' + k + '">' + c.name + '</option>').join('');
    $('#r-pkg').addEventListener('change', () => { setDefaults(); calc(); });
    $('#r-crop').addEventListener('change', () => { $('#r-crop').dataset.touched = 1; const c = CROPS[$('#r-crop').value]; $('#r-yield').value = c.yield; $('#r-price').value = c.price; $('#r-cycles').value = c.cycles; $('#r-cost').value = c.cost; $('#r-loss').value = c.loss; calc(); });
    $('#roi-form').addEventListener('input', (e) => { if (e.target.tagName === 'INPUT') calc(); });
    setDefaults(); calc();
  }
  function assess() {
    const f = $('#assess-form'); f.date.value = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const d = new FormData(f); const id = 'SA-' + String(SJ.db.assessments.length + 101);
      SJ.db.assessments.unshift({ id, pkg: f.dataset.pkg || null, name: d.get('name'), phone: d.get('phone'), county: d.get('county'), town: d.get('town'), land: d.get('land'), water: d.get('water'), power: d.get('power'), budget: d.get('budget'), crops: d.get('crops'), date: d.get('date'), created: new Date().toISOString(), status: 'new' });
      SJ.db.enquiries.unshift({ id: 'ENQ-' + Date.now().toString(36).toUpperCase(), kind: 'Site assessment', name: d.get('name'), phone: d.get('phone'), detail: d.get('land') + ', ' + d.get('water') + ', ' + d.get('county'), created: new Date().toISOString(), status: 'new' });
      SJ.save();
      UI.modal('<span class="kicker">Request ' + id + ' received</span><h3>Thank you, ' + E(String(d.get('name')).split(' ')[0]) + '</h3><p class="muted">We\u2019ll call ' + E(d.get('phone')) + ' within one working day to confirm a visit on or near ' + SJ.fmtDate(d.get('date')) + '. Have your water source and land boundaries ready to show us.</p><button class="btn btn-primary" data-mclose>Close</button>');
      f.reset(); f.date.value = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    });
  }

  UI.mount(); packages(); team(); roi(); assess();
  if (!localStorage.getItem('sj.tour.grow')) setTimeout(() => UI.tour([
    { t: 'Sheejec Ventures Grow', b: 'A small side offer: helping others start a farm like this one. Prices are indicative and sourced from Kenyan supplier lists.' },
    { el: '#pkgs', t: 'Packages', b: 'Greenhouse, net-house, two-house unit and open-field solar drip, each with what is included and where the price comes from.' },
    { el: '#book-form', t: 'Book people by the day', b: 'Agronomists, technicians and trained farm hands. Requests go to the back office.' },
    { el: '#roi-out', t: 'Return calculator', b: 'Change plants, yield, price and costs to see sales, profit and payback month by month.' },
    { el: '#assess-form', t: 'Site assessment', b: 'The usual first step: a visit, a written design and a fixed quote.' },
  ], 'sj.tour.grow'), 900);
})();
