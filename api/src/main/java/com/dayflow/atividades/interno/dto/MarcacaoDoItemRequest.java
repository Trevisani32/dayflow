package com.dayflow.atividades.interno.dto;

import jakarta.validation.constraints.NotNull;

public record MarcacaoDoItemRequest(@NotNull(message = "Diga se o item está feito.") Boolean feito) {
}
