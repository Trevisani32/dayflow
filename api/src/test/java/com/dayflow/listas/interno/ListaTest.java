package com.dayflow.listas.interno;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ListaTest {

    @Test
    void construtorCriaItensEmOrdemComPosicoesSequenciais() {
        Lista lista = nova("Arroz", "Feijão", "Café");

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getTexto).containsExactly("Arroz", "Feijão", "Café");
        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactly(0, 1, 2);
    }

    @Test
    void adicionarItemEmListaVaziaUsaPosicaoZero() {
        Lista lista = nova();

        lista.adicionarItem("Primeiro", agora());

        assertThat(lista.itensEmOrdem()).singleElement().extracting(ItemDaLista::getPosicao).isEqualTo(0);
    }

    @Test
    void adicionarItemUsaMaiorPosicaoMesmoComBuraco() {
        Lista lista = nova("A", "B");
        definirPosicao(lista.itensEmOrdem().get(1), 5);

        lista.adicionarItem("C", agora());

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactly(0, 5, 6);
    }

    @Test
    void moverParaInicio() {
        Lista lista = listaComIds();

        lista.moverItem(3L, 1L, agora().plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getId).containsExactly(3L, 1L, 2L);
    }

    @Test
    void moverParaMeio() {
        Lista lista = listaComIds();

        lista.moverItem(3L, 2L, agora().plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getId).containsExactly(1L, 3L, 2L);
    }

    @Test
    void moverParaFimComAntesDeNulo() {
        Lista lista = listaComIds();

        lista.moverItem(1L, null, agora().plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getId).containsExactly(2L, 3L, 1L);
    }

    @Test
    void moverRenumeraEItensEmOrdemSeguemNovaOrdem() {
        Lista lista = listaComIds();

        lista.moverItem(3L, 1L, agora().plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactly(0, 1, 2);
        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getTexto).containsExactly("C", "A", "B");
    }

    @Test
    void moverAntesDeSiMesmoNaoMudaPosicoesNemAtualizacao() {
        Lista lista = listaComIds();
        Instant anterior = lista.getAtualizadoEm();

        lista.moverItem(2L, 2L, anterior.plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactly(0, 1, 2);
        assertThat(lista.getAtualizadoEm()).isEqualTo(anterior);
    }

    @Test
    void moverAntesDeSiMesmoComIdsForaDoCacheNaoMudaNada() {
        Lista lista = listaComIds();
        definirId(lista.itensEmOrdem().get(0), 1000L);
        definirId(lista.itensEmOrdem().get(1), 1001L);
        Instant anterior = lista.getAtualizadoEm();

        lista.moverItem(Long.valueOf(1001L), Long.valueOf(1001L), anterior.plusSeconds(1));

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactly(0, 1, 2);
        assertThat(lista.getAtualizadoEm()).isEqualTo(anterior);
    }

    @Test
    void moverComReferenciaInexistenteInformaListaDesatualizadaESemMudar() {
        Lista lista = listaComIds();
        List<Integer> posicoes = lista.itensEmOrdem().stream().map(ItemDaLista::getPosicao).toList();

        assertThatThrownBy(() -> lista.moverItem(1L, 999L, agora().plusSeconds(1)))
                .isInstanceOfSatisfying(RegraDeNegocioException.class, ex -> {
                    assertThat(ex.getCodigo()).isEqualTo("LISTA_DESATUALIZADA");
                    assertThat(ex.getPropriedades()).containsEntry("campo", "antesDe");
                });
        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getPosicao).containsExactlyElementsOf(posicoes);
    }

    @Test
    void itemInexistenteNasOperacoesInformaRecursoNaoEncontrado() {
        Lista lista = listaComIds();

        assertThatThrownBy(() -> lista.moverItem(999L, null, agora()))
                .isInstanceOfSatisfying(RecursoNaoEncontradoException.class, ex -> assertThat(ex.getMessage()).isEqualTo("Item não encontrado."));
        assertThatThrownBy(() -> lista.marcarItem(999L, true, agora()))
                .isInstanceOfSatisfying(RecursoNaoEncontradoException.class, ex -> assertThat(ex.getMessage()).isEqualTo("Item não encontrado."));
        assertThatThrownBy(() -> lista.removerItem(999L, agora()))
                .isInstanceOfSatisfying(RecursoNaoEncontradoException.class, ex -> assertThat(ex.getMessage()).isEqualTo("Item não encontrado."));
    }

    @Test
    void desmarcarTudoDesmarcaItensEAtualizaData() {
        Lista lista = listaComIds();
        lista.marcarItem(1L, true, agora().plusSeconds(1));
        lista.marcarItem(2L, true, agora().plusSeconds(2));
        Instant atualizado = agora().plusSeconds(3);

        lista.desmarcarTudo(atualizado);

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::isFeito).containsOnly(false);
        assertThat(lista.getAtualizadoEm()).isEqualTo(atualizado);
    }

    @Test
    void itensEmOrdemDesempataPosicoesPeloId() {
        Lista lista = listaComIds();
        definirId(lista.itensEmOrdem().get(0), 2L);
        definirId(lista.itensEmOrdem().get(1), 1L);
        definirPosicao(lista.itensEmOrdem().get(0), 1);
        definirPosicao(lista.itensEmOrdem().get(1), 1);

        assertThat(lista.itensEmOrdem()).extracting(ItemDaLista::getId).containsExactly(1L, 2L, 3L);
    }

    private Lista listaComIds() {
        Lista lista = nova("A", "B", "C");
        definirId(lista.itensEmOrdem().get(0), 1L);
        definirId(lista.itensEmOrdem().get(1), 2L);
        definirId(lista.itensEmOrdem().get(2), 3L);
        return lista;
    }

    private Lista nova(String... itens) {
        return new Lista(1L, 2L, "Compras", List.of(itens), agora());
    }

    private Instant agora() {
        return Instant.parse("2026-12-14T12:00:00Z");
    }

    private void definirId(ItemDaLista item, Long id) {
        definir(item, "id", id);
    }

    private void definirPosicao(ItemDaLista item, int posicao) {
        definir(item, "posicao", posicao);
    }

    private void definir(ItemDaLista item, String nome, Object valor) {
        try {
            Field campo = ItemDaLista.class.getDeclaredField(nome);
            campo.setAccessible(true);
            campo.set(item, valor);
        } catch (ReflectiveOperationException ex) {
            throw new AssertionError(ex);
        }
    }
}
