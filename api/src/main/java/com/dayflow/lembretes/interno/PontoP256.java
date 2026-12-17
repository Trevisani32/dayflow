package com.dayflow.lembretes.interno;

import java.math.BigInteger;
import java.security.AlgorithmParameters;
import java.security.spec.ECFieldFp;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECGenParameterSpec;

final class PontoP256 {
    private static final BigInteger P;
    private static final BigInteger A;
    private static final BigInteger B;

    static {
        try {
            AlgorithmParameters parametros = AlgorithmParameters.getInstance("EC");
            parametros.init(new ECGenParameterSpec("secp256r1"));
            ECParameterSpec curva = parametros.getParameterSpec(ECParameterSpec.class);
            P = ((ECFieldFp) curva.getCurve().getField()).getP();
            A = curva.getCurve().getA();
            B = curva.getCurve().getB();
        } catch (Exception erro) {
            throw new IllegalStateException("Não foi possível carregar a curva P-256.", erro);
        }
    }

    private PontoP256() {
    }

    static boolean naCurva(byte[] ponto) {
        if (ponto == null || ponto.length != 65 || ponto[0] != 0x04) return false;
        BigInteger x = new BigInteger(1, java.util.Arrays.copyOfRange(ponto, 1, 33));
        BigInteger y = new BigInteger(1, java.util.Arrays.copyOfRange(ponto, 33, 65));
        if (x.compareTo(P) >= 0 || y.compareTo(P) >= 0) return false;
        return y.modPow(BigInteger.TWO, P).equals(x.modPow(BigInteger.valueOf(3), P).add(A.multiply(x)).add(B).mod(P));
    }
}
