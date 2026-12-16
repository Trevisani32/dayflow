package com.dayflow.financas.interno.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ContaFixaResponse(Long id, Long espacoId, String descricao, BigDecimal valor, boolean valorVaria, Long categoriaId, int diaVencimento, String primeiroMes, String ultimoMes, List<PagamentoResponse> pagamentos, Instant criadoEm, Instant atualizadoEm) { }
