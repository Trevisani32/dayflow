package com.dayflow.financas.interno.dto;

import java.time.LocalDate;

import com.dayflow.financas.interno.TipoEncontrado;

public record FinancaEncontradaResponse(TipoEncontrado tipo, Long id, Long espacoId, String titulo, LocalDate data) { }
