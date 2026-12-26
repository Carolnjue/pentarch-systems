// Small shared helpers (pure, Node and browser)
export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const r0 = (n) => Math.round(Number(n) || 0);
export const sum = (arr, f = (x) => x) => r2(arr.reduce((a, x) => a + (Number(f(x)) || 0), 0));
export const by = (k) => (a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0);
export const groupBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
export const uniq = (a) => [...new Set(a)];
export const clone = (o) => JSON.parse(JSON.stringify(o));

// Dates are ISO strings YYYY-MM-DD
export const iso = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
export const addMonths = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(1); x.setMonth(x.getMonth() + n); return iso(x); };
export const monthStart = (d) => d.slice(0, 8) + '01';
export const monthEnd = (d) => addDays(addMonths(monthStart(d), 1), -1);
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
export const ym = (d) => d.slice(0, 7);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export const monthLabel = (ymStr) => `${MONTHS[+ymStr.slice(5, 7) - 1]} ${ymStr.slice(0, 4)}`;

// Seeded RNG so sample data is the same for every visitor
export function rng(seed = 42) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

// Formatting (British English, Kenyan shillings)
const nf2 = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
export const num = (n, dp = 2) => (dp === 0 ? nf0 : nf2).format(Number(n) || 0);
export const money = (n, cur = 'KES', dp = 2) => {
  const v = Number(n) || 0;
  const s = (cur === 'UGX' ? nf0 : dp === 0 ? nf0 : nf2).format(Math.abs(v));
  return `${v < 0 ? '−' : ''}${cur} ${s}`;
};
export const acct = (n) => { const v = r2(n); if (!v) return '–'; return v < 0 ? `(${nf2.format(-v)})` : nf2.format(v); };
export const pct = (n, dp = 1) => `${(Number(n) || 0).toFixed(dp)}%`;
export const fdate = (d) => { if (!d) return ''; const [y, m, dd] = d.slice(0, 10).split('-'); return `${+dd} ${MON[+m - 1]} ${y}`; };
export const fdateShort = (d) => { if (!d) return ''; const [, m, dd] = d.slice(0, 10).split('-'); return `${+dd} ${MON[+m - 1]}`; };
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Kenyan validators
export const isKraPin = (p) => /^[AP]\d{9}[A-Z]$/.test(String(p || '').toUpperCase());
// Public demos show no number that could be a real person's: seeded people get a masked number showing only the last
// three digits. A masked number cannot take an M-Pesa prompt, so payment fields get the obviously fictional 0700 000 form.
export const isMasked = (p) => /\u2022/.test(String(p || ''));
export const maskPhone = (p) => { const s = String(p || '').replace(/\D/g, ''); if (!s || isMasked(p)) return p; return (/^(2541|01)/.test(s) ? '01' : '07') + '\u2022\u2022 \u2022\u2022\u2022 ' + s.slice(-3); };
export const stkPhone = (p) => (isMasked(p) ? '0700 000 ' + String(p).slice(-3) : p);
export const normPhone = (p) => { let s = String(p || '').replace(/\D/g, ''); if (s.startsWith('0')) s = '254' + s.slice(1); if (s.length === 9) s = '254' + s; return s; };
export const fmtPhone = (p) => { const s = normPhone(p); return s.length === 12 ? `+${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6, 9)} ${s.slice(9)}` : p; };
