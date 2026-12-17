package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.stream.Stream;

import com.dayflow.atividades.PrazoDeAtividade;
import com.dayflow.calendario.OcorrenciaDeEvento;
import com.dayflow.financas.VencimentoDeConta;
import com.dayflow.lembretes.interno.CalculoDosLembretes.Fontes;
import com.dayflow.metas.PrazoDeMeta;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import static org.assertj.core.api.Assertions.assertThat;

class CalculoDosLembretesTest {
    private static final ZoneId ZONA = ZoneId.of("America/Sao_Paulo");
    private static final Instant INICIO = Instant.parse("2026-12-16T12:00:00Z");
    private Preferencias preferencias(int eventos, Quando atividade, Quando conta, Quando meta, int hora, int resumo, Instant marco) {
        Preferencias p = Preferencias.nova(1L, new Preferencias.PreferenciasValores(true, eventos, true, atividade, true, conta, true, meta, hora, true, resumo), marco == null ? INICIO : marco);
        if (marco == null) return Preferencias.padrao(1L, INICIO);
        return p;
    }
    private ZonedDateTime agora(String texto) { return ZonedDateTime.parse(texto).withZoneSameInstant(ZONA); }
    private Fontes fontesEvento(LocalDate data, LocalTime inicio) { return new Fontes(List.of(new OcorrenciaDeEvento(1L, 1L, "Reunião", data, inicio, "Sala")), List.of(), List.of(), List.of()); }

    @Test void eventoTemMomentoELimiteExatos() {
        ZonedDateTime agora = agora("2026-12-17T09:45:00-03:00");
        var devido = CalculoDosLembretes.devidos(preferencias(15, Quando.NO_DIA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 7, null), agora, INICIO, fontesEvento(agora.toLocalDate(), LocalTime.of(10, 0)));
        assertThat(devido).singleElement().satisfies(d -> { assertThat(d.momento()).isEqualTo(Instant.parse("2026-12-17T12:45:00Z")); assertThat(d.limite()).isEqualTo(Instant.parse("2026-12-17T13:00:00Z")); });
    }
    @Test void bordasDaToleranciaESaoExclusivasNoFim() {
        Instant momento = Instant.parse("2026-12-17T11:00:00Z"), limite = Instant.parse("2026-12-18T03:00:00Z");
        assertThat(CalculoDosLembretes.devido(momento, limite, momento.plusSeconds(7199), INICIO, null)).isTrue();
        assertThat(CalculoDosLembretes.devido(momento, limite, momento.plusSeconds(7200), INICIO, null)).isFalse();
    }
    @Test void marcoPosteriorEstendeSemUltrapassarOLimite() {
        Instant momento = Instant.parse("2026-12-17T12:30:00Z"), limite = Instant.parse("2026-12-17T13:30:00Z"), marco = Instant.parse("2026-12-17T12:50:00Z");
        assertThat(CalculoDosLembretes.devido(momento, limite, Instant.parse("2026-12-17T12:51:00Z"), INICIO, marco)).isTrue();
        assertThat(CalculoDosLembretes.devido(momento, limite, limite, INICIO, marco)).isFalse();
    }
    @Test void inicioNuncaEPerfuradoPeloMarco() {
        Instant momento = Instant.parse("2026-12-17T12:45:00Z"), inicio = Instant.parse("2026-12-17T12:50:00Z"), marco = Instant.parse("2026-12-17T12:55:00Z");
        assertThat(CalculoDosLembretes.devido(momento, Instant.parse("2026-12-17T13:00:00Z"), marco, inicio, marco)).isFalse();
    }
    @Test void atividadeComHoraAvancaUmaHoraEContaUsaVespa() {
        ZonedDateTime agora = agora("2026-12-16T23:30:00-03:00");
        Fontes fontes = new Fontes(List.of(), List.of(new PrazoDeAtividade(2L, 1L, "Entrega", agora.toLocalDate().plusDays(1), LocalTime.of(0, 30))),
                List.of(new VencimentoDeConta(3L, 1L, "Luz", agora.toLocalDate().plusDays(1))), List.of());
        assertThat(CalculoDosLembretes.devidos(preferencias(15, Quando.NO_DIA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 7, null), agora, INICIO, fontes))
                .extracting(CalculoDosLembretes.Devido::chave).containsExactly("ATIVIDADE:2:2026-12-17");
    }
    @Test void resumoIgnoraMarcoMasRespeitaInicio() {
        ZonedDateTime agora = agora("2026-12-17T09:31:00-03:00");
        Preferencias p = preferencias(15, Quando.NO_DIA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 9, Instant.parse("2026-12-17T12:30:00Z"));
        assertThat(CalculoDosLembretes.resumoDevido(p, agora, INICIO)).isPresent();
    }
    @Test void tiposDesligadosNaoGeram() {
        ZonedDateTime agora = agora("2026-12-17T09:45:00-03:00");
        Preferencias p = Preferencias.nova(1L, new Preferencias.PreferenciasValores(false, 15, false, Quando.NO_DIA, false, Quando.NA_VESPERA, false, Quando.NA_VESPERA, 8, false, 7), INICIO);
        assertThat(CalculoDosLembretes.devidos(p, agora, INICIO, fontesEvento(agora.toLocalDate(), LocalTime.of(10, 0)))).isEmpty();
        assertThat(CalculoDosLembretes.resumoDevido(p, agora, INICIO)).isEmpty();
    }
    @Test void ttlEClampado() {
        Instant agora = Instant.parse("2026-12-17T12:00:00Z");
        assertThat(CalculoDosLembretes.ttl(agora.plusSeconds(59), agora)).isEqualTo(60);
        assertThat(CalculoDosLembretes.ttl(agora.plusSeconds(86_401), agora)).isEqualTo(86_400);
    }
    @Test void contaNaVesperaUsaODiaAnteriorAoVencimento() {
        ZonedDateTime agora = agora("2026-12-17T08:01:00-03:00");
        Fontes fontes = new Fontes(List.of(), List.of(), List.of(new VencimentoDeConta(3L, 1L, "Luz", LocalDate.of(2026, 12, 18))), List.of());
        assertThat(CalculoDosLembretes.devidos(preferencias(15, Quando.NO_DIA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 7, null), agora, INICIO, fontes))
                .extracting(CalculoDosLembretes.Devido::chave).containsExactly("CONTA:3:2026-12-18");
    }
    @Test void horaConfiguradaNaoEUmaHoraFixa() {
        ZonedDateTime agora = agora("2026-12-17T10:01:00-03:00");
        Preferencias p = Preferencias.nova(1L, new Preferencias.PreferenciasValores(true, 15, true, Quando.NO_DIA, true, Quando.NA_VESPERA, true, Quando.NO_DIA, 9, true, 7), INICIO);
        Fontes fontes = new Fontes(List.of(), List.of(), List.of(), List.of(new PrazoDeMeta(4L, 1L, "Meta", agora.toLocalDate())));
        assertThat(CalculoDosLembretes.devidos(p, agora, INICIO, fontes)).extracting(CalculoDosLembretes.Devido::chave).containsExactly("META:4:2026-12-17");
    }
    @Test void ocorrenciasRepetidasEmDiasDiferentesTemChavesDiferentes() {
        Instant inicio = Instant.parse("2026-12-15T12:00:00Z");
        Preferencias p = Preferencias.nova(1L, new Preferencias.PreferenciasValores(true, 15, false, Quando.NO_DIA, false, Quando.NA_VESPERA, false, Quando.NA_VESPERA, 8, false, 7), inicio);
        String primeira = CalculoDosLembretes.devidos(p, agora("2026-12-17T08:01:00-03:00"), inicio, fontesEvento(LocalDate.of(2026, 12, 17), null)).getFirst().chave();
        String segunda = CalculoDosLembretes.devidos(p, agora("2026-12-18T08:01:00-03:00"), inicio, fontesEvento(LocalDate.of(2026, 12, 18), null)).getFirst().chave();
        assertThat(segunda).isNotEqualTo(primeira).isEqualTo("EVENTO:1:2026-12-18");
    }

