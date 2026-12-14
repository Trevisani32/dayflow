package com.dayflow.listas.interno;

import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDasListasIT extends IntegracaoBase {

    @Test
    void getAlheiaTemMesmoCorpoQueInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long lista = criar(a, pessoal(a), "Segredo", "[\"A\"]");

        MvcTestResult alheia = api.get(b, "/api/listas/{id}", lista);
        MvcTestResult inexistente = api.get(b, "/api/listas/{id}", 999_999L);
        assertThat(alheia).hasStatus(404);
        assertThat(com.dayflow.suporte.ApiDeTeste.texto(alheia)).isEqualTo(com.dayflow.suporte.ApiDeTeste.texto(inexistente));
    }

    @Test
    void editarEExcluirAlheiaDao404ESemMudar() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long lista = criar(a, pessoal(a), "Segredo", "[]");
        var antes = jdbc.queryForMap("select espaco_id, nome, nome_busca, criado_em, atualizado_em from listas where id = ?", lista);

        assertThat(api.put(b, "/api/listas/{id}", corpo(pessoal(b), "Invasao", "[]"), lista)).hasStatus(404);
        assertThat(api.delete(b, "/api/listas/{id}", lista)).hasStatus(404);
        assertThat(jdbc.queryForMap("select espaco_id, nome, nome_busca, criado_em, atualizado_em from listas where id = ?", lista)).isEqualTo(antes);
    }

    @Test
    void operacoesDeItemEmListaAlheiaDao404ESemMudar() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long lista = criar(a, pessoal(a), "Segredo", "[\"A\"]");
        long item = itemId(api.get(a, "/api/listas/{id}", lista), 0);
        var antes = jdbc.queryForList("select texto, feito, posicao, criado_em from lista_itens where lista_id = ? order by posicao, id", lista);

        List<MvcTestResult> respostas = List.of(
                api.post(b, "/api/listas/{id}/itens", "{\"texto\":\"novo\"}", lista),
                api.put(b, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", lista, item),
                api.delete(b, "/api/listas/{id}/itens/{item}", lista, item),
                api.acao(b, "/api/listas/{id}/desmarcar", lista),
                api.post(b, "/api/listas/{id}/itens/{item}/mover", "{}", lista, item));

        assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(404));
        assertThat(jdbc.queryForList("select texto, feito, posicao, criado_em from lista_itens where lista_id = ? order by posicao, id", lista))
                .isEqualTo(antes);
    }

    @Test
    void filtroDeEspacoAlheioDa404() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.get(b, "/api/listas?espacos={id}", pessoal(a))).hasStatus(404);
    }

    @Test
    void criarNoEspacoAlheioDaEspacoInvalido() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.post(b, "/api/listas", corpo(pessoal(a), "Invasao", "[]"))).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
    }

    @Test
    void editarParaEspacoAlheioNaoMoveLista() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long lista = criar(b, pessoal(b), "Propria", "[]");

        assertThat(api.put(b, "/api/listas/{id}", corpo(pessoal(a), "Propria", "[]"), lista)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.json(api.get(b, "/api/listas/{id}", lista)).get("espacoId").asLong()).isEqualTo(pessoal(b));
    }

    @Test
    void moverParaTrabalhoArquivadoDaEspacoArquivadoESemAlterarLinha() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long lista = criar(usuario, pessoal, "Ativa", "[]");
        var antes = jdbc.queryForMap("select espaco_id, nome, nome_busca, criado_em, atualizado_em from listas where id = ?", lista);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        MvcTestResult resposta = api.put(usuario, "/api/listas/{id}", corpo(trabalho, "Ativa", "[]"), lista);

        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
        assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo("espacoId");
        assertThat(jdbc.queryForMap("select espaco_id, nome, nome_busca, criado_em, atualizado_em from listas where id = ?", lista)).isEqualTo(antes);
    }

    @Test
    void referenciaDeItemDeOutraPessoaDaListaDesatualizadaSemVazar() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long listaA = criar(a, pessoal(a), "Segredo", "[\"A\"]");
        long listaB = criar(b, pessoal(b), "Propria", "[\"B\"]");
        long itemA = itemId(api.get(a, "/api/listas/{id}", listaA), 0);
        long itemB = itemId(api.get(b, "/api/listas/{id}", listaB), 0);

        MvcTestResult resposta = api.post(b, "/api/listas/{id}/itens/{item}/mover", "{\"antesDe\":" + itemA + "}", listaB, itemB);
        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LISTA_DESATUALIZADA");
        assertThat(api.json(resposta).has("id")).isFalse();
        assertThat(api.json(resposta).has("nome")).isFalse();
        assertThat(com.dayflow.suporte.ApiDeTeste.texto(resposta)).doesNotContain("Segredo");
    }

    @Test
    void buscaDaOutraPessoaNaoVazaLista() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        criar(a, pessoal(a), "Lista secreta", "[]");

        assertThat(api.json(api.get(b, "/api/listas/busca?termo=secreta")).size()).isZero();
    }

    @Test
    void listagemDeOutraPessoaNaoContemListaAlheia() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long alheia = criar(a, pessoal(a), "Segredo", "[]");
        long propria = criar(b, pessoal(b), "Minha", "[]");

        List<Long> ids = ids(api.get(b, "/api/listas?espacos={pessoal}&espacos={trabalho}", pessoal(b), trabalho(b)));
        assertThat(ids).contains(propria).doesNotContain(alheia);
    }

    @Test
    void criarEmTrabalhoArquivadoDaEspacoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.post(usuario, "/api/listas", corpo(trabalho, "Bloqueada", "[]"))).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
    }

    @Test
    void listaArquivadaPodeSerLidaMasTodasEscritasSaoBloqueadas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long lista = criar(usuario, trabalho, "Arquivada", "[\"A\"]");
        long item = itemId(api.get(usuario, "/api/listas/{id}", lista), 0);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.get(usuario, "/api/listas/{id}", lista)).hasStatus(200);
        List<MvcTestResult> respostas = List.of(
                api.put(usuario, "/api/listas/{id}", corpo(trabalho, "Arquivada", "[]"), lista),
                api.delete(usuario, "/api/listas/{id}", lista),
                api.post(usuario, "/api/listas/{id}/itens", "{\"texto\":\"novo\"}", lista),
                api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", lista, item),
                api.delete(usuario, "/api/listas/{id}/itens/{item}", lista, item),
                api.acao(usuario, "/api/listas/{id}/desmarcar", lista),
                api.post(usuario, "/api/listas/{id}/itens/{item}/mover", "{}", lista, item));
        assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO"));
    }

    @Test
    void semTokenDa401() {
        assertThat(mvc.get().uri("/api/listas?espacos=1")).hasStatus(401);
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String nome, String itens) {
        return api.idCriado(api.post(usuario, "/api/listas", corpo(espaco, nome, itens)));
    }
    private String corpo(long espaco, String nome, String itens) {
        return "{\"espacoId\":" + espaco + ",\"nome\":\"" + nome + "\",\"itens\":" + itens + "}";
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private long itemId(MvcTestResult resposta, int indice) { return api.json(resposta).get("itens").get(indice).get("id").asLong(); }
    private List<Long> ids(MvcTestResult resposta) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode lista : api.json(resposta)) ids.add(lista.get("id").asLong());
        return ids;
    }
}
