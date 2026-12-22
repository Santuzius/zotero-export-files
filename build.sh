#!/usr/bin/env bash
# Zips the plugin into zotero-export-files.xpi next to this script.
set -euo pipefail
cd "$(dirname "$0")"
rm -f zotero-export-files.xpi
python3 -c 'import glob, zipfile; z = zipfile.ZipFile("zotero-export-files.xpi", "w", zipfile.ZIP_DEFLATED); [z.write(f) for f in ["manifest.json", "bootstrap.js", "prefs.js", "content/dialog.xhtml", "content/dialog.js", *sorted(glob.glob("locale/*/*.ftl"))]]'
echo "Built $(pwd)/zotero-export-files.xpi"
