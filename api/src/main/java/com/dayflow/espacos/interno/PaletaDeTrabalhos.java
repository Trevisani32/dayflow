package com.dayflow.espacos.interno;

import java.util.List;
import java.util.Set;

public final class PaletaDeTrabalhos {

    public static final List<String> CORES = List.of("#0f9b8e", "#2f80ed", "#e8590c", "#d6336c", "#4c6ef5", "#b7791f", "#0c8599", "#5f6b7a");

    private PaletaDeTrabalhos() { }

    public static String primeiraLivre(Set<String> usadas) {
        return CORES.stream().filter(cor -> !usadas.contains(cor)).findFirst().orElse(CORES.getFirst());
    }
}
