package com.dayflow.atividades;

import java.time.LocalDate;
import java.util.List;

public interface PrazosDasAtividades {
    List<PrazoDeAtividade> abertasDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate);
}
