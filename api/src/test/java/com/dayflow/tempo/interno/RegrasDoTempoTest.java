package com.dayflow.tempo.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegrasDoTempoTest {

    @Test
    void arredondaMinutosDoCronometroNasBordas() {
        assertThat(RegrasDoTempo.minutosDoCronometro(0)).isEqualTo(1);
        assertThat(RegrasDoTempo.minutosDoCronometro(10)).isEqualTo(1);
        assertThat(RegrasDoTempo.minutosDoCronometro(29)).isEqualTo(1);
        assertThat(RegrasDoTempo.minutosDoCronometro(30)).isEqualTo(1);
        assertThat(RegrasDoTempo.minutosDoCronometro(89)).isEqualTo(1);
        assertThat(RegrasDoTempo.minutosDoCronometro(90)).isEqualTo(2);
        assertThat(RegrasDoTempo.minutosDoCronometro(43_200)).isEqualTo(720);
    }

    @Test
    void dozeHorasExatasNaoSaoLongas() {
        assertThat(RegrasDoTempo.longo(43_200)).isFalse();
    }

    @Test
    void maisDeDozeHorasEConsideradoLongo() {
        assertThat(RegrasDoTempo.longo(43_201)).isTrue();
    }

    @Test
    void diaDoCronometroUsaFusoDeSaoPaulo() {
        assertThat(RegrasDoTempo.diaDe(Instant.parse("2026-12-16T02:30:00Z"), ZoneId.of("America/Sao_Paulo")))
                .isEqualTo(LocalDate.of(2026, 12, 15));
    }

    @Test
    void minutosNuloOuZeroSaoInvalidos() {
        assertThatThrownBy(() -> RegrasDoTempo.validarMinutos(null)).isInstanceOf(CampoInvalidoException.class)
                .hasMessage("Informe as horas ou os minutos.");
        assertThatThrownBy(() -> RegrasDoTempo.validarMinutos(0)).isInstanceOf(CampoInvalidoException.class)
                .hasMessage("Informe as horas ou os minutos.");
    }

    @Test
    void minutosNosLimitesSaoValidos() {
        RegrasDoTempo.validarMinutos(1);
        RegrasDoTempo.validarMinutos(1440);
    }

    @Test
    void minutosAcimaDeVinteEQuatroHorasSaoInvalidos() {
        assertThatThrownBy(() -> RegrasDoTempo.validarMinutos(1441)).isInstanceOf(CampoInvalidoException.class)
                .hasMessage("No máximo 24 horas por registro.");
    }

    @Test
    void diaAtualEValido() {
        RegrasDoTempo.validarDia(LocalDate.of(2026, 12, 16), LocalDate.of(2026, 12, 16));
    }

    @Test
    void diaNuloEInvalido() {
        assertThatThrownBy(() -> RegrasDoTempo.validarDia(null, LocalDate.of(2026, 12, 16)))
                .isInstanceOf(CampoInvalidoException.class).hasMessage("Escolha o dia.");
    }

    @Test
    void diaNoFuturoEInvalido() {
        assertThatThrownBy(() -> RegrasDoTempo.validarDia(LocalDate.of(2026, 12, 17), LocalDate.of(2026, 12, 16)))
                .isInstanceOf(CampoInvalidoException.class).hasMessage("O dia não pode ser no futuro.");
    }

    @Test
    void diaAntesDoAnoDoisMilEInvalido() {
        assertThatThrownBy(() -> RegrasDoTempo.validarDia(LocalDate.of(1999, 12, 31), LocalDate.of(2026, 12, 16)))
                .isInstanceOf(CampoInvalidoException.class).hasMessage("Escolha uma data entre 2000 e 2100.");
    }

    @Test
    void ultimoDiaDeDoisMilECemEValido() {
        RegrasDoTempo.validarDia(LocalDate.of(2100, 12, 31), LocalDate.of(2101, 1, 1));
    }

    @Test
    void correcaoAceitaToleranciaDeTrintaSegundos() {
        Instant inicio = Instant.parse("2026-12-16T12:00:00Z");
        RegrasDoTempo.validarDentroDoDecorrido(2, inicio, inicio.plusSeconds(90));
    }

    @Test
    void correcaoAcimaDaToleranciaEInvalida() {
        Instant inicio = Instant.parse("2026-12-16T12:00:00Z");
        assertThatThrownBy(() -> RegrasDoTempo.validarDentroDoDecorrido(2, inicio, inicio.plusSeconds(89)))
                .isInstanceOf(CampoInvalidoException.class)
                .hasMessage("Não pode passar do tempo em que o cronômetro ficou ligado.");
    }
}
