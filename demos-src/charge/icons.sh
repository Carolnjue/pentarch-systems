#!/bin/sh
# Rebuilds demos/charge/js/icons.js with every Lucide icon the app uses.
cd "$(dirname "$0")/../.." || exit 1
NAMES=$( (grep -ohE "icon\('[a-z0-9-]+'" demos/charge/js/*.js | sed -E "s/icon\('//;s/'//"; grep -ohE "#i-[a-z0-9-]+" demos/charge/index.html demos/charge/js/*.js | sed 's/#i-//'; grep -ohE "\['[a-z]+', '[a-z0-9-]+', '" demos/charge/js/app.js | sed -E "s/.*, '([a-z0-9-]+)', '/\1/"; echo "zap battery-full plug-zap inbox circle-alert circle-check x chevron-left chevron-right arrow-up arrow-down sun moon file-spreadsheet download search") | tr " " "\n" | grep -v "^$" | sort -u | tr "\n" " ")
node demos-src/charge/build-icons.mjs demos-src/erp/node_modules/lucide-static/icons demos/charge/js/icons.js $NAMES
