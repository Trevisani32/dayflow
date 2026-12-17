package com.dayflow.lembretes.interno;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.ServicoDePushFalso;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class TesteDoAparelhoIT extends IntegracaoBase {
    @Test void l6Com201EnviaPush() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar(); String endpoint = push.endpoint("ok");
            NavegadorDeTeste.Inscricao inscricao = NavegadorDeTeste.novaInscricao(endpoint); inscrever(usuario, inscricao);
            assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(200).bodyJson().extractingPath("enviado").isEqualTo(true);
            assertThat(push.pedidos()).singleElement().satisfies(p -> {
                assertThat(p.metodo()).isEqualTo("POST");
                assertThat(NavegadorDeTeste.decifrar(inscricao, p.corpo())).contains("DayFlow").contains("/configuracao");
                assertThat(p.cabecalhos()).containsKey("Authorization");
                assertThat(NavegadorDeTeste.conferirVapid(p.cabecalhos().get("Authorization").getFirst(), origem(endpoint)).chavePublica())
                        .isEqualTo("BDSQMZxnIe2wG1dLwn7K71-amgvJj3n8RZyTwHhCzbMiroVtICwwd4ck2vg2KibzbJWmeCa_lQEZ0GF0caSgZOk");
            });
        }
    }

    @Test void l6Com410RemoveAparelho() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            push.responder("expirado", 410); UsuarioDeTeste usuario = usuariosDeTeste.criar(); String endpoint = push.endpoint("expirado"); inscrever(usuario, endpoint);
            assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(200).bodyJson().extractingPath("enviado").isEqualTo(false);
            assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(0);
        }
    }

    @Test void l6ComStatusRecusadosMantemOAparelhoESomaFalha() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste quatrocentos = usuariosDeTeste.criar(), quatrocentosUm = usuariosDeTeste.criar();
            String endpoint400 = push.endpoint("recusado-400"), endpoint401 = push.endpoint("recusado-401");
            inscrever(quatrocentos, endpoint400); inscrever(quatrocentosUm, endpoint401);
            push.responder("recusado-400", 400); push.responder("recusado-401", 401);

            assertThat(api.post(quatrocentos, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint400))).hasStatus(200).bodyJson().extractingPath("enviado").isEqualTo(false);
            assertThat(api.post(quatrocentosUm, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint401))).hasStatus(200).bodyJson().extractingPath("enviado").isEqualTo(false);

            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where endpoint=?", Integer.class, endpoint400)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where endpoint=?", Integer.class, endpoint401)).isEqualTo(1);
        }
    }

    @Test void l6AssinaVapidComExpiracaoDeDozeHoras() throws Exception {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            java.time.Instant agora = java.time.Instant.parse("2026-12-17T12:00:00Z");
            relogio.fixar(agora);
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            String endpoint = push.endpoint("vapid-expira");
            inscrever(usuario, endpoint);

            assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(200);

            String autorizacao = push.pedidos().getFirst().cabecalhos().get("Authorization").getFirst();
            String carga = NavegadorDeTeste.conferirVapid(autorizacao, origem(endpoint)).carga();
            long exp = JsonMapper.builder().build().readTree(carga).get("exp").asLong();
            assertThat(exp).isEqualTo(agora.plus(java.time.Duration.ofHours(12)).getEpochSecond());
            assertThat(exp).isLessThanOrEqualTo(agora.plus(java.time.Duration.ofHours(24)).getEpochSecond());
        }
    }

    @Test void l6NaoEnviaParaEndpointDeOutraPessoa() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(); String endpoint = push.endpoint("alheio"); inscrever(a, endpoint);
            assertThat(api.post(b, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(404);
        }
    }

    @Test void l6TemLimiteDeCincoEmDezMinutos() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar(); String endpoint = push.endpoint("limite"); inscrever(usuario, endpoint);
            for (int indice = 0; indice < 5; indice++) assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(200);
            assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint(endpoint))).hasStatus(429);
        }
    }

    @Test void l6ValidaEndpoint() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", "{\"endpoint\":\"\"}")).hasStatus(400);
    }

    @Test void l6SemInscricaoRetornaNaoEncontrado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", corpoEndpoint("http://localhost:19410/push/ausente"))).hasStatus(404);
    }

    private void inscrever(UsuarioDeTeste usuario, String endpoint) { inscrever(usuario, NavegadorDeTeste.novaInscricao(endpoint)); }
    private void inscrever(UsuarioDeTeste usuario, NavegadorDeTeste.Inscricao inscricao) { assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao.json())).hasStatus(204); }
    private static String corpoEndpoint(String endpoint) { return "{\"endpoint\":\"" + endpoint + "\"}"; }
    private static String origem(String endpoint) { java.net.URI uri = java.net.URI.create(endpoint); return uri.getScheme() + "://" + uri.getAuthority(); }
}
