#!/bin/sh
# Regenerates the app-shell list in demos/maintenance/sw.js. Run after adding or renaming files.
cd "$(dirname "$0")/../../demos/maintenance" || exit 1
FILES=$(find index.html manifest.webmanifest css js fonts img vendor -type f | sort | sed 's/.*/"&"/' | paste -sd, -)
python3 - "$FILES" <<'PY'
import re, sys
s = open('sw.js').read()
s = re.sub(r"const SHELL = \[.*?\];", "const SHELL = ['./', " + sys.argv[1] + "];", s, flags=re.S)
open('sw.js', 'w').write(s)
PY
echo "sw.js shell updated"
