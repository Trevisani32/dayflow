package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.financas.interno.dto.ContaFixaRequest;
import com.dayflow.financas.interno.dto.ContaFixaResponse;
import com.dayflow.financas.interno.dto.NovaContaFixaRequest;
import com.dayflow.financas.interno.dto.PagamentoRequest;
import com.dayflow.financas.interno.dto.PagamentoResponse;
import com.dayflow.financas.interno.dto.LancamentoResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeContasFixas {
    private static final int MAXIMO_DE_CONTAS = 100;
    private final ContaFixaRepository contas;
    private final CategoriaFinanceiraRepository categorias;
    private final LancamentoRepository lancamentos;
    private final ServicoDeLancamentos servicoDeLancamentos;
    private final PessoalDasFinancas pessoal;
    private final Clock clock;
    public ServicoDeContasFixas(ContaFixaRepository contas, CategoriaFinanceiraRepository categorias, LancamentoRepository lancamentos,
                                ServicoDeLancamentos servicoDeLancamentos, PessoalDasFinancas pessoal, Clock clock) {
        this.contas = contas; this.categorias = categorias; this.lancamentos = lancamentos; this.servicoDeLancamentos = servicoDeLancamentos; this.pessoal = pessoal; this.clock = clock;
    }
    @Transactional(readOnly = true)
    public List<ContaFixaResponse> listar(Long usuarioId, List<Long> pedidos, String textoDe, String textoAte) {
        YearMonth de = Meses.ler(textoDe, "de"); YearMonth ate = Meses.ler(textoAte, "ate"); Meses.exigirJanela(de, ate);
        Set<Long> espacos = pessoal.filtro(usuarioId, pedidos); if (espacos.isEmpty()) return List.of();
        List<ContaFixa> lista = contas.dosEspacos(espacos); if (lista.isEmpty()) return List.of();
        Map<Long, List<Lancamento>> pagamentos = pagamentos(lista, de, ate);
        return lista.stream().map(conta -> resposta(conta, pagamentos.getOrDefault(conta.getId(), List.of()))).toList();
    }
    @Transactional
    public ContaFixaResponse criar(Long usuarioId, NovaContaFixaRequest pedido) {
        categorias.travar(usuarioId); Long espacoId = pessoal.exigirParaGravar(usuarioId, pedido.espacoId());
        String descricao = descricao(pedido.descricao()); YearMonth primeiro = YearMonth.from(hoje());
        if (pedido.inicio() == InicioDaConta.PROXIMO_MES) primeiro = primeiro.plusMonths(1);
        YearMonth ultimo = ultimoMes(pedido.ultimoMes(), primeiro); servicoDeLancamentos.exigirCategoria(espacoId, TipoFinanceiro.DESPESA, pedido.categoriaId(), null);
        if (contas.contarDoEspaco(espacoId) >= MAXIMO_DE_CONTAS) throw regra("Use no máximo 100 contas fixas.", "LIMITE_DE_CONTAS_FIXAS");
        ContaFixa conta = ContaFixa.nova(espacoId, usuarioId, descricao, pedido.valor(), Boolean.TRUE.equals(pedido.valorVaria()), pedido.categoriaId(), pedido.diaVencimento(), primeiro, ultimo, agora());
        contas.save(conta); contas.flush(); return resposta(conta, List.of());
    }
    @Transactional
    public ContaFixaResponse editar(Long usuarioId, Long id, ContaFixaRequest pedido) {
        ContaFixa conta = paraAlterar(usuarioId, id); String descricao = descricao(pedido.descricao());
        YearMonth ultimo = ultimoMes(pedido.ultimoMes(), conta.primeiro()); servicoDeLancamentos.exigirCategoria(conta.getEspacoId(), TipoFinanceiro.DESPESA, pedido.categoriaId(), conta.getCategoriaId());
        conta.alterar(descricao, pedido.valor(), Boolean.TRUE.equals(pedido.valorVaria()), pedido.categoriaId(), pedido.diaVencimento(), ultimo, agora());
        return resposta(conta, pagamentos(List.of(conta), YearMonth.from(hoje()), YearMonth.from(hoje())).getOrDefault(conta.getId(), List.of()));
    }
    @Transactional
    public void excluir(Long usuarioId, Long id) { contas.delete(paraAlterar(usuarioId, id)); }
    @Transactional
    public LancamentoResponse pagar(Long usuarioId, Long id, PagamentoRequest pedido) {
        categorias.travar(usuarioId); ContaFixa conta = doUsuarioPorId(id, pessoal.todosDoUsuario(usuarioId));
        pessoal.exigirParaGravar(usuarioId, conta.getEspacoId()); YearMonth mes = Meses.ler(pedido.mes(), "mes");
        if (!CalendarioDaConta.ocorreEm(conta.primeiro(), conta.ultimo().orElse(null), mes)) throw regra("Esta conta não vence neste mês.", "CONTA_SEM_VENCIMENTO_NO_MES").com("campo", "mes");
        if (lancamentos.existePagamento(conta.getId(), mes.atDay(1))) throw regra("Esta conta já foi paga neste mês.", "CONTA_JA_PAGA").com("campo", "mes");
        servicoDeLancamentos.exigirLimiteDoMes(conta.getEspacoId(), mes);
        Lancamento lancamento = Lancamento.pagamento(conta, mes, pedido.valor(), CalendarioDaConta.dataDoPagamento(mes, conta.getDiaVencimento(), hoje()), usuarioId, agora());
        lancamentos.save(lancamento); lancamentos.flush();
        return new LancamentoResponse(lancamento.getId(), lancamento.getEspacoId(), lancamento.getTipo(), lancamento.getValor(), lancamento.getData(), lancamento.getCategoriaId(), lancamento.getDescricao(), lancamento.getContaFixaId(), Meses.texto(lancamento.getMesDaConta()), lancamento.getCriadoEm(), lancamento.getAtualizadoEm());
    }
    private ContaFixa paraAlterar(Long usuarioId, Long id) {
        categorias.travar(usuarioId); ContaFixa conta = doUsuarioPorId(id, pessoal.todosDoUsuario(usuarioId)); pessoal.exigirParaGravar(usuarioId, conta.getEspacoId()); return conta;
    }
    private ContaFixa doUsuarioPorId(Long id, Collection<Long> espacos) { return contas.doUsuarioPorId(id, espacos).orElseThrow(() -> new RecursoNaoEncontradoException("Conta fixa não encontrada.")); }
    private Map<Long, List<Lancamento>> pagamentos(List<ContaFixa> lista, YearMonth de, YearMonth ate) {
        Map<Long, List<Lancamento>> resultado = new HashMap<>();
        if (lista.isEmpty()) return resultado;
        lancamentos.pagamentosDe(lista.stream().map(ContaFixa::getId).toList(), de.atDay(1), ate.atDay(1)).forEach(lancamento -> resultado.computeIfAbsent(lancamento.getContaFixaId(), ignorado -> new java.util.ArrayList<>()).add(lancamento));
        return resultado;
    }
    private ContaFixaResponse resposta(ContaFixa conta, List<Lancamento> pagamentos) {
        List<PagamentoResponse> respostas = pagamentos.stream().map(lancamento -> new PagamentoResponse(Meses.texto(lancamento.getMesDaConta()), lancamento.getId(), lancamento.getValor(), lancamento.getData())).toList();
        return new ContaFixaResponse(conta.getId(), conta.getEspacoId(), conta.getDescricao(), conta.getValor(), conta.isValorVaria(), conta.getCategoriaId(), conta.getDiaVencimento(), conta.primeiro().toString(), conta.ultimo().map(YearMonth::toString).orElse(null), respostas, conta.getCriadoEm(), conta.getAtualizadoEm());
    }
    private YearMonth ultimoMes(String texto, YearMonth primeiro) {
        if (texto == null || TextoComparavel.limparEspacos(texto).isEmpty()) return null;
        YearMonth ultimo = Meses.ler(texto, "ultimoMes"); if (ultimo.isBefore(primeiro)) throw new CampoInvalidoException("ultimoMes", "O fim não pode ser antes do primeiro vencimento."); return ultimo;
    }
    private String descricao(String bruto) { String descricao = TextoComparavel.limparEspacos(bruto == null ? "" : bruto); if (descricao.isEmpty()) throw new CampoInvalidoException("descricao", "Escreva uma descrição."); return descricao; }
    private LocalDate hoje() { return LocalDate.now(clock); }
    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }
    private RegraDeNegocioException regra(String detalhe, String codigo) { return new RegraDeNegocioException(detalhe, codigo); }
}
