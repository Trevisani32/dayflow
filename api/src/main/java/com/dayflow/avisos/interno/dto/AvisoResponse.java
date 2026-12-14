package com.dayflow.avisos.interno.dto;

import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.avisos.interno.CorDoAviso;

public record AvisoResponse(Long id, Long espacoId, String texto, CorDoAviso cor, boolean fixado,
                            LocalDate validade, Instant criadoEm, Instant atualizadoEm) {
}
