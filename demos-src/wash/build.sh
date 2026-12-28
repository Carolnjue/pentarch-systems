#!/bin/sh
# Builds this demo into demos/<slug>/ (plain ES2020, no bundler). Run: sh demos-src/<slug>/build.sh
set -e
SRC=$(cd "$(dirname "$0")" && pwd); SLUG=$(basename "$SRC"); ROOT=$(cd "$SRC/../.." && pwd); OUT="$ROOT/demos/$SLUG"
mkdir -p "$OUT/core/fonts" "$OUT/core/vendor" "$OUT/shots"
cp "$SRC/suite-core/core.css" "$SRC/suite-core/kit.js" "$SRC/suite-core/icons.js" "$OUT/core/"
cp "$SRC"/suite-core/fonts/*.woff2 "$OUT/core/fonts/"
cp "$SRC/suite-core/vendor/exceljs.min.js" "$OUT/core/vendor/"
cp "$SRC"/*.html "$SRC"/*.js "$SRC"/*.css "$OUT/"
[ -f "$SRC/product.json" ] && cp "$SRC/product.json" "$OUT/"
echo "built $SLUG -> $OUT"
