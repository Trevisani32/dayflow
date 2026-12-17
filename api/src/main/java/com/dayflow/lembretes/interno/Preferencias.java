package com.dayflow.lembretes.interno;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "preferencias_de_lembrete")
class Preferencias {
    @Id
    @Column(name = "usuario_id")
    private Long usuarioId;
    @Column(nullable = false)
    private boolean eventos;
    @Column(name = "eventos_minutos", nullable = false)
    private short eventosMinutos;
    @Column(nullable = false)
    private boolean atividades;
    @Enumerated(EnumType.STRING)
    @Column(name = "atividades_quando", nullable = false)
    private Quando atividadesQuando;
    @Column(nullable = false)
    private boolean contas;
    @Enumerated(EnumType.STRING)
    @Column(name = "contas_quando", nullable = false)
    private Quando contasQuando;
    @Column(nullable = false)
    private boolean metas;
    @Enumerated(EnumType.STRING)
    @Column(name = "metas_quando", nullable = false)
    private Quando metasQuando;
    @Column(name = "hora_dos_lembretes", nullable = false)
    private short horaDosLembretes;
    @Column(nullable = false)
    private boolean resumo;
    @Column(name = "hora_do_resumo", nullable = false)
    private short horaDoResumo;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    protected Preferencias() {
    }

    private Preferencias(Long usuarioId, Instant agora) {
        this.usuarioId = usuarioId;
        this.eventos = true;
        this.eventosMinutos = 15;
        this.atividades = true;
        this.atividadesQuando = Quando.NO_DIA;
        this.contas = true;
        this.contasQuando = Quando.NA_VESPERA;
        this.metas = true;
        this.metasQuando = Quando.NA_VESPERA;
        this.horaDosLembretes = 8;
        this.resumo = true;
        this.horaDoResumo = 7;
        this.atualizadoEm = agora;
    }

    static Preferencias padrao(Long usuarioId, Instant agora) {
        Preferencias preferencias = new Preferencias(usuarioId, agora);
        preferencias.atualizadoEm = null;
        return preferencias;
    }

    static Preferencias nova(Long usuarioId, PreferenciasValores valores, Instant agora) {
        Preferencias preferencias = new Preferencias(usuarioId, agora);
        preferencias.alterar(valores, agora);
        return preferencias;
    }

    void alterar(PreferenciasValores valores, Instant agora) {
        eventos = valores.eventos(); eventosMinutos = (short) valores.eventosMinutos(); atividades = valores.atividades();
        atividadesQuando = valores.atividadesQuando(); contas = valores.contas(); contasQuando = valores.contasQuando();
        metas = valores.metas(); metasQuando = valores.metasQuando(); horaDosLembretes = (short) valores.horaDosLembretes();
        resumo = valores.resumo(); horaDoResumo = (short) valores.horaDoResumo(); atualizadoEm = agora;
    }

    Long usuarioId() { return usuarioId; }
    boolean eventos() { return eventos; }
    int eventosMinutos() { return eventosMinutos; }
    boolean atividades() { return atividades; }
    Quando atividadesQuando() { return atividadesQuando; }
    boolean contas() { return contas; }
    Quando contasQuando() { return contasQuando; }
    boolean metas() { return metas; }
    Quando metasQuando() { return metasQuando; }
    int horaDosLembretes() { return horaDosLembretes; }
    boolean resumo() { return resumo; }
    int horaDoResumo() { return horaDoResumo; }
    Instant atualizadoEm() { return atualizadoEm; }

    record PreferenciasValores(boolean eventos, int eventosMinutos, boolean atividades, Quando atividadesQuando,
                               boolean contas, Quando contasQuando, boolean metas, Quando metasQuando,
                               int horaDosLembretes, boolean resumo, int horaDoResumo) {
    }
}
