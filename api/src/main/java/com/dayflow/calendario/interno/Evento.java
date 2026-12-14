package com.dayflow.calendario.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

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
@Table(name = "eventos")
class Evento {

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
    @Column(name = "data", nullable = false)
    private LocalDate data;
    private LocalTime inicio;
    private LocalTime fim;
    @Column(length = 120)
    private String local;
    @Column(length = 2000)
    private String descricao;
    @Enumerated(EnumType.STRING) @Column(length = 7)
    private Repeticao repeticao;
    @Column(name = "repete_ate")
    private LocalDate repeteAte;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected Evento() {
    }

    Evento(Long espacoId, Long criadoPor, DadosDoEvento dados, Instant agora) {
        this.espacoId = espacoId;
        this.criadoPor = criadoPor;
        copiar(dados);
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    Long getCriadoPor() { return criadoPor; }
    String getTitulo() { return titulo; }
    String getTituloBusca() { return tituloBusca; }
    LocalDate getData() { return data; }
    LocalTime getInicio() { return inicio; }
    LocalTime getFim() { return fim; }
    String getLocal() { return local; }
    String getDescricao() { return descricao; }
    Repeticao getRepeticao() { return repeticao; }
    LocalDate getRepeteAte() { return repeteAte; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getAtualizadoEm() { return atualizadoEm; }

    void alterar(Long novoEspacoId, DadosDoEvento dados, Instant agora) {
        espacoId = novoEspacoId;
        copiar(dados);
        atualizadoEm = agora;
    }

    private void copiar(DadosDoEvento dados) {
        titulo = dados.titulo();
        tituloBusca = TextoComparavel.chave(titulo);
        data = dados.data();
        inicio = dados.inicio();
        fim = dados.fim();
        local = dados.local();
        descricao = dados.descricao();
        repeticao = dados.repeticao();
        repeteAte = dados.repeteAte();
    }
}
