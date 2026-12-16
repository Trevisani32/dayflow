# ADR 0012 — Finanças no Pessoal

- **Status:** Aceito
- **Data:** 2026-12-15

## Contexto

Finanças precisam organizar despesas e receitas pessoais sem abrir regras de compartilhamento antes da fatia do Casal. Categorias, lançamentos, contas fixas e orçamento têm regras cruzadas: uma categoria em uso não pode ser excluída, o pagamento de uma conta cria um lançamento e o orçamento usa a categoria principal. O modelo também precisa preservar o isolamento por espaço e permitir a entrada futura do Casal sem mudança destrutiva.

## Decisão

- Finanças formam um único módulo. A trava é por usuário enquanto houver somente um espaço Pessoal; no Casal ela passa a ser por espaço.
- As finanças ficam somente no Pessoal. O contrato mantém `espacoId` para o Casal; escrita valida o Pessoal e leitura intersecta a seleção com os espaços pessoais.
- Valores usam `NUMERIC(12,2)`, `BigDecimal`, valor positivo e tipo separado entre receita e despesa.
- Categorias têm dois níveis. O nome ativo é único por mãe, e arquivar uma mãe arquiva as filhas que voltam junto na reativação.
- As categorias padrão são preparadas na primeira leitura de cada Pessoal, com uma tabela de marcação para que a preparação seja idempotente.
- Contas fixas são recorrências mensais calculadas. Pagar cria um lançamento ligado à conta e ao mês; excluir o lançamento desfaz o pagamento.
- O orçamento é definido na categoria principal de despesa, vale igualmente em todos os meses e inclui o gasto das subcategorias.
- O gráfico de doze meses usa SVG próprio; despesas por categoria e orçamento usam barras HTML, todos com dica e opção de ver tabela.

Índice único em tabela criada na mesma migração é aditivo: a tabela nasce vazia, então o índice não falha sobre dados existentes nem trava tabela em uso, que são os dois riscos que o ADR 0011 evita ao pedir índice não único. A V10 usa essa leitura em quatro restrições: `ux_categorias_financeiras_nome_ativa`, `uq_categorias_financeiras_id_espaco_tipo`, `ux_lancamentos_pagamento` e `uq_orcamentos_categoria`.

## Alternativas consideradas

- Separar categorias, lançamentos, contas e orçamento em módulos com interfaces de uso.
- Gravar receitas e despesas pelo sinal do valor.
- Criar categorias padrão no cadastro ou em migração.
- Usar uma tabela de ocorrências tratadas para contas fixas.
- Ter um orçamento diferente por mês ou por subcategoria.

## Consequências

- As regras que atravessam categorias, lançamentos, contas e orçamento permanecem transacionais no mesmo módulo.
- Os trabalhos continuam sem dados financeiros; o Casal poderá reutilizar o contrato com a regra de acesso ampliada.
- Uma conta fixa só representa despesa e seu histórico de pagamentos continua como lançamentos mesmo depois de a série ser excluída.
