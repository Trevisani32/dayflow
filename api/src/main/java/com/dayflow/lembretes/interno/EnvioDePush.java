package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.util.concurrent.CompletableFuture;

interface EnvioDePush {
    CompletableFuture<ResultadoDoEnvio> enviar(Aparelho destino, Notificacao notificacao, Instant agora);
}
