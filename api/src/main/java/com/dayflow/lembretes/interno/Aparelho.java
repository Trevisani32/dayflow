package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "aparelhos_de_push")
class Aparelho {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;
    @Column(nullable = false, length = 1000)
    private String endpoint;
    @Column(nullable = false, length = 100)
    private String p256dh;
    @Column(nullable = false, length = 40)
    private String auth;
    @Column(name = "chave_vapid", nullable = false, length = 100)
    private String chaveVapid;
    @Column(name = "falhas_seguidas", nullable = false)
    private int falhasSeguidas;
    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;
    @Column(name = "ultimo_envio_em")
    private Instant ultimoEnvioEm;

    protected Aparelho() {
    }

    Aparelho(Long usuarioId, String endpoint, String p256dh, String auth, String chaveVapid, Instant agora) {
        this.usuarioId = usuarioId;
        this.endpoint = endpoint;
        this.p256dh = p256dh;
        this.auth = auth;
        this.chaveVapid = chaveVapid;
        this.criadoEm = Objects.requireNonNull(agora);
        this.atualizadoEm = agora;
    }

    void atualizar(String endpoint, String p256dh, String auth, String chaveVapid, Instant agora) {
        this.endpoint = endpoint;
        this.p256dh = p256dh;
        this.auth = auth;
        this.chaveVapid = chaveVapid;
        this.falhasSeguidas = 0;
        this.atualizadoEm = agora;
    }

    void atualizarChaves(String p256dh, String auth, Instant agora) {
        this.p256dh = p256dh;
        this.auth = auth;
        this.atualizadoEm = agora;
    }

    Long id() { return id; }
    Long usuarioId() { return usuarioId; }
    String endpoint() { return endpoint; }
    String p256dh() { return p256dh; }
    String auth() { return auth; }
    String chaveVapid() { return chaveVapid; }
    int falhasSeguidas() { return falhasSeguidas; }
    Instant criadoEm() { return criadoEm; }
}
