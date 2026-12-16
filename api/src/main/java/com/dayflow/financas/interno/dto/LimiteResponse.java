package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;

public record LimiteResponse(Long categoriaId, Long espacoId, BigDecimal limite) { }
