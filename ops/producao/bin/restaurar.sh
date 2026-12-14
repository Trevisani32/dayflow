#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

[[ "${1:-}" == '--confirmo' && $# -eq 1 ]] || { erro 'use restaurar --confirmo depois de conferir o dump'; exit 2; }
mkdir -p "$DAYFLOW_ESTADO" "$DAYFLOW_BACKUPS"
if [[ "${DAYFLOW_TRAVA_HERDADA:-0}" != '1' ]]; then
  exec 9>"$DAYFLOW_ESTADO/trava"
  flock -w "$DAYFLOW_ESPERA_TRAVA" 9 || { erro 'trava ocupada'; exit 6; }
fi
dump="$DAYFLOW_BACKUPS/restauracao-$(date -u +%Y%m%dT%H%M%SZ).dump"
umask 077
trap 'if command -v shred >/dev/null 2>&1; then shred -u "$dump" 2>/dev/null || rm -f "$dump"; else rm -f "$dump"; fi' EXIT
cat > "$dump"
dc exec -T db pg_restore --list < "$dump" >/dev/null || { erro 'dump inválido'; exit 3; }
if DAYFLOW_TRAVA_HERDADA=1 bash "$DIR/backup.sh" pre-restauracao; then
  :
else
  codigo=$?
  (( codigo == 4 )) || { erro 'backup pré-restauração falhou'; exit 5; }
fi
dc stop api
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
if ! dc exec -T db sh -c 'dropdb --force -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" "$POSTGRES_DB"'; then
  erro 'não foi possível recriar o banco'
  exit 4
fi
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
if ! dc exec -T db sh -c 'pg_restore --no-owner --no-acl --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$dump"; then
  erro 'restauração falhou; veja o backup pré-restauração'
  exit 4
fi
dc start api
esperar_saude "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "$DAYFLOW_ESPERA_SAUDE"
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
dc exec -T db sh -c 'psql -At -F"|" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$DAYFLOW_DIR/sql/contagens.sql"
