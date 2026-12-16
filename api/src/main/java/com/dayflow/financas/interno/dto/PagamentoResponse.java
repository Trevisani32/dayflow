package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PagamentoResponse(String mes, Long lancamentoId, BigDecimal valor, LocalDate data) { }
