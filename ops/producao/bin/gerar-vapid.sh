#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

trocar=0
case "${1:-}" in '') ;; --trocar) trocar=1 ;; *) erro 'uso: dayflow segredo vapid [--trocar]'; exit 2 ;; esac
app="$DAYFLOW_SEGREDOS/app.env"
[[ -f "$app" ]] || { erro 'rode antes o dayflow gerar-env'; exit 2; }
if grep -q '^VAPID_CHAVE_PRIVADA=.' "$app" && (( trocar == 0 )); then
  erro 'as chaves VAPID já existem; use --trocar para gerar outras (todos os aparelhos precisarão ativar as notificações de novo)'; exit 2
fi
pasta="$(mktemp -d "$DAYFLOW_SEGREDOS/.vapid.XXXXXX")"
trap 'rm -rf "$pasta"' EXIT
openssl ecparam -name prime256v1 -genkey -noout -out "$pasta/chave.pem"
privada="$(openssl pkcs8 -topk8 -nocrypt -in "$pasta/chave.pem" -outform DER | base64 -w0 | tr '+/' '-_' | tr -d '=')"
publica="$(openssl ec -in "$pasta/chave.pem" -pubout -outform DER 2>/dev/null | tail -c 65 | base64 -w0 | tr '+/' '-_' | tr -d '=')"
[[ ${#publica} -eq 87 && "$publica" == B* && ${#privada} -ge 90 ]] || { erro 'falha ao gerar as chaves'; exit 1; }

definir_env() {
  local chave="${1:?}" valor="${2:?}" temporario
  temporario="$(mktemp "$DAYFLOW_SEGREDOS/.app.XXXXXX")"
  VALOR="$valor" awk -v chave="$chave" '
    index($0, chave "=") == 1 { print chave "=" ENVIRON["VALOR"]; feito = 1; next } { print }
    END { if (!feito) print chave "=" ENVIRON["VALOR"] }' "$app" > "$temporario"
  chmod 600 "$temporario"
  mv "$temporario" "$app"
}
definir_env VAPID_CHAVE_PUBLICA "$publica"
definir_env VAPID_CHAVE_PRIVADA "$privada"
printf 'gravado: vapid\n'
