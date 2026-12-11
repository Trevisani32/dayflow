package com.dayflow.acesso.interno;

import java.time.Duration;
import java.util.UUID;

import com.dayflow.suporte.IntegracaoBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UsuarioInicialSeederIT extends IntegracaoBase {

    @Autowired private UsuarioService usuarioService;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private JdbcTemplate jdbc;

    @Test
    void bancoVazioCriaContaConfirmadaComOsDoisEspacos() throws Exception {
        String email = " seed-" + UUID.randomUUID() + "@teste.local ";
        UsuarioInicialSeeder seeder = seeder(email, "senha-de-seed-123", "  Seed  ");

        seeder.run(new DefaultApplicationArguments());
        Usuario criado = usuarioRepository.findByEmail(email.strip()).orElseThrow();
        seeder.run(new DefaultApplicationArguments());

        assertThat(usuarioRepository.count()).isEqualTo(1);
        assertThat(criado.getNome()).isEqualTo("Seed");
        assertThat(criado.emailConfirmado()).isTrue();
        assertThat(jdbcContagem("select count(*) from espacos")).isEqualTo(2);
    }

    @Test
    void criaMesmoComOutraContaNoBanco() throws Exception {
        usuariosDeTeste.criar();

        seeder("outra@teste.local", "senha-de-seed-123", "Outra").run(new DefaultApplicationArguments());

        assertThat(usuarioRepository.count()).isEqualTo(2);
    }

    @Test
    void somenteEmailOuSomenteSenhaFalhaAoMontar() {
        assertThatCode(() -> seeder("", "", "").run(new DefaultApplicationArguments())).doesNotThrowAnyException();
        assertThatThrownBy(() -> seeder("so-email@teste.local", "", "Nome").run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalStateException.class).hasMessage("Defina USUARIO_INICIAL_EMAIL e USUARIO_INICIAL_SENHA juntos");
        assertThatThrownBy(() -> seeder("", "senha-de-seed-123", "Nome").run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalStateException.class).hasMessage("Defina USUARIO_INICIAL_EMAIL e USUARIO_INICIAL_SENHA juntos");
    }

    private int jdbcContagem(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }

    private UsuarioInicialSeeder seeder(String email, String senha, String nome) {
        return new UsuarioInicialSeeder(new PropriedadesAcesso(
                new PropriedadesAcesso.PropriedadesJwt("segredo-de-teste-com-mais-de-trinta-e-dois-bytes", Duration.ofMinutes(15)),
                new PropriedadesAcesso.PropriedadesRenovacao(Duration.ofDays(30), true),
                new PropriedadesAcesso.PropriedadesUsuarioInicial(email, senha, nome)), usuarioRepository, usuarioService);
    }
}
