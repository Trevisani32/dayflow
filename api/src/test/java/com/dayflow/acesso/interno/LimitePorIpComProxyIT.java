package com.dayflow.acesso.interno;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import com.dayflow.suporte.InfraestruturaDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(InfraestruturaDeTeste.class)
class LimitePorIpComProxyIT {

    @LocalServerPort private int porta;
    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void contaPorIpDoXForwardedForQuandoOProxyEConfiavel() throws Exception {
        for (int tentativa = 0; tentativa < 50; tentativa++) {
            assertThat(entrarComSenhaErrada("203.0.113.10")).isEqualTo(401);
        }

        assertThat(entrarComSenhaErrada("203.0.113.10")).isEqualTo(429);
        assertThat(entrarComSenhaErrada("203.0.113.11")).isEqualTo(401);
    }

    @Test
    void agrupaIpv6DoMesmoPrefixoSessentaEQuatroDoProxy() throws Exception {
        for (int tentativa = 0; tentativa < 50; tentativa++) {
            assertThat(entrarComSenhaErrada(tentativa % 2 == 0 ? "2001:db8:10:20::1" : "2001:db8:10:20::2"))
                    .isEqualTo(401);
        }

        assertThat(entrarComSenhaErrada("2001:db8:10:20::3")).isEqualTo(429);
        assertThat(entrarComSenhaErrada("2001:db8:10:21::1")).isEqualTo(401);
    }

    private int entrarComSenhaErrada(String ipDoCliente) throws IOException, InterruptedException {
        String corpo = "{\"email\":\"ip-" + UUID.randomUUID() + "@teste.local\",\"senha\":\"senha-errada\"}";
        HttpRequest requisicao = HttpRequest.newBuilder(URI.create("http://localhost:" + porta + "/api/auth/entrar"))
                .header("Content-Type", "application/json")
                .header("X-Forwarded-For", ipDoCliente)
                .POST(HttpRequest.BodyPublishers.ofString(corpo))
                .build();
        return http.send(requisicao, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
}
