package com.dayflow.compartilhado.eventos;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LimpezaDeEventos {
    private static final Logger LOGGER = LoggerFactory.getLogger(LimpezaDeEventos.class);
    private final JdbcTemplate jdbc; private final Clock clock;
    public LimpezaDeEventos(JdbcTemplate jdbc, Clock clock) { this.jdbc = jdbc; this.clock = clock; }
    @Scheduled(cron = "0 30 3 * * *", zone = "America/Sao_Paulo") public void apagarAntigas() {
        int apagadas = jdbc.update("delete from event_publication where publication_date < ?", Timestamp.from(Instant.now(clock).minus(Duration.ofDays(7))));
        if (apagadas > 0) LOGGER.warn("{} publicações de evento com mais de 7 dias foram apagadas sem conclusão", apagadas);
    }
}
