package com.dayflow.acesso.interno;

import static java.nio.charset.StandardCharsets.UTF_8;

import com.dayflow.compartilhado.erro.CampoInvalidoException;

public final class RegraDeSenha {

    private RegraDeSenha() {
    }

    public static void validar(String campo, String senha) {
        if (senha == null || senha.length() < 10 || senha.length() > 72) {
            throw new CampoInvalidoException(campo, "A senha precisa ter entre 10 e 72 caracteres.");
        }
        if (senha.getBytes(UTF_8).length > 72) {
            throw new CampoInvalidoException(campo, "A senha é longa demais.");
        }
    }
}
