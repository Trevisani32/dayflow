package com.dayflow.financas.interno;

import java.time.Instant;

import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "categorias_financeiras")
public class CategoriaFinanceira {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "espaco_id", nullable = false) private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false) private Long criadoPor;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7, updatable = false) private TipoFinanceiro tipo;
    @Column(name = "mae_id", updatable = false) private Long maeId;
    @Column(nullable = false, length = 60) private String nome;
    @Column(name = "nome_busca", nullable = false, length = 120) private String nomeBusca;
    @Column(name = "arquivada_em") private Instant arquivadaEm;
    @Column(name = "arquivada_com_a_mae", nullable = false) private boolean arquivadaComAMae;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;

    protected CategoriaFinanceira() { }

    public static CategoriaFinanceira principal(Long espacoId, Long criadoPor, TipoFinanceiro tipo, String nome, Instant agora) {
        CategoriaFinanceira categoria = new CategoriaFinanceira();
        categoria.espacoId = espacoId;
        categoria.criadoPor = criadoPor;
        categoria.tipo = tipo;
        categoria.nome = nome;
        categoria.nomeBusca = TextoComparavel.chave(nome);
        categoria.criadoEm = agora;
        categoria.atualizadoEm = agora;
        return categoria;
    }

    public static CategoriaFinanceira filha(CategoriaFinanceira mae, Long criadoPor, String nome, Instant agora) {
        CategoriaFinanceira filha = principal(mae.espacoId, criadoPor, mae.tipo, nome, agora);
        filha.maeId = mae.id;
        return filha;
    }

    public void renomear(String nome, Instant agora) { this.nome = nome; this.nomeBusca = TextoComparavel.chave(nome); this.atualizadoEm = agora; }
    public void arquivar(Instant agora, boolean comAMae) { arquivadaEm = agora; arquivadaComAMae = comAMae; atualizadoEm = agora; }
    public void reativar(Instant agora) { arquivadaEm = null; arquivadaComAMae = false; atualizadoEm = agora; }
    public void soltarDaMae() { arquivadaComAMae = false; }
    public boolean principal() { return maeId == null; }
    public boolean arquivada() { return arquivadaEm != null; }
    Long getId() { return id; }
    Long getEspacoId() { return espacoId; }
    TipoFinanceiro getTipo() { return tipo; }
    Long getMaeId() { return maeId; }
    String getNome() { return nome; }
    String getNomeBusca() { return nomeBusca; }
    boolean isArquivadaComAMae() { return arquivadaComAMae; }
    Instant getAtualizadoEm() { return atualizadoEm; }
}
