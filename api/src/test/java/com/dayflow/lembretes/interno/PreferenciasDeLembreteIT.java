package com.dayflow.lembretes.interno;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class PreferenciasDeLembreteIT extends IntegracaoBase {
    private static final String VALIDAS = "{\"eventos\":true,\"eventosMinutos\":30,\"atividades\":true,\"atividadesQuando\":\"NO_DIA\",\"contas\":true,\"contasQuando\":\"NA_VESPERA\",\"metas\":true,\"metasQuando\":\"NA_VESPERA\",\"horaDosLembretes\":8,\"resumo\":true,\"horaDoResumo\":7}";
    @Test void l1DevolvePadroesSemGravar() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.get(usuario, "/api/lembretes")).hasStatus(200).bodyJson().extractingPath("preferencias.eventosMinutos").isEqualTo(15);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(0);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("chavePublica").isEqualTo("BDSQMZxnIe2wG1dLwn7K71-amgvJj3n8RZyTwHhCzbMiroVtICwwd4ck2vg2KibzbJWmeCa_lQEZ0GF0caSgZOk");
        assertThat(jdbc.queryForObject("select count(*) from preferencias_de_lembrete where usuario_id=?", Integer.class, usuario.id())).isZero();
    }
    @Test void l2GravaERetornaOObjetoConfirmado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        relogio.fixar(Instant.parse("2026-12-16T12:00:00Z"));
        assertThat(api.put(usuario, "/api/lembretes/preferencias", VALIDAS)).hasStatus(200).bodyJson().extractingPath("eventosMinutos").isEqualTo(30);
        Instant antes = jdbc.queryForObject("select atualizado_em from preferencias_de_lembrete where usuario_id=?", Instant.class, usuario.id());
        relogio.fixar(Instant.parse("2026-12-16T12:01:00Z"));
        usuariosDeTeste.renovarToken(usuario);
        assertThat(api.put(usuario, "/api/lembretes/preferencias", VALIDAS.replace("\"eventosMinutos\":30", "\"eventosMinutos\":60"))).hasStatus(200);
        assertThat(jdbc.queryForObject("select atualizado_em from preferencias_de_lembrete where usuario_id=?", Instant.class, usuario.id())).isAfter(antes);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("preferencias.eventosMinutos").isEqualTo(60);
    }
    @Test void l2ValidaCampoNaOrdemDoContrato() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.put(usuario, "/api/lembretes/preferencias", "{}"), "eventos", "Informe se este lembrete fica ligado.");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/lembretes/preferencias", VALIDAS.replace("30", "10")), "eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos.");
    }
    @Test void preferenciasSaoIsoladasPorPessoa() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar();
        api.put(a, "/api/lembretes/preferencias", VALIDAS);
        assertThat(api.get(b, "/api/lembretes")).bodyJson().extractingPath("preferencias.eventosMinutos").isEqualTo(15);
    }
    @Test void aceitaAsDuasBordasDeHorario() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String cinco = VALIDAS.replace("\"horaDosLembretes\":8", "\"horaDosLembretes\":5").replace("\"horaDoResumo\":7", "\"horaDoResumo\":5");
        assertThat(api.put(usuario, "/api/lembretes/preferencias", cinco)).hasStatus(200).bodyJson().extractingPath("horaDosLembretes").isEqualTo(5);
        String vinteEDuas = VALIDAS.replace("\"horaDosLembretes\":8", "\"horaDosLembretes\":22").replace("\"horaDoResumo\":7", "\"horaDoResumo\":22");
        assertThat(api.put(usuario, "/api/lembretes/preferencias", vinteEDuas)).hasStatus(200).bodyJson().extractingPath("horaDoResumo").isEqualTo(22);
    }
    @Test void corpoAusenteInformaEventosPrimeiro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(mvc.put().uri("/api/lembretes/preferencias").header(org.springframework.http.HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange(), "eventos", "Informe se este lembrete fica ligado.");
    }

    @ParameterizedTest(name = "preferencia invalida {0}")
    @MethodSource("preferenciasInvalidas")
    void validaCadaCampoObrigatorioDaPreferencia(String caso, String corpo, String campo, String mensagem) {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.put(usuario, "/api/lembretes/preferencias", corpo), campo, mensagem);
    }

    private static Stream<Arguments> preferenciasInvalidas() {
        return Stream.of(
                Arguments.of("eventos nulo", VALIDAS.replace("\"eventos\":true", "\"eventos\":null"), "eventos", "Informe se este lembrete fica ligado."),
                Arguments.of("atividades nulo", VALIDAS.replace("\"atividades\":true", "\"atividades\":null"), "atividades", "Informe se este lembrete fica ligado."),
                Arguments.of("contas nulo", VALIDAS.replace("\"contas\":true", "\"contas\":null"), "contas", "Informe se este lembrete fica ligado."),
                Arguments.of("metas nulo", VALIDAS.replace("\"metas\":true", "\"metas\":null"), "metas", "Informe se este lembrete fica ligado."),
                Arguments.of("resumo nulo", VALIDAS.replace("\"resumo\":true", "\"resumo\":null"), "resumo", "Informe se este lembrete fica ligado."),
                Arguments.of("minutos zero", VALIDAS.replace("\"eventosMinutos\":30", "\"eventosMinutos\":0"), "eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos."),
                Arguments.of("minutos dez", VALIDAS.replace("\"eventosMinutos\":30", "\"eventosMinutos\":10"), "eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos."),
                Arguments.of("minutos sessenta e um", VALIDAS.replace("\"eventosMinutos\":30", "\"eventosMinutos\":61"), "eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos."),
                Arguments.of("minutos nulo", VALIDAS.replace("\"eventosMinutos\":30", "\"eventosMinutos\":null"), "eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos."),
                Arguments.of("quando desconhecido", VALIDAS.replace("\"atividadesQuando\":\"NO_DIA\"", "\"atividadesQuando\":\"HOJE\""), "atividadesQuando", "Escolha no dia ou na véspera."),
                Arguments.of("quando nulo", VALIDAS.replace("\"atividadesQuando\":\"NO_DIA\"", "\"atividadesQuando\":null"), "atividadesQuando", "Escolha no dia ou na véspera."),
                Arguments.of("quando da conta desconhecido", VALIDAS.replace("\"contasQuando\":\"NA_VESPERA\"", "\"contasQuando\":\"HOJE\""), "contasQuando", "Escolha no dia ou na véspera."),
                Arguments.of("quando da conta nulo", VALIDAS.replace("\"contasQuando\":\"NA_VESPERA\"", "\"contasQuando\":null"), "contasQuando", "Escolha no dia ou na véspera."),
                Arguments.of("quando da meta desconhecido", VALIDAS.replace("\"metasQuando\":\"NA_VESPERA\"", "\"metasQuando\":\"HOJE\""), "metasQuando", "Escolha no dia ou na véspera."),
                Arguments.of("quando da meta nulo", VALIDAS.replace("\"metasQuando\":\"NA_VESPERA\"", "\"metasQuando\":null"), "metasQuando", "Escolha no dia ou na véspera."),
                Arguments.of("hora quatro", VALIDAS.replace("\"horaDosLembretes\":8", "\"horaDosLembretes\":4"), "horaDosLembretes", "Escolha um horário entre 5h e 22h."),
                Arguments.of("hora vinte e tres", VALIDAS.replace("\"horaDosLembretes\":8", "\"horaDosLembretes\":23"), "horaDosLembretes", "Escolha um horário entre 5h e 22h."),
                Arguments.of("hora nula", VALIDAS.replace("\"horaDosLembretes\":8", "\"horaDosLembretes\":null"), "horaDosLembretes", "Escolha um horário entre 5h e 22h."),
                Arguments.of("resumo antes da hora", VALIDAS.replace("\"horaDoResumo\":7", "\"horaDoResumo\":4"), "horaDoResumo", "Escolha um horário entre 5h e 22h."),
                Arguments.of("resumo depois da hora", VALIDAS.replace("\"horaDoResumo\":7", "\"horaDoResumo\":23"), "horaDoResumo", "Escolha um horário entre 5h e 22h."),
                Arguments.of("resumo sem hora", VALIDAS.replace("\"horaDoResumo\":7", "\"horaDoResumo\":null"), "horaDoResumo", "Escolha um horário entre 5h e 22h."));
    }
}
