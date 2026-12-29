#!/usr/bin/env bash
set -euo pipefail

IMAGEM_API_BASE="${IMAGEM_API_BASE:?defina IMAGEM_API_BASE}"
IMAGEM_WEB_BASE="${IMAGEM_WEB_BASE:?defina IMAGEM_WEB_BASE}"
PROJETO='dayflow-no-ar-ops'
REDE='dayflow-no-ar-borda'
REGISTRO_NOME='dayflow-no-ar-ops-registro'
PAUSOU=0
T="$(mktemp -d)"

falhar() { printf 'FALHOU: %s\n' "$*" >&2; exit 1; }
ok() { printf 'ok: %s\n' "$*"; }
igual() { [[ "$1" == "$2" ]] || falhar "$3 (esperado $2, recebido $1)"; }
contem() { [[ "$1" == *"$2"* ]] || falhar "$3"; }
nao_contem() { [[ "$1" != *"$2"* ]] || falhar "$3"; }
codigo() { local esperado="${1:?código}"; shift; set +e; "$@" >"$T/comando.out" 2>&1; local atual=$?; set -e; [[ "$atual" -eq "$esperado" ]] || { cat "$T/comando.out" >&2; falhar "código $atual, esperado $esperado"; }; cat "$T/comando.out"; }
foto_producao() {
  { docker ps -a --filter label=com.docker.compose.project=dayflow-prod --format '{{.ID}} {{.Status}}'; docker ps -a --filter name='^dayflow-operador$' --format '{{.ID}} {{.Status}}'; docker ps -a --filter name='^tunel-' --format '{{.ID}} {{.Status}}'; docker volume ls -q | grep -E '^(dayflow-prod_|dayflow-operador-)' || true; } | LC_ALL=C sort
}
limpar() {
  local resultado=$?
  (( resultado == 0 )) || bash "$BIN/dc.sh" logs --no-color --tail 300 >&2 || true
  bash "$BIN/dc.sh" down -v --remove-orphans >/dev/null 2>&1 || true
  docker rm -f "$REGISTRO_NOME" >/dev/null 2>&1 || true
  docker network rm "$REDE" >/dev/null 2>&1 || true
  docker image ls --format '{{.Repository}}:{{.Tag}}' | grep '^127\.0\.0\.1:[0-9]\+/teste-local/' | xargs -r docker image rm >/dev/null 2>&1 || true
  docker image ls --format '{{.Repository}}:{{.Tag}}' | grep '^dayflow-no-ar-ops-fonte:' | xargs -r docker image rm >/dev/null 2>&1 || true
  rm -rf "$T"
  (( PAUSOU == 0 )) || docker exec dayflow-operador rm -f /var/lib/dayflow/estado/pausa >/dev/null 2>&1 || true
  exit "$resultado"
}
trap limpar EXIT INT TERM

export DAYFLOW_DIR='/opt/dayflow'
export DAYFLOW_ESTADO="$T/estado"
export DAYFLOW_SEGREDOS="$T/segredos"
export DAYFLOW_BACKUPS="$T/backups"
export DAYFLOW_PROJETO="$PROJETO"
export DAYFLOW_REDE_BORDA="$REDE"
export DAYFLOW_OPS_DIRS='/opt/dayflow /opt/tunel /opt/operador'
BIN="$DAYFLOW_DIR/bin"
# shellcheck disable=SC1091
source "$BIN/comum.sh"

publicar_versao() {
  local revisao="${1?revisão}" base_api="${2:?imagem da API}" base_web="${3:?imagem da web}"; shift 3
  local hash somente='' variante=''
  hash="$(hash_local)"
  while (( $# > 0 )); do
    case "$1" in --so-api|--so-web) somente="$1"; shift ;; --variante) variante="${2:?variante}"; shift 2 ;; *) falhar "argumento inválido $1" ;; esac
  done
  local servico base imagem labels
  for servico in api web; do
    [[ "$somente" == '--so-api' && "$servico" == web ]] && continue
    [[ "$somente" == '--so-web' && "$servico" == api ]] && continue
    base="$base_api"; [[ "$servico" == web ]] && base="$base_web"
    imagem="dayflow-no-ar-ops-fonte:${servico}-${revisao}${variante:+-$variante}"
    labels="LABEL dayflow.operacao=$hash"
    [[ -z "$revisao" ]] || labels="LABEL org.opencontainers.image.revision=$revisao dayflow.operacao=$hash"
    [[ -z "$variante" ]] || labels="$labels dayflow.teste-variante=$variante"
    printf 'FROM %s\n%s\n' "$base" "$labels" | docker build --provenance=false -q -t "$imagem" - >/dev/null
    # O nome local da tag sha-* é o mesmo que o operador usa; publicar não pode apagá-lo (no GHCR real não apagaria).
    local id_local
    id_local="$(docker image inspect --format '{{.Id}}' "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$revisao" 2>/dev/null || true)"
    docker tag "$imagem" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$revisao"
    docker tag "$imagem" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:main"
    docker push "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$revisao" >/dev/null
    docker push "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:main" >/dev/null
    docker image rm "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$revisao" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:main" >/dev/null
    [[ -z "$id_local" ]] || docker tag "$id_local" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$revisao"
  done
}

