package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

final class Repeticoes {

    private Repeticoes() {
    }

    static List<LocalDate> entre(LocalDate data, Repeticao repeticao, LocalDate repeteAte,
                                 LocalDate de, LocalDate ate) {
        if (repeticao == null) {
            return !data.isBefore(de) && !data.isAfter(ate) ? List.of(data) : List.of();
        }

        LocalDate limite = repeteAte == null || repeteAte.isAfter(ate) ? ate : repeteAte;
        List<LocalDate> ocorrencias = new ArrayList<>();
        for (long indice = repeticao.primeiroIndice(data, de); ; indice++) {
            LocalDate ocorrencia = repeticao.enesima(data, indice);
            if (ocorrencia.isAfter(limite)) {
                break;
            }
            if (!ocorrencia.isBefore(de)) {
                ocorrencias.add(ocorrencia);
            }
        }
        return ocorrencias;
    }

    static Optional<LocalDate> proximaDesde(LocalDate data, Repeticao repeticao, LocalDate repeteAte,
                                             LocalDate hoje) {
        if (repeticao == null) {
            return data.isBefore(hoje) ? Optional.empty() : Optional.of(data);
        }

        long indice = repeticao.primeiroIndice(data, hoje);
        LocalDate proxima = repeticao.enesima(data, indice);
        if (proxima.isBefore(hoje)) {
            proxima = repeticao.enesima(data, ++indice);
        }
        if (repeteAte != null && proxima.isAfter(repeteAte)) {
            return Optional.empty();
        }
        return Optional.of(proxima);
    }
}
