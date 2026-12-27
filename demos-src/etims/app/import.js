// Import invoices from CSV or Excel exports (QuickBooks, Sage, Excel or an in-house system).
import { html, Icon, useState, PageHead, DataTable, Field, Select, toast, tryAct, go, downloadBlob, num, useStore } from '../shared/ui.js';
import { loadExcel } from '../shared/excel.js';
import { sampleCsv } from '../core/seed.js';
import { S, cl, fdt, Note, E, op } from './common.js';

async function readFile(file) {
  if (/\.xlsx$/i.test(file.name)) {
    const ExcelJS = await loadExcel(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0]; const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => { const v = row.values.slice(1).map((c) => (c && typeof c === 'object' ? (c instanceof Date ? c.toISOString().slice(0, 10) : c.result ?? c.text ?? '') : c ?? '')); rows.push(v); });
    return rows;
  }
  if (/\.xls$/i.test(file.name)) throw new Error('Old .xls files cannot be read. Save the sheet as .xlsx or CSV and upload again.');
  return E.parseCSV(await file.text());
}

export function Import() {
  useStore(S.store);
  const c = cl();
  const [step, setStep] = useState(1); const [file, setFile] = useState(null); const [rows, setRows] = useState(null); const [map, setMap] = useState({}); const [over, setOver] = useState(false); const [busy, setBusy] = useState(false); const [incl, setIncl] = useState(false);
  const items = op.mine(S.store, 'items');
  const findItem = (t) => { const x = t.trim().toLowerCase(); return items.find((i) => i.code.toLowerCase() === x) || items.find((i) => i.name.toLowerCase() === x) || null; };
  const take = (name, data) => { if (!data.length || data.length < 2) throw new Error('The file has no data rows.'); setFile({ name, source: E.detectSource(data[0]) }); setRows(data); const mp = E.guessMap(data[0]); setMap(mp); setIncl(E.priceInclusive(data[0], mp)); setStep(2); };
  const onFile = async (f) => { if (!f) return; setBusy(true); try { take(f.name, await readFile(f)); } catch (e) { toast(e.message, 'err'); } setBusy(false); };
  const sample = () => tryAct(() => take('quickbooks-invoices-24-dec.csv', E.parseCSV(sampleCsv(items))));
  const dlSample = () => downloadBlob(new Blob(['\ufeff' + sampleCsv(items)], { type: 'text/csv' }), 'sample-quickbooks-invoices.csv');
  const head = rows ? rows[0] : []; const body = rows ? rows.slice(1) : [];
  const built = rows && step >= 3 ? E.buildImport(body, map, findItem, { inclusive: incl }) : null;
  // invoice-level checks (same rules as sending), on top of the row checks
  const invChecks = built ? built.invoices.map((g) => { const dup = S.store.find('invoices', (x) => x.clientId === c.id && x.type === 'S' && x.number === g.number); const issues = op.checks(S.store, { ...g, clientId: c.id, type: 'S', b2b: !!g.buyerPin }); if (dup) issues.unshift({ level: 'error', msg: `${g.number} is already in this company's invoices (${dup.status}).` }); return { g, issues, ok: g.ok && !issues.some((x) => x.level === 'error') }; }) : [];
  const good = invChecks.filter((x) => x.ok);
  const commit = (sendNow) => tryAct(() => {
    const res = op.commitImport(S.store, c.id, { invoices: good.map((x) => x.g), report: built.report }, { file: file.name, source: file.source });
    if (sendNow) { const r = op.sendMany(S.store, res.created); toast(`${res.created.length} invoices queued and sent: ${r.signed || 0} signed${r.retrying ? `, ${r.retrying} retrying` : ''}`); } else toast(`${res.created.length} invoices queued`);
    setStep(1); setRows(null); go(sendNow ? 'invoices' : 'queue');
  });
  const history = op.mine(S.store, 'imports').sort((a, b) => (a.at < b.at ? 1 : -1));
  const missingReq = [...E.FIELDS.filter((f) => f.req && map[f.k] == null), ...(map.price == null && map.amount == null ? [{ label: 'Unit price or line amount' }] : [])];
  return html`<${PageHead} title="Import invoices"><p class="page-sub">Bring in invoices from QuickBooks, Sage, Excel or your own system. Every row is checked against the item register, KRA PIN rules and tax codes before anything is queued; nothing is sent until you choose.</p><//>
    <ol class="steps">${['Choose file', 'Match columns', 'Check rows', 'Queue'].map((l, i) => html`<li class=${step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}><b>${step > i + 1 ? '✓' : i + 1}</b>${l}</li>`)}</ol>
    ${step === 1 && html`<div class="stack"><label class=${'drop' + (over ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}>
        <${Icon} n="i-file-spreadsheet" size=${34} /><b>${busy ? 'Reading the file…' : 'Drop a CSV or Excel (.xlsx) file here'}</b><span class="muted small">One row per invoice line. Lines with the same invoice number become one invoice.</span>
        <span class="btn primary">Choose file</span><input type="file" accept=".csv,.xlsx,.xls,text/csv" style="position:absolute;width:1px;height:1px;opacity:0" onChange=${(e) => onFile(e.target.files[0])} /></label>
      <div class="row"><button class="btn" onClick=${sample}><${Icon} n="i-sparkles" /> Use the sample QuickBooks export</button><button class="btn ghost" onClick=${dlSample}><${Icon} n="i-download" /> Download the sample CSV</button></div>
      <div class="panel"><div class="panel-h"><h2>Recent imports</h2></div>${history.length ? html`<${DataTable} rows=${history} columns=${[{ k: 'at', label: 'When', m: 'title', render: (r) => fdt(r.at) }, { k: 'file', label: 'File', m: 'sub' }, { k: 'source', label: 'Source', m: 'meta' }, { k: 'rows', label: 'Rows', align: 'r' }, { k: 'invoices', label: 'Invoices queued', align: 'r', m: 'right' }, { k: 'errors', label: 'Rows with errors', align: 'r' }, { k: 'by', label: 'By', m: 'meta' }]} />` : html`<div class="empty sm"><p>No imports yet for ${c.name}.</p></div>`}</div></div>`}
    ${step === 2 && html`<div class="panel"><div class="panel-h"><div><h2>${file.name}</h2><span class="muted small">Looks like a ${file.source} export · ${body.length} rows</span></div><div class="row"><button class="btn ghost" onClick=${() => { setStep(1); setRows(null); }}>Start again</button><button class="btn primary" disabled=${missingReq.length > 0} onClick=${() => setStep(3)}>Check rows <${Icon} n="i-arrow-right" /></button></div></div>
      <div class="panel-b"><p class="muted small">We matched the columns we recognised. Change any that are wrong.</p><div class="mapgrid">${E.FIELDS.map((f) => html`<${Field} label=${f.label} req=${f.req}><${Select} value=${map[f.k] ?? ''} onChange=${(x) => setMap({ ...map, [f.k]: x === '' ? undefined : +x })} placeholder="Not in this file" options=${head.map((h, i) => ({ value: i, label: `${h || 'Column ' + (i + 1)} · e.g. ${String(body[0]?.[i] ?? '').slice(0, 24)}` }))} /><//>`)}</div>
      <label class="check" style="margin-top:10px"><input type="checkbox" checked=${incl} onChange=${(e) => setIncl(e.target.checked)} /> Prices in this file include VAT (as KRA's portal takes them): work out the price before VAT from each line's tax type</label>
      ${missingReq.length > 0 && html`<p class="form-err"><${Icon} n="i-circle-alert" /> Match these before continuing: ${missingReq.map((f) => f.label).join(', ')}</p>`}</div></div>`}
    ${step >= 3 && built && html`<div class="stack">
      <div class="stats"><div class="stat"><span class="st-l">Rows read</span><span class="st-v">${built.report.length}</span></div><div class="stat"><span class="st-l">Invoices found</span><span class="st-v">${built.invoices.length}</span></div><div class="stat ok"><span class="st-l">Ready to queue</span><span class="st-v">${good.length}</span></div><div class="stat err"><span class="st-l">Need fixing</span><span class="st-v">${invChecks.length - good.length}</span><span class="st-s">left out of this import</span></div></div>
      <div class="panel"><div class="panel-h"><h2>Invoices in this file</h2><div class="row"><button class="btn ghost" onClick=${() => setStep(2)}>Back</button><button class="btn" disabled=${!good.length} onClick=${() => commit(false)}>Queue ${good.length}</button><button class="btn primary" disabled=${!good.length || !op.can(S.store, 'send')} onClick=${() => commit(true)}><${Icon} n="i-send" /> Queue and send ${good.length}</button></div></div>
        <${DataTable} rows=${invChecks.map((x, i) => ({ ...x, id: i }))} rowClass=${(r) => (r.ok ? (r.issues.length ? 'rowwarn' : '') : 'rowerr')} columns=${[
          { k: 'n', label: 'Invoice no.', m: 'title', render: (r) => html`<b>${r.g.number}</b>` }, { k: 'd', label: 'Date', m: 'meta', render: (r) => r.g.date },
          { k: 'b', label: 'Buyer', m: 'sub', render: (r) => html`${r.g.buyerName}${r.g.buyerPin ? html` <span class="code">${r.g.buyerPin}</span>` : ''}` }, { k: 'l', label: 'Lines', align: 'r', render: (r) => r.g.lines.length },
          { k: 't', label: 'Total', align: 'r', render: (r) => num(E.docTotals(r.g.lines).total) },
          { k: 'i', label: 'Result', m: 'sub', render: (r) => { const rowIss = built.report.filter((x) => r.g.rows.includes(x.row)).flatMap((x) => x.issues.map((y) => ({ ...y, msg: `Row ${x.row}: ${y.msg}` }))); const all = [...rowIss, ...r.issues.filter((y) => !rowIss.some((z) => z.msg.endsWith(y.msg)))]; return all.length ? html`<ul class="issues">${all.map((y) => html`<li class=${y.level === 'info' ? 'warn' : y.level}>${y.msg}</li>`)}</ul>` : html`<span class="st signed">Ready</span>`; } }]} /></div>
      <${Note} icon="i-info">Rows with errors are left out; the rest are queued. Fix the source (register the item, correct the PIN) and import the same file again: invoice numbers already here are skipped, never duplicated.</${Note}></div>`}`;
}
