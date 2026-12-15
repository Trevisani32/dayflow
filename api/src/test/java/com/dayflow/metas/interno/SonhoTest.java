package com.dayflow.metas.interno;

import java.time.Instant;

import com.dayflow.compartilhado.texto.TextoComparavel;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SonhoTest {

    @Test
    void construtorCriaChaveDeBusca() {
        Sonho sonho = new Sonho(1L, 2L, "Viagem ao Japão", null, Ilustracao.MONTANHA, Instant.EPOCH);

        assertThat(sonho.getNomeBusca()).isEqualTo(TextoComparavel.chave("Viagem ao Japão"));
    }

    @Test
    void alterarRecalculaChaveDeBusca() {
        Sonho sonho = new Sonho(1L, 2L, "Viagem", null, Ilustracao.MONTANHA, Instant.EPOCH);

        sonho.alterar(1L, "Casa em São Paulo", null, Ilustracao.MONTANHA, Instant.EPOCH.plusSeconds(1));

        assertThat(sonho.getNomeBusca()).isEqualTo(TextoComparavel.chave("Casa em São Paulo"));
    }

    @Test
    void alterarTrocaEspacoDescricaoEIlustracao() {
        Sonho sonho = new Sonho(1L, 2L, "Viagem", null, Ilustracao.MONTANHA, Instant.EPOCH);

        sonho.alterar(3L, "Casa", "Na praia", Ilustracao.CASA, Instant.EPOCH.plusSeconds(1));

        assertThat(sonho.getEspacoId()).isEqualTo(3L);
        assertThat(sonho.getDescricao()).isEqualTo("Na praia");
        assertThat(sonho.getIlustracao()).isEqualTo(Ilustracao.CASA);
    }
}
