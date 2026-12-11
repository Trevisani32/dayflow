package com.dayflow.atividades.interno.dto;

import com.dayflow.atividades.interno.ColunaDaAtividade;

public record AtividadeEncontradaResponse(Long id, Long espacoId, String titulo, ColunaDaAtividade coluna) {
}
