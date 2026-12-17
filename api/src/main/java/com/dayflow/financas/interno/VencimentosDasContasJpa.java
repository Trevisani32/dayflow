package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import com.dayflow.financas.VencimentoDeConta;
import com.dayflow.financas.VencimentosDasContas;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(readOnly = true)
class VencimentosDasContasJpa implements VencimentosDasContas {
    private final ContaFixaRepository contas;
    private final LancamentoRepository lancamentos;
    private final PessoalDasFinancas pessoal;

    VencimentosDasContasJpa(ContaFixaRepository contas, LancamentoRepository lancamentos, PessoalDasFinancas pessoal) {
        this.contas = contas;
        this.lancamentos = lancamentos;
        this.pessoal = pessoal;
    }

    @Override
    public List<VencimentoDeConta> abertosDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate) {
        Set<Long> espacos = pessoal.ativosPessoais(usuarioId);
        if (espacos.isEmpty()) return List.of();
        List<ContaFixa> lista = contas.dosEspacos(espacos);
        if (lista.isEmpty()) return List.of();
        Set<Long> ids = lista.stream().map(ContaFixa::getId).collect(Collectors.toSet());
        YearMonth primeiroMes = YearMonth.from(de);
        YearMonth ultimoMes = YearMonth.from(ate);
        Map<Long, Set<LocalDate>> pagos = lancamentos.pagamentosDe(ids, primeiroMes.atDay(1), ultimoMes.atEndOfMonth()).stream()
                .collect(Collectors.groupingBy(Lancamento::getContaFixaId,
                        Collectors.mapping(Lancamento::getMesDaConta, Collectors.toCollection(HashSet::new))));
        java.util.ArrayList<VencimentoDeConta> resultado = new java.util.ArrayList<>();
        for (ContaFixa conta : lista) {
            for (YearMonth mes = primeiroMes; !mes.isAfter(ultimoMes); mes = mes.plusMonths(1)) {
                if (!CalendarioDaConta.ocorreEm(conta.primeiro(), conta.ultimo().orElse(null), mes)) continue;
                LocalDate vencimento = CalendarioDaConta.vencimento(mes, conta.getDiaVencimento());
                if (vencimento.isBefore(de) || vencimento.isAfter(ate)) continue;
                if (pagos.getOrDefault(conta.getId(), Set.of()).contains(mes.atDay(1))) continue;
                resultado.add(new VencimentoDeConta(conta.getId(), conta.getEspacoId(), conta.getDescricao(), vencimento));
            }
        }
        return resultado.stream().sorted(java.util.Comparator.comparing(VencimentoDeConta::vencimento)
                .thenComparing(VencimentoDeConta::contaId)).toList();
    }
}
