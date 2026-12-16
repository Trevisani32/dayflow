package com.dayflow.tempo.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import com.dayflow.atividades.AtividadeMudouDeEspaco;
import com.dayflow.atividades.AtividadeSeraExcluida;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
class TempoSegueAAtividade {

    private final RegistroDeTempoRepository registros;
    private final CronometroRepository cronometros;
    private final ServicoDeTempo tempo;
    private final Clock clock;

    TempoSegueAAtividade(RegistroDeTempoRepository registros, CronometroRepository cronometros,
                          ServicoDeTempo tempo, Clock clock) {
        this.registros = registros;
        this.cronometros = cronometros;
        this.tempo = tempo;
        this.clock = clock;
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void mover(AtividadeMudouDeEspaco evento) {
        registros.travar(evento.usuarioId());
        Instant agora = Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
        registros.moverDaAtividade(evento.atividadeId(), evento.espacoDeDestino(), agora);
        cronometros.moverDaAtividade(evento.atividadeId(), evento.espacoDeDestino());
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void antesDeExcluir(AtividadeSeraExcluida evento) {
        registros.travar(evento.usuarioId());
        tempo.pararAntesDeExcluir(evento.usuarioId(), evento.atividadeId());
    }
}
