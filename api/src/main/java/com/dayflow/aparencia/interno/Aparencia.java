package com.dayflow.aparencia.interno;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "aparencias")
class Aparencia {

    @Id
    @Column(name = "usuario_id")
    private Long usuarioId;
    @Column(nullable = false, length = 10) private String tema;
    @Column(nullable = false, length = 7) private String destaque;
    @Column(nullable = false, length = 10) private String fonte;
    @Column(nullable = false, length = 10) private String cantos;
    @Column(nullable = false, length = 10) private String fundo;
    @Column(nullable = false) private short veu;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;

    protected Aparencia() { }

    Aparencia(Long usuarioId, Instant agora) {
        this.usuarioId = usuarioId;
        tema = "automatico";
        destaque = "#ff6b3d";
        fonte = "jakarta";
        cantos = "suaves";
        fundo = "aurora";
        veu = 35;
        atualizadoEm = agora;
    }

    Long usuarioId() { return usuarioId; }
    String tema() { return tema; }
    String destaque() { return destaque; }
    String fonte() { return fonte; }
    String cantos() { return cantos; }
    String fundo() { return fundo; }
    short veu() { return veu; }

    void atualizar(String tema, String destaque, String fonte, String cantos, String fundo, short veu, Instant agora) {
        this.tema = tema;
        this.destaque = destaque;
        this.fonte = fonte;
        this.cantos = cantos;
        this.fundo = fundo;
        this.veu = veu;
        this.atualizadoEm = agora;
    }

    void fundo(String fundo, Instant agora) { this.fundo = fundo; atualizadoEm = agora; }
}
