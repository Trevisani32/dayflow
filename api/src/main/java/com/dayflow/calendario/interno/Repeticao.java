package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

public enum Repeticao {
    DIARIA, SEMANAL, MENSAL, ANUAL;

    LocalDate enesima(LocalDate ancora, long indice) {
        return switch (this) {
            case DIARIA -> ancora.plusDays(indice);
            case SEMANAL -> ancora.plusWeeks(indice);
            case MENSAL -> ancora.plusMonths(indice);
            case ANUAL -> ancora.plusYears(indice);
        };
    }

    long primeiroIndice(LocalDate ancora, LocalDate de) {
        if (!de.isAfter(ancora)) {
            return 0;
        }
        return switch (this) {
            case DIARIA -> ChronoUnit.DAYS.between(ancora, de);
            case SEMANAL -> Math.floorDiv(ChronoUnit.DAYS.between(ancora, de) + 6, 7);
            case MENSAL -> ChronoUnit.MONTHS.between(YearMonth.from(ancora), YearMonth.from(de));
            case ANUAL -> de.getYear() - ancora.getYear();
        };
    }
}
