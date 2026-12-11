package com.dayflow.acesso.interno;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class UsuarioControllerIT extends IntegracaoBase {

    @Test
    void devolveMeComIdNomeEEmail() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(mvc.get().uri("/api/usuarios/me").header(HttpHeaders.AUTHORIZATION, bearer(usuario)))
                .hasStatus(200).bodyJson().extractingPath("id").isEqualTo(usuario.id().intValue());
    }

    @Test
    void trocaSenhaComSessaoNovaRevogaAntiga() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String renovacaoAntiga = cookie(login(usuario.email(), usuario.senha()));

        assertThat(trocar(usuario, "errada", "nova-senha-123")).hasStatus(422)
                .bodyJson().extractingPath("detail").isEqualTo("Senha atual incorreta.");
        MvcTestResult troca = trocar(usuario, usuario.senha(), "nova-senha-123");

        assertThat(troca).hasStatus(200).containsHeader(HttpHeaders.SET_COOKIE);
        String tokenNovo = api.json(troca).get("tokenAcesso").asString();
        assertThat(mvc.get().uri("/api/usuarios/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenNovo)).hasStatus(200);
        String renovacaoNova = cookie(troca);
        assertThat(renovar(renovacaoNova)).hasStatus(200);
        assertThat(renovar(renovacaoAntiga)).hasStatus(401);
    }

    @Test
    void senhaComNoveCaracteresRetorna400() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(trocar(usuario, usuario.senha(), "123456789"))
                .hasStatus(400).bodyJson().extractingPath("campos[0].campo").isEqualTo("novaSenha");
    }

    private MvcTestResult trocar(UsuarioDeTeste usuario, String atual, String nova) {
        return mvc.put().uri("/api/usuarios/me/senha").header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"senhaAtual\":\"" + atual + "\",\"novaSenha\":\"" + nova + "\"}").exchange();
    }

    private MvcTestResult login(String email, String senha) {
        return mvc.post().uri("/api/auth/entrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}").exchange();
    }

    private MvcTestResult renovar(String token) {
        return mvc.post().uri("/api/auth/renovar").cookie(new Cookie("dayflow_renovacao", token)).exchange();
    }

    private String cookie(MvcTestResult resultado) {
        String valor = resultado.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        return valor.substring("dayflow_renovacao=".length(), valor.indexOf(';'));
    }
}
