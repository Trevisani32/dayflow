# ADR 0010 — Metas e sonhos

- **Status:** Aceito
- **Data:** 2026-12-14

## Contexto

Metas podem ser acompanhadas por etapas ou por um valor numérico acumulado. Sonhos agrupam metas e precisam preservar o isolamento por espaço, inclusive quando uma meta ou um sonho muda de espaço. A evolução numérica deve manter um histórico suficiente para o gráfico e para o desempenho futuro, sem duplicar o progresso calculado.

## Decisão

- Metas e sonhos formam um único módulo. São dois agregados com referência por id e chave estrangeira, porque a regra de mesmo espaço, a exclusão e a movimentação do sonho envolvem ambos.
- A medida da meta é escolhida na criação e é imutável pelo contrato: o pedido de edição não a recebe.
- Etapas e registros são tabelas filhas da meta. Um registro representa o total acumulado em uma data; há no máximo um por dia e uma meta numérica sempre mantém ao menos um registro.
- O progresso é calculado na leitura, nunca gravado. A web calcula o percentual da meta e a média das metas não abandonadas do sonho a partir dos dados crus recebidos.
- Meta e sonho precisam estar no mesmo espaço. Excluir um sonho solta as metas pela chave estrangeira; mover o sonho de espaço leva as metas ligadas na mesma transação.

## Alternativas consideradas

- Dois módulos separados para metas e sonhos.
- Registros como incrementos, em vez de totais acumulados.
- Progresso gravado em cada meta e sonho.
- `ON DELETE CASCADE` da meta ao excluir o sonho.
- Recusar mover um sonho que tenha metas ligadas.

## Consequências

- Desempenho poderá ler prazo e registros das metas sem transformar o histórico.
- O espaço do casal herda a regra de que meta e sonho pertencem ao mesmo espaço.
- Corrigir um registro errado é reenviar a mesma data ou remover o registro, desde que permaneça ao menos um.
