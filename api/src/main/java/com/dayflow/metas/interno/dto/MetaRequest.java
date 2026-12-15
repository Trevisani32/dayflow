package com.dayflow.metas.interno.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record MetaRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Escreva a meta.") @Size(max = 80, message = "Use no máximo 80 caracteres.") String titulo,
        LocalDate prazo,
        Long sonhoId,
        @Size(max = 20, message = "Use no máximo 20 caracteres.") String unidade,
        @DecimalMin(value = "0.01", message = "Informe um alvo maior que zero.")
        @DecimalMax(value = "1000000000", message = "Use um alvo de até 1.000.000.000.")
        @Digits(integer = 10, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal alvo) {
}
