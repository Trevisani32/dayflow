package com.dayflow.lembretes.interno;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.Base64;
import java.time.Instant;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AparelhosIT extends IntegracaoBase {
    @Autowired private ServicoDeLembretes servico;
    private String inscricao(String endpoint) { return NavegadorDeTeste.inscricao(endpoint); }
    @Test void criaAtualizaEContaAparelhos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); String endpoint = "http://localhost:19001/push/1";
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint))).hasStatus(204);
        String chave = jdbc.queryForObject("select chave_vapid from aparelhos_de_push where usuario_id=?", String.class, usuario.id());
        assertThat(chave).isNotBlank();
        assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
        String p256dhInicial = jdbc.queryForObject("select p256dh from aparelhos_de_push where usuario_id=?", String.class, usuario.id());
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint))).hasStatus(204);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(1);
        assertThat(jdbc.queryForObject("select p256dh from aparelhos_de_push where usuario_id=?", String.class, usuario.id())).isNotEqualTo(p256dhInicial);
    }
    @Test void recusaServicoForaDaListaEInscricaoMalformada() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("https://evil.example.com/push"))).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("SERVICO_DE_PUSH_RECUSADO");
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", "{\"endpoint\":\"abc\",\"p256dh\":\"x\",\"auth\":\"x\"}")).hasStatus(400);
    }
    @Test void conferirERemoverRespeitamAPessoa() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(); String endpoint = "http://localhost:19002/push/1"; String corpo = inscricao(endpoint);
        api.post(a, "/api/lembretes/aparelhos", corpo);
        assertThat(api.post(a, "/api/lembretes/aparelhos/conferir", corpo)).hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(true);
        assertThat(api.post(b, "/api/lembretes/aparelhos/remover", "{\"endpoint\":\"" + endpoint + "\"}")).hasStatus(204);
        assertThat(api.post(a, "/api/lembretes/aparelhos/conferir", corpo)).bodyJson().extractingPath("inscrito").isEqualTo(true);
    }
    @Test void l4DeOutraPessoaApagaAInscricao() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(); String corpo = inscricao("http://localhost:19003/push/1");
        api.post(a, "/api/lembretes/aparelhos", corpo);
        assertThat(api.post(b, "/api/lembretes/aparelhos/conferir", corpo)).bodyJson().extractingPath("inscrito").isEqualTo(false);
        assertThat(api.get(a, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(0);
    }

    @Test void l4ComChaveVapidAntigaApagaAInscricao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); String corpo = inscricao("http://localhost:19004/push/vapid-antiga");
        api.post(usuario, "/api/lembretes/aparelhos", corpo);
        jdbc.update("update aparelhos_de_push set chave_vapid='chave-antiga' where usuario_id=?", usuario.id());
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/conferir", corpo)).hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(false);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
    }

    @ParameterizedTest(name = "inscricao invalida {0}")
    @MethodSource("inscricoesInvalidas")
    void recusaCadaParteInvalidaDaInscricao(String caso, String corpo, String campo) {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.post(usuario, "/api/lembretes/aparelhos", corpo), campo, "A inscrição deste aparelho é inválida. Ative de novo.");
    }

    @Test void l4InexistenteDevolveFalso() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/conferir", inscricao("http://localhost:19010/push/x")))
                .hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(false);
    }

    @Test void l5InexistenteContinuaIdempotente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/remover", "{\"endpoint\":\"http://localhost:19011/push/x\"}")).hasStatus(204);
    }

    @Test void l3TransfereEndpointParaOutraPessoa() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(); String endpoint = "http://localhost:19012/push/x";
        api.post(a, "/api/lembretes/aparelhos", inscricao(endpoint));
        assertThat(api.post(b, "/api/lembretes/aparelhos", inscricao(endpoint))).hasStatus(204);
        assertThat(api.get(a, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(0);
        assertThat(api.get(b, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(1);
    }

    @Test void l3MantemNoMaximoDezAparelhos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String maisAntigo = "http://localhost:19100/push/0";
        for (int indice = 0; indice < 11; indice++) assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:" + (19100 + indice) + "/push/" + indice))).hasStatus(204);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(10);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where endpoint=?", Integer.class, maisAntigo)).isZero();
    }

    @Test void l3RemoveOAtualizadoHaMaisTempoEMantemOAparelhoAntigoAtualizadoRecentemente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String antigoAtualizado = "http://localhost:19120/push/antigo-atualizado";
        String desatualizado = "http://localhost:19120/push/desatualizado";
        for (int indice = 0; indice < 10; indice++) {
            String endpoint = indice == 0 ? antigoAtualizado : indice == 1 ? desatualizado : "http://localhost:" + (19120 + indice) + "/push/" + indice;
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint))).hasStatus(204);
        }
        Instant ontem = Instant.parse("2026-12-16T12:00:00Z");
        Instant agora = Instant.parse("2026-12-17T12:00:00Z");
        jdbc.update("update aparelhos_de_push set criado_em=?, atualizado_em=? where endpoint=?", java.sql.Timestamp.from(ontem.minusSeconds(1)), java.sql.Timestamp.from(agora), antigoAtualizado);
        jdbc.update("update aparelhos_de_push set atualizado_em=? where endpoint=?", java.sql.Timestamp.from(ontem), desatualizado);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:19131/push/novo"))).hasStatus(204);

        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where endpoint=?", Integer.class, antigoAtualizado)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where endpoint=?", Integer.class, desatualizado)).isZero();
    }

    @Test void substituiTrocaEndpointSemDobrarAparelhos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); String antigo = "http://localhost:19013/push/antigo", novo = "http://localhost:19013/push/novo";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(antigo));
        long id = jdbc.queryForObject("select id from aparelhos_de_push where usuario_id=?", Long.class, usuario.id());
        Instant ontem = Instant.parse("2026-12-16T12:00:00Z");
        jdbc.update("update aparelhos_de_push set criado_em=? where id=?", java.sql.Timestamp.from(ontem), id);
        String pedido = inscricao(novo).replace("}", ",\"substitui\":\"" + antigo + "\"}");
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", pedido)).hasStatus(204);
        assertThat(api.get(usuario, "/api/lembretes")).bodyJson().extractingPath("aparelhos").isEqualTo(1);
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/conferir", inscricao(novo))).hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(true);
        assertThat(jdbc.queryForObject("select id from aparelhos_de_push where usuario_id=?", Long.class, usuario.id())).isEqualTo(id);
        assertThat(jdbc.queryForObject("select criado_em from aparelhos_de_push where usuario_id=?", Instant.class, usuario.id())).isEqualTo(ontem);
    }

    @Test void substituiDeOutraPessoaMantemDezIdsDaPessoaEApagaODonoAnteriorDoNovoEndpoint() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar();
        String antigo = "http://localhost:19014/push/antigo";
        api.post(a, "/api/lembretes/aparelhos", inscricao(antigo));
        for (int indice = 1; indice < 10; indice++) api.post(a, "/api/lembretes/aparelhos", inscricao("http://localhost:" + (19014 + indice) + "/push/a-" + indice));
        String novo = "http://localhost:19025/push/novo-de-b";
        api.post(b, "/api/lembretes/aparelhos", inscricao(novo));
        var idsAntes = jdbc.queryForList("select id from aparelhos_de_push where usuario_id=? order by id", Long.class, a.id());
        assertThat(api.post(a, "/api/lembretes/aparelhos", inscricao(novo).replace("}", ",\"substitui\":\"" + antigo + "\"}"))).hasStatus(204);
        assertThat(jdbc.queryForList("select id from aparelhos_de_push where usuario_id=? order by id", Long.class, a.id())).containsExactlyElementsOf(idsAntes);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, b.id())).isZero();
    }

    @Test void resultadoDoEndpointAntigoNaoApagaNemSomaFalhaDepoisDoSubstitui() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String antigo = "http://localhost:19026/push/antigo", novo = "http://localhost:19026/push/novo";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(antigo));
        long id = jdbc.queryForObject("select id from aparelhos_de_push where usuario_id=?", Long.class, usuario.id());
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(novo).replace("}", ",\"substitui\":\"" + antigo + "\"}"));
        servico.aplicarResultado(id, antigo, ServicoDeLembretes.Agregado.APAGAR, Instant.parse("2026-12-17T12:00:00Z"));
        servico.aplicarResultado(id, antigo, ServicoDeLembretes.Agregado.FALHOU, Instant.parse("2026-12-17T12:00:00Z"));
        assertThat(jdbc.queryForObject("select endpoint from aparelhos_de_push where id=?", String.class, id)).isEqualTo(novo);
        assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where id=?", Integer.class, id)).isZero();
    }

    @Test void substituiDeOutraPessoaOuInexistenteSegueInscricaoNormalESubstituiIgualSoAtualiza() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(), c = usuariosDeTeste.criar();
        String deA = "http://localhost:19027/push/a", deB = "http://localhost:19027/push/b";
        api.post(a, "/api/lembretes/aparelhos", inscricao(deA));
        api.post(b, "/api/lembretes/aparelhos", inscricao(deB));
        String novoB = "http://localhost:19027/push/novo-b";
        assertThat(api.post(b, "/api/lembretes/aparelhos", inscricao(novoB).replace("}", ",\"substitui\":\"" + deA + "\"}"))).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, a.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, b.id())).isEqualTo(2);
        String deC = "http://localhost:19027/push/c";
        assertThat(api.post(c, "/api/lembretes/aparelhos", inscricao(deC).replace("}", ",\"substitui\":\"inexistente\"}"))).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, c.id())).isEqualTo(1);
        assertThat(api.post(a, "/api/lembretes/aparelhos", inscricao(deA).replace("}", ",\"substitui\":\"" + deA + "\"}"))).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, a.id())).isEqualTo(1);
    }

    @Test void substituiComEndpointNovoJaDaMesmaPessoaAtualizaANovaEMantemOCriadoEmMaisAntigo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String antigo = "http://localhost:19028/push/antigo", novo = "http://localhost:19028/push/novo";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(antigo));
        long idAntigo = jdbc.queryForObject("select id from aparelhos_de_push where endpoint=?", Long.class, antigo);
        Instant ontem = Instant.parse("2026-12-16T12:00:00Z");
        jdbc.update("update aparelhos_de_push set criado_em=? where id=?", java.sql.Timestamp.from(ontem), idAntigo);
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(novo));
        long idNovo = jdbc.queryForObject("select id from aparelhos_de_push where endpoint=?", Long.class, novo);
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(novo).replace("}", ",\"substitui\":\"" + antigo + "\"}"))).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("select id from aparelhos_de_push where usuario_id=?", Long.class, usuario.id())).isEqualTo(idNovo);
        assertThat(jdbc.queryForObject("select criado_em from aparelhos_de_push where usuario_id=?", Instant.class, usuario.id())).isEqualTo(ontem);
    }

    @Test void substituiComEndpointNovoMaisAntigoMantemOCriadoEmDoNovo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String antigo = "http://localhost:19030/push/antigo", novo = "http://localhost:19030/push/novo";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(antigo));
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(novo));
        long idNovo = jdbc.queryForObject("select id from aparelhos_de_push where endpoint=?", Long.class, novo);
        Instant ontem = Instant.parse("2026-12-16T12:00:00Z");
        jdbc.update("update aparelhos_de_push set criado_em=? where id=?", java.sql.Timestamp.from(ontem), idNovo);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(novo).replace("}", ",\"substitui\":\"" + antigo + "\"}"))).hasStatus(204);

        assertThat(jdbc.queryForObject("select id from aparelhos_de_push where usuario_id=?", Long.class, usuario.id())).isEqualTo(idNovo);
        assertThat(jdbc.queryForObject("select criado_em from aparelhos_de_push where usuario_id=?", Instant.class, usuario.id())).isEqualTo(ontem);
    }

    @Test void l4ComChavesIguaisAtualizaOMomentoDaInscricao() {
        relogio.fixar(Instant.parse("2026-12-17T12:00:00Z"));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String corpo = inscricao("http://localhost:19031/push/l4-igual");
        api.post(usuario, "/api/lembretes/aparelhos", corpo);
        jdbc.update("update aparelhos_de_push set atualizado_em=? where usuario_id=?", java.sql.Timestamp.from(Instant.parse("2026-12-16T12:00:00Z")), usuario.id());
        relogio.fixar(Instant.parse("2026-12-17T12:01:00Z"));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos/conferir", corpo)).hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(true);

        assertThat(jdbc.queryForObject("select atualizado_em from aparelhos_de_push where usuario_id=?", Instant.class, usuario.id()))
                .isEqualTo(Instant.parse("2026-12-17T12:01:00Z"));
    }

    @Test void l4ComChavesNovasAtualizaAsColunas() throws Exception {
        relogio.fixar(Instant.parse("2026-12-17T12:00:00Z"));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String endpoint = "http://localhost:19032/push/l4-novas";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint));
        String novaInscricao = inscricao(endpoint);
        var dados = JsonMapper.builder().build().readTree(novaInscricao);
        relogio.fixar(Instant.parse("2026-12-17T12:01:00Z"));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos/conferir", novaInscricao)).hasStatus(200).bodyJson().extractingPath("inscrito").isEqualTo(true);

        assertThat(jdbc.queryForObject("select p256dh from aparelhos_de_push where endpoint=?", String.class, endpoint)).isEqualTo(dados.get("p256dh").asString());
        assertThat(jdbc.queryForObject("select auth from aparelhos_de_push where endpoint=?", String.class, endpoint)).isEqualTo(dados.get("auth").asString());
        assertThat(jdbc.queryForObject("select atualizado_em from aparelhos_de_push where endpoint=?", Instant.class, endpoint))
                .isEqualTo(Instant.parse("2026-12-17T12:01:00Z"));
    }

    @Test void l3MesmoEndpointZeraFalhasSeguidas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String endpoint = "http://localhost:19033/push/zera-falhas";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint));
        jdbc.update("update aparelhos_de_push set falhas_seguidas=5 where usuario_id=?", usuario.id());
        assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(5);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint))).hasStatus(204);

        assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
    }

    @Test void limiteDeInscricoesVoltaDepoisDeUmaHora() {
        relogio.fixar(Instant.parse("2026-12-17T12:00:00Z"));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        for (int indice = 0; indice < 20; indice++) assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:" + (19320 + indice) + "/push/" + indice))).hasStatus(204);
        relogio.avancar(java.time.Duration.ofMinutes(59));
        usuario = usuariosDeTeste.renovarToken(usuario);
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:19350/push/ainda-limitado"))).hasStatus(429);
        relogio.avancar(java.time.Duration.ofMinutes(2));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:19350/push/liberado"))).hasStatus(204);
    }

    @Test void indiceUnicoDoEndpointRecusaDuplicataInseridaDiretamenteNoBanco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String endpoint = "http://localhost:19034/push/unico";
        api.post(usuario, "/api/lembretes/aparelhos", inscricao(endpoint));
        String p256dh = jdbc.queryForObject("select p256dh from aparelhos_de_push where endpoint=?", String.class, endpoint);
        String auth = jdbc.queryForObject("select auth from aparelhos_de_push where endpoint=?", String.class, endpoint);
        String chave = jdbc.queryForObject("select chave_vapid from aparelhos_de_push where endpoint=?", String.class, endpoint);

        assertThatThrownBy(() -> jdbc.update("insert into aparelhos_de_push (usuario_id,endpoint,p256dh,auth,chave_vapid,falhas_seguidas,criado_em,atualizado_em) values (?,?,?,?,?,0,now(),now())",
                usuario.id(), endpoint, p256dh, auth, chave)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test void l5DaPropriaPessoaApagaSemAfetarEndpointDaOutra() {
        UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar();
        String proprio = "http://localhost:19029/push/proprio", alheio = "http://localhost:19029/push/alheio";
        api.post(a, "/api/lembretes/aparelhos", inscricao(proprio));
        api.post(b, "/api/lembretes/aparelhos", inscricao(alheio));
        assertThat(api.post(a, "/api/lembretes/aparelhos/remover", "{\"endpoint\":\"" + proprio + "\"}")).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, a.id())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, b.id())).isEqualTo(1);
    }

    @Test void limiteDeInscricoesPorHoraRecusaAVigesimaPrimeira() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        for (int indice = 0; indice < 20; indice++) assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:" + (19200 + indice) + "/push/" + indice))).hasStatus(204);
        var resposta = api.post(usuario, "/api/lembretes/aparelhos", inscricao("http://localhost:19300/push/21"));
        assertThat(resposta).hasStatus(429);
        assertThat(resposta.getResponse().getHeader("Retry-After")).isNotBlank();
    }

    private static Stream<Arguments> inscricoesInvalidas() {
        String valida = NavegadorDeTeste.inscricao("http://localhost:19999/push/ok");
        String p64 = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[64]);
        byte[] prefixoDois = new byte[65]; prefixoDois[0] = 2;
        String p02 = Base64.getUrlEncoder().withoutPadding().encodeToString(prefixoDois);
        byte[] zero = new byte[65]; zero[0] = 4;
        String pZero = Base64.getUrlEncoder().withoutPadding().encodeToString(zero);
        String auth15 = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[15]);
        return Stream.of(
                Arguments.of("endpoint nulo", valida.replace("\"endpoint\":\"http://localhost:19999/push/ok\"", "\"endpoint\":null"), "endpoint"),
                Arguments.of("endpoint vazio", valida.replace("http://localhost:19999/push/ok", ""), "endpoint"),
                Arguments.of("endpoint longo", valida.replace("http://localhost:19999/push/ok", "x".repeat(1001)), "endpoint"),
                Arguments.of("endpoint relativo", valida.replace("http://localhost:19999/push/ok", "abc"), "endpoint"),
                Arguments.of("p256 curto", troca(valida, "p256dh", p64), "p256dh"),
                Arguments.of("p256 prefixo", troca(valida, "p256dh", p02), "p256dh"),
                Arguments.of("p256 fora da curva", troca(valida, "p256dh", pZero), "p256dh"),
                Arguments.of("p256 base64", troca(valida, "p256dh", "%%%"), "p256dh"),
                Arguments.of("auth curto", troca(valida, "auth", auth15), "auth"),
                Arguments.of("auth base64", troca(valida, "auth", "%%%"), "auth"),
                Arguments.of("substitui longo", valida.replace("}", ",\"substitui\":\"" + "x".repeat(1001) + "\"}"), "substitui"),
                Arguments.of("corpo nulo", "null", "endpoint"));
    }

    @Test void r5DeSubstituiVemAntesDaValidacaoDasChaves() {
        String valida = inscricao("http://localhost:19999/push/ordem");
        String corpo = troca(valida.replace("}", ",\"substitui\":\"" + "x".repeat(1001) + "\"}"), "p256dh", "%%%");

        ApiDeTeste.assertCampo(api.post(usuariosDeTeste.criar(), "/api/lembretes/aparelhos", corpo), "substitui", "A inscrição deste aparelho é inválida. Ative de novo.");
    }
    private static String troca(String json, String campo, String valor) { return json.replaceFirst("\\\"" + campo + "\\\":\\\"[^\\\"]+\\\"", "\\\"" + campo + "\\\":\\\"" + valor + "\\\""); }
}
