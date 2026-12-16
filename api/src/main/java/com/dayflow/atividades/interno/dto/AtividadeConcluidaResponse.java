package com.dayflow.atividades.interno.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record AtividadeConcluidaResponse(Long id, Long espacoId, String titulo, LocalDate prazo,
                                         List<String> etiquetas, Instant iniciadaEm, Instant concluidaEm,
                                         Instant criadoEm) {
}
