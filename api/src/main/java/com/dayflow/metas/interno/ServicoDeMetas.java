package com.dayflow.metas.interno;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.metas.interno.dto.EtapaRequest;
import com.dayflow.metas.interno.dto.EtapaResponse;
import com.dayflow.metas.interno.dto.MarcacaoDaEtapaRequest;
import com.dayflow.metas.interno.dto.MetaComRegistrosResponse;
import com.dayflow.metas.interno.dto.MetaEncontradaResponse;
import com.dayflow.metas.interno.dto.MetaRequest;
import com.dayflow.metas.interno.dto.MetaResponse;
import com.dayflow.metas.interno.dto.NovaMetaRequest;
import com.dayflow.metas.interno.dto.RegistroRequest;
import com.dayflow.metas.interno.dto.RegistroResponse;
import com.dayflow.metas.interno.dto.SituacaoRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeMetas {

    private static final int MAXIMO_DE_METAS = 200;
    private static final int MAXIMO_DE_ETAPAS = 50;
    private static final int MAXIMO_DE_REGISTROS = 1000;
    private final MetaRepository metas;
    private final SonhoRepository sonhos;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;

    public ServicoDeMetas(MetaRepository metas, SonhoRepository sonhos, EspacosDoUsuario espacos,
                          AcessoAoEspaco acesso, Clock clock) {
        this.metas = metas;
        this.sonhos = sonhos;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<MetaResponse> dosEspacos(Long usuarioId, List<Long> pedidos) {
        validarEspacos(pedidos);
        List<Meta> lista = metas.dosEspacos(espacos.filtro(usuarioId, pedidos));
        Map<Long, BigDecimal> atuais = valores(lista);
        return lista.stream().map(meta -> resposta(meta, atuais.get(meta.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public List<MetaEncontradaResponse> buscar(Long usuarioId, String termo) {
        String limpo = TextoComparavel.limparEspacos(termo == null ? "" : termo);
        if (limpo.isEmpty()) return List.of();
        if (limpo.length() > 100) throw new CampoInvalidoException("termo", "Use no máximo 100 caracteres.");
        List<Long> ativos = espacos.ativos(usuarioId).stream().map(EspacoResumo::id).toList();
        if (ativos.isEmpty()) return List.of();
        String padrao = "%" + escapar(TextoComparavel.chave(limpo)) + "%";
        List<Encontrado> encontrados = new ArrayList<>();
        metas.buscar(ativos, padrao, PageRequest.of(0, 8)).forEach(meta -> encontrados.add(Encontrado.meta(meta)));
        sonhos.buscar(ativos, padrao, PageRequest.of(0, 8)).forEach(sonho -> encontrados.add(Encontrado.sonho(sonho)));
        return encontrados.stream().sorted(Comparator.comparing(Encontrado::atualizadoEm).reversed()
                        .thenComparing(encontrado -> encontrado.sonho() ? 0 : 1)
                        .thenComparing(Encontrado::id, Comparator.reverseOrder()))
                .limit(8).map(Encontrado::resposta).toList();
    }

    @Transactional(readOnly = true)
    public MetaResponse obter(Long usuarioId, Long id) {
        return resposta(doUsuarioPorId(id, espacos.filtro(usuarioId, List.of())));
    }

    @Transactional(readOnly = true)
    public List<RegistroResponse> registros(Long usuarioId, Long id) {
        Meta meta = doUsuarioPorId(id, espacos.filtro(usuarioId, List.of()));
        if (meta.getMedida() == Medida.ETAPAS) return List.of();
        return meta.registrosEmOrdem().stream().map(this::resposta).toList();
    }

    @Transactional
    public MetaResponse criar(Long usuarioId, NovaMetaRequest pedido) {
        String titulo = normalizarTitulo(pedido.titulo());
        validarPrazo(pedido.prazo());
        List<String> etapas = List.of();
        String unidade = null;
        BigDecimal inicial = null;
        if (pedido.medida() == Medida.ETAPAS) {
            etapas = normalizarEtapas(pedido.etapas());
        } else if (pedido.medida() == Medida.NUMERO) {
            if (pedido.alvo() == null) throw alvoObrigatorio();
            unidade = normalizarUnidade(pedido.unidade());
            inicial = pedido.valorInicial() == null ? BigDecimal.ZERO : pedido.valorInicial();
        }
        metas.travar(usuarioId);
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirSonho(usuarioId, pedido.sonhoId(), pedido.espacoId());
        exigirLimite(pedido.espacoId());
        Meta meta = pedido.medida() == Medida.ETAPAS
                ? Meta.porEtapas(pedido.espacoId(), usuarioId, pedido.sonhoId(), titulo, pedido.prazo(), etapas, agora())
                : Meta.numerica(pedido.espacoId(), usuarioId, pedido.sonhoId(), titulo, pedido.prazo(), unidade,
                        pedido.alvo(), inicial, hoje(), agora());
        metas.save(meta);
        metas.flush();
        return resposta(meta);
    }

    @Transactional
    public MetaResponse editar(Long usuarioId, Long id, MetaRequest pedido) {
        String titulo = normalizarTitulo(pedido.titulo());
        validarPrazo(pedido.prazo());
        Meta meta = paraAlterar(usuarioId, id);
        String unidade = null;
        BigDecimal alvo = null;
        if (meta.getMedida() == Medida.NUMERO) {
            if (pedido.alvo() == null) throw alvoObrigatorio();
            unidade = normalizarUnidade(pedido.unidade());
            alvo = pedido.alvo();
        }
        boolean mudaEspaco = !meta.getEspacoId().equals(pedido.espacoId());
        if (mudaEspaco) {
            acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        }
        exigirSonho(usuarioId, pedido.sonhoId(), pedido.espacoId());
        if (mudaEspaco) {
            exigirLimite(pedido.espacoId());
        }
        meta.alterar(pedido.espacoId(), pedido.sonhoId(), titulo, pedido.prazo(), unidade, alvo, agora());
        return resposta(meta);
    }

    @Transactional
    public MetaResponse mudarSituacao(Long usuarioId, Long id, SituacaoRequest pedido) {
        Meta meta = paraAlterar(usuarioId, id);
        meta.mudarSituacao(pedido.situacao(), agora());
        return resposta(meta);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        metas.delete(paraAlterar(usuarioId, id));
    }

    @Transactional
    public MetaResponse adicionarEtapa(Long usuarioId, Long id, EtapaRequest pedido) {
        String texto = normalizarEtapa(pedido.texto());
        Meta meta = paraAlterar(usuarioId, id);
        if (meta.quantidadeDeEtapas() >= MAXIMO_DE_ETAPAS) {
            throw new RegraDeNegocioException("A meta pode ter no máximo 50 etapas.", "LIMITE_DE_ETAPAS");
        }
        meta.adicionarEtapa(texto, agora());
        metas.flush();
        return resposta(meta);
    }

    @Transactional
    public MetaResponse marcarEtapa(Long usuarioId, Long id, Long etapaId, MarcacaoDaEtapaRequest pedido) {
        Meta meta = paraAlterar(usuarioId, id);
        meta.marcarEtapa(etapaId, pedido.feito(), agora());
        return resposta(meta);
    }

    @Transactional
    public MetaResponse removerEtapa(Long usuarioId, Long id, Long etapaId) {
        Meta meta = paraAlterar(usuarioId, id);
        meta.removerEtapa(etapaId, agora());
        return resposta(meta);
    }

    @Transactional
    public MetaComRegistrosResponse registrar(Long usuarioId, Long id, RegistroRequest pedido) {
        if (pedido.data().isAfter(hoje())) {
            throw new CampoInvalidoException("data", "Escolha hoje ou uma data passada.");
        }
        if (pedido.data().getYear() < 2000) {
            throw new CampoInvalidoException("data", "Escolha uma data a partir de 2000.");
        }
        Meta meta = paraAlterar(usuarioId, id);
        if (!meta.temRegistroEm(pedido.data()) && meta.quantidadeDeRegistros() >= MAXIMO_DE_REGISTROS) {
            throw new RegraDeNegocioException("A meta pode ter no máximo 1000 registros.", "LIMITE_DE_REGISTROS");
        }
        meta.registrar(pedido.data(), pedido.valor(), agora());
        metas.flush();
        return respostaComRegistros(meta);
    }

    @Transactional
    public MetaComRegistrosResponse removerRegistro(Long usuarioId, Long id, Long registroId) {
        Meta meta = paraAlterar(usuarioId, id);
        meta.removerRegistro(registroId, agora());
        return respostaComRegistros(meta);
    }

    private Meta paraAlterar(Long usuarioId, Long id) {
        metas.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Meta meta = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, meta.getEspacoId(), "espacoId");
        return meta;
    }

    private Meta doUsuarioPorId(Long id, Collection<Long> espacos) {
        return metas.doUsuarioPorId(id, espacos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Meta não encontrada."));
    }

    private void exigirSonho(Long usuarioId, Long sonhoId, Long espacoId) {
        if (sonhoId == null) return;
        Sonho sonho = sonhos.doUsuarioPorId(sonhoId, espacos.filtro(usuarioId, List.of()))
                .orElseThrow(() -> new RegraDeNegocioException("Sonho não encontrado.", "SONHO_INVALIDO")
                        .com("campo", "sonhoId"));
        if (!sonho.getEspacoId().equals(espacoId)) {
            throw new RegraDeNegocioException("Escolha um sonho do mesmo espaço da meta.", "SONHO_DE_OUTRO_ESPACO")
                    .com("campo", "sonhoId");
        }
    }

    private Map<Long, BigDecimal> valores(List<Meta> lista) {
        List<Long> ids = lista.stream().filter(meta -> meta.getMedida() == Medida.NUMERO).map(Meta::getId).toList();
        if (ids.isEmpty()) return Map.of();
        return metas.valoresAtuais(ids).stream().collect(Collectors.toMap(linha -> (Long) linha[0], linha -> (BigDecimal) linha[1]));
    }

    private String normalizarTitulo(String bruto) {
        String titulo = TextoComparavel.limparEspacos(bruto == null ? "" : bruto);
        if (titulo.isEmpty()) throw new CampoInvalidoException("titulo", "Escreva a meta.");
        return titulo;
    }

    private List<String> normalizarEtapas(List<String> brutas) {
        List<String> etapas = new ArrayList<>();
        if (brutas != null) {
            for (String bruta : brutas) {
                String etapa = TextoComparavel.limparEspacos(bruta == null ? "" : bruta);
                if (etapa.isEmpty()) continue;
                if (etapa.length() > 200) {
                    throw new CampoInvalidoException("etapas", "Cada etapa tem no máximo 200 caracteres.");
                }
                etapas.add(etapa);
            }
        }
        if (etapas.isEmpty()) throw new CampoInvalidoException("etapas", "Escreva pelo menos uma etapa.");
        if (etapas.size() > MAXIMO_DE_ETAPAS) {
            throw new CampoInvalidoException("etapas", "Use no máximo 50 etapas.");
        }
        return etapas;
    }

    private String normalizarUnidade(String bruta) {
        String unidade = TextoComparavel.limparEspacos(bruta == null ? "" : bruta);
        return unidade.isEmpty() ? "vezes" : unidade;
    }

    private String normalizarEtapa(String bruta) {
        String texto = TextoComparavel.limparEspacos(bruta == null ? "" : bruta);
        if (texto.isEmpty()) throw new CampoInvalidoException("texto", "Escreva a etapa.");
        return texto;
    }

    private void validarPrazo(LocalDate prazo) {
        if (prazo != null && (prazo.getYear() < 2000 || prazo.getYear() > 2100)) {
            throw new CampoInvalidoException("prazo", "Escolha uma data entre 2000 e 2100.");
        }
    }

    private void validarEspacos(List<Long> pedidos) {
        if (pedidos == null || pedidos.isEmpty() || pedidos.stream().anyMatch(java.util.Objects::isNull)) {
            throw new CampoInvalidoException("espacos", "Escolha ao menos um espaço.");
        }
    }

    private void exigirLimite(Long espacoId) {
        if (metas.noEspaco(espacoId) >= MAXIMO_DE_METAS) {
            throw new RegraDeNegocioException("Esse espaço já tem 200 metas. Exclua algumas antes.", "LIMITE_DE_METAS");
        }
    }

    private CampoInvalidoException alvoObrigatorio() {
        return new CampoInvalidoException("alvo", "Informe o alvo, por exemplo 12.");
    }

    private String escapar(String texto) { return texto.replace("!", "!!").replace("%", "!%").replace("_", "!_"); }
    private LocalDate hoje() { return LocalDate.now(clock); }
    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }

    private MetaResponse resposta(Meta meta) {
        BigDecimal atual = meta.getMedida() == Medida.NUMERO
                ? meta.registrosEmOrdem().getLast().getValor() : null;
        return resposta(meta, atual);
    }

    private MetaResponse resposta(Meta meta, BigDecimal valorAtual) {
        List<EtapaResponse> etapas = meta.getMedida() == Medida.ETAPAS
                ? meta.etapasEmOrdem().stream().map(etapa -> new EtapaResponse(etapa.getId(), etapa.getTexto(), etapa.isFeito())).toList()
                : List.of();
        return new MetaResponse(meta.getId(), meta.getEspacoId(), meta.getSonhoId(), meta.getTitulo(), meta.getPrazo(),
                meta.getMedida(), meta.getSituacao(), meta.getUnidade(), meta.getAlvo(), valorAtual, etapas,
                meta.getCriadoEm(), meta.getAtualizadoEm());
    }

    private RegistroResponse resposta(RegistroDaMeta registro) {
        return new RegistroResponse(registro.getId(), registro.getData(), registro.getValor());
    }

    private MetaComRegistrosResponse respostaComRegistros(Meta meta) {
        List<RegistroResponse> registros = meta.registrosEmOrdem().stream().map(this::resposta).toList();
        return new MetaComRegistrosResponse(resposta(meta, registros.getLast().valor()), registros);
    }

    private record Encontrado(boolean sonho, Long id, Long espacoId, String titulo, SituacaoDaMeta situacao,
                              Instant atualizadoEm) {
        static Encontrado meta(Meta meta) {
            return new Encontrado(false, meta.getId(), meta.getEspacoId(), meta.getTitulo(), meta.getSituacao(), meta.getAtualizadoEm());
        }

        static Encontrado sonho(Sonho sonho) {
            return new Encontrado(true, sonho.getId(), sonho.getEspacoId(), sonho.getNome(), null, sonho.getAtualizadoEm());
        }

        MetaEncontradaResponse resposta() {
            return new MetaEncontradaResponse(sonho ? "SONHO" : "META", id, espacoId, titulo, situacao);
        }
    }
}
