package com.dayflow.acesso.interno;

import java.time.Duration;

public enum FinalidadeToken {
    CONFIRMACAO(Duration.ofHours(24)),
    REDEFINICAO(Duration.ofMinutes(30));

    private final Duration validade;

    FinalidadeToken(Duration validade) {
        this.validade = validade;
    }

    public Duration validade() {
        return validade;
    }
}
