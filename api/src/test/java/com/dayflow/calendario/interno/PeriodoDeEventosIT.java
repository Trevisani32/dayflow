package com.dayflow.calendario.interno;

import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class PeriodoDeEventosIT extends IntegracaoBase {

    @Test
    void espacosAusenteDaErroDeCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/eventos?de=2030-01-01&ate=2030-01-02"), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void espacosVazioDaErroDeCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/eventos?espacos=&de=2030-01-01&ate=2030-01-02"), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void deAusenteDaErroDeCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/eventos?espacos=" + pessoal(usuario) + "&ate=2030-01-02"), "de", "Escolha o começo do período.");
    }

    @Test
    void ateAusenteDaErroDeCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.get(usuario, "/api/eventos?espacos=" + pessoal(usuario) + "&de=2030-01-01"), "ate", "Escolha o fim do período.");
    }

    @Test
    void fimAntesDoComecoDaErroNoCampoAte() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(periodo(usuario, pessoal(usuario), "2030-01-10", "2030-01-09"), "ate", "O fim do período não pode ser antes do começo.");
    }

    @Test
    void periodoComQuarentaETresDiasERecusado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(periodo(usuario, pessoal(usuario), "2030-03-01", "2030-04-12"), "ate", "Escolha um período de até 42 dias.");
    }

    @Test
    void periodoComQuarentaEDoisDiasEPermitido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(periodo(usuario, pessoal(usuario), "2030-03-01", "2030-04-11")).hasStatus(200);
    }

    @Test
    void dataMalformadaNoParametroDaErroGenerico() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(api.get(usuario, "/api/eventos?espacos=" + pessoal(usuario) + "&de=2030-13-01&ate=2030-01-02"))
                .hasStatus(400).bodyJson().extractingPath("detail").isEqualTo("A requisição não pôde ser processada.");
    }

    @Test
    void dataForaDosLimitesDaErroNoCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(periodo(usuario, pessoal(usuario), "1999-12-31", "2000-01-01"), "de", "Escolha uma data entre 2000 e 2100.");
    }

    @Test
    void eventoUnicoSoVoltaDentroDasBordasInclusivas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "antes", "2030-01-09", null, null);
        criar(usuario, espaco, "inicio", "2030-01-10", null, null);
        criar(usuario, espaco, "dentro", "2030-01-11", null, null);
        criar(usuario, espaco, "fim", "2030-01-12", null, null);
        criar(usuario, espaco, "depois", "2030-01-13", null, null);

        assertThat(titulos(periodo(usuario, espaco, "2030-01-10", "2030-01-12")))
                .containsExactly("inicio", "dentro", "fim");
    }

    @Test
    void periodoOrdenaPorDataHoraENoEmpatePorId() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long depois = criar(usuario, espaco, "depois", "2030-01-11", null, null);
        long novePrimeiro = criar(usuario, espaco, "nove primeiro", "2030-01-10", "09:00", null);
        long diaInteiro = criar(usuario, espaco, "dia inteiro", "2030-01-10", null, null);
        long oito = criar(usuario, espaco, "oito", "2030-01-10", "08:00", null);
        long noveSegundo = criar(usuario, espaco, "nove segundo", "2030-01-10", "09:00", null);

        List<JsonNode> itens = itens(periodo(usuario, espaco, "2030-01-10", "2030-01-11"));
        assertThat(itens).extracting(item -> item.get("eventoId").asLong())
                .containsExactly(diaInteiro, oito, novePrimeiro, noveSegundo, depois);
    }

    @Test
    void mensalNoDiaTrintaEUmaApareceNoUltimoDiaDoMesCurto() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long evento = criar(usuario, espaco, "mensal", "2030-01-31", null, "MENSAL");

        JsonNode fevereiro = api.json(periodo(usuario, espaco, "2030-02-01", "2030-02-28")).get(0);
        JsonNode abril = api.json(periodo(usuario, espaco, "2030-04-01", "2030-04-30")).get(0);
        assertThat(fevereiro.get("eventoId").asLong()).isEqualTo(evento);
        assertThat(fevereiro.get("data").asString()).isEqualTo("2030-02-28");
        assertThat(fevereiro.get("repeticao").asString()).isEqualTo("MENSAL");
        assertThat(abril.get("data").asString()).isEqualTo("2030-04-30");
    }

    @Test
    void anualNoVinteENoveDeFevereiroApareceNoVinteEOitoNoAnoComum() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "anual", "2028-02-29", null, "ANUAL");

        assertThat(api.json(periodo(usuario, espaco, "2029-02-01", "2029-03-01")).get(0).get("data").asString())
                .isEqualTo("2029-02-28");
    }

    @Test
    void semanalCalculaDiretoNoMeioDoAno() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "semanal", "2030-01-01", null, "SEMANAL");

        assertThat(datas(periodo(usuario, espaco, "2030-06-01", "2030-06-30")))
                .containsExactly("2030-06-04", "2030-06-11", "2030-06-18", "2030-06-25");
    }

    @Test
    void fimDaSerieDiariaEInclusivo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long evento = criar(usuario, espaco, "diario", "2030-03-01", null, "DIARIA");
        jdbc.update("update eventos set repete_ate = date '2030-03-05' where id = ?", evento);

        List<JsonNode> ocorrencias = itens(periodo(usuario, espaco, "2030-03-01", "2030-03-31"));
        assertThat(ocorrencias).hasSize(5);
        assertThat(ocorrencias.getLast().get("data").asString()).isEqualTo("2030-03-05");
    }

    @Test
    void seriesForaDoPeriodoNaoVoltam() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "futura", "2030-02-01", null, "DIARIA");
        long encerrada = criar(usuario, espaco, "encerrada", "2030-01-01", null, "DIARIA");
        jdbc.update("update eventos set repete_ate = date '2030-01-05' where id = ?", encerrada);

        assertThat(api.json(periodo(usuario, espaco, "2030-01-10", "2030-01-20"))).isEmpty();
    }

    @Test
    void filtroTrazApenasOsEspacosPedidos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        criar(usuario, pessoal, "pessoal", "2030-01-10", null, null);
        criar(usuario, trabalho, "trabalho", "2030-01-10", null, null);

        assertThat(titulos(periodo(usuario, pessoal, "2030-01-01", "2030-01-31"))).containsExactly("pessoal");
        assertThat(titulos(api.get(usuario, "/api/eventos?espacos=" + pessoal + "&espacos=" + trabalho
                + "&de=2030-01-01&ate=2030-01-31"))).containsExactly("pessoal", "trabalho");
    }

    @Test
    void maisDeTresMilOcorrenciasDaErroDePeriodoCheio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirSeriesDiarias(espaco, usuario.id(), 72);

        assertThat(periodo(usuario, espaco, "2030-03-01", "2030-04-11"))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PERIODO_CHEIO");
    }

    @Test
    void tetoExatoDeTresMilOcorrenciasEPermitido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirSeriesDiarias(espaco, usuario.id(), 71);
        inserirEventosUnicos(espaco, usuario.id(), 18);

        assertThat(periodo(usuario, espaco, "2030-03-01", "2030-04-11")).hasStatus(200);
        assertThat(api.json(periodo(usuario, espaco, "2030-03-01", "2030-04-11")).size()).isEqualTo(3000);

        criar(usuario, espaco, "extra", "2030-03-01", null, null);

        assertThat(periodo(usuario, espaco, "2030-03-01", "2030-04-11"))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PERIODO_CHEIO");
        assertThat(periodo(usuario, espaco, "2030-03-01", "2030-04-11")).bodyJson().extractingPath("detail")
                .isEqualTo("Este período tem eventos demais para mostrar. Escolha menos espaços.");
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String titulo, String data, String inicio, String repeticao) {
        String corpo = "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"data\":\"" + data + "\""
                + (inicio == null ? "" : ",\"inicio\":\"" + inicio + "\"")
                + (repeticao == null ? "" : ",\"repeticao\":\"" + repeticao + "\"") + "}";
        return api.idCriado(api.post(usuario, "/api/eventos", corpo));
    }
    private void inserirSeriesDiarias(long espaco, long usuario, int quantidade) {
        jdbc.update("insert into eventos (espaco_id, criado_por, titulo, titulo_busca, data, repeticao, criado_em, atualizado_em) "
                        + "select ?, ?, 's' || g, 's' || g, date '2030-01-01', 'DIARIA', now(), now() from generate_series(1, ?) g",
                espaco, usuario, quantidade);
    }
    private void inserirEventosUnicos(long espaco, long usuario, int quantidade) {
        jdbc.update("insert into eventos (espaco_id, criado_por, titulo, titulo_busca, data, criado_em, atualizado_em) "
                        + "select ?, ?, 'u' || g, 'u' || g, date '2030-03-01', now(), now() from generate_series(1, ?) g",
                espaco, usuario, quantidade);
    }
    private MvcTestResult periodo(UsuarioDeTeste usuario, long espaco, String de, String ate) {
        return api.get(usuario, "/api/eventos?espacos={espaco}&de={de}&ate={ate}", espaco, de, ate);
    }
    private List<JsonNode> itens(MvcTestResult resposta) { return api.json(resposta).valueStream().toList(); }
    private List<String> titulos(MvcTestResult resposta) { return itens(resposta).stream().map(item -> item.get("titulo").asString()).toList(); }
    private List<String> datas(MvcTestResult resposta) { return itens(resposta).stream().map(item -> item.get("data").asString()).toList(); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
}
