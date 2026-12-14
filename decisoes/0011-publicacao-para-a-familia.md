# ADR 0011 — Publicação privada para a família

- **Status:** Aceito
- **Data:** 2026-12-14

## Contexto

O DayFlow continua um projeto de portfólio público, com dados fictícios, mas passa a ter uma instância privada para a família. A capacidade necessária para uma VM ARM não estava disponível na região escolhida; por isso, o servidor temporário é um PC Windows com Docker Desktop. A mesma operação deve migrar depois para uma VM ARM sem alterar as imagens nem os arquivos de operação.

## Decisão

- Publicar imagens Linux `amd64` e `arm64` no registro a cada atualização da `main`, com manifesto combinado, runners nativos e ações presas por revisão completa.
- O operador em contêiner consulta o digest público do canal principal, baixa por digest, confere a revisão e o hash dos arquivos de operação, faz backup, troca as imagens e reverte se a saúde falhar.
- O compose de produção não constrói imagens, não publica portas e separa banco, API e web. Um túnel de saída entrega somente a web em uma rede de borda; o nginx aceita o IP do cliente somente do IP fixo do túnel.
- Backups diários e pré-deploy são cifrados com a chave pública do dono e enviados por uma URL de escrita limitada. A restauração é testada em Postgres descartável.
- A sessão da camada de acesso vencida no PWA provoca uma nova passagem controlada pela borda, sem laço.
- Migrações futuras só podem ser consideradas aditivas quando criam tabela, índice não único ou coluna nula/com valor padrão. Qualquer outra mudança exige plano de implantação e restauração manual se a reversão indicar alteração no banco.

## Alternativas consideradas

- Deploy por SSH com chave limitada, runner próprio e atualização por tag: descartados porque exigem entrada no servidor, segredo de deploy ou não conferem a operação antes da troca.
- Montagem ARM por emulação: descartada em favor dos runners nativos.
- Distribuição WSL com temporizadores: descartada; o operador é o mesmo contêiner no PC e no futuro servidor Linux.
- Login interativo do túnel, imagens com `build` no compose raiz, cliente de nuvem com chave permanente e liberar rotas de confirmação na camada de acesso: descartados por ampliar privilégios ou superfície de acesso.

## Consequências

- PC desligado, suspenso, reiniciando ou sem login deixa o serviço indisponível. Energia, internet doméstica, espaço em disco e memória são riscos aceitos.
- Quem controla a conta do Windows, o Docker Desktop ou o socket montado no operador controla a produção. O socket equivale a privilégios administrativos no Docker; endurecimento do contêiner não elimina esse risco.
- Os projetos compartilham o Docker Desktop. É proibido executar `prune`; parar, remover ou derrubar os projetos de produção fora do runbook; remover recursos nomeados da produção; limpar ou redefinir o Docker Desktop; sair do Docker Desktop ou desativar sua inicialização automática.
- O operador é atualizado manualmente quando seus arquivos mudam. Falhas de deploy e de backup são avisadas por e-mail; a publicação não conversa com o servidor.
- Links de confirmação e redefinição devem ser abertos em navegador já autorizado. A instalação PWA em alguns aparelhos pode precisar usar uma aba do navegador se a sessão não voltar após a reentrada.
- A reversão restaura apenas as imagens. Se uma migração não aditiva foi aplicada, a restauração do backup pré-deploy é responsabilidade do operador.
