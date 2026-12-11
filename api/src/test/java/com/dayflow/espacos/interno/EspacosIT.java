package com.dayflow.espacos.interno;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class EspacosIT extends IntegracaoBase {

    @Test
    void usuarioNovoRecebePessoalETrabalhoENovaCorUsaPrimeiraLivre() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult lista = listar(usuario);
        assertThat(lista).hasStatus(200).bodyJson().extractingPath("length()").isEqualTo(2);
        assertThat(lista).bodyJson().extractingPath("[0].nome").isEqualTo("Pessoal");
        assertThat(lista).bodyJson().extractingPath("[0].cor").isEqualTo("#7c5cff");
        assertThat(lista).bodyJson().extractingPath("[1].nome").isEqualTo("Trabalho");
        assertThat(lista).bodyJson().extractingPath("[1].cor").isEqualTo("#0f9b8e");

        assertThat(criar(usuario, "Loja", null)).hasStatus(201).bodyJson().extractingPath("cor").isEqualTo("#2f80ed");
    }

    @Test
    void validaPaletaNomeUnicoEConsideraArquivados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(criar(usuario, "Loja", "#123abc")).hasStatus(400)
                .bodyJson().extractingPath("campos[0].mensagem").isEqualTo("Escolha uma das cores da paleta.");
        assertThat(criar(usuario, "Loja", "#2f80ed")).hasStatus(201);
        assertThat(criar(usuario, "lója", "#e8590c")).hasStatus(400)
                .bodyJson().extractingPath("campos[0].mensagem").isEqualTo("Já existe um espaço chamado lója.");
        assertThat(criar(usuario, "pessoal", "#e8590c")).hasStatus(400);

        long arquivado = id(criar(usuario, "Arquivado", "#e8590c"));
        assertThat(acao(usuario, "/api/espacos/{id}/arquivar", arquivado)).hasStatus(200);
        assertThat(criar(usuario, "Arquivado", "#d6336c")).hasStatus(400);
    }

    @Test
    void editaComCorAtualForaDaPaletaEAceitaCorLivreNoEndpointProprio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = id(criar(usuario, "Loja", "#2f80ed"));
        jdbc.update("update espacos set cor = '#123abc' where id = ?", trabalho);

        assertThat(editar(usuario, trabalho, "Loja nova", "#123abc")).hasStatus(200)
                .bodyJson().extractingPath("cor").isEqualTo("#123abc");
        assertThat(mudarCor(usuario, trabalho, "#123ABC")).hasStatus(200)
                .bodyJson().extractingPath("cor").isEqualTo("#123abc");
    }

    @Test
    void protegePessoalEArquivarReativarSaoIdempotentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = api.json(listar(usuario)).get(0).get("id").asLong();
        assertThat(editar(usuario, pessoal, "Meu Pessoal", "#2f80ed")).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_PESSOAL");
        assertThat(acao(usuario, "/api/espacos/{id}/arquivar", pessoal)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("ESPACO_PESSOAL");

        long trabalho = id(criar(usuario, "Loja", "#2f80ed"));
        assertThat(acao(usuario, "/api/espacos/{id}/arquivar", trabalho)).hasStatus(200)
                .bodyJson().extractingPath("arquivado").isEqualTo(true);
        java.sql.Timestamp arquivadoEm = jdbc.queryForObject("select arquivado_em from espacos where id = ?", java.sql.Timestamp.class, trabalho);
        assertThat(acao(usuario, "/api/espacos/{id}/arquivar", trabalho)).hasStatus(200)
                .bodyJson().extractingPath("arquivado").isEqualTo(true);
        assertThat(jdbc.queryForObject("select arquivado_em from espacos where id = ?", java.sql.Timestamp.class, trabalho))
                .isEqualTo(arquivadoEm);
        assertThat(acao(usuario, "/api/espacos/{id}/reativar", trabalho)).hasStatus(200)
                .bodyJson().extractingPath("arquivado").isEqualTo(false);
        assertThat(acao(usuario, "/api/espacos/{id}/reativar", trabalho)).hasStatus(200)
                .bodyJson().extractingPath("arquivado").isEqualTo(false);
    }

    @Test
    void listaNaOrdemDaTelaENaoAceitaDelete() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, "Ativo", "#2f80ed");
        long arquivado = id(criar(usuario, "Arquivado", "#e8590c"));
        acao(usuario, "/api/espacos/{id}/arquivar", arquivado);

        MvcTestResult lista = listar(usuario);
        assertThat(lista).bodyJson().extractingPath("[0].nome").isEqualTo("Pessoal");
        assertThat(lista).bodyJson().extractingPath("[1].nome").isEqualTo("Trabalho");
        assertThat(lista).bodyJson().extractingPath("[2].nome").isEqualTo("Ativo");
        assertThat(lista).bodyJson().extractingPath("[3].nome").isEqualTo("Arquivado");
        assertThat(mvc.delete().uri("/api/espacos/{id}", arquivado).header(HttpHeaders.AUTHORIZATION, bearer(usuario))).hasStatus(405);
    }

    @Test
    void duasCriacoesComMesmoNomeResultamEmUmaCriacao() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        CountDownLatch prontas = new CountDownLatch(2);
        CountDownLatch iniciar = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> primeira = executor.submit(() -> criarConcorrente(usuario, prontas, iniciar));
            Future<Integer> segunda = executor.submit(() -> criarConcorrente(usuario, prontas, iniciar));
            prontas.await();
            iniciar.countDown();

            assertThat(List.of(primeira.get(), segunda.get())).containsExactlyInAnyOrder(201, 400);
            assertThat(jdbc.queryForObject("select count(*) from espacos where nome = 'Loja concorrente'", Integer.class)).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    private int criarConcorrente(UsuarioDeTeste usuario, CountDownLatch prontas, CountDownLatch iniciar) throws Exception {
        prontas.countDown();
        iniciar.await();
        return criar(usuario, "Loja concorrente", "#2f80ed").getResponse().getStatus();
    }

    private MvcTestResult listar(UsuarioDeTeste usuario) {
        return mvc.get().uri("/api/espacos").header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, String nome, String cor) {
        String corpo = cor == null ? "{\"nome\":\"" + nome + "\"}" : "{\"nome\":\"" + nome + "\",\"cor\":\"" + cor + "\"}";
        return mvc.post().uri("/api/espacos").header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content(corpo).exchange();
    }

    private MvcTestResult editar(UsuarioDeTeste usuario, long id, String nome, String cor) {
        return mvc.put().uri("/api/espacos/{id}", id).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"" + nome + "\",\"cor\":\"" + cor + "\"}").exchange();
    }

    private MvcTestResult mudarCor(UsuarioDeTeste usuario, long id, String cor) {
        return mvc.put().uri("/api/espacos/{id}/cor", id).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content("{\"cor\":\"" + cor + "\"}").exchange();
    }

    private MvcTestResult acao(UsuarioDeTeste usuario, String uri, Object... variaveis) {
        return mvc.post().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    private long id(MvcTestResult resposta) {
        assertThat(resposta).hasStatus(201);
        return api.json(resposta).get("id").asLong();
    }
}
