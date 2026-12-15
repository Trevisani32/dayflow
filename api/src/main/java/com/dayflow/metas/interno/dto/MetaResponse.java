package com.dayflow.metas.interno.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.metas.interno.Medida;
import com.dayflow.metas.interno.SituacaoDaMeta;

public record MetaResponse(Long id, Long espacoId, Long sonhoId, String titulo, LocalDate prazo, Medida medida,
                           SituacaoDaMeta situacao, String unidade, BigDecimal alvo, BigDecimal valorAtual,
                           List<EtapaResponse> etapas, Instant criadoEm, Instant atualizadoEm) {
}
