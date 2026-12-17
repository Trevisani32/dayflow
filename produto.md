# Produto — DayFlow

> **Projeto de portfólio** com uma instância privada para a família (ADR 0011): o repositório usa dados fictícios e o sistema também roda localmente ou pelo Docker Compose. Veja os ADRs [0008](decisoes/0008-projeto-de-portfolio-sem-producao.md) e [0011](decisoes/0011-publicacao-para-a-familia.md).
> As telas seguem um protótipo navegável aprovado antes de codar.

## Visão

Um sistema para organizar a vida pessoal, a vida do trabalho e, mais adiante, a vida a
dois num lugar só, com:
- atividades e checklists;
- calendário;
- quadro de avisos;
- metas e sonhos;
- uma parte financeira simples;
- gráficos que mostram como as coisas estão andando.

Ele funciona bem no celular e pode ser instalado na tela inicial (PWA).

## Usuários e acesso

- **Cadastro aberto** com nome, e-mail e senha de 10 a 72 caracteres. O e-mail é
  confirmado antes do primeiro login e "Esqueci a senha" manda um link para criar uma
  senha nova. Veja o [ADR 0006](decisoes/0006-acesso-por-cadastro-com-confirmacao-de-email.md).
- O usuário inicial por variáveis de ambiente é opcional e já nasce confirmado.
- **Tela de acesso:** segue o protótipo aprovado, com entrar, criar conta, confirmar
  e-mail e recuperação de senha. O botão **Sair** fica no rodapé da barra lateral e em
  Configuração.
- Login igual ao do Flux: JWT curto, refresh token em cookie e limite de tentativas.

## Espaços: Pessoal, Trabalho e Casal

Veja o [ADR 0002](decisoes/0002-espacos-pessoal-trabalho-casal.md).

> **O espaço Casal foi adiado (2026-12-08).** As primeiras fatias têm só Pessoal e
> Trabalho, e cada pessoa vê apenas os próprios espaços. O modelo de espaços continua
> o mesmo, então ligar o Casal depois não muda as tabelas de negócio. As regras abaixo
> que falam do Casal (responsável, autor, "pago por", finanças do casal) ficam guardadas
> para a fatia do Casal.

| Espaço | De quem | Quem vê e edita |
|---|---|---|
| **Pessoal** | um por pessoa | só o dono |
| **Trabalho** | um ou mais por pessoa: um para cada emprego, empresa ou freela | só o dono |
| **Casal** | um por casal, criado por convite entre duas contas (ADR 0006) | as duas contas do convite |

- Todo item (atividade, evento, aviso, meta, lançamento…) pertence a **exatamente um
  espaço**, e pode ser movido de um espaço para outro.
- Todo item pode ser **editado e excluído** por quem é dono dele. A edição abre no
  mesmo painel lateral da criação.
- O espaço Pessoal ou de Trabalho de um nunca aparece para o outro, nem em contagens
  ou gráficos.
- No Casal, todo item mostra quem criou. Atividades do Casal têm um **responsável**:
  uma das duas pessoas ou as duas.
- Cada espaço tem um **nome** e uma **cor**. O seletor no topo alterna entre **Tudo**,
  Pessoal e **Trabalho**. Dentro de Trabalho, uma segunda linha escolhe entre todos os
  trabalhos juntos ou um só. Quando o Casal voltar, ele entra como mais uma aba.
- **Vários trabalhos (2026-12-08):**
  - Cada pessoa cadastra os próprios trabalhos em Configuração, com nome e cor.
  - O nome não se repete entre os espaços da pessoa.
  - A cor sai de uma paleta fixa de 8, e o tom exato pode ser ajustado em Aparência.
  - Um trabalho novo já ganha aba própria, cartão no Desempenho e opção nos formulários.
  - Um trabalho pode ser renomeado ou **arquivado** quando acaba.
  - Arquivar tira o trabalho do seletor e dos formulários, mas mantém o histórico.
    Ele volta com "Reativar", em Configuração.
  - Nunca se apaga um trabalho com itens.
- Datas e horários seguem o fuso `America/Sao_Paulo`.

## Módulos

### Hoje (painel inicial)

É a primeira tela depois do login e cresce a cada fatia. Mostra:
- atividades com prazo hoje e as atrasadas;
- eventos dos próximos 7 dias;
- avisos fixados;
- metas em andamento, com o progresso;
- contas a vencer;
- o resumo financeiro do mês.

