package com.dayflow.metas.interno.dto;

import java.util.List;

public record MetaComRegistrosResponse(MetaResponse meta, List<RegistroResponse> registros) {
}
