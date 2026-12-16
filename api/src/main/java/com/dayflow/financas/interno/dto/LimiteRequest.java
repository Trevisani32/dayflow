package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

public record LimiteRequest(@NotNull(message = "Escolha a categoria.") Long categoriaId,
                            @NotNull(message = "Informe um valor, por exemplo 500,00, ou deixe em branco.") @DecimalMin(value = "0.01", message = "Informe um valor maior que zero.") @DecimalMax(value = "1000000000", message = "Use um valor de até R$ 1.000.000.000,00.") @Digits(integer = 10, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal limite) { }
