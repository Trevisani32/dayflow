package com.dayflow.calendario.interno.dto;

import java.time.LocalDate;

import com.dayflow.calendario.interno.Repeticao;

public record OcorrenciaResponse(Long eventoId, Long espacoId, String titulo, LocalDate data, String inicio,
                                 String fim, String local, Repeticao repeticao) {
}
