package com.dayflow.acesso.interno;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import static org.assertj.core.api.Assertions.assertThat;

class PropriedadesContaTest {

    private static final String MENSAGEM_URL = "app.conta.url-base (APP_URL_BASE) precisa ser uma URL http ou https, sem barra no fim";

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(Config.class)
            .withPropertyValues("app.conta.url-base=http://localhost:4201");

    @Test
    void rejeitaUrlBaseVazia() {
        contextRunner.withPropertyValues("app.conta.url-base=").run(context ->
                assertThat(context).hasFailed().getFailure().hasStackTraceContaining(MENSAGEM_URL));
    }

    @Test
    void rejeitaUrlBaseComBarraNoFim() {
        contextRunner.withPropertyValues("app.conta.url-base=http://localhost:4201/").run(context ->
                assertThat(context).hasFailed().getFailure().hasStackTraceContaining(MENSAGEM_URL));
    }

    @Test
    void rejeitaUrlBaseSemEsquema() {
        contextRunner.withPropertyValues("app.conta.url-base=localhost:4201").run(context ->
                assertThat(context).hasFailed().getFailure().hasStackTraceContaining(MENSAGEM_URL));
    }

    @Test
    void usaLimitePorIpComoPadrao() {
        contextRunner.run(context -> assertThat(context.getBean(PropriedadesConta.class).limitePorIp()).isTrue());
    }

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(PropriedadesConta.class)
    static class Config {
    }
}
