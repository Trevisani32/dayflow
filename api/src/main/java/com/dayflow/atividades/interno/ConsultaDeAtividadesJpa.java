package com.dayflow.atividades.interno;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.dayflow.atividades.AtividadeResumo;
import com.dayflow.atividades.ConsultaDeAtividades;
import com.dayflow.espacos.EspacosDoUsuario;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class ConsultaDeAtividadesJpa implements ConsultaDeAtividades {

    private final AtividadeRepository atividades;
    private final EspacosDoUsuario espacos;

    ConsultaDeAtividadesJpa(AtividadeRepository atividades, EspacosDoUsuario espacos) {
        this.atividades = atividades;
        this.espacos = espacos;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AtividadeResumo> daPessoa(Long usuarioId, Long atividadeId) {
        if (atividadeId == null) {
            return Optional.empty();
        }
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        return atividades.doUsuarioPorId(atividadeId, todos)
                .map(atividade -> new AtividadeResumo(atividade.getId(), atividade.getEspacoId(), atividade.getTitulo()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, String> titulos(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> titulos = new LinkedHashMap<>();
        for (Object[] linha : atividades.titulos(ids)) {
            titulos.put((Long) linha[0], (String) linha[1]);
        }
        return Map.copyOf(titulos);
    }
}
