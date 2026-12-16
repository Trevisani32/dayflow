package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.financas.interno.dto.LimiteRequest;
import com.dayflow.financas.interno.dto.LimiteResponse;
import com.dayflow.financas.interno.dto.OrcamentoRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDoOrcamento {
    private final LimiteDoOrcamentoRepository limites;
    private final CategoriaFinanceiraRepository categorias;
    private final PessoalDasFinancas pessoal;
    private final Clock clock;
    public ServicoDoOrcamento(LimiteDoOrcamentoRepository limites, CategoriaFinanceiraRepository categorias, PessoalDasFinancas pessoal, Clock clock) {
        this.limites = limites; this.categorias = categorias; this.pessoal = pessoal; this.clock = clock;
    }
    @Transactional(readOnly = true)
    public List<LimiteResponse> listar(Long usuarioId, List<Long> pedidos) {
        Set<Long> espacos = pessoal.filtro(usuarioId, pedidos); if (espacos.isEmpty()) return List.of(); return resposta(limites.dosEspacos(espacos));
    }
    @Transactional
    public List<LimiteResponse> salvar(Long usuarioId, OrcamentoRequest pedido) {
        categorias.travar(usuarioId); Long espacoId = pessoal.exigirParaGravar(usuarioId, pedido.espacoId());
        Set<Long> ids = new HashSet<>(); for (LimiteRequest limite : pedido.limites()) if (!ids.add(limite.categoriaId())) throw new CampoInvalidoException("limites", "Cada categoria aparece uma vez só.");
        Map<Long, CategoriaFinanceira> porId = new HashMap<>(); categorias.doEspaco(espacoId).forEach(categoria -> porId.put(categoria.getId(), categoria));
        for (LimiteRequest item : pedido.limites()) {
            CategoriaFinanceira categoria = porId.get(item.categoriaId());
            if (categoria == null || categoria.arquivada() || categoria.getTipo() != TipoFinanceiro.DESPESA) throw categoriaInvalida();
            if (!categoria.principal()) throw new RegraDeNegocioException("O orçamento é definido na categoria principal.", "ORCAMENTO_SO_NA_PRINCIPAL").com("campo", "limites");
        }
        Map<Long, LimiteDoOrcamento> atuais = new HashMap<>(); limites.doEspaco(espacoId).forEach(limite -> atuais.put(limite.getCategoriaId(), limite));
        for (LimiteDoOrcamento atual : atuais.values()) {
            CategoriaFinanceira categoria = porId.get(atual.getCategoriaId());
            if (categoria != null && !categoria.arquivada() && !ids.contains(atual.getCategoriaId())) limites.delete(atual);
        }
        for (LimiteRequest item : pedido.limites()) {
            LimiteDoOrcamento atual = atuais.get(item.categoriaId());
            if (atual == null) limites.save(LimiteDoOrcamento.novo(espacoId, usuarioId, item.categoriaId(), item.limite(), agora()));
            else if (atual.getLimite().compareTo(item.limite()) != 0) atual.mudar(item.limite(), agora());
        }
        return resposta(limites.doEspaco(espacoId));
    }
    private List<LimiteResponse> resposta(List<LimiteDoOrcamento> lista) {
        Map<Long, CategoriaFinanceira> porId = new HashMap<>(); categorias.dosEspacos(lista.stream().map(LimiteDoOrcamento::getEspacoId).collect(java.util.stream.Collectors.toSet())).forEach(categoria -> porId.put(categoria.getId(), categoria));
        return lista.stream().sorted(Comparator.comparing((LimiteDoOrcamento limite) -> porId.get(limite.getCategoriaId()).getNome(), TextoComparavel.ordemAlfabetica()).thenComparing(LimiteDoOrcamento::getCategoriaId))
                .map(limite -> new LimiteResponse(limite.getCategoriaId(), limite.getEspacoId(), limite.getLimite())).toList();
    }
    private RegraDeNegocioException categoriaInvalida() { return new RegraDeNegocioException("Escolha uma categoria de despesa.", "CATEGORIA_INVALIDA").com("campo", "limites"); }
    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }
}
