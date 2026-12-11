package com.dayflow.atividades.interno.dto;

import com.dayflow.atividades.interno.ColunaDaAtividade;
import jakarta.validation.constraints.NotNull;

public record MoverRequest(@NotNull(message = "Escolha a coluna.") ColunaDaAtividade coluna, Long antesDe) {
}