### Atividades (quadro)

- Um quadro por espaço, com as colunas fixas **A fazer**, **Fazendo** e **Feito**.
- O cartão tem:
  - título e descrição;
  - prazo (data, com hora opcional);
  - prioridade (baixa, média ou alta);
  - etiquetas;
  - checklist interno;
  - responsável, só no Casal.
- Dá para **arrastar** o cartão entre colunas e reordenar.
  - Ir para Feito grava a data de conclusão, que alimenta os gráficos.
  - Voltar de Feito apaga essa data.
- Cartões atrasados ficam destacados.
- Cartões em Feito há mais de 30 dias saem do quadro, mas continuam consultáveis.
- Saem no 31º dia depois da conclusão, pelo dia de São Paulo; a busca rápida acha e abre o cartão.
- **Atrasada:** sem hora, vence no fim do dia; com hora, no minuto seguinte ao horário; tudo em São Paulo. Feito nunca atrasa.
- **Começo:** a **primeira** ida para Fazendo grava o início, que não muda (ADR 0007).
- No celular, Mover para no cartão; no teclado, Enter abre e Shift com as setas move.
- Limites: título de 1 a 120 caracteres, descrição de até 2000, prazo entre os anos 2000 e 2100, até 10 etiquetas de 30 caracteres, até 100 itens por atividade com texto de até 200 caracteres, até 500 atividades abertas por espaço e termo da busca rápida de até 100 caracteres.

### Checklists

- Listas avulsas por espaço, como compras, mala de viagem ou mudança.
- Criar com o nome e, se quiser, os itens (um por linha), pelo painel; ou só com o nome, pela linha rápida da tela.
- Itens com marcar e desmarcar, adicionar e remover, e um **desmarcar tudo** para reusar a lista. Para reordenar, "Editar lista" tem **Subir e Descer** em cada item.
- O mesmo componente de checklist é usado dentro das atividades e das metas.
- Limites: nome de 1 a 60 caracteres, até 100 listas por espaço e até 100 itens por lista, com texto de até 200 caracteres.

### Quadro de avisos

- Recados por espaço: texto curto (até 160 caracteres), uma de quatro cores (amarelo, rosa, azul ou verde), **fixar no topo** e validade opcional.
- Os fixados vêm primeiro; depois, do mais novo para o mais velho.
- A validade vale até o fim do dia escolhido, em São Paulo. Depois dela, o aviso sai do quadro e do Hoje, mas continua na busca rápida, marcado como vencido; mudar ou apagar a validade o traz de volta.
- Avisos fixados aparecem no painel Hoje, onde também dá para desafixar.
- As atividades concluídas por semana, com atalho para o Desempenho.
- No Casal, o aviso mostra o autor e a data.
- Até 200 avisos no quadro por espaço (os vencidos não contam).

### Calendário

- Eventos por espaço, com: título (1 a 120 caracteres); dia inteiro (sem horário) ou horário de início e, se quiser, de fim, no mesmo dia, com o fim depois do início; local (até 120) e descrição (até 2000); repetição diária, semanal, mensal ou anual, com fim opcional (o último dia possível).
- Datas e horários são os de São Paulo. Eventos de vários dias ou que passam da meia-noite ainda não existem.
- As repetições são calculadas a partir da data do evento, sem gravar cada ocorrência (ADR 0009). A mensal no dia 29, 30 ou 31 cai no último dia dos meses mais curtos; a anual em 29/02 cai em 28/02 nos anos não bissextos.
- Editar ou excluir um evento que se repete vale para todas as repetições.
- Até 1000 eventos por espaço.
- Visões **mês**, **semana** e **agenda** (a lista dos próximos 14 dias), com filtro por espaço e a cor de cada espaço.
- O calendário também mostra, sem copiar os dados: prazos das atividades que não estão em Feito; prazos das metas; vencimentos das contas a pagar.

### Metas e sonhos

- **Sonho:** aspiração de longo prazo, sem prazo rígido. Exemplos: "Viajar para o
  Japão", "Casa própria". Tem descrição e agrupa metas.
