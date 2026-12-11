package com.dayflow.espacos.interno;

import java.time.Duration;
import java.util.UUID;

import com.dayflow.acesso.interno.LimpezaDiaria;
import com.dayflow.suporte.IntegracaoBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;

class LimpezaDeEspacosSemMembrosIT extends IntegracaoBase {

    @Autowired
    private LimpezaDeEspacosSemMembros limpezaDeEspacos;

    @Autowired
    private LimpezaDiaria limpezaDiaria;

    @Test
    void apagaEspacosDeCadastroExpiradoEMantemOsDeOutraConta() {
        String email = "sem-membro-" + UUID.randomUUID() + "@teste.local";
        assertThat(mvc.post().uri("/api/auth/cadastrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Ana\",\"email\":\"" + email + "\",\"senha\":\"senha-de-teste-123\"}"))
                .hasStatus(202);
        usuariosDeTeste.criar();
        relogio.avancar(Duration.ofDays(8));

        limpezaDiaria.executar();
        assertThat(jdbc.queryForObject("select count(*) from espacos", Integer.class)).isEqualTo(4);

        limpezaDeEspacos.executar();

        assertThat(jdbc.queryForObject("select count(*) from espacos", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from usuarios", Integer.class)).isEqualTo(1);
    }
}
