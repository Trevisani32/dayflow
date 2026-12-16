package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;

public record UsoDaCategoriaResponse(long lancamentosNoMes, long contasFixas, BigDecimal limite, boolean emUso) { }
