package com.dayflow.calendario.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.stream.Stream;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class EventosIT extends IntegracaoBase {

    @Test
    void criaComMinimoENormalizaTitulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        MvcTestResult resposta = criar(usuario, espaco, "{\"titulo\":\"  Reunião   de pauta \",\"data\":\"2030-01-10\"}");
        long id = api.idCriado(resposta);

        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/eventos/" + id);
        assertThat(resposta).bodyJson().extractingPath("titulo").isEqualTo("Reunião de pauta");
        assertThat(resposta).bodyJson().extractingPath("inicio").isNull();
        assertThat(resposta).bodyJson().extractingPath("fim").isNull();
        assertThat(resposta).bodyJson().extractingPath("local").isNull();
        assertThat(resposta).bodyJson().extractingPath("descricao").isNull();
        assertThat(resposta).bodyJson().extractingPath("repeticao").isNull();
        assertThat(resposta).bodyJson().extractingPath("repeteAte").isNull();
        assertThat(jdbc.queryForMap("select criado_por, titulo_busca from eventos where id = ?", id))
                .containsEntry("criado_por", usuario.id()).containsEntry("titulo_busca", "reuniao de pauta");
    }

    @Test
    void criaCompletoEObterDevolveTodosOsCampos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "{\"titulo\":\"Planejamento\",\"data\":\"2030-01-10\",\"inicio\":\"09:00\",\"fim\":\"10:30\",\"local\":\"  Sala   2 \",\"descricao\":\"Linha 1\\n  Linha 2  \",\"repeticao\":\"MENSAL\",\"repeteAte\":\"2030-12-31\"}"));

        MvcTestResult resposta = api.get(usuario, "/api/eventos/{id}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("inicio").isEqualTo("09:00");
        assertThat(resposta).bodyJson().extractingPath("fim").isEqualTo("10:30");
        assertThat(resposta).bodyJson().extractingPath("local").isEqualTo("Sala 2");
        assertThat(resposta).bodyJson().extractingPath("descricao").isEqualTo("Linha 1\n  Linha 2");
        assertThat(resposta).bodyJson().extractingPath("repeticao").isEqualTo("MENSAL");
        assertThat(resposta).bodyJson().extractingPath("repeteAte").isEqualTo("2030-12-31");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("pedidosInvalidos")
    void validaCadaCampoDoPedido(String caso, String corpo, String campo, String mensagem) {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(api.post(usuario, "/api/eventos", corpo), campo, mensagem);
    }

    @Test
    void repeticaoDesconhecidaRetornaErroDeJson() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        assertThat(criar(usuario, espaco, "{\"titulo\":\"Teste\",\"data\":\"2030-01-10\",\"repeticao\":\"QUINZENAL\"}"))
                .hasStatus(400).bodyJson().extractingPath("detail").isEqualTo("A requisição não pôde ser processada.");
    }

    @Test
    void localEDescricaoComApenasEspacosViramNulos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        MvcTestResult resposta = criar(usuario, pessoal(usuario),
                "{\"titulo\":\"Vazio\",\"data\":\"2030-01-10\",\"local\":\"   \",\"descricao\":\"   \"}");

        assertThat(resposta).hasStatus(201).bodyJson().extractingPath("local").isNull();
        assertThat(resposta).bodyJson().extractingPath("descricao").isNull();
    }

    @Test
    void editarTrocaCamposEMantemCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "{\"titulo\":\"Antes\",\"data\":\"2030-01-10\"}"));
        JsonNode original = api.json(api.get(usuario, "/api/eventos/{id}", id));
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + espaco + ",\"titulo\":\"Depois\",\"data\":\"2030-02-20\",\"inicio\":\"11:00\",\"fim\":\"12:00\",\"local\":\"Casa\",\"descricao\":\"texto\",\"repeticao\":\"ANUAL\",\"repeteAte\":\"2035-02-20\"}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("titulo").isEqualTo("Depois");
        assertThat(resposta).bodyJson().extractingPath("data").isEqualTo("2030-02-20");
        assertThat(resposta).bodyJson().extractingPath("inicio").isEqualTo("11:00");
        assertThat(resposta).bodyJson().extractingPath("fim").isEqualTo("12:00");
        assertThat(resposta).bodyJson().extractingPath("local").isEqualTo("Casa");
        assertThat(resposta).bodyJson().extractingPath("descricao").isEqualTo("texto");
        assertThat(resposta).bodyJson().extractingPath("repeticao").isEqualTo("ANUAL");
        assertThat(resposta).bodyJson().extractingPath("repeteAte").isEqualTo("2035-02-20");
        assertThat(Instant.parse(api.json(resposta).get("atualizadoEm").asString()))
                .isAfter(Instant.parse(original.get("atualizadoEm").asString()));
        assertThat(api.json(resposta).get("criadoEm").asString()).isEqualTo(original.get("criadoEm").asString());

        MvcTestResult obtido = api.get(usuario, "/api/eventos/{id}", id);
        assertThat(obtido).hasStatus(200).bodyJson().extractingPath("inicio").isEqualTo("11:00");
        assertThat(obtido).bodyJson().extractingPath("fim").isEqualTo("12:00");
        assertThat(obtido).bodyJson().extractingPath("local").isEqualTo("Casa");
        assertThat(obtido).bodyJson().extractingPath("descricao").isEqualTo("texto");
        assertThat(obtido).bodyJson().extractingPath("repeteAte").isEqualTo("2035-02-20");
    }

    @Test
    void editarParaNaoRepetirApagaFimDaRepeticao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco,
                "{\"titulo\":\"Série\",\"data\":\"2030-01-10\",\"repeticao\":\"SEMANAL\",\"repeteAte\":\"2030-12-31\"}"));

        MvcTestResult resposta = api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + espaco + ",\"titulo\":\"Série\",\"data\":\"2030-01-10\",\"inicio\":null,\"fim\":null,\"local\":null,\"descricao\":null,\"repeticao\":null,\"repeteAte\":null}", id);

        assertThat(resposta).hasStatus(200).bodyJson().extractingPath("repeticao").isNull();
        assertThat(api.get(usuario, "/api/eventos/{id}", id)).bodyJson().extractingPath("repeteAte").isNull();
    }

    @Test
    void editarTrocaEspacoEOEventoSoApareceNoDestino() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long id = id(criar(usuario, pessoal, "{\"titulo\":\"Mover\",\"data\":\"2030-01-10\"}"));

        MvcTestResult resposta = api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + trabalho + ",\"titulo\":\"Mover\",\"data\":\"2030-01-10\"}", id);

        assertThat(resposta).hasStatus(200);
        assertThat(api.json(resposta).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(api.json(periodo(usuario, pessoal, "2030-01-01", "2030-01-31")).size()).isZero();
        assertThat(api.json(periodo(usuario, trabalho, "2030-01-01", "2030-01-31")).size()).isEqualTo(1);
    }

    @Test
    void excluirRemoveEventoEDevolveNaoEncontradoDepois() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(criar(usuario, pessoal(usuario), "{\"titulo\":\"Apagar\",\"data\":\"2030-01-10\"}"));

        assertThat(api.delete(usuario, "/api/eventos/{id}", id)).hasStatus(204);
        assertThat(api.get(usuario, "/api/eventos/{id}", id)).hasStatus(404);
        assertThat(jdbc.queryForObject("select count(*) from eventos where id = ?", Integer.class, id)).isZero();
    }

    @Test
    void tetoPorEspacoValeParaCriarETrocarDeEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long eventoNoPessoal = id(criar(usuario, pessoal, "{\"titulo\":\"Pessoal\",\"data\":\"2030-01-10\"}"));
        jdbc.update("insert into eventos (espaco_id, criado_por, titulo, titulo_busca, data, criado_em, atualizado_em) "
                        + "select ?, ?, 'x' || g, 'x' || g, date '2030-01-01', now(), now() from generate_series(1, 999) g",
                pessoal, usuario.id());

        MvcTestResult limiteAoCriar = criar(usuario, pessoal, "{\"titulo\":\"Extra\",\"data\":\"2030-01-10\"}");
        assertThat(limiteAoCriar)
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_EVENTOS");
        assertThat(limiteAoCriar).bodyJson().extractingPath("detail")
                .isEqualTo("Esse espaço já tem 1000 eventos. Exclua alguns antes.");
        long eventoNoTrabalho = id(criar(usuario, trabalho, "{\"titulo\":\"Trabalho\",\"data\":\"2030-01-10\"}"));
        MvcTestResult limiteAoTrocar = api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + pessoal + ",\"titulo\":\"Trabalho\",\"data\":\"2030-01-10\"}", eventoNoTrabalho);
        assertThat(limiteAoTrocar)
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_EVENTOS");
        assertThat(limiteAoTrocar).bodyJson().extractingPath("detail")
                .isEqualTo("Esse espaço já tem 1000 eventos. Exclua alguns antes.");
        assertThat(api.json(api.get(usuario, "/api/eventos/{id}", eventoNoTrabalho)).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + pessoal + ",\"titulo\":\"Pessoal editado\",\"data\":\"2030-01-10\"}", eventoNoPessoal))
                .hasStatus(200);
    }

    @Test
    void respostaMantemHorasNoFormatoDeDuasCasas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        MvcTestResult resposta = criar(usuario, pessoal(usuario),
                "{\"titulo\":\"Hora\",\"data\":\"2030-01-10\",\"inicio\":\"09:05\",\"fim\":\"10:05\"}");

        assertThat(resposta).hasStatus(201).bodyJson().extractingPath("inicio").isEqualTo("09:05");
        assertThat(resposta).bodyJson().extractingPath("fim").isEqualTo("10:05");
    }

    @Test
    void dataAceitaOsLimitesInclusivosDoCalendario() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        assertThat(criar(usuario, espaco, "{\"titulo\":\"Limite inicial\",\"data\":\"2000-01-01\"}")).hasStatus(201);
        assertThat(criar(usuario, espaco, "{\"titulo\":\"Limite final\",\"data\":\"2100-12-31\"}")).hasStatus(201);
        ApiDeTeste.assertCampo(criar(usuario, espaco, "{\"titulo\":\"Antes do limite\",\"data\":\"1999-12-31\"}"),
                "data", "Escolha uma data entre 2000 e 2100.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "{\"titulo\":\"Depois do limite\",\"data\":\"2101-01-01\"}"),
                "data", "Escolha uma data entre 2000 e 2100.");
    }

    private static Stream<Arguments> pedidosInvalidos() {
        return Stream.of(
                Arguments.of("titulo vazio", "{\"espacoId\":1,\"titulo\":\"\",\"data\":\"2030-01-10\"}", "titulo", "Dê um título ao evento."),
                Arguments.of("titulo longo", "{\"espacoId\":1,\"titulo\":\"" + "x".repeat(121) + "\",\"data\":\"2030-01-10\"}", "titulo", "Use no máximo 120 caracteres."),
                Arguments.of("titulo nao separavel", "{\"espacoId\":1,\"titulo\":\"\u00a0\",\"data\":\"2030-01-10\"}", "titulo", "Dê um título ao evento."),
                Arguments.of("espaco ausente", "{\"titulo\":\"x\",\"data\":\"2030-01-10\"}", "espacoId", "Escolha o espaço."),
                Arguments.of("data ausente", "{\"espacoId\":1,\"titulo\":\"x\"}", "data", "Escolha a data."),
                Arguments.of("data antiga", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"1999-12-31\"}", "data", "Escolha uma data entre 2000 e 2100."),
                Arguments.of("inicio invalido", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"inicio\":\"25:00\"}", "inicio", "Use o formato HH:mm."),
                Arguments.of("fim sem inicio", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"fim\":\"10:00\"}", "fim", "Escolha o início antes do fim."),
                Arguments.of("fim igual", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"inicio\":\"10:00\",\"fim\":\"10:00\"}", "fim", "O fim precisa ser depois do início."),
                Arguments.of("fim antes", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"inicio\":\"10:00\",\"fim\":\"09:00\"}", "fim", "O fim precisa ser depois do início."),
                Arguments.of("local longo", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"local\":\"" + "x".repeat(121) + "\"}", "local", "Use no máximo 120 caracteres."),
                Arguments.of("descricao longa", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"descricao\":\"" + "x".repeat(2001) + "\"}", "descricao", "Use no máximo 2000 caracteres."),
                Arguments.of("fim sem repeticao", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"repeteAte\":\"2030-02-01\"}", "repeteAte", "Escolha a repetição antes do fim dela."),
                Arguments.of("fim anterior", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"repeticao\":\"DIARIA\",\"repeteAte\":\"2030-01-09\"}", "repeteAte", "O fim da repetição não pode ser antes da data do evento."),
                Arguments.of("fim fora do ano", "{\"espacoId\":1,\"titulo\":\"x\",\"data\":\"2030-01-10\",\"repeticao\":\"DIARIA\",\"repeteAte\":\"2101-01-01\"}", "repeteAte", "Escolha uma data entre 2000 e 2100."));
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String corpoSemEspaco) {
        String corpo = corpoSemEspaco.replaceFirst("\\{", "{\"espacoId\":" + espaco + ",");
        return api.post(usuario, "/api/eventos", corpo);
    }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    private MvcTestResult periodo(UsuarioDeTeste usuario, long espaco, String de, String ate) {
        return api.get(usuario, "/api/eventos?espacos={espaco}&de={de}&ate={ate}", espaco, de, ate);
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
}
