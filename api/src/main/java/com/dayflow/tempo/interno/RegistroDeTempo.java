package com.dayflow.tempo.interno;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "registros_de_tempo")
class RegistroDeTempo {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "espaco_id", nullable = false)
    private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;
    @Column(name = "atividade_id")
    private Long atividadeId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10)
    private OrigemDoRegistro origem;
    @Column(nullable = false)
    private LocalDate dia;
    @Column(nullable = false)
    private int minutos;
    private Instant inicio;
    private Instant fim;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected RegistroDeTempo() {
    }

    static RegistroDeTempo manual(Long espacoId, Long criadoPor, Long atividadeId, LocalDate dia, int minutos, Instant agora) {
        RegistroDeTempo registro = new RegistroDeTempo();
        registro.espacoId = espacoId;
        registro.criadoPor = criadoPor;
        registro.atividadeId = atividadeId;
        registro.origem = OrigemDoRegistro.MANUAL;
        registro.dia = dia;
        registro.minutos = minutos;
        registro.criadoEm = agora;
        registro.atualizadoEm = agora;
        return registro;
    }

    static RegistroDeTempo cronometro(Long espacoId, Long criadoPor, Long atividadeId, LocalDate dia, int minutos,
                                      Instant inicio, Instant agora) {
        RegistroDeTempo registro = manual(espacoId, criadoPor, atividadeId, dia, minutos, agora);
        registro.origem = OrigemDoRegistro.CRONOMETRO;
        registro.inicio = inicio;
        registro.fim = inicio.plusSeconds(minutos * 60L);
        return registro;
    }

    void editarManual(Long espacoId, Long atividadeId, LocalDate dia, int minutos, Instant agora) {
        this.espacoId = espacoId;
        this.atividadeId = atividadeId;
        this.dia = dia;
        this.minutos = minutos;
        this.atualizadoEm = agora;
    }

    void editarCronometro(Long espacoId, Long atividadeId, int minutos, Instant agora) {
        this.espacoId = espacoId;
        this.atividadeId = atividadeId;
        this.minutos = minutos;
        this.fim = inicio.plusSeconds(minutos * 60L);
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    Long getAtividadeId() { return atividadeId; }
    OrigemDoRegistro getOrigem() { return origem; }
    LocalDate getDia() { return dia; }
    int getMinutos() { return minutos; }
    Instant getInicio() { return inicio; }
    Instant getFim() { return fim; }
    Instant getCriadoEm() { return criadoEm; }
}
