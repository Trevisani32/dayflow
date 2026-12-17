package com.dayflow.lembretes.interno.dto;

public record PreferenciasRequest(Boolean eventos, Integer eventosMinutos, Boolean atividades, String atividadesQuando,
                                  Boolean contas, String contasQuando, Boolean metas, String metasQuando,
                                  Integer horaDosLembretes, Boolean resumo, Integer horaDoResumo) {
}
