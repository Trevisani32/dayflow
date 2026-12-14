package com.dayflow.listas.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class ItensDaListaIT extends IntegracaoBase {

    @Test
    void adicionarVaiParaFimEDevolveListaInteira() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\"]"));

        MvcTestResult resposta = api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\" B \"}", lista);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("itens.length()").isEqualTo(2);
        assertThat(resposta).bodyJson().extractingPath("itens[0].texto").isEqualTo("A");
        assertThat(resposta).bodyJson().extractingPath("itens[1].texto").isEqualTo("B");
    }

    @Test
    void adicionarValidaTexto() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[]"));

        ApiDeTeste.assertCampo(api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"   \"}", lista), "texto", "Escreva o item.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"" + "x".repeat(201) + "\"}", lista),
                "texto", "Use no máximo 200 caracteres.");
    }

    @Test
    void itemSomenteComEspacoNaoSeparavelDaCampoInvalido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[]"));

        ApiDeTeste.assertCampo(api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"\u00a0\"}", lista), "texto", "Escreva o item.");
    }

    @Test
    void centesimoItemEAceitoEOCentesimoPrimeiroDaLimite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[]"));
        jdbc.batchUpdate("insert into lista_itens (lista_id, texto, feito, posicao, criado_em) values (?, ?, false, ?, now())",
                java.util.stream.IntStream.range(0, 99).mapToObj(posicao -> new Object[]{lista, "item " + posicao, posicao}).toList());

        assertThat(api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"centesimo\"}", lista)).hasStatus(200)
                .bodyJson().extractingPath("itens.length()").isEqualTo(100);
        assertThat(api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"extra\"}", lista)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_ITENS");
    }

    @Test
    void marcarEDesmarcarAtualizamFeitoEValidamNulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\"]"));
        long item = itemId(api.get(usuario, "/api/listas/{id}", lista), 0);

        assertThat(api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", lista, item))
                .hasStatus(200).bodyJson().extractingPath("itens[0].feito").isEqualTo(true);
        assertThat(api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":false}", lista, item))
                .hasStatus(200).bodyJson().extractingPath("itens[0].feito").isEqualTo(false);
        ApiDeTeste.assertCampo(api.put(usuario, "/api/listas/{id}/itens/{item}", "{}", lista, item), "feito", "Diga se o item está feito.");
    }

    @Test
    void marcarItemAtualizaDataDaLista() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\"]"));
        JsonNode antes = api.json(api.get(usuario, "/api/listas/{id}", lista));
        long item = antes.get("itens").get(0).get("id").asLong();
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", lista, item);

        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString()))
                .isAfter(Instant.parse(antes.get("atualizadoEm").asString()));
    }

    @Test
    void removerTiraItemEInexistenteDa404() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\"]"));
        long item = itemId(api.get(usuario, "/api/listas/{id}", lista), 0);
        String antes = api.json(api.get(usuario, "/api/listas/{id}", lista)).get("atualizadoEm").asString();
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.delete(usuario, "/api/listas/{id}/itens/{item}", lista, item);
        assertThat(resposta).hasStatus(200)
                .bodyJson().extractingPath("itens.length()").isEqualTo(0);
        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString())).isAfter(Instant.parse(antes));
        assertThat(api.delete(usuario, "/api/listas/{id}/itens/{item}", lista, item)).hasStatus(404)
                .bodyJson().extractingPath("detail").isEqualTo("Item não encontrado.");
    }

    @Test
    void desmarcarTudoSemCorpoMudaData() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\",\"B\"]"));
        long item = itemId(api.get(usuario, "/api/listas/{id}", lista), 1);
        assertThat(api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", lista, item))
                .bodyJson().extractingPath("itens[1].feito").isEqualTo(true);
        String anterior = api.json(api.get(usuario, "/api/listas/{id}", lista)).get("atualizadoEm").asString();
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.acao(usuario, "/api/listas/{id}/desmarcar", lista);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("itens[1].feito").isEqualTo(false);
        assertThat(resposta).bodyJson().extractingPath("itens[0].feito").isEqualTo(false);
        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString())).isAfter(Instant.parse(anterior));
    }

    @Test
    void moverParaInicioMeioEFimComCorposNuloEVazio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\",\"B\",\"C\"]"));
        List<Long> ids = ids(api.get(usuario, "/api/listas/{id}", lista));

        assertThat(textos(api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":" + ids.get(0) + "}", lista, ids.get(2))))
                .containsExactly("C", "A", "B");
        assertThat(textos(api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":" + ids.get(1) + "}", lista, ids.get(2))))
                .containsExactly("A", "C", "B");
        assertThat(textos(api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":null}", lista, ids.get(0))))
                .containsExactly("C", "B", "A");
        assertThat(textos(api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{}", lista, ids.get(1))))
                .containsExactly("C", "A", "B");
        assertThat(jdbc.queryForList("select texto, posicao from lista_itens where lista_id = ? order by posicao", lista))
                .extracting(linha -> linha.get("texto"), linha -> linha.get("posicao"))
                .containsExactly(org.assertj.core.groups.Tuple.tuple("C", 0), org.assertj.core.groups.Tuple.tuple("A", 1),
                        org.assertj.core.groups.Tuple.tuple("B", 2));
    }

    @Test
    void moverAntesDeSiMantemPosicoesEAtualizacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long lista = id(criar(usuario, pessoal(usuario), "Compras", "[\"A\",\"B\"]"));
        long item = itemId(api.get(usuario, "/api/listas/{id}", lista), 0);
        String atualizado = api.json(api.get(usuario, "/api/listas/{id}", lista)).get("atualizadoEm").asString();
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":" + item + "}", lista, item);

        assertThat(api.json(resposta).get("atualizadoEm").asString()).isEqualTo(atualizado);
        assertThat(jdbc.queryForList("select posicao from lista_itens where lista_id = ? order by posicao", lista))
                .extracting(linha -> linha.get("posicao")).containsExactly(0, 1);
    }

    @Test
    void referenciaDeOutraListaDaMesmaPessoaDaListaDesatualizada() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeira = id(criar(usuario, espaco, "Primeira", "[\"A\",\"B\"]"));
        long segunda = id(criar(usuario, espaco, "Segunda", "[\"C\"]"));
        long item = itemId(api.get(usuario, "/api/listas/{id}", primeira), 0);
        long outro = itemId(api.get(usuario, "/api/listas/{id}", segunda), 0);
        var antes = jdbc.queryForList("select texto, feito, posicao, criado_em from lista_itens where lista_id = ? order by posicao, id", primeira);

        MvcTestResult resposta = api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":" + outro + "}", primeira, item);
        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LISTA_DESATUALIZADA");
        assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo("antesDe");
        assertThat(jdbc.queryForList("select texto, feito, posicao, criado_em from lista_itens where lista_id = ? order by posicao, id", primeira))
                .isEqualTo(antes);
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String nome, String itens) {
        return api.post(usuario, "/api/listas", "{\"espacoId\":" + espaco + ",\"nome\":\"" + nome + "\",\"itens\":" + itens + "}");
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    private long itemId(MvcTestResult resposta, int indice) { return api.json(resposta).get("itens").get(indice).get("id").asLong(); }
    private List<Long> ids(MvcTestResult resposta) {
        return java.util.stream.StreamSupport.stream(api.json(resposta).get("itens").spliterator(), false)
                .map(item -> item.get("id").asLong()).toList();
    }
    private List<String> textos(MvcTestResult resposta) {
        return java.util.stream.StreamSupport.stream(api.json(resposta).get("itens").spliterator(), false)
                .map(item -> item.get("texto").asString()).toList();
    }
}
