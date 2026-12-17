package com.dayflow.calendario;

import java.time.LocalDate;
import java.time.LocalTime;

public record OcorrenciaDeEvento(Long eventoId, Long espacoId, String titulo, LocalDate dia, LocalTime inicio,
                                 String local) {
}
