#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

modo="${1:-}" digest_api='' digest_web='' sha=''
case "$modo" in
  --digests)
    digest_api="${2:-}"; digest_web="${3:-}"
    [[ $# -eq 3 && "$digest_api" =~ ^sha256:[0-9a-f]{64}$ && "$digest_web" =~ ^sha256:[0-9a-f]{64}$ ]] || { erro 'uso: implantar.sh --digests <sha256 da api> <sha256 da web>'; exit 2; }
    ;;
  --local)
    sha="${2:-}"
    [[ $# -eq 2 && "$sha" =~ ^[0-9a-f]{40}$ ]] || { erro 'uso: implantar.sh --local <sha de 40 hex>'; exit 2; }
    ;;
  *) erro 'uso: implantar.sh --digests <sha256 da api> <sha256 da web> | --local <sha de 40 hex>'; exit 2 ;;
esac

sair() { local codigo="${1:?código}" mensagem="${2:?mensagem}"; log "implantar: $mensagem"; exit "$codigo"; }
[[ -f "$DAYFLOW_SEGREDOS/app.env" ]] || sair 2 'aguardando configuração'
dono="$(ler_env GHCR_DONO || true)"
[[ "$dono" =~ ^[a-z0-9-]+$ ]] || sair 2 'dono do registro inválido'
mkdir -p "$DAYFLOW_ESTADO"
exec 9>"$DAYFLOW_ESTADO/trava"
flock -w "$DAYFLOW_ESPERA_TRAVA" 9 || sair 6 'trava ocupada'

repo_api="$(repo api)" || sair 2 'dono do registro inválido'
repo_web="$(repo web)" || sair 2 'dono do registro inválido'
hash="$(hash_local)"

if [[ "$modo" == '--digests' ]]; then
  docker pull "$repo_api@$digest_api" >/dev/null || sair 4 'pull da API falhou'
  docker pull "$repo_web@$digest_web" >/dev/null || sair 4 'pull da web falhou'
  revisao_api="$(docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$repo_api@$digest_api")"
  revisao_web="$(docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$repo_web@$digest_web")"
  operacao_api="$(docker image inspect --format '{{ index .Config.Labels "dayflow.operacao" }}' "$repo_api@$digest_api")"
  operacao_web="$(docker image inspect --format '{{ index .Config.Labels "dayflow.operacao" }}' "$repo_web@$digest_web")"
  [[ "$revisao_api" =~ ^[0-9a-f]{40}$ && "$revisao_web" =~ ^[0-9a-f]{40}$ ]] || sair 9 'rótulo de revisão ausente ou inválido'
  [[ "$revisao_api" == "$revisao_web" ]] || sair 4 'publicação em andamento'
  [[ "$operacao_api" == "$hash" && "$operacao_web" == "$hash" ]] || sair 3 'operador desatualizado: atualize a imagem do operador a partir da main (ops/README.md)'
  sha="$revisao_api"
  id_nova_api="$(docker image inspect --format '{{.Id}}' "$repo_api@$digest_api")"
  id_nova_web="$(docker image inspect --format '{{.Id}}' "$repo_web@$digest_web")"
  id_tag_api="$(docker image inspect --format '{{.Id}}' "$repo_api:sha-$sha" 2>/dev/null || true)"
  id_tag_web="$(docker image inspect --format '{{.Id}}' "$repo_web:sha-$sha" 2>/dev/null || true)"
  if { [[ -n "$id_tag_api" && "$id_tag_api" != "$id_nova_api" ]] || [[ -n "$id_tag_web" && "$id_tag_web" != "$id_nova_web" ]]; }; then
    docker image rm "$repo_api@$digest_api" >/dev/null 2>&1 || log 'implantar: não foi possível limpar referência da API'
    docker image rm "$repo_web@$digest_web" >/dev/null 2>&1 || log 'implantar: não foi possível limpar referência da web'
    printf '%s %s %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$sha" "$digest_api" "$digest_web" >> "$DAYFLOW_ESTADO/mesma-revisao.log"
    sair 0 "mesma revisão $sha com digest novo: ignorada; a tag local continua na imagem anterior"
  fi
  docker tag "$repo_api@$digest_api" "$repo_api:sha-$sha" || sair 4 'não foi possível criar tag local da API'
  docker tag "$repo_web@$digest_web" "$repo_web:sha-$sha" || sair 4 'não foi possível criar tag local da web'
else
  docker image inspect "$repo_api:sha-$sha" "$repo_web:sha-$sha" >/dev/null 2>&1 || sair 4 'tag local ausente'
