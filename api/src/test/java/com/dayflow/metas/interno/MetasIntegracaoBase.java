package com.dayflow.metas.interno;

import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

abstract class MetasIntegracaoBase extends IntegracaoBase {

    protected long pessoal(UsuarioDeTeste usuario) { return espacos(usuario).get(0).get("id").asLong(); }
    protected long trabalho(UsuarioDeTeste usuario) { return espacos(usuario).get(1).get("id").asLong(); }
    protected JsonNode espacos(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")); }
    protected long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    protected JsonNode json(MvcTestResult resposta) { return api.json(resposta); }

    protected long sonho(UsuarioDeTeste usuario, long espaco, String nome) {
        return id(api.post(usuario, "/api/sonhos", "{\"espacoId\":" + espaco + ",\"nome\":\"" + nome
                + "\",\"ilustracao\":\"MONTANHA\"}"));
    }

    protected long metaEtapas(UsuarioDeTeste usuario, long espaco, String titulo) {
        return metaEtapas(usuario, espaco, titulo, "[\"Primeira\"]", null);
    }

    protected long metaEtapas(UsuarioDeTeste usuario, long espaco, String titulo, String etapas, Long sonho) {
        return id(api.post(usuario, "/api/metas", corpoEtapas(espaco, titulo, etapas, sonho)));
    }

    protected long metaNumero(UsuarioDeTeste usuario, long espaco, String titulo) {
        return metaNumero(usuario, espaco, titulo, "vezes", "10", "0", null);
    }

    protected long metaNumero(UsuarioDeTeste usuario, long espaco, String titulo, String unidade, String alvo,
                               String inicial, Long sonho) {
        return id(api.post(usuario, "/api/metas", corpoNumero(espaco, titulo, unidade, alvo, inicial, sonho)));
    }

    protected String corpoEtapas(long espaco, String titulo, String etapas, Long sonho) {
        return "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"medida\":\"ETAPAS\",\"etapas\":"
                + etapas + (sonho == null ? "" : ",\"sonhoId\":" + sonho) + "}";
    }

    protected String corpoNumero(long espaco, String titulo, String unidade, String alvo, String inicial, Long sonho) {
        return "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"medida\":\"NUMERO\",\"unidade\":\""
                + unidade + "\",\"alvo\":" + alvo + ",\"valorInicial\":" + inicial
                + (sonho == null ? "" : ",\"sonhoId\":" + sonho) + "}";
    }

    protected String editarEtapas(long espaco, String titulo, Long sonho) {
        return "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\""
                + (sonho == null ? "" : ",\"sonhoId\":" + sonho) + "}";
    }

    protected String editarNumero(long espaco, String titulo, String unidade, String alvo, Long sonho) {
        return "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"unidade\":\"" + unidade
                + "\",\"alvo\":" + alvo + (sonho == null ? "" : ",\"sonhoId\":" + sonho) + "}";
    }

    protected long etapaId(UsuarioDeTeste usuario, long meta, int indice) {
        return json(api.get(usuario, "/api/metas/{id}", meta)).get("etapas").get(indice).get("id").asLong();
    }

    protected long registroId(UsuarioDeTeste usuario, long meta, int indice) {
        return json(api.get(usuario, "/api/metas/{id}/registros", meta)).get(indice).get("id").asLong();
    }

    protected List<Long> ids(MvcTestResult resposta) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode item : json(resposta)) ids.add(item.get("id").asLong());
        return ids;
    }

    protected void inserirSonhos(long espaco, long usuario, int quantidade) {
        jdbc.batchUpdate("insert into sonhos (espaco_id, criado_por, nome, nome_busca, ilustracao, criado_em, atualizado_em) values (?, ?, ?, ?, 'MONTANHA', now(), now())",
                java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, "sonho " + indice, "sonho " + indice}).toList());
    }

    protected void inserirMetas(long espaco, long usuario, int quantidade) {
        jdbc.batchUpdate("insert into metas (espaco_id, criado_por, titulo, titulo_busca, medida, situacao, criado_em, atualizado_em) values (?, ?, ?, ?, 'ETAPAS', 'ATIVA', now(), now())",
                java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, "meta " + indice, "meta " + indice}).toList());
    }

    protected void assertCodigo(MvcTestResult resposta, String codigo) {
        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo(codigo);
    }
}
