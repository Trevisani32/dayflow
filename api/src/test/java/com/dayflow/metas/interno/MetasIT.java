package com.dayflow.metas.interno;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MetasIT extends MetasIntegracaoBase {

    @Autowired
    private MetaRepository metas;

    @Test
    void criaEtapasNormalizadasEmOrdem() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(usuario, "/api/metas", "{\"espacoId\":" + pessoal(usuario)
                + ",\"titulo\":\"Meta\",\"prazo\":null,\"medida\":\"ETAPAS\",\"etapas\":[\"  Agendar \",\"\",\"   \",null,\"Pagar a taxa\"]}");
        long id = id(resposta);

        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/metas/" + id);
        assertThat(json(resposta).get("situacao").asString()).isEqualTo("ATIVA");
        assertThat(json(resposta).get("unidade").isNull()).isTrue();
        assertThat(json(resposta).get("etapas")).extracting(item -> item.get("texto").asString()).containsExactly("Agendar", "Pagar a taxa");
        assertThat(jdbc.queryForList("select posicao from meta_etapas where meta_id = ? order by posicao", id))
                .extracting(linha -> linha.get("posicao")).containsExactly(0, 1);
    }

    @Test
    void criaNumericaComRegistroInicial() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaNumero(usuario, pessoal(usuario), "Ler", "livros", "12.5", "3", null);

        JsonNode resposta = json(api.get(usuario, "/api/metas/{id}", id));
        assertThat(resposta.get("valorAtual").decimalValue()).isEqualByComparingTo("3");
        assertThat(resposta.get("etapas")).isEmpty();
        assertThat(jdbc.queryForObject("select valor from meta_registros where meta_id = ?", java.math.BigDecimal.class, id)).isEqualByComparingTo("3.00");
        assertThat(jdbc.queryForObject("select data from meta_registros where meta_id = ?", LocalDate.class, id)).isEqualTo(LocalDate.now(relogio));
    }

    @Test
    void numericaPadronizaValorInicialEUnidade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long semInicial = id(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"medida\":\"NUMERO\",\"unidade\":\"\",\"alvo\":12}"));
        long comEspacos = metaNumero(usuario, espaco, "B", "  km  ", "12", "0", null);

        assertThat(json(api.get(usuario, "/api/metas/{id}", semInicial)).get("unidade").asString()).isEqualTo("vezes");
        assertThat(json(api.get(usuario, "/api/metas/{id}", semInicial)).get("valorAtual").decimalValue()).isEqualByComparingTo("0");
        assertThat(json(api.get(usuario, "/api/metas/{id}", comEspacos)).get("unidade").asString()).isEqualTo("km");
    }

    @Test
    void validaEtapasNaCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoEtapas(espaco, "A", "[\"\",null]", null)), "etapas", "Escreva pelo menos uma etapa.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoEtapas(espaco, "A", itens(51, "x"), null)), "etapas", "Use no máximo 50 etapas.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoEtapas(espaco, "A", "[\"" + "x".repeat(201) + "\"]", null)), "etapas", "Cada etapa tem no máximo 200 caracteres.");
    }

    @Test
    void validaNumerosELimitesInclusivos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"medida\":\"NUMERO\"}"), "alvo", "Informe o alvo, por exemplo 12.");
        for (String alvo : List.of("0", "1000000000.01", "1.234")) assertThat(api.post(usuario, "/api/metas", corpoNumero(espaco, "A", "vezes", alvo, "0", null))).hasStatus(400);
        assertThat(api.post(usuario, "/api/metas", corpoNumero(espaco, "A", "vezes", "12", "-1", null))).hasStatus(400);
        assertThat(api.post(usuario, "/api/metas", corpoNumero(espaco, "B", "vezes", "1000000000", "0", null))).hasStatus(201);
    }

    @Test
    void validaTituloPrazoEMedida() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoEtapas(espaco, "", "[\"A\"]", null)), "titulo", "Escreva a meta.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoEtapas(espaco, "x".repeat(81), "[\"A\"]", null)), "titulo", "Use no máximo 80 caracteres.");
        assertThat(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"prazo\":\"1999-12-31\",\"medida\":\"ETAPAS\",\"etapas\":[\"A\"]}")).hasStatus(400);
        assertThat(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"prazo\":\"2101-01-01\",\"medida\":\"ETAPAS\",\"etapas\":[\"A\"]}")).hasStatus(400);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"etapas\":[\"A\"]}"), "medida", "Escolha como medir a meta.");
        assertThat(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"A\",\"medida\":\"X\",\"etapas\":[\"A\"]}")).hasStatus(400);
    }

    @Test
    void listaTodasSituacoesNaOrdemECapturaUltimoRegistro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeira = metaNumero(usuario, espaco, "Primeira", "vezes", "10", "5", null);
        relogio.avancar(Duration.ofMinutes(1));
        long segunda = metaEtapas(usuario, espaco, "Segunda");
        relogio.avancar(Duration.ofMinutes(1));
        long terceira = metaEtapas(usuario, espaco, "Terceira");
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"CONCLUIDA\"}", segunda);
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"ABANDONADA\"}", terceira);
        api.post(usuario, "/api/metas/{id}/registros", "{\"data\":\"" + LocalDate.now(relogio) + "\",\"valor\":8}", primeira);
        api.post(usuario, "/api/metas/{id}/registros", "{\"data\":\"" + LocalDate.now(relogio).minusDays(5) + "\",\"valor\":1}", primeira);

        JsonNode resposta = json(api.get(usuario, "/api/metas?espacos={id}", espaco));
        assertThat(resposta).extracting(item -> item.get("id").asLong()).containsExactly(primeira, segunda, terceira);
        assertThat(resposta.get(0).get("valorAtual").decimalValue()).isEqualByComparingTo("8");
    }

    @Test
    void editarNumericaEEtapasIgnoraCamposNumericos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long numero = metaNumero(usuario, espaco, "N", "vezes", "10", "0", null);
        long etapas = metaEtapas(usuario, espaco, "E");

        assertThat(api.put(usuario, "/api/metas/{id}", editarNumero(espaco, "Novo", "km", "20", null), numero)).hasStatus(200);
        assertThat(api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + espaco + ",\"titulo\":\"E\",\"unidade\":\"km\",\"alvo\":20}", etapas)).hasStatus(200);
        assertThat(json(api.get(usuario, "/api/metas/{id}", numero)).get("unidade").asString()).isEqualTo("km");
        assertThat(json(api.get(usuario, "/api/metas/{id}", etapas)).get("alvo").isNull()).isTrue();
    }

    @Test
    void entidadePorEtapasIgnoraDadosNumericosNaEdicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaEtapas(usuario, espaco, "E");
        Meta meta = metas.doUsuarioPorId(id, Set.of(espaco)).orElseThrow();

        meta.alterar(espaco, null, "E", null, "km", BigDecimal.TEN, Instant.now());

        assertThat(meta.getUnidade()).isNull();
        assertThat(meta.getAlvo()).isNull();
    }

    @Test
    void medidaPermaneceImutavelMesmoComCampoExtra() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "Etapas");
        api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + pessoal(usuario) + ",\"titulo\":\"Etapas\",\"medida\":\"NUMERO\",\"unidade\":\"km\",\"alvo\":10}", id);

        var linha = jdbc.queryForMap("select medida, unidade, alvo from metas where id = ?", id);
        assertThat(linha.get("medida")).isEqualTo("ETAPAS");
        assertThat(linha.get("unidade")).isNull();
        assertThat(linha.get("alvo")).isNull();
    }

    @Test
    void editarNumericaExigeAlvo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaNumero(usuario, pessoal(usuario), "N");

        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + pessoal(usuario) + ",\"titulo\":\"N\"}", id), "alvo", "Informe o alvo, por exemplo 12.");
    }

    @Test
    void criarComSonhoExigeMesmoEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long sonhoPessoal = sonho(usuario, pessoal, "Pessoal");
        long sonhoTrabalho = sonho(usuario, trabalho(usuario), "Trabalho");
        assertThat(metaEtapas(usuario, pessoal, "Ligada", "[\"A\"]", sonhoPessoal)).isPositive();
        int antes = jdbc.queryForObject("select count(*) from metas", Integer.class);

        MvcTestResult outroEspaco = api.post(usuario, "/api/metas", corpoEtapas(pessoal, "Errada", "[\"A\"]", sonhoTrabalho));
        assertCodigo(outroEspaco, "SONHO_DE_OUTRO_ESPACO");
        assertThat(json(outroEspaco).get("campo").asString()).isEqualTo("sonhoId");
        assertThat(jdbc.queryForObject("select count(*) from metas", Integer.class)).isEqualTo(antes);
        assertCodigo(api.post(usuario, "/api/metas", corpoEtapas(pessoal, "Inexistente", "[\"A\"]", 999999L)), "SONHO_INVALIDO");
    }

    @Test
    void editarComSonhoDeOutroEspacoNaoMuda() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long sonhoPessoal = sonho(usuario, pessoal, "Pessoal");
        long id = metaEtapas(usuario, pessoal, "Meta", "[\"A\"]", sonhoPessoal);

        assertCodigo(api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Meta", sonhoPessoal), id), "SONHO_DE_OUTRO_ESPACO");
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, id)).isEqualTo(pessoal);
        assertThat(api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Meta", null), id)).hasStatus(200);
    }

    @Test
    void editarComSonhoNuloDesligaMeta() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaEtapas(usuario, espaco, "Meta", "[\"A\"]", sonho(usuario, espaco, "Sonho"));

        assertThat(api.put(usuario, "/api/metas/{id}", editarEtapas(espaco, "Meta", null), id)).hasStatus(200);
        assertThat(jdbc.queryForObject("select sonho_id from metas where id = ?", Long.class, id)).isNull();
    }

    @Test
    void mudaCadaSituacaoEAtualizaData() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "Meta");
        for (String situacao : List.of("ATIVA", "PAUSADA", "CONCLUIDA", "ABANDONADA")) {
            assertThat(api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"" + situacao + "\"}", id)).hasStatus(200)
                    .bodyJson().extractingPath("situacao").isEqualTo(situacao);
        }
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}/situacao", "{}", id), "situacao", "Escolha a situação.");
        assertThat(api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"X\"}", id)).hasStatus(400);
    }

    @Test
    void limiteDeDuzentasValeParaCriarETrocarDeEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        inserirMetas(pessoal, usuario.id(), 200);
        assertCodigo(api.post(usuario, "/api/metas", corpoEtapas(pessoal, "Extra", "[\"A\"]", null)), "LIMITE_DE_METAS");
        long doTrabalho = metaEtapas(usuario, trabalho, "Mover");
        assertCodigo(api.put(usuario, "/api/metas/{id}", editarEtapas(pessoal, "Mover", null), doTrabalho), "LIMITE_DE_METAS");
        assertThat(api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Mover", null), doTrabalho)).hasStatus(200);
    }

    @Test
    void excluirMetaApagaFilhas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaNumero(usuario, pessoal(usuario), "N");
        api.post(usuario, "/api/metas/{id}/registros", "{\"data\":\"" + LocalDate.now(relogio).minusDays(1) + "\",\"valor\":2}", id);

        assertThat(api.delete(usuario, "/api/metas/{id}", id)).hasStatus(204);
        assertThat(jdbc.queryForObject("select count(*) from meta_registros where meta_id = ?", Integer.class, id)).isZero();
    }

    @Test
    void obterEInexistente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "Detalhe");

        assertThat(json(api.get(usuario, "/api/metas/{id}", id)).get("id").asLong()).isEqualTo(id);
        assertThat(api.get(usuario, "/api/metas/{id}", 999999L)).hasStatus(404);
    }

    @Test
    void listagemExigeEspacos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.get(usuario, "/api/metas"), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/metas?espacos="), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void listagemNaoTrazOutroEspacoDoMesmoUsuario() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = metaEtapas(usuario, pessoal(usuario), "Pessoal");
        metaEtapas(usuario, trabalho(usuario), "Trabalho");

        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", json(api.get(usuario, "/api/metas/{id}", pessoal)).get("espacoId").asLong()))).containsExactly(pessoal);
    }

    @Test
    void bancoImpedeCombinacaoInvalidaDeMedida() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        assertThatThrownBy(() -> jdbc.update("insert into metas (espaco_id, criado_por, titulo, titulo_busca, medida, situacao, criado_em, atualizado_em) values (?, ?, 'N', 'n', 'NUMERO', 'ATIVA', now(), now())", espaco, usuario.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("insert into metas (espaco_id, criado_por, titulo, titulo_busca, medida, situacao, unidade, alvo, criado_em, atualizado_em) values (?, ?, 'E', 'e', 'ETAPAS', 'ATIVA', 'km', 10, now(), now())", espaco, usuario.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void respostasRespeitamCamposDeCadaMedida() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        JsonNode etapas = json(api.get(usuario, "/api/metas/{id}", metaEtapas(usuario, pessoal(usuario), "E")));
        JsonNode numero = json(api.get(usuario, "/api/metas/{id}", metaNumero(usuario, pessoal(usuario), "N")));

        assertThat(etapas.get("valorAtual").isNull()).isTrue();
        assertThat(numero.get("etapas")).isEmpty();
    }

    @Test
    void limitesDePrazoSaoInclusivos() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        assertThat(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"Inicio\",\"prazo\":\"2000-01-01\",\"medida\":\"ETAPAS\",\"etapas\":[\"A\"]}")).hasStatus(201);
        assertThat(api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"Fim\",\"prazo\":\"2100-12-31\",\"medida\":\"ETAPAS\",\"etapas\":[\"A\"]}")).hasStatus(201);
    }

    @Test
    void editarNumericaGravaEDevolveCadaCampoLimpo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaNumero(usuario, espaco, "Antes", "km", "10", "0", null);
        Instant antes = jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, id);
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + espaco
                + ",\"titulo\":\"  Ler   mais \",\"prazo\":\"2027-03-01\",\"unidade\":\"\",\"alvo\":20.5}", id);

        assertThat(resposta).hasStatus(200);
        JsonNode corpo = json(resposta);
        assertThat(corpo.get("titulo").asString()).isEqualTo("Ler mais");
        assertThat(corpo.get("prazo").asString()).isEqualTo("2027-03-01");
        assertThat(corpo.get("unidade").asString()).isEqualTo("vezes");
        assertThat(corpo.get("alvo").decimalValue()).isEqualByComparingTo("20.5");
        assertThat(jdbc.queryForObject("select titulo from metas where id = ?", String.class, id)).isEqualTo("Ler mais");
        assertThat(jdbc.queryForObject("select prazo from metas where id = ?", LocalDate.class, id)).isEqualTo(LocalDate.of(2027, 3, 1));
        assertThat(jdbc.queryForObject("select unidade from metas where id = ?", String.class, id)).isEqualTo("vezes");
        assertThat(jdbc.queryForObject("select alvo from metas where id = ?", BigDecimal.class, id)).isEqualByComparingTo("20.50");
        assertThat(jdbc.queryForObject("select atualizado_em from metas where id = ?", Instant.class, id)).isAfter(antes);
    }

    @Test
    void criarLimpaOTitulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(usuario, "/api/metas", corpoEtapas(pessoal(usuario), "  Ler   12  livros ", "[\"A\"]", null));

        assertThat(json(resposta).get("titulo").asString()).isEqualTo("Ler 12 livros");
        assertThat(jdbc.queryForObject("select titulo from metas where id = ?", String.class, id(resposta))).isEqualTo("Ler 12 livros");
    }

    @Test
    void editarValidaPrazo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaEtapas(usuario, espaco, "E");

        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + espaco + ",\"titulo\":\"E\",\"prazo\":\"1999-12-31\"}", id),
                "prazo", "Escolha uma data entre 2000 e 2100.");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", "{\"espacoId\":" + espaco + ",\"titulo\":\"E\",\"prazo\":\"2101-01-01\"}", id),
                "prazo", "Escolha uma data entre 2000 e 2100.");
        assertThat(jdbc.queryForObject("select prazo from metas where id = ?", LocalDate.class, id)).isNull();
    }

    @Test
    void editarSemTrocarDeEspacoPassaComEspacoCheio() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = metaEtapas(usuario, espaco, "Minha");
        inserirMetas(espaco, usuario.id(), 199);

        assertThat(api.put(usuario, "/api/metas/{id}", editarEtapas(espaco, "Minha editada", null), id)).hasStatus(200);
        assertThat(api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"PAUSADA\"}", id)).hasStatus(200);
    }

    @Test
    void respostaTrazSonhoPrazoAlvoEDatasCertas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long sonho = sonho(usuario, espaco, "Sonho");
        MvcTestResult criada = api.post(usuario, "/api/metas", "{\"espacoId\":" + espaco + ",\"titulo\":\"Ler\",\"prazo\":\"2027-06-30\","
                + "\"sonhoId\":" + sonho + ",\"medida\":\"NUMERO\",\"unidade\":\"livros\",\"alvo\":12.5,\"valorInicial\":3}");
        long id = id(criada);
        relogio.avancar(Duration.ofMinutes(5));
        api.put(usuario, "/api/metas/{id}/situacao", "{\"situacao\":\"PAUSADA\"}", id);

        JsonNode corpo = json(api.get(usuario, "/api/metas/{id}", id));
        assertThat(json(criada).get("sonhoId").asLong()).isEqualTo(sonho);
        assertThat(corpo.get("sonhoId").asLong()).isEqualTo(sonho);
        assertThat(corpo.get("prazo").asString()).isEqualTo("2027-06-30");
        assertThat(corpo.get("unidade").asString()).isEqualTo("livros");
        assertThat(corpo.get("alvo").decimalValue()).isEqualByComparingTo("12.5");
        assertThat(corpo.get("medida").asString()).isEqualTo("NUMERO");
        Instant criadoEm = Instant.parse(corpo.get("criadoEm").asString());
        Instant atualizadoEm = Instant.parse(corpo.get("atualizadoEm").asString());
        assertThat(criadoEm).isEqualTo(jdbc.queryForObject("select criado_em from metas where id = ?", Instant.class, id));
        assertThat(atualizadoEm).isAfter(criadoEm);
        JsonNode listada = json(api.get(usuario, "/api/metas?espacos={id}", espaco)).get(0);
        assertThat(listada.get("sonhoId").asLong()).isEqualTo(sonho);
        assertThat(listada.get("prazo").asString()).isEqualTo("2027-06-30");
    }

    @Test
    void listagemTrazValorAtualDeCadaNumericaComUltimosDiasDiferentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long antiga = metaNumero(usuario, espaco, "Antiga", "vezes", "10", "4", null);
        relogio.avancar(Duration.ofDays(2));
        usuario = usuariosDeTeste.renovarToken(usuario);
        long nova = metaNumero(usuario, espaco, "Nova", "vezes", "10", "7", null);

        JsonNode lista = json(api.get(usuario, "/api/metas?espacos={id}", espaco));
        assertThat(lista).extracting(item -> item.get("id").asLong()).containsExactly(antiga, nova);
        assertThat(lista.get(0).get("valorAtual").decimalValue()).isEqualByComparingTo("4");
        assertThat(lista.get(1).get("valorAtual").decimalValue()).isEqualByComparingTo("7");
    }

    @Test
    void validaUnidadeValorInicialEspacoEAlvoDaEdicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoNumero(espaco, "A", "x".repeat(21), "12", "0", null)),
                "unidade", "Use no máximo 20 caracteres.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoNumero(espaco, "A", "vezes", "12", "1000000000.01", null)),
                "valorInicial", "Use um número de até 1.000.000.000.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", corpoNumero(espaco, "A", "vezes", "12", "1.234", null)),
                "valorInicial", "Use no máximo duas casas decimais.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/metas", "{\"titulo\":\"A\",\"medida\":\"ETAPAS\",\"etapas\":[\"A\"]}"),
                "espacoId", "Escolha o espaço.");
        long id = metaNumero(usuario, espaco, "N");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", editarNumero(espaco, "N", "vezes", "0", null), id),
                "alvo", "Informe um alvo maior que zero.");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", editarNumero(espaco, "N", "x".repeat(21), "5", null), id),
                "unidade", "Use no máximo 20 caracteres.");
        ApiDeTeste.assertCampo(api.put(usuario, "/api/metas/{id}", "{\"titulo\":\"N\",\"alvo\":5}", id), "espacoId", "Escolha o espaço.");
    }

    @Test
    void listagemComNuloNaListaDa400() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        ApiDeTeste.assertCampo(api.get(usuario, "/api/metas?espacos={id}&espacos=", pessoal(usuario)), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/sonhos?espacos={id}&espacos=", pessoal(usuario)), "espacos", "Escolha ao menos um espaço.");
    }

    @Test
    void datasDaMetaSaemDoRelogioDaAplicacao() {
        relogio.avancar(Duration.ofDays(3));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaEtapas(usuario, pessoal(usuario), "No futuro");

        Instant criadoEm = jdbc.queryForObject("select criado_em from metas where id = ?", Instant.class, id);
        assertThat(criadoEm).isAfter(Instant.now().plus(Duration.ofDays(2)));
    }

    @Test
    void bancoImpedeDoisRegistrosNoMesmoDia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = metaNumero(usuario, pessoal(usuario), "N");

        assertThatThrownBy(() -> jdbc.update("insert into meta_registros (meta_id, data, valor, criado_em, atualizado_em) values (?, ?, 1, now(), now())",
                id, LocalDate.now(relogio))).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void editarTrocandoDeEspacoGravaONovoEspaco() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long id = metaEtapas(usuario, pessoal, "Mover");

        MvcTestResult resposta = api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Mover", null), id);

        assertThat(resposta).hasStatus(200);
        assertThat(json(resposta).get("espacoId").asLong()).isEqualTo(trabalho);
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, id)).isEqualTo(trabalho);
        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", trabalho))).containsExactly(id);
        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", pessoal))).isEmpty();
    }

    @Test
    void listagemSegueCriacaoENaoOTitulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long zebra = metaEtapas(usuario, espaco, "Zebra");
        relogio.avancar(Duration.ofMinutes(1));
        long abacate = metaEtapas(usuario, espaco, "Abacate");

        assertThat(ids(api.get(usuario, "/api/metas?espacos={id}", espaco))).containsExactly(zebra, abacate);
    }

    @Test
    void etapaDeDuzentosCaracteresPassaNaCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = api.post(usuario, "/api/metas", corpoEtapas(pessoal(usuario), "A",
                "[\"  " + "x".repeat(200) + "  \"]", null));

        assertThat(resposta).hasStatus(201);
        assertThat(json(resposta).get("etapas").get(0).get("texto").asString()).hasSize(200);
    }

    @Test
    void criarOuMoverParaEspacoArquivadoDa422() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long meta = metaEtapas(usuario, pessoal, "Minha");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        MvcTestResult criar = api.post(usuario, "/api/metas", corpoEtapas(trabalho, "Nova", "[\"A\"]", null));
        assertCodigo(criar, "ESPACO_ARQUIVADO");
        assertThat(json(criar).get("campo").asString()).isEqualTo("espacoId");
        assertCodigo(api.put(usuario, "/api/metas/{id}", editarEtapas(trabalho, "Minha", null), meta), "ESPACO_ARQUIVADO");
        assertThat(jdbc.queryForObject("select count(*) from metas where espaco_id = ?", Integer.class, trabalho)).isZero();
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, meta)).isEqualTo(pessoal);
    }

    @Test
    void editarValidaSonhoAntesDoLimiteDoDestino() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        long sonhoDoTrabalho = sonho(usuario, trabalho, "Trabalho");
        long meta = metaEtapas(usuario, trabalho, "Meta");
        inserirMetas(pessoal, usuario.id(), 200);

        assertCodigo(api.put(usuario, "/api/metas/{id}", editarEtapas(pessoal, "Meta", sonhoDoTrabalho), meta), "SONHO_DE_OUTRO_ESPACO");
        assertThat(jdbc.queryForObject("select espaco_id from metas where id = ?", Long.class, meta)).isEqualTo(trabalho);
    }

    private String itens(int quantidade, String texto) {
        return "[" + java.util.stream.IntStream.range(0, quantidade).mapToObj(i -> "\"" + texto + i + "\"")
                .collect(java.util.stream.Collectors.joining(",")) + "]";
    }
}
