package com.dayflow.metas.interno;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.metas.PrazoDeMeta;
import com.dayflow.metas.PrazosDasMetas;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(readOnly = true)
class PrazosDasMetasJpa implements PrazosDasMetas {
    private final MetaRepository metas;
    private final EspacosDoUsuario espacos;

    PrazosDasMetasJpa(MetaRepository metas, EspacosDoUsuario espacos) {
        this.metas = metas;
        this.espacos = espacos;
    }

    @Override
    public List<PrazoDeMeta> ativasDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate) {
        Set<Long> ids = espacos.ativos(usuarioId).stream().map(EspacoResumo::id).collect(java.util.stream.Collectors.toSet());
        if (ids.isEmpty()) return List.of();
        return metas.ativasComPrazoEntre(ids, SituacaoDaMeta.ATIVA, de, ate).stream()
                .map(meta -> new PrazoDeMeta(meta.getId(), meta.getEspacoId(), meta.getTitulo(), meta.getPrazo())).toList();
    }
}