# 1. Coerência.
if ! grep -q '10.203.0.0/27' /opt/tunel/compose.yml || ! grep -q '10.203.0.16/28' /opt/tunel/compose.yml; then falhar 'sub-rede do túnel'; fi
if ! grep -q 'set_real_ip_from 10.203.0.2' /repo/web/nginx.conf || ! grep -q 'ipv4_address: 10.203.0.2' /opt/tunel/compose.yml; then falhar 'IP fixo divergente'; fi
mkdir -p "$DAYFLOW_ESTADO" "$DAYFLOW_SEGREDOS" "$DAYFLOW_BACKUPS"
printf 'DAYFLOW_TAG=sha-%040d\n' 0 > "$DAYFLOW_ESTADO/tag.env"
chmod 600 "$DAYFLOW_ESTADO/tag.env"
cat > "$DAYFLOW_SEGREDOS/app.env" <<'EOF'
GHCR_DONO=teste-local
DB_NAME=dayflow
DB_USERNAME=dayflow
DB_PASSWORD=teste
JWT_SEGREDO=teste
COOKIE_SEGURO=false
USUARIO_INICIAL_EMAIL=
USUARIO_INICIAL_SENHA=
USUARIO_INICIAL_NOME=
APP_URL_BASE=https://dayflow.exemplo.com
APP_EMAIL_REMETENTE=nao-responda@exemplo.com
MAIL_HOST=smtp.exemplo.invalid
MAIL_PORTA=587
MAIL_USUARIO=
MAIL_SENHA=
MAIL_AUTENTICACAO=true
MAIL_STARTTLS=true
API_XMX=512m
AVISO_EMAIL=alerta@exemplo.com
EOF
api_raiz="$(docker compose --env-file /repo/.env.example -f /repo/docker-compose.yml config --format json | jq -S '.services.api.environment | keys')"
api_prod="$(docker compose --env-file "$DAYFLOW_SEGREDOS/app.env" --env-file "$DAYFLOW_ESTADO/tag.env" -f /opt/dayflow/compose.yml config --format json | jq -S '.services.api.environment | keys')"
igual "$api_prod" "$api_raiz" 'chaves da API divergentes'
prod_config="$(docker compose --env-file "$DAYFLOW_SEGREDOS/app.env" --env-file "$DAYFLOW_ESTADO/tag.env" -f /opt/dayflow/compose.yml config --format json)"
[[ "$(jq '[.services[] | has("ports")] | any' <<< "$prod_config")" == false ]] || falhar 'porta no compose de produção'
[[ "$(jq '[.services[] | has("container_name")] | any' <<< "$prod_config")" == false ]] || falhar 'container_name no compose de produção'
[[ "$(jq -r '.services.api.pull_policy, .services.web.pull_policy' <<< "$prod_config")" == $'never\nnever' ]] || falhar 'pull_policy de produção'
op_config="$(OPERADOR_TAG=teste docker compose -f /opt/operador/compose.yml config --format json)"
[[ "$(jq -r '.services.operador.read_only' <<< "$op_config")" == true && "$(jq -c '.services.operador.cap_drop' <<< "$op_config")" == '["ALL"]' ]] || falhar 'endurecimento do operador'
if grep -q '^name:' /opt/dayflow/compose.yml || grep -q '^name:' /opt/operador/compose.yml; then falhar 'name indevido no compose'; fi
igual "$(hash_local)" "$(bash /repo/ops/producao/bin/hash-dos-arquivos.sh /repo/ops/producao /repo/ops/tunel /repo/ops/operador)" 'hash de operação divergente'
ok '1 coerência'

# 2. Ambiente, registro e segredos isolados.
if [[ -n "$(docker ps -q --filter name='^dayflow-operador$')" ]]; then
  if ! docker exec dayflow-operador test -e /var/lib/dayflow/estado/pausa; then docker exec dayflow-operador touch /var/lib/dayflow/estado/pausa; PAUSOU=1; fi
  docker exec dayflow-operador flock -w 900 /var/lib/dayflow/estado/trava true || falhar 'trava da produção'
