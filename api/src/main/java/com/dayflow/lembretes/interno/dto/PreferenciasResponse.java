package com.dayflow.lembretes.interno.dto;

public record PreferenciasResponse(boolean eventos, int eventosMinutos, boolean atividades, String atividadesQuando,
                                   boolean contas, String contasQuando, boolean metas, String metasQuando,
                                   int horaDosLembretes, boolean resumo, int horaDoResumo) {
}
