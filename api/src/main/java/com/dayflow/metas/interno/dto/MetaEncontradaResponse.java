package com.dayflow.metas.interno.dto;

import com.dayflow.metas.interno.SituacaoDaMeta;

public record MetaEncontradaResponse(String tipo, Long id, Long espacoId, String titulo, SituacaoDaMeta situacao) {
}
