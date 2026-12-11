package com.dayflow;

import java.time.Clock;

import com.dayflow.suporte.InfraestruturaDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(InfraestruturaDeTeste.class)
class ContextoIT {

    @Autowired
    private Clock clock;

    @Test
    void contextoSobeETemRelogio() {
        assertThat(clock).isNotNull();
    }
}
