package com.dayflow.financas.interno.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NomeDaCategoriaRequest(@NotNull(message = "Dê um nome à categoria.") @Size(max = 60, message = "Use no máximo 60 caracteres.") String nome) { }
