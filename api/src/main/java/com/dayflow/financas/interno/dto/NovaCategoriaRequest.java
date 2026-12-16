package com.dayflow.financas.interno.dto;

import com.dayflow.financas.interno.TipoFinanceiro;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NovaCategoriaRequest(@NotNull(message = "Escolha o espaço.") Long espacoId,
                                   @NotNull(message = "Escolha o tipo da categoria.") TipoFinanceiro tipo,
                                   Long maeId,
                                   @NotNull(message = "Dê um nome à categoria.") @Size(max = 60, message = "Use no máximo 60 caracteres.") String nome) { }
