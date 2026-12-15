package com.dayflow.metas.interno;

import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDasMetasIT extends MetasIntegracaoBase {

    @Test
    void getAlheioTemMesmoCorpoQueInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long meta = metaEtapas(a, pessoal(a), "Segredo");
        long sonho = sonho(a, pessoal(a), "Sonho secreto");

        assertThat(ApiDeTeste.texto(api.get(b, "/api/metas/{id}", meta))).isEqualTo(ApiDeTeste.texto(api.get(b, "/api/metas/{id}", 999999L)));
        assertThat(ApiDeTeste.texto(api.get(b, "/api/sonhos/{id}", sonho))).isEqualTo(ApiDeTeste.texto(api.get(b, "/api/sonhos/{id}", 999999L)));
    }

    @Test
    void escritasDeMetaAlheiaDao404ESemMudarLinha() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long meta = metaEtapas(a, pessoal(a), "Segredo");
        var antes = jdbc.queryForMap("select espaco_id, titulo, atualizado_em from metas where id = ?", meta);
        assertThat(api.put(b, "/api/metas/{id}", editarEtapas(pessoal(b), "Invasão", null), meta)).hasStatus(404);
        assertThat(api.delete(b, "/api/metas/{id}", meta)).hasStatus(404);
        assertThat(api.put(b, "/api/metas/{id}/situacao", "{\"situacao\":\"PAUSADA\"}", meta)).hasStatus(404);
        assertThat(jdbc.queryForMap("select espaco_id, titulo, atualizado_em from metas where id = ?", meta)).isEqualTo(antes);
    }

    @Test
    void operacoesFilhasDeMetaAlheiaDao404() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long etapas = metaEtapas(a, pessoal(a), "Etapas");
        long etapa = etapaId(a, etapas, 0);
        long numero = metaNumero(a, pessoal(a), "Número");
        long registro = registroId(a, numero, 0);
        List<MvcTestResult> respostas = List.of(
                api.post(b, "/api/metas/{id}/etapas", "{\"texto\":\"X\"}", etapas),
                api.put(b, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", etapas, etapa),
                api.delete(b, "/api/metas/{id}/etapas/{etapa}", etapas, etapa),
                api.get(b, "/api/metas/{id}/registros", numero),
                api.post(b, "/api/metas/{id}/registros", "{\"data\":\"2026-01-01\",\"valor\":1}", numero),
                api.delete(b, "/api/metas/{id}/registros/{registro}", numero, registro));
        assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(404));
        assertThat(jdbc.queryForObject("select count(*) from meta_etapas where meta_id = ?", Integer.class, etapas)).isEqualTo(1);
    }

    @Test
    void escritasDeSonhoAlheioDao404ESemMoverMetas() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long sonho = sonho(a, pessoal(a), "Segredo");
        long meta = metaEtapas(a, pessoal(a), "Ligada", "[\"A\"]", sonho);
        assertThat(api.put(b, "/api/sonhos/{id}", "{\"espacoId\":" + pessoal(b) + ",\"nome\":\"X\",\"ilustracao\":\"CASA\"}", sonho)).hasStatus(404);
        assertThat(api.delete(b, "/api/sonhos/{id}", sonho)).hasStatus(404);
        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, meta)).isEqualTo(sonho);
    }

    @Test
    void filtroDeEspacoAlheioDa404NasListagens() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(api.get(b, "/api/metas?espacos={id}", pessoal(a))).hasStatus(404);
        assertThat(api.get(b, "/api/sonhos?espacos={id}", pessoal(a))).hasStatus(404);
    }

    @Test
    void criarNoEspacoAlheioDaEspacoInvalido() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertCodigo(api.post(b, "/api/metas", corpoEtapas(pessoal(a), "Invasão", "[\"A\"]", null)), "ESPACO_INVALIDO");
        assertCodigo(api.post(b, "/api/sonhos", "{\"espacoId\":" + pessoal(a) + ",\"nome\":\"Invasão\",\"ilustracao\":\"CASA\"}"), "ESPACO_INVALIDO");
    }

    @Test
    void sonhoAlheioNoCorpoPareceInexistente() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long sonhoA = sonho(a, pessoal(a), "Segredo");
        MvcTestResult alheio = api.post(b, "/api/metas", corpoEtapas(pessoal(b), "Meta", "[\"A\"]", sonhoA));
        MvcTestResult inexistente = api.post(b, "/api/metas", corpoEtapas(pessoal(b), "Meta", "[\"A\"]", 999999L));
        assertThat(ApiDeTeste.texto(alheio)).isEqualTo(ApiDeTeste.texto(inexistente));
        long propria = metaEtapas(b, pessoal(b), "Própria");
        assertThat(ApiDeTeste.texto(api.put(b, "/api/metas/{id}", editarEtapas(pessoal(b), "Própria", sonhoA), propria)))
                .isEqualTo(ApiDeTeste.texto(inexistente));
    }

    @Test
    void moverParaEspacoAlheioNaoMoveNada() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long meta = metaEtapas(b, pessoal(b), "Meta");
        long sonho = sonho(b, pessoal(b), "Sonho");
        long ligada = metaEtapas(b, pessoal(b), "Ligada", "[\"A\"]", sonho);
        assertCodigo(api.put(b, "/api/metas/{id}", editarEtapas(pessoal(a), "Meta", null), meta), "ESPACO_INVALIDO");
        assertCodigo(api.put(b, "/api/sonhos/{id}", "{\"espacoId\":" + pessoal(a) + ",\"nome\":\"Sonho\",\"ilustracao\":\"CASA\"}", sonho), "ESPACO_INVALIDO");
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, ligada)).isEqualTo(pessoal(b));
    }

    @Test
    void listagemDeBTemExatamenteItensDeB() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        metaEtapas(a, pessoal(a), "A");
        sonho(a, trabalho(a), "A");
        long metaB = metaEtapas(b, pessoal(b), "B");
        long sonhoB = sonho(b, trabalho(b), "B");
        assertThat(ids(api.get(b, "/api/metas?espacos={a}&espacos={c}", pessoal(b), trabalho(b)))).containsExactly(metaB);
        assertThat(ids(api.get(b, "/api/sonhos?espacos={a}&espacos={c}", pessoal(b), trabalho(b)))).containsExactly(sonhoB);
    }

    @Test
    void pedidoPorUmEspacoNaoTrazOutroDoMesmoUsuario() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Pessoal");
        long sonhoPessoal = sonho(usuario, pessoal(usuario), "Pessoal");
        metaEtapas(usuario, trabalho(usuario), "Trabalho");
        sonho(usuario, trabalho(usuario), "Trabalho");
        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", pessoal(usuario)))).containsExactly(meta);
        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={id}", pessoal(usuario)))).containsExactly(sonhoPessoal);
    }

    @Test
    void buscaNaoVazaEntrePessoas() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        metaEtapas(a, pessoal(a), "Viagem A");
        sonho(a, pessoal(a), "Viagem A");
        metaEtapas(b, pessoal(b), "Viagem B");
        sonho(b, pessoal(b), "Viagem B");
        assertThat(json(api.get(b, "/api/metas/busca?termo=viagem"))).extracting(item -> item.get("titulo").asString())
                .containsExactlyInAnyOrder("Viagem B", "Viagem B");
    }

    @Test
    void buscaIgnoraArquivadoMasListagemLe() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long meta = metaEtapas(usuario, trabalho, "Arquivada");
        long sonho = sonho(usuario, trabalho, "Arquivado");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);
        assertThat(json(api.get(usuario, "/api/metas/busca?termo=arquivad"))).isEmpty();
        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", trabalho))).containsExactly(meta);
        assertThat(ids(api.get(usuario, "/api/sonhos?espacos={id}", trabalho))).containsExactly(sonho);
    }

    @Test
    void espacoArquivadoPermiteLeituraEBloqueiaEscritas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long sonho = sonho(usuario, trabalho, "Arquivado");
        long meta = metaEtapas(usuario, trabalho, "Meta", "[\"A\"]", sonho);
        long etapa = etapaId(usuario, meta, 0);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);
        assertThat(api.get(usuario, "/api/metas/{id}", meta)).hasStatus(200);
        assertThat(api.get(usuario, "/api/sonhos/{id}", sonho)).hasStatus(200);
        List<MvcTestResult> respostas = List.of(
                api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Meta", sonho), meta), api.delete(usuario, "/api/metas/{id}", meta),
                api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"PAUSADA\"}", meta), api.post(usuario, "/api/metas/{id}/etapas", "{\"texto\":\"B\"}", meta),
                api.put(usuario, "/api/metas/{id}/etapas/{etapa}", "{\"feito\":true}", meta, etapa), api.delete(usuario, "/api/metas/{id}/etapas/{etapa}", meta, etapa),
                api.post(usuario, "/api/metas/{id}/registros", "{\"data\":\"2026-01-01\",\"valor\":1}", meta), api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, 1L),
                api.put(usuario, "/api/sonhos/{id}", "{\"espacoId\":" + trabalho + ",\"nome\":\"Arquivado\",\"ilustracao\":\"CASA\"}", sonho), api.delete(usuario, "/api/sonhos/{id}", sonho));
        assertThat(respostas).allSatisfy(resposta -> assertCodigo(resposta, "ESPACO_ARQUIVADO"));
    }

    @Test
    void registroDeOutraMetaDa404ESobrevive() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = metaNumero(usuario, pessoal(usuario), "A");
        long b = metaNumero(usuario, pessoal(usuario), "B");
        long registroA = registroId(usuario, a, 0);
        assertThat(api.delete(usuario, "/api/metas/{id}/registros/{registro}", b, registroA)).hasStatus(404);
        assertThat(jdbc.queryForObject("select count(*) from meta_registros where id = ?", Integer.class, registroA)).isEqualTo(1);
    }

    @Test
    void semTokenDa401() {
        assertThat(mvc.get().uri("/api/metas?espacos=1")).hasStatus(401);
        assertThat(mvc.get().uri("/api/sonhos?espacos=1")).hasStatus(401);
    }
}
