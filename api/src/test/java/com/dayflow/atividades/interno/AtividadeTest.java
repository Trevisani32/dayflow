package com.dayflow.atividades.interno;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AtividadeTest {

    @Test
    void criaEmAFazerComChaveDeBuscaSemAcento() {
        Atividade atividade = nova();

        assertThat(atividade.getColuna()).isEqualTo(ColunaDaAtividade.A_FAZER);
        assertThat(atividade.getTituloBusca()).isEqualTo("reuniao de manha");
    }

    @Test
    void primeiraIdaParaFazendoGravaInicio() {
        Atividade atividade = nova();
        Instant inicio = Instant.parse("2026-12-10T10:00:00Z");

        atividade.moverPara(ColunaDaAtividade.FAZENDO, 2L, inicio);

        assertThat(atividade.getIniciadaEm()).isEqualTo(inicio);
    }

    @Test
    void segundaIdaParaFazendoMantemPrimeiroInicio() {
        Atividade atividade = nova();
        Instant primeiro = Instant.parse("2026-12-10T10:00:00Z");
        atividade.moverPara(ColunaDaAtividade.FAZENDO, 2L, primeiro);
        atividade.moverPara(ColunaDaAtividade.A_FAZER, 3L, primeiro.plusSeconds(60));

        atividade.moverPara(ColunaDaAtividade.FAZENDO, 4L, primeiro.plusSeconds(120));

        assertThat(atividade.getIniciadaEm()).isEqualTo(primeiro);
    }

    @Test
    void irDiretoParaFeitoGravaConclusaoSemInicio() {
        Atividade atividade = nova();
        Instant conclusao = Instant.parse("2026-12-10T10:00:00Z");

        atividade.moverPara(ColunaDaAtividade.FEITO, 2L, conclusao);

        assertThat(atividade.getIniciadaEm()).isNull();
        assertThat(atividade.getConcluidaEm()).isEqualTo(conclusao);
    }

    @Test
    void sairDeFeitoApagaConclusaoEMantemInicio() {
        Atividade atividade = nova();
        Instant inicio = Instant.parse("2026-12-10T10:00:00Z");
        atividade.moverPara(ColunaDaAtividade.FAZENDO, 2L, inicio);
        atividade.moverPara(ColunaDaAtividade.FEITO, 3L, inicio.plusSeconds(30));

        atividade.moverPara(ColunaDaAtividade.A_FAZER, 4L, inicio.plusSeconds(60));

        assertThat(atividade.getConcluidaEm()).isNull();
        assertThat(atividade.getIniciadaEm()).isEqualTo(inicio);
    }

    @Test
    void reordenarDentroDeFeitoMantemConclusao() {
        Atividade atividade = nova();
        Instant conclusao = Instant.parse("2026-12-10T10:00:00Z");
        atividade.moverPara(ColunaDaAtividade.FEITO, 2L, conclusao);

        atividade.moverPara(ColunaDaAtividade.FEITO, 3L, conclusao.plusSeconds(60));

        assertThat(atividade.getConcluidaEm()).isEqualTo(conclusao);
    }

    @Test
    void editarRecalculaChaveETrocaEtiquetas() {
        Atividade atividade = nova("Casa", "Banco");

        atividade.editar("Ação revisada", null, null, null, Prioridade.ALTA, List.of("Trabalho"),
                Instant.parse("2026-12-10T10:01:00Z"));

        assertThat(atividade.getTituloBusca()).isEqualTo("acao revisada");
        assertThat(atividade.getEtiquetas()).containsExactly("Trabalho");
    }

    @Test
    void novoItemUsaMaiorPosicaoMesmoDepoisDeRemoverOPrimeiro() {
        Atividade atividade = nova();
        Instant agora = Instant.parse("2026-12-10T10:00:00Z");
        atividade.adicionarItem("primeiro", agora);
        atividade.adicionarItem("segundo", agora);
        definirId(atividade.getItens().getFirst(), 11L);

        atividade.removerItem(11L, agora);
        atividade.adicionarItem("terceiro", agora);

        assertThat(atividade.getItens()).extracting(ItemDaAtividade::getPosicao).containsExactly(1, 2);
    }

    @Test
    void marcarItemInexistenteInformaRecursoNaoEncontrado() {
        Atividade atividade = nova();

        assertThatThrownBy(() -> atividade.marcarItem(999L, true, Instant.parse("2026-12-10T10:00:00Z")))
                .isInstanceOfSatisfying(RecursoNaoEncontradoException.class,
                        ex -> assertThat(ex.getMessage()).isEqualTo("Item não encontrado."));
    }

    private Atividade nova() {
        return nova(new String[0]);
    }

    private Atividade nova(String... etiquetas) {
        return new Atividade(1L, 2L, "Reunião de manhã", null, null, null, Prioridade.MEDIA, List.of(etiquetas), 1L,
                Instant.parse("2026-12-10T09:00:00Z"));
    }

    private void definirId(ItemDaAtividade item, Long id) {
        try {
            Field campo = ItemDaAtividade.class.getDeclaredField("id");
            campo.setAccessible(true);
            campo.set(item, id);
        } catch (ReflectiveOperationException ex) {
            throw new AssertionError(ex);
        }
    }
}
