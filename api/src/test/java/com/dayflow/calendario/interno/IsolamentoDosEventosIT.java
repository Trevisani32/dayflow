package com.dayflow.calendario.interno;

import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDosEventosIT extends IntegracaoBase {

    @Test
    void getDeEventoAlheioTemMesmoCorpoDoInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long eventoA = criar(a, pessoal(a), "de A");

        MvcTestResult alheio = api.get(b, "/api/eventos/{id}", eventoA);
        MvcTestResult inexistente = api.get(b, "/api/eventos/{id}", 999_999L);
        assertThat(alheio).hasStatus(404);
        assertThat(inexistente).hasStatus(404);
        assertThat(ApiDeTeste.texto(alheio)).isEqualTo(ApiDeTeste.texto(inexistente));
    }

    @Test
    void putEDeleteDeEventoAlheioTemCorpoDeNaoEncontradoESeriePermanece() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long eventoA = criar(a, pessoal(a), "de A");
        String inexistente = ApiDeTeste.texto(api.get(b, "/api/eventos/{id}", 999_999L));

        List<MvcTestResult> respostas = List.of(
                api.put(b, "/api/eventos/{id}", corpo(pessoal(b), "outro"), eventoA),
                api.delete(b, "/api/eventos/{id}", eventoA));

        assertThat(respostas).allSatisfy(resposta -> {
            assertThat(resposta).hasStatus(404);
            assertThat(ApiDeTeste.texto(resposta)).isEqualTo(inexistente);
        });
        assertThat(api.get(a, "/api/eventos/{id}", eventoA)).hasStatus(200)
                .bodyJson().extractingPath("titulo").isEqualTo("de A");
    }

    @Test
    void filtroComEspacoAlheioDaNaoEncontrado() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(periodo(b, pessoal(a))).hasStatus(404).bodyJson().extractingPath("detail").isEqualTo("Espaço não encontrado.");
    }

    @Test
    void postComEspacoAlheioDaEspacoInvalido() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        MvcTestResult resposta = api.post(b, "/api/eventos", corpo(pessoal(a), "invasão"));
        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo("espacoId");
    }

    @Test
    void putComEspacoAlheioNaoMoveEvento() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long espacoB = pessoal(b);
        long eventoB = criar(b, espacoB, "de B");

        assertThat(api.put(b, "/api/eventos/{id}", corpo(pessoal(a), "de B"), eventoB))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.json(api.get(b, "/api/eventos/{id}", eventoB)).get("espacoId").asLong()).isEqualTo(espacoB);
    }

    @Test
    void buscaDeOutraPessoaNaoVazaEventos() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        criar(a, pessoal(a), "segredo compartilhado");

        assertThat(titulos(api.get(b, "/api/eventos/busca?termo=segredo"))).isEmpty();
    }

    @Test
    void periodoDeOutraPessoaNaoContemIdDoEventoDaPrimeira() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long eventoA = criar(a, pessoal(a), "segredo");

        assertThat(ids(api.get(b, "/api/eventos?espacos=" + pessoal(b) + "&espacos=" + trabalho(b)
                + "&de=2030-01-01&ate=2030-01-31"))).doesNotContain(eventoA);
    }

    @Test
    void postEmTrabalhoArquivadoDaEspacoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.post(usuario, "/api/eventos", corpo(trabalho, "bloqueado")))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
    }

    @Test
    void eventoEmTrabalhoArquivadoPermiteGetEMasBloqueiaPutEDelete() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long evento = criar(usuario, trabalho, "arquivado");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.get(usuario, "/api/eventos/{id}", evento)).hasStatus(200);
        List<MvcTestResult> escritas = List.of(
                api.put(usuario, "/api/eventos/{id}", corpo(pessoal(usuario), "arquivado"), evento),
                api.delete(usuario, "/api/eventos/{id}", evento));
        assertThat(escritas).allSatisfy(resposta -> assertThat(resposta).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO"));
    }

    @Test
    void semTokenRetornaNaoAutenticado() {
        assertThat(mvc.get().uri("/api/eventos?espacos=1&de=2030-01-01&ate=2030-01-02")).hasStatus(401);
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String titulo) {
        return api.idCriado(api.post(usuario, "/api/eventos", corpo(espaco, titulo)));
    }
    private String corpo(long espaco, String titulo) {
        return "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"data\":\"2030-01-10\"}";
    }
    private MvcTestResult periodo(UsuarioDeTeste usuario, long espaco) {
        return api.get(usuario, "/api/eventos?espacos={espaco}&de=2030-01-01&ate=2030-01-31", espaco);
    }
    private List<Long> ids(MvcTestResult resposta) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode evento : api.json(resposta)) ids.add(evento.get("eventoId").asLong());
        return ids;
    }
    private List<String> titulos(MvcTestResult resposta) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode evento : api.json(resposta)) titulos.add(evento.get("titulo").asString());
        return titulos;
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
}