fi
FOTO_ANTES="$(foto_producao)"
touch /opt/dayflow/x 2>/dev/null && falhar 'rootfs não está somente leitura'
touch "$T/x" || falhar 'tmpfs não aceita escrita'
docker run -d --name "$REGISTRO_NOME" -p 127.0.0.1::5000 registry:3.1.4 >/dev/null
porta="$(docker port "$REGISTRO_NOME" 5000/tcp | sed 's/.*://')"
ip_registro="$(docker inspect --format '{{(index .NetworkSettings.Networks "bridge").IPAddress}}' "$REGISTRO_NOME")"
export DAYFLOW_REGISTRO="127.0.0.1:$porta"
export DAYFLOW_REGISTRO_API="http://$ip_registro:5000"
for tentativa in $(seq 1 30); do curl -fsS "$DAYFLOW_REGISTRO_API/v2/" >/dev/null && break; (( tentativa == 30 )) && falhar 'registro local não respondeu'; sleep 1; done
rm -f "$DAYFLOW_SEGREDOS/app.env"
codigo 0 bash "$BIN/gerar-env.sh" --url-base https://dayflow.exemplo.com --remetente nao-responda@exemplo.com --ghcr-dono teste-local --aviso alerta@exemplo.com --mail-host smtp.exemplo.invalid >/dev/null
codigo 2 bash "$BIN/gerar-env.sh" --url-base https://dayflow.exemplo.com --remetente nao-responda@exemplo.com --ghcr-dono teste-local --aviso alerta@exemplo.com >/dev/null
printf 'usuario@exemplo.com\n' | bash "$BIN/gravar-segredo.sh" smtp-usuario >/dev/null
printf 'senha-ficticia-de-teste-123\n' | bash "$BIN/gravar-segredo.sh" smtp-senha >/dev/null
antes_app="$(sha256sum "$DAYFLOW_SEGREDOS/app.env")"; codigo 2 bash -c "printf 'tem espaço\\n' | bash '$BIN/gravar-segredo.sh' smtp-senha" >/dev/null; igual "$(sha256sum "$DAYFLOW_SEGREDOS/app.env")" "$antes_app" 'segredo inválido alterou app.env'
codigo 0 bash "$BIN/gravar-segredo.sh" vapid >/dev/null
publica="$(grep '^VAPID_CHAVE_PUBLICA=' "$DAYFLOW_SEGREDOS/app.env" | cut -d= -f2-)"; [[ "$publica" =~ ^B[A-Za-z0-9_-]{86}$ ]] || falhar 'chave pública VAPID'
grep -q '^VAPID_CHAVE_PRIVADA=[A-Za-z0-9_-]\{90,\}$' "$DAYFLOW_SEGREDOS/app.env" || falhar 'chave privada VAPID'
antes_app="$(sha256sum "$DAYFLOW_SEGREDOS/app.env")"; codigo 2 bash "$BIN/gravar-segredo.sh" vapid >/dev/null; igual "$(sha256sum "$DAYFLOW_SEGREDOS/app.env")" "$antes_app" 'vapid sem --trocar alterou app.env'
codigo 0 bash "$BIN/gravar-segredo.sh" vapid --trocar >/dev/null; [[ "$(grep -c '^VAPID_CHAVE_' "$DAYFLOW_SEGREDOS/app.env")" == 2 ]] || falhar 'chaves VAPID duplicadas'
nao_contem "$(bash "$BIN/gravar-segredo.sh" vapid --trocar 2>&1)" "$(grep '^VAPID_CHAVE_PRIVADA=' "$DAYFLOW_SEGREDOS/app.env" | cut -d= -f2-)" 'vapid mostrou a chave'
age-keygen -pq=false -o "$T/chave.age" >/dev/null; age-keygen -y "$T/chave.age" | bash "$BIN/gravar-segredo.sh" destinatario-backup >/dev/null
igual "$(stat -c '%a' "$DAYFLOW_SEGREDOS")" 700 'permissão dos segredos'; igual "$(stat -c '%a' "$DAYFLOW_SEGREDOS/app.env")" 600 'permissão do app.env'; igual "$(stat -c '%a' "$DAYFLOW_ESTADO/tag.env")" 600 'permissão do tag.env'; igual "$(stat -c '%a' "$DAYFLOW_BACKUPS")" 700 'permissão dos backups'
redes_docker="$(docker network ls -q | while read -r rede; do docker network inspect "$rede" --format '{{range .IPAM.Config}}{{.Subnet}}{{end}}'; done)"
if [[ "$redes_docker" == *'10.203.0.'* ]]; then
  X='10.203.1'; M=30; modo='reduzido'
else
  X='10.203.0'; M=31; modo='completo'
fi
[[ "$modo" != reduzido || "${CI:-}" != true ]] || falhar 'CI não pode executar no modo reduzido'
docker network create --subnet "$X.0/27" --ip-range "$X.16/28" "$REDE" >/dev/null
ok "modo $modo"
ok '2 ambiente'

