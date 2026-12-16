package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.StreamSupport;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

abstract class FinancasIntegracaoBase extends IntegracaoBase {
    protected YearMonth mesAlvo;
    protected long pessoal(UsuarioDeTeste usuario) { return espacos(usuario).get(0).get("id").asLong(); }
    protected long trabalho(UsuarioDeTeste usuario) { return espacos(usuario).get(1).get("id").asLong(); }
    protected JsonNode espacos(UsuarioDeTeste usuario) { return json(api.get(usuario, "/api/espacos")); }
    protected java.util.stream.Stream<JsonNode> itens(JsonNode itens) { return StreamSupport.stream(itens.spliterator(), false); }
    protected List<String> campos(JsonNode item) { return new java.util.ArrayList<>(item.propertyNames()); }
    protected JsonNode json(MvcTestResult resposta) { return api.json(resposta); }
    protected long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    protected void assertCodigo(MvcTestResult resposta, String codigo) { assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo(codigo); }
    protected JsonNode categorias(UsuarioDeTeste usuario) { return json(api.get(usuario, "/api/financas/categorias?espacos={id}", pessoal(usuario))); }
    protected long categoria(UsuarioDeTeste usuario, TipoFinanceiro tipo, String nome) {
        return itens(categorias(usuario)).filter(item -> item.get("tipo").asString().equals(tipo.name()) && item.get("nome").asString().equals(nome)).findFirst().orElseThrow().get("id").asLong();
    }
    protected long novaCategoria(UsuarioDeTeste usuario, long espaco, TipoFinanceiro tipo, String nome, Long maeId) {
        return id(api.post(usuario, "/api/financas/categorias", "{\"espacoId\":" + espaco + ",\"tipo\":\"" + tipo + "\",\"nome\":\"" + nome + "\"" + (maeId == null ? "" : ",\"maeId\":" + maeId) + "}"));
    }
    protected long categoriaNoTrabalho(UsuarioDeTeste usuario, String nome) {
        jdbc.update("insert into categorias_financeiras (espaco_id,criado_por,tipo,nome,nome_busca,criado_em,atualizado_em) values (?,?, 'DESPESA',?,?,now(),now())", trabalho(usuario), usuario.id(), nome, nome.toLowerCase());
        return jdbc.queryForObject("select id from categorias_financeiras where espaco_id=? and nome=?", Long.class, trabalho(usuario), nome);
    }
    protected long lancamento(UsuarioDeTeste usuario, long espaco, TipoFinanceiro tipo, String valor, LocalDate data, long categoriaId, String descricao) {
        return id(api.post(usuario, "/api/financas/lancamentos", corpoLancamento(espaco, tipo, valor, data, categoriaId, descricao)));
    }
    protected String corpoLancamento(long espaco, TipoFinanceiro tipo, String valor, LocalDate data, long categoriaId, String descricao) {
        return "{\"espacoId\":" + espaco + ",\"tipo\":\"" + tipo + "\",\"valor\":" + valor + ",\"data\":\"" + data + "\",\"categoriaId\":" + categoriaId + ",\"descricao\":\"" + descricao + "\"}";
    }
    protected long conta(UsuarioDeTeste usuario, long espaco, String descricao, String valor, boolean varia, long categoriaId, int dia, InicioDaConta inicio, String ultimoMes) {
        return id(api.post(usuario, "/api/financas/contas-fixas", "{\"espacoId\":" + espaco + ",\"descricao\":\"" + descricao + "\",\"valor\":" + valor + ",\"valorVaria\":" + varia + ",\"categoriaId\":" + categoriaId + ",\"diaVencimento\":" + dia + ",\"inicio\":\"" + inicio + "\"" + (ultimoMes == null ? "" : ",\"ultimoMes\":\"" + ultimoMes + "\"") + "}"));
    }
    protected MvcTestResult pagar(UsuarioDeTeste usuario, long conta, String mes, String valor) { return api.post(usuario, "/api/financas/contas-fixas/{id}/pagamentos", "{\"mes\":\"" + mes + "\",\"valor\":" + valor + "}", conta); }
    protected void inserirLancamentos(long espaco, long usuario, long categoria, LocalDate data, int quantidade) {
        jdbc.batchUpdate("insert into lancamentos (espaco_id, criado_por, tipo, valor, data, categoria_id, descricao, descricao_busca, criado_em, atualizado_em) values (?, ?, 'DESPESA', 1.00, ?, ?, ?, ?, now(), now())", java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, data, categoria, "lancamento " + indice, "lancamento " + indice}).toList());
    }
    protected void inserirCategorias(long espaco, long usuario, int quantidade) {
        jdbc.batchUpdate("insert into categorias_financeiras (espaco_id, criado_por, tipo, nome, nome_busca, criado_em, atualizado_em) values (?, ?, 'DESPESA', ?, ?, now(), now())", java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, "categoria extra " + indice, "categoria extra " + indice}).toList());
    }
    protected void inserirContas(long espaco, long usuario, long categoria, int quantidade) {
        jdbc.batchUpdate("insert into contas_fixas (espaco_id, criado_por, categoria_id, descricao, descricao_busca, valor, valor_varia, dia_vencimento, primeiro_mes, criado_em, atualizado_em) values (?, ?, ?, ?, ?, 1.00, false, 1, DATE '2026-01-01', now(), now())", java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, categoria, "conta " + indice, "conta " + indice}).toList());
    }
    protected YearMonth mesDeHoje() { return YearMonth.from(LocalDate.now(relogio)); }
    protected void avancarParaFimDoMes() {
        mesAlvo = YearMonth.from(LocalDate.now(relogio)).plusMonths(2);
        Instant alvo = mesAlvo.atEndOfMonth().atTime(23, 0).atZone(ZoneId.of("America/Sao_Paulo")).toInstant();
        relogio.avancar(Duration.between(Instant.now(relogio), alvo));
    }
}
