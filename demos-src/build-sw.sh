#!/bin/sh
# Regenerates the app-shell file list in demos/<slug>/sw.js. Usage: sh demos-src/build-sw.sh logistics|maintenance
SLUG=${1:-maintenance}
cd "$(dirname "$0")/../demos/$SLUG" || exit 1
FILES=$(find index.html manifest.webmanifest css js fonts img vendor -type f 2>/dev/null | sort | sed 's/.*/"&"/' | paste -sd, -)
python3 - "$FILES" <<'PY'
import re, sys
s = open('sw.js').read()
s = re.sub(r"const SHELL = \[.*?\];", "const SHELL = ['./', " + sys.argv[1] + "];", s, flags=re.S)
open('sw.js', 'w').write(s)
PY
echo "$SLUG/sw.js shell updated"
