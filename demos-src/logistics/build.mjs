// Copies the shared engine into the built demo. Run: node demos-src/logistics/build.mjs
import fs from 'node:fs';
const src = new URL('./engine/pentarch-route-engine.js', import.meta.url);
const dst = new URL('../../demos/logistics/js/engine.js', import.meta.url);
fs.copyFileSync(src, dst);
console.log('engine copied →', dst.pathname);
