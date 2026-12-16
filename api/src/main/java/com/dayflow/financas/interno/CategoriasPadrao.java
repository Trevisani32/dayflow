package com.dayflow.financas.interno;

import java.util.List;

public final class CategoriasPadrao {
    public record Padrao(TipoFinanceiro tipo, String nome) { }
    public static final List<Padrao> LISTA = List.of(
            new Padrao(TipoFinanceiro.DESPESA, "Mercado"), new Padrao(TipoFinanceiro.DESPESA, "Moradia"),
            new Padrao(TipoFinanceiro.DESPESA, "Contas da casa"), new Padrao(TipoFinanceiro.DESPESA, "Transporte"),
            new Padrao(TipoFinanceiro.DESPESA, "Lazer"), new Padrao(TipoFinanceiro.DESPESA, "Saúde"),
            new Padrao(TipoFinanceiro.DESPESA, "Cuidados pessoais"), new Padrao(TipoFinanceiro.DESPESA, "Celular e assinaturas"),
            new Padrao(TipoFinanceiro.DESPESA, "Educação"), new Padrao(TipoFinanceiro.DESPESA, "Pets"),
            new Padrao(TipoFinanceiro.DESPESA, "Presentes"), new Padrao(TipoFinanceiro.DESPESA, "Viagens"),
            new Padrao(TipoFinanceiro.RECEITA, "Salário"), new Padrao(TipoFinanceiro.RECEITA, "Renda extra"),
            new Padrao(TipoFinanceiro.RECEITA, "Rendimentos"), new Padrao(TipoFinanceiro.RECEITA, "Reembolsos"));
    private CategoriasPadrao() { }
}
