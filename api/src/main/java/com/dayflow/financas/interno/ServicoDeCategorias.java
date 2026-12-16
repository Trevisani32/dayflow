package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.financas.interno.dto.CategoriaResponse;
import com.dayflow.financas.interno.dto.NomeDaCategoriaRequest;
import com.dayflow.financas.interno.dto.NovaCategoriaRequest;
import com.dayflow.financas.interno.dto.UsoDaCategoriaResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeCategorias {
    private static final int MAXIMO_DE_CATEGORIAS = 200;
    private final CategoriaFinanceiraRepository categorias;
    private final LancamentoRepository lancamentos;
    private final ContaFixaRepository contas;
    private final LimiteDoOrcamentoRepository limites;
    private final FinancasPreparadasRepository preparadas;
    private final PessoalDasFinancas pessoal;
    private final Clock clock;
    public ServicoDeCategorias(CategoriaFinanceiraRepository categorias, LancamentoRepository lancamentos,
                               ContaFixaRepository contas, LimiteDoOrcamentoRepository limites,
                               FinancasPreparadasRepository preparadas, PessoalDasFinancas pessoal, Clock clock) {
        this.categorias = categorias; this.lancamentos = lancamentos; this.contas = contas; this.limites = limites;
        this.preparadas = preparadas; this.pessoal = pessoal; this.clock = clock;
    }
    @Transactional
    public List<CategoriaResponse> listar(Long usuarioId, List<Long> pedidos) {
        Set<Long> espacos = pessoal.filtro(usuarioId, pedidos);
        if (espacos.isEmpty()) return List.of();
        categorias.travar(usuarioId);
        espacos.forEach(espacoId -> prepararSeNecessario(usuarioId, espacoId));
        return resposta(categorias.dosEspacos(espacos));
    }
    @Transactional
    public CategoriaResponse criar(Long usuarioId, NovaCategoriaRequest pedido) {
        categorias.travar(usuarioId);
        Long espacoId = pessoal.exigirParaGravar(usuarioId, pedido.espacoId());
        prepararSeNecessario(usuarioId, espacoId);
        String nome = nome(pedido.nome());
        if (categorias.contarDoEspaco(espacoId) >= MAXIMO_DE_CATEGORIAS) throw regra("Use no máximo 200 categorias.", "LIMITE_DE_CATEGORIAS");
        List<CategoriaFinanceira> doEspaco = categorias.doEspaco(espacoId);
        CategoriaFinanceira categoria;
        if (pedido.maeId() == null) {
            exigirNomeLivre(doEspaco, pedido.tipo(), null, nome, TextoComparavel.chave(nome), null);
            categoria = CategoriaFinanceira.principal(espacoId, usuarioId, pedido.tipo(), nome, agora());
        } else {
            CategoriaFinanceira mae = doEspaco.stream().filter(item -> item.getId().equals(pedido.maeId())).findFirst()
                    .orElseThrow(() -> regra("Escolha uma categoria principal ativa.", "MAE_INVALIDA").com("campo", "maeId"));
            if (mae.arquivada()) throw regra("Escolha uma categoria principal ativa.", "MAE_INVALIDA").com("campo", "maeId");
            if (!mae.principal()) throw regra("Uma subcategoria não pode ter subcategorias.", "NIVEL_INVALIDO").com("campo", "maeId");
            exigirNomeLivre(doEspaco, mae.getTipo(), mae.getId(), nome, TextoComparavel.chave(nome), null);
            categoria = CategoriaFinanceira.filha(mae, usuarioId, nome, agora());
        }
        categorias.save(categoria); categorias.flush();
        return resposta(categoria, uso(List.of(categoria)).get(categoria.getId()));
    }
    @Transactional
    public CategoriaResponse renomear(Long usuarioId, Long id, NomeDaCategoriaRequest pedido) {
        CategoriaFinanceira categoria = paraAlterar(usuarioId, id);
        String nome = nome(pedido.nome());
        if (categoria.arquivada()) throw regra("Reative a categoria antes de renomear.", "CATEGORIA_ARQUIVADA");
        exigirNomeLivre(categorias.doEspaco(categoria.getEspacoId()), categoria.getTipo(), categoria.getMaeId(), nome, TextoComparavel.chave(nome), categoria.getId());
        categoria.renomear(nome, agora());
        return resposta(categoria, uso(List.of(categoria)).get(categoria.getId()));
    }
    @Transactional
    public CategoriaResponse arquivar(Long usuarioId, Long id) {
        CategoriaFinanceira categoria = paraAlterar(usuarioId, id);
        if (!categoria.arquivada()) {
            categoria.arquivar(agora(), false);
            if (categoria.principal()) categorias.doEspaco(categoria.getEspacoId()).stream()
                    .filter(item -> categoria.getId().equals(item.getMaeId()) && !item.arquivada()).forEach(item -> item.arquivar(agora(), true));
        }
        return resposta(categoria, uso(List.of(categoria)).get(categoria.getId()));
    }
    @Transactional
    public CategoriaResponse reativar(Long usuarioId, Long id) {
        CategoriaFinanceira categoria = paraAlterar(usuarioId, id);
        if (!categoria.arquivada()) return resposta(categoria, uso(List.of(categoria)).get(categoria.getId()));
        List<CategoriaFinanceira> doEspaco = categorias.doEspaco(categoria.getEspacoId());
        if (!categoria.principal()) {
            CategoriaFinanceira mae = doEspaco.stream().filter(item -> item.getId().equals(categoria.getMaeId())).findFirst().orElse(null);
            if (mae == null || mae.arquivada()) throw regra("Reative antes a categoria " + (mae == null ? "mãe" : mae.getNome()) + ".", "MAE_ARQUIVADA");
        }
        if (temNomeLivre(doEspaco, categoria.getTipo(), categoria.getMaeId(), categoria.getNomeBusca(), categoria.getId())) {
            categoria.reativar(agora());
        } else throw regra("Já existe uma categoria ativa chamada " + categoria.getNome() + ". Renomeie uma delas antes.", "NOME_REPETIDO");
        if (categoria.principal()) for (CategoriaFinanceira filha : doEspaco) {
            if (categoria.getId().equals(filha.getMaeId()) && filha.isArquivadaComAMae()) {
                if (temNomeLivre(doEspaco, filha.getTipo(), filha.getMaeId(), filha.getNomeBusca(), filha.getId())) filha.reativar(agora());
                else filha.soltarDaMae();
            }
        }
        return resposta(categoria, uso(List.of(categoria)).get(categoria.getId()));
    }
    @Transactional
    public void excluir(Long usuarioId, Long id) {
        CategoriaFinanceira categoria = paraAlterar(usuarioId, id);
        List<CategoriaFinanceira> doEspaco = categorias.doEspaco(categoria.getEspacoId());
        List<CategoriaFinanceira> filhas = doEspaco.stream().filter(item -> categoria.getId().equals(item.getMaeId())).toList();
        Set<Long> ids = new HashSet<>(); ids.add(categoria.getId()); filhas.forEach(filha -> ids.add(filha.getId()));
        boolean emUso = !lancamentos.categoriasUsadas(ids).isEmpty() || !contas.categoriasUsadas(ids).isEmpty()
                || (!categoria.arquivada() && !limites.categoriasUsadas(ids).isEmpty());
        if (emUso) throw regra("Para excluir, a categoria não pode ter lançamentos, contas fixas nem orçamento.", "CATEGORIA_EM_USO");
        limites.doEspaco(categoria.getEspacoId()).stream().filter(limite -> ids.contains(limite.getCategoriaId())).forEach(limites::delete);
        filhas.forEach(categorias::delete); categorias.delete(categoria);
    }
    private CategoriaFinanceira paraAlterar(Long usuarioId, Long id) {
        categorias.travar(usuarioId);
        CategoriaFinanceira categoria = categorias.doUsuarioPorId(id, pessoal.todosDoUsuario(usuarioId))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Categoria não encontrada."));
        pessoal.exigirParaGravar(usuarioId, categoria.getEspacoId());
        return categoria;
    }
    private void prepararSeNecessario(Long usuarioId, Long espacoId) {
        if (preparadas.preparado(espacoId)) return;
        List<CategoriaFinanceira> existentes = categorias.doEspaco(espacoId);
        for (CategoriasPadrao.Padrao padrao : CategoriasPadrao.LISTA) {
            boolean existe = existentes.stream().anyMatch(c -> !c.arquivada() && c.principal() && c.getTipo() == padrao.tipo() && c.getNomeBusca().equals(TextoComparavel.chave(padrao.nome())));
            if (!existe) categorias.save(CategoriaFinanceira.principal(espacoId, usuarioId, padrao.tipo(), padrao.nome(), agora()));
        }
        preparadas.save(FinancasPreparadas.agora(espacoId, agora()));
    }
    private List<CategoriaResponse> resposta(List<CategoriaFinanceira> lista) {
        Map<Long, UsoDaCategoriaResponse> usos = uso(lista);
        return lista.stream().sorted(Comparator.comparing(CategoriaFinanceira::getNome, TextoComparavel.ordemAlfabetica()).thenComparing(CategoriaFinanceira::getId))
                .map(categoria -> resposta(categoria, usos.get(categoria.getId()))).toList();
    }
    private CategoriaResponse resposta(CategoriaFinanceira categoria, UsoDaCategoriaResponse uso) {
        return new CategoriaResponse(categoria.getId(), categoria.getEspacoId(), categoria.getTipo(), categoria.getMaeId(), categoria.getNome(), categoria.arquivada(), uso == null ? new UsoDaCategoriaResponse(0, 0, null, false) : uso);
    }
    private Map<Long, UsoDaCategoriaResponse> uso(List<CategoriaFinanceira> retornadas) {
        if (retornadas.isEmpty()) return Map.of();
        Set<Long> espacos = retornadas.stream().map(CategoriaFinanceira::getEspacoId).collect(java.util.stream.Collectors.toSet());
        Map<Long, CategoriaFinanceira> todas = categorias.dosEspacos(espacos).stream().collect(java.util.stream.Collectors.toMap(CategoriaFinanceira::getId, c -> c));
        Map<Long, Long> noMes = new HashMap<>(); Map<Long, Long> emContas = new HashMap<>(); Map<Long, BigDecimal> porLimite = new HashMap<>(); Set<Long> usadas = new HashSet<>();
        for (Long espaco : espacos) {
            YearMonth mes = YearMonth.from(hoje());
            lancamentos.contarPorCategoriaNoMes(espaco, mes.atDay(1), mes.atEndOfMonth()).forEach(linha -> noMes.put((Long) linha[0], ((Number) linha[1]).longValue()));
            contas.contarPorCategoria(espaco).forEach(linha -> emContas.put((Long) linha[0], ((Number) linha[1]).longValue()));
            limites.doEspaco(espaco).forEach(limite -> porLimite.put(limite.getCategoriaId(), limite.getLimite()));
        }
        Set<Long> ids = todas.keySet(); usadas.addAll(lancamentos.categoriasUsadas(ids)); usadas.addAll(contas.categoriasUsadas(ids));
        for (Long usada : limites.categoriasUsadas(ids)) { CategoriaFinanceira categoria = todas.get(usada); if (categoria != null && !categoria.arquivada()) usadas.add(usada); }
        Map<Long, UsoDaCategoriaResponse> resultado = new HashMap<>();
        for (CategoriaFinanceira categoria : todas.values()) {
            Set<Long> propriaEFilhas = new HashSet<>(); propriaEFilhas.add(categoria.getId());
            if (categoria.principal()) todas.values().stream().filter(filha -> categoria.getId().equals(filha.getMaeId())).map(CategoriaFinanceira::getId).forEach(propriaEFilhas::add);
            resultado.put(categoria.getId(), new UsoDaCategoriaResponse(noMes.getOrDefault(categoria.getId(), 0L), emContas.getOrDefault(categoria.getId(), 0L), porLimite.get(categoria.getId()), propriaEFilhas.stream().anyMatch(usadas::contains)));
        }
        return resultado;
    }
    private boolean temNomeLivre(List<CategoriaFinanceira> lista, TipoFinanceiro tipo, Long maeId, String chave, Long ignorar) {
        return lista.stream().noneMatch(categoria -> !categoria.arquivada() && categoria.getTipo() == tipo && Objects.equals(categoria.getMaeId(), maeId) && categoria.getNomeBusca().equals(chave) && !categoria.getId().equals(ignorar));
    }
    private void exigirNomeLivre(List<CategoriaFinanceira> lista, TipoFinanceiro tipo, Long maeId, String nome, String chave, Long ignorar) {
        if (temNomeLivre(lista, tipo, maeId, chave, ignorar)) return;
        CategoriaFinanceira mae = maeId == null ? null : lista.stream().filter(c -> c.getId().equals(maeId)).findFirst().orElse(null);
        String mensagem = mae == null ? "Já existe a categoria de " + (tipo == TipoFinanceiro.DESPESA ? "despesa" : "receita") + " “" + nome + "”." : "Já existe a subcategoria “" + nome + "” em " + mae.getNome() + ".";
        throw regra(mensagem, "NOME_REPETIDO").com("campo", "nome");
    }
    private String nome(String bruto) { String nome = TextoComparavel.limparEspacos(bruto == null ? "" : bruto); if (nome.isEmpty()) throw new CampoInvalidoException("nome", "Dê um nome à categoria."); return nome; }
    private RegraDeNegocioException regra(String detalhe, String codigo) { return new RegraDeNegocioException(detalhe, codigo); }
    private LocalDate hoje() { return LocalDate.now(clock); }
    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }
}
