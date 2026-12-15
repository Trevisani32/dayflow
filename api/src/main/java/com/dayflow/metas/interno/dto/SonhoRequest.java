package com.dayflow.metas.interno.dto;

import com.dayflow.metas.interno.Ilustracao;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SonhoRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Dê um nome ao sonho.") @Size(max = 60, message = "Use no máximo 60 caracteres.") String nome,
        @Size(max = 160, message = "Use no máximo 160 caracteres.") String descricao,
        @NotNull(message = "Escolha uma ilustração.") Ilustracao ilustracao) {
}
