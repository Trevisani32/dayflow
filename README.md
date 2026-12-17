# DayFlow — organização pessoal e do trabalho

[![CI](https://github.com/Trevisani32/dayflow/actions/workflows/ci.yml/badge.svg)](https://github.com/Trevisani32/dayflow/actions/workflows/ci.yml)

Sistema web para organizar a vida pessoal e o trabalho em espaços: o Pessoal e um ou mais trabalhos, cada um com a sua cor. Projeto de portfólio, com dados fictícios. Uma instância privada, atrás de login, atende a família.

Em construção.

## O que já funciona

- Cadastro com confirmação de e-mail, login e "esqueci a senha"
- Espaços Pessoal e Trabalho, com vários trabalhos (criar, renomear, arquivar e reativar)
- Quadro de atividades com arrastar, checklist, etiquetas, prazos e atrasadas destacadas
- Hoje com as atividades do dia, a semana e os próximos eventos
- Calendário com visões mês, semana e agenda, eventos que se repetem e os prazos das atividades
- Quadro de avisos com cores, validade e os fixados no Hoje
- Checklists avulsas para reusar: compras, malas, documentos
- Metas por etapas ou por número, com gráfico de evolução, agrupadas em sonhos
- Finanças do Pessoal: categorias em dois níveis, lançamentos, contas fixas no calendário e no Hoje, orçamento e gráficos
- Desempenho: tempo com cronômetro e lançamentos, reuniões da agenda, entregas, gráficos por semana e um painel para o Pessoal e cada trabalho
- Lembretes por push no celular e no computador, com o resumo do dia
- Aparência de cada pessoa: tema claro, escuro ou automático, cores, fonte, cantos e imagem de fundo
- Busca rápida (Ctrl+K)
- PWA instalável

As fatias planejadas estão feitas; o espaço do casal foi adiado. Veja as fatias em [produto.md](produto.md).

## Stack

- Java 25, Spring Boot 4.2 e Spring Modulith
- PostgreSQL 17 com Flyway
- Angular 21 com Angular Material
- Vitest, Playwright e Testcontainers
- Docker e nginx

## Como rodar localmente

Pré-requisitos: JDK 25, Node 22.19+ com npm 11 e Docker.

```bash
docker compose -f docker-compose.dev.yml up -d --wait
cd api && ./mvnw spring-boot:run
cd web && npm ci && npm start
```

No Windows, use `mvnw.cmd spring-boot:run` e defina `JAVA_HOME` para um JDK 25. Abra `http://localhost:4201` e entre com `dev@dayflow.local` / `senha-de-dev-123`, ou crie uma conta. Os e-mails de desenvolvimento (confirmação e redefinição de senha) chegam ao Mailpit, em `http://localhost:8028`.

## Testes

`cd api && ./mvnw verify` exige Docker. Para a web: `cd web && npm run lint && npm test && npm run build`.

O e2e sobe o sistema inteiro em containers e roda nos tamanhos de desktop e de celular:

```bash
docker compose -p dayflow-e2e --env-file .env.example -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait
cd web && E2E_URL=http://localhost:8089 E2E_MAILPIT_URL=http://localhost:8029 npx playwright test
docker compose -p dayflow-e2e --env-file .env.example -f docker-compose.yml -f docker-compose.e2e.yml down -v
```

## Publicação

As imagens `amd64` e `arm64` são publicadas no GHCR a cada atualização da `main`. O servidor busca e implanta cada versão nova sozinho, faz backup antes da troca e reverte por saúde. O backup diário é cifrado; detalhes estão em [ops/README.md](ops/README.md).

## Documentação

- [Produto](produto.md)
- [Decisões de arquitetura](decisoes/)
- [Operação](ops/README.md)

## Licença

MIT.
