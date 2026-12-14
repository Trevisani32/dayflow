package com.dayflow.calendario.interno.dto;

import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.calendario.interno.Repeticao;

public record EventoResponse(Long id, Long espacoId, String titulo, LocalDate data, String inicio, String fim,
                             String local, String descricao, Repeticao repeticao, LocalDate repeteAte,
                             Instant criadoEm, Instant atualizadoEm) {
}
