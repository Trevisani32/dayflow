package com.dayflow.lembretes.interno;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ResultadoDoEnvioTest {
    @Test void classificaStatus() { assertThat(ResultadoDoEnvio.doStatus(201)).isEqualTo(ResultadoDoEnvio.ENTREGUE); assertThat(ResultadoDoEnvio.doStatus(404)).isEqualTo(ResultadoDoEnvio.EXPIRADO); assertThat(ResultadoDoEnvio.doStatus(410)).isEqualTo(ResultadoDoEnvio.EXPIRADO); assertThat(ResultadoDoEnvio.doStatus(403)).isEqualTo(ResultadoDoEnvio.RECUSADO); assertThat(ResultadoDoEnvio.doStatus(429)).isEqualTo(ResultadoDoEnvio.TEMPORARIO); assertThat(ResultadoDoEnvio.doStatus(302)).isEqualTo(ResultadoDoEnvio.TEMPORARIO); }
    @Test void agregaUmaVezPorAparelho() { assertThat(ServicoDeLembretes.Agregado.de(List.of(ResultadoDoEnvio.ENTREGUE, ResultadoDoEnvio.TEMPORARIO))).isEqualTo(ServicoDeLembretes.Agregado.ENTREGUE); assertThat(ServicoDeLembretes.Agregado.de(List.of(ResultadoDoEnvio.ENTREGUE, ResultadoDoEnvio.INVALIDO))).isEqualTo(ServicoDeLembretes.Agregado.APAGAR); assertThat(ServicoDeLembretes.Agregado.de(List.of(ResultadoDoEnvio.TEMPORARIO, ResultadoDoEnvio.ERRO))).isEqualTo(ServicoDeLembretes.Agregado.FALHOU); }
    @Test void agregadoVazioEInvalido() { assertThatThrownBy(() -> ServicoDeLembretes.Agregado.de(List.of())).isInstanceOf(IllegalArgumentException.class); }
    @Test void defeitoDeMontagemNaoViraInscricaoInvalida() { assertThat(EnvioDePushHttp.classificar(new IllegalStateException("x"))).isEqualTo(ResultadoDoEnvio.ERRO); }

    @ParameterizedTest(name = "status {0}")
    @MethodSource("statusAdicionais")
    void classificaTodosOsStatusDoContrato(int status, ResultadoDoEnvio esperado) {
        assertThat(ResultadoDoEnvio.doStatus(status)).isEqualTo(esperado);
    }

    private static Stream<Arguments> statusAdicionais() {
        return Stream.of(
                Arguments.of(200, ResultadoDoEnvio.ENTREGUE),
                Arguments.of(202, ResultadoDoEnvio.ENTREGUE),
                Arguments.of(400, ResultadoDoEnvio.RECUSADO),
                Arguments.of(401, ResultadoDoEnvio.RECUSADO),
                Arguments.of(403, ResultadoDoEnvio.RECUSADO),
                Arguments.of(413, ResultadoDoEnvio.RECUSADO),
                Arguments.of(500, ResultadoDoEnvio.TEMPORARIO),
                Arguments.of(503, ResultadoDoEnvio.TEMPORARIO));
    }
}
