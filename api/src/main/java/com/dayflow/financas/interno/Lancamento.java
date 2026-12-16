package com.dayflow.financas.interno;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;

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
@Table(name = "lancamentos")
public class Lancamento {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "espaco_id", nullable = false) private Long espacoId;
    @Column(name = "criado_por", nullable = false, updatable = false) private Long criadoPor;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7) private TipoFinanceiro tipo;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal valor;
    @Column(nullable = false) private LocalDate data;
    @Column(name = "categoria_id", nullable = false) private Long categoriaId;
    @Column(nullable = false, length = 80) private String descricao;
    @Column(name = "descricao_busca", nullable = false, length = 160) private String descricaoBusca;
    @Column(name = "conta_fixa_id", updatable = false) private Long contaFixaId;
    @Column(name = "mes_da_conta", updatable = false) private LocalDate mesDaConta;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm;
    protected Lancamento() { }
    public static Lancamento novo(Long espacoId, Long criadoPor, TipoFinanceiro tipo, BigDecimal valor, LocalDate data, Long categoriaId, String descricao, Instant agora) {
        Lancamento lancamento = new Lancamento();
        lancamento.espacoId = espacoId; lancamento.criadoPor = criadoPor; lancamento.tipo = tipo; lancamento.valor = valor;
        lancamento.data = data; lancamento.categoriaId = categoriaId; lancamento.descricao = descricao;
        lancamento.descricaoBusca = TextoComparavel.chave(descricao); lancamento.criadoEm = agora; lancamento.atualizadoEm = agora;
        return lancamento;
    }
    public static Lancamento pagamento(ContaFixa conta, YearMonth mes, BigDecimal valor, LocalDate data, Long criadoPor, Instant agora) {
        Lancamento lancamento = novo(conta.getEspacoId(), criadoPor, TipoFinanceiro.DESPESA, valor, data, conta.getCategoriaId(), conta.getDescricao(), agora);
        lancamento.contaFixaId = conta.getId(); lancamento.mesDaConta = mes.atDay(1);
        return lancamento;
    }
    public void alterar(Long espacoId, TipoFinanceiro tipo, BigDecimal valor, LocalDate data, Long categoriaId, String descricao, Instant agora) {
        this.espacoId = espacoId; this.tipo = tipo; this.valor = valor; this.data = data; this.categoriaId = categoriaId;
        this.descricao = descricao; this.descricaoBusca = TextoComparavel.chave(descricao); this.atualizadoEm = agora;
    }
    public boolean pagamento() { return contaFixaId != null; }
    Long getId() { return id; } Long getEspacoId() { return espacoId; } TipoFinanceiro getTipo() { return tipo; }
    BigDecimal getValor() { return valor; } LocalDate getData() { return data; } Long getCategoriaId() { return categoriaId; }
    String getDescricao() { return descricao; } String getDescricaoBusca() { return descricaoBusca; } Long getContaFixaId() { return contaFixaId; }
    LocalDate getMesDaConta() { return mesDaConta; } Instant getCriadoEm() { return criadoEm; } Instant getAtualizadoEm() { return atualizadoEm; }
}
