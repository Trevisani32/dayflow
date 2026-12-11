package com.dayflow.espacos;

public interface AcessoAoEspaco {
    EspacoResumo exigirNaUrl(Long usuarioId, Long espacoId);
    EspacoResumo exigirParaGravar(Long usuarioId, Long espacoId, String campo);
}
