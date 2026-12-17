package com.dayflow.lembretes.interno;

import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.ServicoDePushFalso;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(OutputCaptureExtension.class)
class EnvioDePushHttpTest {
    private static final String CHAVE_PUBLICA = "BDSQMZxnIe2wG1dLwn7K71-amgvJj3n8RZyTwHhCzbMiroVtICwwd4ck2vg2KibzbJWmeCa_lQEZ0GF0caSgZOk";
    private static final String CHAVE_PRIVADA = "MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg7mcKOPJ9JHQYOA7BPLDGZgALsr-js08-HW3qfX3575KhRANCAAQ0kDGcZyHtsBtXS8J-yu9fmpoLyY95_EWck8B4Qs2zIq6FbSAsMHeHJNr4Niom82yVpngmv5UBGdBhdHGkoGTp";

    @Test void respostasRecusadasETemporariasRegistramStatusEHostSemExporCredenciais(CapturedOutput saida) {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            EnvioDePushHttp envio = new EnvioDePushHttp(chaves(), propriedades());
            for (int status : List.of(400, 401, 403, 413)) {
                String identificador = "recusado-" + status;
                push.responder(identificador, status);
                assertThat(envio.enviar(aparelho(push.endpoint(identificador)), TextosDosLembretes.teste(Instant.parse("2026-12-17T12:00:00Z")), Instant.parse("2026-12-17T12:00:00Z")).join())
                        .isEqualTo(ResultadoDoEnvio.RECUSADO);
            }
            for (int status : List.of(429, 500)) {
                String identificador = "temporario-" + status;
                push.responder(identificador, status);
                assertThat(envio.enviar(aparelho(push.endpoint(identificador)), TextosDosLembretes.teste(Instant.parse("2026-12-17T12:00:00Z")), Instant.parse("2026-12-17T12:00:00Z")).join())
                        .isEqualTo(ResultadoDoEnvio.TEMPORARIO);
            }

            String logs = saida.getAll();
            assertThat(logs).contains("400", "401", "403", "413", "429", "500", "localhost");
            assertThat(logs).doesNotContain(push.endpoint("recusado-400"), CHAVE_PUBLICA, "As notificações deste aparelho estão funcionando.");
        }
    }

    private static Aparelho aparelho(String endpoint) {
        NavegadorDeTeste.Inscricao inscricao = NavegadorDeTeste.novaInscricao(endpoint);
        return new Aparelho(1L, endpoint, Base64.getUrlEncoder().withoutPadding().encodeToString(inscricao.chavePublica()),
                Base64.getUrlEncoder().withoutPadding().encodeToString(inscricao.auth()), CHAVE_PUBLICA, Instant.EPOCH);
    }

    private static ChavesVapid chaves() {
        return new ChavesVapid(propriedades());
    }

    private static PropriedadesDosLembretes propriedades() {
        return new PropriedadesDosLembretes(CHAVE_PUBLICA, CHAVE_PRIVADA, "https://dayflow.teste.local", List.of("http://localhost"), Duration.ofSeconds(2));
    }
}
