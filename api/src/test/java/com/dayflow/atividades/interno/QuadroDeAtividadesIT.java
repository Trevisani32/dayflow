package com.dayflow.atividades.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class QuadroDeAtividadesIT extends IntegracaoBase {

    @Test
    void inicioEGravadoNaPrimeiraIdaParaFazendo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "a");
        JsonNode inicioNode = campo(mover(usuario, atividade, "FAZENDO", null), "iniciadaEm");
        assertThat(inicioNode.isNull()).isFalse();
        Instant inicio = Instant.parse(inicioNode.asString());

        MvcTestResult emAFazer = mover(usuario, atividade, "A_FAZER", null);
        assertThat(Instant.parse(campo(emAFazer, "iniciadaEm").asString())).isEqualTo(inicio);
        relogio.avancar(Duration.ofHours(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(Instant.parse(campo(mover(usuario, atividade, "FAZENDO", null), "iniciadaEm").asString())).isEqualTo(inicio);
    }

    @Test
    void conclusaoEntraESaiComFeito() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "a");
        JsonNode inicioNode = campo(mover(usuario, atividade, "FAZENDO", null), "iniciadaEm");
        assertThat(inicioNode.isNull()).isFalse();
        Instant inicio = Instant.parse(inicioNode.asString());
        JsonNode conclusao = campo(mover(usuario, atividade, "FEITO", null), "concluidaEm");
        assertThat(conclusao.isNull()).isFalse();
        relogio.avancar(Duration.ofHours(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        MvcTestResult reaberta = mover(usuario, atividade, "FAZENDO", null);
        long direta = criar(usuario, "direta");
        MvcTestResult feitaDireta = mover(usuario, direta, "FEITO", null);

        assertThat(reaberta).hasStatus(200).bodyJson().extractingPath("concluidaEm").isNull();
        assertThat(Instant.parse(campo(reaberta, "iniciadaEm").asString())).isEqualTo(inicio);
        assertThat(feitaDireta).bodyJson().extractingPath("iniciadaEm").isNull();
    }

    @Test
    void reordenarDentroDeFeitoMantemConclusao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "a");
        String concluida = campo(mover(usuario, atividade, "FEITO", null), "concluidaEm").asString();

        assertThat(campo(mover(usuario, atividade, "FEITO", null), "concluidaEm").asString()).isEqualTo(concluida);
    }

    @Test
    void reordenaAntesDeReferenciaENoFim() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = criar(usuario, "a");
        long b = criar(usuario, "b");
        long c = criar(usuario, "c");
        mover(usuario, c, "A_FAZER", a);

        assertThat(titulos(quadro(usuario, pessoal(usuario)))).containsExactly("c", "a", "b");
        mover(usuario, a, "A_FAZER", null);
        assertThat(titulos(quadro(usuario, pessoal(usuario)))).containsExactly("c", "b", "a");
    }

    @Test
    void moveParaOutraColunaAntesDeCartao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long referencia = criar(usuario, "referencia");
        mover(usuario, referencia, "FAZENDO", null);
        long movida = criar(usuario, "movida");

        assertThat(mover(usuario, movida, "FAZENDO", referencia)).hasStatus(200)
                .bodyJson().extractingPath("coluna").isEqualTo("FAZENDO");
        assertThat(titulosDaColuna(quadro(usuario, pessoal(usuario)), "FAZENDO")).containsExactly("movida", "referencia");
    }

    @Test
    void referenciaEmOutraColunaNaoMudaQuadro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = criar(usuario, "a");
        long b = criar(usuario, "b");
        mover(usuario, b, "FAZENDO", null);

        assertThat(mover(usuario, a, "A_FAZER", b)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("QUADRO_DESATUALIZADO");
        assertThat(titulos(quadro(usuario, pessoal(usuario)))).containsExactly("a", "b");
    }

    @Test
    void referenciaInexistenteInformaCampoAntesDe() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = criar(usuario, "a");

        assertThat(mover(usuario, a, "A_FAZER", 999_999L)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("REFERENCIA_INVALIDA");
        assertThat(mover(usuario, a, "A_FAZER", 999_999L)).bodyJson().extractingPath("campo").isEqualTo("antesDe");
    }

    @Test
    void referenciaIgualAoProprioIdNaoAlteraPosicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = criar(usuario, "a");
        long antes = posicao(a);

        assertThat(mover(usuario, a, "A_FAZER", a)).hasStatus(200);
        assertThat(posicao(a)).isEqualTo(antes);
    }

    @Test
    void renumeraQuandoIntervaloSeEsgota() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long a = criar(usuario, "a");
        long b = criar(usuario, "b");
        List<Long> inseridas = new ArrayList<>();
        for (int indice = 1; indice <= 25; indice++) inseridas.add(criar(usuario, "x" + indice));
        for (long id : inseridas) assertThat(mover(usuario, id, "A_FAZER", b)).hasStatus(200);

        List<String> esperadas = new ArrayList<>(List.of("a"));
        for (int indice = 1; indice <= 25; indice++) esperadas.add("x" + indice);
        esperadas.add("b");
        assertThat(titulos(quadro(usuario, pessoal(usuario)))).containsExactlyElementsOf(esperadas);
        Integer distintas = jdbc.queryForObject("select count(distinct posicao) from atividades where coluna = 'A_FAZER'", Integer.class);
        Integer total = jdbc.queryForObject("select count(*) from atividades where coluna = 'A_FAZER'", Integer.class);
        assertThat(distintas).isEqualTo(total);
        assertThat(posicao(a)).isNotEqualTo(posicao(b));
    }

    @Test
    void feitoSaiDoQuadroNoTrigesimoPrimeiroDiaMasPermaneceConsultavel() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "antiga");
        mover(usuario, atividade, "FEITO", null);
        relogio.avancar(Duration.ofDays(30));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(titulos(quadro(usuario, pessoal(usuario)))).contains("antiga");
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);
        assertThat(titulos(quadro(usuario, pessoal(usuario)))).doesNotContain("antiga");
        assertThat(api.get(usuario, "/api/atividades/{id}", atividade)).hasStatus(200).bodyJson().extractingPath("coluna").isEqualTo("FEITO");
        assertThat(mover(usuario, atividade, "FAZENDO", null)).hasStatus(200).bodyJson().extractingPath("concluidaEm").isNull();
        assertThat(titulos(quadro(usuario, pessoal(usuario)))).contains("antiga");
    }

    @Test
    void trocaDeEspacoPreservaColunaEInicio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "mover espaco");
        MvcTestResult fazendo = mover(usuario, atividade, "FAZENDO", null);
        String inicio = campo(fazendo, "iniciadaEm").asString();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);

        assertThat(trocarEspaco(usuario, atividade, trabalho)).hasStatus(200).bodyJson().extractingPath("coluna").isEqualTo("FAZENDO");
        assertThat(trocarEspaco(usuario, atividade, trabalho)).bodyJson().extractingPath("iniciadaEm").isEqualTo(inicio);
        assertThat(titulos(quadro(usuario, pessoal))).doesNotContain("mover espaco");
        assertThat(titulos(quadro(usuario, trabalho))).contains("mover espaco");
    }

    @Test
    void trocarParaMesmoEspacoNaoAtualizaInstante() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = criar(usuario, "igual");
        String atualizado = campo(api.get(usuario, "/api/atividades/{id}", atividade), "atualizadoEm").asString();

        assertThat(trocarEspaco(usuario, atividade, pessoal(usuario))).hasStatus(200)
                .bodyJson().extractingPath("atualizadoEm").isEqualTo(atualizado);
    }

    @Test
    void trocarParaEspacoComQuinhentasAbertasERecusado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long atividade = criar(usuario, "origem");
        jdbc.batchUpdate("insert into atividades (espaco_id, criado_por, titulo, titulo_busca, prioridade, coluna, posicao, criado_em, atualizado_em) values (?, ?, ?, ?, 'MEDIA', 'A_FAZER', ?, now(), now())",
                java.util.stream.IntStream.range(0, 500).mapToObj(i -> new Object[]{trabalho, usuario.id(), "t" + i, "t" + i, (long) i}).toList());

        assertThat(trocarEspaco(usuario, atividade, trabalho)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_ATIVIDADES");
        assertThat(api.json(api.get(usuario, "/api/atividades/{id}", atividade)).get("espacoId").asLong()).isEqualTo(pessoal);
    }

    @Test
    void escritasConcorrentesGeramPosicoesDistintas() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long primeiro = criar(usuario, "primeiro");
        long segundo = criar(usuario, "segundo");
        CountDownLatch prontas = new CountDownLatch(2);
        CountDownLatch iniciar = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> a = executor.submit(() -> moverConcorrente(usuario, primeiro, prontas, iniciar));
            Future<Integer> b = executor.submit(() -> moverConcorrente(usuario, segundo, prontas, iniciar));
            prontas.await();
            iniciar.countDown();

            assertThat(List.of(a.get(), b.get())).containsOnly(200);
            assertThat(posicao(primeiro)).isNotEqualTo(posicao(segundo));
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void ordemGlobalEntreEspacosUsaVizinhoEFinalDoConjunto() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long p1 = criar(usuario, pessoal, "p1");
        long t1 = criar(usuario, trabalho, "t1");
        long t2 = criar(usuario, trabalho, "t2");
        long p2 = criar(usuario, pessoal, "p2");
        long p3 = criar(usuario, pessoal, "p3");
        long intervalo = Posicoes.INTERVALO;

        assertThat(List.of(posicao(p1), posicao(t1), posicao(t2), posicao(p2), posicao(p3)))
                .containsExactly(intervalo, 2 * intervalo, 3 * intervalo, 4 * intervalo, 5 * intervalo);
        assertThat(titulos(quadro(usuario, pessoal, trabalho))).containsExactly("p1", "t1", "t2", "p2", "p3");
        mover(usuario, p3, "A_FAZER", p2);
        assertThat(titulos(quadro(usuario, pessoal))).containsExactly("p1", "p3", "p2");
        assertThat(titulos(quadro(usuario, pessoal, trabalho))).containsExactly("p1", "t1", "t2", "p3", "p2");
        mover(usuario, t1, "A_FAZER", null);
        assertThat(titulos(quadro(usuario, pessoal, trabalho))).containsExactly("p1", "t2", "p3", "p2", "t1");
    }

    private int moverConcorrente(UsuarioDeTeste usuario, long id, CountDownLatch prontas, CountDownLatch iniciar) throws Exception {
        prontas.countDown();
        iniciar.await();
        return mover(usuario, id, "FAZENDO", null).getResponse().getStatus();
    }
    private long criar(UsuarioDeTeste usuario, String titulo) { return criar(usuario, pessoal(usuario), titulo); }
    private long criar(UsuarioDeTeste usuario, long espaco, String titulo) {
        return api.idCriado(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\"}"));
    }
    private MvcTestResult mover(UsuarioDeTeste usuario, long id, String coluna, Long antesDe) {
        return api.post(usuario, "/api/atividades/{id}/mover", "{\"coluna\":\"" + coluna + "\",\"antesDe\":" + (antesDe == null ? "null" : antesDe) + "}", id);
    }
    private MvcTestResult trocarEspaco(UsuarioDeTeste usuario, long id, long espaco) { return api.put(usuario, "/api/atividades/{id}/espaco", "{\"espacoId\":" + espaco + "}", id); }
    private MvcTestResult quadro(UsuarioDeTeste usuario, long... espacos) {
        StringBuilder uri = new StringBuilder("/api/atividades?");
        for (long espaco : espacos) uri.append("espacos=").append(espaco).append('&');
        return api.get(usuario, uri.toString());
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private long posicao(long atividade) { return jdbc.queryForObject("select posicao from atividades where id = ?", Long.class, atividade); }
    private JsonNode campo(MvcTestResult resposta, String campo) { return api.json(resposta).get(campo); }
    private List<String> titulos(MvcTestResult resposta) { return titulosDaColuna(resposta, null); }
    private List<String> titulosDaColuna(MvcTestResult resposta, String coluna) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode atividade : api.json(resposta)) if (coluna == null || coluna.equals(atividade.get("coluna").asString())) titulos.add(atividade.get("titulo").asString());
        return titulos;
    }
}
