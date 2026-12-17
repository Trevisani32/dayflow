package com.dayflow.atividades.interno;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import com.dayflow.atividades.PrazoDeAtividade;
import com.dayflow.atividades.PrazosDasAtividades;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(readOnly = true)
class PrazosDasAtividadesJpa implements PrazosDasAtividades {
    private final AtividadeRepository atividades;
    private final EspacosDoUsuario espacos;

    PrazosDasAtividadesJpa(AtividadeRepository atividades, EspacosDoUsuario espacos) {
        this.atividades = atividades;
        this.espacos = espacos;
    }

    @Override
    public List<PrazoDeAtividade> abertasDaPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate) {
        Set<Long> ids = espacos.ativos(usuarioId).stream().map(EspacoResumo::id).collect(java.util.stream.Collectors.toSet());
        if (ids.isEmpty()) return List.of();
        return atividades.abertasComPrazoEntre(ids, ColunaDaAtividade.FEITO, de, ate).stream()
                .map(a -> new PrazoDeAtividade(a.getId(), a.getEspacoId(), a.getTitulo(), a.getPrazo(), a.getPrazoHora())).toList();
    }
}
