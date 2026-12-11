# ADR 0001 — Mesma stack do Flux, com reaproveitamento por cópia

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

O [Flux](https://github.com/Trevisani32/flux) já resolveu vários problemas que este sistema também tem:
- login com JWT e refresh token;
- tratamento de erros;
- relógio controlável nos testes;
- base visual responsiva e gráficos SVG;
- dinheiro, categorias, recorrências calculadas e orçamento;
- CI, Docker e e2e.

Também acumulou pegadinhas conhecidas do Spring Boot 4 e do Angular 21 nesta máquina.
O mesmo desenvolvedor mantém os dois projetos.

## Decisão

- **Mesma stack do Flux:**
  - Java 25 e Spring Boot 4, num monólito modular com Spring Modulith;
  - PostgreSQL 17 com Flyway;
  - Angular 21 (standalone + signals, zoneless) com Angular Material;
  - Vitest e Playwright nos testes;
  - Docker Compose.
- **A versão do Boot é decidida no plano da Fatia 00:** o 4.2.x, se o código copiado
  do Flux funcionar nele sem esforço, ou o 4.1.x, como no Flux.
- **Reaproveitamento por cópia:** o código útil do Flux é copiado para cá e adaptado.
  Os dois projetos podem divergir livremente depois.
  - O que copiar está listado no `produto.md`.
  - O plano de cada fatia diz o que vem de qual arquivo do Flux.
- **Mesmas convenções:**
  - módulos com API pública na raiz e `interno/` privado;
  - referência entre módulos só por id;
  - `ProblemDetail` em português;
  - dinheiro em `BigDecimal`/`NUMERIC(19,2)`;
  - "hoje" vem do `Clock` em `America/Sao_Paulo`.
- **PWA desde a Fatia 00**, com o service worker do Angular, para instalar no celular.
  Os dados não ficam offline: o sistema precisa de conexão.
- **Imagens `arm64`:** previstas para um servidor ARM. Saíram em 2026-12-11, quando o
  projeto deixou de ter produção ([ADR 0008](0008-projeto-de-portfolio-sem-producao.md)).

## Alternativas consideradas

- **Biblioteca compartilhada** (um módulo Maven e um pacote npm comuns aos dois
  projetos): descartada. Exigiria publicar e versionar artefatos e coordenar as
  atualizações dos dois projetos, por pouco código em comum. Os dois projetos também
  têm regras diferentes de isolamento (por usuário no Flux, por espaço aqui).
- **Fork do repositório do Flux, apagando o que sobra:** descartado. Traria o
  histórico, os módulos e as migrations financeiras completas, e daria mais trabalho
  limpar do que copiar só o que serve.
- **Stack mais leve** (Supabase ou Firebase): descartada. Foge da stack do dia a dia e
  perde a infraestrutura de testes que o Flux já tem.

## Consequências

- A Fatia 00 sai rápido, porque a fundação já está provada no Flux.
- Uma correção feita num projeto não chega ao outro sozinha. Quando for importante
  (segurança, por exemplo), ela precisa ser replicada à mão.
- As pegadinhas do Spring Boot 4 e do Angular 21 que o Flux já documentou valem aqui.
