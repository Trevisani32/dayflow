package com.dayflow.listas.interno.dto;

import jakarta.validation.constraints.NotNull;

public record MarcacaoDoItemDaListaRequest(@NotNull(message = "Diga se o item está feito.") Boolean feito) {
}
