package com.dayflow.financas;

import java.time.LocalDate;

public record VencimentoDeConta(Long contaId, Long espacoId, String descricao, LocalDate vencimento) {
}
