package com.dayflow.atividades.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class AtividadesIT extends IntegracaoBase {

    @Test
    void criaComMinimoENormalizaTitulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = criar(usuario, pessoal(usuario), "{\"titulo\":\"  Comprar   pão \"}");

        long id = api.idCriado(resposta);
        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/atividades/" + id);
        assertThat(resposta).bodyJson().extractingPath("titulo").isEqualTo("Comprar pão");
        assertThat(resposta).bodyJson().extractingPath("coluna").isEqualTo("A_FAZER");
        assertThat(resposta).bodyJson().extractingPath("prioridade").isEqualTo("MEDIA");
        assertThat(resposta).bodyJson().extractingPath("etiquetas.length()").isEqualTo(0);
        assertThat(resposta).bodyJson().extractingPath("itens.length()").isEqualTo(0);
        assertThat(resposta).bodyJson().extractingPath("iniciadaEm").isNull();
        assertThat(resposta).bodyJson().extractingPath("concluidaEm").isNull();
    }

    @Test
    void criaComPrazoHoraEEtiquetasNormalizadas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        MvcTestResult resposta = criar(usuario, espaco,
                "{\"titulo\":\"Contrato\",\"prazo\":\"2026-12-20\",\"prazoHora\":\"14:30\",\"etiquetas\":[\" Casa \",\"casa\",\"Mercado\"]}");
        long id = api.idCriado(resposta);

        assertThat(resposta).bodyJson().extractingPath("prazoHora").isEqualTo("14:30");
        assertThat(resposta).bodyJson().extractingPath("etiquetas[0]").isEqualTo("Casa");
        assertThat(resposta).bodyJson().extractingPath("etiquetas[1]").isEqualTo("Mercado");
        assertThat(jdbc.queryForList("select posicao, nome from atividade_etiquetas where atividade_id = ? order by posicao", id))
                .extracting(linha -> linha.get("posicao"), linha -> linha.get("nome"))
                .containsExactly(org.assertj.core.groups.Tuple.tuple(0, "Casa"), org.assertj.core.groups.Tuple.tuple(1, "Mercado"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("pedidosInvalidos")
    void validaCadaCampoDoPedido(String caso, String corpo, String campo, String mensagem) {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiAssertCampo(criarCorpo(usuario, corpo), campo, mensagem);
    }

    @Test
    void quadroFiltraEspacosEMantemOrdemGlobalDeCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        criar(usuario, pessoal, "{\"titulo\":\"p1\"}");
        criar(usuario, pessoal, "{\"titulo\":\"p2\"}");
        criar(usuario, trabalho, "{\"titulo\":\"t\"}");

        assertThat(titulos(quadro(usuario, pessoal))).containsExactly("p1", "p2");
        assertThat(titulos(quadro(usuario, pessoal, trabalho))).containsExactly("p1", "p2", "t");
    }

    @Test
    void quadroExigeEspacosAusenteOuVazio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiAssertCampo(api.get(usuario, "/api/atividades"), "espacos", "Escolha ao menos um espaço.");
        ApiAssertCampo(api.get(usuario, "/api/atividades?espacos="), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void editarTrocaCamposESomenteAtualizadoAvanca() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        MvcTestResult criada = criar(usuario, espaco,
                "{\"titulo\":\"Antes\",\"prazo\":\"2026-12-20\",\"prazoHora\":\"09:30\",\"etiquetas\":[\"Casa\",\"Banco\"]}");
        long id = id(criada);
        JsonNode original = api.json(criada);
        Instant atualizadoAnterior = Instant.parse(original.get("atualizadoEm").asString());
        String criadoEm = original.get("criadoEm").asString();
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/atividades/{id}",
                "{\"titulo\":\"Depois\",\"descricao\":\"texto\",\"prazo\":\"2026-12-22\",\"prazoHora\":null,\"prioridade\":\"ALTA\",\"etiquetas\":[\"Trabalho\"]}", id);
        MvcTestResult obtida = api.get(usuario, "/api/atividades/{id}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("titulo").isEqualTo("Depois");
        assertThat(resposta).bodyJson().extractingPath("descricao").isEqualTo("texto");
        assertThat(resposta).bodyJson().extractingPath("prazo").isEqualTo("2026-12-22");
        assertThat(resposta).bodyJson().extractingPath("prazoHora").isNull();
        assertThat(resposta).bodyJson().extractingPath("prioridade").isEqualTo("ALTA");
        assertThat(resposta).bodyJson().extractingPath("coluna").isEqualTo("A_FAZER");
        assertThat(api.json(resposta).get("espacoId").asLong()).isEqualTo(espaco);
        assertThat(etiquetas(resposta)).containsExactly("Trabalho");
        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString())).isAfter(atualizadoAnterior);
        assertThat(api.json(resposta).get("criadoEm").asString()).isEqualTo(criadoEm);
        assertThat(obtida).hasStatus(200).bodyJson().extractingPath("prazo").isEqualTo("2026-12-22");
        assertThat(obtida).bodyJson().extractingPath("prazoHora").isNull();
        assertThat(etiquetas(obtida)).containsExactly("Trabalho");
    }

    @Test
    void excluirApagaFilhasEAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult criada = criar(usuario, pessoal(usuario), "{\"titulo\":\"Apagar\",\"etiquetas\":[\"Casa\"]}");
        assertThat(criada).hasStatus(201);
        long id = id(criada);
        api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"item\"}", id);

        assertThat(api.delete(usuario, "/api/atividades/{id}", id)).hasStatus(204);
        assertThat(api.get(usuario, "/api/atividades/{id}", id)).hasStatus(404);
        assertThat(jdbc.queryForObject("select count(*) from atividade_itens where atividade_id = ?", Integer.class, id)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from atividade_etiquetas where atividade_id = ?", Integer.class, id)).isZero();
    }

    @Test
    void adicionaItensNoFimMantendoOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Checklist\"}"));
        api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"a\"}", id);

        MvcTestResult resposta = api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"b\"}", id);
        long primeiroId = api.json(resposta).get("itens").get(0).get("id").asLong();
        long segundoId = api.json(resposta).get("itens").get(1).get("id").asLong();

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("itens[0].texto").isEqualTo("a");
        assertThat(resposta).bodyJson().extractingPath("itens[1].texto").isEqualTo("b");
        assertThat(primeiroId).isNotEqualTo(segundoId);
        assertThat(resposta).bodyJson().extractingPath("itens[0].feito").isEqualTo(false);
        assertThat(resposta).bodyJson().extractingPath("itens[1].feito").isEqualTo(false);
    }

    @Test
    void marcacaoDeItemEIdempotente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Checklist\"}"));
        long item = api.json(api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"a\"}", atividade)).get("itens").get(0).get("id").asLong();

        assertThat(api.put(usuario, "/api/atividades/{id}/itens/{item}", "{\"feito\":true}", atividade, item))
                .hasStatus(200).bodyJson().extractingPath("itens[0].feito").isEqualTo(true);
        assertThat(api.put(usuario, "/api/atividades/{id}/itens/{item}", "{\"feito\":true}", atividade, item))
                .hasStatus(200).bodyJson().extractingPath("itens[0].feito").isEqualTo(true);
        assertThat(api.put(usuario, "/api/atividades/{id}/itens/{item}", "{\"feito\":false}", atividade, item))
                .hasStatus(200).bodyJson().extractingPath("itens[0].feito").isEqualTo(false);
    }

    @Test
    void removerItemInexistenteRetorna404() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Checklist\"}"));
        long item = api.json(api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"a\"}", atividade)).get("itens").get(0).get("id").asLong();
        assertThat(api.delete(usuario, "/api/atividades/{id}/itens/{item}", atividade, item)).hasStatus(200);

        assertThat(api.delete(usuario, "/api/atividades/{id}/itens/{item}", atividade, item))
                .hasStatus(404).bodyJson().extractingPath("detail").isEqualTo("Item não encontrado.");
    }

    @Test
    void itemDeOutraAtividadeDaMesmaPessoaNaoPodeSerAlterado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long primeiro = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Primeira\"}"));
        long segundo = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Segunda\"}"));
        long item = api.json(api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"a\"}", primeiro)).get("itens").get(0).get("id").asLong();

        assertThat(api.put(usuario, "/api/atividades/{id}/itens/{item}", "{\"feito\":true}", segundo, item))
                .hasStatus(404).bodyJson().extractingPath("detail").isEqualTo("Item não encontrado.");
    }

    @Test
    void itemEmBrancoRetornaErroDoCampoTexto() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Checklist\"}"));

        ApiAssertCampo(api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"   \"}", atividade), "texto", "Escreva o item.");
    }

    @Test
    void limiteDeCemItensEAplicado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Checklist\"}"));
        jdbc.batchUpdate("insert into atividade_itens (atividade_id, texto, feito, posicao, criado_em) values (?, ?, ?, ?, now())",
                java.util.stream.IntStream.range(0, 100).mapToObj(posicao -> new Object[]{atividade, "item " + posicao, false, posicao}).toList());

        assertThat(api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"extra\"}", atividade))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_ITENS");
    }

    @Test
    void limiteDeQuinhentasAbertasValePorEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        jdbc.batchUpdate("insert into atividades (espaco_id, criado_por, titulo, titulo_busca, prioridade, coluna, posicao, criado_em, atualizado_em) values (?, ?, ?, ?, 'MEDIA', 'A_FAZER', ?, now(), now())",
                java.util.stream.IntStream.range(0, 500).mapToObj(posicao -> new Object[]{pessoal, usuario.id(), "t " + posicao, "t " + posicao, (long) posicao}).toList());

        assertThat(criar(usuario, pessoal, "{\"titulo\":\"extra\"}")).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_ATIVIDADES");
        assertThat(criar(usuario, trabalho(usuario), "{\"titulo\":\"no trabalho\"}")).hasStatus(201);
    }

    @Test
    void editarExigePrioridade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Editar\"}"));

        ApiAssertCampo(api.put(usuario, "/api/atividades/{id}",
                "{\"titulo\":\"Editar\",\"descricao\":null,\"prazo\":null,\"prazoHora\":null,\"etiquetas\":[]}", atividade),
                "prioridade", "Escolha a prioridade.");
    }

    @Test
    void obterTrazItensEEtiquetas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Detalhe\",\"etiquetas\":[\"Casa\"]}"));
        api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"Ler\"}", atividade);

        MvcTestResult resposta = api.get(usuario, "/api/atividades/{id}", atividade);
        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("etiquetas[0]").isEqualTo("Casa");
        assertThat(resposta).bodyJson().extractingPath("itens[0].texto").isEqualTo("Ler");
    }

    @Test
    void descricaoConservaQuebrasELimpaApenasAsPontas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        MvcTestResult criada = criar(usuario, espaco, "{\"titulo\":\"Texto\",\"descricao\":\"  linha 1\\nlinha 2\\n  \"}");
        long atividade = id(criada);

        assertThat(criada).bodyJson().extractingPath("descricao").isEqualTo("linha 1\nlinha 2");
        assertThat(api.get(usuario, "/api/atividades/{id}", atividade)).hasStatus(200)
                .bodyJson().extractingPath("descricao").isEqualTo("linha 1\nlinha 2");
        assertThat(api.put(usuario, "/api/atividades/{id}",
                "{\"titulo\":\"Texto\",\"descricao\":\"   \",\"prazo\":null,\"prazoHora\":null,\"prioridade\":\"MEDIA\",\"etiquetas\":[]}", atividade))
                .hasStatus(200).bodyJson().extractingPath("descricao").isNull();
    }

    private static Stream<Arguments> pedidosInvalidos() {
        return Stream.of(
                Arguments.of("titulo vazio", "{\"espacoId\":1,\"titulo\":\"\"}", "titulo", "Dê um título à atividade."),
                Arguments.of("titulo longo", "{\"espacoId\":1,\"titulo\":\"x" + "x".repeat(120) + "\"}", "titulo", "Use no máximo 120 caracteres."),
                Arguments.of("titulo nao separavel", "{\"espacoId\":1,\"titulo\":\"\u00a0\"}", "titulo", "Dê um título à atividade."),
                Arguments.of("descricao longa", "{\"espacoId\":1,\"titulo\":\"x\",\"descricao\":\"" + "x".repeat(2001) + "\"}", "descricao", "Use no máximo 2000 caracteres."),
                Arguments.of("hora invalida", "{\"espacoId\":1,\"titulo\":\"x\",\"prazoHora\":\"25:00\"}", "prazoHora", "Use o formato HH:mm."),
                Arguments.of("hora sem data", "{\"espacoId\":1,\"titulo\":\"x\",\"prazoHora\":\"14:30\"}", "prazoHora", "Escolha a data do prazo antes da hora."),
                Arguments.of("prazo antigo", "{\"espacoId\":1,\"titulo\":\"x\",\"prazo\":\"1999-12-31\"}", "prazo", "Escolha uma data entre 2000 e 2100."),
                Arguments.of("onze etiquetas", "{\"espacoId\":1,\"titulo\":\"x\",\"etiquetas\":[\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\",\"9\",\"10\",\"11\"]}", "etiquetas", "Use no máximo 10 etiquetas."),
                Arguments.of("etiqueta longa", "{\"espacoId\":1,\"titulo\":\"x\",\"etiquetas\":[\"" + "x".repeat(31) + "\"]}", "etiquetas", "Cada etiqueta tem no máximo 30 caracteres."),
                Arguments.of("espaco nulo", "{\"espacoId\":null,\"titulo\":\"x\"}", "espacoId", "Escolha o espaço.")
        );
    }

    private void ApiAssertCampo(MvcTestResult resposta, String campo, String mensagem) {
        com.dayflow.suporte.ApiDeTeste.assertCampo(resposta, campo, mensagem);
    }

    private MvcTestResult criarCorpo(UsuarioDeTeste usuario, String corpo) { return api.post(usuario, "/api/atividades", corpo); }
    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String complemento) {
        return api.post(usuario, "/api/atividades", complemento.replace("{", "{\"espacoId\":" + espaco + ","));
    }
    private MvcTestResult quadro(UsuarioDeTeste usuario, long... espacos) {
        StringBuilder uri = new StringBuilder("/api/atividades?");
        for (long espaco : espacos) uri.append("espacos=").append(espaco).append('&');
        return api.get(usuario, uri.toString());
    }
    private long pessoal(UsuarioDeTeste usuario) { return espacos(usuario).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return espacos(usuario).get(1).get("id").asLong(); }
    private JsonNode espacos(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")); }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    private List<String> titulos(MvcTestResult resposta) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode atividade : api.json(resposta)) titulos.add(atividade.get("titulo").asString());
        return titulos;
    }
    private List<String> etiquetas(MvcTestResult resposta) {
        List<String> etiquetas = new ArrayList<>();
        for (JsonNode etiqueta : api.json(resposta).get("etiquetas")) etiquetas.add(etiqueta.asString());
        return etiquetas;
    }
}
