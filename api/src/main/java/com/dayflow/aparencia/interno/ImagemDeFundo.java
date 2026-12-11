package com.dayflow.aparencia.interno;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "fundos_de_tela")
class ImagemDeFundo {

    @Id
    @Column(name = "usuario_id")
    private Long usuarioId;
    @Column(nullable = false) private byte[] conteudo;
    @Column(nullable = false) private int largura;
    @Column(nullable = false) private int altura;
    @Column(nullable = false) private int tamanho;
    @Column(nullable = false, unique = true) private UUID chave;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;

    protected ImagemDeFundo() { }

    ImagemDeFundo(Long usuarioId, byte[] conteudo, int largura, int altura, UUID chave, Instant agora) {
        this.usuarioId = usuarioId;
        this.conteudo = conteudo;
        this.largura = largura;
        this.altura = altura;
        tamanho = conteudo.length;
        this.chave = chave;
        atualizadoEm = agora;
    }

    Long usuarioId() { return usuarioId; }
    byte[] conteudo() { return conteudo; }
    int largura() { return largura; }
    int altura() { return altura; }
    UUID chave() { return chave; }

    void substituir(byte[] conteudo, int largura, int altura, UUID chave, Instant agora) {
        this.conteudo = conteudo;
        this.largura = largura;
        this.altura = altura;
        tamanho = conteudo.length;
        this.chave = chave;
        atualizadoEm = agora;
    }
}
