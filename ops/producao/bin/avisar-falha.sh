#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

tarefa="${1:-}"
arquivo="${2:-$DAYFLOW_ESTADO/log-${tarefa}.txt}"
[[ "$tarefa" =~ ^[a-z-]+$ ]] || { erro 'uso: avisar-falha.sh <tarefa> [<arquivo-de-log>]'; exit 2; }
aviso="$(ler_env AVISO_EMAIL || true)"
host="$(ler_env MAIL_HOST || true)"
porta="$(ler_env MAIL_PORTA || true)"
usuario="$(ler_env MAIL_USUARIO || true)"
senha="$(ler_env MAIL_SENHA || true)"
remetente="$(ler_env APP_EMAIL_REMETENTE || true)"
[[ -n "$aviso" && -n "$host" && -n "$porta" && -n "$usuario" && -n "$senha" && -n "$remetente" ]] || { erro 'aviso não configurado'; exit 2; }
corpo='log indisponível'
[[ -f "$arquivo" ]] && corpo="$(tail -n 30 "$arquivo")"
# A configuração (com a senha) vai por um descritor próprio; a mensagem vai pela entrada padrão.
if ! printf 'From: DayFlow <%s>\r\nTo: %s\r\nSubject: [DayFlow] falha em %s\r\n\r\n%s\n' "$remetente" "$aviso" "$tarefa" "$corpo" \
  | curl --ssl-reqd --silent --show-error --fail --max-time 60 -K <(
      printf 'url = "smtp://%s:%s"\n' "$host" "$porta"
      printf 'user = "%s:%s"\n' "$usuario" "$senha"
      printf 'upload-file = "-"\n'
      printf 'mail-from = "%s"\n' "$remetente"
      printf 'mail-rcpt = "%s"\n' "$aviso"
    ); then
  erro 'aviso não enviado'
  exit 1
fi
