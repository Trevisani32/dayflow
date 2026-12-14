#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

url_base='' remetente='' dono='' aviso='' mail_host='smtp-relay.brevo.com'
while (( $# > 0 )); do
  case "$1" in
    --url-base) url_base="${2:-}"; shift 2 ;;
    --remetente) remetente="${2:-}"; shift 2 ;;
    --ghcr-dono) dono="${2:-}"; shift 2 ;;
    --aviso) aviso="${2:-}"; shift 2 ;;
    --mail-host) mail_host="${2:-}"; shift 2 ;;
    *) erro 'uso: gerar-env.sh --url-base <https://...> --remetente <e-mail> --ghcr-dono <dono> --aviso <e-mail> [--mail-host <host>]'; exit 2 ;;
  esac
done
[[ ! -e "$DAYFLOW_SEGREDOS/app.env" ]] || { erro 'app.env já existe'; exit 2; }
[[ "$url_base" =~ ^https://[^/[:space:]]+$ ]] || { erro 'URL base inválida'; exit 2; }
[[ "$remetente" == *@* && "$aviso" == *@* ]] || { erro 'e-mail inválido'; exit 2; }
[[ "$dono" =~ ^[a-z0-9-]+$ ]] || { erro 'dono do registro inválido'; exit 2; }
[[ "$mail_host" =~ ^[a-z0-9.-]+$ ]] || { erro 'host SMTP inválido'; exit 2; }

mkdir -p "$DAYFLOW_ESTADO" "$DAYFLOW_SEGREDOS" "$DAYFLOW_BACKUPS"
chmod 700 "$DAYFLOW_ESTADO" "$DAYFLOW_SEGREDOS" "$DAYFLOW_BACKUPS"
senha_banco="$(openssl rand -hex 24)"
segredo_jwt="$(openssl rand -base64 48 | tr -d '\n')"
umask 077
awk -v db_password="$senha_banco" -v jwt="$segredo_jwt" -v base="$url_base" -v from="$remetente" -v owner="$dono" -v to="$aviso" -v host="$mail_host" '
  /^DB_PASSWORD=/ { print "DB_PASSWORD=" db_password; next }
  /^JWT_SEGREDO=/ { print "JWT_SEGREDO=" jwt; next }
  /^APP_URL_BASE=/ { print "APP_URL_BASE=" base; next }
  /^APP_EMAIL_REMETENTE=/ { print "APP_EMAIL_REMETENTE=" from; next }
  /^MAIL_HOST=/ { print "MAIL_HOST=" host; next }
  /^GHCR_DONO=/ { print "GHCR_DONO=" owner; next }
  /^AVISO_EMAIL=/ { print "AVISO_EMAIL=" to; next }
  { print }
' "$DAYFLOW_DIR/env.exemplo" > "$DAYFLOW_SEGREDOS/app.env"
chmod 600 "$DAYFLOW_SEGREDOS/app.env"
if [[ ! -f "$DAYFLOW_ESTADO/tag.env" ]]; then
  temporario="$(mktemp "$DAYFLOW_ESTADO/.tag.XXXXXX")"
  printf '%s\n' 'DAYFLOW_TAG=nenhuma' > "$temporario"
  chmod 600 "$temporario"
  mv "$temporario" "$DAYFLOW_ESTADO/tag.env"
fi
printf '%s\n' 'criado'
