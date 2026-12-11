package com.dayflow.aparencia.interno.dto;

public record AparenciaResponse(String tema, String destaque, String fonte, String cantos, String fundo,
                                short veu, ImagemResponse imagem) { }
