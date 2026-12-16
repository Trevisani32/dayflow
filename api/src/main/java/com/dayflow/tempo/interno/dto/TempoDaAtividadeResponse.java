package com.dayflow.tempo.interno.dto;

import java.util.List;

public record TempoDaAtividadeResponse(long minutos, List<RegistroResponse> registros) {
}
