package com.dayflow.atividades.interno;

import java.util.List;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EtiquetasTest {

    @Test
    void nulaViraListaVazia() {
        assertThat(Etiquetas.normalizar(null)).isEmpty();
    }

    @Test
    void aparaEAgrupaEspacos() {
        assertThat(Etiquetas.normalizar(List.of("  Casa   nova  "))).containsExactly("Casa nova");
    }

    @Test
    void descartaEtiquetasVazias() {
        assertThat(Etiquetas.normalizar(List.of(" ", "\u00a0", "Mercado"))).containsExactly("Mercado");
    }

    @Test
    void mantemAPrimeiraGrafiaDeRepetidasPorAcentoECaixa() {
        assertThat(Etiquetas.normalizar(List.of("Jurídico", "juridico", "JURÍDICO"))).containsExactly("Jurídico");
    }

    @Test
    void aceitaDezEtiquetas() {
        assertThat(Etiquetas.normalizar(List.of("1", "2", "3", "4", "5", "6", "7", "8", "9", "10"))).hasSize(10);
    }

    @Test
    void recusaOnzeEtiquetas() {
        assertThatThrownBy(() -> Etiquetas.normalizar(List.of("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11")))
                .isInstanceOfSatisfying(CampoInvalidoException.class, ex -> assertThat(ex.getCampo()).isEqualTo("etiquetas"));
    }

    @Test
    void recusaEtiquetaMaiorQueTrintaCaracteres() {
        assertThatThrownBy(() -> Etiquetas.normalizar(List.of("x".repeat(31))))
                .isInstanceOfSatisfying(CampoInvalidoException.class,
                        ex -> assertThat(ex.getMessage()).isEqualTo("Cada etiqueta tem no máximo 30 caracteres."));
    }
}
