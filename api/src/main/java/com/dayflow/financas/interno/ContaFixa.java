package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Optional;

import com.dayflow.compartilhado.texto.TextoComparavel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "contas_fixas")
public class ContaFixa {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "espaco_id", nullable = false) private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false) private Long criadoPor;
    @Column(name = "categoria_id", nullable = false) private Long categoriaId;
    @Column(nullable = false, length = 60) private String descricao;
    @Column(name = "descricao_busca", nullable = false, length = 120) private String descricaoBusca;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal valor;
    @Column(name = "valor_varia", nullable = false) private boolean valorVaria;
    @Column(name = "dia_vencimento", nullable = false) private Integer diaVencimento;
    @Column(name = "primeiro_mes", nullable = false, updatable = false) private LocalDate primeiroMes;
    @Column(name = "ultimo_mes") private LocalDate ultimoMes;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;
    protected ContaFixa() { }
    public static ContaFixa nova(Long espacoId, Long criadoPor, String descricao, BigDecimal valor, boolean valorVaria,
                                 Long categoriaId, int diaVencimento, YearMonth primeiroMes, YearMonth ultimoMes, Instant agora) {
        ContaFixa conta = new ContaFixa();
        conta.espacoId = espacoId; conta.criadoPor = criadoPor; conta.descricao = descricao;
        conta.descricaoBusca = TextoComparavel.chave(descricao); conta.valor = valor; conta.valorVaria = valorVaria;
        conta.categoriaId = categoriaId; conta.diaVencimento = diaVencimento; conta.primeiroMes = primeiroMes.atDay(1);
        conta.ultimoMes = ultimoMes == null ? null : ultimoMes.atDay(1); conta.criadoEm = agora; conta.atualizadoEm = agora;
        return conta;
    }
    public void alterar(String descricao, BigDecimal valor, boolean valorVaria, Long categoriaId, int diaVencimento, YearMonth ultimoMes, Instant agora) {
        this.descricao = descricao; this.descricaoBusca = TextoComparavel.chave(descricao); this.valor = valor; this.valorVaria = valorVaria;
        this.categoriaId = categoriaId; this.diaVencimento = diaVencimento; this.ultimoMes = ultimoMes == null ? null : ultimoMes.atDay(1); this.atualizadoEm = agora;
    }
    public YearMonth primeiro() { return YearMonth.from(primeiroMes); }
    public Optional<YearMonth> ultimo() { return ultimoMes == null ? Optional.empty() : Optional.of(YearMonth.from(ultimoMes)); }
    Long getId() { return id; } Long getEspacoId() { return espacoId; } Long getCategoriaId() { return categoriaId; }
    String getDescricao() { return descricao; } String getDescricaoBusca() { return descricaoBusca; } BigDecimal getValor() { return valor; }
    boolean isValorVaria() { return valorVaria; } Integer getDiaVencimento() { return diaVencimento; }
    Instant getCriadoEm() { return criadoEm; } Instant getAtualizadoEm() { return atualizadoEm; }
}
