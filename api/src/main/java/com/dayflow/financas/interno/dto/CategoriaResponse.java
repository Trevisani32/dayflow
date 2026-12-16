package com.dayflow.financas.interno.dto;

import com.dayflow.financas.interno.TipoFinanceiro;

public record CategoriaResponse(Long id, Long espacoId, TipoFinanceiro tipo, Long maeId, String nome, boolean arquivada, UsoDaCategoriaResponse uso) { }
