// Loads the browser kit, logic and seed data into node with a minimal DOM stub, so the seeds can be checked too.
const fs = require('fs'), path = require('path');
module.exports = (dir, files) => {
  const g = globalThis; const noop = () => {};
  g.window = g; g.document = { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ getContext: () => null }), documentElement: { dataset: {}, classList: { toggle: noop } } };
  g.localStorage = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
  g.addEventListener = noop; g.innerWidth = 1440;
  for (const f of ['core/kit.js', ...files]) (0, eval)(fs.readFileSync(path.join(dir, f), 'utf8'));
  return g;
};
