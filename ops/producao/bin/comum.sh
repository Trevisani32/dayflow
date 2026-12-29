#!/usr/bin/env bash
set -euo pipefail

DAYFLOW_DIR="${DAYFLOW_DIR:-/opt/dayflow}"
DAYFLOW_ESTADO="${DAYFLOW_ESTADO:-/var/lib/dayflow/estado}"
DAYFLOW_SEGREDOS="${DAYFLOW_SEGREDOS:-/var/lib/dayflow/segredos}"
DAYFLOW_BACKUPS="${DAYFLOW_BACKUPS:-/var/lib/dayflow/backups}"
DAYFLOW_PROJETO="${DAYFLOW_PROJETO:-dayflow-prod}"
DAYFLOW_REDE_BORDA="${DAYFLOW_REDE_BORDA:-borda-cloudflare}"
DAYFLOW_REGISTRO="${DAYFLOW_REGISTRO:-ghcr.io}"
DAYFLOW_REGISTRO_API="${DAYFLOW_REGISTRO_API:-https://${DAYFLOW_REGISTRO}}"
DAYFLOW_CANAL="${DAYFLOW_CANAL:-main}"
DAYFLOW_INTERVALO="${DAYFLOW_INTERVALO:-180}"
DAYFLOW_ESPERA_SAUDE="${DAYFLOW_ESPERA_SAUDE:-180}"
DAYFLOW_ESPERA_TRAVA="${DAYFLOW_ESPERA_TRAVA:-600}"
DAYFLOW_ESPERA_BANCO="${DAYFLOW_ESPERA_BANCO:-180}"
DAYFLOW_DIARIO_TENTATIVAS="${DAYFLOW_DIARIO_TENTATIVAS:-6}"
DAYFLOW_DIARIO_INTERVALO="${DAYFLOW_DIARIO_INTERVALO:-900}"
DAYFLOW_TRANSITORIO_AVISO="${DAYFLOW_TRANSITORIO_AVISO:-86400}"
DAYFLOW_OPS_DIRS="${DAYFLOW_OPS_DIRS:-/opt/dayflow /opt/tunel /opt/operador}"

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
erro() { printf '%s\n' "$*" >&2; }

ler_env() {
  local chave="${1:?informe a chave}" arquivo="${DAYFLOW_SEGREDOS}/app.env"
  [[ -f "$arquivo" ]] || return 1
  grep -m1 "^${chave}=" "$arquivo" | cut -d= -f2-
}

dc() { bash "$DAYFLOW_DIR/bin/dc.sh" "$@"; }

repo() {
  local servico="${1:?informe o serviço}" dono
  dono="$(ler_env GHCR_DONO)" || return 1
  printf '%s/%s/dayflow-%s' "$DAYFLOW_REGISTRO" "$dono" "$servico"
}

hash_local() {
  local dirs=()
  read -r -a dirs <<< "$DAYFLOW_OPS_DIRS"
  bash "$DAYFLOW_DIR/bin/hash-dos-arquivos.sh" "${dirs[@]}"
}

# Quando o servidor acaba de ligar, o contêiner do banco pode não estar no ar ou o Postgres ainda recusar conexões.
esperar_banco() {
  local espera="${1:?informe a espera}" inicio agora saida
  inicio="$(date +%s)"
  # shellcheck disable=SC2016 # expande dentro do contêiner do banco
  until saida="$(dc exec -T db sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' 2>&1)"; do
    agora="$(date +%s)"
    if (( agora - inicio >= espera )); then
      erro "$saida"
      return 1
    fi
    sleep 2
  done
}

esperar_saude() {
  local tag="${1:?informe a tag}" espera="${2:?informe a espera}" inicio agora repo_api repo_web id_api id_web atual_api atual_web
  repo_api="$(repo api)" || return 1
  repo_web="$(repo web)" || return 1
  id_api="$(docker image inspect --format '{{.Id}}' "$repo_api:$tag" 2>/dev/null)" || return 1
  id_web="$(docker image inspect --format '{{.Id}}' "$repo_web:$tag" 2>/dev/null)" || return 1
  inicio="$(date +%s)"
  while true; do
    atual_api="$(docker inspect --format '{{.Image}}' "$(dc ps -q api)" 2>/dev/null || true)"
    atual_web="$(docker inspect --format '{{.Image}}' "$(dc ps -q web)" 2>/dev/null || true)"
    saude="$(dc exec -T web wget -q -O - http://api:8080/actuator/health 2>/dev/null || true)"
    if [[ "$atual_api" == "$id_api" && "$atual_web" == "$id_web" && "$saude" == *'"status":"UP"'* ]] \
      && dc exec -T web wget -q -O /dev/null http://127.0.0.1/ 2>/dev/null; then
      return 0
    fi
    agora="$(date +%s)"
    (( agora - inicio >= espera )) && return 1
    sleep 2
  done
}

digest_remoto() {
  local servico="${1:?informe o serviço}" referencia="${2:?informe a referência}" dono url cabecalhos codigo desafio realm service scope token digest
  dono="$(ler_env GHCR_DONO)" || return 1
  url="${DAYFLOW_REGISTRO_API}/v2/${dono}/dayflow-${servico}/manifests/${referencia}"
  cabecalhos="$(curl -sS -I --max-time 30 \
    -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' \
    "$url")" || return 1
  codigo="$(printf '%s\n' "$cabecalhos" | awk '/^HTTP\// { codigo=$2 } END { print codigo }')"
  if [[ "$codigo" == '401' ]]; then
    desafio="$(printf '%s\n' "$cabecalhos" | tr -d '\r' | grep -i '^www-authenticate: bearer ' || true)"
    realm="$(printf '%s\n' "$desafio" | sed -n 's/.*realm="\([^"]*\)".*/\1/p')"
    service="$(printf '%s\n' "$desafio" | sed -n 's/.*service="\([^"]*\)".*/\1/p')"
    scope="$(printf '%s\n' "$desafio" | sed -n 's/.*scope="\([^"]*\)".*/\1/p')"
    [[ -n "$realm" && -n "$service" && -n "$scope" ]] || return 1
    token="$(curl -fsS --max-time 30 "${realm}?service=${service}&scope=${scope}" | jq -r '.token // .access_token')" || return 1
    [[ -n "$token" && "$token" != null ]] || return 1
    cabecalhos="$(curl -sS -I --max-time 30 -H "Authorization: Bearer $token" \
      -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' \
      "$url")" || return 1
    codigo="$(printf '%s\n' "$cabecalhos" | awk '/^HTTP\// { codigo=$2 } END { print codigo }')"
  fi
  [[ "$codigo" == '200' ]] || return 1
  digest="$(printf '%s\n' "$cabecalhos" | tr -d '\r' | awk 'tolower($1) == "docker-content-digest:" { print $2 }')"
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || return 1
  printf '%s\n' "$digest"
}
