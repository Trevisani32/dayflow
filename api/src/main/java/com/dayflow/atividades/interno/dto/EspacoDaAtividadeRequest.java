package com.dayflow.atividades.interno.dto;

import jakarta.validation.constraints.NotNull;

public record EspacoDaAtividadeRequest(@NotNull(message = "Escolha o espaço.") Long espacoId) {
}
