#!/usr/bin/env bash
set -euo pipefail
exec python3 -I -B -X utf8 "$(dirname "$0")/android_host.py" detect "$@"
