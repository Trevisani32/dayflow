package com.dayflow.lembretes.interno;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class LimpezaDosLembretes {
    private final ReservasDeLembrete reservas;
    private final Clock clock;
    LimpezaDosLembretes(ReservasDeLembrete reservas, Clock clock) { this.reservas = reservas; this.clock = clock; }
    @Scheduled(cron = "0 45 3 * * *", zone = "America/Sao_Paulo")
    void limpar() { reservas.apagarAntesDe(Instant.now(clock).minus(Duration.ofDays(3))); }
}
