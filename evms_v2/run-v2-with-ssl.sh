#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
exec bash ./run-v2.sh --ssl-keyfile "${EVMS_TLS_KEY:-evms_assets/ssl_files/private.pem}" --ssl-certfile "${EVMS_TLS_CERT:-evms_assets/ssl_files/fullchain.crt}" "$@"
