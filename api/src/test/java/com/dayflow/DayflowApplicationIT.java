package com.dayflow;

import com.dayflow.suporte.IntegracaoBase;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DayflowApplicationIT extends IntegracaoBase {

    @Test
    void healthEstaDisponivelERotaDaApiSemTokenPedeAutenticacao() {
        assertThat(mvc.get().uri("/actuator/health")).hasStatus(200)
                .bodyJson().extractingPath("status").isEqualTo("UP");
        assertThat(mvc.get().uri("/api/inexistente")).hasStatus(401);
        assertThat(mvc.get().uri("/v3/api-docs")).hasStatus(404);
    }
}
