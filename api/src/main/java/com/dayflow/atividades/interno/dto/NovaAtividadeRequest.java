package com.dayflow.atividades.interno.dto;

import java.time.LocalDate;
import java.util.List;

import com.dayflow.atividades.interno.Prioridade;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record NovaAtividadeRequest(
        @NotNull(message = "Escolha o espaço.") Long espacoId,
        @NotBlank(message = "Dê um título à atividade.") @Size(max = 120, message = "Use no máximo 120 caracteres.") String titulo,
        @Size(max = 2000, message = "Use no máximo 2000 caracteres.") String descricao,
        LocalDate prazo,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Use o formato HH:mm.") String prazoHora,
        Prioridade prioridade,
        List<String> etiquetas) {
}
