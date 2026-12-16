package com.dayflow.financas.interno;

import java.util.HashSet;

import com.dayflow.compartilhado.texto.TextoComparavel;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CategoriasPadraoTest {
    @Test void contemAsCategoriasNaOrdemDoProduto() {
        assertThat(CategoriasPadrao.LISTA).extracting(CategoriasPadrao.Padrao::nome).containsExactly(
                "Mercado", "Moradia", "Contas da casa", "Transporte", "Lazer", "Saúde", "Cuidados pessoais", "Celular e assinaturas", "Educação", "Pets", "Presentes", "Viagens", "Salário", "Renda extra", "Rendimentos", "Reembolsos");
        assertThat(CategoriasPadrao.LISTA.subList(0, 12)).extracting(CategoriasPadrao.Padrao::tipo).containsOnly(TipoFinanceiro.DESPESA);
        assertThat(CategoriasPadrao.LISTA.subList(12, 16)).extracting(CategoriasPadrao.Padrao::tipo).containsOnly(TipoFinanceiro.RECEITA);
    }
    @Test void naoRepeteChaveDentroDoMesmoTipo() {
        for (TipoFinanceiro tipo : TipoFinanceiro.values()) {
            HashSet<String> chaves = new HashSet<>();
            CategoriasPadrao.LISTA.stream().filter(item -> item.tipo() == tipo).map(item -> TextoComparavel.chave(item.nome())).forEach(chaves::add);
            assertThat(chaves).hasSameSizeAs(CategoriasPadrao.LISTA.stream().filter(item -> item.tipo() == tipo).toList());
        }
    }
}
