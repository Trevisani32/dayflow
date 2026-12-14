package com.dayflow.calendario.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EventoTest {

    @Test
    void criaTituloBuscaSemAcentosEMinusculo() {
        Evento evento = novo();

        assertThat(evento.getTituloBusca()).isEqualTo("reuniao de pauta");
    }

    @Test
    void alterarRecalculaTituloBuscaTrocaEspacoEAtualizaInstante() {
        Evento evento = novo();
        Instant atualizado = Instant.parse("2030-01-10T12:01:00Z");

        evento.alterar(9L, dados("Ação revisada"), atualizado);

        assertThat(evento.getEspacoId()).isEqualTo(9L);
        assertThat(evento.getTituloBusca()).isEqualTo("acao revisada");
        assertThat(evento.getAtualizadoEm()).isEqualTo(atualizado);
    }

    @Test
    void alterarMantemAutorECriacao() {
        Evento evento = novo();
        Instant criado = evento.getCriadoEm();

        evento.alterar(2L, dados("Depois"), criado.plusSeconds(60));

        assertThat(evento.getCriadoPor()).isEqualTo(7L);
        assertThat(evento.getCriadoEm()).isEqualTo(criado);
    }

    private Evento novo() {
        return new Evento(1L, 7L, dados("Reunião de Pauta"), Instant.parse("2030-01-10T12:00:00Z"));
    }

    private DadosDoEvento dados(String titulo) {
        return new DadosDoEvento(titulo, LocalDate.of(2030, 1, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                "Sala", "Descrição", Repeticao.SEMANAL, LocalDate.of(2030, 12, 31));
    }
}
