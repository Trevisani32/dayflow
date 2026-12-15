package com.dayflow.metas.interno;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "metas")
public class Meta {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(name = "sonho_id")
    private Long sonhoId;
    @Column(nullable = false, length = 80)
    private String titulo;
    @Column(name = "titulo_busca", nullable = false, length = 160)
    private String tituloBusca;
    private LocalDate prazo;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 6, updatable = false)
    private Medida medida;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SituacaoDaMeta situacao;
    @Column(length = 20)
    private String unidade;
    @Column(precision = 12, scale = 2)
    private BigDecimal alvo;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;
    @OneToMany(mappedBy = "meta", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("posicao ASC, id ASC")
    @BatchSize(size = 100)
    private List<EtapaDaMeta> etapas = new ArrayList<>();
    @OneToMany(mappedBy = "meta", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("data ASC")
    private List<RegistroDaMeta> registros = new ArrayList<>();

    protected Meta() {
    }

    static Meta porEtapas(Long espacoId, Long criadoPor, Long sonhoId, String titulo, LocalDate prazo,
                          List<String> etapas, Instant agora) {
        Meta meta = nova(espacoId, criadoPor, sonhoId, titulo, prazo, Medida.ETAPAS, agora);
        for (int posicao = 0; posicao < etapas.size(); posicao++) {
            meta.etapas.add(new EtapaDaMeta(meta, etapas.get(posicao), posicao, agora));
        }
        return meta;
    }

    static Meta numerica(Long espacoId, Long criadoPor, Long sonhoId, String titulo, LocalDate prazo,
                         String unidade, BigDecimal alvo, BigDecimal valorInicial, LocalDate hoje, Instant agora) {
        Meta meta = nova(espacoId, criadoPor, sonhoId, titulo, prazo, Medida.NUMERO, agora);
        meta.unidade = unidade;
        meta.alvo = alvo;
        meta.registros.add(new RegistroDaMeta(meta, hoje, valorInicial, agora));
        return meta;
    }

    private static Meta nova(Long espacoId, Long criadoPor, Long sonhoId, String titulo, LocalDate prazo,
                             Medida medida, Instant agora) {
        Meta meta = new Meta();
        meta.espacoId = espacoId;
        meta.criadoPor = criadoPor;
        meta.sonhoId = sonhoId;
        meta.titulo = titulo;
        meta.tituloBusca = TextoComparavel.chave(titulo);
        meta.prazo = prazo;
        meta.medida = medida;
        meta.situacao = SituacaoDaMeta.ATIVA;
        meta.criadoEm = agora;
        meta.atualizadoEm = agora;
        return meta;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    Long getSonhoId() { return sonhoId; }
    String getTitulo() { return titulo; }
    String getTituloBusca() { return tituloBusca; }
    LocalDate getPrazo() { return prazo; }
    Medida getMedida() { return medida; }
    SituacaoDaMeta getSituacao() { return situacao; }
    String getUnidade() { return unidade; }
    BigDecimal getAlvo() { return alvo; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }

    void alterar(Long espacoId, Long sonhoId, String titulo, LocalDate prazo, String unidade, BigDecimal alvo,
                 Instant agora) {
        this.espacoId = espacoId;
        this.sonhoId = sonhoId;
        this.titulo = titulo;
        this.tituloBusca = TextoComparavel.chave(titulo);
        this.prazo = prazo;
        if (medida == Medida.NUMERO) {
            this.unidade = unidade;
            this.alvo = alvo;
        }
        this.atualizadoEm = agora;
    }

    void mudarSituacao(SituacaoDaMeta situacao, Instant agora) {
        this.situacao = situacao;
        this.atualizadoEm = agora;
    }

    int quantidadeDeEtapas() { return etapas.size(); }

    void adicionarEtapa(String texto, Instant agora) {
        exigirMedida(Medida.ETAPAS);
        int proximaPosicao = etapas.stream().map(EtapaDaMeta::getPosicao).max(Comparator.naturalOrder())
                .map(posicao -> posicao + 1).orElse(0);
        etapas.add(new EtapaDaMeta(this, texto, proximaPosicao, agora));
        atualizadoEm = agora;
    }

    void marcarEtapa(Long etapaId, boolean feito, Instant agora) {
        exigirMedida(Medida.ETAPAS);
        etapa(etapaId).marcar(feito);
        atualizadoEm = agora;
    }

    void removerEtapa(Long etapaId, Instant agora) {
        exigirMedida(Medida.ETAPAS);
        EtapaDaMeta etapa = etapa(etapaId);
        if (etapas.size() == 1) {
            throw new RegraDeNegocioException("A meta precisa de pelo menos uma etapa.", "ULTIMA_ETAPA");
        }
        etapas.remove(etapa);
        atualizadoEm = agora;
    }

    List<EtapaDaMeta> etapasEmOrdem() {
        return etapas.stream().sorted(Comparator.comparingInt(EtapaDaMeta::getPosicao)
                .thenComparing(EtapaDaMeta::getId, Comparator.nullsLast(Comparator.naturalOrder()))).toList();
    }

    boolean temRegistroEm(LocalDate data) {
        exigirMedida(Medida.NUMERO);
        return registros.stream().anyMatch(registro -> registro.getData().equals(data));
    }

    int quantidadeDeRegistros() { return registros.size(); }

    void registrar(LocalDate data, BigDecimal valor, Instant agora) {
        exigirMedida(Medida.NUMERO);
        registros.stream().filter(registro -> registro.getData().equals(data)).findFirst()
                .ifPresentOrElse(registro -> registro.substituir(valor, agora),
                        () -> registros.add(new RegistroDaMeta(this, data, valor, agora)));
        atualizadoEm = agora;
    }

    void removerRegistro(Long registroId, Instant agora) {
        exigirMedida(Medida.NUMERO);
        RegistroDaMeta registro = registro(registroId);
        if (registros.size() == 1) {
            throw new RegraDeNegocioException("A meta precisa de pelo menos um registro.", "ULTIMO_REGISTRO");
        }
        registros.remove(registro);
        atualizadoEm = agora;
    }

    List<RegistroDaMeta> registrosEmOrdem() {
        return registros.stream().sorted(Comparator.comparing(RegistroDaMeta::getData)
                .thenComparing(RegistroDaMeta::getId, Comparator.nullsLast(Comparator.naturalOrder()))).toList();
    }

    private void exigirMedida(Medida esperada) {
        if (medida == esperada) return;
        if (esperada == Medida.ETAPAS) {
            throw new RegraDeNegocioException("Essa meta é medida por número.", "MEDIDA_POR_NUMERO");
        }
        throw new RegraDeNegocioException("Essa meta é medida por etapas.", "MEDIDA_POR_ETAPAS");
    }

    private EtapaDaMeta etapa(Long etapaId) {
        return etapas.stream().filter(etapa -> etapaId.equals(etapa.getId())).findFirst()
                .orElseThrow(() -> new RecursoNaoEncontradoException("Etapa não encontrada."));
    }

    private RegistroDaMeta registro(Long registroId) {
        return registros.stream().filter(registro -> registroId.equals(registro.getId())).findFirst()
                .orElseThrow(() -> new RecursoNaoEncontradoException("Registro não encontrado."));
    }
}
