package com.dayflow.avisos.interno;

import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDosAvisosIT extends IntegracaoBase {

    @Test
    void getAlheioTemMesmoCorpoQueInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long aviso = criar(a, pessoal(a), "segredo");

        MvcTestResult alheio = api.get(b, "/api/avisos/{id}", aviso);
        MvcTestResult inexistente = api.get(b, "/api/avisos/{id}", 999_999L);
        assertThat(alheio).hasStatus(404);
        assertThat(com.dayflow.suporte.ApiDeTeste.texto(alheio)).isEqualTo(com.dayflow.suporte.ApiDeTeste.texto(inexistente));
    }

    @Test
    void escritasEmAvisoAlheioSao404ESemAlterarLinha() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long aviso = criar(a, pessoal(a), "segredo");
        var antes = jdbc.queryForMap("select espaco_id, texto, texto_busca, cor, fixado, validade, criado_em, atualizado_em from avisos where id = ?", aviso);

        List<MvcTestResult> respostas = List.of(
                api.put(b, "/api/avisos/{id}", corpo(pessoal(b), "invasao"), aviso),
                api.put(b, "/api/avisos/{id}/fixado", "{\"fixado\":true}", aviso),
                api.delete(b, "/api/avisos/{id}", aviso));

        assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(404));
        assertThat(jdbc.queryForMap("select espaco_id, texto, texto_busca, cor, fixado, validade, criado_em, atualizado_em from avisos where id = ?", aviso))
                .isEqualTo(antes);
    }

    @Test
    void filtroDeEspacoAlheioDa404() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.get(b, "/api/avisos?espacos={id}", pessoal(a))).hasStatus(404)
                .bodyJson().extractingPath("detail").isEqualTo("Espaço não encontrado.");
    }

    @Test
    void criarNoEspacoAlheioDaEspacoInvalido() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();

        assertThat(api.post(b, "/api/avisos", corpo(pessoal(a), "invasao"))).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.post(b, "/api/avisos", corpo(pessoal(a), "invasao"))).bodyJson().extractingPath("campo").isEqualTo("espacoId");
    }

    @Test
    void editarParaEspacoAlheioNaoMoveAviso() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long aviso = criar(b, pessoal(b), "proprio");

        assertThat(api.put(b, "/api/avisos/{id}", corpo(pessoal(a), "proprio"), aviso)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_INVALIDO");
        assertThat(api.json(api.get(b, "/api/avisos/{id}", aviso)).get("espacoId").asLong()).isEqualTo(pessoal(b));
    }

    @Test
    void moverParaTrabalhoArquivadoDaEspacoArquivadoESemAlterarLinha() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long aviso = criar(usuario, pessoal, "ativo");
        var antes = jdbc.queryForMap("select espaco_id, texto, texto_busca, cor, fixado, validade, criado_em, atualizado_em from avisos where id = ?", aviso);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        MvcTestResult resposta = api.put(usuario, "/api/avisos/{id}", corpo(trabalho, "ativo"), aviso);

        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
        assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo("espacoId");
        assertThat(jdbc.queryForMap("select espaco_id, texto, texto_busca, cor, fixado, validade, criado_em, atualizado_em from avisos where id = ?", aviso))
                .isEqualTo(antes);
    }

    @Test
    void buscaDeOutraPessoaNaoVazaAviso() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        criar(a, pessoal(a), "segredo compartilhado");

        assertThat(api.json(api.get(b, "/api/avisos/busca?termo=segredo")).size()).isZero();
    }

    @Test
    void quadroDeOutraPessoaNaoContemIdAlheio() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long aviso = criar(a, pessoal(a), "segredo");

        assertThat(ids(api.get(b, "/api/avisos?espacos={a}&espacos={c}", pessoal(b), trabalho(b)))).doesNotContain(aviso);
    }

    @Test
    void criarEmTrabalhoArquivadoDaEspacoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.post(usuario, "/api/avisos", corpo(trabalho, "bloqueado"))).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO");
    }

    @Test
    void avisoArquivadoPodeSerLidoMasNaoEscrito() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long aviso = criar(usuario, trabalho, "arquivado");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(api.get(usuario, "/api/avisos/{id}", aviso)).hasStatus(200);
        List<MvcTestResult> respostas = List.of(
                api.put(usuario, "/api/avisos/{id}", corpo(trabalho, "alterar"), aviso),
                api.put(usuario, "/api/avisos/{id}/fixado", "{\"fixado\":true}", aviso),
                api.delete(usuario, "/api/avisos/{id}", aviso));
        assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_ARQUIVADO"));
    }

    @Test
    void semTokenDa401() {
        assertThat(mvc.get().uri("/api/avisos?espacos=1")).hasStatus(401);
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String texto) {
        return api.idCriado(api.post(usuario, "/api/avisos", corpo(espaco, texto)));
    }
    private String corpo(long espaco, String texto) {
        return "{\"espacoId\":" + espaco + ",\"texto\":\"" + texto + "\",\"cor\":\"AZUL\",\"fixado\":false,\"validade\":null}";
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private List<Long> ids(MvcTestResult resposta) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode aviso : api.json(resposta)) ids.add(aviso.get("id").asLong());
        return ids;
    }
}
