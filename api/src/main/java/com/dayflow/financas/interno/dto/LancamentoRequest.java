package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.dayflow.financas.interno.TipoFinanceiro;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record LancamentoRequest(@NotNull(message = "Escolha o espaço.") Long espacoId,
                                @NotNull(message = "Escolha despesa ou receita.") TipoFinanceiro tipo,
                                @NotNull(message = "Informe um valor, por exemplo 120,50.") @DecimalMin(value = "0.01", message = "Informe um valor maior que zero.") @DecimalMax(value = "1000000000", message = "Use um valor de até R$ 1.000.000.000,00.") @Digits(integer = 10, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valor,
                                @NotNull(message = "Escolha a data.") LocalDate data,
                                @NotNull(message = "Escolha a categoria.") Long categoriaId,
                                @NotNull(message = "Escreva uma descrição.") @Size(max = 80, message = "Use no máximo 80 caracteres.") String descricao) { }
