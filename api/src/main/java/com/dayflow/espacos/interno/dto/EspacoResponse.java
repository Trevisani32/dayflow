package com.dayflow.espacos.interno.dto;

import com.dayflow.espacos.TipoDeEspaco;

public record EspacoResponse(Long id, TipoDeEspaco tipo, String nome, String cor, boolean arquivado) { }
