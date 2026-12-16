package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CalendarioDaContaTest {
    @Test void ajustaDiaNoFimDeMesesCurtos() {
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2027, 2), 31)).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2028, 2), 31)).isEqualTo(LocalDate.of(2028, 2, 29));
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2026, 4), 31)).isEqualTo(LocalDate.of(2026, 4, 30));
    }
    @Test void mantemDiasQueExistem() {
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2026, 12), 10)).isEqualTo(LocalDate.of(2026, 12, 10));
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2026, 2), 28)).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(CalendarioDaConta.vencimento(YearMonth.of(2026, 2), 29)).isEqualTo(LocalDate.of(2026, 2, 28));
    }
    @Test void ocorreSemFimAPartirDoPrimeiroMes() {
        assertThat(CalendarioDaConta.ocorreEm(YearMonth.of(2026, 12), null, YearMonth.of(2026, 12))).isTrue();
        assertThat(CalendarioDaConta.ocorreEm(YearMonth.of(2026, 12), null, YearMonth.of(2026, 11))).isFalse();
    }
    @Test void incluiOUltimoMes() {
        assertThat(CalendarioDaConta.ocorreEm(YearMonth.of(2026, 12), YearMonth.of(2027, 3), YearMonth.of(2027, 3))).isTrue();
        assertThat(CalendarioDaConta.ocorreEm(YearMonth.of(2026, 12), YearMonth.of(2027, 3), YearMonth.of(2027, 4))).isFalse();
    }
    @Test void ocorreQuandoPrimeiroEUltimoSaoIguais() { assertThat(CalendarioDaConta.ocorreEm(YearMonth.of(2026, 12), YearMonth.of(2026, 12), YearMonth.of(2026, 12))).isTrue(); }
    @Test void pagaHojeQuandoHojeEstaNoMes() { assertThat(CalendarioDaConta.dataDoPagamento(YearMonth.of(2026, 12), 10, LocalDate.of(2026, 12, 15))).isEqualTo(LocalDate.of(2026, 12, 15)); }
    @Test void pagaNoVencimentoQuandoMesPassou() { assertThat(CalendarioDaConta.dataDoPagamento(YearMonth.of(2026, 11), 31, LocalDate.of(2026, 12, 15))).isEqualTo(LocalDate.of(2026, 11, 30)); }
    @Test void pagaNoVencimentoQuandoMesAindaVira() { assertThat(CalendarioDaConta.dataDoPagamento(YearMonth.of(2027, 1), 5, LocalDate.of(2026, 12, 31))).isEqualTo(LocalDate.of(2027, 1, 5)); }
    @Test void pagaHojeMesmoAntesDoVencimento() { assertThat(CalendarioDaConta.dataDoPagamento(YearMonth.of(2026, 12), 31, LocalDate.of(2026, 12, 1))).isEqualTo(LocalDate.of(2026, 12, 1)); }
}
