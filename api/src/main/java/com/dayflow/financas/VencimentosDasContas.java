package com.dayflow.financas;

import java.time.LocalDate;
import java.util.List;

public interface VencimentosDasContas {
    List<VencimentoDeConta> abertosDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate);
}
