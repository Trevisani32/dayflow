package com.dayflow.acesso.interno;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ModelosDeEmailTest {

    private final ModelosDeEmail modelos = new ModelosDeEmail(new PropriedadesConta("http://localhost:4201", false));

    @Test
    void usaOsTresAssuntosAprovados() {
        assertThat(modelos.confirmacaoDeCadastro("ana@teste.local", "Ana", "abc").assunto())
                .isEqualTo("Confirme seu e-mail no DayFlow");
        assertThat(modelos.redefinicaoDeSenha("ana@teste.local", "Ana", "abc").assunto())
                .isEqualTo("Redefinir sua senha do DayFlow");
        assertThat(modelos.tentativaDeCadastro("ana@teste.local", "Ana").assunto())
                .isEqualTo("Tentativa de cadastro com o seu e-mail");
    }

    @Test
    void usaPrimeiroNomeNoCumprimento() {
        assertThat(modelos.confirmacaoDeCadastro("ana@teste.local", "  Ana Souza ", "abc").texto())
                .contains("Olá, Ana.");
    }

    @Test
    void montaLinkDeConfirmacaoNoTextoENoHref() {
        var email = modelos.confirmacaoDeCadastro("ana@teste.local", "Ana", "abc");

        assertThat(email.texto()).contains("http://localhost:4201/confirmar-email#token=abc");
        assertThat(email.html()).contains("href=\"http://localhost:4201/confirmar-email#token=abc\"");
    }

    @Test
    void montaLinkDeRedefinicaoNoTextoENoHref() {
        var email = modelos.redefinicaoDeSenha("ana@teste.local", "Ana", "abc");

        assertThat(email.texto()).contains("http://localhost:4201/redefinir-senha#token=abc");
        assertThat(email.html()).contains("href=\"http://localhost:4201/redefinir-senha#token=abc\"");
    }

    @Test
    void naoReplicaNomeMaliciosoNoEmailDeCadastro() {
        var email = modelos.confirmacaoDeCadastro("ana@teste.local", "www.golpe.example/entrar Souza", "abc");

        assertThat(email.texto()).contains("Olá, Usuário.").doesNotContain("golpe");
        assertThat(email.html()).contains("Olá, Usuário.").doesNotContain("golpe");
    }
}
