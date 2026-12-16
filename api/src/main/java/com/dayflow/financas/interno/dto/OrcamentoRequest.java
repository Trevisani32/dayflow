package com.dayflow.financas.interno.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record OrcamentoRequest(@NotNull(message = "Escolha o espaço.") Long espacoId,
                               @NotNull(message = "Envie a lista de limites.") @Size(max = 200, message = "Use no máximo 200 limites.") List<@Valid LimiteRequest> limites) { }
