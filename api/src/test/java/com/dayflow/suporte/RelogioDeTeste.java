package com.dayflow.suporte;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

public class RelogioDeTeste extends Clock {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private Duration deslocamento = Duration.ZERO;
    private Instant fixo;

    @Override
    public ZoneId getZone() {
        return FUSO;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        if (fixo != null) {
            return Clock.fixed(fixo, zone);
        }
        return Clock.offset(Clock.system(zone), deslocamento);
    }

    @Override
    public synchronized Instant instant() {
        if (fixo != null) {
            return fixo;
        }
        return Instant.now().plus(deslocamento);
    }

    public synchronized void fixar(Instant instante) {
        fixo = instante;
    }

    public synchronized void avancar(Duration duracao) {
        if (fixo != null) {
            fixo = fixo.plus(duracao);
            return;
        }
        deslocamento = deslocamento.plus(duracao);
    }

    public synchronized void reiniciar() {
        deslocamento = Duration.ZERO;
        fixo = null;
    }
}
