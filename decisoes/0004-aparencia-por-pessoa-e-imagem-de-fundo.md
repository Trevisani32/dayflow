# ADR 0004 — Aparência por pessoa e imagem de fundo

## Contexto

Cada pessoa pode preferir tema, cores, tipografia, cantos e fundo diferentes. A escolha deve sobreviver a novas sessões e não pode vazar entre as duas contas.

## Decisão

A aparência é uma linha por usuário em `aparencias`; valores padrão não precisam de linha. A imagem fica em `fundos_de_tela`, também por usuário, com UUID novo a cada envio. O navegador aplica uma cópia local antes do Angular e reconcilia com a API após a sessão.

O cliente usa variáveis CSS e `BreakpointObserver`; a imagem é reduzida para JPEG antes do envio. A API aceita somente JPEG de até 2 MB e 1920 px no maior lado.

## Alternativas consideradas

Armazenar aparência global, usar URLs externas para imagens e aceitar qualquer imagem foram descartados por privacidade, disponibilidade e previsibilidade de custo.

## Consequências

Há armazenamento de bytes no PostgreSQL e cache local precisa ser identificado pelo usuário. A chave mutável impede que cache longo entregue imagem antiga ou de outra pessoa.

As gravações da aparência — `PUT`, envio e remoção da imagem — saem em fila única; o `PUT` lê o estado no momento de sair e uma resposta velha não sobrescreve uma escolha mais nova. Isso evita que uma mudança pendente desfaça o `fundo = imagem` gravado pelo envio, defeito encontrado pela CI do PR #1 em 2026-12-10.
