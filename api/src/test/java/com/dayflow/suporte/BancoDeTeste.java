package com.dayflow.suporte;

import org.springframework.jdbc.core.JdbcTemplate;

/** Limpeza explícita para os testes que dependem da quantidade de contas. */
public class BancoDeTeste {

    private final JdbcTemplate jdbc;

    public BancoDeTeste(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void limparContas() {
        // Atividades mantêm a FK criado_por sem cascade para preservar o histórico.
        jdbc.update("delete from espacos");
        jdbc.update("delete from usuarios");
    }
}
