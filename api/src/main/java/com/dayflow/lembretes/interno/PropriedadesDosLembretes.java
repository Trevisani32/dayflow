package com.dayflow.lembretes.interno;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("app.lembretes")
record PropriedadesDosLembretes(String chavePublica, String chavePrivada, String contato,
                                List<String> servicosPermitidos, @DefaultValue("15s") Duration tempoDoPedido) {
}
