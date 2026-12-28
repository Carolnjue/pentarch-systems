#!/bin/sh
# Builds Pentarch SACCO into demos/sacco (plain ES2020, no bundler). Run from anywhere.
set -e
SRC=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$SRC/../.." && pwd); OUT="$ROOT/demos/sacco"
node "$SRC/tools/icons.mjs" "$SRC"
mkdir -p "$OUT/core/fonts" "$OUT/core/vendor" "$OUT/shots"
cp "$SRC/core/core.css" "$SRC/core/kit.js" "$SRC/core/icons.js" "$OUT/core/"
cp "$SRC"/core/fonts/*.woff2 "$OUT/core/fonts/"; cp "$SRC/core/vendor/exceljs.min.js" "$OUT/core/vendor/"
cp "$SRC/index.html" "$SRC/app.css" "$SRC/engine.js" "$SRC/seed.js" "$SRC/app.js" "$OUT/"
[ -f "$SRC/product.json" ] && cp "$SRC/product.json" "$OUT/"
echo "built sacco -> $OUT"
