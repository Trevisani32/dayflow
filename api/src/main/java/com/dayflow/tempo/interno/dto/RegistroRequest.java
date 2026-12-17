package com.dayflow.tempo.interno.dto;

import java.time.LocalDate;

public record RegistroRequest(Integer minutos, LocalDate dia, Long espacoId, Long atividadeId) {
}