# 3 e 4. Primeiro deploy e mesmo digest.
A="$(printf 'a%.0s' {1..40})"; B="$(printf 'b%.0s' {1..40})"; C="$(printf 'c%.0s' {1..40})"; D="$(printf 'd%.0s' {1..40})"; E="$(printf 'e%.0s' {1..40})"; F="$(printf 'f%.0s' {1..40})"; U="$(printf '1%.0s' {1..40})"
publicar_versao "$A" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE"
saida="$(codigo 0 bash "$BIN/sondar.sh")"; contem "$saida" implantado 'primeiro deploy'; igual "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "sha-$A" 'tag A'
digest_a_api="$(digest_remoto api main)"; digest_a_web="$(digest_remoto web main)"; contem "$(cat "$DAYFLOW_ESTADO/implantado")" "$digest_a_api $digest_a_web" 'estado A'
[[ -z "$(bash "$BIN/dc.sh" ps --format json | jq -r '.[].Publishers[]? // empty')" ]] || falhar 'porta publicada'
ok '3 primeiro deploy'
ids_antes="$(bash "$BIN/dc.sh" ps -q | sort)"; backups_antes="$(find "$DAYFLOW_BACKUPS" -type f | wc -l)"
saida="$(codigo 0 bash "$BIN/sondar.sh")"; contem "$saida" 'nada novo' 'digest repetido'; nao_contem "$saida" 'implantar:' 'digest repetido implantou'; igual "$(bash "$BIN/dc.sh" ps -q | sort)" "$ids_antes" 'contêiner mudou'; igual "$(find "$DAYFLOW_BACKUPS" -type f | wc -l)" "$backups_antes" 'backup indevido'
ok '4 mesmo digest'

# 5 e 6. Hash divergente, publicação transitória e rótulo ausente.
publicar_versao "$D" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE"
docker build --provenance=false -q -t dayflow-no-ar-ops-fonte:api-d-hash - <<EOF >/dev/null
FROM $IMAGEM_API_BASE
LABEL org.opencontainers.image.revision=$D dayflow.operacao=$(printf '0%.0s' {1..64})
EOF
docker tag dayflow-no-ar-ops-fonte:api-d-hash "$DAYFLOW_REGISTRO/teste-local/dayflow-api:main"; docker push "$DAYFLOW_REGISTRO/teste-local/dayflow-api:main" >/dev/null; docker image rm "$DAYFLOW_REGISTRO/teste-local/dayflow-api:main" >/dev/null
saida="$(codigo 3 bash "$BIN/sondar.sh")"; contem "$saida" 'operador desatualizado' 'hash divergente'; contem "$saida" 'aviso não enviado' 'aviso de hash'; igual "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "sha-$A" 'hash alterou tag'
saida="$(codigo 0 bash "$BIN/sondar.sh")"; contem "$saida" 'recusada antes' 'recusa não memorizada'
ok '5 hash divergente'
publicar_versao "$E" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE" --so-api; publicar_versao "$F" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE" --so-web
saida="$(codigo 4 bash "$BIN/sondar.sh")"; contem "$saida" 'publicação em andamento' 'revisões diferentes'; nao_contem "$saida" 'aviso não enviado' 'aviso prematuro'
saida="$(DAYFLOW_TRANSITORIO_AVISO=0 codigo 4 bash "$BIN/sondar.sh")"; contem "$saida" 'aviso não enviado' 'teto transitório'; saida="$(DAYFLOW_TRANSITORIO_AVISO=0 codigo 4 bash "$BIN/sondar.sh")"; nao_contem "$saida" 'aviso não enviado' 'aviso transitório repetido'
publicar_versao '' "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE"; saida="$(codigo 9 bash "$BIN/sondar.sh")"; contem "$saida" 'aviso não enviado' 'rótulo ausente'; [[ ! -e "$DAYFLOW_ESTADO/transitorio-desde" && ! -e "$DAYFLOW_ESTADO/transitorio-avisado" ]] || falhar 'estado transitório não foi limpo'
ok '6 publicação transitória e rótulo ausente'

