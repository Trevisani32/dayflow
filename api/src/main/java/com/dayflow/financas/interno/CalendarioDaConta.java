package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.time.YearMonth;

public final class CalendarioDaConta {
    private CalendarioDaConta() { }
    public static boolean ocorreEm(YearMonth primeiro, YearMonth ultimo, YearMonth mes) {
        return !mes.isBefore(primeiro) && (ultimo == null || !mes.isAfter(ultimo));
    }
    public static LocalDate vencimento(YearMonth mes, int dia) { return mes.atDay(Math.min(dia, mes.lengthOfMonth())); }
    public static LocalDate dataDoPagamento(YearMonth mes, int dia, LocalDate hoje) {
        return YearMonth.from(hoje).equals(mes) ? hoje : vencimento(mes, dia);
    }
}
