package com.dayflow.espacos.interno;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

import com.dayflow.espacos.TipoDeEspaco;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "espacos")
public class Espaco {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10)
    private TipoDeEspaco tipo;
    @Column(nullable = false, length = 30)
    private String nome;
    @Column(nullable = false, length = 7)
    private String cor;
    @Column(name = "arquivado_em")
    private Instant arquivadoEm;
    @Column(name = "criado_em", nullable = false)
    private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;
    @ElementCollection
    @CollectionTable(name = "espaco_membros", joinColumns = @JoinColumn(name = "espaco_id"))
    @Column(name = "usuario_id")
    private Set<Long> membros = new HashSet<>();

    protected Espaco() { }

    Espaco(TipoDeEspaco tipo, String nome, String cor, Long membro, Instant agora) {
        this.tipo = tipo;
        this.nome = nome;
        this.cor = cor;
        this.membros.add(membro);
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    Long getId() { return id; }
    TipoDeEspaco getTipo() { return tipo; }
    String getNome() { return nome; }
    String getCor() { return cor; }
    boolean arquivado() { return arquivadoEm != null; }

    void editar(String nome, String cor, Instant agora) { this.nome = nome; this.cor = cor; this.atualizadoEm = agora; }
    void mudarCor(String cor, Instant agora) { this.cor = cor; this.atualizadoEm = agora; }
    void arquivar(Instant agora) { if (arquivadoEm == null) { arquivadoEm = agora; atualizadoEm = agora; } }
    void reativar(Instant agora) { if (arquivadoEm != null) { arquivadoEm = null; atualizadoEm = agora; } }
}
