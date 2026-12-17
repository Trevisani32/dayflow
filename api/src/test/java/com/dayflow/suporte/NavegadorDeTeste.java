package com.dayflow.suporte;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;

/** Inscrição P-256 válida de um navegador para os testes de integração. */
public final class NavegadorDeTeste {
    private NavegadorDeTeste() {
    }

    public static String inscricao(String endpoint) {
        return novaInscricao(endpoint).json();
    }

    public static Inscricao novaInscricao(String endpoint) {
        try {
            KeyPairGenerator gerador = KeyPairGenerator.getInstance("EC");
            gerador.initialize(new ECGenParameterSpec("secp256r1"));
            KeyPair par = gerador.generateKeyPair();
            ECPublicKey chave = (ECPublicKey) par.getPublic();
            byte[] ponto = ponto(chave);
            byte[] auth = new byte[16];
            java.security.SecureRandom.getInstanceStrong().nextBytes(auth);
            String json = "{\"endpoint\":\"" + endpoint + "\",\"p256dh\":\"" + base64(ponto) + "\",\"auth\":\"" + base64(auth) + "\"}";
            return new Inscricao(json, par.getPrivate(), ponto, auth);
        } catch (Exception erro) {
            throw new IllegalStateException(erro);
        }
    }

    /** Decifra um pedido aes128gcm enviado ao par de chaves da inscricao. */
    public static String decifrar(Inscricao inscricao, byte[] corpo) {
        try {
            ByteBuffer cabecalho = ByteBuffer.wrap(corpo);
            byte[] salt = new byte[16]; cabecalho.get(salt);
            int tamanhoDoRegistro = cabecalho.getInt();
            int tamanhoDoId = Byte.toUnsignedInt(cabecalho.get());
            if (tamanhoDoRegistro <= 16 || tamanhoDoId != 65 || cabecalho.remaining() <= tamanhoDoId) throw new IllegalArgumentException("Corpo aes128gcm invalido.");
            byte[] publicaDoRemetente = new byte[tamanhoDoId]; cabecalho.get(publicaDoRemetente);
            byte[] textoCifrado = new byte[cabecalho.remaining()]; cabecalho.get(textoCifrado);
            return decifrar(inscricao.chavePrivada(), inscricao.chavePublica(), inscricao.auth(), salt, publicaDoRemetente, textoCifrado);
        } catch (Exception erro) {
            throw new IllegalStateException("Nao foi possivel decifrar o pedido de push.", erro);
        }
    }

