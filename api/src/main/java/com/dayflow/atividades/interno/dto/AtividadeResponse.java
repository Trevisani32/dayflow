package com.dayflow.atividades.interno.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.atividades.interno.ColunaDaAtividade;
import com.dayflow.atividades.interno.Prioridade;

public record AtividadeResponse(Long id, Long espacoId, String titulo, String descricao, LocalDate prazo,
                                String prazoHora, Prioridade prioridade, ColunaDaAtividade coluna,
                                List<String> etiquetas, List<ItemResponse> itens, Instant iniciadaEm,
                                Instant concluidaEm, Instant criadoEm, Instant atualizadoEm) {
}
