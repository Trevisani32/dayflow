package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "orcamentos")
public class LimiteDoOrcamento {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "espaco_id", nullable = false) private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false) private Long criadoPor;
    @Column(name = "categoria_id", nullable = false, updatable = false) private Long categoriaId;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal limite;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;
    protected LimiteDoOrcamento() { }
    public static LimiteDoOrcamento novo(Long espacoId, Long criadoPor, Long categoriaId, BigDecimal limite, Instant agora) {
        LimiteDoOrcamento item = new LimiteDoOrcamento();
        item.espacoId = espacoId; item.criadoPor = criadoPor; item.categoriaId = categoriaId; item.limite = limite;
        item.criadoEm = agora; item.atualizadoEm = agora; return item;
    }
    public void mudar(BigDecimal limite, Instant agora) { this.limite = limite; this.atualizadoEm = agora; }
    Long getId() { return id; } Long getEspacoId() { return espacoId; } Long getCategoriaId() { return categoriaId; }
    BigDecimal getLimite() { return limite; } Instant getAtualizadoEm() { return atualizadoEm; }
}
