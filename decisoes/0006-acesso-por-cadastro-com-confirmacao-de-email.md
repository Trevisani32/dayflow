# ADR 0006 — Acesso por cadastro com confirmação de e-mail

- **Status:** Aceito
- **Data:** 2026-12-09

## Contexto

O DayFlow deixou de depender de duas contas criadas uma pela outra. Cada pessoa precisa
poder criar a própria conta, confirmar o e-mail e recuperar a senha sem intervenção de
outra pessoa. O Flux já aplica esse fluxo; aqui ele é adaptado sem termos, demonstração,
troca de e-mail, exclusão de conta ou controlador de dados.

## Decisão

- O cadastro é aberto, com nome, e-mail e senha de 10 a 72 caracteres e no máximo 72
  bytes. Não existe a chave `APP_CADASTRO_PUBLICO`.
- A conta confirma o e-mail antes do primeiro login. Os links usam token no fragmento,
  nunca na query: confirmação vale 24 horas e redefinição vale 30 minutos; ambos têm uso
  único e só o hash SHA-256 do valor é persistido.
- Cadastro, reenvio e "Esqueci a senha" devolvem respostas idênticas para e-mails que
  existem e que não existem. Conta não confirmada só revela essa situação depois da senha
  correta.
- O limite de tentativas continua em memória. E-mails saem depois do commit por
  `@ApplicationModuleListener`, com publicação persistente do Spring Modulith em JDBC;
  uma falha de SMTP é reenviada. Dev e e2e usam Mailpit; o compose aceita SMTP por variáveis.
- Redefinir a senha confirma o e-mail e revoga as sessões de renovação. Cadastros não
  confirmados são apagados depois de sete dias.
- Um novo cadastro de um e-mail ainda não confirmado substitui nome e senha do pedido
  anterior e invalida o link anterior; o último link recebido é o que confirma a conta.
- O usuário inicial por `USUARIO_INICIAL_*` é opcional e já nasce confirmado. O evento
  `UsuarioCriado` continua síncrono e `MANDATORY`, criando os espaços Pessoal e Trabalho.
- Saem o limite de duas contas, senha provisória, troca pendente, criar a conta do outro e
  redefinir a senha do outro. Configuração passa a ter **Minha conta**.
- A tela de acesso segue o protótipo aprovado; o CSS é gerado dele e os formulários ficam
  no DOM normal para os gerenciadores de senha.
- O endpoint de conferência da redefinição lê o link antes de exibir a tela de senha nova,
  para informar imediatamente quando ele não vale mais.
- O espaço Casal deixa de ser comum a todos: a Fatia 09 o cria por convite entre duas
  contas, e só as duas se tornam membros.

## Alternativas consideradas

- **Manter as duas pessoas e a senha provisória:** descartada; não permite recuperação
  independente e mantém uma dependência desnecessária entre as contas.
- **Chave para desligar o cadastro:** descartada; acrescentaria uma configuração que não
  atende ao pedido atual.
- **Token na query:** descartado; poderia chegar aos logs do servidor e ao `Referer`.
- **Cloudflare Access como único login:** descartado; a aplicação deve continuar segura e
  utilizável sem confiar nos cabeçalhos dele.

## Consequências

- Um ambiente com e-mail de verdade precisa de SMTP e de `APP_URL_BASE` configurados.
- Termos de uso, política de privacidade, LGPD, exclusão de conta, exportação e troca de
  e-mail ficam fora deste escopo.
- A Fatia 09 detalha o convite que cria o espaço Casal entre duas contas.
- O login revela se um e-mail tem conta confirmada: depois de cadastrar uma senha, ela
  recebe `403 EMAIL_NAO_CONFIRMADO` se a conta não existia e `401` se já havia uma conta
  confirmada. O desvio é aceito para manter a tela aprovada; limites por IP e e-mail o
  tornam lento.
- O tempo de resposta de “Esqueci a senha” e de reenviar confirmação pode variar em
  milissegundos quando a conta existe; o limite de três envios por hora por e-mail reduz
  o risco.
- Se o sistema for publicado atrás de um proxy ou CDN, é preciso configurar o IP real
  do cliente só para a rede do proxy, contar IPv6 por /64 e impor um teto por endereço
  de e-mail somando as
  três ações de envio.
