package com.dayflow.avisos.interno;

import java.time.Instant;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AvisoTest {

    @Test
    void construtorGravaChaveDeBuscaEDatas() {
        Instant agora = Instant.parse("2026-12-14T12:00:00Z");

        Aviso aviso = new Aviso(1L, 2L, "Reunião de manhã", CorDoAviso.AZUL, false, null, agora);

        assertThat(aviso.getTextoBusca()).isEqualTo("reuniao de manha");
        assertThat(aviso.getCriadoEm()).isEqualTo(agora);
        assertThat(aviso.getAtualizadoEm()).isEqualTo(agora);
    }

    @Test
    void alterarTrocaCamposEConservaCriacao() {
        Instant criadoEm = Instant.parse("2026-12-14T12:00:00Z");
        Aviso aviso = new Aviso(1L, 2L, "Antes", CorDoAviso.AMARELO, false, null, criadoEm);
        Instant atualizadoEm = criadoEm.plusSeconds(60);

        aviso.alterar(3L, "Ação revisada", CorDoAviso.ROSA, true, LocalDate.of(2026, 12, 20), atualizadoEm);

        assertThat(aviso.getEspacoId()).isEqualTo(3L);
        assertThat(aviso.getTexto()).isEqualTo("Ação revisada");
        assertThat(aviso.getTextoBusca()).isEqualTo("acao revisada");
        assertThat(aviso.getCor()).isEqualTo(CorDoAviso.ROSA);
        assertThat(aviso.isFixado()).isTrue();
        assertThat(aviso.getValidade()).isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(aviso.getCriadoEm()).isEqualTo(criadoEm);
        assertThat(aviso.getAtualizadoEm()).isEqualTo(atualizadoEm);
    }

    @Test
    void fixarEDesafixarAtualizamEstadoEData() {
        Instant agora = Instant.parse("2026-12-14T12:00:00Z");
        Aviso aviso = novo(null, agora);

        aviso.fixar(true, agora.plusSeconds(1));
        assertThat(aviso.isFixado()).isTrue();
        assertThat(aviso.getAtualizadoEm()).isEqualTo(agora.plusSeconds(1));

        aviso.fixar(false, agora.plusSeconds(2));
        assertThat(aviso.isFixado()).isFalse();
        assertThat(aviso.getAtualizadoEm()).isEqualTo(agora.plusSeconds(2));
    }

    @Test
    void vigenciaIncluiValidadeNulaHojeEAmanha() {
        LocalDate hoje = LocalDate.of(2026, 12, 14);

        assertThat(novo(null, Instant.now()).vigenteEm(hoje)).isTrue();
        assertThat(novo(hoje, Instant.now()).vigenteEm(hoje)).isTrue();
        assertThat(novo(hoje.plusDays(1), Instant.now()).vigenteEm(hoje)).isTrue();
        assertThat(novo(hoje.minusDays(1), Instant.now()).vigenteEm(hoje)).isFalse();
    }

    @Test
    void avisoSemValidadePermaneceVigenteEmQualquerData() {
        Aviso aviso = novo(null, Instant.parse("2026-12-14T12:00:00Z"));

        assertThat(aviso.vigenteEm(LocalDate.of(2000, 1, 1))).isTrue();
        assertThat(aviso.vigenteEm(LocalDate.of(2100, 12, 31))).isTrue();
    }

    private Aviso novo(LocalDate validade, Instant agora) {
        return new Aviso(1L, 2L, "Recado", CorDoAviso.AMARELO, false, validade, agora);
    }
}
