#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$DIR/comum.sh"

[[ $# -le 1 && ( $# -eq 0 || "$1" == '--uma-vez' ) ]] || { erro 'uso: operador.sh [--uma-vez]'; exit 2; }
uma_vez="${1:-}"
mkdir -p "$DAYFLOW_ESTADO"
trap 'exit 0' TERM INT

# Tenta o backup do dia até dar certo ou acabarem as tentativas, com intervalo entre elas.
# estado/diario-tentativas guarda "data tentativas próxima arquivo-sem-envio" e sobrevive ao reinício do operador.
fazer_diario() {
  local data="${1:?informe a data}" estado="$DAYFLOW_ESTADO/diario-tentativas" registro="$DAYFLOW_ESTADO/log-backup.txt"
  local dia='' tentativas=0 proxima=0 sem_envio='' avisar=0 codigo=0 comando=(diario)
  if [[ -f "$estado" ]]; then read -r dia tentativas proxima sem_envio < "$estado" || true; fi
  if [[ "$dia" != "$data" ]]; then
    # O dia anterior acabou no meio das tentativas (computador desligado): se falhar de novo, avisa já.
    if [[ -n "$dia" ]]; then avisar=1; fi
    tentativas=0 proxima=0 sem_envio=''
  fi
  (( $(date +%s) >= proxima )) || return 0
  # Só o envio falhou: manda o mesmo arquivo, sem gerar outra cópia.
  if [[ -n "$sem_envio" && -f "$DAYFLOW_BACKUPS/$sem_envio" ]]; then comando=(--reenviar "$sem_envio"); fi

  bash "$DIR/backup.sh" "${comando[@]}" > "$registro" 2>&1 || codigo=$?
  (( codigo != 6 )) || return 0
  if (( codigo == 0 )); then
    printf '%s\n' "$data" > "$DAYFLOW_ESTADO/ultimo-diario"
    rm -f "$estado"
    log 'operador: backup diário concluído'
    return 0
  fi

  tentativas=$(( tentativas + 1 ))
  log "operador: backup diário falhou com código $codigo (tentativa $tentativas de $DAYFLOW_DIARIO_TENTATIVAS)"
  if (( tentativas >= DAYFLOW_DIARIO_TENTATIVAS )); then
    avisar=1
    printf '%s\n' "$data" > "$DAYFLOW_ESTADO/ultimo-diario"
    rm -f "$estado"
  else
    if (( codigo == 4 )) && [[ "${comando[0]}" == diario ]]; then
      sem_envio="$(awk '/-diario\.dump\.age [0-9]+ bytes$/ { print $1 }' "$registro")"
    fi
    printf '%s %s %s %s\n' "$data" "$tentativas" "$(( $(date +%s) + DAYFLOW_DIARIO_INTERVALO ))" "$sem_envio" > "$estado"
  fi
  if (( avisar == 1 )) && [[ "$(cat "$DAYFLOW_ESTADO/ultimo-aviso-diario" 2>/dev/null || true)" != "$data" ]]; then
    printf 'backup diário de %s: %s de %s tentativas falharam (último código %s)\n' "$data" "$tentativas" "$DAYFLOW_DIARIO_TENTATIVAS" "$codigo" >> "$registro"
    if bash "$DIR/avisar-falha.sh" backup "$registro"; then
      printf '%s\n' "$data" > "$DAYFLOW_ESTADO/ultimo-aviso-diario"
    else
      log 'operador: aviso não enviado'
    fi
  fi
}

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
      fazer_diario "$data"
    fi
  fi
  [[ "$uma_vez" == '--uma-vez' ]] && exit 0
  sleep 30 & wait $!
done
