#!/bin/sh
# Builds the three Pentarch ISP Suite demos (no bundler needed: plain ES2020 + shared core).
# Usage: sh demos-src/isp/build-suite.sh   (run from the pentarch-systems folder)
set -e
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
CORE="$ROOT/demos-src/isp/suite-core"
for slug in hotspot isp contact; do
  SRC="$ROOT/demos-src/$slug"; OUT="$ROOT/demos/$slug"
  [ "$slug" = isp ] && SRC="$ROOT/demos-src/isp/app"
  mkdir -p "$OUT/core/fonts" "$OUT/core/vendor" "$OUT/shots"
  cp "$CORE/core.css" "$CORE/kit.js" "$CORE/icons.js" "$OUT/core/"
  cp "$CORE"/fonts/*.woff2 "$OUT/core/fonts/"
  cp "$CORE/vendor/exceljs.min.js" "$OUT/core/vendor/"
  [ "$slug" = hotspot ] && cp "$CORE/vendor/qrcode.js" "$OUT/core/vendor/"
  [ "$slug" = isp ] && cp "$CORE/vendor/leaflet.js" "$CORE/vendor/leaflet.css" "$OUT/core/vendor/"
  cp "$SRC/index.html" "$SRC"/*.js "$SRC"/*.css "$OUT/"
  # Contact Centre callers are the same Tandaza Fibre subscribers as Pentarch ISP: share the ISP sample world
  [ "$slug" = contact ] && cp "$ROOT/demos-src/isp/app/data.js" "$OUT/world.js"
  [ -f "$SRC/product.json" ] && cp "$SRC/product.json" "$OUT/"
  echo "built $slug -> $OUT"
done
