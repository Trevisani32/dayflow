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

    private static LimitesDaConta limites(RelogioDeTeste relogio, boolean limitePorIp) {
        return new LimitesDaConta(new LimiteDeTentativasEmMemoria(relogio), new PropriedadesConta("http://localhost:4201", limitePorIp));
    }
}
