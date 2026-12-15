package com.dayflow.metas.interno.dto;

import java.time.Instant;

import com.dayflow.metas.interno.Ilustracao;

public record SonhoResponse(Long id, Long espacoId, String nome, String descricao, Ilustracao ilustracao,
                            Instant criadoEm, Instant atualizadoEm) {
}
