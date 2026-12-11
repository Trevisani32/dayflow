package com.dayflow.suporte;

import com.dayflow.compartilhado.limite.LimiteDeTentativasEmMemoria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(InfraestruturaDeTeste.class)
public abstract class IntegracaoBase {

    @Autowired protected MockMvcTester mvc;
    @Autowired protected UsuariosDeTeste usuariosDeTeste;
    @Autowired protected BancoDeTeste bancoDeTeste;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired private MockMvc mockMvc;
    @Autowired private JsonMapper jsonMapper;
    @Autowired private LimiteDeTentativasEmMemoria limites;
    @Autowired protected RelogioDeTeste relogio;
    @Autowired protected CaixaDeEntrada caixaDeEntrada;

    @BeforeEach
    void limparBanco() {
        bancoDeTeste.limparContas();
        limites.limpar();
        relogio.reiniciar();
        api = new ApiDeTeste(mvc, mockMvc, jsonMapper);
    }

    @AfterEach
    void aguardarEnvios() { caixaDeEntrada.aguardarEnvios(); }

    protected ApiDeTeste api;

    protected String bearer(UsuariosDeTeste.UsuarioDeTeste usuario) { return "Bearer " + usuario.tokenAcesso(); }
}
