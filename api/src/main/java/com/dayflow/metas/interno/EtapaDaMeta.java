package com.dayflow.metas.interno;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "meta_etapas")
public class EtapaDaMeta {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "meta_id", nullable = false)
    private Meta meta;
    @Column(nullable = false, length = 200)
    private String texto;
    @Column(nullable = false)
    private boolean feito;
    @Column(nullable = false)
    private int posicao;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected EtapaDaMeta() {
    }

    EtapaDaMeta(Meta meta, String texto, int posicao, Instant agora) {
        this.meta = meta;
        this.texto = texto;
        this.posicao = posicao;
        this.criadoEm = agora;
    }

    Long getId() { return id; }
    String getTexto() { return texto; }
    boolean isFeito() { return feito; }
    int getPosicao() { return posicao; }
    void marcar(boolean feito) { this.feito = feito; }
}
