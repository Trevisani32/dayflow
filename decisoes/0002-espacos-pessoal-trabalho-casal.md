# ADR 0002 — Espaços: Pessoal, Trabalho e Casal

- **Status:** Aceito. O espaço Casal foi adiado em 2026-12-08: as primeiras fatias criam só
  Pessoal e Trabalho. O modelo abaixo continua valendo para quando o Casal entrar.
  Também em 2026-12-08: cada pessoa pode ter **vários espaços de Trabalho**, um para cada
  emprego ou freela.
  Em 2026-12-09, com o cadastro aberto do [ADR 0006](0006-acesso-por-cadastro-com-confirmacao-de-email.md),
  o Casal deixa de ser um espaço único de todos os usuários: ele nasce de um **convite entre
  duas contas**, e só essas duas são membros. A Fatia 09 detalha o convite.
- **Data:** 2026-12-08

## Contexto

Duas pessoas usam o sistema. Cada uma quer separar a vida pessoal da vida do trabalho,
e o casal quer um lugar comum para avisos, calendário, metas, sonhos e finanças da
casa. (Desde 2026-12-09 o cadastro é aberto, ADR 0006: cada pessoa tem a própria conta,
e o Casal é por convite entre duas contas.)

No Flux, o isolamento é por usuário: toda tabela tem `usuario_id`. Aqui isso não basta,
porque alguns dados são de duas pessoas ao mesmo tempo.

## Decisão

- O **espaço** é a unidade de posse e de acesso.
  - Uma tabela `espacos` guarda o tipo (`PESSOAL`, `TRABALHO`, `CASAL`), o nome e a
    cor.
  - Uma tabela `espaco_membros` liga usuários a espaços.
- Ao criar um usuário, o sistema cria o **Pessoal** e **um Trabalho** dele, com ele
  como único membro. O **Casal** é criado por convite entre duas contas, e só elas são
  membros dele (ADR 0006; antes de 2026-12-09, era um só e todo usuário era membro).
- **Vários trabalhos:**
  - O usuário pode criar mais espaços do tipo `TRABALHO`, um para cada emprego ou
    freela, cada um com nome e cor próprios.
  - Também pode renomeá-los e arquivá-los, com a coluna `arquivado_em` em `espacos`.
  - Um espaço arquivado some do seletor e dos formulários, mas os itens dele continuam
    no histórico.
  - Espaço com itens não é apagado, só arquivado, porque a FK em cascata levaria o
    histórico junto.
- **Visão "Trabalho":** junta todos os trabalhos não arquivados do usuário, assim como
  a "Tudo" junta todos os espaços.
- **Toda tabela de negócio tem `espaco_id NOT NULL`**, no lugar do `usuario_id` do
  Flux.
  - A tabela guarda também `criado_por` (usuário), para mostrar o autor no Casal.
  - As FKs para `espacos` usam `ON DELETE CASCADE`.
- **Regra de acesso:** o usuário só lê ou altera um item se for membro do espaço dele.
  - Todo repositório de negócio filtra pelos espaços do usuário logado. Nunca há
    `findById` puro em código de negócio, como no Flux.
  - Um item de espaço alheio responde `404`, com o mesmo corpo de um item inexistente.
  - Um id no corpo do pedido que aponte para espaço alheio responde `422`, como no
    Flux.
- **Mover entre espaços** é trocar o `espaco_id`, e o usuário precisa ser membro dos
  dois espaços.
- **Visão "Tudo":** as consultas aceitam uma lista de espaços. O padrão são todos os
  espaços de que o usuário é membro.
- O módulo `espacos` expõe a API pública que os outros módulos usam para conferir
  acesso: `EspacosDoUsuario` e `AcessoAoEspaco`.

## Alternativas consideradas

- **`usuario_id` mais uma flag `compartilhado`:** descartada. O dono continua sendo
  uma pessoa só, e o outro membro do casal não poderia editar sem regras especiais em
  cada módulo.
- **Pessoal e Trabalho como etiquetas, sem isolamento:** descartada. O pedido é de
  privacidade real entre os espaços individuais de cada um.
- **Conta separada para o casal** (um terceiro login): descartada. Obrigaria a trocar
  de conta para ver o calendário comum, e o "Hoje" não juntaria tudo.

## Consequências

- O modelo aceita mais membros ou outros espaços compartilhados no futuro (por
  exemplo, um espaço "Família" com filhos) sem mudar as tabelas de negócio.
- Cada módulo precisa de um **teste de isolamento por espaço**:
  - o usuário B não lê, não edita e não exclui item do Pessoal ou do Trabalho do A;
  - os dois leem e editam itens do Casal.
- Gráficos e contagens da visão "Tudo" somam só os espaços do usuário logado, e os
  testes de isolamento cobrem isso também.
