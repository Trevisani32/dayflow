package com.dayflow.tempo.interno.dto;

import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.tempo.interno.OrigemDoRegistro;

public record RegistroResponse(Long id, Long espacoId, Long atividadeId, String atividadeTitulo,
                               OrigemDoRegistro origem, LocalDate dia, int minutos, Instant inicio,
                               Instant fim, Instant criadoEm) {
}
