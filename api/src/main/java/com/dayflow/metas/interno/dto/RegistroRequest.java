package com.dayflow.metas.interno.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

public record RegistroRequest(
        @NotNull(message = "Escolha a data.") LocalDate data,
        @NotNull(message = "Informe um número, por exemplo 3.")
        @DecimalMin(value = "0", message = "Informe um número a partir de zero.")
        @DecimalMax(value = "1000000000", message = "Use um número de até 1.000.000.000.")
        @Digits(integer = 10, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valor) {
}
