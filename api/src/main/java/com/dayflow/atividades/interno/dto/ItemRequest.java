package com.dayflow.atividades.interno.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ItemRequest(@NotBlank(message = "Escreva o item.") @Size(max = 200, message = "Use no máximo 200 caracteres.") String texto) {
}
