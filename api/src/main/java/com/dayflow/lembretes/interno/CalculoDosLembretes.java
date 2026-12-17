package com.dayflow.lembretes.interno;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import com.dayflow.atividades.PrazoDeAtividade;
import com.dayflow.calendario.OcorrenciaDeEvento;
import com.dayflow.financas.VencimentoDeConta;
import com.dayflow.metas.PrazoDeMeta;

final class CalculoDosLembretes {
    static final Duration TOLERANCIA = Duration.ofHours(2);

    private CalculoDosLembretes() {
    }

    static List<Devido> devidos(Preferencias preferencias, ZonedDateTime agora, Instant inicio, Fontes fontes) {
        ZoneId zona = agora.getZone();
        List<Devido> resultado = new ArrayList<>();
        if (preferencias.eventos()) for (OcorrenciaDeEvento evento : fontes.eventos()) {
            ZonedDateTime inicioEvento = evento.inicio() == null
                    ? hora(evento.dia(), preferencias.horaDosLembretes(), zona)
                    : hora(evento.dia(), evento.inicio(), zona);
            Instant momento = evento.inicio() == null ? inicioEvento.toInstant() : inicioEvento.minusMinutes(preferencias.eventosMinutos()).toInstant();
            Instant limite = evento.inicio() == null ? evento.dia().plusDays(1).atStartOfDay(zona).toInstant() : inicioEvento.toInstant();
            adicionar(resultado, TipoDeLembrete.EVENTO, "EVENTO:" + evento.eventoId() + ":" + evento.dia(), momento, limite,
                    evento, preferencias.atualizadoEm(), agora.toInstant(), inicio);
        }
        if (preferencias.atividades()) for (PrazoDeAtividade atividade : fontes.atividades()) {
            boolean vespera = preferencias.atividadesQuando() == Quando.NA_VESPERA;
            ZonedDateTime limite = atividade.prazo().atStartOfDay(zona).plusDays(1);
            ZonedDateTime momento;
            if (vespera) { momento = hora(atividade.prazo().minusDays(1), preferencias.horaDosLembretes(), zona); limite = atividade.prazo().atStartOfDay(zona); }
            else if (atividade.prazoHora() != null) { momento = hora(atividade.prazo(), atividade.prazoHora(), zona).minusHours(1); limite = hora(atividade.prazo(), atividade.prazoHora(), zona); }
            else momento = hora(atividade.prazo(), preferencias.horaDosLembretes(), zona);
            adicionar(resultado, TipoDeLembrete.ATIVIDADE, "ATIVIDADE:" + atividade.id() + ":" + atividade.prazo(), momento.toInstant(),
                    limite.toInstant(), atividade, preferencias.atualizadoEm(), agora.toInstant(), inicio);
        }
        if (preferencias.contas()) for (VencimentoDeConta conta : fontes.contas()) {
            boolean vespera = preferencias.contasQuando() == Quando.NA_VESPERA;
            ZonedDateTime momento = hora(vespera ? conta.vencimento().minusDays(1) : conta.vencimento(), preferencias.horaDosLembretes(), zona);
            ZonedDateTime limite = (vespera ? conta.vencimento() : conta.vencimento().plusDays(1)).atStartOfDay(zona);
            adicionar(resultado, TipoDeLembrete.CONTA, "CONTA:" + conta.contaId() + ":" + conta.vencimento(), momento.toInstant(), limite.toInstant(),
                    conta, preferencias.atualizadoEm(), agora.toInstant(), inicio);
        }
        if (preferencias.metas()) for (PrazoDeMeta meta : fontes.metas()) {
            boolean vespera = preferencias.metasQuando() == Quando.NA_VESPERA;
            ZonedDateTime momento = hora(vespera ? meta.prazo().minusDays(1) : meta.prazo(), preferencias.horaDosLembretes(), zona);
            ZonedDateTime limite = (vespera ? meta.prazo() : meta.prazo().plusDays(1)).atStartOfDay(zona);
            adicionar(resultado, TipoDeLembrete.META, "META:" + meta.id() + ":" + meta.prazo(), momento.toInstant(), limite.toInstant(),
                    meta, preferencias.atualizadoEm(), agora.toInstant(), inicio);
        }
        return resultado.stream().sorted(Comparator.comparing(Devido::momento).thenComparing(Devido::tipo).thenComparing(Devido::chave)).toList();
    }

    static Optional<Devido> resumoDevido(Preferencias preferencias, ZonedDateTime agora, Instant inicio) {
        if (!preferencias.resumo()) return Optional.empty();
        ZonedDateTime momento = hora(agora.toLocalDate(), preferencias.horaDoResumo(), agora.getZone());
        Instant limite = agora.toLocalDate().plusDays(1).atStartOfDay(agora.getZone()).toInstant();
        if (!devido(momento.toInstant(), limite, agora.toInstant(), inicio, null)) return Optional.empty();
        return Optional.of(new Devido(TipoDeLembrete.RESUMO, "RESUMO:" + agora.toLocalDate(), momento.toInstant(), limite, null));
    }

    static boolean devido(Instant momento, Instant limite, Instant agora, Instant inicio, Instant marco) {
        Instant base = marco == null || marco.isBefore(momento) ? momento : marco;
        Instant fim = limite.isBefore(base.plus(TOLERANCIA)) ? limite : base.plus(TOLERANCIA);
        return !momento.isBefore(inicio) && !momento.isAfter(agora) && agora.isBefore(fim);
    }

    static long ttl(Instant limite, Instant agora) {
        return Math.max(60, Math.min(86_400, Duration.between(agora, limite).getSeconds()));
    }

    private static ZonedDateTime hora(LocalDate dia, int hora, ZoneId zona) { return dia.atTime(hora, 0).atZone(zona); }
    private static ZonedDateTime hora(LocalDate dia, LocalTime hora, ZoneId zona) { return ZonedDateTime.of(dia, hora, zona); }
    private static void adicionar(List<Devido> resultado, TipoDeLembrete tipo, String chave, Instant momento, Instant limite,
                                  Object item, Instant marco, Instant agora, Instant inicio) {
        if (devido(momento, limite, agora, inicio, marco)) resultado.add(new Devido(tipo, chave, momento, limite, item));
    }

    record Fontes(List<OcorrenciaDeEvento> eventos, List<PrazoDeAtividade> atividades,
                  List<VencimentoDeConta> contas, List<PrazoDeMeta> metas) {
    }
    record Devido(TipoDeLembrete tipo, String chave, Instant momento, Instant limite, Object item) {
    }
}
