package com.dayflow.lembretes.interno;

import java.lang.reflect.Field;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AparelhoTest {
    @Test void reinscricaoDoMesmoEndpointZeraFalhasSeguidas() throws Exception {
        Aparelho aparelho = new Aparelho(1L, "http://localhost/push", "p256dh", "auth", "vapid", Instant.EPOCH);
        Field falhas = Aparelho.class.getDeclaredField("falhasSeguidas");
        falhas.setAccessible(true);
        falhas.setInt(aparelho, 5);

        aparelho.atualizar("http://localhost/push", "p256dh-novo", "auth-novo", "vapid", Instant.EPOCH.plusSeconds(1));

        assertThat(aparelho.falhasSeguidas()).isZero();
    }
}
