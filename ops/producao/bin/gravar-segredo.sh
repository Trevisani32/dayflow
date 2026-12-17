#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

nome="${1:-}"
case "$nome" in smtp-usuario|smtp-senha|par-backup|tunel-token|destinatario-backup|vapid) ;; *) erro 'uso: gravar-segredo.sh <smtp-usuario|smtp-senha|par-backup|tunel-token|destinatario-backup|vapid [--trocar]>'; exit 2 ;; esac
if [[ "$nome" == vapid ]]; then
  shift
  exec bash "$DIR/gerar-vapid.sh" "$@"
fi
printf '%s' 'Cole o valor e tecle Enter: ' >&2
IFS= read -r -s valor
printf '\n' >&2
if [[ -z "$valor" || "$valor" =~ [[:space:]\$\'\"] ]]; then erro 'valor inválido'; exit 2; fi

substituir_env() {
  local chave="${1:?informe a chave}" valor_novo="${2:?informe o valor}" app="$DAYFLOW_SEGREDOS/app.env" temporario
  [[ -f "$app" ]] || { erro 'rode antes o dayflow gerar-env'; exit 2; }
  temporario="$(mktemp "$DAYFLOW_SEGREDOS/.app.XXXXXX")"
  VALOR="$valor_novo" awk -v chave="$chave" 'index($0, chave "=") == 1 { print chave "=" ENVIRON["VALOR"]; next } { print }' "$app" > "$temporario"
  chmod 600 "$temporario"
  mv "$temporario" "$app"
}

case "$nome" in
  smtp-usuario)
    [[ "$valor" =~ ^[^@[:space:]]+@[^@[:space:]]+$ ]] || { erro 'valor inválido'; exit 2; }
    substituir_env MAIL_USUARIO "$valor"
    ;;
  smtp-senha)
    [[ "$valor" =~ ^[A-Za-z0-9_-]{16,}$ ]] || { erro 'valor inválido'; exit 2; }
    substituir_env MAIL_SENHA "$valor"
    ;;
  par-backup)
    [[ "$valor" =~ ^https://objectstorage\.[a-z0-9-]+\.oraclecloud\.com/p/[^[:space:]]+/o/$ ]] || { erro 'valor inválido'; exit 2; }
    umask 077; printf '%s\n' "$valor" > "$DAYFLOW_SEGREDOS/par-backup.url"; chmod 600 "$DAYFLOW_SEGREDOS/par-backup.url"
    ;;
  tunel-token)
    [[ "$valor" =~ ^[A-Za-z0-9_=+/-]{40,}$ ]] || { erro 'valor inválido'; exit 2; }
    umask 077; printf 'TUNNEL_TOKEN=%s\n' "$valor" > "$DAYFLOW_SEGREDOS/tunel.env"; chmod 600 "$DAYFLOW_SEGREDOS/tunel.env"
    ;;
  destinatario-backup)
    # X25519 (age1 + 58) ou pós-quântica (age1pq1..., ~1959 caracteres, padrão do age 1.4)
    if [[ "$valor" =~ ^age1[0-9a-z]{58}$ ]]; then :
    elif [[ "$valor" =~ ^age1pq1[0-9a-z]+$ ]] && (( ${#valor} >= 1900 && ${#valor} <= 2100 )); then :
    else erro 'valor inválido'; exit 2; fi
    printf '%s\n' "$valor" > "$DAYFLOW_SEGREDOS/destinatario-backup.txt"; chmod 644 "$DAYFLOW_SEGREDOS/destinatario-backup.txt"
    ;;
esac
printf 'gravado: %s\n' "$nome"
