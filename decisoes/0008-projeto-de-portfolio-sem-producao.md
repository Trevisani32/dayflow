# ADR 0008 — Projeto de portfólio, sem produção

- **Status:** Aceito; a parte "sem produção" (Fatia 02 e imagens arm64) foi substituída pelo [ADR 0011](0011-publicacao-para-a-familia.md) em 2026-12-14, e a saída da Fatia 08 (push e resumo do dia) foi substituída em 2026-12-16: com o servidor público do ADR 0011, a Fatia 08 volta para depois da 07.
- **Data:** 2026-12-11

## Contexto

O plano original colocava o DayFlow no ar na Fatia 02:
- uma VM ARM gratuita, atrás de um túnel e de uma camada de acesso da Cloudflare;
- deploy pela CI;
- backup diário do banco.

Também previa notificações push na Fatia 08.

Em 2026-12-11 o projeto passou a ser **só de portfólio**. Não vai existir uma instância
em produção com usuários reais.

## Decisão

- **Sem produção:** saem a Fatia 02 (servidor, domínio, deploy e backup) e a Fatia 08
  (push e resumo do dia), porque o push precisa de um servidor público com HTTPS. As
  outras fatias continuam.
- *Substituído em 2026-12-16:* a Fatia 08 voltou (ver Status).
- **Repositório público**, com dados fictícios.
- **O Docker Compose continua**, como no Flux:
  - o `docker-compose.yml` sobe o sistema inteiro em containers (banco, API e web com
    nginx);
  - o `docker-compose.e2e.yml` publica a porta da web e liga o Mailpit;
  - é por eles que a CI roda o e2e.
- **Saem as imagens `arm64` da CI**, que só existiam para o servidor ARM.
- **O fluxo de contas continua completo:** cadastro, confirmação de e-mail e "esqueci a
  senha". Os e-mails chegam ao Mailpit em dev e no e2e.

## Alternativas consideradas

- **Manter o plano de produção:** descartada, porque não haverá usuários reais.
- **Apagar o compose do sistema inteiro, os Dockerfiles e o nginx:** descartada. O e2e
  depende deles, e sem eles ele teria de rodar contra os servidores de desenvolvimento,
  ficando mais lento e mais frágil.

## Consequências

- Nenhum segredo real existe: o `.env.example` traz só valores fictícios.
- As pendências de segurança que dependiam do proxy de produção, como o IP real do
  cliente atrás da CDN, ficam registradas no [ADR 0006](0006-acesso-por-cadastro-com-confirmacao-de-email.md)
  e não são implementadas.
- Se um dia o sistema for publicado, um ADR novo define servidor, deploy, e-mail e
  backup.
