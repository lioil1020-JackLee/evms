#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
exec "${EVMS_PYTHON:-../.venv/bin/python}" -m uvicorn evms.main:app --host "${EVMS_HOST:-127.0.0.1}" --port "${EVMS_PORT:-8000}" "$@"
