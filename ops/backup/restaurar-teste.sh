#!/usr/bin/env bash
set -euo pipefail

arquivo="${1:-}"
chave="${2:-}"
contagens="${3:-}"
[[ -f "$arquivo" && -f "$chave" && ( -z "$contagens" || -f "$contagens" ) ]] || { printf '%s\n' 'uso: restaurar-teste.sh <arquivo.dump.age> <chave-age> [<arquivo.contagens>]' >&2; exit 2; }
nome="dayflow-restauro-$(openssl rand -hex 6)"
senha="$(openssl rand -hex 24)"
trap 'docker stop "$nome" >/dev/null 2>&1 || true' EXIT INT TERM
docker run -d --rm --name "$nome" -e POSTGRES_PASSWORD="$senha" postgres:17 >/dev/null
for tentativa in $(seq 1 60); do
  docker exec "$nome" pg_isready -U postgres >/dev/null 2>&1 && break
  (( tentativa == 60 )) && { printf '%s\n' 'Postgres descartável não ficou pronto' >&2; exit 1; }
  sleep 1
done
age -d -i "$chave" "$arquivo" | docker exec -i "$nome" pg_restore --no-owner --no-acl --exit-on-error -U postgres -d postgres --create
banco="$(docker exec "$nome" psql -At -U postgres -d postgres -c "select datname from pg_database where datname not in ('postgres', 'template0', 'template1') order by datname limit 1")"
[[ -n "$banco" ]] || { printf '%s\n' 'banco restaurado não encontrado' >&2; exit 1; }
sql="$(cd "$(dirname "${BASH_SOURCE[0]}")/../producao/sql" && pwd)/contagens.sql"
resultado="$(docker exec -i "$nome" psql -At -F'|' -U postgres -d "$banco" < "$sql")"
printf '%s\n' "$resultado"
if [[ -n "$contagens" ]]; then
  esperado="$(cat "$contagens")"
  [[ "$resultado" == "$esperado" ]] || { printf '%s\n' 'contagens diferentes na restauração' >&2; exit 1; }
else
  validacao="$(docker exec "$nome" psql -At -U postgres -d "$banco" -c "select count(*) = 0 from flyway_schema_history where success = false")"
  [[ "$validacao" == t ]] || exit 1
fi
printf '%s\n' 'restauração conferida'
