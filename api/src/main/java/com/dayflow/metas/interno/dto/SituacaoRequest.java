package com.dayflow.metas.interno.dto;

import com.dayflow.metas.interno.SituacaoDaMeta;
import jakarta.validation.constraints.NotNull;

public record SituacaoRequest(@NotNull(message = "Escolha a situação.") SituacaoDaMeta situacao) {
}
