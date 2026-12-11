package com.dayflow.espacos;

import java.util.Collection;
import java.util.List;
import java.util.Set;

public interface EspacosDoUsuario {
    List<EspacoResumo> todos(Long usuarioId);
    List<EspacoResumo> ativos(Long usuarioId);
    Set<Long> filtro(Long usuarioId, Collection<Long> pedidos);
}