- **Meta:** objetivo concreto, com prazo opcional, ligado ou não a um sonho. Há duas
  formas de medir:
  - **por etapas:** um checklist de marcos, e o progresso é a fração concluída;
  - **numérica:** valor atual e valor alvo, com unidade (R$, livros, km, kg…). Cada registro é o total acumulado numa data (hoje ou antes); registrar de novo a mesma data troca o valor, e isso gera o **gráfico de evolução**. O progresso para em 100%.
- A forma de medir é escolhida na criação e não muda depois.
  - Na numérica, a pessoa informa a unidade, o alvo e, se quiser, onde está hoje.
    Esse valor vira o primeiro registro.
  - Na por etapas, ela escreve as etapas, uma por linha, e pode acrescentar outras depois.
- Situações da meta: ativa, pausada, concluída ou abandonada.
  - Concluídas e abandonadas saem da lista principal e ficam em **Encerradas**.
  - A abandonada também deixa de contar no progresso do sonho, que é a média das metas ligadas.
  - Só as ativas aparecem no Hoje e entram em "metas no ritmo".
- O sonho tem nome, descrição opcional, espaço e uma ilustração (montanha ou casa). A meta entra no sonho pela criação ou pela edição dela, e só num sonho do mesmo espaço. Excluir um sonho mantém as metas, que viram metas soltas; mudar o sonho de espaço leva as metas junto.
- Limites: nome do sonho até 60 caracteres e descrição até 160; título da meta até 80; até 50 sonhos e 200 metas por espaço; até 50 etapas e 1000 registros por meta; alvo e valores de 0 a 1.000.000.000, com até duas casas.
- Serve aos três espaços: metas pessoais, profissionais e sonhos do casal.

### Finanças (simples)

Módulo próprio, bem menor que o Flux, que reaproveita o código dele (ver abaixo). Fica **só no espaço Pessoal** (decidido em 2026-12-15); os trabalhos não têm finanças. As do Casal entram com a fatia do Casal.

- **Categorias (2026-12-15):** as padrão mais as próprias, em **dois níveis**: categoria e subcategoria. A subcategoria herda o tipo da mãe, e o lançamento e a conta fixa usam qualquer uma das duas.
  - Ficam em Configuração, com um atalho em Finanças. Também dá para criar uma na
    hora, dentro do lançamento ou da conta fixa ("+ Nova categoria…").
  - Cada uma é de **despesa** ou de **receita**. O tipo não muda depois de criada, e o
    lançamento só oferece as categorias do tipo dele.
  - O nome não se repete entre as ativas do mesmo tipo, com a mesma mãe, sem diferenciar acentos e maiúsculas. Renomear muda o nome em todos os usos.
  - Categoria em uso (lançamento, conta fixa ou orçamento) não se exclui: ela é
    **arquivada**, some das opções e o histórico continua. "Reativar" traz de volta. Arquivar uma categoria arquiva as subcategorias dela; reativar traz de volta as que foram juntas.
- **Lançamentos:** receita ou despesa, com valor, data, categoria e descrição.
  - Dá para editar e excluir pelo próprio lançamento.
  - **Não há** contas bancárias, cartão, transferências nem importação de extrato.
- **Contas fixas:** aluguel, luz, academia… São recorrências mensais com ocorrências
  calculadas, como no Flux. Só de despesa.
  - Têm descrição, valor, categoria, **dia do vencimento**, primeiro vencimento (este
    mês ou o próximo) e um fim opcional. Em meses mais curtos, vencem no último dia.
  - **Valor que muda** (luz, água): o valor cadastrado é uma estimativa. Ao marcar
    como paga, a pessoa informa quanto veio.
  - Elas aparecem no calendário e no Hoje.
  - **Marcar como paga** cria o lançamento do mês; excluir esse lançamento desfaz o pagamento.
  - Excluir a conta fixa encerra as próximas ocorrências. Os lançamentos já pagos
    continuam.
- **Orçamento** mensal por categoria principal de despesa, o mesmo todo mês; a subcategoria soma na mãe. Os limites são editados numa lista
  só, e a categoria deixada em branco fica sem limite.
- **Gráficos:**
  - despesas por categoria no mês, somando as subcategorias na principal;
  - receitas × despesas nos últimos 12 meses;
  - orçamento × realizado.
- Sem saldo de conta: o número principal é o **resultado do mês** (receitas −
  despesas).

### Instalação (PWA)

