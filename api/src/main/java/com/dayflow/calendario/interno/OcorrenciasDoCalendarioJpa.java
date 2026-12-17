package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

import com.dayflow.calendario.OcorrenciaDeEvento;
import com.dayflow.calendario.OcorrenciasDoCalendario;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(readOnly = true)
class OcorrenciasDoCalendarioJpa implements OcorrenciasDoCalendario {
    private final EventoRepository eventos;
    private final EspacosDoUsuario espacos;

    OcorrenciasDoCalendarioJpa(EventoRepository eventos, EspacosDoUsuario espacos) {
        this.eventos = eventos;
        this.espacos = espacos;
    }

    @Override
    public List<OcorrenciaDeEvento> daPessoaEntre(Long usuarioId, LocalDate de, LocalDate ate) {
        Set<Long> ids = espacos.ativos(usuarioId).stream().map(EspacoResumo::id).collect(java.util.stream.Collectors.toSet());
        if (ids.isEmpty()) return List.of();
        return eventos.doPeriodo(ids, de, ate).stream().flatMap(evento -> Repeticoes
                .entre(evento.getData(), evento.getRepeticao(), evento.getRepeteAte(), de, ate).stream()
                .map(dia -> new OcorrenciaDeEvento(evento.getId(), evento.getEspacoId(), evento.getTitulo(), dia,
                        evento.getInicio(), evento.getLocal())))
                .sorted(Comparator.comparing(OcorrenciaDeEvento::dia)
                        .thenComparing(OcorrenciaDeEvento::inicio, Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparing(OcorrenciaDeEvento::eventoId)).toList();
    }
}
