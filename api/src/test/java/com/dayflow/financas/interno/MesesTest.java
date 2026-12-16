package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MesesTest {
    @Test void leMesValido() { assertThat(Meses.ler("2026-12", "mes")).isEqualTo(YearMonth.of(2026, 12)); }
    @Test void recusaFormatosInvalidos() {
        for (String texto : List.of("2026-13", "2026-1", "26-12", "2026-12-01", "")) {
            assertThatThrownBy(() -> Meses.ler(texto, "mes")).isInstanceOf(CampoInvalidoException.class).hasMessage("Use o formato aaaa-mm.").extracting("campo").isEqualTo("mes");
        }
        assertThatThrownBy(() -> Meses.ler(null, "mes")).isInstanceOf(CampoInvalidoException.class).hasMessage("Use o formato aaaa-mm.");
    }
    @Test void recusaAnoForaDaFaixaEIncluiAsBordas() {
        assertThatThrownBy(() -> Meses.ler("1999-12", "mes")).hasMessage("Escolha um mês entre 2000 e 2100.");
        assertThatThrownBy(() -> Meses.ler("2101-01", "mes")).hasMessage("Escolha um mês entre 2000 e 2100.");
        assertThat(Meses.ler("2000-01", "mes")).isEqualTo(YearMonth.of(2000, 1));
        assertThat(Meses.ler("2100-12", "mes")).isEqualTo(YearMonth.of(2100, 12));
    }
    @Test void aceitaJanelaDeDozeMeses() { Meses.exigirJanela(YearMonth.of(2026, 1), YearMonth.of(2026, 12)); }
    @Test void recusaJanelaInvalida() {
        assertThatThrownBy(() -> Meses.exigirJanela(YearMonth.of(2026, 1), YearMonth.of(2027, 1))).isInstanceOf(CampoInvalidoException.class).extracting("campo").isEqualTo("ate");
        assertThatThrownBy(() -> Meses.exigirJanela(YearMonth.of(2026, 12), YearMonth.of(2026, 11))).isInstanceOf(CampoInvalidoException.class).extracting("campo").isEqualTo("ate");
    }
    @Test void formataPrimeiroDiaDoMes() { assertThat(Meses.texto(LocalDate.of(2026, 12, 1))).isEqualTo("2026-12"); }
}
