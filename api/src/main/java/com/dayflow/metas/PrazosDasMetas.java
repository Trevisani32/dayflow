package com.dayflow.metas;

import java.time.LocalDate;
import java.util.List;

public interface PrazosDasMetas {
    List<PrazoDeMeta> ativasDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate);
}
