package com.dayflow.metas.interno;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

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
@Table(name = "meta_registros")
public class RegistroDaMeta {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "meta_id", nullable = false)
    private Meta meta;
    @Column(nullable = false)
    private LocalDate data;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal valor;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected RegistroDaMeta() {
    }

    RegistroDaMeta(Meta meta, LocalDate data, BigDecimal valor, Instant agora) {
        this.meta = meta;
        this.data = data;
        this.valor = valor;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    LocalDate getData() { return data; }
    BigDecimal getValor() { return valor; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }
    void substituir(BigDecimal valor, Instant agora) { this.valor = valor; this.atualizadoEm = agora; }
}
