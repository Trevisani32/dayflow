package com.dayflow.atividades.interno;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.texto.TextoComparavel;

final class Etiquetas {

    private Etiquetas() {
    }

    static List<String> normalizar(List<String> brutas) {
        if (brutas == null) {
            return List.of();
        }
        List<String> normalizadas = new ArrayList<>();
        Set<String> chaves = new HashSet<>();
        for (String bruta : brutas) {
            String etiqueta = TextoComparavel.limparEspacos(bruta == null ? "" : bruta);
            if (etiqueta.isEmpty()) {
                continue;
            }
            if (etiqueta.length() > 30) {
                throw new CampoInvalidoException("etiquetas", "Cada etiqueta tem no máximo 30 caracteres.");
            }
            if (chaves.add(TextoComparavel.chave(etiqueta))) {
                normalizadas.add(etiqueta);
            }
        }
        if (normalizadas.size() > 10) {
            throw new CampoInvalidoException("etiquetas", "Use no máximo 10 etiquetas.");
        }
        return List.copyOf(normalizadas);
    }
}
