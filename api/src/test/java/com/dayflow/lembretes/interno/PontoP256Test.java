package com.dayflow.lembretes.interno;

import java.math.BigInteger;
import java.security.AlgorithmParameters;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECFieldFp;
import java.security.spec.ECGenParameterSpec;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PontoP256Test {
    @Test void aceitaPontoGerado() throws Exception {
        assertThat(PontoP256.naCurva(pontoGerado())).isTrue();
    }

    @Test void recusaPontoNuloOuComTamanhoInvalido() {
        assertThat(PontoP256.naCurva(null)).isFalse();
        assertThat(PontoP256.naCurva(new byte[64])).isFalse();
    }

    @Test void recusaCoordenadasNulasOuForaDaCurva() throws Exception {
        assertThat(PontoP256.naCurva(new byte[65])).isFalse();
        byte[] ponto = pontoGerado();
        ponto[64] ^= 1;
        assertThat(PontoP256.naCurva(ponto)).isFalse();
    }

    @Test void recusaXNoLimiteDoCampo() throws Exception {
        AlgorithmParameters parametros = AlgorithmParameters.getInstance("EC");
        parametros.init(new ECGenParameterSpec("secp256r1"));
        BigInteger primo = ((ECFieldFp) parametros.getParameterSpec(java.security.spec.ECParameterSpec.class).getCurve().getField()).getP();
        byte[] ponto = pontoGerado();
        byte[] x = primo.toByteArray();
        System.arraycopy(x, Math.max(0, x.length - 32), ponto, 33 - Math.min(32, x.length), Math.min(32, x.length));
        assertThat(PontoP256.naCurva(ponto)).isFalse();
    }

    private static byte[] pontoGerado() throws Exception {
        KeyPairGenerator gerador = KeyPairGenerator.getInstance("EC");
        gerador.initialize(new ECGenParameterSpec("secp256r1"));
        ECPublicKey chave = (ECPublicKey) gerador.generateKeyPair().getPublic();
        byte[] ponto = new byte[65]; ponto[0] = 4;
        byte[] x = chave.getW().getAffineX().toByteArray(), y = chave.getW().getAffineY().toByteArray();
        System.arraycopy(x, Math.max(0, x.length - 32), ponto, 33 - Math.min(32, x.length), Math.min(32, x.length));
        System.arraycopy(y, Math.max(0, y.length - 32), ponto, 65 - Math.min(32, y.length), Math.min(32, y.length));
        return ponto;
    }
}
