# ADR 0009 — Calendário com componente próprio e repetições calculadas

- **Status:** Aceito
- **Data:** 2026-12-11

## Contexto

O calendário precisa mostrar eventos por espaço, nas visões mês, semana e agenda, junto dos prazos das atividades. Os eventos podem se repetir diariamente, semanalmente, mensalmente ou anualmente, com uma data final opcional.

O FullCalendar foi avaliado. O pacote principal e os plugins padrão (`interaction`, `daygrid`, `timegrid`, `list` e `multimonth`) são MIT, enquanto plugins premium têm licença comercial, CC BY-NC-ND 4.0 ou AGPLv3. O adaptador `@fullcalendar/angular` 7.1.5 aceita Angular 16 a 22, requer `fullcalendar` 7.1.5 e `temporal-polyfill`; o pacote principal depende de Preact. Portanto, a compatibilidade com Angular 21 não é impeditiva.

A integração pede `skeleton.css`, tema e paleta globais. Na versão 6, `@fullcalendar/core` com `@fullcalendar/daygrid` soma 183.627 B minificados, ou 53.147 B gzip. O pacote inicial do projeto já fica próximo do aviso de orçamento.

Fontes: [licença do FullCalendar](https://fullcalendar.io/license), [índice de plugins](https://fullcalendar.io/docs/plugin-index), [integração Angular](https://fullcalendar.io/docs/angular), [metadados do adaptador](https://registry.npmjs.org/@fullcalendar/angular), [metadados do pacote](https://registry.npmjs.org/fullcalendar/7.1.5) e [tamanho do core](https://bundlephobia.com/package/@fullcalendar/core@6.1.20).

## Decisão

- O calendário é um componente próprio. A grade de mês, a semana de sete dias e a agenda usam a marcação e as classes do protótipo aprovado, sem CSS global novo nem dependência adicional.
- Eventos guardam datas e horas civis de São Paulo: `data`, `inicio` e `fim`. Sem início, o evento vale pelo dia todo; o fim é opcional, mas exige início e precisa ser posterior a ele no mesmo dia.
- Repetições são calculadas, sem gravar ocorrências. A n-ésima ocorrência é sempre calculada a partir da âncora: `plusDays`, `plusWeeks`, `plusMonths` ou `plusYears`. Assim, 31 de janeiro cai no último dia dos meses curtos e 29 de fevereiro cai em 28 de fevereiro nos anos não bissextos. O limite final é inclusivo.
- A primeira ocorrência relevante é calculada diretamente a partir do período pedido. A API aceita até 42 dias, até 1.000 eventos por espaço e no máximo 3.000 ocorrências por resposta. No pior caso, N espaços leem até 1.000 × N linhas pelo índice `(espaco_id, data)`; cada linha gera no máximo 43 datas e a montagem para ao passar de 3.000 ocorrências.
- Editar ou excluir uma repetição afeta a série inteira. Exceções de uma ocorrência ficam para uma evolução posterior.
- A API do calendário depende apenas de `compartilhado` e `espacos`. A web junta ocorrências com prazos de atividades, por uma função extensível que também receberá metas e contas. Um módulo só depende de outro na API quando uma regra de negócio exige essa dependência.

## Alternativas consideradas

- **FullCalendar:** descartado. Ele desenha o próprio DOM com Preact, exigiria recriar o tema para alcançar o visual aprovado e adicionaria CSS global e inicial em um pacote já próximo do orçamento.
- **SPI no servidor para fontes do calendário:** descartada. Atividades, metas e contas dependeriam do calendário só para exibir dados que a web já possui.
- **Calendário agregador no servidor:** descartada. O módulo passaria a depender de todos os módulos que têm datas, escondendo a direção simples das dependências.

## Consequências

- As Fatias 05 e 06 entram no calendário pela função de junção da web, sem alterar as telas.
- Exceções por ocorrência exigirão tabela própria e regras de conflito.
- O teto de 3.000 ocorrências protege a resposta e torna previsível o custo de montar séries densas.
- A acessibilidade e o teclado da grade são responsabilidade do componente próprio.
