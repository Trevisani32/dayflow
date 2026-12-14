package com.dayflow.listas.interno;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "listas")
public class Lista {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(nullable = false, length = 60)
    private String nome;
    @Column(name = "nome_busca", nullable = false, length = 120)
    private String nomeBusca;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;
    @OneToMany(mappedBy = "lista", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("posicao ASC, id ASC")
    @BatchSize(size = 100)
    private List<ItemDaLista> itens = new ArrayList<>();

    protected Lista() {
    }

    Lista(Long espacoId, Long criadoPor, String nome, List<String> itens, Instant agora) {
        this.espacoId = espacoId;
        this.criadoPor = criadoPor;
        this.nome = nome;
        this.nomeBusca = TextoComparavel.chave(nome);
        this.criadoEm = agora;
        this.atualizadoEm = agora;
        for (int posicao = 0; posicao < itens.size(); posicao++) {
            this.itens.add(new ItemDaLista(this, itens.get(posicao), posicao, agora));
        }
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    String getNome() { return nome; }
    String getNomeBusca() { return nomeBusca; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }

    void alterar(Long espacoId, String nome, Instant agora) {
        this.espacoId = espacoId;
        this.nome = nome;
        this.nomeBusca = TextoComparavel.chave(nome);
        this.atualizadoEm = agora;
    }

    int quantidadeDeItens() {
        return itens.size();
    }

    void adicionarItem(String texto, Instant agora) {
        int proximaPosicao = itens.stream().map(ItemDaLista::getPosicao).max(Comparator.naturalOrder())
                .map(posicao -> posicao + 1).orElse(0);
        itens.add(new ItemDaLista(this, texto, proximaPosicao, agora));
        atualizadoEm = agora;
    }

    void marcarItem(Long itemId, boolean feito, Instant agora) {
        item(itemId).marcar(feito);
        atualizadoEm = agora;
    }

    void removerItem(Long itemId, Instant agora) {
        itens.remove(item(itemId));
        atualizadoEm = agora;
    }

    void desmarcarTudo(Instant agora) {
        itens.forEach(item -> item.marcar(false));
        atualizadoEm = agora;
    }

    void moverItem(Long itemId, Long antesDe, Instant agora) {
        ItemDaLista item = item(itemId);
        if (itemId.equals(antesDe)) {
            return;
        }
        List<ItemDaLista> ordem = new ArrayList<>(itensEmOrdem());
        ordem.remove(item);
        int indice = ordem.size();
        if (antesDe != null) {
            indice = indiceDo(antesDe, ordem);
        }
        ordem.add(indice, item);
        for (int posicao = 0; posicao < ordem.size(); posicao++) {
            ordem.get(posicao).posicionar(posicao);
        }
        atualizadoEm = agora;
    }

    List<ItemDaLista> itensEmOrdem() {
        return itens.stream().sorted(Comparator.comparingInt(ItemDaLista::getPosicao)
                .thenComparing(ItemDaLista::getId, Comparator.nullsLast(Comparator.naturalOrder()))).toList();
    }

    private int indiceDo(Long antesDe, List<ItemDaLista> ordem) {
        for (int indice = 0; indice < ordem.size(); indice++) {
            if (antesDe.equals(ordem.get(indice).getId())) {
                return indice;
            }
        }
        throw new RegraDeNegocioException("A lista mudou em outra aba ou aparelho. Atualizamos para você.",
                "LISTA_DESATUALIZADA").com("campo", "antesDe");
    }

    private ItemDaLista item(Long itemId) {
        return itens.stream().filter(item -> itemId.equals(item.getId())).findFirst()
                .orElseThrow(() -> new RecursoNaoEncontradoException("Item não encontrado."));
    }
}
