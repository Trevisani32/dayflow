package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.sql.Timestamp;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
class ReservasDeLembrete {
    private final JdbcTemplate jdbc;
    ReservasDeLembrete(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    boolean reservar(Long usuarioId, String chave, Instant momento, Instant agora) {
        return jdbc.update("insert into lembretes_enviados (usuario_id, chave, momento, criado_em) values (?, ?, ?, ?) on conflict do nothing",
                usuarioId, chave, Timestamp.from(momento), Timestamp.from(agora)) == 1;
    }
    int apagarAntesDe(Instant limite) { return jdbc.update("delete from lembretes_enviados where criado_em < ?", Timestamp.from(limite)); }
}
