package com.dayflow.calendario.interno.dto;

import java.time.LocalDate;

import com.dayflow.calendario.interno.Repeticao;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EventoRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Dê um título ao evento.") @Size(max = 120, message = "Use no máximo 120 caracteres.") String titulo,
        @NotNull(message = "Escolha a data.") LocalDate data,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Use o formato HH:mm.") String inicio,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Use o formato HH:mm.") String fim,
        @Size(max = 120, message = "Use no máximo 120 caracteres.") String local,
        @Size(max = 2000, message = "Use no máximo 2000 caracteres.") String descricao,
        Repeticao repeticao,
        LocalDate repeteAte) {
}
