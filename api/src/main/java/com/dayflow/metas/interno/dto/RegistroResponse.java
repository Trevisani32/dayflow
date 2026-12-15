package com.dayflow.metas.interno.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RegistroResponse(Long id, LocalDate data, BigDecimal valor) {
}
