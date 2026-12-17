package com.dayflow.tempo.interno;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "cronometros")
class Cronometro {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "atividade_id")
    private Long atividadeId;
    @Column(name = "iniciado_em", nullable = false, updatable = false)
    private Instant iniciadoEm;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected Cronometro() {
    }

    static Cronometro novo(Long criadoPor, Long espacoId, Long atividadeId, Instant iniciadoEm) {
        Cronometro cronometro = new Cronometro();
        cronometro.criadoPor = criadoPor;
        cronometro.espacoId = espacoId;
        cronometro.atividadeId = atividadeId;
        cronometro.iniciadoEm = iniciadoEm;
        cronometro.criadoEm = iniciadoEm;
        return cronometro;
    }

    Long getEspacoId() { return espacoId; }
    Long getAtividadeId() { return atividadeId; }
    Instant getIniciadoEm() { return iniciadoEm; }
}
