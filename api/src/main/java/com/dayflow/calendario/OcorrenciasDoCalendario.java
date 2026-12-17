package com.dayflow.calendario;

import java.time.LocalDate;
import java.util.List;

public interface OcorrenciasDoCalendario {
    List<OcorrenciaDeEvento> daPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate);
}
