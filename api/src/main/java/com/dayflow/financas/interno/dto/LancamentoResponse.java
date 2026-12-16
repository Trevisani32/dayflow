package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.financas.interno.TipoFinanceiro;

public record LancamentoResponse(Long id, Long espacoId, TipoFinanceiro tipo, BigDecimal valor, LocalDate data, Long categoriaId, String descricao, Long contaFixaId, String mesDaConta, Instant criadoEm, Instant atualizadoEm) { }
