package com.dayflow.atividades;

import java.time.LocalDate;
import java.time.LocalTime;

public record PrazoDeAtividade(Long id, Long espacoId, String titulo, LocalDate prazo, LocalTime prazoHora) {
}
