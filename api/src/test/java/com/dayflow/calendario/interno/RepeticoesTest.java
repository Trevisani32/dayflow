package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import static org.assertj.core.api.Assertions.assertThat;

class RepeticoesTest {

    @Test
    void eventoSemRepeticaoDentroDoPeriodoVoltaAData() {
        assertThat(entre("2030-01-10", null, null, "2030-01-01", "2030-01-31"))
                .containsExactly(data("2030-01-10"));
    }

    @Test
    void eventoSemRepeticaoAntesDoPeriodoNaoVolta() {
        assertThat(entre("2030-01-01", null, null, "2030-01-02", "2030-01-31")).isEmpty();
    }

    @Test
    void eventoSemRepeticaoDepoisDoPeriodoNaoVolta() {
        assertThat(entre("2030-02-01", null, null, "2030-01-01", "2030-01-31")).isEmpty();
    }

    @Test
    void repeticaoDiariaIncluiAAncoraQuandoElaCaiNoPeriodo() {
        assertThat(entre("2030-01-10", Repeticao.DIARIA, null, "2030-01-08", "2030-01-12"))
                .containsExactly(data("2030-01-10"), data("2030-01-11"), data("2030-01-12"));
    }

    @Test
    void repeticaoDiariaCalculaDiretoNoMeioDeSerieLonga() {
        assertThat(entre("2030-01-01", Repeticao.DIARIA, null, "2030-03-01", "2030-03-03"))
                .containsExactly(data("2030-03-01"), data("2030-03-02"), data("2030-03-03"));
    }

    @Test
    void repeticaoSemanalDeFevereiroMantemOIntervalo() {
        assertThat(entre("2030-01-02", Repeticao.SEMANAL, null, "2030-02-01", "2030-02-28"))
                .containsExactly(data("2030-02-06"), data("2030-02-13"), data("2030-02-20"), data("2030-02-27"));
    }

    @Test
    void repeticaoSemanalAtravesDoAnoUsaAAncora() {
        assertThat(entre("2029-12-26", Repeticao.SEMANAL, null, "2029-12-30", "2030-01-12"))
                .containsExactly(data("2030-01-02"), data("2030-01-09"));
    }

    @Test
    void repeticaoMensalNoDiaTrintaEUmaCaiNoUltimoDiaDosMesesCurtos() {
        assertThat(entre("2030-01-31", Repeticao.MENSAL, null, "2030-02-01", "2030-05-31"))
                .containsExactly(data("2030-02-28"), data("2030-03-31"), data("2030-04-30"), data("2030-05-31"));
    }

    @Test
    void repeticaoMensalNoAnoBissextoUsaVinteENoveDeFevereiro() {
        assertThat(entre("2028-01-31", Repeticao.MENSAL, null, "2028-02-01", "2028-02-29"))
                .containsExactly(data("2028-02-29"));
    }

    @Test
    void repeticaoMensalContaCadaOcorrenciaDaAncora() {
        assertThat(entre("2030-01-30", Repeticao.MENSAL, null, "2030-02-01", "2030-03-31"))
                .containsExactly(data("2030-02-28"), data("2030-03-30"));
    }

    @Test
    void repeticaoMensalPulaOcorrenciaDoPrimeiroIndiceQueCaiAntesDoPeriodo() {
        assertThat(entre("2030-01-10", Repeticao.MENSAL, null, "2030-02-15", "2030-03-20"))
                .containsExactly(data("2030-03-10"));
    }

    @Test
    void repeticaoAnualDoDiaVinteENoveDeFevereiroSeAjustaNosAnosComuns() {
        assertThat(entre("2028-02-29", Repeticao.ANUAL, null, "2029-01-01", "2032-12-31"))
                .containsExactly(data("2029-02-28"), data("2030-02-28"), data("2031-02-28"), data("2032-02-29"));
    }

    @Test
    void fimDaRepeticaoEInclusivo() {
        assertThat(entre("2030-01-01", Repeticao.DIARIA, "2030-01-05", "2030-01-01", "2030-01-31"))
                .containsExactly(data("2030-01-01"), data("2030-01-02"), data("2030-01-03"), data("2030-01-04"), data("2030-01-05"));
    }

    @Test
    void fimEntreOcorrenciasNaoIncluiAProxima() {
        assertThat(entre("2030-01-02", Repeticao.SEMANAL, "2030-01-20", "2030-01-01", "2030-01-31"))
                .containsExactly(data("2030-01-02"), data("2030-01-09"), data("2030-01-16"));
    }

    @Test
    void repeticaoEncerradaAntesDoPeriodoNaoVolta() {
        assertThat(entre("2030-01-01", Repeticao.DIARIA, "2030-01-05", "2030-02-01", "2030-02-28")).isEmpty();
    }

    @Test
    void serieQueComecaDepoisDoFimDoPeriodoNaoVolta() {
        assertThat(entre("2030-02-01", Repeticao.DIARIA, null, "2030-01-01", "2030-01-31")).isEmpty();
    }

    @Test
    void repeticaoDiariaSecularComecaDiretoNoPeriodoPedido() {
        List<LocalDate> ocorrencias = entre("2000-01-01", Repeticao.DIARIA, null, "2100-12-01", "2100-12-31");

        assertThat(ocorrencias).hasSize(31).startsWith(data("2100-12-01")).endsWith(data("2100-12-31"));
    }

    @Test
    void proximaOcorrenciaMensalAvancaQuandoOPrimeiroIndiceAindaCaiAntesDeHoje() {
        assertThat(Repeticoes.proximaDesde(data("2030-01-10"), Repeticao.MENSAL, null, data("2030-02-15")))
                .hasValue(data("2030-03-10"));
    }

    @Test
    void proximaOcorrenciaIncluiORepeteAte() {
        assertThat(Repeticoes.proximaDesde(data("2030-01-02"), Repeticao.SEMANAL,
                data("2030-01-09"), data("2030-01-09"))).hasValue(data("2030-01-09"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("proximas")
    void proximaOcorrenciaConsideraADataDeHojeEOFimDaSerie(String caso, String ancora, Repeticao repeticao,
                                                            String repeteAte, String hoje, String esperada) {
        LocalDate proxima = Repeticoes.proximaDesde(data(ancora), repeticao,
                repeteAte == null ? null : data(repeteAte), data(hoje)).orElse(null);

        assertThat(proxima).isEqualTo(esperada == null ? null : data(esperada));
    }

    private static Stream<Arguments> proximas() {
        return Stream.of(
                Arguments.of("semanal depois de hoje", "2030-01-02", Repeticao.SEMANAL, null, "2030-01-03", "2030-01-09"),
                Arguments.of("semanal no proprio dia", "2030-01-02", Repeticao.SEMANAL, null, "2030-01-09", "2030-01-09"),
                Arguments.of("serie encerrada", "2030-01-02", Repeticao.SEMANAL, "2030-01-09", "2030-01-10", null),
                Arguments.of("evento unico futuro", "2030-01-10", null, null, "2030-01-03", "2030-01-10"),
                Arguments.of("evento unico passado", "2030-01-02", null, null, "2030-01-03", null));
    }

    private List<LocalDate> entre(String ancora, Repeticao repeticao, String repeteAte, String de, String ate) {
        return Repeticoes.entre(data(ancora), repeticao, repeteAte == null ? null : data(repeteAte), data(de), data(ate));
    }

    private static LocalDate data(String texto) {
        return LocalDate.parse(texto);
    }
}
