package com.dayflow.listas.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class ListasIT extends IntegracaoBase {

    @Test
    void criaComItensNormalizadosEmOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        MvcTestResult resposta = criar(usuario, espaco, " Compras ", "[\" Arroz \",\"\",\"   \",null,\"Feijão\"]");
        long id = api.idCriado(resposta);

        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/listas/" + id);
        assertThat(resposta).bodyJson().extractingPath("nome").isEqualTo("Compras");
        assertThat(resposta).bodyJson().extractingPath("itens[0].texto").isEqualTo("Arroz");
        assertThat(resposta).bodyJson().extractingPath("itens[1].texto").isEqualTo("Feijão");
        assertThat(jdbc.queryForList("select posicao, texto from lista_itens where lista_id = ? order by posicao", id))
                .extracting(linha -> linha.get("posicao"), linha -> linha.get("texto"))
                .containsExactly(org.assertj.core.groups.Tuple.tuple(0, "Arroz"), org.assertj.core.groups.Tuple.tuple(1, "Feijão"));
    }

    @Test
    void itensAusentesOuNulosCriamListaVazia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        assertThat(api.post(usuario, "/api/listas", "{\"espacoId\":" + espaco + ",\"nome\":\"Sem campo\"}"))
                .hasStatus(201).bodyJson().extractingPath("itens.length()").isEqualTo(0);
        assertThat(criar(usuario, espaco, "Nula", "null")).hasStatus(201).bodyJson().extractingPath("itens.length()").isEqualTo(0);
    }

    @Test
    void listagemOrdenaPorCriacaoEItensPorPosicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "primeira", "[\"A\",\"B\"]");
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "segunda", "[\"C\"]");

        JsonNode resposta = api.json(listas(usuario, espaco));
        assertThat(resposta.get(0).get("nome").asString()).isEqualTo("segunda");
        assertThat(resposta.get(1).get("nome").asString()).isEqualTo("primeira");
        assertThat(resposta.get(1).get("itens").get(0).get("texto").asString()).isEqualTo("A");
        assertThat(resposta.get(1).get("itens").get(1).get("texto").asString()).isEqualTo("B");
    }

    @Test
    void listagemMantemOrdemDeCriacaoMesmoDepoisDeAlterar() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeira = id(criar(usuario, espaco, "primeira", "[]"));
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "segunda", "[]");
        relogio.avancar(Duration.ofMinutes(1));
        api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"novo\"}", primeira);

        JsonNode resposta = api.json(listas(usuario, espaco));
        assertThat(resposta.get(0).get("nome").asString()).isEqualTo("segunda");
        assertThat(resposta.get(1).get("nome").asString()).isEqualTo("primeira");
    }

    @Test
    void validaNomeEEspacoObrigatorios() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(criar(usuario, espaco, "", "[]"), "nome", "Dê um nome à lista.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "x".repeat(61), "[]"), "nome", "Use no máximo 60 caracteres.");
        assertThat(criar(usuario, espaco, "x".repeat(60), "[]")).hasStatus(201);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/listas", "{\"nome\":\"sem espaco\",\"itens\":[]}"),
                "espacoId", "Escolha o espaço.");
    }

    @Test
    void nomeSomenteComEspacoNaoSeparavelDaCampoInvalido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(criar(usuario, pessoal(usuario), "\u00a0", "[]"), "nome", "Dê um nome à lista.");
    }

    @Test
    void validaQuantidadeETamanhoDosItensNaCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(criar(usuario, espaco, "demais", jsonItens(101, "x")), "itens", "Use no máximo 100 itens.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "longo", "[\"" + "x".repeat(201) + "\"]"), "itens",
                "Cada item tem no máximo 200 caracteres.");
        assertThat(criar(usuario, espaco, "cem", jsonItensFixos(100, "x".repeat(200)))).hasStatus(201)
                .bodyJson().extractingPath("itens.length()").isEqualTo(100);
    }

    @Test
    void editarMudaNomeEEspacoSemMexerNosItens() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long id = id(criar(usuario, pessoal, "Antes", "[\"A\"]"));
        JsonNode antes = api.json(api.get(usuario, "/api/listas/{id}", id));
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/listas/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Depois\"}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("nome").isEqualTo("Depois");
        assertThat(api.json(resposta).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(api.json(resposta).get("itens").get(0).get("texto").asString()).isEqualTo("A");
        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString()))
                .isAfter(Instant.parse(antes.get("atualizadoEm").asString()));
    }

    @Test
    void excluirRemoveItensFilhos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(criar(usuario, pessoal(usuario), "Apagar", "[\"A\",\"B\"]"));

        assertThat(api.delete(usuario, "/api/listas/{id}", id)).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from lista_itens where lista_id = ?", Integer.class, id)).isZero();
    }

    @Test
    void limiteDeCemListasValeParaCriarETrocarDeEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        inserirListas(pessoal, usuario.id(), 100);

        assertThat(criar(usuario, pessoal, "extra", "[]")).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_LISTAS");
        long noTrabalho = id(criar(usuario, trabalho, "mover", "[]"));
        assertThat(api.put(usuario, "/api/listas/{id}", "{\"espacoId\":" + pessoal + ",\"nome\":\"mover\"}", noTrabalho))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_LISTAS");
    }

    @Test
    void centesimaListaEAceitaEACentesimaPrimeiraDaLimite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirListas(espaco, usuario.id(), 99);

        assertThat(criar(usuario, espaco, "centesima", "[]")).hasStatus(201);
        assertThat(criar(usuario, espaco, "extra", "[]")).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_LISTAS");
    }

    @Test
    void listagemExigeEspacos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/listas"), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/listas?espacos="), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void listagemTrazSomenteEspacosSolicitados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        criar(usuario, pessoal, "do pessoal", "[]");
        criar(usuario, trabalho(usuario), "do trabalho", "[]");

        JsonNode resposta = api.json(listas(usuario, pessoal));
        assertThat(resposta).hasSize(1);
        assertThat(resposta.get(0).get("nome").asString()).isEqualTo("do pessoal");
    }

    @Test
    void obterDevolveItensEmOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(criar(usuario, pessoal(usuario), "Detalhe", "[\"Primeiro\",\"Segundo\"]"));

        MvcTestResult resposta = api.get(usuario, "/api/listas/{id}", id);
        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("itens[0].texto").isEqualTo("Primeiro");
        assertThat(resposta).bodyJson().extractingPath("itens[1].texto").isEqualTo("Segundo");
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String nome, String itens) {
        return api.post(usuario, "/api/listas", "{\"espacoId\":" + espaco + ",\"nome\":\"" + nome + "\",\"itens\":" + itens + "}");
    }
    private String jsonItens(int quantidade, String texto) {
        return "[" + java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> "\"" + texto + indice + "\"")
                .collect(java.util.stream.Collectors.joining(",")) + "]";
    }
    private String jsonItensFixos(int quantidade, String texto) {
        return "[" + java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> "\"" + texto + "\"")
                .collect(java.util.stream.Collectors.joining(",")) + "]";
    }
    private void inserirListas(long espaco, long usuario, int quantidade) {
        jdbc.batchUpdate("insert into listas (espaco_id, criado_por, nome, nome_busca, criado_em, atualizado_em) values (?, ?, ?, ?, now(), now())",
                java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, "lista " + indice, "lista " + indice}).toList());
    }
    private MvcTestResult listas(UsuarioDeTeste usuario, long espaco) { return api.get(usuario, "/api/listas?espacos={espaco}", espaco); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
}
