package com.dayflow;

import com.dayflow.suporte.IntegracaoBase;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.exception.FlywayValidateException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MigracaoFuturaIT extends IntegracaoBase {

    @Autowired
    private Flyway flyway;

    @AfterEach
    void removerSchemaDeTeste() {
        jdbc.execute("drop schema if exists migracao_futura cascade");
    }

    @Test
    void configuracaoDaAplicacaoIgnoraMigracaoFutura() {
        Flyway comFuturo = copia("classpath:db/migration", "classpath:db/migracao-futura-teste");
        comFuturo.migrate();

        Flyway aplicacao = copia("classpath:db/migration");

        assertThatCode(aplicacao::validate).doesNotThrowAnyException();
        assertThat(aplicacao.migrate().migrationsExecuted).isZero();
    }

    @Test
    void semIgnorarMigracaoFuturaAValidacaoFalha() {
        Flyway comFuturo = copia("classpath:db/migration", "classpath:db/migracao-futura-teste");
        comFuturo.migrate();
        Flyway semIgnorar = Flyway.configure().configuration(flyway.getConfiguration())
                .schemas("migracao_futura").defaultSchema("migracao_futura").createSchemas(true)
                .locations("classpath:db/migration").ignoreMigrationPatterns(new String[0]).load();

        assertThatThrownBy(semIgnorar::validate).isInstanceOf(FlywayValidateException.class);
    }

    private Flyway copia(String... locations) {
        return Flyway.configure().configuration(flyway.getConfiguration())
                .schemas("migracao_futura").defaultSchema("migracao_futura").createSchemas(true)
                .locations(locations).load();
    }
}
