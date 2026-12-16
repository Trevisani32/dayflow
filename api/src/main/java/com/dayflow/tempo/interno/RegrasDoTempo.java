package com.dayflow.tempo.interno;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import com.dayflow.compartilhado.erro.CampoInvalidoException;

final class RegrasDoTempo {

    static final long DOZE_HORAS = 43_200;

    private RegrasDoTempo() {
    }

    static int minutosDoCronometro(long segundos) {
        return Math.max(1, (int) ((segundos + 30) / 60));
    }

    static boolean longo(long segundos) {
        return segundos > DOZE_HORAS;
    }

    static LocalDate diaDe(Instant instante, ZoneId zona) {
        return instante.atZone(zona).toLocalDate();
    }

    static void validarMinutos(Integer minutos) {
        if (minutos == null || minutos < 1) {
            throw new CampoInvalidoException("minutos", "Informe as horas ou os minutos.");
        }
        if (minutos > 1440) {
            throw new CampoInvalidoException("minutos", "No máximo 24 horas por registro.");
        }
    }

    static void validarDia(LocalDate dia, LocalDate hoje) {
        if (dia == null) {
            throw new CampoInvalidoException("dia", "Escolha o dia.");
        }
        if (dia.getYear() < 2000 || dia.getYear() > 2100) {
            throw new CampoInvalidoException("dia", "Escolha uma data entre 2000 e 2100.");
        }
        if (dia.isAfter(hoje)) {
            throw new CampoInvalidoException("dia", "O dia não pode ser no futuro.");
        }
    }

    static void validarDentroDoDecorrido(int minutos, Instant inicio, Instant agora) {
        if (minutos * 60L > Duration.between(inicio, agora).getSeconds() + 30) {
            throw new CampoInvalidoException("minutos", "Não pode passar do tempo em que o cronômetro ficou ligado.");
        }
    }
}
