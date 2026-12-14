package com.dayflow.listas.interno.dto;

import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NovaListaRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Dê um nome à lista.") @Size(max = 60, message = "Use no máximo 60 caracteres.") String nome,
        @Size(max = 100, message = "Use no máximo 100 itens.") List<String> itens) {
}