    @Test void eventoDeDiaInteiroUsaAHoraDasPreferenciasMesmoComAntecedenciaDeUmaHora() {
        Preferencias preferencias = Preferencias.nova(1L, new Preferencias.PreferenciasValores(true, 60, false, Quando.NO_DIA,
                false, Quando.NA_VESPERA, false, Quando.NA_VESPERA, 8, false, 7), INICIO);
        Fontes fontes = fontesEvento(LocalDate.of(2026, 12, 17), null);

        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-17T07:59:00-03:00"), INICIO, fontes)).isEmpty();
        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-17T08:00:00-03:00"), INICIO, fontes))
                .singleElement().satisfies(devido -> {
                    assertThat(devido.momento()).isEqualTo(Instant.parse("2026-12-17T11:00:00Z"));
                    assertThat(devido.limite()).isEqualTo(Instant.parse("2026-12-18T03:00:00Z"));
                });
    }

    @Test void atividadeComHoraTemLimiteExclusivoNoHorarioDoPrazo() {
        Instant marco = Instant.parse("2026-12-17T20:30:00Z");
        Preferencias preferencias = preferencias(15, Quando.NO_DIA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 7, marco);
        Fontes fontes = new Fontes(List.of(), List.of(new PrazoDeAtividade(2L, 1L, "Entrega", LocalDate.of(2026, 12, 17), LocalTime.of(18, 0))), List.of(), List.of());

        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-17T17:00:00-03:00"), INICIO, fontes)).singleElement();
        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-17T18:00:00-03:00"), INICIO, fontes)).isEmpty();
    }

