package com.dayflow.acesso.interno;

import java.time.Duration;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;

class LimiteDeTentativasIT extends IntegracaoBase {

    @Test
    void bloqueiaLoginMesmoComSenhaCertaEAposQuinzeMinutosLibera() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            assertThat(entrar(usuario.email(), "senha-errada-123")).hasStatus(401);
        }

        var bloqueado = entrar(usuario.email(), usuario.senha());
        assertThat(bloqueado).hasStatus(429).containsHeader(HttpHeaders.RETRY_AFTER);
        assertThat(Integer.parseInt(bloqueado.getResponse().getHeader(HttpHeaders.RETRY_AFTER))).isBetween(1, 900);
        assertThat(bloqueado).bodyJson().extractingPath("detail")
                .isEqualTo("Muitas tentativas. Tente de novo em alguns minutos.");

        relogio.avancar(Duration.ofMinutes(15));
        assertThat(entrar(usuario.email(), usuario.senha())).hasStatus(200);
    }

    @Test
    void limiteDaSenhaAtualTambemBloqueiaTroca() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            assertThat(trocar(usuario, "errada", "senha-nova-de-teste-456")).hasStatus(422);
        }

        assertThat(trocar(usuario, usuario.senha(), "senha-nova-de-teste-456"))
                .hasStatus(429).bodyJson().extractingPath("title").isEqualTo("Muitas tentativas");
    }

    @Test
    void tetoDeEnviosSomaAsTresAcoesELiberaDepoisDeUmaHora() {
        String email = "teto-" + java.util.UUID.randomUUID() + "@teste.local";

        assertThat(cadastrar(email)).hasStatus(202);
        assertThat(reenviar(email)).hasStatus(202);
        assertThat(reenviar(email)).hasStatus(202);
        assertThat(esqueci(email)).hasStatus(202);
        assertThat(esqueci(email)).hasStatus(202);

        var bloqueado = esqueci(email);
        assertThat(bloqueado).hasStatus(429).containsHeader(HttpHeaders.RETRY_AFTER);
        assertThat(Integer.parseInt(bloqueado.getResponse().getHeader(HttpHeaders.RETRY_AFTER))).isBetween(1, 3600);
        assertThat(bloqueado).bodyJson().extractingPath("detail")
                .isEqualTo("Muitas tentativas. Tente de novo em alguns minutos.");

        relogio.avancar(Duration.ofHours(1));
        assertThat(esqueci(email)).hasStatus(202);
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult entrar(String email, String senha) {
        return mvc.post().uri("/api/auth/entrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}").exchange();
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult trocar(UsuarioDeTeste usuario, String atual, String nova) {
        return mvc.put().uri("/api/usuarios/me/senha").header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"senhaAtual\":\"" + atual + "\",\"novaSenha\":\"" + nova + "\"}").exchange();
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult cadastrar(String email) {
        return mvc.post().uri("/api/auth/cadastrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Ana\",\"email\":\"" + email + "\",\"senha\":\"senha-de-teste-123\"}").exchange();
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult reenviar(String email) {
        return mvc.post().uri("/api/auth/reenviar-confirmacao").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}").exchange();
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult esqueci(String email) {
        return mvc.post().uri("/api/auth/esqueci-a-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}").exchange();
    }
}
