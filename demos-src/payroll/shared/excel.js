// Excel export with live formulas. ExcelJS is bundled locally in ./vendor and loaded on first use.
import { downloadBlob, toast } from './ui.js';

let loading = null;
export function loadExcel() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/exceljs.min.js'; s.onload = () => res(window.ExcelJS); s.onerror = () => rej(new Error('Could not load the Excel library')); document.head.appendChild(s); });
  return loading;
}
export const colL = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

const FMT = { money: '#,##0.00;[Red](#,##0.00);"–"', int: '#,##0', pct: '0.0%', date: 'dd mmm yyyy', qty: '#,##0.00' };

/* sheets: [{ name, title, subtitle, columns:[{header, width, fmt, sum}], rows:[[...]], total:'Total', after:[[...]] }]
   A cell may be a value or {f:'formula'} where {r} = this row, {first}/{last} = first/last data row, {tot} = total row. */
export async function exportXlsx(filename, sheets, meta = {}) {
  try {
    const ExcelJS = await loadExcel();
    const wb = new ExcelJS.Workbook();
    wb.creator = meta.creator || 'Pentarch Systems'; wb.created = new Date();
    for (const sh of sheets) {
      const ws = wb.addWorksheet(sh.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: sh.title ? 4 : 1 }] });
      let r = 1;
      if (sh.title) {
        ws.getCell(r, 1).value = sh.title; ws.getCell(r, 1).font = { bold: true, size: 14 }; r++;
        ws.getCell(r, 1).value = sh.subtitle || ''; ws.getCell(r, 1).font = { color: { argb: 'FF5B6670' }, size: 10 }; r += 2;
      }
      const head = r;
      sh.columns.forEach((c, i) => { const cell = ws.getCell(r, i + 1); cell.value = c.header; cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: meta.headColor || 'FF1F3A34' } }; cell.alignment = { vertical: 'middle', horizontal: c.fmt && c.fmt !== 'text' && c.fmt !== 'date' ? 'right' : 'left', wrapText: true }; ws.getColumn(i + 1).width = c.width || 16; });
      ws.getRow(r).height = 22; r++;
      const first = r, last = r + sh.rows.length - 1, tot = sh.total ? last + 1 : null; const aStart = (tot || last) + 2;
      const put = (row, vals, bold) => vals.forEach((v, i) => {
        const cell = ws.getCell(row, i + 1);
        if (v && typeof v === 'object' && 'f' in v) cell.value = { formula: v.f.replaceAll('{r}', row).replaceAll('{first}', first).replaceAll('{last}', last).replaceAll('{tot}', tot).replaceAll('{a1}', aStart + 1).replaceAll('{a2}', aStart + 2).replaceAll('{a}', aStart) };
        else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && sh.columns[i]?.fmt === 'date') cell.value = new Date(v + 'T00:00:00Z');
        else cell.value = v ?? null;
        const f = (v && v.fmt) || sh.columns[i]?.fmt; if (FMT[f]) cell.numFmt = FMT[f];
        if (bold || (v && v.bold)) cell.font = { bold: true };
      });
      sh.rows.forEach((vals, j) => put(first + j, vals));
      if (sh.total) {
        const vals = sh.columns.map((c, i) => (i === 0 ? sh.total : c.sum && sh.rows.length ? { f: `SUM(${colL(i)}${first}:${colL(i)}${last})` } : null));
        put(tot, vals, true);
        sh.columns.forEach((c, i) => { ws.getCell(tot, i + 1).border = { top: { style: 'thin' }, bottom: { style: 'double' } }; });
      }
      let ar = (tot || last) + 2;
      for (const vals of sh.after || []) { put(ar, vals, vals.bold); ar++; }
      ws.autoFilter = { from: { row: head, column: 1 }, to: { row: head, column: sh.columns.length } };
      if (sh.extra) sh.extra(ws, { first, last, tot, colL });
    }
    const buf = await wb.xlsx.writeBuffer();
    downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
    toast(`Exported ${filename}`);
  } catch (e) { console.error(e); toast(e.message, 'err'); }
}
