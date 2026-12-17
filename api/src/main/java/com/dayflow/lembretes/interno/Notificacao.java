package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

record Notificacao(String titulo, String corpo, String url, String tag, Instant momento, long ttlSegundos, boolean urgente) {
    String json() {
        try {
            return JsonMapper.builder().build().writeValueAsString(Map.of("notification", Map.of(
                    "title", titulo, "body", corpo, "icon", "/icons/icone-192.png", "lang", "pt-BR", "tag", tag,
                    "timestamp", momento.toEpochMilli(), "data", Map.of("url", url,
                            "onActionClick", Map.of("default", Map.of("operation", "focusLastFocusedOrOpen", "url", url))))));
        } catch (Exception erro) {
            throw new IllegalStateException("Não foi possível montar a notificação.", erro);
        }
    }
}
