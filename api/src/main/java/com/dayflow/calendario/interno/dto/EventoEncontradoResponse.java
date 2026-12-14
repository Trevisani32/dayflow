package com.dayflow.calendario.interno.dto;

import java.time.LocalDate;

public record EventoEncontradoResponse(Long id, Long espacoId, String titulo, LocalDate dia) {
}
