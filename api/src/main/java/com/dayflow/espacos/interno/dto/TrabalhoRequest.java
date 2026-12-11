package com.dayflow.espacos.interno.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TrabalhoRequest(@NotBlank(message = "Dê um nome ao trabalho.")
                              @Size(max = 30, message = "Use no máximo 30 caracteres.") String nome,
                              @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Escolha uma cor válida.") String cor) { }