# 7. IP real: só o IP fixo da borda pode fornecer CF-Connecting-IP.
pedir() {
  local rede="${1:?rede}" ip="${2:-}" destino="${3:?destino}" cliente="${4:?cliente}" email="${5:?email}" ips=()
  [[ -z "$ip" ]] || ips=(--ip "$ip")
  docker run --rm --network "$rede" "${ips[@]}" --entrypoint sh "$IMAGEM_WEB_BASE" -c "(wget -q -S -O /dev/null --header='Content-Type: application/json' --header='CF-Connecting-IP: $cliente' --post-data='{\"nome\":\"Ana\",\"email\":\"$email\",\"senha\":\"senha-de-teste-123\"}' '$destino' 2>&1 || true) | awk '/^ *HTTP\\// { c=\$2 } END { print c }'"
}
for n in $(seq 1 10); do igual "$(pedir "$REDE" "$X.2" http://dayflow-web/api/auth/cadastrar 203.0.113.7 "fixo-a-$n@teste.local")" 202 'cadastro do IP real'; done
igual "$(pedir "$REDE" "$X.2" http://dayflow-web/api/auth/cadastrar 203.0.113.7 fixo-a-11@teste.local)" 429 'limite do IP real'
segundo=202; [[ "$modo" == reduzido ]] && segundo=429
igual "$(pedir "$REDE" "$X.2" http://dayflow-web/api/auth/cadastrar 203.0.113.8 fixo-b@teste.local)" "$segundo" 'confiança da borda'
for n in $(seq 1 10); do igual "$(pedir "$REDE" "$X.3" http://dayflow-web/api/auth/cadastrar 203.0.113.$((20+n)) "forjado-$n@teste.local")" 202 'cabeçalho forjado'; done
igual "$(pedir "$REDE" "$X.3" http://dayflow-web/api/auth/cadastrar 203.0.113.99 forjado-11@teste.local)" 429 'limite do IP não confiável'
for n in $(seq 1 10); do igual "$(pedir "${PROJETO}_interna" '' http://web/api/auth/cadastrar 203.0.113.$((40+n)) "interno-$n@teste.local")" 202 'cabeçalho da rede interna'; done
igual "$(pedir "${PROJETO}_interna" '' http://web/api/auth/cadastrar 203.0.113.99 interno-11@teste.local)" 429 'limite da rede interna'
ok '7 IP real e cabeçalho forjado'

# 8 a 11. Backup cifrado, aviso, restauração descartável e retenção.
codigo 0 bash "$BIN/backup.sh" diario --sem-envio >/dev/null
dump="$(find "$DAYFLOW_BACKUPS" -name '*-diario.dump.age' | LC_ALL=C sort | tail -n 1)"; [[ -n "$dump" ]] || falhar 'dump diário ausente'; cabecalho="$(head -n 1 "$dump")"; [[ "$cabecalho" == 'age-encryption.org/v1' ]] || falhar 'dump sem cifra'; igual "$(stat -c '%a' "$dump")" 600 'modo do dump'
contagens="${dump%.dump.age}.contagens"; grep -q "^usuarios|$M$" "$contagens" || falhar 'contagens do dump'
DAYFLOW_INSTANTE_TESTE=20261214T041500Z codigo 0 bash "$BIN/backup.sh" diario --sem-envio >/dev/null
DAYFLOW_INSTANTE_TESTE=20261214T041500Z codigo 0 bash "$BIN/backup.sh" diario --sem-envio >/dev/null
[[ -s "$DAYFLOW_BACKUPS/dayflow-20261214T041500Z-diario.dump.age" && -s "$DAYFLOW_BACKUPS/dayflow-20261214T041500Z.2-diario.dump.age" ]] || falhar 'nome único do backup'
saida="$(codigo 4 bash "$BIN/backup.sh" diario)"; nao_contem "$saida" oraclecloud 'URL de backup vazou'
codigo 2 bash "$BIN/backup.sh" --reenviar ../segredos/app.env >/dev/null
ok '8 backup e nome único'
saida="$(codigo 1 bash "$BIN/avisar-falha.sh" teste "$DAYFLOW_ESTADO/log-implantar.txt")"; contem "$saida" 'aviso não enviado' 'falha de aviso'; nao_contem "$saida" senha-ficticia 'senha no aviso'
ok '9 aviso de falha'
codigo 0 bash /repo/ops/backup/restaurar-teste.sh "$dump" "$T/chave.age" "$contagens" >/dev/null
ok '10 restauração de teste'
for n in $(seq -w 0 15); do : > "$DAYFLOW_BACKUPS/dayflow-202001010000${n}Z-diario.dump.age"; done
codigo 4 bash "$BIN/backup.sh" diario >/dev/null
igual "$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | wc -l)" 14 'retenção diária'
ok '11 retenção antes do envio'

