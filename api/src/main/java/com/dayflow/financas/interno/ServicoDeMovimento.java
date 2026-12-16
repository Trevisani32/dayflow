package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.dayflow.financas.interno.dto.MovimentoDoMesResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeMovimento {
    private final LancamentoRepository lancamentos;
    private final PessoalDasFinancas pessoal;
    public ServicoDeMovimento(LancamentoRepository lancamentos, PessoalDasFinancas pessoal) { this.lancamentos = lancamentos; this.pessoal = pessoal; }
    @Transactional(readOnly = true)
    public List<MovimentoDoMesResponse> porMes(Long usuarioId, List<Long> pedidos, String textoDe, String textoAte) {
        YearMonth de = Meses.ler(textoDe, "de"); YearMonth ate = Meses.ler(textoAte, "ate"); Meses.exigirJanela(de, ate);
        Set<Long> espacos = pessoal.filtro(usuarioId, pedidos); Map<String, MovimentoDoMesResponse> porMes = new HashMap<>();
        if (!espacos.isEmpty()) for (Object[] linha : lancamentos.movimentoPorMes(espacos, de.atDay(1), ate.atEndOfMonth())) {
            String mes = linha[0].toString(); porMes.put(mes, new MovimentoDoMesResponse(mes, (BigDecimal) linha[1], (BigDecimal) linha[2]));
        }
        return java.util.stream.Stream.iterate(de, mes -> !mes.isAfter(ate), mes -> mes.plusMonths(1)).map(mes -> porMes.getOrDefault(mes.toString(), new MovimentoDoMesResponse(mes.toString(), BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2)))).toList();
    }
}
