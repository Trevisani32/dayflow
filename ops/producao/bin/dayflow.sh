#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

comando="${1:-}"
shift || true
case "$comando" in
  dc) exec bash "$DIR/dc.sh" "$@" ;;
  implantar|sondar|backup|restaurar|gerar-env) exec bash "$DIR/$comando.sh" "$@" ;;
  segredo) exec bash "$DIR/gravar-segredo.sh" "$@" ;;
  aviso) exec bash "$DIR/avisar-falha.sh" teste "$DAYFLOW_ESTADO/log-backup.txt" ;;
  tunel) exec bash "$DIR/tunel.sh" "$@" ;;
  hash) hash_local ;;
  *) erro 'uso: dayflow <dc|implantar|sondar|backup|restaurar|gerar-env|segredo|aviso|tunel|hash> [args]'; exit 2 ;;
esac
