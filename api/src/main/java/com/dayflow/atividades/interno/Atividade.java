package com.dayflow.atividades.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "atividades")
public class Atividade {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(nullable = false, length = 120)
    private String titulo;
    @Column(name = "titulo_busca", nullable = false, length = 240)
    private String tituloBusca;
    @Column(length = 2000)
    private String descricao;
    private LocalDate prazo;
    @Column(name = "prazo_hora")
    private LocalTime prazoHora;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 5)
    private Prioridade prioridade;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7)
    private ColunaDaAtividade coluna;
    @Column(nullable = false)
    private long posicao;
    @Column(name = "iniciada_em")
    private Instant iniciadaEm;
    @Column(name = "concluida_em")
    private Instant concluidaEm;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;
    @ElementCollection
    @CollectionTable(name = "atividade_etiquetas", joinColumns = @JoinColumn(name = "atividade_id"))
    @OrderColumn(name = "posicao")
    @Column(name = "nome", nullable = false, length = 30)
    @BatchSize(size = 100)
    private List<String> etiquetas = new ArrayList<>();
    @OneToMany(mappedBy = "atividade", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("posicao ASC, id ASC")
    @BatchSize(size = 100)
    private List<ItemDaAtividade> itens = new ArrayList<>();

    protected Atividade() {
    }

    Atividade(Long espacoId, Long criadoPor, String titulo, String descricao, LocalDate prazo, LocalTime prazoHora,
              Prioridade prioridade, List<String> etiquetas, long posicao, Instant agora) {
        this.espacoId = espacoId;
        this.criadoPor = criadoPor;
        this.titulo = titulo;
        this.tituloBusca = TextoComparavel.chave(titulo);
        this.descricao = descricao;
        this.prazo = prazo;
        this.prazoHora = prazoHora;
        this.prioridade = prioridade;
        this.coluna = ColunaDaAtividade.A_FAZER;
        this.etiquetas.addAll(etiquetas);
        this.posicao = posicao;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    String getTitulo() { return titulo; }
    String getTituloBusca() { return tituloBusca; }
    String getDescricao() { return descricao; }
    LocalDate getPrazo() { return prazo; }
    LocalTime getPrazoHora() { return prazoHora; }
    Prioridade getPrioridade() { return prioridade; }
    ColunaDaAtividade getColuna() { return coluna; }
    long getPosicao() { return posicao; }
    Instant getIniciadaEm() { return iniciadaEm; }
    Instant getConcluidaEm() { return concluidaEm; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }
    List<String> getEtiquetas() { return List.copyOf(etiquetas); }
    List<ItemDaAtividade> getItens() { return List.copyOf(itens); }

    void editar(String titulo, String descricao, LocalDate prazo, LocalTime prazoHora, Prioridade prioridade,
                List<String> novasEtiquetas, Instant agora) {
        this.titulo = titulo;
        this.tituloBusca = TextoComparavel.chave(titulo);
        this.descricao = descricao;
        this.prazo = prazo;
        this.prazoHora = prazoHora;
        this.prioridade = prioridade;
        this.etiquetas.clear();
        this.etiquetas.addAll(novasEtiquetas);
        this.atualizadoEm = agora;
    }

    void moverPara(ColunaDaAtividade destino, long novaPosicao, Instant agora) {
        if (destino == ColunaDaAtividade.FAZENDO && iniciadaEm == null) {
            iniciadaEm = agora;
        }
        if (destino == ColunaDaAtividade.FEITO && coluna != ColunaDaAtividade.FEITO) {
            concluidaEm = agora;
        }
        if (destino != ColunaDaAtividade.FEITO) {
            concluidaEm = null;
        }
        coluna = destino;
        posicao = novaPosicao;
        atualizadoEm = agora;
    }

    void trocarEspaco(Long novoEspacoId, Instant agora) {
        this.espacoId = novoEspacoId;
        this.atualizadoEm = agora;
    }

    int quantidadeDeItens() { return itens.size(); }

    void adicionarItem(String texto, Instant agora) {
        int proximaPosicao = itens.stream().map(ItemDaAtividade::getPosicao).max(Comparator.naturalOrder()).map(posicao -> posicao + 1).orElse(0);
        itens.add(new ItemDaAtividade(this, texto, proximaPosicao, agora));
        atualizadoEm = agora;
    }

    void marcarItem(Long itemId, boolean feito, Instant agora) {
        ItemDaAtividade item = item(itemId);
        item.marcar(feito);
        atualizadoEm = agora;
    }

    void removerItem(Long itemId, Instant agora) {
        ItemDaAtividade item = item(itemId);
        itens.remove(item);
        atualizadoEm = agora;
    }

    private ItemDaAtividade item(Long itemId) {
        return itens.stream().filter(item -> item.getId().equals(itemId)).findFirst()
                .orElseThrow(() -> new RecursoNaoEncontradoException("Item não encontrado."));
    }
}
