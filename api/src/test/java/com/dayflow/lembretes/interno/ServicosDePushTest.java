package com.dayflow.lembretes.interno;

import java.time.Duration;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import static org.assertj.core.api.Assertions.assertThat;

class ServicosDePushTest {
    private final ServicosDePush servicos = new ServicosDePush(new PropriedadesDosLembretes("", "", "", List.of("https://fcm.googleapis.com", "https://*.push.services.mozilla.com", "https://web.push.apple.com", "https://*.notify.windows.com"), Duration.ofSeconds(1)));
    @Test void aceitaServicosPermitidos() { assertThat(servicos.permitido("https://fcm.googleapis.com/fcm/send/x")).isTrue(); assertThat(servicos.permitido("https://updates.push.services.mozilla.com/x")).isTrue(); assertThat(servicos.permitido("https://web.push.apple.com/x")).isTrue(); }
    @Test void recusaSufixoSemSubdominioEOrigemParecida() { assertThat(servicos.permitido("https://push.services.mozilla.com/x")).isFalse(); assertThat(servicos.permitido("https://evil-fcm.googleapis.com.example.com/x")).isFalse(); }
    @Test void recusaEsquemaPortaEUserInfo() { assertThat(servicos.permitido("http://fcm.googleapis.com/x")).isFalse(); assertThat(servicos.permitido("https://fcm.googleapis.com:8443/x")).isFalse(); assertThat(servicos.permitido("https://u@fcm.googleapis.com/x")).isFalse(); }
    @Test void localhostDoPerfilDeTesteAceitaPortaLivre() { ServicosDePush local = new ServicosDePush(new PropriedadesDosLembretes("", "", "", List.of("http://localhost"), Duration.ofSeconds(1))); assertThat(local.permitido("http://localhost:4567/push")).isTrue(); }

    @ParameterizedTest(name = "origem {0}")
    @MethodSource("origens")
    void aplicaEsquemaHostPortaEUsuario(String caso, String endpoint, boolean permitido) {
        assertThat(servicos.permitido(endpoint)).isEqualTo(permitido);
    }

    private static Stream<Arguments> origens() {
        return Stream.of(
                Arguments.of("windows", "https://wns2-par02p.notify.windows.com/x", true),
                Arguments.of("maiúsculas", "https://FCM.GOOGLEAPIS.COM/x", true),
                Arguments.of("host sem subdominio", "https://push.services.mozilla.com/x", false),
                Arguments.of("sufixo enganoso", "https://evil-fcm.googleapis.com.example.com/x", false),
                Arguments.of("http externo", "http://fcm.googleapis.com/x", false),
                Arguments.of("porta https", "https://fcm.googleapis.com:8443/x", false),
                Arguments.of("usuario", "https://user@fcm.googleapis.com/x", false),
                Arguments.of("ip literal", "https://127.0.0.1/x", false));
    }
}
