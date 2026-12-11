package com.dayflow.acesso.interno.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TokenDoLinkRequest(@NotBlank(message = "Informe o link.") @Size(max = 100, message = "Link inválido.") String token) { }
