#!/usr/bin/env bash
set -euo pipefail

DAYFLOW_DIR="${DAYFLOW_DIR:-/opt/dayflow}"
DAYFLOW_ESTADO="${DAYFLOW_ESTADO:-/var/lib/dayflow/estado}"
DAYFLOW_SEGREDOS="${DAYFLOW_SEGREDOS:-/var/lib/dayflow/segredos}"
DAYFLOW_PROJETO="${DAYFLOW_PROJETO:-dayflow-prod}"
exec docker compose -p "$DAYFLOW_PROJETO" --env-file "$DAYFLOW_SEGREDOS/app.env" --env-file "$DAYFLOW_ESTADO/tag.env" -f "$DAYFLOW_DIR/compose.yml" "$@"
