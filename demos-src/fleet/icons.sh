#!/bin/sh
# Rebuilds demos/fleet/js/icons.js with every Lucide icon the app uses.
cd "$(dirname "$0")/../.." || exit 1
NAMES=$( (grep -ohE "icon\('[a-z0-9-]+'" demos/fleet/js/*.js | sed -E "s/icon\('//;s/'//"; grep -ohE "#i-[a-z0-9-]+" demos/fleet/index.html demos/fleet/js/*.js | sed 's/#i-//'; grep -ohE "\['[a-z]+', '[a-z0-9-]+', '" demos/fleet/js/app.js | sed -E "s/.*, '([a-z0-9-]+)', '/\1/"; echo "inbox circle-alert circle-check x chevron-left chevron-right arrow-up arrow-down sun moon file-spreadsheet download search") | tr " " "\n" | grep -v "^$" | sort -u | tr "\n" " ")
node demos-src/fleet/build-icons.mjs demos-src/erp/node_modules/lucide-static/icons demos/fleet/js/icons.js $NAMES