# 12 e 13. Versão sem saúde reverte e versão local é idempotente.
publicar_versao "$B" "$IMAGEM_WEB_BASE" "$IMAGEM_WEB_BASE"
saida="$(DAYFLOW_ESPERA_SAUDE=60 codigo 1 bash "$BIN/sondar.sh")"; contem "$saida" revertido 'reversão B'; igual "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "sha-$A" 'tag depois da reversão'; [[ -f "$DAYFLOW_ESTADO/ultimo-deploy.log" ]] || falhar 'log de reversão'; [[ -n "$(find "$DAYFLOW_BACKUPS" -name '*-pre-deploy-bbbbbbb.dump.age')" ]] || falhar 'backup pré-deploy B'
saida="$(codigo 0 bash "$BIN/sondar.sh")"; contem "$saida" 'recusada antes' 'recusa B'
saida="$(codigo 0 bash "$BIN/implantar.sh" --local "$A")"; contem "$saida" 'já está nessa versão' 'idempotência manual'
ok '12 reversão e 13 idempotência manual'

# 14 e 14b. Nova revisão limpa só seu repositório; digest novo da mesma revisão é ignorado.
publicar_versao "$C" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE"; codigo 0 bash "$BIN/sondar.sh" >/dev/null
igual "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "sha-$C" 'tag C'; igual "$(cat "$DAYFLOW_ESTADO/tag-anterior")" "sha-$A" 'anterior A'
for servico in api web; do docker image inspect "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$A" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$C" >/dev/null || falhar 'tags A/C'; ! docker image inspect "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$B" >/dev/null 2>&1 || falhar 'tag B preservada'; done
ok '14 deploy por digest e limpeza'
ids_antes="$(for servico in api web; do docker image inspect --format '{{.Id}}' "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$C" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$A"; done)"; ps_antes="$(bash "$BIN/dc.sh" ps -q | sort)"; pre_antes="$(find "$DAYFLOW_BACKUPS" -name '*-pre-deploy-*.dump.age' | wc -l)"; digest_antes="$(digest_remoto api main)"
publicar_versao "$C" "$IMAGEM_API_BASE" "$IMAGEM_WEB_BASE" --variante 2; digest_depois="$(digest_remoto api main)"; [[ "$digest_antes" != "$digest_depois" ]] || falhar 'variante sem novo digest'
saida="$(codigo 0 bash "$BIN/sondar.sh")"; contem "$saida" 'mesma revisão' 'digest novo'; contem "$saida" ignorada 'digest novo não ignorado'; igual "$(for servico in api web; do docker image inspect --format '{{.Id}}' "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$C" "$DAYFLOW_REGISTRO/teste-local/dayflow-$servico:sha-$A"; done)" "$ids_antes" 'tag reapontada'; igual "$(bash "$BIN/dc.sh" ps -q | sort)" "$ps_antes" 'contêiner trocado'; igual "$(find "$DAYFLOW_BACKUPS" -name '*-pre-deploy-*.dump.age' | wc -l)" "$pre_antes" 'backup no digest ignorado'; grep -q cccccc "$DAYFLOW_ESTADO/mesma-revisao.log" || falhar 'log da mesma revisão'
ok '14b mesma revisão com digest novo'

# 15. O banco alterado durante uma tentativa revertida produz saída 8.
publicar_versao "$U" "$IMAGEM_WEB_BASE" "$IMAGEM_WEB_BASE"
DAYFLOW_ESPERA_SAUDE=60 bash "$BIN/sondar.sh" > "$T/u.out" 2>&1 & pid_u=$!
for tentativa in $(seq 1 90); do [[ "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" == "sha-$U" ]] && break; sleep 1; done
igual "$(awk -F= '$1 == "DAYFLOW_TAG" { print $2 }' "$DAYFLOW_ESTADO/tag.env")" "sha-$U" 'versão U não iniciou'
bash "$BIN/dc.sh" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "insert into flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) select max(installed_rank) + 1, '\''9999'\'', '\''teste'\'', '\''SQL'\'', '\''V9999__teste.sql'\'', null, current_user, now(), 0, true from flyway_schema_history"' >/dev/null
set +e; wait "$pid_u"; rc_u=$?; set -e; igual "$rc_u" 8 'saída de banco alterado'; grep -q 'pre-deploy-1111111' "$T/u.out" || falhar 'backup não citado na saída 8'
bash "$BIN/dc.sh" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "delete from flyway_schema_history where version = '\''9999'\''"' >/dev/null
ok '15 banco alterado na reversão'

