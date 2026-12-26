/* Pentarch Courier — waybills, labels, invoices and Excel exports.  by Pentarch Systems */
(function () {
  'use strict';
  const PC = window.PC; const esc = PC.esc;
  const D = () => PC.DB.data;

  PC.trackUrl = (wb) => location.href.replace(/#.*$/, '') + '#/track/' + wb;
  PC.barcodeSvg = function (text, opts = {}) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try { JsBarcode(svg, text, Object.assign({ format: 'CODE128', displayValue: false, margin: 0, height: 60, width: 2, background: 'transparent' }, opts)); } catch (e) { return ''; }
    svg.setAttribute('preserveAspectRatio', 'none');
    return svg.outerHTML;
  };
  PC.qrSvg = function (text, cell = 3) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true });
  };
  PC.sigSvg = (d, w = 260, h = 100) => (d ? `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><path d="${esc(d)}" fill="none" stroke="#1b2a6b" stroke-width="2.4" stroke-linecap="round"/></svg>` : '');
  const sigEl = (s) => (!s ? '' : s.startsWith('data:') ? `<img src="${s}" alt="Signature" style="height:100%;max-width:100%">` : PC.sigSvg(s));
  PC.sigEl = sigEl;
  const sortCode = (p) => (PC.isUp(p.to) ? (D().branches.find((b) => b.id === p.to) || {}).code : (D().branches.find((b) => b.id === PC.areaHub(p.to)) || {}).code.replace('NBO-', '') + '-' + PC.areaName(p.to).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase());
  PC.sortCode = sortCode;
  const svcShort = { express: 'EXP', sameday: 'SDD', nextday: 'NDD', upcountry: 'UPC' };

  PC.labelHtml = function (p) {
    const t = D().tenant;
    return `<div class="label">
      <div class="hd"><div><div class="co">${esc(t.name)}</div><div class="mono" style="font-size:9px">${esc(PC.phoneFmt(t.phone))} · kasicouriers.co.ke</div></div><div class="svc ${p.service === 'express' ? 'inv' : ''}">${svcShort[p.service]}</div></div>
      <div class="route"><div><div class="mono" style="font-size:8px;letter-spacing:.06em">SORT / ROUTE</div><div class="sort">${esc(sortCode(p))}</div></div><div class="mono" style="text-align:right;font-size:10px">${p.weightKg} kg · ${p.pieces} pc<br>${PC.fmtDate(p.createdAt)}</div></div>
      <div class="blk"><div class="k">Deliver to</div><div class="n">${esc(p.receiver.name)}</div><div class="a">${esc(p.receiver.address)}, ${esc(PC.areaName(p.to))}</div><div class="a mono">${esc(PC.phoneFmt(p.receiver.phone))}</div></div>
      <div class="blk"><div class="k">From</div><div class="a"><b>${esc(p.sender.name)}</b> · ${esc(PC.areaName(p.from))} · ${esc(PC.phoneFmt(p.sender.phone))}</div></div>
      <div class="bar">${PC.barcodeSvg(p.waybill, { height: 70, width: 2.2 })}<div class="mono" style="font-size:13px;font-weight:600;letter-spacing:.12em;margin-top:1mm">${p.waybill}</div></div>
      <div class="ft"><div>${p.cod.amount ? `<div class="cod">COD ${PC.kes(p.cod.amount)}</div>` : '<div class="mono" style="font-size:10px">PREPAID' + (p.payment === 'account' ? ' · ACCOUNT' : '') + '</div>'}${p.fragile ? '<div class="mono" style="font-size:11px;margin-top:1mm;font-weight:600">FRAGILE · HANDLE WITH CARE</div>' : ''}<div style="margin-top:1mm">Contents: ${esc(p.contents || '—')}</div></div><div class="qr">${PC.qrSvg(PC.trackUrl(p.waybill), 2)}</div></div>
    </div>`;
  };
  PC.waybillHtml = function (p) {
    const t = D().tenant; const svc = D().rates.services[p.service];
    const copy = (name) => `<div class="waybill"><div class="row" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3mm"><span class="copy-tag">${name}</span><span class="mono" style="font-size:10px">${PC.fmtDT(p.createdAt)}</span></div>
      <div class="grid"><div class="box"><div class="k">Sender</div><b>${esc(p.sender.name)}</b><br>${esc(p.sender.address)}, ${esc(PC.areaName(p.from))}<br><span class="mono">${esc(PC.phoneFmt(p.sender.phone))}</span></div>
      <div class="box"><div class="k">Receiver</div><b>${esc(p.receiver.name)}</b><br>${esc(p.receiver.address)}, ${esc(PC.areaName(p.to))}<br><span class="mono">${esc(PC.phoneFmt(p.receiver.phone))}</span></div>
      <div style="text-align:center">${PC.barcodeSvg(p.waybill, { height: 44, width: 1.6 })}<div class="mono" style="font-weight:600;letter-spacing:.1em;margin-top:1mm">${p.waybill}</div></div></div>
      <table><tr><th>Service</th><th>Contents</th><th class="r">Weight</th><th class="r">Chargeable</th><th class="r">Declared value</th><th class="r">COD</th><th class="r">Charge (incl. VAT)</th></tr>
      <tr><td>${esc(svc.name)}</td><td>${esc(p.contents || '—')}${p.fragile ? ' · Fragile' : ''}</td><td class="r">${p.weightKg} kg</td><td class="r">${p.price.chargeableKg} kg</td><td class="r">${p.declaredValue ? PC.kes(p.declaredValue) : '—'}</td><td class="r">${p.cod.amount ? PC.kes(p.cod.amount) : '—'}</td><td class="r"><b>${PC.kes(p.price.total)}</b>${p.payment === 'account' ? '<br><span style="font-size:9px">On account</span>' : ''}</td></tr></table>
      <div class="two" style="grid-template-columns:1fr 1fr 1fr"><div><div class="k mono" style="font-size:8.5px">Received by (print)</div><div class="sig-img"></div></div><div><div class="k mono" style="font-size:8.5px">Signature</div><div class="sig-img"></div></div><div><div class="k mono" style="font-size:8.5px">Date &amp; time</div><div class="sig-img"></div></div></div></div>`;
    return `<div class="a4"><div class="hd"><div><div class="co">${esc(t.name)}</div><div>${esc(D().branches.find((b) => b.id === PC.areaHub(p.from)).address)} · ${esc(PC.phoneFmt(t.phone))} · ${esc(t.email)}<br>KRA PIN ${esc(t.kra)}</div></div><div class="meta"><h1>Consignment note</h1><div class="mono">${p.waybill}</div><div>Track: kasi.co.ke/t/${p.waybill}</div></div></div>
      ${copy('Sender copy')}${copy('Proof-of-delivery copy')}
      <div class="foot">Carriage is subject to ${esc(t.name)} terms of carriage. Liability for uninsured parcels is limited to KES 5,000. Generated by Pentarch Courier · by Pentarch Systems.</div></div>`;
  };
  PC.printLabels = (ps) => PC.print(`<div class="labels">${ps.map(PC.labelHtml).join('')}</div>`, 'Labels');
  PC.printWaybill = (p) => PC.print(PC.waybillHtml(p), 'Waybill ' + p.waybill);

  PC.invoiceHtml = function (inv) {
    const t = D().tenant; const a = D().accounts.find((x) => x.id === inv.accountId) || {};
    const [y, m] = inv.period.split('-').map(Number);
    return `<div class="a4"><div class="hd"><div><div class="co">${esc(t.name)}</div><div>Enterprise Rd, Industrial Area, Nairobi<br>${esc(PC.phoneFmt(t.phone))} · ${esc(t.email)}<br>KRA PIN ${esc(t.kra)}</div></div>
      <div class="meta"><h1>Tax invoice</h1><div class="mono">${esc(inv.no)}</div><div>Period: ${PC.MONTHS[m - 1]} ${y}</div><div>Issued: ${PC.fmtDate(inv.issuedAt || inv.createdAt)}</div><div>Due: ${PC.fmtDate((inv.issuedAt || inv.createdAt) + (a.terms || 30) * 864e5)}</div></div></div>
      <div class="two"><div class="box"><div class="k">Bill to</div><b>${esc(a.name)}</b><br>Attn: ${esc(a.contact)}<br>${esc(a.street)}, ${esc(PC.areaName(a.area))}<br>KRA PIN ${esc(a.kra)}</div><div class="box"><div class="k">Pay by</div>M-Pesa Paybill <b>${esc(t.paybill)}</b>, account <b>${esc(inv.no)}</b><br>or bank transfer quoting ${esc(inv.no)}<br><span class="demo">eTIMS demo</span> ${esc(inv.etims)}</div></div>
      <table><thead><tr><th>#</th><th>Date</th><th>Waybill</th><th>Destination</th><th>Service</th><th class="r">Amount (excl. VAT)</th></tr></thead><tbody>
      ${inv.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${PC.fmtDate(l.date)}</td><td class="mono">${l.waybill}</td><td>${esc(l.to)}</td><td>${esc(l.service)}</td><td class="r">${PC.num(l.amount)}</td></tr>`).join('')}
      <tr class="tot"><td colspan="5" class="r">Subtotal</td><td class="r">${PC.kes(inv.subtotal)}</td></tr><tr class="tot"><td colspan="5" class="r">VAT 16%</td><td class="r">${PC.kes(inv.vat)}</td></tr><tr class="tot big"><td colspan="5" class="r">Total due</td><td class="r">${PC.kes(inv.total)}</td></tr></tbody></table>
      <div class="foot">${inv.lines.length} deliveries. Account discount of ${a.discountPct || 0}% already applied per line. Queries within 7 days to accounts@kasicouriers.co.ke. Generated by Pentarch Courier · by Pentarch Systems. eTIMS submission is simulated in this demo.</div></div>`;
  };

  /* ---------- Excel: operations workbook with live formulas ---------- */
  PC.exportOpsWorkbook = async function (from, to, label) {
    const d = D(); const ps = d.parcels.filter((p) => p.createdAt >= from && p.createdAt < to);
    const svcName = (k) => d.rates.services[k].name;
    const parcelCols = [
      { header: 'Waybill', key: 'wb', width: 17 }, { header: 'Booked', key: 'booked', width: 18, date: true }, { header: 'Account ID', key: 'acc', width: 11 }, { header: 'Account name', key: 'accName', width: 22 },
      { header: 'From', key: 'from', width: 13 }, { header: 'To', key: 'to', width: 13 }, { header: 'Service', key: 'svc', width: 12 }, { header: 'Status', key: 'status', width: 13 },
      { header: 'Weight kg', key: 'kg', width: 10, fmt: '0.0' }, { header: 'Freight', key: 'freight', width: 11, fmt: '#,##0' }, { header: 'Surcharges', key: 'sur', width: 11, fmt: '#,##0' }, { header: 'Discount', key: 'disc', width: 10, fmt: '#,##0' },
      { header: 'Net (excl. VAT)', key: 'net', width: 13, fmt: '#,##0' }, { header: 'VAT 16%', key: 'vat', width: 11, fmt: '#,##0' }, { header: 'Gross', key: 'gross', width: 12, fmt: '#,##0' },
      { header: 'COD amount', key: 'cod', width: 12, fmt: '#,##0' }, { header: 'COD method', key: 'codm', width: 11 }, { header: 'Due by', key: 'due', width: 18, date: true }, { header: 'Delivered', key: 'del', width: 18, date: true },
      { header: 'On time', key: 'ontime', width: 9 }, { header: 'Hours to deliver', key: 'hrs', width: 12, fmt: '0.0' }, { header: 'Delivery rider', key: 'rider', width: 9 },
    ];
    const L = (k) => PC.colOf(parcelCols, k);
    const rows = ps.map((p) => {
      const g = (keys) => p.price.lines.filter((l) => keys.includes(l.key)).reduce((s, l) => s + l.amount, 0);
      return { wb: p.waybill, booked: p.createdAt, acc: p.accountId || 'WALK-IN', accName: '', from: PC.areaName(p.from), to: PC.areaName(p.to), svc: svcName(p.service), status: PC.STAGE_LABEL[p.status], kg: p.weightKg, freight: g(['base', 'distance', 'weight', 'service']), sur: g(['fuel', 'fragile', 'insurance', 'cod']), disc: -g(['discount']), cod: p.cod.amount || 0, codm: p.cod.method || '', due: p.dueAt, del: p.deliveredAt || null, rider: p.deliveryRiderId || '' };
    });
    const accCols = [{ header: 'Account ID', key: 'id', width: 11 }, { header: 'Name', key: 'name', width: 24 }, { header: 'Discount %', key: 'disc', width: 10, fmt: '0' }, { header: 'Parcels', key: 'n', width: 9 }, { header: 'Delivered', key: 'del', width: 10 }, { header: 'Net billed', key: 'net', width: 13, fmt: '#,##0' }, { header: 'Gross incl. VAT', key: 'gross', width: 14, fmt: '#,##0' }, { header: 'COD handled', key: 'cod', width: 13, fmt: '#,##0' }, { header: 'Share of revenue', key: 'share', width: 13, fmt: '0.0%' }];
    const riderCols = [{ header: 'Rider ID', key: 'id', width: 9 }, { header: 'Name', key: 'name', width: 20 }, { header: 'Vehicle', key: 'mode', width: 9 }, { header: 'Branch', key: 'branch', width: 20 }, { header: 'Deliveries', key: 'n', width: 11 }, { header: 'On time', key: 'ot', width: 9 }, { header: 'On-time %', key: 'otp', width: 10, fmt: '0.0%' }, { header: 'Cash COD collected', key: 'cash', width: 16, fmt: '#,##0' }, { header: 'Remitted', key: 'rem', width: 12, fmt: '#,##0' }, { header: 'Outstanding', key: 'out', width: 12, fmt: '#,##0' }];
    const PS = "'Parcels'";
    const last = rows.length + 4;
    await PC.xlsx(`kasi-couriers-operations-${label}.xlsx`, [
      {
        name: 'Parcels', title: `Parcels booked · ${label}`, columns: parcelCols, rows,
        formulas: {
          accName: (r) => `=IFERROR(VLOOKUP(${L('acc')}${r},'Accounts'!$A$5:$B$${4 + d.accounts.length},2,FALSE),"Walk-in")`,
          net: (r) => `=${L('freight')}${r}+${L('sur')}${r}-${L('disc')}${r}`, vat: (r) => `=ROUND(${L('net')}${r}*16%,0)`, gross: (r) => `=${L('net')}${r}+${L('vat')}${r}`,
          ontime: (r) => `=IF(${L('del')}${r}="","",IF(${L('del')}${r}<=${L('due')}${r},"Yes","No"))`, hrs: (r) => `=IF(${L('del')}${r}="","",(${L('del')}${r}-${L('booked')}${r})*24)`,
        },
        totals: { kg: 'SUM', freight: 'SUM', sur: 'SUM', disc: 'SUM', net: 'SUM', vat: 'SUM', gross: 'SUM', cod: 'SUM', hrs: 'AVERAGE' },
      },
      {
        name: 'Accounts', title: 'Business accounts', columns: accCols, rows: d.accounts.map((a) => ({ id: a.id, name: a.name, disc: a.discountPct })),
        formulas: {
          n: (r) => `=COUNTIFS(${PS}!$${L('acc')}$5:$${L('acc')}$${last},A${r})`, del: (r) => `=COUNTIFS(${PS}!$${L('acc')}$5:$${L('acc')}$${last},A${r},${PS}!$${L('status')}$5:$${L('status')}$${last},"Delivered")`,
          net: (r) => `=SUMIFS(${PS}!$${L('net')}$5:$${L('net')}$${last},${PS}!$${L('acc')}$5:$${L('acc')}$${last},A${r})`, gross: (r) => `=SUMIFS(${PS}!$${L('gross')}$5:$${L('gross')}$${last},${PS}!$${L('acc')}$5:$${L('acc')}$${last},A${r})`,
          cod: (r) => `=SUMIFS(${PS}!$${L('cod')}$5:$${L('cod')}$${last},${PS}!$${L('acc')}$5:$${L('acc')}$${last},A${r})`, share: (r) => `=IFERROR(F${r}/SUM(${PS}!$${L('net')}$5:$${L('net')}$${last}),0)`,
        },
        totals: { n: 'SUM', del: 'SUM', net: 'SUM', gross: 'SUM', cod: 'SUM', share: 'SUM' },
      },
      {
        name: 'Riders', title: 'Rider performance and cash COD', columns: riderCols,
        rows: d.riders.map((r) => ({ id: r.id, name: r.name, mode: r.mode === 'bike' ? 'Motorbike' : 'Van', branch: PC.nodeName(r.branchId), cash: d.parcels.filter((p) => p.cod.riderId === r.id && p.cod.method === 'Cash' && p.cod.at >= from && p.cod.at < to).reduce((s, p) => s + p.cod.amount, 0), rem: d.parcels.filter((p) => p.cod.riderId === r.id && p.cod.method === 'Cash' && p.cod.remitted && p.cod.at >= from && p.cod.at < to).reduce((s, p) => s + p.cod.amount, 0) })),
        formulas: { n: (r) => `=COUNTIFS(${PS}!$${L('rider')}$5:$${L('rider')}$${last},A${r},${PS}!$${L('status')}$5:$${L('status')}$${last},"Delivered")`, ot: (r) => `=COUNTIFS(${PS}!$${L('rider')}$5:$${L('rider')}$${last},A${r},${PS}!$${L('ontime')}$5:$${L('ontime')}$${last},"Yes")`, otp: (r) => `=IF(E${r}=0,0,F${r}/E${r})`, out: (r) => `=H${r}-I${r}` },
        totals: { n: 'SUM', ot: 'SUM', cash: 'SUM', rem: 'SUM', out: 'SUM', otp: '=IF(E{r2}=0,0,SUM(F{r1}:F{r2})/SUM(E{r1}:E{r2}))'.replace('E{r2}=0', 'SUM(E{r1}:E{r2})=0') },
      },
      {
        name: 'Rates', title: 'Rate card (zone matrix, KES excl. VAT)', columns: [{ header: 'From \\ To', key: 'z', width: 12 }].concat(d.rates.zones.map((z) => ({ header: z, key: z, width: 10, fmt: '#,##0' }))),
        rows: d.rates.zones.map((z) => Object.assign({ z }, d.rates.matrix[z])),
        extra: (ws, i) => { const r0 = i.last + 3; const items = [['Included km', d.rates.includedKm], ['Per extra km', d.rates.perKm], ['Included kg', d.rates.includedKg], ['Per extra kg', d.rates.perKg], ['Fuel surcharge %', d.rates.fuelPct], ['Insurance %', d.rates.insurancePct], ['COD fee %', d.rates.codPct], ['VAT %', d.rates.vatPct]]; items.forEach(([k, v], j) => { ws.getCell(`A${r0 + j}`).value = k; ws.getCell(`B${r0 + j}`).value = v; }); const q = r0 + items.length + 1; ws.getCell(`A${q}`).value = 'Sample quote: West → East, 12 km, 4 kg (Same day)'; ws.getCell(`A${q}`).font = { bold: true }; ws.getCell(`A${q + 1}`).value = 'Freight'; ws.getCell(`B${q + 1}`).value = { formula: `D6+MAX(0,12-B${r0})*B${r0 + 1}+MAX(0,4-B${r0 + 2})*B${r0 + 3}` }; ws.getCell(`A${q + 2}`).value = 'Fuel'; ws.getCell(`B${q + 2}`).value = { formula: `ROUND(B${q + 1}*B${r0 + 4}/100,0)` }; ws.getCell(`A${q + 3}`).value = 'VAT'; ws.getCell(`B${q + 3}`).value = { formula: `ROUND((B${q + 1}+B${q + 2})*B${r0 + 7}/100,0)` }; ws.getCell(`A${q + 4}`).value = 'Total'; ws.getCell(`B${q + 4}`).value = { formula: `SUM(B${q + 1}:B${q + 3})` }; ws.getCell(`A${q + 4}`).font = { bold: true }; },
      },
    ], { company: d.tenant.name + ' (sample data)' });
  };
  PC.exportCodWorkbook = async function () {
    const d = D(); const ps = d.parcels.filter((p) => p.cod.amount);
    const cols = [{ header: 'Waybill', key: 'wb', width: 17 }, { header: 'Merchant', key: 'm', width: 22 }, { header: 'Delivered', key: 't', width: 18, date: true }, { header: 'Rider', key: 'r', width: 18 }, { header: 'Method', key: 'meth', width: 10 }, { header: 'M-Pesa ref', key: 'ref', width: 14 }, { header: 'COD amount', key: 'amt', width: 12, fmt: '#,##0' }, { header: 'Collected', key: 'col', width: 12, fmt: '#,##0' }, { header: 'Remitted', key: 'rem', width: 12, fmt: '#,##0' }, { header: 'Held by rider', key: 'held', width: 13, fmt: '#,##0' }, { header: 'Paid to merchant', key: 'paid', width: 15, fmt: '#,##0' }, { header: 'Owed to merchant', key: 'owed', width: 15, fmt: '#,##0' }];
    await PC.xlsx('kasi-couriers-cod-reconciliation.xlsx', [{
      name: 'COD', title: 'Cash-on-delivery reconciliation', columns: cols,
      rows: ps.map((p) => ({ wb: p.waybill, m: (d.accounts.find((a) => a.id === p.accountId) || { name: p.sender.name }).name, t: p.cod.at || null, r: p.cod.riderId ? PC.rider(p.cod.riderId).name : '', meth: p.cod.method || 'Pending', ref: p.cod.ref || '', amt: p.cod.amount, col: p.cod.collected ? p.cod.amount : 0, rem: p.cod.remitted ? p.cod.amount : 0, paid: p.cod.paidOut ? p.cod.amount : 0 })),
      formulas: { held: (r) => `=H${r}-I${r}`, owed: (r) => `=I${r}-K${r}` },
      totals: { amt: 'SUM', col: 'SUM', rem: 'SUM', held: 'SUM', paid: 'SUM', owed: 'SUM' },
    }], { company: d.tenant.name + ' (sample data)' });
  };
})();
