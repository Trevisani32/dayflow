package com.dayflow.atividades.interno;

import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDasAtividadesIT extends IntegracaoBase {

    @Test
    void getDeAtividadeAlheiaTemMesmoCorpoDoInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividadeA = criar(a, pessoal(a), "de A");

        MvcTestResult alheia = api.get(b, "/api/atividades/{id}", atividadeA);
        MvcTestResult inexistente = api.get(b, "/api/atividades/{id}", 999_999L);
        assertThat(alheia).hasStatus(404);
        assertThat(inexistente).hasStatus(404);
        assertThat(texto(alheia)).isEqualTo(texto(inexistente));
    }

    @Test
    void escritasEItensDeAtividadeAlheiaTemCorpoDeNaoEncontrado() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividadeA = criar(a, pessoal(a), "de A");
        long itemA = api.json(api.post(a, "/api/atividades/{id}/itens", "{\"texto\":\"item\"}", atividadeA)).get("itens").get(0).get("id").asLong();
        String inexistente = texto(api.get(b, "/api/atividades/{id}", 999_999L));

        List<MvcTestResult> respostas = List.of(
                api.put(b, "/api/atividades/{id}", edicao("outro"), atividadeA),
                api.delete(b, "/api/atividades/{id}", atividadeA),
                api.post(b, "/api/atividades/{id}/mover", "{\"coluna\":\"FEITO\",\"antesDe\":null}", atividadeA),
                api.put(b, "/api/atividades/{id}/espaco", "{\"espacoId\":" + pessoal(b) + "}", atividadeA),
                api.post(b, "/api/atividades/{id}/itens", "{\"texto\":\"novo\"}", atividadeA),
                api.put(b, "/api/atividades/{id}/itens/{item}", "{\"feito\":true}", atividadeA, itemA),
                api.delete(b, "/api/atividades/{id}/itens/{item}", atividadeA, itemA)
        );

        assertThat(respostas).allSatisfy(resposta -> {
            assertThat(resposta).hasStatus(404);
            assertThat(texto(resposta)).isEqualTo(inexistente);
        });
    }

    @Test
    void filtroDeEspacoAlheioRetorna404() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.get(b, "/api/atividades?espacos={id}", pessoal(a))).hasStatus(404)
                .bodyJson().extractingPath("detail").isEqualTo("Espaço não encontrado.");
    }

    @Test
    void criarNoEspacoAlheioRetornaEspacoInvalido() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.post(b, "/api/atividades", "{\"espacoId\":" + pessoal(a) + ",\"titulo\":\"invasao\"}"))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.post(b, "/api/atividades", "{\"espacoId\":" + pessoal(a) + ",\"titulo\":\"invasao\"}"))
                .bodyJson().extractingPath("campo").isEqualTo("espacoId");
    }

    @Test
    void trocarParaEspacoAlheioNaoMudaAtividade() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividadeB = criar(b, pessoal(b), "de B");

        assertThat(api.put(b, "/api/atividades/{id}/espaco", "{\"espacoId\":" + pessoal(a) + "}", atividadeB))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.json(api.get(b, "/api/atividades/{id}", atividadeB)).get("espacoId").asLong()).isEqualTo(pessoal(b));
    }

    @Test
    void referenciaAlheiaNoMoverRetornaReferenciaInvalida() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividadeA = criar(a, pessoal(a), "de A");
        long atividadeB = criar(b, pessoal(b), "de B");

        assertThat(api.post(b, "/api/atividades/{id}/mover", "{\"coluna\":\"A_FAZER\",\"antesDe\":" + atividadeA + "}", atividadeB))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("REFERENCIA_INVALIDA");
    }

    @Test
    void buscaDeOutraPessoaNaoVazaAtividades() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        criar(a, pessoal(a), "segredo compartilhado");

        assertThat(titulos(api.get(b, "/api/atividades/busca?termo=segredo"))).isEmpty();
    }

    @Test
    void quadroDaOutraPessoaNaoContemIdsDaPrimeira() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividadeA = criar(a, pessoal(a), "segredo");

        assertThat(ids(api.get(b, "/api/atividades?espacos={pessoal}&espacos={trabalho}", pessoal(b), trabalho(b))))
                .doesNotContain(atividadeA);
    }

    @Test
    void criarEmTrabalhoArquivadoRetornaEspacoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.post(usuario, "/api/atividades", "{\"espacoId\":" + trabalho + ",\"titulo\":\"bloqueada\"}"))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
    }

    @Test
    void atividadeEmEspacoArquivadoPermiteLeituraEMasBloqueiaEscritas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long atividade = criar(usuario, trabalho, "arquivada");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        List<MvcTestResult> escritas = List.of(
                api.put(usuario, "/api/atividades/{id}", edicao("arquivada"), atividade),
                api.post(usuario, "/api/atividades/{id}/mover", "{\"coluna\":\"FEITO\",\"antesDe\":null}", atividade),
                api.put(usuario, "/api/atividades/{id}/espaco", "{\"espacoId\":" + pessoal + "}", atividade),
                api.post(usuario, "/api/atividades/{id}/itens", "{\"texto\":\"novo\"}", atividade),
                api.delete(usuario, "/api/atividades/{id}", atividade)
        );

        assertThat(api.get(usuario, "/api/atividades/{id}", atividade)).hasStatus(200);
        assertThat(escritas).allSatisfy(resposta -> assertThat(resposta).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO"));
    }

    @Test
    void semTokenRetorna401() {
        assertThat(mvc.get().uri("/api/atividades?espacos=1")).hasStatus(401);
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String titulo) {
        return api.idCriado(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\"}"));
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private String edicao(String titulo) { return "{\"titulo\":\"" + titulo + "\",\"descricao\":null,\"prazo\":null,\"prazoHora\":null,\"prioridade\":\"MEDIA\",\"etiquetas\":[]}"; }
    private String texto(MvcTestResult resultado) { return com.dayflow.suporte.ApiDeTeste.texto(resultado); }
    private List<Long> ids(MvcTestResult resposta) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode atividade : api.json(resposta)) ids.add(atividade.get("id").asLong());
        return ids;
    }
    private List<String> titulos(MvcTestResult resposta) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode atividade : api.json(resposta)) titulos.add(atividade.get("titulo").asString());
        return titulos;
    }
}