# 16. Restauração na produção de teste, sem deixar dump em claro.
igual "$(pedir "$REDE" "$X.4" http://dayflow-web/api/auth/cadastrar 203.0.113.9 antes-restaurar@teste.local)" 202 'cadastro antes da restauração'
age -d -i "$T/chave.age" "$dump" | codigo 0 bash "$BIN/restaurar.sh" --confirmo >/dev/null
codigo 2 bash "$BIN/restaurar.sh" >/dev/null
[[ -z "$(find "$DAYFLOW_BACKUPS" -name 'restauracao-*.dump')" ]] || falhar 'dump claro persistiu'
grep -q "^usuarios|$M$" <(bash "$BIN/dc.sh" exec -T db sh -c 'psql -At -F"|" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < /opt/dayflow/sql/contagens.sql) || falhar 'contagem não restaurada'
ok '16 restauração na produção de teste'

# 17. A trava impede deploy concorrente.
flock "$DAYFLOW_ESTADO/trava" sleep 60 & pid_trava=$!
codigo 6 env DAYFLOW_ESPERA_TRAVA=2 bash "$BIN/implantar.sh" --local "$C" >/dev/null
kill "$pid_trava"; wait "$pid_trava" 2>/dev/null || true
ok '17 trava'

# 18. O laço respeita pausa e executa um diário atrasado uma vez.
touch "$DAYFLOW_ESTADO/pausa"; saida="$(codigo 0 bash "$BIN/operador.sh" --uma-vez)"; contem "$saida" pausado 'pausa do operador'; rm -f "$DAYFLOW_ESTADO/pausa"
diarios_antes="$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort)"
saida="$(DAYFLOW_DIARIO_TENTATIVAS=1 DAYFLOW_DATA_LOCAL=2026-12-14 DAYFLOW_HORA_LOCAL=0420 codigo 0 bash "$BIN/operador.sh" --uma-vez)"; contem "$saida" 'aviso não enviado' 'aviso do diário'; [[ "$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort)" != "$diarios_antes" ]] || falhar 'diário não executado'; igual "$(cat "$DAYFLOW_ESTADO/ultimo-diario")" 2026-12-14 'data do diário'
[[ $(( $(date +%s) - $(date -d "$(cat "$DAYFLOW_ESTADO/batimento")" +%s) )) -lt 60 ]] || falhar 'batimento antigo'
diarios_depois="$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort)"
DAYFLOW_DATA_LOCAL=2026-12-14 DAYFLOW_HORA_LOCAL=0430 codigo 0 bash "$BIN/operador.sh" --uma-vez >/dev/null; igual "$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort)" "$diarios_depois" 'dois diários no mesmo dia'
DAYFLOW_DATA_LOCAL=2026-12-15 DAYFLOW_HORA_LOCAL=0400 codigo 0 bash "$BIN/operador.sh" --uma-vez >/dev/null; igual "$(find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort)" "$diarios_depois" 'diário antes de 04:15'
ok '18 laço do operador'

# 18b. O diário espera o banco, tenta de novo no mesmo dia, reenvia o mesmo arquivo e avisa uma vez por dia.
# Envio e aviso são falsos: a função exportada vale nos scripts chamados daqui. Com $T/envio-falha, o envio falha.
export T
# shellcheck disable=SC2317,SC2329 # chamada pelos scripts filhos
curl() {
  case " $* " in
    *' --ssl-reqd '*) cat >> "$T/avisos" ;;
    *' -T '*) cat >> "$T/envios"; [[ ! -e "$T/envio-falha" ]] || return 22 ;;
    *) command curl "$@" ;;
  esac
}
export -f curl
printf 'https://objectstorage.regiao-ficticia-1.oraclecloud.com/p/ficticio/n/teste/b/teste/o/\n' > "$DAYFLOW_SEGREDOS/par-backup.url"
: > "$T/avisos"; : > "$T/envios"
diario() { DAYFLOW_DATA_LOCAL="${1:?data}" DAYFLOW_HORA_LOCAL=0420 codigo 0 bash "$BIN/operador.sh" --uma-vez; }
diarios() { find "$DAYFLOW_BACKUPS" -name 'dayflow-*-diario.dump.age' | LC_ALL=C sort; }
avisos() { grep -c '^Subject: ' "$T/avisos" || true; }
feito() { cat "$DAYFLOW_ESTADO/ultimo-diario"; }

# O banco sobe durante a primeira tentativa.
bash "$BIN/dc.sh" stop db >/dev/null 2>&1; rm -f "$DAYFLOW_ESTADO/log-backup.txt"; antes="$(diarios)"
DAYFLOW_ESPERA_BANCO=120 diario 2026-12-16 > "$T/diario.out" & pid_diario=$!
for tentativa in $(seq 1 60); do [[ -e "$DAYFLOW_ESTADO/log-backup.txt" ]] && break; (( tentativa == 60 )) && falhar 'diário não começou'; sleep 1; done
sleep 5; kill -0 "$pid_diario" 2>/dev/null || falhar 'diário não esperou o banco'
bash "$BIN/dc.sh" start db >/dev/null 2>&1; wait "$pid_diario"
saida="$(cat "$T/diario.out")"; contem "$saida" 'backup diário concluído' 'diário com o banco subindo'; nao_contem "$saida" falhou 'diário falhou com o banco subindo'
igual "$(feito)" 2026-12-16 'data do diário depois da espera'; [[ "$(diarios)" != "$antes" ]] || falhar 'diário sem arquivo depois da espera'

