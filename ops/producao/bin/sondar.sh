#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

[[ $# -le 1 && ( $# -eq 0 || "$1" == '--de-novo' ) ]] || { erro 'uso: sondar.sh [--de-novo]'; exit 2; }
mkdir -p "$DAYFLOW_ESTADO"
[[ ! -e "$DAYFLOW_ESTADO/pausa" ]] || { log 'sondar: pausado'; exit 0; }
[[ -f "$DAYFLOW_SEGREDOS/app.env" ]] || { log 'sondar: aguardando configuração'; exit 0; }
[[ "${1:-}" != '--de-novo' ]] || rm -f "$DAYFLOW_ESTADO/recusado"
hash="$(hash_local)"
if digest_api="$(digest_remoto api "$DAYFLOW_CANAL")" && digest_web="$(digest_remoto web "$DAYFLOW_CANAL")"; then
  implantado="$(cat "$DAYFLOW_ESTADO/implantado" 2>/dev/null || true)"
  if [[ "$implantado" == "$digest_api $digest_web"* ]]; then log 'sondar: nada novo'; exit 0; fi
  recusado="$(cat "$DAYFLOW_ESTADO/recusado" 2>/dev/null || true)"
  if [[ "$recusado" == "$digest_api $digest_web $hash" ]]; then log 'sondar: versão recusada antes; esperando outra'; exit 0; fi
  if bash "$DIR/implantar.sh" --digests "$digest_api" "$digest_web" 2>&1 | tee "$DAYFLOW_ESTADO/log-implantar.txt"; then rc=0; else rc="${PIPESTATUS[0]}"; fi
  if (( rc == 0 )); then
    tag="$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")"
    printf '%s %s %s\n' "$digest_api" "$digest_web" "$tag" > "$DAYFLOW_ESTADO/implantado"
    rm -f "$DAYFLOW_ESTADO/recusado"
  elif (( rc != 4 && rc != 6 )); then
    printf '%s %s %s\n' "$digest_api" "$digest_web" "$hash" > "$DAYFLOW_ESTADO/recusado"
    bash "$DIR/avisar-falha.sh" implantar "$DAYFLOW_ESTADO/log-implantar.txt" || log 'sondar: aviso não enviado'
  fi
else
  log 'sondar: registro sem resposta; pacotes ainda públicos?'
  rc=10
fi

if (( rc == 4 || rc == 6 || rc == 10 )); then
  agora="$(date +%s)"
  desde="$(cat "$DAYFLOW_ESTADO/transitorio-desde" 2>/dev/null || true)"
  if [[ -z "$desde" ]]; then printf '%s\n' "$agora" > "$DAYFLOW_ESTADO/transitorio-desde"; desde="$agora"; fi
  if (( agora - desde >= DAYFLOW_TRANSITORIO_AVISO )) && [[ ! -e "$DAYFLOW_ESTADO/transitorio-avisado" ]]; then
    arquivo="$DAYFLOW_ESTADO/log-implantar.txt"
    (( rc == 10 )) && arquivo="$DAYFLOW_ESTADO/log-sonda.txt"
    printf 'só falhas transitórias há %s h (último código %s)\n' "$(( (agora - desde) / 3600 ))" "$rc" >> "$arquivo"
    bash "$DIR/avisar-falha.sh" sonda "$arquivo" || log 'sondar: aviso não enviado'
    touch "$DAYFLOW_ESTADO/transitorio-avisado"
  fi
else
  rm -f "$DAYFLOW_ESTADO/transitorio-desde" "$DAYFLOW_ESTADO/transitorio-avisado"
fi
exit "$rc"
