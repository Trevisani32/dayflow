package com.dayflow.lembretes.interno;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.spec.ECGenParameterSpec;
import java.time.Duration;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ChavesVapidTest {
    @Test void ligaComParValido() throws Exception {
        ChavesVapid chaves = chaves(par("secp256r1"), "https://dayflow.exemplo.com");
        assertThat(chaves.ligado()).isTrue();
        assertThat(chaves.publica()).isPresent();
    }

    @Test void desligaComAsDuasChavesVazias() {
        ChavesVapid chaves = new ChavesVapid(propriedades("", "", ""));
        assertThat(chaves.ligado()).isFalse();
        assertThat(chaves.publica()).isEmpty();
    }

    @Test void exigeAsDuasChaves() throws Exception {
        Par par = par("secp256r1");
        assertThatThrownBy(() -> new ChavesVapid(propriedades(par.publica(), "", "https://dayflow.exemplo.com"))).isInstanceOf(IllegalStateException.class);
    }

    @Test void recusaChavePrivadaQueNaoDecodifica() throws Exception {
        Par par = par("secp256r1");
        assertThatThrownBy(() -> new ChavesVapid(propriedades(par.publica(), "%%%%", "https://dayflow.exemplo.com"))).isInstanceOf(IllegalStateException.class);
    }
    @Test void erroDeDecodificacaoNaoRepeteOValorDaChave() throws Exception {
        Par par = par("secp256r1");
        String invalida = "%%%%";
        assertThatThrownBy(() -> new ChavesVapid(propriedades(par.publica(), invalida, "https://dayflow.exemplo.com"))).hasMessageNotContaining(invalida);
    }

    @Test void recusaChavePublicaSemPontoCompleto() throws Exception {
        Par par = par("secp256r1");
        String curta = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[64]);
        assertThatThrownBy(() -> new ChavesVapid(propriedades(curta, par.privada(), "https://dayflow.exemplo.com"))).isInstanceOf(IllegalStateException.class);
    }

    @Test void recusaParDeCurvasDiferentesESemVazarChaves() throws Exception {
        Par publica = par("secp256r1");
        Par privada = par("secp384r1");
        assertThatThrownBy(() -> new ChavesVapid(propriedades(publica.publica(), privada.privada(), "https://dayflow.exemplo.com")))
                .isInstanceOf(IllegalStateException.class).hasMessageNotContaining(publica.publica()).hasMessageNotContaining(privada.privada());
    }

    @Test void recusaParComChavePublicaDeOutroPar() throws Exception {
        Par um = par("secp256r1");
        Par outro = par("secp256r1");
        assertThatThrownBy(() -> new ChavesVapid(propriedades(outro.publica(), um.privada(), "https://dayflow.exemplo.com"))).isInstanceOf(IllegalStateException.class);
    }

    @Test void aceitaContatosPermitidos() throws Exception {
        Par par = par("secp256r1");
        assertThat(chaves(par, "mailto:contato@exemplo.com").ligado()).isTrue();
        assertThat(chaves(par, "http://localhost:8089").ligado()).isTrue();
    }

    @Test void recusaContatoInvalidoComPushLigadoEMantemDesligadoSemChaves() throws Exception {
        Par par = par("secp256r1");
        assertThatThrownBy(() -> chaves(par, "ftp://x")).hasMessageContaining("Contato do push inválido");
        assertThat(new ChavesVapid(propriedades("", "", "")).ligado()).isFalse();
    }

    @Test void recusaContatoHttpForaDoLocalhostESemHost() throws Exception {
        Par par = par("secp256r1");

        assertThatThrownBy(() -> chaves(par, "http://exemplo.com")).hasMessageContaining("Contato do push inválido");
        assertThatThrownBy(() -> chaves(par, "https:sem-host")).hasMessageContaining("Contato do push inválido");
    }

    private static ChavesVapid chaves(Par par, String contato) { return new ChavesVapid(propriedades(par.publica(), par.privada(), contato)); }
    private static PropriedadesDosLembretes propriedades(String publica, String privada, String contato) { return new PropriedadesDosLembretes(publica, privada, contato, List.of("http://localhost"), Duration.ofSeconds(1)); }
    private static Par par(String curva) throws Exception {
        KeyPairGenerator gerador = KeyPairGenerator.getInstance("EC");
        gerador.initialize(new ECGenParameterSpec(curva));
        KeyPair par = gerador.generateKeyPair();
        java.security.interfaces.ECPublicKey publica = (java.security.interfaces.ECPublicKey) par.getPublic();
        byte[] ponto = new byte[65]; ponto[0] = 4;
        copiar(publica.getW().getAffineX().toByteArray(), ponto, 1);
        copiar(publica.getW().getAffineY().toByteArray(), ponto, 33);
        return new Par(Base64.getUrlEncoder().withoutPadding().encodeToString(ponto), Base64.getUrlEncoder().withoutPadding().encodeToString(par.getPrivate().getEncoded()));
    }
    private static void copiar(byte[] origem, byte[] destino, int inicio) { System.arraycopy(origem, Math.max(0, origem.length - 32), destino, inicio + 32 - Math.min(32, origem.length), Math.min(32, origem.length)); }
    private record Par(String publica, String privada) { }
}
