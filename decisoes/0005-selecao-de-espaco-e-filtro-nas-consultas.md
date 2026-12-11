# ADR 0005 — Seleção de espaço e filtro nas consultas

## Contexto

As próximas fatias terão dados pessoais e de trabalho. Uma consulta sem filtro poderia cruzar espaços ou incluir conteúdo arquivado.

## Decisão

O frontend mantém uma seleção por usuário. `SelecaoDeEspaco` deriva ids somente depois de os espaços carregarem e serializa a escolha por conta. A API recebe `?espacos=` repetido, resolve com `EspacosDoUsuario.filtro` e usa `AcessoAoEspaco` antes de gravar. URL alheia retorna 404; id inválido no corpo retorna 422.

## Alternativas consideradas

Um espaço ativo global, filtro implícito no backend e ids livres no cliente foram descartados: ocultam contexto e permitem consultas imprecisas.

## Consequências

Todo módulo novo precisa filtrar listagens, definir espaço padrão de criação e testar isolamento entre pessoas.
