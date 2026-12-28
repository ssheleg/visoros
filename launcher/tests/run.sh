#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
export VISOR_HTML="$work/home.html"
trap 'rm -f "$VISOR_HTML"; rmdir "$work"' EXIT
python3 -B launcher/pack.py "$VISOR_HTML"
python3 -B -m unittest discover -s launcher/tests
for check in launcher/tests/*.cjs; do node "$check"; done
