# Operação do DayFlow

## Visão

```text
Cloudflare → túnel → borda-cloudflare → web → interna → API → banco
                                  operador → Docker, registro, backup e SMTP
```

O servidor precisa de Docker Engine ou Docker Desktop. No Desktop, ele deve iniciar com o login e o computador não pode suspender quando estiver ligado à tomada. O compose de produção não publica portas; o túnel faz somente conexões de saída.

## Proibido neste Docker

- L1. Nenhum `prune`: `docker system prune`, `docker image prune`, `docker container prune`, `docker volume prune`, `docker network prune` ou `docker builder prune`, com ou sem opções.
- L2. Nenhum `docker compose down`, `stop`, `rm` ou `down -v` nos projetos `dayflow-prod`, `dayflow-operador` e `tunel` fora deste runbook.
- L3. Nenhum `docker rm`, `docker volume rm`, `docker network rm` ou `docker image rm` em `dayflow-operador`, `dayflow-prod_*`, `dayflow-operador-*`, `borda-cloudflare`, `tunel-*`, `dayflow-operador:*` ou `ghcr.io/*/dayflow-*` fora do runbook.
- L4. No Docker Desktop, nunca usar Clean / Purge data, Reset to factory defaults, desinstalar ou mover a imagem de disco sem backup e migração. Essas ações apagam todos os volumes; a proteção é o backup no bucket.
- L5. Nunca sair do Docker Desktop nem desligar sua inicialização automática, salvo manutenção combinada.

## Layout e instalação

O operador usa os volumes externos `dayflow-operador-estado`, `dayflow-operador-segredos` e `dayflow-operador-backups`; crie-os uma vez com `docker volume create`. No clone de produção, monte a imagem com `docker build -t dayflow-operador:sha-<commit> -f ops/operador/Dockerfile ops` e suba `docker compose -p dayflow-operador -f ops/operador/compose.yml up -d` com `OPERADOR_TAG=sha-<commit>`. Quando `ops/producao`, `ops/tunel` ou `ops/operador` mudam, reconstrua o operador a partir da `main` antes do próximo deploy (a sonda recusa as imagens novas com o código 3).

Os comandos passam pelo operador: `docker exec dayflow-operador dayflow <comando>`. Use `dayflow dc ps` para estado, `dayflow sondar --de-novo` para tentar outra vez uma versão recusada e `dayflow implantar --local <sha>` para voltar a uma versão disponível localmente. Depois de uma reversão manual, apague `estado/implantado` para voltar a acompanhar o canal principal.

## Backup e restauração

O operador faz backup diário, retém 14 diários e 5 pré-operações localmente e envia o arquivo cifrado. Para testar um arquivo fora da produção, execute `bash ops/backup/restaurar-teste.sh <dump> <chave> [contagens]`.

Para restaurar na produção, pause a sonda e use um shell que preserve bytes: `age -d -i <chave> <arquivo> | docker exec -i dayflow-operador dayflow restaurar --confirmo`. No Windows, use Git Bash para esse pipe, nunca o PowerShell 5.1.

Uma migração é aditiva somente se cria tabela, índice não único ou coluna nula/com valor padrão. A saída 8 do deploy indica que uma tentativa revertida alterou o banco: avalie essa regra e restaure o backup pré-deploy quando necessário.

## Segredos e diagnóstico

O dono registra dados confidenciais com `docker exec -it dayflow-operador dayflow segredo <nome>`. As chaves das notificações push são geradas dentro do operador com `docker exec -it dayflow-operador dayflow segredo vapid` (nada é colado nem exibido). Depois de gerar, recrie a API com `docker exec dayflow-operador dayflow dc up -d api`. Sem as chaves, o sistema funciona sem push. `dayflow segredo vapid --trocar` gera outro par: todos os aparelhos precisam ativar as notificações de novo. O operador não exibe arquivos de segredo. Os códigos do deploy são: 0 concluído, 1 revertido, 2 configuração/uso inválido, 3 operação desatualizada, 4 transitório, 5 backup pré-deploy falhou, 6 trava, 7 reversão falhou, 8 banco alterado, 9 rótulo inválido. A sonda usa também 10 para registro indisponível.

Se houver 502 após reinício, aguarde a resolução DNS interna do nginx; para `DAYFLOW_TAG` ausente, use sempre `dayflow dc`; se o pacote estiver privado, torne-o público; se o envio do backup falhar, atualize a URL de escrita; se chegar aviso de operador desatualizado, reconstrua a imagem do operador.

Quando a sessão da camada de acesso vencer no PWA, a aplicação tenta passar pela borda uma vez. Links de e-mail precisam abrir no navegador já autorizado. Para migrar a um servidor Linux, pare a produção no PC, faça backup, restaure no novo servidor, suba o túnel lá e só então remova o ambiente antigo.
