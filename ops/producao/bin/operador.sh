#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

[[ $# -le 1 && ( $# -eq 0 || "$1" == '--uma-vez' ) ]] || { erro 'uso: operador.sh [--uma-vez]'; exit 2; }
uma_vez="${1:-}"
mkdir -p "$DAYFLOW_ESTADO"
trap 'exit 0' TERM INT
ultima_sonda=0 pausa_registrada=0
while true; do
  date -u +%Y-%m-%dT%H:%M:%SZ > "$DAYFLOW_ESTADO/batimento"
  if [[ -e "$DAYFLOW_ESTADO/pausa" ]]; then
    (( pausa_registrada == 1 )) || log 'operador: pausado'
    pausa_registrada=1
  else
    pausa_registrada=0
    agora="$(date +%s)"
    if [[ "$uma_vez" == '--uma-vez' ]] || (( agora - ultima_sonda >= DAYFLOW_INTERVALO )); then
      ( bash "$DIR/sondar.sh" || true )
      ultima_sonda="$agora"
    fi
    hora="${DAYFLOW_HORA_LOCAL:-$(TZ=America/Sao_Paulo date +%H%M)}"
    data="${DAYFLOW_DATA_LOCAL:-$(TZ=America/Sao_Paulo date +%F)}"
    diario="$(cat "$DAYFLOW_ESTADO/ultimo-diario" 2>/dev/null || true)"
    tag="$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env" 2>/dev/null || true)"
    if (( 10#$hora >= 10#0415 )) && [[ "$data" != "$diario" && -f "$DAYFLOW_SEGREDOS/app.env" && "$tag" != 'nenhuma' && -n "$tag" ]]; then
      if bash "$DIR/backup.sh" diario > "$DAYFLOW_ESTADO/log-backup.txt" 2>&1; then
        printf '%s\n' "$data" > "$DAYFLOW_ESTADO/ultimo-diario"
      else
        codigo_backup=$?
        if (( codigo_backup != 6 )); then
          printf '%s\n' "$data" > "$DAYFLOW_ESTADO/ultimo-diario"
          bash "$DIR/avisar-falha.sh" backup "$DAYFLOW_ESTADO/log-backup.txt" || log 'operador: aviso não enviado'
        fi
      fi
    fi
  fi
  [[ "$uma_vez" == '--uma-vez' ]] && exit 0
  sleep 30 & wait $!
done
