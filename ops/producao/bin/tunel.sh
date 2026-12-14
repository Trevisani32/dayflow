#!/usr/bin/env bash
set -euo pipefail

TUNEL_COMPOSE="${TUNEL_COMPOSE:-/opt/tunel/compose.yml}"
exec docker compose -p tunel -f "$TUNEL_COMPOSE" "$@"
