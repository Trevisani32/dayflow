package com.dayflow.metas.interno.dto;

import jakarta.validation.constraints.NotNull;

public record MarcacaoDaEtapaRequest(@NotNull(message = "Diga se a etapa está feita.") Boolean feito) {
}