- O sistema é um **PWA**, instalável na tela inicial do celular, com o service worker
  do Angular.
- Os dados não ficam offline: o sistema precisa de conexão.
- Lembretes por push no aparelho e resumo do dia (ver Lembretes; ADR 0014). No iPhone e no iPad, só com o DayFlow instalado na tela de início.

### Lembretes (2026-12-17)

- Ativados por aparelho em Configuração → Notificações; as escolhas valem para todos os aparelhos da pessoa.
- Eventos do calendário (com as repetições): 5, 15, 30 ou 60 minutos antes; os de dia inteiro, no dia.
- Prazos das atividades não concluídas, contas fixas a vencer ainda não pagas e prazos das metas ativas: no dia ou na véspera, num horário escolhido. Prazo de atividade com hora avisa 1 hora antes.
- Resumo do dia no horário escolhido, com os eventos, prazos, contas e metas de hoje; o toque abre o Hoje. Dia sem nada não manda resumo.
- Lembretes chegam só do que a pessoa vê; trabalhos arquivados não lembram. Valores das contas não aparecem na notificação.
- Sair da conta desliga as notificações daquele aparelho.
- Padrões: eventos 15 minutos antes, atividades no dia, contas e metas na véspera, lembretes às 8h e resumo às 7h.

### Desempenho (2026-12-08)

Tela que mostra como está o desempenho e para onde vai o tempo. Cada item é analisado
**individualmente**: o Pessoal e cada trabalho têm um painel próprio.

O período pode ser:

- 4 semanas, com a variação em relação às 4 semanas anteriores;
- 12 semanas.

**Semana** é uma janela de 7 dias que termina hoje; as 4 semanas são os últimos 28 dias.

**Como a tela se organiza** (refeita em 2026-12-08, porque a primeira versão ficou confusa e com pouca informação):

- **Sem as abas de espaço.** O seletor Tudo/Pessoal/Trabalho do topo não aparece nesta tela.
- **Cartões no alto:** um cartão por item (Pessoal, Empresa, Freelas…). Cada cartão mostra:
  - o número principal: concluídas no Pessoal, horas nos trabalhos;
  - entregas e percentual no prazo;
  - um mini gráfico das semanas.
- **Painel do item:** ao escolher um cartão, o painel dele abre logo abaixo, na mesma tela e sem trocar de página.
- **Gráficos ligados:**
  - clicar numa semana do gráfico semanal troca o gráfico de dias para os dias daquela semana;
  - a mesma semana fica marcada no mapa de atividade.

**Painel de um trabalho:**

- **Números com variação:**
  - horas;
  - média por dia trabalhado;
  - entregas;
  - percentual no prazo;
  - tempo médio para concluir;
  - em aberto (com as atrasadas).
- **Gráficos e listas:**
  - horas por semana;
  - média por dia da semana, ou os dias da semana escolhida;
  - mapa de atividade com as horas de cada dia;
  - onde foi o tempo, por atividade, com as reuniões numa linha só;
  - entregas por semana, no prazo e depois do prazo;
  - destaques automáticos, como semana mais puxada, dia mais forte, horas em fim de semana e variação de horas;
  - comparação com os outros trabalhos;
  - atividades em aberto.
  - registros recentes, para editar ou excluir.

**Painel do Pessoal:**

- **Números:**
  - atividades concluídas;
  - percentual no prazo;
  - tempo médio para concluir;
  - tempo registrado;
  - sequência de dias fazendo algo;
  - metas no ritmo.
- **Gráficos e listas:**
  - concluídas por semana;
  - média por dia da semana;
  - mapa de atividade;
  - concluídas por área, que vem das etiquetas;
  - onde foi o tempo;
  - destaques;
  - metas no ritmo, com um traço que mostra onde cada meta deveria estar hoje.
  - registros recentes, para editar ou excluir.

**Definições:**

- **Entrega** é uma atividade concluída.
- **No prazo** quer dizer concluída até o dia do prazo. Uma atividade sem prazo conta como no prazo.
- **Tempo para concluir** é a média de dias entre o início da atividade e a conclusão.
  - O sistema precisa guardar quando a atividade começou.
  - Começar conta como ir para "Fazendo"; se a atividade nunca passou por lá, conta a data de criação.
  - Vale a **primeira** ida para Fazendo; voltar para A fazer ou reabrir não reinicia (ADR 0007). O registro existe desde a Fatia 01.
