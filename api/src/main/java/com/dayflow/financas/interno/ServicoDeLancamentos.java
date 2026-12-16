package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.financas.interno.dto.LancamentoRequest;
import com.dayflow.financas.interno.dto.LancamentoResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeLancamentos {
    private static final int MAXIMO_DE_LANCAMENTOS = 1000;
    private final LancamentoRepository lancamentos;
    private final CategoriaFinanceiraRepository categorias;
    private final PessoalDasFinancas pessoal;
    private final Clock clock;
    public ServicoDeLancamentos(LancamentoRepository lancamentos, CategoriaFinanceiraRepository categorias, PessoalDasFinancas pessoal, Clock clock) {
        this.lancamentos = lancamentos; this.categorias = categorias; this.pessoal = pessoal; this.clock = clock;
    }
    @Transactional(readOnly = true)
    public List<LancamentoResponse> doMes(Long usuarioId, List<Long> pedidos, String textoDoMes) {
        YearMonth mes = Meses.ler(textoDoMes, "mes"); Set<Long> espacos = pessoal.filtro(usuarioId, pedidos);
        if (espacos.isEmpty()) return List.of();
        return lancamentos.doMes(espacos, mes.atDay(1), mes.atEndOfMonth()).stream().map(this::resposta).toList();
    }
    @Transactional(readOnly = true)
    public LancamentoResponse obter(Long usuarioId, Long id) { return resposta(doUsuarioPorId(id, pessoal.todosDoUsuario(usuarioId))); }
    @Transactional
    public LancamentoResponse criar(Long usuarioId, LancamentoRequest pedido) {
        categorias.travar(usuarioId);
        Long espacoId = pessoal.exigirParaGravar(usuarioId, pedido.espacoId());
        validarData(pedido.data()); String descricao = descricao(pedido.descricao());
        exigirCategoria(espacoId, pedido.tipo(), pedido.categoriaId(), null); exigirLimiteDoMes(espacoId, YearMonth.from(pedido.data()));
        Lancamento lancamento = Lancamento.novo(espacoId, usuarioId, pedido.tipo(), pedido.valor(), pedido.data(), pedido.categoriaId(), descricao, agora());
        lancamentos.save(lancamento); lancamentos.flush(); return resposta(lancamento);
    }
    @Transactional
    public LancamentoResponse editar(Long usuarioId, Long id, LancamentoRequest pedido) {
        Lancamento lancamento = paraAlterar(usuarioId, id);
        Long espacoId = pessoal.exigirParaGravar(usuarioId, pedido.espacoId());
        validarData(pedido.data()); String descricao = descricao(pedido.descricao());
        if (lancamento.pagamento() && pedido.tipo() == TipoFinanceiro.RECEITA) throw regra("O pagamento de uma conta fixa é sempre despesa.", "PAGAMENTO_E_DESPESA").com("campo", "tipo");
        exigirCategoria(espacoId, pedido.tipo(), pedido.categoriaId(), lancamento.getCategoriaId());
        if (lancamento.getMesDaConta() != null && !YearMonth.from(pedido.data()).equals(YearMonth.from(lancamento.getMesDaConta()))) {
            throw regra("O pagamento fica no mês da conta. Para outro mês, exclua o lançamento e pague de novo.", "PAGAMENTO_FORA_DO_MES").com("campo", "data");
        }
        if (!YearMonth.from(pedido.data()).equals(YearMonth.from(lancamento.getData()))) exigirLimiteDoMes(espacoId, YearMonth.from(pedido.data()));
        lancamento.alterar(espacoId, pedido.tipo(), pedido.valor(), pedido.data(), pedido.categoriaId(), descricao, agora());
        return resposta(lancamento);
    }
    @Transactional
    public void excluir(Long usuarioId, Long id) { lancamentos.delete(paraAlterar(usuarioId, id)); }
    CategoriaFinanceira exigirCategoria(Long espacoId, TipoFinanceiro tipo, Long categoriaId, Long atual) {
        CategoriaFinanceira categoria = categorias.doUsuarioPorId(categoriaId, Set.of(espacoId)).orElse(null);
        if (categoria == null || categoria.getTipo() != tipo) throw regra("Escolha uma categoria de " + (tipo == TipoFinanceiro.DESPESA ? "despesa." : "receita."), "CATEGORIA_INVALIDA").com("campo", "categoriaId");
        if (categoria.arquivada() && !categoriaId.equals(atual)) throw regra("Esta categoria está arquivada. Escolha outra ou reative a categoria.", "CATEGORIA_ARQUIVADA").com("campo", "categoriaId");
        return categoria;
    }
    void exigirLimiteDoMes(Long espacoId, YearMonth mes) {
        if (lancamentos.contarNoMes(espacoId, mes.atDay(1), mes.atEndOfMonth()) >= MAXIMO_DE_LANCAMENTOS) throw regra("Use no máximo 1.000 lançamentos por mês.", "LIMITE_DE_LANCAMENTOS");
    }
    private Lancamento paraAlterar(Long usuarioId, Long id) {
        categorias.travar(usuarioId);
        Lancamento lancamento = doUsuarioPorId(id, pessoal.todosDoUsuario(usuarioId));
        pessoal.exigirParaGravar(usuarioId, lancamento.getEspacoId()); return lancamento;
    }
    private Lancamento doUsuarioPorId(Long id, Collection<Long> espacos) { return lancamentos.doUsuarioPorId(id, espacos).orElseThrow(() -> new RecursoNaoEncontradoException("Lançamento não encontrado.")); }
    private void validarData(LocalDate data) { if (data.getYear() < 2000 || data.getYear() > 2100) throw new CampoInvalidoException("data", "Escolha uma data entre 2000 e 2100."); }
    private String descricao(String bruto) { String descricao = TextoComparavel.limparEspacos(bruto == null ? "" : bruto); if (descricao.isEmpty()) throw new CampoInvalidoException("descricao", "Escreva uma descrição."); return descricao; }
    private LancamentoResponse resposta(Lancamento lancamento) { return new LancamentoResponse(lancamento.getId(), lancamento.getEspacoId(), lancamento.getTipo(), lancamento.getValor(), lancamento.getData(), lancamento.getCategoriaId(), lancamento.getDescricao(), lancamento.getContaFixaId(), lancamento.getMesDaConta() == null ? null : Meses.texto(lancamento.getMesDaConta()), lancamento.getCriadoEm(), lancamento.getAtualizadoEm()); }
    private RegraDeNegocioException regra(String detalhe, String codigo) { return new RegraDeNegocioException(detalhe, codigo); }
    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }
}
