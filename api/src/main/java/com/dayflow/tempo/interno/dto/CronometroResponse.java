package com.dayflow.tempo.interno.dto;

import java.time.Instant;

public record CronometroResponse(Long espacoId, Long atividadeId, String atividadeTitulo, Instant iniciadoEm) {
}
