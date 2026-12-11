package com.dayflow.acesso.interno;

import java.time.Duration;
import java.util.UUID;

import com.dayflow.suporte.CaixaDeEntrada;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class RedefinicaoDeSenhaIT extends IntegracaoBase {

    @Test
    void esqueciSenhaDeContaExistenteEnviaLinkDeRedefinicao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(esqueci(usuario.email())).hasStatus(202);

        var email = caixaDeEntrada.mensagensPara(usuario.email(), "Redefinir sua senha do DayFlow");
        assertThat(email).hasSize(1);
        assertThat(email.getFirst().texto()).contains("/redefinir-senha#token=");
    }

    @Test
    void esqueciSenhaDeEmailInexistenteNaoEnviaLink() {
        String email = "ausente-" + UUID.randomUUID() + "@teste.local";

        assertThat(esqueci(email)).hasStatus(202);

        assertThat(caixaDeEntrada.mensagensPara(email, "Redefinir sua senha do DayFlow")).isEmpty();
    }

    @Test
    void redefinirSenhaRevogaRefreshEPermiteNovaSenhaUmaVez() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        String refresh = cookie(entrar(usuario.email(), usuario.senha()));
        esqueci(usuario.email());
        String token = tokenDeRedefinicao(usuario.email());

        MvcTestResult resposta = redefinir(token, "senha-nova-de-teste-456");
        assertThat(resposta).hasStatus(204).containsHeader(HttpHeaders.SET_COOKIE);
        assertThat(resposta.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
        assertThat(mvc.post().uri("/api/auth/renovar").cookie(new Cookie("dayflow_renovacao", refresh))).hasStatus(401);
        assertThat(entrar(usuario.email(), usuario.senha())).hasStatus(401);
        assertThat(entrar(usuario.email(), "senha-nova-de-teste-456")).hasStatusOk();
        assertThat(redefinir(token, "senha-mais-nova-456")).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LINK_INVALIDO");
    }

    @Test
    void segundoPedidoInvalidaPrimeiroLink() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());
        String primeiro = tokenDeRedefinicao(usuario.email());
        esqueci(usuario.email());
        String segundo = CaixaDeEntrada.token(caixaDeEntrada.mensagensPara(usuario.email(), "Redefinir sua senha do DayFlow").getFirst());

        assertThat(redefinir(primeiro, "senha-nova-de-teste-456")).hasStatus(422);
        assertThat(redefinir(segundo, "senha-nova-de-teste-456")).hasStatus(204);
    }

    @Test
    void rejeitaLinkVencido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());
        String token = tokenDeRedefinicao(usuario.email());
        relogio.avancar(Duration.ofMinutes(31));

        assertThat(redefinir(token, "senha-nova-de-teste-456")).hasStatus(422);
    }

    @Test
    void rejeitaNovaSenhaComMaisDeSetentaEDoisBytes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());

        assertThat(redefinir(tokenDeRedefinicao(usuario.email()), "ç".repeat(40))).hasStatus(400)
                .bodyJson().extractingPath("campos[0].mensagem").isEqualTo("A senha é longa demais.");
    }

    @Test
    void redefinirSenhaTambemConfirmaContaNaoConfirmada() {
        String email = cadastrarNaoConfirmado();
        esqueci(email);

        assertThat(redefinir(tokenDeRedefinicao(email), "senha-nova-de-teste-456")).hasStatus(204);
        assertThat(entrar(email, "senha-nova-de-teste-456")).hasStatusOk();
    }

    @Test
    void validaTamanhoMinimoDaNovaSenha() {
        assertThat(redefinir(Tokens.novoValor(), "123456789")).hasStatus(400)
                .bodyJson().extractingPath("campos[0].mensagem").isEqualTo("A nova senha precisa ter entre 10 e 72 caracteres.");
    }

    @Test
    void conferirDevolveOEmailSemConsumirOLink() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());
        String token = tokenDeRedefinicao(usuario.email());

        assertThat(conferir(token)).hasStatusOk().bodyJson().extractingPath("email").isEqualTo(usuario.email());
        assertThat(conferir(token)).hasStatusOk().bodyJson().extractingPath("email").isEqualTo(usuario.email());
        assertThat(redefinir(token, "senha-nova-de-teste-456")).hasStatus(204);
        assertThat(conferir(token)).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LINK_INVALIDO");
    }

    @Test
    void conferirRecusaLinkVencidoEDeConfirmacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());
        String redefinicao = tokenDeRedefinicao(usuario.email());
        relogio.avancar(Duration.ofMinutes(31));

        assertThat(conferir(redefinicao)).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LINK_INVALIDO");

        String email = cadastrarNaoConfirmado();
        String confirmacao = CaixaDeEntrada.token(caixaDeEntrada.mensagensPara(email, "Confirme seu e-mail no DayFlow").getFirst());
        assertThat(conferir(confirmacao)).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("LINK_INVALIDO");
    }

    @Test
    void trocarSenhaLogadoInvalidaLinkDeRedefinicaoPendente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        esqueci(usuario.email());
        String token = tokenDeRedefinicao(usuario.email());

        assertThat(api.put(usuario, "/api/usuarios/me/senha", "{\"senhaAtual\":\"" + usuario.senha()
                + "\",\"novaSenha\":\"senha-trocada-logado-456\"}")).hasStatusOk();

        assertThat(redefinir(token, "senha-nova-de-teste-456")).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LINK_INVALIDO");
    }

    private MvcTestResult esqueci(String email) {
        return mvc.post().uri("/api/auth/esqueci-a-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}").exchange();
    }

    private MvcTestResult conferir(String token) {
        return mvc.post().uri("/api/auth/redefinir-senha/conferir").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + token + "\"}").exchange();
    }

    private String tokenDeRedefinicao(String email) {
        return CaixaDeEntrada.token(caixaDeEntrada.mensagensPara(email, "Redefinir sua senha do DayFlow").getFirst());
    }

    private MvcTestResult redefinir(String token, String senha) {
        return mvc.post().uri("/api/auth/redefinir-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + token + "\",\"novaSenha\":\"" + senha + "\"}").exchange();
    }

    private MvcTestResult entrar(String email, String senha) {
        return mvc.post().uri("/api/auth/entrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}").exchange();
    }

    private String cadastrarNaoConfirmado() {
        String email = "nao-confirmado-" + UUID.randomUUID() + "@teste.local";
        assertThat(mvc.post().uri("/api/auth/cadastrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Ana\",\"email\":\"" + email + "\",\"senha\":\"senha-de-teste-123\"}"))
                .hasStatus(202);
        return email;
    }

    private static String cookie(MvcTestResult resposta) {
        String setCookie = resposta.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        return setCookie.substring("dayflow_renovacao=".length(), setCookie.indexOf(';'));
    }
}
