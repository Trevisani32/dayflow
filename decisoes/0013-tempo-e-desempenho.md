# ADR 0013 — Tempo e desempenho

- **Status:** Aceito.
- **Data:** 2026-12-16.

## Contexto

O Desempenho precisa de tempo manual e com cronômetro, de conclusões de até 12 semanas e das reuniões já registradas na agenda. O quadro mantém apenas 30 dias de atividades concluídas e a pessoa pode usar mais de um aparelho.

## Decisão

- O módulo `tempo` guarda registros e um cronômetro por pessoa, com índice único em tabela nova.
- A parada de até 12 horas registra o tempo; acima disso, a pessoa corrige ou descarta o cronômetro. O lançamento manual vai de 1 minuto a 24 horas e não tem horário.
- Reuniões são calculadas na web: precisam de início e fim, pertencem a trabalhos, contam só a parte passada e incluem repetições; descontam o intervalo do cronômetro no mesmo espaço. Editar eventos muda o passado; reuniões sobrepostas de trabalhos diferentes não são descontadas.
- As semanas terminam hoje e o histórico tem 84 dias. A web calcula agregados sobre dados crus, incluindo `GET /api/atividades/concluidas`.
- Os títulos das atividades aparecem nas respostas do tempo como exceção consciente à junção na web, pois a dependência entre os módulos já existe pela regra de negócio.
- O tempo acompanha a atividade quando ela troca de espaço. Ao excluir atividade, o ouvinte síncrono para e registra antes da exclusão o cronômetro ligado nela; o registro vira Sem atividade. As travas seguem a ordem atividades → tempo. Se passou de 12 horas, fica ligado sem atividade até a correção.
- Parar e descartar levam o instante inicial visto pelo aparelho, para não atuar sobre um cronômetro mais novo.
- Teclado e tabela ficam nos gráficos de colunas. Trabalhos arquivados ficam fora da tela. As FKs novas para atividades usam `ON DELETE SET NULL`.

## Alternativas consideradas

- Guardar o cronômetro só no navegador.
- Calcular agregados na API.
- Gravar reuniões como registros.
- Usar semanas de calendário.
- Apagar o tempo com a atividade ou mantê-lo no espaço antigo.
- Deixar o cronômetro ligado sem atividade ao excluir a atividade; recusada, exceto acima de 12 horas, quando não é possível gravar sem a pessoa conferir o tempo.
- Parar ou descartar sem conferir qual cronômetro o aparelho está vendo.
