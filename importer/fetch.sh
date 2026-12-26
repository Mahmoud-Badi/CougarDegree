#!/bin/sh
# Downloads the inputs into importer/raw (not committed): UH's degree map PDFs and the course dataset.
set -e
cd "$(dirname "$0")"
mkdir -p raw/maps
python3 -c 'import json
for i, m in enumerate(json.load(open("maps.json")), 1): print("%03d" % i, m["url"])' |
while read -r number url; do
  [ -s "raw/maps/$number.pdf" ] || { curl -sSf -o "raw/maps/$number.pdf" "$url"; sleep 1; }
done
[ -d raw/publicdata ] || git clone --depth 1 https://github.com/cougargrades/publicdata raw/publicdata
