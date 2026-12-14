package com.dayflow.avisos.interno.dto;

import jakarta.validation.constraints.NotNull;

public record FixadoRequest(@NotNull(message = "Diga se o aviso fica fixado.") Boolean fixado) {
}
