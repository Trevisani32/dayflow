package com.dayflow.financas.interno;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class CategoriaFinanceiraTest {
    private static final Instant AGORA = Instant.parse("2026-12-15T12:00:00Z");
    @Test void filhaCopiaEspacoETipoDaMae() {
        CategoriaFinanceira mae = CategoriaFinanceira.principal(9L, 1L, TipoFinanceiro.DESPESA, "Moradia", AGORA);
        ReflectionTestUtils.setField(mae, "id", 7L);
        CategoriaFinanceira filha = CategoriaFinanceira.filha(mae, 2L, "Aluguel", AGORA);
        assertThat(filha.getEspacoId()).isEqualTo(9L); assertThat(filha.getTipo()).isEqualTo(TipoFinanceiro.DESPESA); assertThat(filha.getMaeId()).isEqualTo(7L);
    }
    @Test void renomearAtualizaNomeEChave() {
        CategoriaFinanceira categoria = CategoriaFinanceira.principal(1L, 2L, TipoFinanceiro.DESPESA, "Mercado", AGORA);
        categoria.renomear("Mércado Livre", AGORA.plusSeconds(1));
        assertThat(categoria.getNome()).isEqualTo("Mércado Livre"); assertThat(categoria.getNomeBusca()).isEqualTo("mercado livre");
    }
    @Test void arquivarEReativarAtualizaOsDoisEstados() {
        CategoriaFinanceira categoria = CategoriaFinanceira.principal(1L, 2L, TipoFinanceiro.DESPESA, "Mercado", AGORA);
        categoria.arquivar(AGORA, true);
        assertThat(categoria.arquivada()).isTrue(); assertThat(categoria.isArquivadaComAMae()).isTrue();
        categoria.reativar(AGORA.plusSeconds(1));
        assertThat(categoria.arquivada()).isFalse(); assertThat(categoria.isArquivadaComAMae()).isFalse();
    }
    @Test void soltarDaMaeMantemArquivo() {
        CategoriaFinanceira categoria = CategoriaFinanceira.principal(1L, 2L, TipoFinanceiro.DESPESA, "Mercado", AGORA);
        categoria.arquivar(AGORA, true); categoria.soltarDaMae();
        assertThat(categoria.arquivada()).isTrue(); assertThat(categoria.isArquivadaComAMae()).isFalse();
    }
}