- **Meta no ritmo:** o progresso está a no máximo 5 pontos do esperado para hoje. O esperado segue uma linha reta do primeiro registro até o prazo. Só entram metas numéricas com prazo.

**Tempo:**

- O tempo vem de duas fontes:
- o **cronômetro**, ligado numa atividade ou na tela Desempenho, que fica no canto da tela enquanto roda;
- **lançamentos manuais**, com horas e minutos, dia, espaço e uma atividade opcional.
- Ao parar, até 12 horas entram direto no dia em que o cronômetro começou; acima disso, o sistema pede para conferir o tempo antes de registrar.
- O cronômetro fica na conta: aparece em todos os aparelhos, e ligar outro para o anterior e registra o tempo dele.
- Um lançamento manual vai de 1 minuto a 24 horas e não pode ser num dia futuro.
- Reuniões da agenda contam sozinhas: eventos com início e fim num trabalho, só a parte que já passou, sem contar em dobro a parte em que o cronômetro do mesmo trabalho estava ligado (ADR 0013).
- O tempo de uma atividade vai para o espaço dela.
- Excluir uma atividade com o cronômetro ligado nela para o cronômetro e registra o tempo antes; o tempo dela continua no espaço, sem atividade. Se o cronômetro estava ligado há mais de 12 horas, ele continua ligado, sem atividade, até a pessoa conferir o tempo.
- Trabalhos arquivados saem da tela; o histórico volta ao reativar.

**Gráficos:**

- Cada gráfico mostra uma dica ao passar o mouse.
- Os gráficos de colunas também têm a dica pelo teclado e uma visão em tabela; o mapa de atividade, as barras e a divisão entre trabalhos mostram os números à vista.
- As cores seguem a cor de cada espaço.

### Configuração (2026-12-08)

Antes chamada Família. Reúne o que se ajusta uma vez e raramente muda:

- **Minha conta:** trocar a própria senha e sair da conta.
- **Seus espaços:** o Pessoal e os trabalhos, com criar, editar, arquivar e reativar.
- **Categorias das finanças:** despesas e receitas em abas, com o uso de cada uma
  (lançamentos no mês, contas fixas e orçamento) e as arquivadas recolhidas no fim.
- **Notificações:** ativar neste aparelho e escolher os lembretes e o resumo do dia.

### Aparência (2026-12-08)

- Tema **claro**, **escuro** ou **automático**, que segue o aparelho. Há um botão de troca rápida no topo.
- Tela **Aparência**, com:
  - cor de destaque, em amostras ou escolhida livremente;
  - cor de cada espaço;
  - fonte, entre seis opções do Google Fonts;
  - cantos (retos, suaves ou redondos);
  - fundo: liso, aurora, pontilhado ou uma **imagem própria**, enviada do computador ou do celular. O sistema reduz a imagem para no máximo 1920 px e a guarda na conta. Por cima dela vai um **véu** ajustável, na cor do tema, para o texto continuar legível.
- A cor do texto sobre a cor escolhida (branco ou quase preto) é calculada pelo contraste.
- A aparência é **de cada pessoa**. Fica salva na conta e vale em todos os aparelhos.
- Tudo é feito com variáveis CSS, então trocar a aparência não exige recarregar a página.
- Também há **busca rápida** (Ctrl+K ou /): ela acha atividades, metas, eventos, avisos e listas, cria itens e leva às telas.
- No celular, a barra de baixo tem Hoje, Quadro, Agenda, Metas e **Mais**; o Mais leva às outras telas.
- As animações (entrada das telas, anel do dia, confete ao concluir uma atividade) respeitam o "reduzir movimento" do sistema.

## Reaproveitamento do Flux

A estratégia é copiar o código do Flux e adaptar, sem criar uma biblioteca
compartilhada. Veja o [ADR 0001](decisoes/0001-stack-e-reaproveitamento-do-flux.md).