# O banco só fica pronto depois da primeira tentativa: respeita o intervalo e conclui no mesmo dia, sem aviso.
bash "$BIN/dc.sh" stop db >/dev/null 2>&1
saida="$(DAYFLOW_ESPERA_BANCO=2 diario 2026-12-17)"; contem "$saida" 'tentativa 1 de 6' 'primeira tentativa'; igual "$(feito)" 2026-12-16 'dia marcado antes de dar certo'
contem "$(cat "$DAYFLOW_ESTADO/log-backup.txt")" 'o banco não aceitou conexões' 'motivo da falha'
bash "$BIN/dc.sh" start db >/dev/null 2>&1
saida="$(diario 2026-12-17)"; nao_contem "$saida" 'backup diário' 'tentativa antes do intervalo'; igual "$(feito)" 2026-12-16 'dia marcado antes do intervalo'
printf '2026-12-17 1 0\n' > "$DAYFLOW_ESTADO/diario-tentativas"
saida="$(diario 2026-12-17)"; contem "$saida" 'backup diário concluído' 'segunda tentativa'; igual "$(feito)" 2026-12-17 'data depois da segunda tentativa'
[[ ! -e "$DAYFLOW_ESTADO/diario-tentativas" ]] || falhar 'tentativas não foram zeradas'; igual "$(avisos)" 0 'aviso sem necessidade'

# Falha até o limite: um aviso só, nenhum arquivo e nenhuma tentativa a mais no dia.
bash "$BIN/dc.sh" stop db >/dev/null 2>&1; antes="$(diarios)"
export DAYFLOW_ESPERA_BANCO=1 DAYFLOW_DIARIO_TENTATIVAS=3 DAYFLOW_DIARIO_INTERVALO=0
for n in 1 2 3; do
  igual "$(avisos)" 0 'aviso antes do limite'
  saida="$(diario 2026-12-18)"; contem "$saida" "tentativa $n de 3" 'contagem das tentativas'
done
igual "$(avisos)" 1 'aviso no limite'; contem "$(cat "$T/avisos")" '3 de 3 tentativas' 'texto do aviso'; igual "$(feito)" 2026-12-18 'dia encerrado no limite'
saida="$(diario 2026-12-18)"; nao_contem "$saida" 'backup diário' 'tentativa depois do limite'; igual "$(avisos)" 1 'aviso repetido'; igual "$(diarios)" "$antes" 'arquivo de diário sem banco'

# Dia interrompido no meio das tentativas: a primeira falha do dia seguinte avisa, e o limite não repete o aviso.
diario 2026-12-19 >/dev/null; igual "$(avisos)" 1 'aviso no dia interrompido'
diario 2026-12-20 >/dev/null; igual "$(avisos)" 2 'aviso depois do dia interrompido'
diario 2026-12-20 >/dev/null; diario 2026-12-20 >/dev/null; igual "$(avisos)" 2 'segundo aviso no mesmo dia'; igual "$(feito)" 2026-12-20 'dia seguinte encerrado no limite'
unset DAYFLOW_ESPERA_BANCO

# Falha só no envio: o mesmo arquivo é reenviado, sem outra cópia.
bash "$BIN/dc.sh" start db >/dev/null 2>&1; antes="$(diarios)"; : > "$T/envios"; touch "$T/envio-falha"
saida="$(diario 2026-12-21)"; contem "$saida" 'código 4 (tentativa 1 de 3)' 'falha de envio'; depois="$(diarios)"; [[ "$depois" != "$antes" ]] || falhar 'arquivo local ausente na falha de envio'
diario 2026-12-21 >/dev/null; igual "$(diarios)" "$depois" 'cópia repetida na falha de envio'
rm -f "$T/envio-falha"; saida="$(diario 2026-12-21)"; contem "$saida" 'backup diário concluído' 'reenvio'
igual "$(diarios)" "$depois" 'cópia repetida no reenvio'; igual "$(wc -l < "$T/envios")" 3 'quantidade de envios'; igual "$(sort -u "$T/envios" | wc -l)" 1 'arquivo reenviado diferente'
igual "$(feito)" 2026-12-21 'data depois do reenvio'; igual "$(avisos)" 2 'aviso com reenvio concluído'
unset DAYFLOW_DIARIO_TENTATIVAS DAYFLOW_DIARIO_INTERVALO; unset -f curl
ok '18b espera, novas tentativas e aviso único do diário'

# 19. O teste não modificou recursos da produção.
igual "$(foto_producao)" "$FOTO_ANTES" 'produção tocada pelo teste'
ok '19 produção intocada'
