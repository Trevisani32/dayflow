package com.dayflow.atividades;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;

public interface ConsultaDeAtividades {

    Optional<AtividadeResumo> daPessoa(Long usuarioId, Long atividadeId);

    Map<Long, String> titulos(Collection<Long> ids);
}
