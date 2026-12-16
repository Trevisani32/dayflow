package com.dayflow.tempo.interno.dto;

import java.time.Instant;

public record ParadaRequest(Instant iniciadoEm, Integer minutos, Long espacoId, Long atividadeId) {
}
