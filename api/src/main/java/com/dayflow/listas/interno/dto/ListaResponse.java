package com.dayflow.listas.interno.dto;

import java.time.Instant;
import java.util.List;

public record ListaResponse(Long id, Long espacoId, String nome, List<ItemDaListaResponse> itens,
                            Instant criadoEm, Instant atualizadoEm) {
}
