package com.dayflow.financas.interno;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "financas_preparadas")
public class FinancasPreparadas {
    @Id @Column(name = "espaco_id") private Long espacoId;
    @Column(name = "preparado_em", nullable = false) private Instant preparadoEm;
    protected FinancasPreparadas() { }
    public static FinancasPreparadas agora(Long espacoId, Instant agora) {
        FinancasPreparadas preparadas = new FinancasPreparadas(); preparadas.espacoId = espacoId; preparadas.preparadoEm = agora; return preparadas;
    }
}
