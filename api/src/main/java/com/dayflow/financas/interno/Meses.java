package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;

import com.dayflow.compartilhado.erro.CampoInvalidoException;

public final class Meses {
    private static final Pattern FORMATO = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");
    private static final DateTimeFormatter FORMATADOR = DateTimeFormatter.ofPattern("uuuu-MM");
    private Meses() { }
    public static YearMonth ler(String texto, String campo) {
        if (texto == null || !FORMATO.matcher(texto).matches()) throw new CampoInvalidoException(campo, "Use o formato aaaa-mm.");
        try {
            YearMonth mes = YearMonth.parse(texto, FORMATADOR);
            if (mes.getYear() < 2000 || mes.getYear() > 2100) throw new CampoInvalidoException(campo, "Escolha um mês entre 2000 e 2100.");
            return mes;
        } catch (DateTimeParseException e) { throw new CampoInvalidoException(campo, "Use o formato aaaa-mm."); }
    }
    public static String texto(LocalDate primeiroDia) { return YearMonth.from(primeiroDia).toString(); }
    public static void exigirJanela(YearMonth de, YearMonth ate) {
        if (ate.isBefore(de) || de.plusMonths(11).isBefore(ate)) throw new CampoInvalidoException("ate", "Escolha um período de até 12 meses.");
    }
}
