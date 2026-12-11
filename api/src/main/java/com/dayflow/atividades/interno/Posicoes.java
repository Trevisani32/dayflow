package com.dayflow.atividades.interno;

import java.util.OptionalLong;

final class Posicoes {

    static final long INTERVALO = 1L << 20;

    private Posicoes() {
    }

    static long noFim(Long maior) {
        return maior == null ? INTERVALO : maior + INTERVALO;
    }

    static OptionalLong antesDe(Long anterior, long proxima) {
        if (anterior == null) {
            return OptionalLong.of(proxima - INTERVALO);
        }
        if (proxima - anterior >= 2) {
            return OptionalLong.of(anterior + (proxima - anterior) / 2);
        }
        return OptionalLong.empty();
    }
}