    /** Vetor do exemplo da secao 5 e do Apendice A da RFC 8291. */
    public static String decifrarExemploDaRfc8291() {
        byte[] privado = decodificar("q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94");
        byte[] publico = decodificar("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4");
        byte[] auth = decodificar("BTBZMqHH6r4Tts7J_aSIgg");
        byte[] corpo = decodificar("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
        try {
            ByteBuffer cabecalho = ByteBuffer.wrap(corpo);
            byte[] salt = new byte[16]; cabecalho.get(salt);
            int registro = cabecalho.getInt();
            int tamanhoDoId = Byte.toUnsignedInt(cabecalho.get());
            if (registro != 4096 || tamanhoDoId != 65) throw new IllegalStateException("Vetor RFC invalido.");
            byte[] publicaDoRemetente = new byte[tamanhoDoId]; cabecalho.get(publicaDoRemetente);
            byte[] textoCifrado = new byte[cabecalho.remaining()]; cabecalho.get(textoCifrado);
            return decifrar(chavePrivada(privado), publico, auth, salt, publicaDoRemetente, textoCifrado);
        } catch (Exception erro) {
            throw new IllegalStateException("Nao foi possivel decifrar o exemplo RFC 8291.", erro);
        }
    }

    /** Confere assinatura ES256 e campos essenciais do JWT VAPID capturado. */
    public static Vapid conferirVapid(String autorizacao, String origemEsperada) {
        try {
            if (autorizacao == null || !autorizacao.startsWith("vapid t=") || !autorizacao.contains(", k=")) throw new IllegalArgumentException("Cabecalho VAPID invalido.");
            String jwt = autorizacao.substring("vapid t=".length(), autorizacao.indexOf(", k="));
            String publica = autorizacao.substring(autorizacao.indexOf(", k=") + 4);
            String[] partes = jwt.split("\\.");
            if (partes.length != 3) throw new IllegalArgumentException("JWT VAPID invalido.");
            Signature assinatura = Signature.getInstance("SHA256withECDSA");
            assinatura.initVerify(chavePublica(decodificar(publica)));
            assinatura.update((partes[0] + "." + partes[1]).getBytes(StandardCharsets.US_ASCII));
            if (!assinatura.verify(derDaAssinaturaJose(decodificar(partes[2])))) throw new IllegalArgumentException("Assinatura VAPID invalida.");
            String carga = new String(decodificar(partes[1]), StandardCharsets.UTF_8);
            if (!carga.contains("\"aud\":\"" + origemEsperada + "\"") || !carga.contains("\"sub\":\"https://dayflow.teste.local\"")) throw new IllegalArgumentException("Carga VAPID invalida.");
            return new Vapid(publica, carga);
        } catch (Exception erro) {
            throw new IllegalStateException("Nao foi possivel conferir o VAPID.", erro);
        }
    }

    private static String decifrar(PrivateKey privadaDoNavegador, byte[] publicaDoNavegador, byte[] auth, byte[] salt,
                                   byte[] publicaDoRemetente, byte[] textoCifrado) throws Exception {
        KeyAgreement acordo = KeyAgreement.getInstance("ECDH");
        acordo.init(privadaDoNavegador);
        acordo.doPhase(chavePublica(publicaDoRemetente), true);
        byte[] segredo = acordo.generateSecret();
        byte[] info = juntar("WebPush: info".getBytes(StandardCharsets.US_ASCII), new byte[] {0}, publicaDoNavegador, publicaDoRemetente);
        byte[] ikm = expandir(extrair(auth, segredo), info, 32);
        byte[] prk = extrair(salt, ikm);
        byte[] cek = expandir(prk, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = expandir(prk, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);
        Cipher cifra = Cipher.getInstance("AES/GCM/NoPadding");
        cifra.init(Cipher.DECRYPT_MODE, new javax.crypto.spec.SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] semCifra = cifra.doFinal(textoCifrado);
        int delimitador = semCifra.length - 1;
        while (delimitador >= 0 && semCifra[delimitador] == 0) delimitador--;
        if (delimitador < 0 || semCifra[delimitador] != 2) throw new IllegalArgumentException("Delimitador aes128gcm invalido.");
        return new String(semCifra, 0, delimitador, StandardCharsets.UTF_8);
    }

    private static byte[] extrair(byte[] salt, byte[] ikm) throws Exception { return hmac(salt, ikm); }
    private static byte[] expandir(byte[] prk, byte[] info, int tamanho) throws Exception { return java.util.Arrays.copyOf(hmac(prk, juntar(info, new byte[] {1})), tamanho); }
    private static byte[] hmac(byte[] chave, byte[] dados) throws Exception { Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new javax.crypto.spec.SecretKeySpec(chave, "HmacSHA256")); return mac.doFinal(dados); }
    private static byte[] juntar(byte[]... partes) { int tamanho=0; for(byte[] parte:partes)tamanho+=parte.length; byte[] resultado=new byte[tamanho]; int inicio=0; for(byte[] parte:partes){System.arraycopy(parte,0,resultado,inicio,parte.length);inicio+=parte.length;} return resultado; }
    private static byte[] decodificar(String valor) { return Base64.getUrlDecoder().decode(valor); }
    private static byte[] derDaAssinaturaJose(byte[] jose) {
        if (jose.length != 64) throw new IllegalArgumentException("Assinatura ES256 invalida.");
        byte[] r = inteiroDer(java.util.Arrays.copyOfRange(jose, 0, 32));
        byte[] s = inteiroDer(java.util.Arrays.copyOfRange(jose, 32, 64));
        byte[] sequencia = juntar(new byte[] {2, (byte) r.length}, r, new byte[] {2, (byte) s.length}, s);
        return juntar(new byte[] {48, (byte) sequencia.length}, sequencia);
    }
    private static byte[] inteiroDer(byte[] valor) { int inicio=0; while(inicio<valor.length-1 && valor[inicio]==0)inicio++; byte[] semZero=java.util.Arrays.copyOfRange(valor,inicio,valor.length); return (semZero[0]&0x80)==0 ? semZero : juntar(new byte[] {0},semZero); }
    private static PrivateKey chavePrivada(byte[] bytes) throws Exception { return KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(new BigInteger(1, bytes), parametros())); }
    private static PublicKey chavePublica(byte[] bytes) throws Exception { return KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(new BigInteger(1, java.util.Arrays.copyOfRange(bytes,1,33)), new BigInteger(1, java.util.Arrays.copyOfRange(bytes,33,65))), parametros())); }
    private static ECParameterSpec parametros() throws Exception { KeyPairGenerator gerador=KeyPairGenerator.getInstance("EC"); gerador.initialize(new ECGenParameterSpec("secp256r1")); return ((ECPublicKey)gerador.generateKeyPair().getPublic()).getParams(); }

    private static byte[] ponto(ECPublicKey chave) {
        byte[] ponto = new byte[65];
        ponto[0] = 4;
        copiar(chave.getW().getAffineX().toByteArray(), ponto, 1);
        copiar(chave.getW().getAffineY().toByteArray(), ponto, 33);
        return ponto;
    }

    private static void copiar(byte[] origem, byte[] destino, int inicio) {
        int quantidade = Math.min(32, origem.length);
        System.arraycopy(origem, origem.length - quantidade, destino, inicio + 32 - quantidade, quantidade);
    }

    private static String base64(byte[] valor) { return Base64.getUrlEncoder().withoutPadding().encodeToString(valor); }

    public record Inscricao(String json, PrivateKey chavePrivada, byte[] chavePublica, byte[] auth) {
        public Inscricao { chavePublica = chavePublica.clone(); auth = auth.clone(); }
        @Override public byte[] chavePublica() { return chavePublica.clone(); }
        @Override public byte[] auth() { return auth.clone(); }
    }
    public record Vapid(String chavePublica, String carga) { }
}
