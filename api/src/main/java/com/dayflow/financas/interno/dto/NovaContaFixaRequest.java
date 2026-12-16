package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;

import com.dayflow.financas.interno.InicioDaConta;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NovaContaFixaRequest(@NotNull(message = "Escolha o espaço.") Long espacoId,
                                   @NotNull(message = "Escreva uma descrição.") @Size(max = 60, message = "Use no máximo 60 caracteres.") String descricao,
                                   @NotNull(message = "Informe um valor, por exemplo 120,50.") @DecimalMin(value = "0.01", message = "Informe um valor maior que zero.") @DecimalMax(value = "1000000000", message = "Use um valor de até R$ 1.000.000.000,00.") @Digits(integer = 10, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valor,
                                   Boolean valorVaria, @NotNull(message = "Escolha a categoria.") Long categoriaId,
                                   @NotNull(message = "Escolha um dia de 1 a 31.") @Min(value = 1, message = "Escolha um dia de 1 a 31.") @Max(value = 31, message = "Escolha um dia de 1 a 31.") Integer diaVencimento,
                                   @NotNull(message = "Escolha o primeiro vencimento.") InicioDaConta inicio, String ultimoMes) { }
