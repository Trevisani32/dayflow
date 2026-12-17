package com.dayflow.lembretes.interno;

import java.net.URI;
import java.security.AlgorithmParameters;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

import com.zerodeplibs.webpush.VAPIDKeyPair;
import com.zerodeplibs.webpush.VAPIDKeyPairs;
import com.zerodeplibs.webpush.key.PrivateKeySources;
import com.zerodeplibs.webpush.key.PublicKeySources;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
class ChavesVapid {
    private static final Logger LOG = LoggerFactory.getLogger(ChavesVapid.class);
    private final VAPIDKeyPair par;
    private final String publica;

    ChavesVapid(PropriedadesDosLembretes propriedades) {
        String chavePublica = vazia(propriedades.chavePublica());
        String chavePrivada = vazia(propriedades.chavePrivada());
        if (chavePublica == null && chavePrivada == null) {
            par = null;
            publica = null;
            LOG.warn("Notificações por push estão desligadas: as chaves VAPID não foram configuradas.");
            return;
        }
        if (chavePublica == null || chavePrivada == null) throw invalida("informe as duas chaves");
        byte[] publicaBytes = decodificar(chavePublica, "chave pública");
        byte[] privadaBytes = decodificar(chavePrivada, "chave privada");
        if (!PontoP256.naCurva(publicaBytes)) throw invalida("a chave pública não é um ponto P-256 válido");
        validarContato(propriedades.contato());
        try {
            par = VAPIDKeyPairs.of(PrivateKeySources.ofPKCS8Bytes(privadaBytes), PublicKeySources.ofUncompressedBytes(publicaBytes));
            conferirPar(privadaBytes, publicaBytes);
            publica = chavePublica;
        } catch (RuntimeException erro) {
            throw invalida("o par não confere");
        }
    }

    Optional<VAPIDKeyPair> par() { return Optional.ofNullable(par); }
    Optional<String> publica() { return Optional.ofNullable(publica); }
    boolean ligado() { return par != null; }

    private static String vazia(String valor) {
        return valor == null || valor.isBlank() ? null : valor;
    }

    private static byte[] decodificar(String valor, String nome) {
        try {
            return Base64.getUrlDecoder().decode(valor.replace("=", ""));
        } catch (IllegalArgumentException erro) {
            throw invalida(nome + " inválida");
        }
    }

    private static void conferirPar(byte[] privada, byte[] publica) {
        try {
            AlgorithmParameters parametros = AlgorithmParameters.getInstance("EC");
            parametros.init(new ECGenParameterSpec("secp256r1"));
            var especificacao = parametros.getParameterSpec(java.security.spec.ECParameterSpec.class);
            KeyFactory fabrica = KeyFactory.getInstance("EC");
            ECPrivateKey chavePrivada = (ECPrivateKey) fabrica.generatePrivate(new java.security.spec.PKCS8EncodedKeySpec(privada));
            ECPoint ponto = new ECPoint(new java.math.BigInteger(1, java.util.Arrays.copyOfRange(publica, 1, 33)),
                    new java.math.BigInteger(1, java.util.Arrays.copyOfRange(publica, 33, 65)));
            ECPublicKey chavePublica = (ECPublicKey) fabrica.generatePublic(new ECPublicKeySpec(ponto, especificacao));
            Signature assinatura = Signature.getInstance("SHA256withECDSA");
            assinatura.initSign(chavePrivada); assinatura.update("dayflow-vapid".getBytes(java.nio.charset.StandardCharsets.UTF_8));
            byte[] texto = assinatura.sign();
            assinatura.initVerify(chavePublica); assinatura.update("dayflow-vapid".getBytes(java.nio.charset.StandardCharsets.UTF_8));
            if (!assinatura.verify(texto)) throw invalida("o par não confere");
        } catch (Exception erro) {
            if (erro instanceof IllegalStateException estado) throw estado;
            throw invalida("o par não confere");
        }
    }

    private static void validarContato(String contato) {
        try {
            URI uri = URI.create(contato == null ? "" : contato);
            if ("mailto".equalsIgnoreCase(uri.getScheme()) && uri.getSchemeSpecificPart() != null && !uri.getSchemeSpecificPart().isBlank()) return;
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null) return;
            if ("http".equalsIgnoreCase(uri.getScheme()) && ("localhost".equalsIgnoreCase(uri.getHost()) || "127.0.0.1".equals(uri.getHost()))) {
                LOG.warn("Contato local: serviços de push como o da Apple recusam.");
                return;
            }
        } catch (IllegalArgumentException ignorado) {
        }
        throw new IllegalStateException("Contato do push inválido: use https: ou mailto:");
    }

    private static IllegalStateException invalida(String motivo) {
        return new IllegalStateException("Chaves VAPID inválidas: " + motivo);
    }
}
