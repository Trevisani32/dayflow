package com.dayflow.metas.interno;

import java.time.Instant;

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
@Table(name = "sonhos")
public class Sonho {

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
    @Column(length = 160)
    private String descricao;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private Ilustracao ilustracao;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected Sonho() {
    }

    Sonho(Long espacoId, Long criadoPor, String nome, String descricao, Ilustracao ilustracao, Instant agora) {
        this.espacoId = espacoId;
        this.criadoPor = criadoPor;
        this.nome = nome;
        this.nomeBusca = TextoComparavel.chave(nome);
        this.descricao = descricao;
        this.ilustracao = ilustracao;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    String getNome() { return nome; }
    String getNomeBusca() { return nomeBusca; }
    String getDescricao() { return descricao; }
    Ilustracao getIlustracao() { return ilustracao; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }

    void alterar(Long espacoId, String nome, String descricao, Ilustracao ilustracao, Instant agora) {
        this.espacoId = espacoId;
        this.nome = nome;
        this.nomeBusca = TextoComparavel.chave(nome);
        this.descricao = descricao;
        this.ilustracao = ilustracao;
        this.atualizadoEm = agora;
    }
}
