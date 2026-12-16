package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;

public record MovimentoDoMesResponse(String mes, BigDecimal receitas, BigDecimal despesas) { }
