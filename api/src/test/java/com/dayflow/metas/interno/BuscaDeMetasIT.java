package com.dayflow.metas.interno;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class BuscaDeMetasIT extends MetasIntegracaoBase {

    @Test
    void achaMetaESonhoSemAcentoEComContrato() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        metaEtapas(usuario, espaco, "Viagem para o Japão");
        sonho(usuario, espaco, "Viagem para o Japão");

        JsonNode resposta = json(api.get(usuario, "/api/metas/busca?termo=japao"));
        assertThat(resposta).hasSize(2);
        assertThat(resposta).allSatisfy(item -> {
            assertThat(item.get("titulo").asString()).isEqualTo("Viagem para o Japão");
            assertThat(item.get("espacoId").asLong()).isEqualTo(espaco);
        });
        assertThat(resposta.get(0).has("situacao") && resposta.get(1).has("situacao")).isTrue();
    }

    @Test
    void ordenaPorAtualizacaoESonhoAntesDaMetaNoEmpate() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long meta = metaEtapas(usuario, espaco, "Viagem");
        relogio.avancar(Duration.ofMinutes(1));
        long sonho = sonho(usuario, espaco, "Viagem");
        jdbc.update("update metas set atualizado_em = '2026-01-01T00:00:00Z' where id = ?", meta);
        jdbc.update("update sonhos set atualizado_em = '2026-01-01T00:00:00Z' where id = ?", sonho);

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=viagem"))).extracting(item -> item.get("tipo").asString())
                .containsExactly("SONHO", "META");
    }

    @Test
    void limitaResultadoCombinadoAOhito() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        IntStream.range(0, 10).forEach(indice -> metaEtapas(usuario, espaco, "Viagem meta " + indice));
        IntStream.range(0, 5).forEach(indice -> sonho(usuario, espaco, "Viagem sonho " + indice));

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=viagem"))).hasSize(8);
    }

    @Test
    void termoVazioLimiteEEscapes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        metaEtapas(usuario, espaco, "500 km");
        metaEtapas(usuario, espaco, "aXb");
        assertThat(json(api.get(usuario, "/api/metas/busca?termo="))).isEmpty();
        ApiDeTeste.assertCampo(api.get(usuario, "/api/metas/busca?termo=" + "x".repeat(101)), "termo", "Use no máximo 100 caracteres.");
        assertThat(json(api.get(usuario, "/api/metas/busca?termo=50%"))).isEmpty();
        assertThat(json(api.get(usuario, "/api/metas/busca?termo=a_b"))).isEmpty();
    }

    @Test
    void encerradasTambemAparecemComSituacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Encerrada");
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"CONCLUIDA\"}", meta);

        JsonNode resposta = json(api.get(usuario, "/api/metas/busca?termo=encerrada"));
        assertThat(resposta.get(0).get("situacao").asString()).isEqualTo("CONCLUIDA");
    }

    @Test
    void termoComEspacosExtrasENormalizado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        metaEtapas(usuario, pessoal(usuario), "Viagem");

        assertThat(json(api.get(usuario, "/api/metas/busca?termo={termo}", "  viagem  "))).hasSize(1);
    }

    @Test
    void trabalhoArquivadoFicaForaDaBusca() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        metaEtapas(usuario, trabalho, "Arquivada");
        sonho(usuario, trabalho, "Arquivado");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=arquivad"))).isEmpty();
    }

    @Test
    void maisRecenteVemPrimeiro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long antiga = metaEtapas(usuario, espaco, "Viagem antiga");
        relogio.avancar(Duration.ofMinutes(1));
        long sonho = sonho(usuario, espaco, "Viagem sonho");
        relogio.avancar(Duration.ofMinutes(1));
        long nova = metaEtapas(usuario, espaco, "Viagem nova");

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=viagem"))).extracting(item -> item.get("id").asLong())
                .containsExactly(nova, sonho, antiga);
    }

    @Test
    void empateDoMesmoTipoVemPorIdDecrescente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeira = metaEtapas(usuario, espaco, "Empate um");
        long segunda = metaEtapas(usuario, espaco, "Empate dois");
        jdbc.update("update metas set atualizado_em = '2026-01-01T00:00:00Z' where id in (?, ?)", primeira, segunda);

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=empate"))).extracting(item -> item.get("id").asLong())
                .containsExactly(segunda, primeira);
    }

    @Test
    void comMaisDeOitoVemAsOitoMaisRecentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        List<Long> metas = new ArrayList<>();
        List<Long> sonhos = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            metas.add(metaEtapas(usuario, espaco, "Corrida " + i));
            sonhos.add(sonho(usuario, espaco, "Ilha " + i));
            relogio.avancar(Duration.ofMinutes(1));
        }

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=corrida"))).extracting(item -> item.get("id").asLong())
                .containsExactlyElementsOf(metas.reversed().subList(0, 8));
        assertThat(json(api.get(usuario, "/api/metas/busca?termo=ilha"))).extracting(item -> item.get("id").asLong())
                .containsExactlyElementsOf(sonhos.reversed().subList(0, 8));
    }

    @Test
    void sonhoVemComTipoESituacaoNula() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long meta = metaEtapas(usuario, espaco, "Viagem para o Japão");
        long sonho = sonho(usuario, espaco, "Viagem para o Japão");

        JsonNode resposta = json(api.get(usuario, "/api/metas/busca?termo=japao"));
        assertThat(resposta).anySatisfy(item -> {
            assertThat(item.get("tipo").asString()).isEqualTo("SONHO");
            assertThat(item.get("id").asLong()).isEqualTo(sonho);
            assertThat(item.get("situacao").isNull()).isTrue();
        });
        assertThat(resposta).anySatisfy(item -> {
            assertThat(item.get("tipo").asString()).isEqualTo("META");
            assertThat(item.get("id").asLong()).isEqualTo(meta);
            assertThat(item.get("situacao").asString()).isEqualTo("ATIVA");
        });
    }

    @Test
    void termoDeCemCaracteresPassa() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.get(usuario, "/api/metas/busca?termo=" + "x".repeat(100))).hasStatus(200);
    }

    @Test
    void exclamacaoNoTermoELiteral() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "Correr 5k!");

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=5k!"))).extracting(item -> item.get("id").asLong()).containsExactly(meta);
    }

    @Test
    void buscaAchaPeloTituloEditado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaEtapas(usuario, espaco, "Antigo");
        api.put(usuario, "/api/metas/{id}", editarEtapas(espaco, "Maratona", null), id);

        assertThat(json(api.get(usuario, "/api/metas/busca?termo=maratona"))).extracting(item -> item.get("id").asLong()).containsExactly(id);
        assertThat(json(api.get(usuario, "/api/metas/busca?termo=antigo"))).isEmpty();
    }

    @Test
    void termoComMaiusculaEAcentoAcha() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long meta = metaEtapas(usuario, espaco, "Viagem para o Japão");

        assertThat(json(api.get(usuario, "/api/metas/busca?termo={t}", "JAPÃO"))).extracting(item -> item.get("id").asLong())
                .containsExactly(meta);
    }
}
