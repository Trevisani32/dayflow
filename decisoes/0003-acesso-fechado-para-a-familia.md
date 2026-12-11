# ADR 0003 — Acesso fechado para a família

- **Status:** Substituído pelo [ADR 0006](0006-acesso-por-cadastro-com-confirmacao-de-email.md) em 2026-12-09
- **Data:** 2026-12-08

## Contexto

O sistema seria usado só por duas pessoas da mesma família. O Flux, que é
um produto público, precisou de cadastro aberto, confirmação de e-mail, "esqueci a
senha", exclusão de conta e LGPD. Aqui nada disso traz valor, e tudo isso atrasaria as
funções principais.

## Decisão

- **Sem cadastro público:** não existe tela de "criar conta".
- **Primeiro usuário:** é criado na primeira inicialização a partir das variáveis
  `USUARIO_INICIAL_EMAIL`, `USUARIO_INICIAL_SENHA` e `USUARIO_INICIAL_NOME`, como no
  Flux.
- **Tela Família:** um usuário cria a conta do outro com uma senha provisória.
  - A conta nasce com `troca_de_senha_pendente`, e o primeiro login leva direto à
    troca de senha.
  - Na mesma tela, um usuário pode **redefinir a senha** do outro, que volta a ficar
    provisória. Não há e-mail no sistema.
- **Login, sessão e limite de tentativas copiados do Flux:**
  - JWT de 15 minutos;
  - refresh token opaco em cookie `HttpOnly` e `SameSite=Strict`, rotacionado a cada
    uso;
  - BCrypt.
- **Em produção, o Cloudflare Access fica na frente**, liberando só os e-mails dos
  dois. Ele é uma camada a mais: a aplicação não confia nos cabeçalhos dele e continua
  segura sem ele, por exemplo em dev e no e2e.

## Alternativas consideradas

- **Copiar o fluxo completo de contas do Flux:** descartada. Seria escopo de produto
  público sem usuário público.
- **Login só pelo Cloudflare Access**, com a aplicação confiando no JWT do Access:
  descartada. Prenderia o desenvolvimento e os testes à Cloudflare, e um erro de
  configuração no Access deixaria a aplicação aberta.
- **E-mail para "esqueci a senha"** (Gmail com senha de app): adiada. Com duas pessoas,
  a redefinição pelo outro resolve. Pode voltar junto com os lembretes por e-mail, se
  um dia fizerem falta.

## Consequências

- A Fatia 00 fica menor: login, troca de senha e tela Família.
- Se os dois esquecerem a senha ao mesmo tempo, a recuperação é por um comando no
  servidor, documentado no `DEPLOY.md` na Fatia 02.
- Abrir o sistema para outras pessoas no futuro exigiria um ADR novo, com cadastro e
  e-mail.
