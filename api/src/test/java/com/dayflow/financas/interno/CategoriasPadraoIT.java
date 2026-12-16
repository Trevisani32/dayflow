package com.dayflow.financas.interno;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class CategoriasPadraoIT extends FinancasIntegracaoBase {
    @Test void primeiraLeituraPreparaAsDezesseisCategorias() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); JsonNode resposta = categorias(usuario);
        assertThat(resposta).hasSize(16); assertThat(resposta).allSatisfy(item -> { assertThat(item.get("maeId").isNull()).isTrue(); assertThat(item.get("arquivada").asBoolean()).isFalse(); assertThat(item.get("uso").get("emUso").asBoolean()).isFalse(); });
        assertThat(jdbc.queryForObject("select count(*) from financas_preparadas where espaco_id = ?", Integer.class, pessoal(usuario))).isEqualTo(1);
    }
    @Test void segundaLeituraNaoDuplicaCategorias() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); long espaco = pessoal(usuario); categorias(usuario);
        java.time.Instant preparadaEm = jdbc.queryForObject("select preparado_em from financas_preparadas where espaco_id = ?", java.time.Instant.class, espaco);
        relogio.avancar(java.time.Duration.ofMinutes(1)); categorias(usuario);
        assertThat(jdbc.queryForObject("select count(*) from categorias_financeiras where espaco_id = ?", Integer.class, pessoal(usuario))).isEqualTo(16);
        assertThat(jdbc.queryForObject("select preparado_em from financas_preparadas where espaco_id = ?", java.time.Instant.class, espaco)).isEqualTo(preparadaEm);
    }
    @Test void categoriasRemovidasOuArquivadasNaoVoltam() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); long pets = categoria(usuario, TipoFinanceiro.DESPESA, "Pets"); long viagens = categoria(usuario, TipoFinanceiro.DESPESA, "Viagens");
        api.delete(usuario, "/api/financas/categorias/{id}", pets); api.acao(usuario, "/api/financas/categorias/{id}/arquivar", viagens); JsonNode lista = categorias(usuario);
        assertThat(lista).noneMatch(item -> item.get("id").asLong() == pets); assertThat(lista).anyMatch(item -> item.get("id").asLong() == viagens && item.get("arquivada").asBoolean());
    }
    @Test void pessoalAntigoRecebeCategoriasNaProximaLeitura() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); long espaco = pessoal(usuario); categorias(usuario);
        jdbc.update("delete from financas_preparadas where espaco_id = ?", espaco); jdbc.update("delete from categorias_financeiras where espaco_id = ?", espaco);
        assertThat(categorias(usuario)).hasSize(16); assertThat(jdbc.queryForObject("select count(*) from financas_preparadas where espaco_id = ?", Integer.class, espaco)).isEqualTo(1);
    }
    @Test void preparacaoNaoDuplicaExistentesENaoReativaArquivadas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); long mercado = novaCategoria(usuario, pessoal(usuario), TipoFinanceiro.DESPESA, "Mercado próprio", null); long lazer = categoria(usuario, TipoFinanceiro.DESPESA, "Lazer");
        api.acao(usuario, "/api/financas/categorias/{id}/arquivar", lazer); JsonNode lista = categorias(usuario);
        assertThat(lista).anyMatch(item -> item.get("id").asLong() == mercado); assertThat(lista).anyMatch(item -> item.get("id").asLong() == lazer && item.get("arquivada").asBoolean());
    }
    @Test void trabalhoNaoRecebeCategoriasPadrao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar(); long trabalho = trabalho(usuario);
        assertThat(json(api.get(usuario, "/api/financas/categorias?espacos={id}", trabalho))).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from financas_preparadas where espaco_id = ?", Integer.class, trabalho)).isZero();
    }
    @Test void duasPrimeirasLeiturasConcorrentesCriamUmaListaPorRodada() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar(); long espaco = pessoal(usuario); CountDownLatch prontas = new CountDownLatch(2); CountDownLatch iniciar = new CountDownLatch(1); ExecutorService executor = Executors.newFixedThreadPool(2);
            try {
                List<Future<MvcTestResult>> futuras = new ArrayList<>();
                for (int i = 0; i < 2; i++) futuras.add(executor.submit(() -> { prontas.countDown(); iniciar.await(); return api.get(usuario, "/api/financas/categorias?espacos={id}", espaco); }));
                assertThat(prontas.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue(); iniciar.countDown();
                for (Future<MvcTestResult> futura : futuras) assertThat(futura.get()).hasStatus(200);
                assertThat(jdbc.queryForObject("select count(*) from categorias_financeiras where espaco_id = ?", Integer.class, espaco)).isEqualTo(16);
                assertThat(jdbc.queryForObject("select count(*) from financas_preparadas where espaco_id = ?", Integer.class, espaco)).isEqualTo(1);
            } finally { executor.shutdownNow(); }
        }
    }
}
