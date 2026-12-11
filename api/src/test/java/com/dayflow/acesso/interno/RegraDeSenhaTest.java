package com.dayflow.acesso.interno;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegraDeSenhaTest {

    @Test
    void recusaNoveCaracteres() {
        assertThatThrownBy(() -> RegraDeSenha.validar("senha", "123456789"))
                .isInstanceOf(CampoInvalidoException.class)
                .hasMessage("A senha precisa ter entre 10 e 72 caracteres.");
    }

    @Test
    void aceitaDezESetentaEDoisCaracteres() {
        assertThatCode(() -> RegraDeSenha.validar("senha", "1234567890")).doesNotThrowAnyException();
        assertThatCode(() -> RegraDeSenha.validar("senha", "a".repeat(72))).doesNotThrowAnyException();
    }

    @Test
    void recusaSetentaETresCaracteres() {
        assertThatThrownBy(() -> RegraDeSenha.validar("senha", "a".repeat(73)))
                .isInstanceOf(CampoInvalidoException.class)
                .hasMessage("A senha precisa ter entre 10 e 72 caracteres.");
    }

    @Test
    void recusaSetentaEDoisCaracteresQuePassamDoLimiteEmBytes() {
        assertThatThrownBy(() -> RegraDeSenha.validar("senha", "ç".repeat(72)))
                .isInstanceOf(CampoInvalidoException.class)
                .hasMessage("A senha é longa demais.");
    }
}
