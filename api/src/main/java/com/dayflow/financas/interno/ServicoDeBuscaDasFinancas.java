package com.dayflow.financas.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.financas.interno.dto.FinancaEncontradaResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeBuscaDasFinancas {
    private final LancamentoRepository lancamentos;
    private final ContaFixaRepository contas;
    private final PessoalDasFinancas pessoal;
    public ServicoDeBuscaDasFinancas(LancamentoRepository lancamentos, ContaFixaRepository contas, PessoalDasFinancas pessoal) { this.lancamentos = lancamentos; this.contas = contas; this.pessoal = pessoal; }
    @Transactional(readOnly = true)
    public List<FinancaEncontradaResponse> buscar(Long usuarioId, String termo) {
        String limpo = TextoComparavel.limparEspacos(termo == null ? "" : termo); if (limpo.isEmpty()) return List.of();
        if (limpo.length() > 100) throw new CampoInvalidoException("termo", "Use no máximo 100 caracteres.");
        Set<Long> espacos = pessoal.ativosPessoais(usuarioId); if (espacos.isEmpty()) return List.of();
        String padrao = "%" + escapar(TextoComparavel.chave(limpo)) + "%"; List<Encontrado> encontrados = new ArrayList<>();
        lancamentos.buscar(espacos, padrao, PageRequest.of(0, 8)).forEach(item -> encontrados.add(Encontrado.lancamento(item)));
        contas.buscar(espacos, padrao, PageRequest.of(0, 8)).forEach(item -> encontrados.add(Encontrado.conta(item)));
        return encontrados.stream().sorted(Comparator.comparing(Encontrado::atualizadoEm).reversed().thenComparing(item -> item.tipo() == TipoEncontrado.CONTA_FIXA ? 0 : 1).thenComparing(Encontrado::id, Comparator.reverseOrder())).limit(8).map(Encontrado::resposta).toList();
    }
    private String escapar(String texto) { return texto.replace("!", "!!").replace("%", "!%").replace("_", "!_"); }
    private record Encontrado(TipoEncontrado tipo, Long id, Long espacoId, String titulo, LocalDate data, Instant atualizadoEm) {
        static Encontrado lancamento(Lancamento item) { return new Encontrado(TipoEncontrado.LANCAMENTO, item.getId(), item.getEspacoId(), item.getDescricao(), item.getData(), item.getAtualizadoEm()); }
        static Encontrado conta(ContaFixa item) { return new Encontrado(TipoEncontrado.CONTA_FIXA, item.getId(), item.getEspacoId(), item.getDescricao(), null, item.getAtualizadoEm()); }
        FinancaEncontradaResponse resposta() { return new FinancaEncontradaResponse(tipo, id, espacoId, titulo, data); }
    }
}
