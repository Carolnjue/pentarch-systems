// Generic list screen: search, filter chips, sortable table, Excel and CSV export.
import { html, Icon, useState, useMemo, PageHead, SearchBox, Chips, DataTable, downloadCSV } from '../shared/ui.js';
import { exportXlsx } from '../shared/excel.js';

export function ListPage({ title, crumbs, rows, columns, search, filters, actions, onRow, xlsx, csvName, empty, children, before, defaultFilter = '', groupBy }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState(defaultFilter);
  const shown = useMemo(() => {
    let r = rows;
    if (f && filters) { const fl = filters.find((x) => x.value === f); if (fl) r = r.filter(fl.fn); }
    if (q && search) { const s = q.toLowerCase(); r = r.filter((x) => search(x).toLowerCase().includes(s)); }
    return r;
  }, [rows, q, f]);
  const chipOpts = filters ? [{ value: '', label: 'All', count: rows.length }, ...filters.map((x) => ({ value: x.value, label: x.label, count: rows.filter(x.fn).length }))] : null;
  const csv = () => {
    const cols = columns.filter((c) => c.csv !== false);
    downloadCSV(`${csvName || title.toLowerCase().replace(/\W+/g, '-')}.csv`, cols.map((c) => c.label), shown.map((r) => cols.map((c) => (c.csvVal ? c.csvVal(r) : c.val ? c.val(r) : r[c.k]))));
  };
  return html`<${PageHead} crumbs=${crumbs} title=${title} actions=${html`${actions}${xlsx && html`<button class="btn" onClick=${() => xlsx(shown)}><${Icon} n="i-file-spreadsheet" /> Excel</button>`}<button class="btn" onClick=${csv}><${Icon} n="i-download" /> CSV</button>`}>
    ${before}
    ${(search || chipOpts) && html`<div class="toolbar">${search && html`<${SearchBox} value=${q} onInput=${setQ} placeholder=${`Search ${title.toLowerCase()}…`} />`}${chipOpts && html`<${Chips} options=${chipOpts} value=${f} onChange=${setF} />`}<span class="grow"></span><span class="muted small">${shown.length} record${shown.length === 1 ? '' : 's'}</span></div>`}
  <//>${children}<${DataTable} rows=${shown} columns=${columns} onRow=${onRow} empty=${empty} />`;
}
export { exportXlsx };
