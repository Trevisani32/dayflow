package com.dayflow.avisos.interno;

import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "avisos")
public class Aviso {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(nullable = false, length = 160)
    private String texto;
    @Column(name = "texto_busca", nullable = false, length = 320)
    private String textoBusca;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7)
    private CorDoAviso cor;
    @Column(nullable = false)
    private boolean fixado;
    private LocalDate validade;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected Aviso() {
    }

    Aviso(Long espacoId, Long criadoPor, String texto, CorDoAviso cor, boolean fixado, LocalDate validade, Instant agora) {
        this.espacoId = espacoId;
        this.criadoPor = criadoPor;
        this.texto = texto;
        this.textoBusca = TextoComparavel.chave(texto);
        this.cor = cor;
        this.fixado = fixado;
        this.validade = validade;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    String getTexto() { return texto; }
    String getTextoBusca() { return textoBusca; }
    CorDoAviso getCor() { return cor; }
    boolean isFixado() { return fixado; }
    LocalDate getValidade() { return validade; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }

    void alterar(Long espacoId, String texto, CorDoAviso cor, boolean fixado, LocalDate validade, Instant agora) {
        this.espacoId = espacoId;
        this.texto = texto;
        this.textoBusca = TextoComparavel.chave(texto);
        this.cor = cor;
        this.fixado = fixado;
        this.validade = validade;
        this.atualizadoEm = agora;
    }

    void fixar(boolean fixado, Instant agora) {
        this.fixado = fixado;
        this.atualizadoEm = agora;
    }

    boolean vigenteEm(LocalDate hoje) {
        return validade == null || !validade.isBefore(hoje);
    }
}
