package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.time.LocalTime;

record DadosDoEvento(String titulo, LocalDate data, LocalTime inicio, LocalTime fim, String local,
                     String descricao, Repeticao repeticao, LocalDate repeteAte) {
}
