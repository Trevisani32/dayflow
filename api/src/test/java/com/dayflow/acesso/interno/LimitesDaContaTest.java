package com.dayflow.acesso.interno;

import java.time.Duration;

import com.dayflow.compartilhado.limite.LimiteDeTentativasEmMemoria;
import com.dayflow.compartilhado.limite.LimiteExcedidoException;
import com.dayflow.suporte.RelogioDeTeste;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LimitesDaContaTest {

    @Test
    void limitaEntradasPorEmailELiberaDepoisDeQuinzeMinutos() {
        RelogioDeTeste relogio = new RelogioDeTeste();
        LimitesDaConta limites = limites(relogio, false);
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            limites.entrar("127.0.0.1", "dev@teste.local");
        }

        assertThatThrownBy(() -> limites.entrar("127.0.0.1", "dev@teste.local"))
                .isInstanceOf(LimiteExcedidoException.class);

        relogio.avancar(Duration.ofMinutes(15));
        assertThatCode(() -> limites.entrar("127.0.0.1", "dev@teste.local")).doesNotThrowAnyException();
    }

    @Test
    void devolverEntradaLiberaContadoresDeEmailEIp() {
        RelogioDeTeste relogio = new RelogioDeTeste();
        LimitesDaConta limites = limites(relogio, true);
        for (int tentativa = 0; tentativa < 55; tentativa++) {
            limites.entrar("203.0.113.10", "dev-" + tentativa + "@teste.local");
            limites.devolverEntrar("203.0.113.10", "dev-" + tentativa + "@teste.local");
        }

        assertThatCode(() -> limites.entrar("203.0.113.10", "novo@teste.local")).doesNotThrowAnyException();
    }

    @Test
    void limitaConferenciaDaSenhaAtual() {
        RelogioDeTeste relogio = new RelogioDeTeste();
        LimitesDaConta limites = limites(relogio, true);
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            limites.conferirSenhaAtual(1L);
        }

        assertThatThrownBy(() -> limites.conferirSenhaAtual(1L)).isInstanceOf(LimiteExcedidoException.class);
    }

    @Test
    void tetoDeEnviosSomaCadastroReenvioEEsqueciASenha() {
        LimitesDaConta limites = limites(new RelogioDeTeste(), false);
        String email = "ana@teste.local";

        limites.cadastrar("203.0.113.20", email);
        limites.cadastrar("203.0.113.20", email);
        limites.reenviarConfirmacao("203.0.113.20", email);
        limites.reenviarConfirmacao("203.0.113.20", email);
        limites.esqueciASenha("203.0.113.20", email);

        assertThatThrownBy(() -> limites.esqueciASenha("203.0.113.20", email))
                .isInstanceOf(LimiteExcedidoException.class);
    }

    @Test
    void tetoBloqueiaQualquerAcaoDeEnvioDepoisDoQuinto() {
        LimitesDaConta limites = limites(new RelogioDeTeste(), false);
        String email = "ana@teste.local";
        for (int tentativa = 0; tentativa < 3; tentativa++) limites.cadastrar("203.0.113.20", email);
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.reenviarConfirmacao("203.0.113.20", email);

        assertThatThrownBy(() -> limites.cadastrar("203.0.113.20", email)).isInstanceOf(LimiteExcedidoException.class);
        assertThatThrownBy(() -> limites.reenviarConfirmacao("203.0.113.20", email)).isInstanceOf(LimiteExcedidoException.class);
        assertThatThrownBy(() -> limites.esqueciASenha("203.0.113.20", email)).isInstanceOf(LimiteExcedidoException.class);
    }

    @Test
    void tetoDevolveOContadorDoIpDaAcaoQueFoiBarrada() {
        LimitesDaConta limites = limites(new RelogioDeTeste(), true);
        String ip = "203.0.113.20";
        String email = "ana@teste.local";
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.cadastrar(ip, email);
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.reenviarConfirmacao(ip, email);
        limites.esqueciASenha(ip, email);

        assertThatThrownBy(() -> limites.esqueciASenha(ip, email)).isInstanceOf(LimiteExcedidoException.class);
        for (int tentativa = 1; tentativa <= 9; tentativa++) {
            String outroEmail = "outra-" + tentativa + "@teste.local";
            assertThatCode(() -> limites.esqueciASenha(ip, outroEmail))
                    .doesNotThrowAnyException();
        }
        assertThatThrownBy(() -> limites.esqueciASenha(ip, "outra-10@teste.local"))
                .isInstanceOf(LimiteExcedidoException.class);
    }

    @Test
    void tetoDeEnviosExpiraDepoisDeUmaHora() {
        RelogioDeTeste relogio = new RelogioDeTeste();
        LimitesDaConta limites = limites(relogio, false);
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.cadastrar("203.0.113.20", "ana@teste.local");
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.reenviarConfirmacao("203.0.113.20", "ana@teste.local");
        limites.esqueciASenha("203.0.113.20", "ana@teste.local");

        relogio.avancar(Duration.ofHours(1));

        assertThatCode(() -> limites.reenviarConfirmacao("203.0.113.20", "ana@teste.local")).doesNotThrowAnyException();
    }

    @Test
    void entrarNaoConsomeOTetoDeEnvios() {
        LimitesDaConta limites = limites(new RelogioDeTeste(), false);
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            limites.entrar("203.0.113.20", "entrada-" + tentativa + "@teste.local");
        }

        for (int tentativa = 0; tentativa < 2; tentativa++) limites.cadastrar("203.0.113.20", "ana@teste.local");
        for (int tentativa = 0; tentativa < 2; tentativa++) limites.reenviarConfirmacao("203.0.113.20", "ana@teste.local");
        assertThatCode(() -> limites.esqueciASenha("203.0.113.20", "ana@teste.local")).doesNotThrowAnyException();
    }

    @Test
    void agrupaEntradasIpv6PeloPrefixoSessentaEQuatro() {
        LimitesDaConta limites = limites(new RelogioDeTeste(), true);
        for (int tentativa = 0; tentativa < 50; tentativa++) {
            limites.entrar("2001:db8:1:2::" + (tentativa % 2 == 0 ? "a" : "b"), "ipv6-" + tentativa + "@teste.local");
        }

        assertThatThrownBy(() -> limites.entrar("2001:db8:1:2::c", "ipv6-limite@teste.local"))
                .isInstanceOf(LimiteExcedidoException.class);
        assertThatCode(() -> limites.entrar("2001:db8:1:3::a", "ipv6-outro@teste.local")).doesNotThrowAnyException();
    }

    private static LimitesDaConta limites(RelogioDeTeste relogio, boolean limitePorIp) {
        return new LimitesDaConta(new LimiteDeTentativasEmMemoria(relogio), new PropriedadesConta("http://localhost:4201", limitePorIp));
    }
}
