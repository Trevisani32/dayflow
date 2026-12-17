package com.dayflow.tempo.interno;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.sql.Timestamp;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegistrosDeTempoIT extends IntegracaoBase {

    @Test
    void criaRegistroManualSemAtividadeComTodosOsCampos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        MvcTestResult resposta = api.post(usuario, "/api/tempo/registros", registro(60, "2026-12-15", espaco, null));

        assertThat(resposta).hasStatus(201);
        JsonNode corpo = api.json(resposta);
        assertThat(corpo.get("espacoId").asLong()).isEqualTo(espaco);
        assertThat(corpo.get("atividadeId").isNull()).isTrue();
        assertThat(corpo.get("origem").asString()).isEqualTo("MANUAL");
        assertThat(corpo.get("dia").asString()).isEqualTo("2026-12-15");
        assertThat(corpo.get("minutos").asInt()).isEqualTo(60);
        assertThat(corpo.get("inicio").isNull()).isTrue();
        assertThat(corpo.get("fim").isNull()).isTrue();
        assertThat(jdbc.queryForObject("select origem from registros_de_tempo where id = ?", String.class, corpo.get("id").asLong()))
                .isEqualTo("MANUAL");
    }

    @Test
    void atividadeDefineEspacoETituloDoRegistro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long atividade = atividade(usuario, trabalho(usuario), "Preparar proposta");
        long pessoal = pessoal(usuario);

        JsonNode resposta = api.json(api.post(usuario, "/api/tempo/registros", registro(30, "2026-12-15", pessoal, atividade)));

        assertThat(resposta.get("espacoId").asLong()).isEqualTo(trabalho(usuario));
        assertThat(resposta.get("atividadeTitulo").asString()).isEqualTo("Preparar proposta");
    }

    @Test
    void minutosNuloOuZeroSaoRecusados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(null, "2026-12-15", espaco, null)), "minutos", "Informe as horas ou os minutos.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(0, "2026-12-15", espaco, null)), "minutos", "Informe as horas ou os minutos.");
    }

    @Test
    void minutosAcimaDoLimiteSaoRecusados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(1441, "2026-12-15", pessoal(usuario), null)), "minutos", "No máximo 24 horas por registro.");
    }

    @Test
    void minutosNosDoisLimitesSaoAceitos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        assertThat(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null))).hasStatus(201);
        assertThat(api.post(usuario, "/api/tempo/registros", registro(1440, "2026-12-15", espaco, null))).hasStatus(201);
    }

    @Test
    void diaAusenteEAntigoSaoRecusados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(1, null, espaco, null)), "dia", "Escolha o dia.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(1, "1999-12-31", espaco, null)), "dia", "Escolha uma data entre 2000 e 2100.");
    }

    @Test
    void diaFuturoUsaHojeDeSaoPaulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        usuario = moverRelogio(() -> relogio.fixar(Instant.parse("2026-12-16T01:30:00Z")), usuario);
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-16", espaco, null)), "dia", "O dia não pode ser no futuro.");
        assertThat(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null))).hasStatus(201);
    }

    @Test
    void semEspacoESemAtividadeERecusado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", null, null)), "espacoId", "Escolha um espaço.");
    }

    @Test
    void espacoAlheioDaCodigoEPropriedadeCorretos() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(b, "/api/tempo/registros", registro(1, "2026-12-15", pessoal(a), null));
        assertCodigoECampo(resposta, "ESPACO_INVALIDO", "espacoId");
    }

    @Test
    void trabalhoArquivadoDiretoERecusado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);
        assertCodigoECampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", trabalho, null)), "ESPACO_ARQUIVADO", "espacoId");
    }

    @Test
    void atividadeDeTrabalhoArquivadoERecusadaNoCampoDaAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long atividade = atividade(usuario, trabalho, "Arquivada");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);
        assertCodigoECampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", null, atividade)), "ESPACO_ARQUIVADO", "atividadeId");
    }

    @Test
    void limiteDeCinquentaManuaisEPorEspacoEDia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        for (int i = 0; i < 50; i++) {
            assertThat(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", pessoal, null))).hasStatus(201);
        }
        assertCodigoECampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", pessoal, null)), "LIMITE_DE_REGISTROS", "dia");
        assertThat(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", trabalho(usuario), null))).hasStatus(201);
    }

    @Test
    void registroDeCronometroNaoEntraNoLimiteManual() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        for (int i = 0; i < 49; i++) api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null));
        jdbc.update("insert into registros_de_tempo (espaco_id, criado_por, origem, dia, minutos, inicio, fim, criado_em, atualizado_em) values (?, ?, 'CRONOMETRO', date '2026-12-15', 1, now() - interval '1 minute', now(), now(), now())", espaco, usuario.id());
        assertThat(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null))).hasStatus(201);
    }

    @Test
    void listaRespeitaBordasInclusivasEOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long antigo = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-14", espaco, null)));
        long primeiro = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null)));
        long segundo = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", espaco, null)));
        id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-16", espaco, null)));
        JsonNode itens = api.json(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-12-14&ate=2026-12-15", espaco));
        assertThat(itens.valueStream().toList()).extracting(item -> item.get("id").asLong()).containsExactly(segundo, primeiro, antigo);
    }

    @Test
    void filtrosDoPeriodoCobremR1AR5() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?de=2026-01-01&ate=2026-01-02"), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&ate=2026-01-02", espaco), "de", "Escolha o começo do período.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-01-01", espaco), "ate", "Escolha o fim do período.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&de=1999-12-31&ate=2000-01-01", espaco), "de", "Escolha uma data entre 2000 e 2100.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2101-01-01&ate=2101-01-01", espaco), "de", "Escolha uma data entre 2000 e 2100.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-01-02&ate=2026-01-01", espaco), "ate", "O fim do período não pode ser antes do começo.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-01-01&ate=2026-03-26", espaco), "ate", "Escolha um período de até 84 dias.");
        assertThat(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-01-01&ate=2026-03-25", espaco)).hasStatus(200);
    }

    @Test
    void tempoDaAtividadeTrazSomenteRegistrosDelaEmOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long a = atividade(usuario, espaco, "A");
        long b = atividade(usuario, espaco, "B");
        id(api.post(usuario, "/api/tempo/registros", registro(10, "2026-12-14", null, a)));
        long recente = id(api.post(usuario, "/api/tempo/registros", registro(20, "2026-12-15", null, a)));
        api.post(usuario, "/api/tempo/registros", registro(30, "2026-12-15", null, b));
        JsonNode resposta = api.json(api.get(usuario, "/api/tempo/registros/da-atividade/{id}", a));
        assertThat(resposta.get("minutos").asLong()).isEqualTo(30);
        assertThat(resposta.get("registros")).extracting(item -> item.get("id").asLong()).containsExactly(recente, recente - 1);
        assertThat(resposta.get("registros").get(0).get("atividadeTitulo").asString()).isEqualTo("A");
    }

    @Test
    void editaManualMudandoDiaMinutosEEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(api.post(usuario, "/api/tempo/registros", registro(10, "2026-12-14", pessoal(usuario), null)));
        Instant antes = jdbc.queryForObject("select atualizado_em from registros_de_tempo where id = ?", Instant.class, id);
        usuario = moverRelogio(() -> relogio.avancar(Duration.ofMinutes(1)), usuario);
        JsonNode resposta = api.json(api.put(usuario, "/api/tempo/registros/{id}", registro(20, "2026-12-15", trabalho(usuario), null), id));
        assertThat(resposta.get("minutos").asInt()).isEqualTo(20);
        assertThat(resposta.get("dia").asString()).isEqualTo("2026-12-15");
        assertThat(resposta.get("espacoId").asLong()).isEqualTo(trabalho(usuario));
        assertThat(jdbc.queryForObject("select atualizado_em from registros_de_tempo where id = ?", Instant.class, id)).isAfter(antes);
    }

    @Test
    void editarManualRejeitaDiaFuturoEOAnoAntesDeDoisMil() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        usuario = moverRelogio(() -> relogio.fixar(Instant.parse("2026-12-16T01:30:00Z")), usuario);
        long espaco = pessoal(usuario);
        long id = id(api.post(usuario, "/api/tempo/registros", registro(10, "2026-12-15", espaco, null)));

        ApiDeTeste.assertCampo(api.put(usuario, "/api/tempo/registros/{id}", registro(10, "2026-12-16", espaco, null), id), "dia", "O dia não pode ser no futuro.");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/tempo/registros/{id}", registro(10, "1999-12-31", espaco, null), id), "dia", "Escolha uma data entre 2000 e 2100.");
    }

    @Test
    void bancoImpedeDoisCronometrosDaMesmaPessoaEIntervalosOuMinutosInvalidos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        Instant inicio = Instant.parse("2026-12-15T12:00:00Z");
        String cronometro = "insert into cronometros (criado_por, espaco_id, iniciado_em, criado_em) values (?, ?, ?, ?)";
        jdbc.update(cronometro, usuario.id(), espaco, Timestamp.from(inicio), Timestamp.from(inicio));
        assertThatThrownBy(() -> jdbc.update(cronometro, usuario.id(), espaco, Timestamp.from(inicio), Timestamp.from(inicio)))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_cronometros_criado_por");

        String registro = "insert into registros_de_tempo (espaco_id, criado_por, origem, dia, minutos, inicio, fim, criado_em, atualizado_em) values (?, ?, 'CRONOMETRO', ?, ?, ?, ?, ?, ?)";
        assertThatThrownBy(() -> jdbc.update(registro, espaco, usuario.id(), LocalDate.of(2026, 12, 15), 1,
                Timestamp.from(inicio), Timestamp.from(inicio), Timestamp.from(inicio), Timestamp.from(inicio)))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_registros_de_tempo_intervalo");
        assertThatThrownBy(() -> jdbc.update(registro, espaco, usuario.id(), LocalDate.of(2026, 12, 15), 0,
                Timestamp.from(inicio), Timestamp.from(inicio.plusSeconds(60)), Timestamp.from(inicio), Timestamp.from(inicio)))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("registros_de_tempo_minutos_check");
    }

    @Test
    void periodoComMaisDeCincoMilRegistrosERecusado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        jdbc.update("insert into registros_de_tempo (espaco_id, criado_por, origem, dia, minutos, criado_em, atualizado_em) select ?, ?, 'MANUAL', date '2026-12-15', 1, now(), now() from generate_series(1, 5001)", espaco, usuario.id());

        assertThat(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-12-15&ate=2026-12-15", espaco))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PERIODO_CHEIO");
    }

    @Test
    void editarTrocandoAtividadeMoveParaEspacoDela() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(api.post(usuario, "/api/tempo/registros", registro(10, "2026-12-14", pessoal(usuario), null)));
        long atividade = atividade(usuario, trabalho(usuario), "No trabalho");
        JsonNode resposta = api.json(api.put(usuario, "/api/tempo/registros/{id}", registro(20, "2026-12-15", pessoal(usuario), atividade), id));
        assertThat(resposta.get("espacoId").asLong()).isEqualTo(trabalho(usuario));
        assertThat(resposta.get("atividadeId").asLong()).isEqualTo(atividade);
    }

    @Test
    void editarCronometroIgnoraDiaEAjustaFim() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        Instant inicio = Instant.parse("2026-12-15T12:00:00Z");
        long id = inserirCronometro(espaco, usuario.id(), inicio, 10);
        usuario = moverRelogio(() -> relogio.fixar(inicio.plus(Duration.ofMinutes(30))), usuario);
        JsonNode resposta = api.json(api.put(usuario, "/api/tempo/registros/{id}", registro(20, "2026-01-01", espaco, null), id));
        assertThat(resposta.get("dia").asString()).isEqualTo("2026-12-15");
        assertThat(Instant.parse(resposta.get("fim").asString())).isEqualTo(inicio.plus(Duration.ofMinutes(20)));
    }

    @Test
    void editarCronometroNaoPassaDoTempoDecorrido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        Instant inicio = Instant.parse("2026-12-15T12:00:00Z");
        long id = inserirCronometro(espaco, usuario.id(), inicio, 1);
        usuario = moverRelogio(() -> relogio.fixar(inicio.plusSeconds(60)), usuario);
        ApiDeTeste.assertCampo(api.put(usuario, "/api/tempo/registros/{id}", registro(2, "2026-12-15", espaco, null), id), "minutos", "Não pode passar do tempo em que o cronômetro ficou ligado.");
    }

    @Test
    void registroDeArquivadoNaoPodeSerEditadoNemExcluido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        long id = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", trabalho, null)));
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);
        assertCodigoECampo(api.put(usuario, "/api/tempo/registros/{id}", registro(2, "2026-12-15", pessoal(usuario), null), id), "ESPACO_ARQUIVADO", "espacoId");
        assertCodigoECampo(api.delete(usuario, "/api/tempo/registros/{id}", id), "ESPACO_ARQUIVADO", "espacoId");
    }

    @Test
    void excluirRemoveLinhaDoBanco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", pessoal(usuario), null)));
        assertThat(api.delete(usuario, "/api/tempo/registros/{id}", id)).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where id = ?", Long.class, id)).isZero();
    }

    @Test
    void registroInexistenteNaoPodeSerEditadoNemExcluido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        assertThat(api.put(usuario, "/api/tempo/registros/{id}", registro(1, "2026-12-15", espaco, null), 999_999L)).hasStatus(404);
        assertThat(api.delete(usuario, "/api/tempo/registros/{id}", 999_999L)).hasStatus(404);
    }

    @Test
    void filtroDeEspacoAlheioRetornaQuatrocentosEQuatro() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(api.get(b, "/api/tempo/registros?espacos={id}&de=2026-12-15&ate=2026-12-15", pessoal(a))).hasStatus(404);
    }

    @Test
    void atividadeInexistenteNoCorpoRetornaRegraDeNegocio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertCodigoECampo(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", null, 999_999L)), "ATIVIDADE_INVALIDA", "atividadeId");
    }

    @Test
    void listagemNaoTrazRegistrosForaDosEspacosPedidos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long idPessoal = id(api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", pessoal, null)));
        api.post(usuario, "/api/tempo/registros", registro(1, "2026-12-15", trabalho, null));
        JsonNode resposta = api.json(api.get(usuario, "/api/tempo/registros?espacos={id}&de=2026-12-15&ate=2026-12-15", pessoal));
        assertThat(resposta.valueStream().toList()).extracting(item -> item.get("id").asLong()).containsExactly(idPessoal);
    }

    private UsuarioDeTeste moverRelogio(Runnable mudanca, UsuarioDeTeste usuario) {
        mudanca.run();
        return usuariosDeTeste.renovarToken(usuario);
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private long atividade(UsuarioDeTeste usuario, long espaco, String titulo) { return id(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\"}")); }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    private String registro(Integer minutos, String dia, Long espaco, Long atividade) { return "{\"minutos\":" + json(minutos) + ",\"dia\":" + json(dia) + ",\"espacoId\":" + json(espaco) + ",\"atividadeId\":" + json(atividade) + "}"; }
    private String json(Object valor) { return valor == null ? "null" : valor instanceof String texto ? "\"" + texto + "\"" : valor.toString(); }
    private void assertCodigoECampo(MvcTestResult resposta, String codigo, String campo) { assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo(codigo); assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo(campo); }
    private long inserirCronometro(long espaco, long usuario, Instant inicio, int minutos) { return jdbc.queryForObject("insert into registros_de_tempo (espaco_id, criado_por, origem, dia, minutos, inicio, fim, criado_em, atualizado_em) values (?, ?, 'CRONOMETRO', ?, ?, ?, ?, ?, ?) returning id", Long.class, espaco, usuario, LocalDate.of(2026, 12, 15), minutos, Timestamp.from(inicio), Timestamp.from(inicio.plusSeconds(minutos * 60L)), Timestamp.from(inicio), Timestamp.from(inicio)); }
}
