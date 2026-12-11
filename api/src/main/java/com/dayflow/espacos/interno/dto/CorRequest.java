package com.dayflow.espacos.interno.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CorRequest(@NotBlank(message = "Escolha uma cor válida.")
                         @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Escolha uma cor válida.") String cor) { }
