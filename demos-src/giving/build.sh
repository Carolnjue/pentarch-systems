#!/bin/sh
# Builds demos/<slug> from demos-src/<slug>. Usage: sh demos-src/<slug>/build.sh
set -e
SRC=$(cd "$(dirname "$0")" && pwd); SLUG=$(basename "$SRC"); OUT="$SRC/../../demos/$SLUG"
mkdir -p "$OUT/core/fonts" "$OUT/core/vendor" "$OUT/shots"
cp "$SRC/core/core.css" "$SRC/core/kit.js" "$SRC/core/icons.js" "$OUT/core/"
cp "$SRC"/core/fonts/*.woff2 "$OUT/core/fonts/"
cp "$SRC"/core/vendor/*.js "$OUT/core/vendor/"
cp "$SRC/index.html" "$SRC"/*.js "$SRC/app.css" "$OUT/"
[ -f "$SRC/product.json" ] && cp "$SRC/product.json" "$OUT/"
echo "built $SLUG -> $OUT"
