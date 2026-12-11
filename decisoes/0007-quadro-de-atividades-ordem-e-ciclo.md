# ADR 0007 — Quadro de atividades: ordem e ciclo

## Contexto

O quadro reúne atividades de vários espaços numa única visão, permite movimento concorrente em mais de uma aba e preserva o histórico de início e conclusão. A leitura do agregado também precisa manter as filhas isoladas pelo espaço da atividade, sem duplicar dados de segurança.

## Decisão

- A posição é uma chave esparsa global para todos os espaços da pessoa. Um movimento recebe `antesDe`; a nova posição fica entre o antecessor e a referência. Quando o intervalo se esgota, a coluna é renumerada com intervalos de `2^20`.
- Cada escrita obtém uma trava transacional por usuário. Referência que chegou numa coluna diferente devolve `QUADRO_DESATUALIZADO`; o cliente mantém uma fila única de escritas e recarrega o quadro ao fim dela. A Fatia 09 trocará a trava por usuário por uma trava por espaço.
- A primeira ida para Fazendo grava o início e nunca o altera. Entrar em Feito grava a conclusão; sair de Feito a remove. O quadro traz atividades abertas e Feito concluído nos últimos 30 dias civis de São Paulo.
- `atividade_itens` e `atividade_etiquetas` são filhas do agregado: herdam o espaço da atividade raiz, não carregam `espaco_id` nem `criado_por` e não são lidas ou gravadas isoladamente. Esta é a leitura do ADR 0002 para agregados internos.
- `GET /api/atividades` exige `espacos`; ausente ou vazio dá 400 com campo `espacos`. Isso refina o ADR 0002, cujo padrão são todos os espaços: o estado Tudo é responsabilidade do cliente, que envia os ids ativos e nunca uma lista vazia. A API não adota esse padrão porque `EspacosDoUsuario.filtro` com uma lista vazia também incluiria espaços arquivados.

## Consequências

A ordem permanece coerente mesmo quando a visão está filtrada, pois cartões ocultos também participam do cálculo. A trava serializa as escritas de uma pessoa; Casal exigirá a granularidade por espaço. Atividades concluídas antigas saem do quadro, mas continuam acessíveis por busca e por id.

O backend não infere todos os espaços na listagem, preservando a distinção do ADR 0002 entre o padrão do cliente e a regra da API. Uma lista vazia em `EspacosDoUsuario.filtro` também incluiria arquivados, contrariando o quadro e a busca de atividades ativas.

## Alternativas consideradas

Posição por espaço foi descartada porque a visão Tudo mistura espaços. Enviar a lista inteira do cliente foi descartado porque ela pode estar filtrada e embaralharia cartões escondidos. CDK drag-drop foi descartado porque sua prévia e seu comportamento por toque não seguem o mockup; o quadro usa o arrastar HTML5 e o painel Mover para.
