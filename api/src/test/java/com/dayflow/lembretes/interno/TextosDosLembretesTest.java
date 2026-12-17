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
import com.dayflow.lembretes.interno.CalculoDosLembretes.Devido;
import com.dayflow.metas.PrazoDeMeta;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class TextosDosLembretesTest {
    private static final Instant MOMENTO = Instant.parse("2026-12-17T12:45:00Z");
    @Test void eventoTemTextoUrlTagETipoUrgente() {
        Devido devido = new Devido(TipoDeLembrete.EVENTO, "EVENTO:7:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(7L, 1L, "Planejamento", LocalDate.of(2026, 12, 17), LocalTime.of(10, 0), "Sala"));
        Notificacao n = TextosDosLembretes.agrupar(List.of(devido), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))).getFirst();
        assertThat(n.titulo()).isEqualTo("Planejamento"); assertThat(n.corpo()).isEqualTo("Hoje às 10:00 · Sala"); assertThat(n.url()).isEqualTo("/calendario?dia=2026-12-17&evento=7"); assertThat(n.urgente()).isTrue();
    }
    @Test void grupoUneTitulosNaOrdemDoMomentoEDoTituloETemUmaNotificacao() {
        Devido a = new Devido(TipoDeLembrete.EVENTO, "EVENTO:1:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(1L,1L,"B",LocalDate.of(2026,12,17),LocalTime.of(10,0),null));
        Devido b = new Devido(TipoDeLembrete.EVENTO, "EVENTO:2:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(2L,1L,"A",LocalDate.of(2026,12,17),LocalTime.of(11,0),null));
        Devido c = new Devido(TipoDeLembrete.EVENTO, "EVENTO:3:2026-12-17", MOMENTO.plusSeconds(60), MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(3L,1L,"C",LocalDate.of(2026,12,17),LocalTime.of(11,30),null));
        assertThat(TextosDosLembretes.agrupar(List.of(a,c,b), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo")))).singleElement().satisfies(n -> {
            assertThat(n.titulo()).isEqualTo("3 eventos");
            assertThat(n.corpo()).isEqualTo("A, B, C");
            assertThat(n.url()).isEqualTo("/calendario?dia=2026-12-17");
        });
    }
    @Test void corteNaoParteEmoji() { assertThat(TextosDosLembretes.cortar("😀".repeat(81), 80).codePointCount(0, TextosDosLembretes.cortar("😀".repeat(81), 80).length())).isEqualTo(80); }
    @Test void jsonSegueContratoDoServiceWorker() throws Exception {
        var json = JsonMapper.builder().build().readTree(TextosDosLembretes.teste(MOMENTO).json());
        assertThat(json.get("notification").get("data").get("onActionClick").get("default").get("operation").asString()).isEqualTo("focusLastFocusedOrOpen");
    }
    @Test void resumoVazioNaoExiste() { assertThat(TextosDosLembretes.resumo(LocalDate.of(2026,12,17), new CalculoDosLembretes.Fontes(List.of(),List.of(),List.of(),List.of()), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo")))).isEmpty(); }
    @Test void grupoCortaOCorpoEmCentoESessentaCaracteres() {
        Devido a = new Devido(TipoDeLembrete.EVENTO, "EVENTO:1:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(1L,1L,"x".repeat(161),LocalDate.of(2026,12,17),LocalTime.of(10,0),null));
        Devido b = new Devido(TipoDeLembrete.EVENTO, "EVENTO:2:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(2L,1L,"y",LocalDate.of(2026,12,17),LocalTime.of(11,0),null));
        assertThat(TextosDosLembretes.agrupar(List.of(a,b), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))).getFirst().corpo()).hasSize(160).endsWith("…");
    }
    @Test void eventoDeAmanhaDizAmanha() {
        Devido devido = new Devido(TipoDeLembrete.EVENTO, "EVENTO:8:2026-12-18", MOMENTO, MOMENTO.plusSeconds(900), new OcorrenciaDeEvento(8L,1L,"Amanhã",LocalDate.of(2026,12,18),LocalTime.of(10,0),null));
        assertThat(TextosDosLembretes.agrupar(List.of(devido), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))).getFirst().corpo()).startsWith("Amanhã às");
    }
    @Test void contaNaoExibeValorNoCorpo() {
        Devido devido = new Devido(TipoDeLembrete.CONTA, "CONTA:3:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new VencimentoDeConta(3L,1L,"Luz",LocalDate.of(2026,12,17)));
        assertThat(TextosDosLembretes.agrupar(List.of(devido), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))).getFirst().corpo()).isEqualTo("Vence hoje");
    }

    @Test void atividadeContaEMetaSeguemOsTextosEUrlsExatos() {
        ZonedDateTime agora = ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"));
        List<Notificacao> notificacoes = TextosDosLembretes.agrupar(List.of(
                new Devido(TipoDeLembrete.ATIVIDADE, "ATIVIDADE:11:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900), new PrazoDeAtividade(11L, 1L, "Hoje sem hora", LocalDate.of(2026, 12, 17), null)),
                new Devido(TipoDeLembrete.ATIVIDADE, "ATIVIDADE:12:2026-12-18", MOMENTO.plusSeconds(1), MOMENTO.plusSeconds(900), new PrazoDeAtividade(12L, 1L, "Amanhã com hora", LocalDate.of(2026, 12, 18), LocalTime.of(18, 0))),
                new Devido(TipoDeLembrete.CONTA, "CONTA:13:2026-12-17", MOMENTO.plusSeconds(2), MOMENTO.plusSeconds(900), new VencimentoDeConta(13L, 1L, "Conta de luz", LocalDate.of(2026, 12, 17))),
                new Devido(TipoDeLembrete.META, "META:14:2026-12-17", MOMENTO.plusSeconds(3), MOMENTO.plusSeconds(900), new PrazoDeMeta(14L, 1L, "Meta hoje", LocalDate.of(2026, 12, 17))),
                new Devido(TipoDeLembrete.META, "META:15:2026-12-18", MOMENTO.plusSeconds(4), MOMENTO.plusSeconds(900), new PrazoDeMeta(15L, 1L, "Meta amanhã", LocalDate.of(2026, 12, 18)))
        ), agora);

        assertThat(notificacoes).extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url).containsExactly(
                org.assertj.core.groups.Tuple.tuple("2 prazos de atividades", "Hoje sem hora, Amanhã com hora", "/atividades"),
                org.assertj.core.groups.Tuple.tuple("Conta de luz", "Vence hoje", "/financas?conta=13"),
                org.assertj.core.groups.Tuple.tuple("2 prazos de metas", "Meta hoje, Meta amanhã", "/metas")
        );
        assertThat(TextosDosLembretes.agrupar(List.of(new Devido(TipoDeLembrete.ATIVIDADE, "ATIVIDADE:12:2026-12-18", MOMENTO,
                MOMENTO.plusSeconds(900), new PrazoDeAtividade(12L, 1L, "Amanhã com hora", LocalDate.of(2026, 12, 18), LocalTime.of(18, 0)))), agora).getFirst())
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Amanhã com hora", "Prazo amanhã às 18:00", "/atividades?atividade=12");
        assertThat(TextosDosLembretes.agrupar(List.of(new Devido(TipoDeLembrete.META, "META:15:2026-12-18", MOMENTO,
                MOMENTO.plusSeconds(900), new PrazoDeMeta(15L, 1L, "Meta amanhã", LocalDate.of(2026, 12, 18))),
                new Devido(TipoDeLembrete.CONTA, "CONTA:16:2026-12-18", MOMENTO.plusSeconds(1), MOMENTO.plusSeconds(900),
                        new VencimentoDeConta(16L, 1L, "Conta amanhã", LocalDate.of(2026, 12, 18)))), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url).containsExactly(
                        org.assertj.core.groups.Tuple.tuple("Meta amanhã", "Prazo da meta amanhã", "/metas?meta=15"),
                        org.assertj.core.groups.Tuple.tuple("Conta amanhã", "Vence amanhã", "/financas?conta=16"));
    }

    @Test void itensUnicosDeAtividadeContaEMetaSeguemOsTextosEUrlsExatos() {
        ZonedDateTime agora = ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"));
        assertThat(unico(new Devido(TipoDeLembrete.ATIVIDADE, "ATIVIDADE:11:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900),
                new PrazoDeAtividade(11L, 1L, "Hoje sem hora", LocalDate.of(2026, 12, 17), null)), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Hoje sem hora", "Prazo hoje", "/atividades?atividade=11");
        assertThat(unico(new Devido(TipoDeLembrete.ATIVIDADE, "ATIVIDADE:12:2026-12-18", MOMENTO, MOMENTO.plusSeconds(900),
                new PrazoDeAtividade(12L, 1L, "Amanhã com hora", LocalDate.of(2026, 12, 18), LocalTime.of(18, 0))), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Amanhã com hora", "Prazo amanhã às 18:00", "/atividades?atividade=12");
        assertThat(unico(new Devido(TipoDeLembrete.CONTA, "CONTA:13:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900),
                new VencimentoDeConta(13L, 1L, "Conta de luz", LocalDate.of(2026, 12, 17))), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Conta de luz", "Vence hoje", "/financas?conta=13");
        assertThat(unico(new Devido(TipoDeLembrete.META, "META:14:2026-12-17", MOMENTO, MOMENTO.plusSeconds(900),
                new PrazoDeMeta(14L, 1L, "Meta hoje", LocalDate.of(2026, 12, 17))), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Meta hoje", "Prazo da meta hoje", "/metas?meta=14");
        assertThat(unico(new Devido(TipoDeLembrete.META, "META:15:2026-12-18", MOMENTO, MOMENTO.plusSeconds(900),
                new PrazoDeMeta(15L, 1L, "Meta amanhã", LocalDate.of(2026, 12, 18))), agora))
                .extracting(Notificacao::titulo, Notificacao::corpo, Notificacao::url)
                .containsExactly("Meta amanhã", "Prazo da meta amanhã", "/metas?meta=15");
    }

    @Test void resumoMostraExatamenteTresItensNaSegundaLinha() {
        CalculoDosLembretes.Fontes fontes = new CalculoDosLembretes.Fontes(
                List.of(new OcorrenciaDeEvento(1L, 1L, "Evento", LocalDate.of(2026, 12, 17), LocalTime.of(9, 0), null)),
                List.of(new PrazoDeAtividade(2L, 1L, "Atividade", LocalDate.of(2026, 12, 17), null)),
                List.of(new VencimentoDeConta(3L, 1L, "Conta", LocalDate.of(2026, 12, 17))),
                List.of(new PrazoDeMeta(4L, 1L, "Meta", LocalDate.of(2026, 12, 17))));

        assertThat(TextosDosLembretes.resumo(LocalDate.of(2026, 12, 17), fontes, ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))))
                .hasValueSatisfying(notificacao -> assertThat(notificacao.corpo()).isEqualTo(
                        "1 evento, 1 prazo de atividade, 1 conta a vencer e 1 prazo de meta\n09:00 Evento · Atividade · Conta"));
    }

    @Test void grupoUsaOTtlDoMenorLimite() {
        Notificacao notificacao = TextosDosLembretes.agrupar(List.of(
                new Devido(TipoDeLembrete.EVENTO, "EVENTO:1:2026-12-17", MOMENTO, MOMENTO.plusSeconds(1800), new OcorrenciaDeEvento(1L, 1L, "Primeiro", LocalDate.of(2026, 12, 17), LocalTime.of(10, 0), null)),
                new Devido(TipoDeLembrete.EVENTO, "EVENTO:2:2026-12-17", MOMENTO.plusSeconds(1), MOMENTO.plusSeconds(300), new OcorrenciaDeEvento(2L, 1L, "Segundo", LocalDate.of(2026, 12, 17), LocalTime.of(10, 1), null))
        ), ZonedDateTime.ofInstant(MOMENTO, ZoneId.of("America/Sao_Paulo"))).getFirst();

        assertThat(notificacao.ttlSegundos()).isEqualTo(300);
    }

    @ParameterizedTest(name = "corte {0}")
    @MethodSource("cortes")
    void cortaPorPontoDeCodigoSemExcederOLimite(String caso, String texto, int limite, String esperado) {
        assertThat(TextosDosLembretes.cortar(texto, limite)).isEqualTo(esperado);
    }

    private static Stream<Arguments> cortes() {
        return Stream.of(
                Arguments.of("vazio", "", 80, ""),
                Arguments.of("curto", "abc", 80, "abc"),
                Arguments.of("limite exato", "abc", 3, "abc"),
                Arguments.of("um acima", "abcd", 3, "ab…"),
                Arguments.of("uma letra", "ab", 1, "…"),
                Arguments.of("titulo 81", "x".repeat(81), 80, "x".repeat(79) + "…"),
                Arguments.of("grupo 161", "x".repeat(161), 160, "x".repeat(159) + "…"),
                Arguments.of("emoji curto", "😀abc", 5, "😀abc"),
                Arguments.of("emoji no corte", "😀".repeat(81), 80, "😀".repeat(79) + "…"),
                Arguments.of("acentos", "ação", 4, "ação"),
                Arguments.of("acentos corte", "ações", 4, "açõ…"),
                Arguments.of("espacos", "a b c", 4, "a b…"),
                Arguments.of("pontuacao", "a, b, c", 5, "a, b…"),
                Arguments.of("numero", "12345", 4, "123…"),
                Arguments.of("limite grande", "x".repeat(160), 160, "x".repeat(160)),
                Arguments.of("limite grupo", "x".repeat(162), 160, "x".repeat(159) + "…"),
                Arguments.of("emoji misto", "ab😀cd", 4, "ab😀…"));
    }

    private static Notificacao unico(Devido devido, ZonedDateTime agora) {
        return TextosDosLembretes.agrupar(List.of(devido), agora).getFirst();
    }
}
