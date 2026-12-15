package com.dayflow.metas.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class SonhosIT extends MetasIntegracaoBase {

    @Test
    void criaNormalizaDescricaoEDevolveLocation() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(usuario, "/api/sonhos", "{\"espacoId\":" + pessoal(usuario)
                + ",\"nome\":\" Viagem  para o Japão \",\"descricao\":\"   \",\"ilustracao\":\"CASA\"}");
        long id = id(resposta);

        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/sonhos/" + id);
        assertThat(resposta).bodyJson().extractingPath("nome").isEqualTo("Viagem para o Japão");
        assertThat(resposta).bodyJson().extractingPath("descricao").isNull();
        assertThat(jdbc.queryForObject("select descricao from sonhos where id = ?", String.class, id)).isNull();
    }

    @Test
    void listaEmOrdemCrescenteMesmoDepoisDeEditar() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeiro = sonho(usuario, espaco, "Primeiro");
        relogio.avancar(Duration.ofMinutes(1));
        sonho(usuario, espaco, "Segundo");
        api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + espaco + ",\"nome\":\"Primeiro alterado\",\"ilustracao\":\"CASA\"}", primeiro);

        assertThat(json(api.get(usuario, "/api/sonhos?espacos={id}", espaco))).extracting(node -> node.get("nome").asString())
                .containsExactly("Primeiro alterado", "Segundo");
    }

    @Test
    void validaCamposEEnum() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"\",\"ilustracao\":\"CASA\"}"), "nome", "Dê um nome ao sonho.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"" + "x".repeat(61) + "\",\"ilustracao\":\"CASA\"}"), "nome", "Use no máximo 60 caracteres.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"ok\",\"descricao\":\"" + "x".repeat(161) + "\",\"ilustracao\":\"CASA\"}"), "descricao", "Use no máximo 160 caracteres.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"ok\"}"), "ilustracao", "Escolha uma ilustração.");
        assertThat(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"ok\",\"ilustracao\":\"LUA\"}")).hasStatus(400);
    }

    @Test
    void limiteDeCinquentaValeSoNoDestino() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        inserirSonhos(pessoal(usuario), usuario.id(), 50);

        assertCodigo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + pessoal(usuario) + ",\"nome\":\"extra\",\"ilustracao\":\"CASA\"}"), "LIMITE_DE_SONHOS");
        assertThat(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + trabalho(usuario) + ",\"nome\":\"passa\",\"ilustracao\":\"CASA\"}")).hasStatus(201);
    }

    @Test
    void editarAtualizaEPermiteQuinquagesimoSemMover() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirSonhos(espaco, usuario.id(), 49);
        long ultimo = sonho(usuario, espaco, "Último");
        Instant antes = jdbc.queryForObject("select atualizado_em from sonhos where id = ?", Instant.class, ultimo);
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + espaco + ",\"nome\":\"Novo\",\"ilustracao\":\"CASA\"}", ultimo);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("ilustracao").isEqualTo("CASA");
        assertThat(jdbc.queryForObject("select atualizado_em from sonhos where id = ?", Instant.class, ultimo)).isAfter(antes);
    }

    @Test
    void excluirSoltaMetasSemAtualizaLas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long sonho = sonho(usuario, espaco, "Viagem");
        long ativa = metaEtapas(usuario, espaco, "Ativa", "[\"A\"]", sonho);
        long concluida = metaEtapas(usuario, espaco, "Concluída", "[\"A\"]", sonho);
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"CONCLUIDA\"}", concluida);
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, ativa);

        assertThat(api.delete(usuario, "/api/sonhos/{id}", sonho)).hasStatus(204);
        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, ativa)).isNull();
        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, concluida)).isNull();
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, ativa)).isEqualTo(antes);
    }

    @Test
    void excluirNaoMudaMetasDeOutroSonhoNemSoltas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long apagar = sonho(usuario, espaco, "Apagar");
        long outro = sonho(usuario, espaco, "Outro");
        metaEtapas(usuario, espaco, "Para apagar", "[\"A\"]", apagar);
        long ligada = metaEtapas(usuario, espaco, "Outra", "[\"A\"]", outro);
        long solta = metaEtapas(usuario, espaco, "Solta");

        api.delete(usuario, "/api/sonhos/{id}", apagar);

        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, ligada)).isEqualTo(outro);
        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, solta)).isNull();
    }

    @Test
    void moverLevaSomenteMetasLigadas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long sonho = sonho(usuario, pessoal, "Mover");
        long ligada = metaEtapas(usuario, pessoal, "Ligada", "[\"A\"]", sonho);
        long solta = metaEtapas(usuario, pessoal, "Solta");

        assertThat(api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Mover\",\"ilustracao\":\"CASA\"}", sonho)).hasStatus(200);
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, ligada)).isEqualTo(trabalho);
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, solta)).isEqualTo(pessoal);
    }

    @Test
    void moverAceitaDuzentasERecusaQuandoExcede() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        inserirMetas(trabalho, usuario.id(), 199);
        long sonho = sonho(usuario, pessoal, "Uma");
        metaEtapas(usuario, pessoal, "Ligada", "[\"A\"]", sonho);
        assertThat(api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Uma\",\"ilustracao\":\"CASA\"}", sonho)).hasStatus(200);
        assertThat(jdbc.queryForObject("select count(*) from metas where espaco_id = ?", Integer.class, trabalho)).isEqualTo(200);
    }

    @Test
    void moverRecusaDestinoComMetasDemais() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        inserirMetas(trabalho, usuario.id(), 199);
        long sonho = sonho(usuario, pessoal, "Duas");
        long uma = metaEtapas(usuario, pessoal, "A", "[\"A\"]", sonho);
        metaEtapas(usuario, pessoal, "B", "[\"B\"]", sonho);

        assertCodigo(api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Duas\",\"ilustracao\":\"CASA\"}", sonho), "LIMITE_DE_METAS");
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, uma)).isEqualTo(pessoal);
    }

    @Test
    void moverRecusaDestinoComCinquentaSonhos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long sonho = sonho(usuario, pessoal(usuario), "Origem");
        inserirSonhos(trabalho(usuario), usuario.id(), 50);

        assertCodigo(api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho(usuario) + ",\"nome\":\"Origem\",\"ilustracao\":\"CASA\"}", sonho), "LIMITE_DE_SONHOS");
    }

    @Test
    void obterDaSonhoEOInexistenteDa404() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long sonho = sonho(usuario, pessoal(usuario), "Detalhe");

        assertThat(json(api.get(usuario, "/api/sonhos/{id}", sonho)).get("id").asLong()).isEqualTo(sonho);
        assertThat(api.get(usuario, "/api/sonhos/{id}", 999999L)).hasStatus(404);
    }

    @Test
    void listagemExigeEspacos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/sonhos"), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/sonhos?espacos="), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void listagemRespeitaEspacosPedidos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        sonho(usuario, pessoal, "Pessoal");
        sonho(usuario, trabalho, "Trabalho");

        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={a}&espacos={b}", pessoal, trabalho))).hasSize(2);
        assertThat(json(api.get(usuario, "/api/sonhos?espacos={id}", pessoal)).get(0).get("nome").asString()).isEqualTo("Pessoal");
    }

    @Test
    void respostaTemExatamenteOsCamposDoContrato() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long sonho = sonho(usuario, pessoal(usuario), "Contrato");

        assertThat(json(api.get(usuario, "/api/sonhos/{id}", sonho)).propertyNames())
                .containsExactlyInAnyOrder("id", "espacoId", "nome", "descricao", "ilustracao", "criadoEm", "atualizadoEm");
    }

    @Test
    void descricaoELimpaEVoltaNaResposta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(usuario, "/api/sonhos", "{\"espacoId\":" + pessoal(usuario)
                + ",\"nome\":\"Casa\",\"descricao\":\"  Na   praia \",\"ilustracao\":\"CASA\"}");
        long id = id(resposta);

        assertThat(resposta).bodyJson().extractingPath("descricao").isEqualTo("Na praia");
        assertThat(jdbc.queryForObject("select descricao from sonhos where id = ?", String.class, id)).isEqualTo("Na praia");
        assertThat(json(api.get(usuario, "/api/sonhos/{id}", id)).get("descricao").asString()).isEqualTo("Na praia");
        MvcTestResult editado = api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + pessoal(usuario)
                + ",\"nome\":\"Casa\",\"descricao\":\" Perto  do mar \",\"ilustracao\":\"CASA\"}", id);
        assertThat(editado).bodyJson().extractingPath("descricao").isEqualTo("Perto do mar");
    }

    @Test
    void moverGravaOSonhoNoDestinoELevaTodasAsSituacoes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long sonho = sonho(usuario, pessoal, "Mover");
        long ativa = metaEtapas(usuario, pessoal, "Ativa", "[\"A\"]", sonho);
        long pausada = metaEtapas(usuario, pessoal, "Pausada", "[\"A\"]", sonho);
        long abandonada = metaEtapas(usuario, pessoal, "Abandonada", "[\"A\"]", sonho);
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"PAUSADA\"}", pausada);
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"ABANDONADA\"}", abandonada);
        Instant antes = jdbc.queryForObject("select max(atualizado_em) from metas where sonho_id = ?", Instant.class, sonho);
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho
                + ",\"nome\":\"Movido\",\"ilustracao\":\"CASA\"}", sonho);

        assertThat(resposta).hasStatus(200);
        assertThat(json(resposta).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(jdbc.queryForObject("select espaco_id from sonhos where id = ?", Long.class, sonho)).isEqualTo(trabalho);
        assertThat(jdbc.queryForObject("select nome from sonhos where id = ?", String.class, sonho)).isEqualTo("Movido");
        assertThat(jdbc.queryForList("select espaco_id from metas where id in (?, ?, ?)", Long.class, ativa, pausada, abandonada))
                .containsOnly(trabalho).hasSize(3);
        assertThat(jdbc.queryForObject("select min(atualizado_em) from metas where sonho_id = ?", Instant.class, sonho)).isAfter(antes);
        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={id}", trabalho))).containsExactly(sonho);
        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={id}", pessoal))).isEmpty();
    }

    @Test
    void datasDoSonhoSaemDoRelogioDaAplicacao() {
        relogio.avancar(Duration.ofDays(3));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long sonho = sonho(usuario, pessoal(usuario), "No futuro");

        assertThat(jdbc.queryForObject("select criado_em from sonhos where id = ?", Instant.class, sonho))
                .isAfter(Instant.now().plus(Duration.ofDays(2)));
    }

    @Test
    void espacoNuloDa400() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.post(usuario, "/api/sonhos", "{\"nome\":\"ok\",\"ilustracao\":\"CASA\"}"), "espacoId", "Escolha o espaço.");
    }

    @Test
    void listagemSegueCriacaoENaoONome() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long zebra = sonho(usuario, espaco, "Zebra");
        relogio.avancar(Duration.ofMinutes(1));
        long abacate = sonho(usuario, espaco, "Abacate");

        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={id}", espaco))).containsExactly(zebra, abacate);
    }

    @Test
    void respostaTrazOEspacoDoSonho() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        MvcTestResult criado = api.post(usuario, "/api/sonhos", "{\"espacoId\":" + trabalho + ",\"nome\":\"X\",\"ilustracao\":\"CASA\"}");

        assertThat(json(criado).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(json(api.get(usuario, "/api/sonhos/{id}", id(criado))).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(json(api.get(usuario, "/api/sonhos?espacos={id}", trabalho)).get(0).get("espacoId").asLong()).isEqualTo(trabalho);
    }

    @Test
    void criarOuMoverSonhoParaEspacoArquivadoDa422() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long sonho = sonho(usuario, pessoal, "Meu");
        long ligada = metaEtapas(usuario, pessoal, "Ligada", "[\"A\"]", sonho);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertCodigo(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + trabalho + ",\"nome\":\"Novo\",\"ilustracao\":\"CASA\"}"), "ESPACO_ARQUIVADO");
        assertCodigo(api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Meu\",\"ilustracao\":\"CASA\"}", sonho), "ESPACO_ARQUIVADO");
        assertThat(jdbc.queryForObject("select espaco_id from sonhos where id = ?", Long.class, sonho)).isEqualTo(pessoal);
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, ligada)).isEqualTo(pessoal);
        assertThat(jdbc.queryForObject("select count(*) from sonhos where espaco_id = ?", Integer.class, trabalho)).isZero();
    }
}
