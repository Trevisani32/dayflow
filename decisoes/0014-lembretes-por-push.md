# ADR 0014 — Lembretes por push

- **Status:** Aceito.
- **Data:** 2026-12-17.

## Contexto

Lembretes precisam sair sem o aplicativo aberto, no celular e no computador. O servidor é público, atrás de túnel e camada de acesso, e atende uma família pequena. No iPhone, notificações só funcionam com o aplicativo instalado na tela de início.

## Decisão

- Usar Web Push padrão, com VAPID e cifra `aes128gcm`, pelo service worker do Angular, sem service worker próprio.
- Usar `zerodep-web-push-java` com o `HttpClient` do JDK.
- Criar o módulo `lembretes`, que consulta calendários, atividades, metas e finanças pelas interfaces públicas dos módulos. É uma exceção consciente à junção na web do ADR 0009: o push sai do servidor.
- Executar uma rodada por minuto. O momento tem limite e tolerância de duas horas; a última mudança de preferências estende a tolerância de todos os tipos. O resumo não usa esse marco. A ativação de aparelho define o início e não envia pendências anteriores.
- Reservar o lembrete antes do envio, para no máximo uma tentativa, sem reenvio. Agrupar avisos do mesmo tipo na rodada.
- Aceitar apenas serviços de push permitidos, para impedir SSRF. As chaves são geradas pelo operador; ausentes desligam o push e inválidas impedem a API de iniciar.
- Guardar inscrição por pessoa e aparelho: ativar remove a anterior; apenas Sair da conta cancela; a abertura confere a inscrição e reinscreve quando o navegador a troca.
- Guardar preferências por pessoa, não por aparelho. Valores de contas não entram na notificação.

## Alternativas consideradas

- `nl.martijndwars:web-push`, que exige dependências e provedor criptográfico adicionais.
- Implementar a cifra Web Push diretamente com JCA.
- Serviço de terceiros pago ou com conta.
- Fila de lembretes gravada no banco a cada escrita.
- Nova tentativa depois de falha temporária.
- `navigateLastFocusedOrOpen` e `SwPush.requestSubscription`.
- Preferências por aparelho ou chave gerada pela API e guardada no banco.
