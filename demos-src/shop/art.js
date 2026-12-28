/* Pentarch Shop — drawn product pictures for the demo catalogue (no stock photos). by Pentarch Systems */
window.SHOPART = (function () {
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const m = (c) => Math.max(0, Math.min(255, Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f))); return '#' + [m(r), m(g), m(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  const pattern = (id, col, kind) => {
    const d = shade(col, -0.25), l = shade(col, 0.35);
    if (kind === 'print') return `<pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${col}"/><circle cx="6" cy="6" r="3.2" fill="${l}" opacity=".55"/><path d="M14 13 l5 5 m0 -5 l-5 5" stroke="${d}" stroke-width="1.6"/></pattern>`;
    if (kind === 'stripe') return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#f3f1ec"/><rect width="4" height="10" fill="${col}"/></pattern>`;
    if (kind === 'rib') return `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="${col}"/><rect width="1.2" height="5" fill="${d}" opacity=".45"/></pattern>`;
    if (kind === 'ankara') return `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${col}"/><circle cx="13" cy="13" r="8" fill="none" stroke="#e8b23a" stroke-width="3"/><circle cx="13" cy="13" r="3" fill="#f3efe6"/><circle cx="0" cy="0" r="4" fill="#c9412c"/><circle cx="26" cy="26" r="4" fill="#c9412c"/></pattern>`;
    return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${col}"/><path d="M0 8 L8 0" stroke="${l}" stroke-width=".6" opacity=".35"/></pattern>`;
  };
  const shapes = {
    dress: 'M120 40 q20 18 40 0 l26 10 l14 40 l-20 8 l-6 -18 l12 70 l34 160 h-180 l34 -160 l12 -70 l-6 18 l-20 -8 l14 -40 z',
    kaftan: 'M118 36 q22 22 44 0 l90 40 l-14 40 l-46 -16 l14 230 h-132 l14 -230 l-46 16 l-14 -40 z',
    set: 'M112 34 q28 18 56 0 l40 16 l-10 38 l-18 -6 v58 h-80 v-58 l-18 6 l-10 -38 z M100 158 h80 l14 160 h-44 l-10 -120 l-10 120 h-44 z',
    trousers: 'M96 40 h88 l16 280 h-50 l-10 -210 l-10 210 h-50 z',
    blazer: 'M106 36 l34 20 l34 -20 l44 22 l10 140 l-22 4 l-8 -90 v130 h-116 v-130 l-8 90 l-22 -4 l10 -140 z',
    shirt: 'M110 36 l30 14 l30 -14 l52 26 l-16 44 l-24 -10 v150 h-84 v-150 l-24 10 l-16 -44 z',
    wrap: 'M70 150 q70 -70 140 0 q-10 50 -70 60 q-60 -10 -70 -60 z M118 120 q22 -40 44 0',
    bag: 'M90 150 h100 q10 0 10 10 v90 q0 10 -10 10 h-100 q-10 0 -10 -10 v-90 q0 -10 10 -10 z M110 150 q30 -110 60 0',
    jar: 'M98 130 h84 v-14 h-84 z M92 136 h96 q8 0 8 10 v110 q0 14 -14 14 h-84 q-14 0 -14 -14 v-110 q0 -10 8 -10 z',
    bottle: 'M128 70 h24 v26 h-24 z M120 96 h40 q14 0 14 16 v140 q0 12 -12 12 h-44 q-12 0 -12 -12 v-140 q0 -16 14 -16 z M134 54 h12 v16 h-12 z',
  };
  const kindOf = (p) => ({ p01: ['dress', 'plain'], p02: ['set', 'plain'], p03: ['kaftan', 'print'], p04: ['dress', 'rib'], p05: ['trousers', 'plain'], p06: ['shirt', 'stripe'], p07: ['blazer', 'ankara'], p08: ['wrap', 'print'], p09: ['bag', 'plain'], p10: ['jar', 'plain'], p11: ['bottle', 'plain'], p12: ['shirt', 'plain'] }[p.id] || ['dress', 'plain']);
  let n = 0;
  // view: 0 front, 1 back (mirrored, darker), 2 fabric close-up, 3 styled flat
  const svg = (p, hex, view = 0, label = '') => {
    const [shape, pat] = kindOf(p); const id = 'pt' + (++n);
    const bg = view === 3 ? '#e9e3d8' : '#f2eee7';
    const body = view === 2
      ? `<rect x="0" y="0" width="280" height="340" fill="url(#${id})" transform="scale(1.6) translate(-40 -50)"/>`
      : `<path d="${shapes[shape]}" fill="url(#${id})" stroke="${shade(hex, -0.35)}" stroke-width="1.5" ${view === 1 ? 'transform="translate(280 0) scale(-1 1)" opacity=".9"' : ''}/>`;
    const label2 = p.beauty && view !== 2 ? `<rect x="104" y="180" width="72" height="44" rx="4" fill="#fffdf8" stroke="#d8d1c3"/><text x="140" y="198" text-anchor="middle" font-size="9" font-family="Onest,sans-serif" fill="#3b3730" font-weight="700">KITAMBAA</text><text x="140" y="212" text-anchor="middle" font-size="7" font-family="Onest,sans-serif" fill="#6b665c">${label}</text>` : '';
    return `<svg viewBox="0 0 280 340" role="img" aria-label="${p.name.replace(/"/g, '')} in ${label || 'colour'}${['', ' — back', ' — fabric close-up', ' — styled'][view]}"><defs>${pattern(id, hex, pat)}</defs><rect width="280" height="340" fill="${bg}"/>${view === 3 ? '<ellipse cx="140" cy="326" rx="96" ry="8" fill="#d6cdbd"/>' : ''}${body}${label2}</svg>`;
  };
  return { svg, shade };
})();
