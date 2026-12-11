package com.dayflow.espacos.interno;

import java.util.Set;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PaletaDeTrabalhosTest {

    @Test
    void mantemAsOitoCoresNaOrdemDoMockup() {
        assertThat(PaletaDeTrabalhos.CORES).containsExactly(
                "#0f9b8e", "#2f80ed", "#e8590c", "#d6336c",
                "#4c6ef5", "#b7791f", "#0c8599", "#5f6b7a");
    }

    @Test
    void encontraPrimeiraLivreSemCoresUsadas() {
        assertThat(PaletaDeTrabalhos.primeiraLivre(Set.of())).isEqualTo("#0f9b8e");
    }

    @Test
    void pulaCoresJaUsadas() {
        assertThat(PaletaDeTrabalhos.primeiraLivre(Set.of("#0f9b8e", "#2f80ed"))).isEqualTo("#e8590c");
    }

    @Test
    void voltaParaAPrimeiraQuandoTodasEstaoUsadas() {
        assertThat(PaletaDeTrabalhos.primeiraLivre(Set.copyOf(PaletaDeTrabalhos.CORES))).isEqualTo("#0f9b8e");
    }
}
