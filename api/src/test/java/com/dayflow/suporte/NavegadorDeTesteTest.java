package com.dayflow.suporte;

import java.util.Base64;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class NavegadorDeTesteTest {
    @Test void geraInscricaoComPontoP256EAuthDeDezesseisBytes() throws Exception {
        var inscricao = JsonMapper.builder().build().readTree(NavegadorDeTeste.inscricao("http://localhost:12345/push/rfc"));
        byte[] ponto = Base64.getUrlDecoder().decode(inscricao.get("p256dh").asString());
        byte[] auth = Base64.getUrlDecoder().decode(inscricao.get("auth").asString());

        assertThat(inscricao.get("endpoint").asString()).isEqualTo("http://localhost:12345/push/rfc");
        assertThat(ponto).hasSize(65).startsWith((byte) 4);
        assertThat(auth).hasSize(16);
    }

    @Test void decifraOExemploDoApendiceADaRfc8291() {
        assertThat(NavegadorDeTeste.decifrarExemploDaRfc8291())
                .isEqualTo("When I grow up, I want to be a watermelon");
    }
}
