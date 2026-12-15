package com.dayflow.metas.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class EtapasDaMetaIT extends MetasIntegracaoBase {

    @Test
    void acrescentaNoFimENormalizaTexto() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "Meta", "[\"A\",\"B\"]", null);

        MvcTestResult resposta = api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"  C  \"}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("etapas[2].texto").isEqualTo("C");
        assertThat(jdbc.queryForObject("select posicao from meta_etapas where meta_id = ? and texto = 'C'", Integer.class, id)).isEqualTo(2);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"\"}", id), "texto", "Escreva a etapa.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"" + "x".repeat(201) + "\"}", id), "texto", "Use no máximo 200 caracteres.");
    }

    @Test
    void quinquagesimaPassaECinquagesimaPrimeiraDaLimite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "Meta", itens(49), null);

        assertThat(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"50\"}", id)).hasStatus(200);
        assertCodigo(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"51\"}", id), "LIMITE_DE_ETAPAS");
    }

    @Test
    void marcaEDesmarcaNoCorpoENoBanco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta");
        long etapa = etapaId(usuario, meta, 0);

        assertThat(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", meta, etapa)).hasStatus(200)
                .bodyJson().extractingPath("etapas[0].feito").isEqualTo(true);
        assertThat(jdbc.queryForObject("select feito from meta_etapas where id = ?", Boolean.class, etapa)).isTrue();
        assertThat(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":false}", meta, etapa)).hasStatus(200);
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{}", meta, etapa), "feito", "Diga se a etapa está feita.");
    }

    @Test
    void removeEProtegeUltimaEtapa() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta", "[\"A\",\"B\"]", null);
        long primeira = etapaId(usuario, meta, 0);
        long ultima = etapaId(usuario, meta, 1);

        assertThat(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", meta, primeira)).hasStatus(200);
        assertCodigo(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", meta, ultima), "ULTIMA_ETAPA");
        assertThat(jdbc.queryForObject("select count(*) from meta_etapas where id = ?", Integer.class, ultima)).isEqualTo(1);
    }

    @Test
    void etapaInexistenteOuDeOutraMetaDa404() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long uma = metaEtapas(usuario, pessoal(usuario), "Uma");
        long outra = metaEtapas(usuario, pessoal(usuario), "Outra");
        long etapaOutra = etapaId(usuario, outra, 0);

        assertThat(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", uma, 999999L)).hasStatus(404);
        assertThat(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", uma, etapaOutra)).hasStatus(404);
        assertThat(jdbc.queryForObject("select feito from meta_etapas where id = ?", Boolean.class, etapaOutra)).isFalse();
    }

    @Test
    void operacoesDeEtapaEmNumericaDaoMedidaPorNumero() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "Número");

        assertCodigo(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"A\"}", meta), "MEDIDA_POR_NUMERO");
        assertCodigo(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", meta, 1L), "MEDIDA_POR_NUMERO");
        assertCodigo(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", meta, 1L), "MEDIDA_POR_NUMERO");
    }

    @Test
    void cadaOperacaoAtualizaMeta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta", "[\"A\",\"B\"]", null);
        long etapa = etapaId(usuario, meta, 0);
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta);
        relogio.avancar(Duration.ofMinutes(1));

        api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"C\"}", meta);
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta)).isAfter(antes);
        relogio.avancar(Duration.ofMinutes(1));
        api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", meta, etapa);
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta)).isAfter(antes);
    }

    @Test
    void respostaOrdenaEtapasPorPosicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta", "[\"A\",\"B\"]", null);
        api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"C\"}", meta);

        assertThat(json(api.get(usuario, "/api/metas/{id}", meta)).get("etapas"))
                .extracting(item -> item.get("texto").asString()).containsExactly("A", "B", "C");
    }

    @Test
    void criarComCinquentaEAcrescentarDaLimite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta", itens(50), null);

        assertCodigo(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"extra\"}", meta), "LIMITE_DE_ETAPAS");
    }

    @Test
    void desmarcarGravaFalso() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta");
        long etapa = etapaId(usuario, meta, 0);
        api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", meta, etapa);

        assertThat(api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":false}", meta, etapa)).hasStatus(200)
                .bodyJson().extractingPath("etapas[0].feito").isEqualTo(false);
        assertThat(jdbc.queryForObject("select feito from meta_etapas where id = ?", Boolean.class, etapa)).isFalse();
    }

    @Test
    void removerEtapaAtualizaMeta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta", "[\"A\",\"B\"]", null);
        long etapa = etapaId(usuario, meta, 0);
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta);
        relogio.avancar(Duration.ofMinutes(1));

        assertThat(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", meta, etapa)).hasStatus(200);
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta)).isAfter(antes);
    }

    @Test
    void etapaNovaVoltaComIdDoBanco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Meta");

        JsonNode nova = json(api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"Nova\"}", meta)).get("etapas").get(1);

        assertThat(nova.get("id").isNull()).isFalse();
        assertThat(nova.get("id").asLong()).isEqualTo(jdbc.queryForObject(
                "select id from meta_etapas where meta_id = ? and texto = 'Nova'", Long.class, meta));
    }

    @Test
    void removerEtapaInexistenteEmMetaComUmaEtapaDa404() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long uma = metaEtapas(usuario, pessoal(usuario), "Uma");
        long outra = metaEtapas(usuario, pessoal(usuario), "Outra", "[\"A\",\"B\"]", null);
        long etapaOutra = etapaId(usuario, outra, 0);

        assertThat(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", uma, 999999L)).hasStatus(404);
        assertThat(api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", uma, etapaOutra)).hasStatus(404);
        assertThat(jdbc.queryForObject("select count(*) from meta_etapas where id = ?", Integer.class, etapaOutra)).isEqualTo(1);
    }

    private String itens(int quantidade) {
        return "[" + IntStream.range(0, quantidade).mapToObj(indice -> "\"etapa " + indice + "\"")
                .collect(Collectors.joining(",")) + "]";
    }
}
