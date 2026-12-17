package com.dayflow.tempo.interno.dto;

import java.time.Instant;

public record EstadoDoCronometroResponse(CronometroResponse cronometro, Instant agora) {
}
