package com.dayflow.metas.interno.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EtapaRequest(
        @NotBlank(message = "Escreva a etapa.") @Size(max = 200, message = "Use no máximo 200 caracteres.") String texto) {
}
