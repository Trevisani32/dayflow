package com.dayflow.metas.interno;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegistrosDaMetaIT extends MetasIntegracaoBase {

    @Autowired
    private MetaRepository metas;

    @Test
    void registrarRetroativoMantemOrdemEValorAtualDeHoje() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N", "vezes", "10", "3", null);
        LocalDate ontem = LocalDate.now(relogio).minusDays(1);

        MvcTestResult resposta = api.post(usuario, "/api/metas/{id}/registros", corpo(ontem, "2"), meta);

        assertThat(resposta).hasStatus(200);
        assertThat(json(resposta).get("registros")).extracting(registro -> registro.get("data").asString())
                .containsExactly(ontem.toString(), LocalDate.now(relogio).toString());
        assertThat(json(resposta).get("meta").get("valorAtual").decimalValue()).isEqualByComparingTo("3");
    }

    @Test
    void registroMaisAntigoNaoTrocaValorAtual() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N", "vezes", "10", "8", null);

        assertThat(json(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(3), "1"), meta))
                .get("meta").get("valorAtual").decimalValue()).isEqualByComparingTo("8");
    }

    @Test
    void mesmaDataSubstituiMantendoCriadoEm() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        long registro = registroId(usuario, meta, 0);
        var antes = jdbc.queryForMap("select criado_em, atualizado_em from meta_registros where id = ?", registro);
        relogio.avancar(Duration.ofMinutes(1));

        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "7"), meta)).hasStatus(200);
        var depois = jdbc.queryForMap("select criado_em, atualizado_em, valor from meta_registros where id = ?", registro);
        assertThat(jdbc.queryForObject("select count(*) from meta_registros where meta_id = ?", Integer.class, meta)).isEqualTo(1);
        assertThat(depois.get("criado_em")).isEqualTo(antes.get("criado_em"));
        assertThat((BigDecimal) depois.get("valor")).isEqualByComparingTo("7.00");
    }

    @Test
    void hojePassaEFuturoDaCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "2"), meta)).hasStatus(200);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).plusDays(1), "2"), meta), "data", "Escolha hoje ou uma data passada.");
    }

    @Test
    void usaODiaDeSaoPauloPertoDaMeiaNoite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ZoneId saoPaulo = ZoneId.of("America/Sao_Paulo");
        LocalDate hojeSp = LocalDate.now(relogio);
        Instant alvo = hojeSp.atTime(23, 30).atZone(saoPaulo).toInstant();
        Duration deslocamento = Duration.between(relogio.instant(), alvo);
        if (deslocamento.isNegative()) deslocamento = deslocamento.plusDays(1);
        relogio.avancar(deslocamento);
        usuario = usuariosDeTeste.renovarToken(usuario);
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        LocalDate sp = LocalDate.now(relogio);
        LocalDate utc = relogio.instant().atZone(ZoneId.of("UTC")).toLocalDate();

        assertThat(utc).isAfter(sp);
        try (MockedStatic<LocalDate> datas = Mockito.mockStatic(LocalDate.class, Mockito.CALLS_REAL_METHODS)) {
            datas.when(() -> LocalDate.now(java.time.ZoneOffset.UTC)).thenReturn(sp.plusDays(1));
            ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/registros", corpo(utc, "2"), meta), "data", "Escolha hoje ou uma data passada.");
            assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(sp, "2"), meta)).hasStatus(200);
        }
    }

    @Test
    void dataMinimaENulaSaoValidadas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.of(1999, 12, 31), "2"), meta), "data", "Escolha uma data a partir de 2000.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/registros", "{\"valor\":2}", meta), "data", "Escolha a data.");
    }

    @Test
    void validaValor() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas/{id}/registros", "{\"data\":\"" + LocalDate.now(relogio) + "\"}", meta), "valor", "Informe um número, por exemplo 3.");
        for (String valor : List.of("-0.01", "1000000000.01", "1.234")) assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), valor), meta)).hasStatus(400);
    }

    @Test
    void limitesDeValorSaoAceitos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "0"), meta)).hasStatus(200);
        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(1), "1000000000"), meta)).hasStatus(200);
    }

    @Test
    void limiteDeMilPermiteSubstituicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        jdbc.batchUpdate("insert into meta_registros (meta_id, data, valor, criado_em, atualizado_em) values (?, ?, 1, now(), now())",
                java.util.stream.IntStream.range(1, 1000).mapToObj(indice -> new Object[]{meta, LocalDate.now(relogio).minusDays(indice)}).toList());
        assertCodigo(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(1000), "2"), meta), "LIMITE_DE_REGISTROS");
        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "2"), meta)).hasStatus(200);
    }

    @Test
    void removerRecalculaEProtegeUltimo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N", "vezes", "10", "5", null);
        api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(1), "2"), meta);
        long antigo = registroId(usuario, meta, 0);
        assertThat(json(api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, antigo)).get("meta")
                .get("valorAtual").decimalValue()).isEqualByComparingTo("5");
        long unico = registroId(usuario, meta, 0);
        assertCodigo(api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, unico), "ULTIMO_REGISTRO");
        assertThat(api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, 999999L)).hasStatus(404);
    }

    @Test
    void operacoesDeRegistroEmEtapasELeituraVazia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaEtapas(usuario, pessoal(usuario), "E");
        assertCodigo(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "1"), meta), "MEDIDA_POR_ETAPAS");
        assertCodigo(api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, 1L), "MEDIDA_POR_ETAPAS");
        assertThat(json(api.get(usuario, "/api/metas/{id}/registros", meta))).isEmpty();
    }

    @Test
    void entidadeRecusaRegistroQuandoAMedidaEPorEtapas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long meta = metaEtapas(usuario, espaco, "E");
        Meta entidade = metas.doUsuarioPorId(meta, Set.of(espaco)).orElseThrow();

        assertThatThrownBy(() -> entidade.registrar(LocalDate.now(relogio), BigDecimal.ONE, Instant.now()))
                .isInstanceOf(RegraDeNegocioException.class)
                .extracting("codigo").isEqualTo("MEDIDA_POR_ETAPAS");
    }

    @Test
    void getRegistrosSaiEmOrdemComContrato() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        LocalDate ontem = LocalDate.now(relogio).minusDays(1);
        api.post(usuario, "/api/metas/{id}/registros", corpo(ontem, "2"), meta);
        JsonNode registros = json(api.get(usuario, "/api/metas/{id}/registros", meta));
        assertThat(registros).extracting(registro -> registro.get("data").asString()).containsExactly(ontem.toString(), LocalDate.now(relogio).toString());
        assertThat(registros.get(0).has("id") && registros.get(0).has("valor")).isTrue();
    }

    @Test
    void registrarAtualizaDataDaMeta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta);
        relogio.avancar(Duration.ofMinutes(1));
        api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(1), "2"), meta);
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta)).isAfter(antes);
    }

    @Test
    void substituirMudaAtualizadoEmDoRegistro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        long registro = registroId(usuario, meta, 0);
        Instant antes = jdbc.queryForObject("select atualizado_em from meta_registros where id = ?", Instant.class, registro);
        relogio.avancar(Duration.ofMinutes(1));

        api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio), "7"), meta);

        assertThat(jdbc.queryForObject("select atualizado_em from meta_registros where id = ?", Instant.class, registro)).isAfter(antes);
    }

    @Test
    void removerRegistroAtualizaMeta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.now(relogio).minusDays(1), "2"), meta);
        long antigo = registroId(usuario, meta, 0);
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta);
        relogio.avancar(Duration.ofMinutes(1));

        assertThat(api.delete(usuario, "/api/metas/{id}/registros/{registro}", meta, antigo)).hasStatus(200);
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, meta)).isAfter(antes);
    }

    @Test
    void registroNovoVoltaComId() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");
        LocalDate ontem = LocalDate.now(relogio).minusDays(1);

        JsonNode registros = json(api.post(usuario, "/api/metas/{id}/registros", corpo(ontem, "2.5"), meta)).get("registros");

        assertThat(registros).allSatisfy(registro -> assertThat(registro.get("id").isNull()).isFalse());
        assertThat(registros.get(0).get("id").asLong()).isEqualTo(jdbc.queryForObject(
                "select id from meta_registros where meta_id = ? and data = ?", Long.class, meta, ontem));
        assertThat(registros.get(0).get("valor").decimalValue()).isEqualByComparingTo("2.5");
    }

    @Test
    void primeiroDiaDe2000Passa() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long meta = metaNumero(usuario, pessoal(usuario), "N");

        assertThat(api.post(usuario, "/api/metas/{id}/registros", corpo(LocalDate.of(2000, 1, 1), "1"), meta)).hasStatus(200);
    }

    @Test
    void registroInicialUsaODiaDeSaoPaulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ZoneId saoPaulo = ZoneId.of("America/Sao_Paulo");
        Instant alvo = LocalDate.now(relogio).atTime(23, 30).atZone(saoPaulo).toInstant();
        Duration deslocamento = Duration.between(relogio.instant(), alvo);
        if (deslocamento.isNegative()) deslocamento = deslocamento.plusDays(1);
        relogio.avancar(deslocamento);
        usuario = usuariosDeTeste.renovarToken(usuario);

        long meta = metaNumero(usuario, pessoal(usuario), "N");

        assertThat(jdbc.queryForObject("select data from meta_registros where meta_id = ?", LocalDate.class, meta))
                .isEqualTo(LocalDate.now(relogio));
    }

    private String corpo(LocalDate data, String valor) { return "{\"data\":\"" + data + "\",\"valor\":" + valor + "}"; }
}
