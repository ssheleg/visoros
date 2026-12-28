#!/usr/bin/env bash
set -euo pipefail
if ! command -v python3 >/dev/null; then
    if [[ ${1:-} == --json ]]; then
        echo '{"ok":false,"tools":{"python3":false}}'
    else
        echo "python3 not found"
    fi
    exit 1
fi
exec python3 -I -B -X utf8 "$(dirname "$0")/visor-doctor.py" "$@"
