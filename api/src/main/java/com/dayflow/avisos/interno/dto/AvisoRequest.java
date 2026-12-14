package com.dayflow.avisos.interno.dto;

import java.time.LocalDate;

import com.dayflow.avisos.interno.CorDoAviso;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AvisoRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Escreva o recado.") @Size(max = 160, message = "Use no máximo 160 caracteres.") String texto,
        @NotNull(message = "Escolha uma cor.") CorDoAviso cor,
        @NotNull(message = "Diga se o aviso fica fixado.") Boolean fixado,
        LocalDate validade) {
}