fi

atual="$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env" 2>/dev/null || true)"
atual="${atual:-nenhuma}"
anterior_antes="$(cat "$DAYFLOW_ESTADO/tag-anterior" 2>/dev/null || true)"
anterior_antes="${anterior_antes:-nenhuma}"
nova="sha-$sha"
if [[ "$nova" == "$atual" ]] && esperar_saude "$nova" 30; then sair 0 'já está nessa versão'; fi

rank_antes=0 backup_pre=''
if [[ -n "$(dc ps -q db 2>/dev/null || true)" ]]; then
  # shellcheck disable=SC2016 # expande dentro do contêiner do banco
  rank_antes="$(dc exec -T db sh -c 'psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select coalesce(max(installed_rank),0) from flyway_schema_history"' 2>/dev/null | tr -d '[:space:]' || true)"
  rank_antes="${rank_antes:-0}"
  if DAYFLOW_TRAVA_HERDADA=1 bash "$DIR/backup.sh" "pre-deploy-${sha:0:7}"; then
    :
  else
    codigo_backup=$?
    (( codigo_backup == 4 )) || sair 5 'backup pré-deploy falhou'
    log 'implantar: backup local feito, envio falhou'
  fi
  backup_pre="$(find "$DAYFLOW_BACKUPS" -maxdepth 1 -name "*-pre-deploy-${sha:0:7}.dump.age" -printf '%f\n' | LC_ALL=C sort | tail -n 1)"
fi

printf '%s\n' "$atual" > "$DAYFLOW_ESTADO/tag-anterior"
temporario="$(mktemp "$DAYFLOW_ESTADO/.tag.XXXXXX")"
printf 'DAYFLOW_TAG=%s\n' "$nova" > "$temporario"
chmod 600 "$temporario"
mv "$temporario" "$DAYFLOW_ESTADO/tag.env"
dc up -d --remove-orphans
if esperar_saude "$nova" "$DAYFLOW_ESPERA_SAUDE"; then
  ids_mantidos="$(docker image inspect --format '{{.Id}}' "$repo_api:$nova" "$repo_web:$nova" "$repo_api:$atual" "$repo_web:$atual" 2>/dev/null || true)"
  for repositorio in "$repo_api" "$repo_web"; do
    while IFS= read -r referencia; do
      [[ -n "$referencia" ]] || continue
      tag="${referencia##*:}"
      [[ "$tag" == sha-* && "$tag" != "$nova" && "$tag" != "$atual" ]] && docker image rm "$referencia" >/dev/null 2>&1 || true
    done < <(docker image ls --format '{{.Repository}}:{{.Tag}}' "$repositorio")
    while IFS= read -r imagem; do
      [[ -n "$imagem" ]] || continue
      id="$(docker image inspect --format '{{.Id}}' "$imagem" 2>/dev/null || true)"
      grep -qx "$id" <<< "$ids_mantidos" && continue
      docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$imagem" 2>/dev/null | while IFS= read -r digest; do
        [[ "$digest" == "$repositorio@"* ]] && docker image rm "$digest" >/dev/null 2>&1 || true
      done
    done < <(docker image ls -q "$repositorio" | sort -u)
  done
  sair 0 "implantado $nova"
fi

dc logs --no-color --tail 200 api web > "$DAYFLOW_ESTADO/ultimo-deploy.log" 2>&1 || true
[[ "$atual" != 'nenhuma' ]] || sair 1 'falhou e não há versão anterior'
temporario="$(mktemp "$DAYFLOW_ESTADO/.tag.XXXXXX")"
printf 'DAYFLOW_TAG=%s\n' "$atual" > "$temporario"
chmod 600 "$temporario"
mv "$temporario" "$DAYFLOW_ESTADO/tag.env"
printf '%s\n' "$anterior_antes" > "$DAYFLOW_ESTADO/tag-anterior"
dc up -d
if ! esperar_saude "$atual" "$DAYFLOW_ESPERA_SAUDE"; then sair 7 'reversão também falhou; veja estado/ultimo-deploy.log'; fi
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
rank_depois="$(dc exec -T db sh -c 'psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select coalesce(max(installed_rank),0) from flyway_schema_history"' 2>/dev/null | tr -d '[:space:]' || true)"
rank_depois="${rank_depois:-0}"
if (( rank_depois > rank_antes )); then sair 8 "o banco recebeu migrações nesta tentativa; a versão anterior só funciona se elas forem aditivas (ops/README.md). Se não forem, restaure o backup ${backup_pre}"; fi
sair 1 "revertido para $atual"
