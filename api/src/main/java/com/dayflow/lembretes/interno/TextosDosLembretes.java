package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.dayflow.atividades.PrazoDeAtividade;
import com.dayflow.calendario.OcorrenciaDeEvento;
import com.dayflow.financas.VencimentoDeConta;
import com.dayflow.metas.PrazoDeMeta;

final class TextosDosLembretes {
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    private TextosDosLembretes() {
    }

    static List<Notificacao> agrupar(List<CalculoDosLembretes.Devido> devidos, ZonedDateTime agora) {
        Map<TipoDeLembrete, List<CalculoDosLembretes.Devido>> porTipo = new LinkedHashMap<>();
        devidos.stream().sorted(Comparator.comparing(CalculoDosLembretes.Devido::momento).thenComparing(CalculoDosLembretes.Devido::chave))
                .forEach(devido -> porTipo.computeIfAbsent(devido.tipo(), tipo -> new ArrayList<>()).add(devido));
        return porTipo.entrySet().stream().map(entry -> notificacao(entry.getKey(), entry.getValue(), agora)).toList();
    }

    static Optional<Notificacao> resumo(LocalDate hoje, CalculoDosLembretes.Fontes fontes, ZonedDateTime agora) {
        List<OcorrenciaDeEvento> eventos = fontes.eventos().stream().filter(e -> e.dia().equals(hoje)).toList();
        List<PrazoDeAtividade> atividades = fontes.atividades().stream().filter(a -> a.prazo().equals(hoje)).toList();
        List<VencimentoDeConta> contas = fontes.contas().stream().filter(c -> c.vencimento().equals(hoje)).toList();
        List<PrazoDeMeta> metas = fontes.metas().stream().filter(m -> m.prazo().equals(hoje)).toList();
        if (eventos.isEmpty() && atividades.isEmpty() && contas.isEmpty() && metas.isEmpty()) return Optional.empty();
        List<String> contagens = new ArrayList<>();
        adicionarContagem(contagens, eventos.size(), "evento", "eventos");
        adicionarContagem(contagens, atividades.size(), "prazo de atividade", "prazos de atividades");
        adicionarContagem(contagens, contas.size(), "conta a vencer", "contas a vencer");
        adicionarContagem(contagens, metas.size(), "prazo de meta", "prazos de metas");
        List<String> itens = new ArrayList<>();
        eventos.stream().sorted(Comparator.comparing(OcorrenciaDeEvento::inicio, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(OcorrenciaDeEvento::titulo)).forEach(e -> itens.add(e.inicio() == null ? e.titulo() : e.inicio().format(HORA) + " " + e.titulo()));
        atividades.stream().sorted(Comparator.comparing(PrazoDeAtividade::titulo)).forEach(a -> itens.add(a.titulo()));
        contas.stream().sorted(Comparator.comparing(VencimentoDeConta::descricao)).forEach(c -> itens.add(c.descricao()));
        metas.stream().sorted(Comparator.comparing(PrazoDeMeta::titulo)).forEach(m -> itens.add(m.titulo()));
        String corpo = juntar(contagens) + "\n" + String.join(" · ", itens.stream().limit(3).map(t -> cortar(t, 80)).toList());
        return Optional.of(new Notificacao("Resumo do dia", corpo, "/", "dayflow:RESUMO:" + hoje, agora.toInstant(),
                CalculoDosLembretes.ttl(hoje.plusDays(1).atStartOfDay(agora.getZone()).toInstant(), agora.toInstant()), false));
    }

    static Notificacao teste(Instant agora) {
        return new Notificacao("DayFlow", "As notificações deste aparelho estão funcionando.", "/configuracao", "dayflow:teste", agora, 3600, false);
    }

    static String cortar(String texto, int maximo) {
        if (texto.codePointCount(0, texto.length()) <= maximo) return texto;
        return texto.offsetByCodePoints(0, maximo - 1) >= 0 ? texto.substring(0, texto.offsetByCodePoints(0, maximo - 1)) + "…" : texto;
    }

    private static Notificacao notificacao(TipoDeLembrete tipo, List<CalculoDosLembretes.Devido> grupo, ZonedDateTime agora) {
        if (grupo.size() == 1) return unico(grupo.getFirst(), agora);
        List<String> titulos = grupo.stream().sorted(Comparator.comparing(CalculoDosLembretes.Devido::momento)
                .thenComparing(devido -> titulo(devido.item()))).map(devido -> titulo(devido.item())).toList();
        String titulo = switch (tipo) {
            case EVENTO -> grupo.size() + " eventos";
            case ATIVIDADE -> grupo.size() + " prazos de atividades";
            case CONTA -> grupo.size() + " contas a vencer";
            case META -> grupo.size() + " prazos de metas";
            case RESUMO -> "Resumo do dia";
        };
        String url = switch (tipo) {
            case EVENTO -> "/calendario?dia=" + ((OcorrenciaDeEvento) grupo.getFirst().item()).dia();
            case ATIVIDADE -> "/atividades";
            case CONTA -> "/financas";
            case META -> "/metas";
            case RESUMO -> "/";
        };
        boolean urgente = tipo == TipoDeLembrete.EVENTO && grupo.stream().map(CalculoDosLembretes.Devido::item)
                .map(OcorrenciaDeEvento.class::cast).anyMatch(evento -> evento.inicio() != null);
        Instant limite = grupo.stream().map(CalculoDosLembretes.Devido::limite).min(Comparator.naturalOrder()).orElseThrow();
        return new Notificacao(titulo, cortar(String.join(", ", titulos), 160), url,
                "dayflow:" + tipo + ":" + grupo.getFirst().momento().toEpochMilli(), grupo.getFirst().momento(),
                CalculoDosLembretes.ttl(limite, agora.toInstant()), urgente);
    }

    private static Notificacao unico(CalculoDosLembretes.Devido devido, ZonedDateTime agora) {
        Object item = devido.item();
        LocalDate hoje = agora.toLocalDate();
        String titulo = cortar(titulo(item), 80);
        String corpo;
        String url;
        boolean urgente = false;
        if (item instanceof OcorrenciaDeEvento evento) {
            boolean amanha = evento.dia().equals(hoje.plusDays(1));
            if (evento.inicio() == null) corpo = "Hoje, o dia todo" + local(evento.local());
            else {
                corpo = (amanha ? "Amanhã às " : "Hoje às ") + evento.inicio().format(HORA) + local(evento.local());
                urgente = true;
            }
            url = "/calendario?dia=" + evento.dia() + "&evento=" + evento.eventoId();
        } else if (item instanceof PrazoDeAtividade atividade) {
            boolean amanha = atividade.prazo().equals(hoje.plusDays(1));
            corpo = "Prazo " + (amanha ? "amanhã" : "hoje") + (atividade.prazoHora() == null ? "" : " às " + atividade.prazoHora().format(HORA));
            url = "/atividades?atividade=" + atividade.id();
        } else if (item instanceof VencimentoDeConta conta) {
            corpo = "Vence " + (conta.vencimento().equals(hoje.plusDays(1)) ? "amanhã" : "hoje");
            url = "/financas?conta=" + conta.contaId();
        } else if (item instanceof PrazoDeMeta meta) {
            corpo = "Prazo da meta " + (meta.prazo().equals(hoje.plusDays(1)) ? "amanhã" : "hoje");
            url = "/metas?meta=" + meta.id();
        } else throw new IllegalArgumentException("Item de lembrete desconhecido.");
        return new Notificacao(titulo, corpo, url, "dayflow:" + devido.chave(), devido.momento(),
                CalculoDosLembretes.ttl(devido.limite(), agora.toInstant()), urgente);
    }

    private static String titulo(Object item) {
        if (item instanceof OcorrenciaDeEvento evento) return evento.titulo();
        if (item instanceof PrazoDeAtividade atividade) return atividade.titulo();
        if (item instanceof VencimentoDeConta conta) return conta.descricao();
        if (item instanceof PrazoDeMeta meta) return meta.titulo();
        return "";
    }
    private static String local(String local) { return local == null || local.isBlank() ? "" : " · " + local; }
    private static void adicionarContagem(List<String> lista, int quantidade, String singular, String plural) { if (quantidade > 0) lista.add(quantidade + " " + (quantidade == 1 ? singular : plural)); }
    private static String juntar(List<String> valores) {
        if (valores.size() == 1) return valores.getFirst();
        if (valores.size() == 2) return valores.get(0) + " e " + valores.get(1);
        return String.join(", ", valores.subList(0, valores.size() - 1)) + " e " + valores.getLast();
    }
}
