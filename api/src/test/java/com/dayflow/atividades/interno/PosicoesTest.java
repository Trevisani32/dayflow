package com.dayflow.atividades.interno;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PosicoesTest {

    @Test
    void noFimSemCartoesUsaOIntervalo() {
        assertThat(Posicoes.noFim(null)).isEqualTo(Posicoes.INTERVALO);
    }

    @Test
    void noFimSomaOIntervaloAoMaior() {
        assertThat(Posicoes.noFim(5L)).isEqualTo(5L + Posicoes.INTERVALO);
    }

    @Test
    void antesDoPrimeiroReservaUmIntervalo() {
        assertThat(Posicoes.antesDe(null, Posicoes.INTERVALO * 3).getAsLong()).isEqualTo(Posicoes.INTERVALO * 2);
    }

    @Test
    void encontraOMeioExatoEntreDuasPosicoes() {
        assertThat(Posicoes.antesDe(0L, Posicoes.INTERVALO).getAsLong()).isEqualTo(Posicoes.INTERVALO / 2);
    }

    @Test
    void encontraOMeioQuandoSobramDuasPosicoes() {
        assertThat(Posicoes.antesDe(10L, 12L).getAsLong()).isEqualTo(11L);
    }

    @Test
    void recusaIntervaloComUmaOuNenhumaPosicaoLivre() {
        assertThat(Posicoes.antesDe(10L, 11L)).isEmpty();
        assertThat(Posicoes.antesDe(10L, 10L)).isEmpty();
    }
}