| Do Flux | Uso aqui |
|---|---|
| Esqueleto Spring Boot + Modulith, `compartilhado` (erros `ProblemDetail`, `UsuarioAtual`, `Clock`) | copiar |
| `acesso`: login, sessão, refresh token, limite de tentativas, troca de senha | copiar **com** cadastro, confirmação de e-mail e "esqueci a senha" (ADR 0006); **sem** termos, troca de e-mail, exclusão de conta e demonstração |
| Frontend `core/` (auth, guard, interceptor), `layout/shell` com menu responsivo, `shared/` (card, confirmação, estado vazio, datas, moeda, valor, validadores) | copiar |
| Base visual (ADR 0010 do Flux) e gráficos SVG próprios (ADR 0020 do Flux) | copiar e trocar a paleta e a marca |
| Dinheiro (ADR 0002 do Flux), categorias padrão, lançamentos | copiar e simplificar (sem conta, cartão e transferência) |
| Recorrências calculadas (ADR 0022 do Flux) | adaptar para as contas fixas; a mesma ideia serve aos eventos repetidos do calendário |
| Orçamento (ADR 0025 do Flux) e relatórios | adaptar |
| CI (GitHub Actions), Dependabot, Docker Compose (dev, e2e e o sistema inteiro), Dockerfiles, nginx, Playwright | copiar |
| Isolamento por `usuario_id` (ADR 0007 do Flux) | **não usar:** aqui o isolamento é por espaço (ADR 0002) |

## Entregas (fatias)

Cada fatia entrega uma parte usável e testada de ponta a ponta. Cada entrega na `main` é publicada na instância privada da família (ADR 0011).

| Fatia | Entrega | Situação |
|---|---|---|
| — | **Protótipo navegável** das telas principais, com todas as funções clicáveis, validado antes de codar | feito, sem o Casal |
| 00 | **Fundação:** repositório, stack e CI copiados do Flux; login, cadastro com confirmação de e-mail e "esqueci a senha"; espaços (Pessoal e um ou mais trabalhos, com cadastro de trabalhos); tela Configuração; seletor de espaço; base visual com tema claro e escuro e tela Aparência; busca rápida; PWA instalável; Hoje vazio | feita |
| 01 | **Atividades:** quadro com arrastar, checklist no cartão e prazos; o cartão "atividades" no Hoje | feita |
| 02 | **No ar:** servidor, deploy automático e backup (ADR 0011) | feita |
| 03 | **Calendário:** eventos com repetição; prazos das atividades no calendário; próximos eventos no Hoje | feita |
| 04 | **Avisos e checklists avulsas** | feita |
| 05 | **Metas e sonhos:** etapas, metas numéricas e gráfico de evolução | feita |
| 06 | **Finanças:** categorias em dois níveis, lançamentos, contas fixas no calendário e no Hoje, orçamento e gráficos | feita |
| 07 | **Painel e desempenho:** Hoje consolidado; tela Desempenho com um painel por item (Pessoal e cada trabalho); registro de tempo com cronômetro | feita |
| 08 | **Lembretes:** push no celular e resumo do dia | feita |
| 09 | **Espaço do casal:** convite entre duas contas, espaço compartilhado, responsável nas atividades, autor nos avisos, finanças do casal com "pago por". Ordem a definir | adiado |

## Fora do escopo (por enquanto)

- colunas personalizáveis no quadro;
- atividades recorrentes;
- hábitos e rotinas diárias;
- fotos nos sonhos (mural de sonhos);
- integração com o Google Agenda;
- divisão de despesas do casal ("quem deve a quem");
- busca global;
- exportação dos dados;
- app nativo;
- termos de uso, política de privacidade e LGPD (exclusão de conta e exportação);
- troca de e-mail;

## Decisões pendentes

- **Finanças nos trabalhos:** resolvido em 2026-12-15: ficam só no Pessoal (ADR 0012).
- **Biblioteca do calendário:** resolvido em 2026-12-11: componente próprio, com o visual do protótipo aprovado (ADR 0009).
- **Quando entra o registro de tempo:** resolvido em 2026-12-10: só na Fatia 07. A Fatia 01 já grava o início e a conclusão das atividades.
- **Subcategorias nas finanças:** resolvido em 2026-12-15: dois níveis (ADR 0012).
- **Receitas fixas:** resolvido em 2026-12-15: não nesta versão; contas fixas só de despesa (ADR 0012).
- **Reuniões da agenda contam como tempo?** resolvido em 2026-12-16: contam, só eventos com início e fim em trabalhos, sem contar em dobro com o cronômetro (ADR 0013).