    @Test void atividadeNaVesperaComHoraUsaAHoraDasPreferenciasESomeAntesDoPrazo() {
        Preferencias preferencias = preferencias(15, Quando.NA_VESPERA, Quando.NA_VESPERA, Quando.NA_VESPERA, 8, 7, INICIO);
        Fontes fontes = new Fontes(List.of(), List.of(new PrazoDeAtividade(2L, 1L, "Entrega", LocalDate.of(2026, 12, 18), LocalTime.of(18, 0))), List.of(), List.of());
        Instant inicio = Instant.parse("2026-12-16T12:00:00Z");

        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-17T08:00:00-03:00"), inicio, fontes)).singleElement()
                .satisfies(devido -> assertThat(devido.momento()).isEqualTo(Instant.parse("2026-12-17T11:00:00Z")));
        assertThat(CalculoDosLembretes.devidos(preferencias, agora("2026-12-18T17:00:00-03:00"), inicio, fontes)).isEmpty();
    }

    @ParameterizedTest(name = "devido {0}")
    @MethodSource("bordasDevido")
    void devidoRespeitaCadaBorda(String caso, Instant momento, Instant limite, Instant agora, Instant inicio, Instant marco, boolean esperado) {
        assertThat(CalculoDosLembretes.devido(momento, limite, agora, inicio, marco)).isEqualTo(esperado);
    }

    private static Stream<Arguments> bordasDevido() {
        Instant m = Instant.parse("2026-12-17T12:00:00Z");
        Instant l = Instant.parse("2026-12-18T03:00:00Z");
        Instant inicio = Instant.parse("2026-12-16T12:00:00Z");
        return Stream.of(
                Arguments.of("no momento", m, l, m, inicio, null, true),
                Arguments.of("um segundo antes", m, l, m.minusSeconds(1), inicio, null, false),
                Arguments.of("um segundo depois", m, l, m.plusSeconds(1), inicio, null, true),
                Arguments.of("antes do inicio", m, l, m, m.plusSeconds(1), null, false),
                Arguments.of("inicio igual", m, l, m, m, null, true),
                Arguments.of("tolerancia menos um", m, l, m.plusSeconds(7199), inicio, null, true),
                Arguments.of("tolerancia igual", m, l, m.plusSeconds(7200), inicio, null, false),
                Arguments.of("limite menos um", m, m.plusSeconds(900), m.plusSeconds(899), inicio, null, true),
                Arguments.of("limite igual", m, m.plusSeconds(900), m.plusSeconds(900), inicio, null, false),
                Arguments.of("marco posterior", m, l, m.plusSeconds(7201), inicio, m.plusSeconds(30), true),
                Arguments.of("marco posterior fim", m, l, m.plusSeconds(7230), inicio, m.plusSeconds(30), false),
                Arguments.of("marco anterior nao encurta", m, l, m.plusSeconds(7199), inicio, m.minusSeconds(3600), true),
                Arguments.of("marco anterior fim", m, l, m.plusSeconds(7200), inicio, m.minusSeconds(3600), false),
                Arguments.of("marco no momento", m, l, m.plusSeconds(7199), inicio, m, true),
                Arguments.of("limite antes da tolerancia", m, m.plusSeconds(60), m.plusSeconds(59), inicio, null, true),
                Arguments.of("limite antes exclusivo", m, m.plusSeconds(60), m.plusSeconds(60), inicio, null, false),
                Arguments.of("marco depois do limite nao fura", m, m.plusSeconds(60), m.plusSeconds(60), inicio, m.plusSeconds(30), false),
                Arguments.of("agora muito tarde", m, l, m.plusSeconds(7201), inicio, null, false),
                Arguments.of("inicio muito antigo", m, l, m.plusSeconds(30), m.minusSeconds(1), null, true),
                Arguments.of("momento depois do inicio", m, l, m.plusSeconds(30), m.minusSeconds(1), null, true),
                Arguments.of("momento antes do inicio", m, l, m.plusSeconds(30), m.plusSeconds(1), null, false),
                Arguments.of("marco posterior dentro", m, l, m.plusSeconds(3601), inicio, m.plusSeconds(3600), true),
                Arguments.of("marco posterior fim exclusivo", m, l, m.plusSeconds(10800), inicio, m.plusSeconds(3600), false),
                Arguments.of("limite igual ao momento", m, m, m, inicio, null, false),
                Arguments.of("limite depois do momento", m, m.plusSeconds(1), m, inicio, null, true),
                Arguments.of("marco anterior com limite", m, m.plusSeconds(100), m.plusSeconds(99), inicio, m.minusSeconds(100), true),
                Arguments.of("marco posterior com limite", m, m.plusSeconds(100), m.plusSeconds(99), inicio, m.plusSeconds(50), true),
                Arguments.of("marco posterior limite exclusivo", m, m.plusSeconds(100), m.plusSeconds(100), inicio, m.plusSeconds(50), false),
                Arguments.of("agora antes do momento", m, l, m.minusSeconds(60), inicio, m.minusSeconds(120), false),
                Arguments.of("marco nulo", m, l, m.plusSeconds(60), inicio, null, true));
    }
}
