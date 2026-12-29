#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

motivo="${1:-}"
sem_envio="${2:-}"
reenviar=''
if [[ "$motivo" == '--reenviar' ]]; then
  reenviar="${2:-}"
  sem_envio=''
  if [[ ! "$reenviar" =~ ^dayflow-[0-9]{8}T[0-9]{6}Z(\.[2-9])?-(diario|pre-deploy-[0-9a-f]{7}|pre-restauracao)\.dump\.age$ || ! -f "$DAYFLOW_BACKUPS/$reenviar" ]]; then
    erro 'uso: backup.sh --reenviar <arquivo .dump.age que está na pasta de backups>'
    exit 2
  fi
  motivo="${BASH_REMATCH[2]}"
fi
if [[ ! "$motivo" =~ ^(diario|pre-deploy-[0-9a-f]{7}|pre-restauracao)$ ]] || [[ -n "$sem_envio" && "$sem_envio" != '--sem-envio' ]]; then
  erro 'uso: backup.sh <diario|pre-deploy-<sha7>|pre-restauracao> [--sem-envio] | --reenviar <arquivo>'
  exit 2
fi

destinatario="$DAYFLOW_SEGREDOS/destinatario-backup.txt"
if [[ ! -f "$destinatario" ]] || ! grep -q '^age1' "$destinatario"; then
  erro 'chave pública de backup inválida'
  exit 2
fi

mkdir -p "$DAYFLOW_ESTADO" "$DAYFLOW_BACKUPS"
if [[ "${DAYFLOW_TRAVA_HERDADA:-0}" != '1' ]]; then
  exec 9>"$DAYFLOW_ESTADO/trava"
  flock -w "$DAYFLOW_ESPERA_TRAVA" 9 || { erro 'trava ocupada'; exit 6; }
fi

enviar() {
  local arquivo="${1:?informe o arquivo}" par="$DAYFLOW_SEGREDOS/par-backup.url" url='' prefixo
  if [[ -f "$par" ]]; then url="$(head -n 1 "$par")"; fi
  if [[ ! "$url" =~ ^https://objectstorage\.[a-z0-9-]+\.oraclecloud\.com/p/[^[:space:]]+/o/$ ]]; then
    erro 'URL de envio do backup ausente ou inválida'
    exit 4
  fi
  case "$motivo" in
    diario) prefixo='diario/' ;;
    pre-deploy-*) prefixo='deploy/' ;;
    pre-restauracao) prefixo='restauracao/' ;;
  esac
  if ! printf 'url = "%s%s%s"\n' "$url" "$prefixo" "$(basename "$arquivo")" | curl --fail --silent --show-error --retry 3 --retry-all-errors --max-time 300 -T "$arquivo" -K -; then
    erro 'envio do backup não foi concluído'
    exit 4
  fi
}

if [[ -n "$reenviar" ]]; then
  enviar "$DAYFLOW_BACKUPS/$reenviar"
  printf '%s reenviado\n' "$reenviar"
  exit 0
fi

if ! esperar_banco "$DAYFLOW_ESPERA_BANCO"; then
  erro "o banco não aceitou conexões em $DAYFLOW_ESPERA_BANCO s"
  exit 3
fi

instante="${DAYFLOW_INSTANTE_TESTE:-$(date -u +%Y%m%dT%H%M%SZ)}"
temporario="$(mktemp "$DAYFLOW_BACKUPS/.backup.XXXXXX")"
trap 'rm -f "$temporario"' EXIT
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
if ! dc exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' | age -R "$destinatario" > "$temporario"; then
  erro 'não foi possível gerar o dump local'
  exit 3
fi

arquivo=''
for numero in '' .2 .3 .4 .5 .6 .7 .8 .9; do
  candidato="$DAYFLOW_BACKUPS/dayflow-${instante}${numero}-${motivo}.dump.age"
  if ln -T "$temporario" "$candidato" 2>/dev/null; then
    arquivo="$candidato"
    break
  fi
done
if [[ -z "$arquivo" ]]; then
  erro 'não há nome livre para o backup'
  exit 3
fi
rm -f "$temporario"
trap - EXIT

contagens="${arquivo%.dump.age}.contagens"
# shellcheck disable=SC2016 # expande dentro do contêiner do banco
dc exec -T db sh -c 'psql -At -F"|" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$DAYFLOW_DIR/sql/contagens.sql" > "$contagens"

reter() {
  local padrao="${1:?informe o padrão}" manter="${2:?informe quantos manter}" arquivos=() indice
  mapfile -t arquivos < <(find "$DAYFLOW_BACKUPS" -maxdepth 1 -type f -name "$padrao" -printf '%f\n' | LC_ALL=C sort -r)
  for ((indice = manter; indice < ${#arquivos[@]}; indice++)); do
    rm -f "$DAYFLOW_BACKUPS/${arquivos[indice]}" "${DAYFLOW_BACKUPS}/${arquivos[indice]%.dump.age}.contagens"
  done
}
reter 'dayflow-*-diario.dump.age' 14
reter 'dayflow-*-pre-*.dump.age' 5

printf '%s %s bytes\n' "$(basename "$arquivo")" "$(stat -c '%s' "$arquivo")"
if [[ "$sem_envio" == '--sem-envio' ]]; then
  printf '%s\n' 'envio não realizado por solicitação de teste' >&2
  exit 0
fi

enviar "$arquivo"
