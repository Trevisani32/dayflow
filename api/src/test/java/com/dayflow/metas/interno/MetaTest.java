package com.dayflow.metas.interno;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MetaTest {

    private static final Instant AGORA = Instant.parse("2026-12-14T12:00:00Z");
    private static final LocalDate HOJE = LocalDate.of(2026, 12, 14);

    @Test
    void porEtapasCriaEtapasNaOrdemEAtiva() {
        Meta meta = etapas("A", "B", "C");

        assertThat(meta.getSituacao()).isEqualTo(SituacaoDaMeta.ATIVA);
        assertThat(meta.etapasEmOrdem()).extracting(EtapaDaMeta::getTexto).containsExactly("A", "B", "C");
        assertThat(meta.etapasEmOrdem()).extracting(EtapaDaMeta::getPosicao).containsExactly(0, 1, 2);
        assertThat(meta.etapasEmOrdem()).allSatisfy(etapa -> assertThat(etapa.isFeito()).isFalse());
    }

    @Test
    void numericaCriaRegistroInicialComDataEValor() {
        Meta meta = numero(new BigDecimal("7.50"));

        assertThat(meta.registrosEmOrdem()).singleElement().satisfies(registro -> {
            assertThat(registro.getData()).isEqualTo(HOJE);
            assertThat(registro.getValor()).isEqualByComparingTo("7.50");
        });
    }

    @Test
    void alterarNumericaTrocaUnidadeEAlvoEMantemEtapasNulas() {
        Meta numerica = numero(BigDecimal.ZERO);
        Meta porEtapas = etapas("A");

        numerica.alterar(2L, null, "Depois", HOJE, "km", new BigDecimal("12"), AGORA.plusSeconds(1));
        porEtapas.alterar(2L, null, "Depois", HOJE, "km", new BigDecimal("12"), AGORA.plusSeconds(1));

        assertThat(numerica.getUnidade()).isEqualTo("km");
        assertThat(numerica.getAlvo()).isEqualByComparingTo("12");
        assertThat(porEtapas.getUnidade()).isNull();
        assertThat(porEtapas.getAlvo()).isNull();
    }

    @Test
    void alterarNaoMudaMedida() {
        Meta meta = numero(BigDecimal.ZERO);

        meta.alterar(1L, null, "Outro", null, "vezes", new BigDecimal("2"), AGORA.plusSeconds(1));

        assertThat(meta.getMedida()).isEqualTo(Medida.NUMERO);
    }

    @Test
    void adicionarEtapaUsaMaiorPosicaoDepoisDeRemoverDoMeio() {
        Meta meta = etapas("A", "B", "C");
        ids(meta.etapasEmOrdem());
        meta.removerEtapa(meta.etapasEmOrdem().get(1).getId(), AGORA.plusSeconds(1));

        meta.adicionarEtapa("D", AGORA.plusSeconds(2));

        assertThat(meta.etapasEmOrdem()).extracting(EtapaDaMeta::getTexto).containsExactly("A", "C", "D");
        assertThat(meta.etapasEmOrdem()).extracting(EtapaDaMeta::getPosicao).containsExactly(0, 2, 3);
    }

    @Test
    void removerUltimaEtapaDaRegra() {
        Meta meta = etapas("A");
        id(meta.etapasEmOrdem().getFirst(), 1L);

        assertThatThrownBy(() -> meta.removerEtapa(1L, AGORA)).isInstanceOf(RegraDeNegocioException.class)
                .extracting("codigo").isEqualTo("ULTIMA_ETAPA");
    }

    @Test
    void marcarEtapaInexistenteDa404() {
        Meta meta = etapas("A");

        assertThatThrownBy(() -> meta.marcarEtapa(999L, true, AGORA)).isInstanceOf(RecursoNaoEncontradoException.class)
                .hasMessage("Etapa não encontrada.");
    }

    @Test
    void operacoesDeEtapaEmNumericaDaoMedidaPorNumero() {
        Meta meta = numero(BigDecimal.ZERO);

        assertThatThrownBy(() -> meta.adicionarEtapa("A", AGORA)).extracting("codigo").isEqualTo("MEDIDA_POR_NUMERO");
        assertThatThrownBy(() -> meta.marcarEtapa(1L, true, AGORA)).extracting("codigo").isEqualTo("MEDIDA_POR_NUMERO");
        assertThatThrownBy(() -> meta.removerEtapa(1L, AGORA)).extracting("codigo").isEqualTo("MEDIDA_POR_NUMERO");
    }

    @Test
    void operacoesDeRegistroEmEtapasDaoMedidaPorEtapas() {
        Meta meta = etapas("A");

        assertThatThrownBy(() -> meta.registrar(HOJE, BigDecimal.ONE, AGORA)).extracting("codigo").isEqualTo("MEDIDA_POR_ETAPAS");
        assertThatThrownBy(() -> meta.removerRegistro(1L, AGORA)).extracting("codigo").isEqualTo("MEDIDA_POR_ETAPAS");
    }

    @Test
    void registrarNaMesmaDataSubstituiSemAcrescentar() {
        Meta meta = numero(new BigDecimal("1"));

        meta.registrar(HOJE, new BigDecimal("7"), AGORA.plusSeconds(1));

        assertThat(meta.registrosEmOrdem()).hasSize(1);
        assertThat(meta.registrosEmOrdem().getFirst().getValor()).isEqualByComparingTo("7");
    }

    @Test
    void registrosSaemEmOrdemDeData() {
        Meta meta = numero(BigDecimal.ONE);
        meta.registrar(HOJE.minusDays(3), new BigDecimal("2"), AGORA.plusSeconds(1));

        assertThat(meta.registrosEmOrdem()).extracting(RegistroDaMeta::getData)
                .containsExactly(HOJE.minusDays(3), HOJE);
    }

    @Test
    void removerRegistroProtegeOUmicoEInexistenteDa404() {
        Meta meta = numero(BigDecimal.ONE);
        id(meta.registrosEmOrdem().getFirst(), 1L);

        assertThatThrownBy(() -> meta.removerRegistro(1L, AGORA)).isInstanceOf(RegraDeNegocioException.class)
                .extracting("codigo").isEqualTo("ULTIMO_REGISTRO");
        meta.registrar(HOJE.minusDays(1), BigDecimal.ZERO, AGORA.plusSeconds(1));
        assertThatThrownBy(() -> meta.removerRegistro(999L, AGORA)).isInstanceOf(RecursoNaoEncontradoException.class)
                .hasMessage("Registro não encontrado.");
    }

    @Test
    void mudarSituacaoGravaSituacaoEAtualizadoEm() {
        Meta meta = etapas("A");
        Instant depois = AGORA.plusSeconds(1);

        meta.mudarSituacao(SituacaoDaMeta.PAUSADA, depois);

        assertThat(meta.getSituacao()).isEqualTo(SituacaoDaMeta.PAUSADA);
        assertThat(meta.getAtualizadoEm()).isEqualTo(depois);
    }

    @Test
    void operacoesFilhasAtualizamAMeta() {
        Meta etapas = etapas("A");
        ids(etapas.etapasEmOrdem());
        Meta numero = numero(BigDecimal.ZERO);
        Instant depois = AGORA.plusSeconds(1);

        etapas.adicionarEtapa("B", depois);
        assertThat(etapas.getAtualizadoEm()).isEqualTo(depois);
        etapas.marcarEtapa(etapas.etapasEmOrdem().getFirst().getId(), true, depois.plusSeconds(1));
        assertThat(etapas.getAtualizadoEm()).isEqualTo(depois.plusSeconds(1));
        numero.registrar(HOJE.minusDays(1), BigDecimal.ONE, depois.plusSeconds(2));
        assertThat(numero.getAtualizadoEm()).isEqualTo(depois.plusSeconds(2));
    }

    private Meta etapas(String... textos) { return Meta.porEtapas(1L, 1L, null, "Meta", null, List.of(textos), AGORA); }
    private Meta numero(BigDecimal inicial) { return Meta.numerica(1L, 1L, null, "Meta", null, "vezes", new BigDecimal("10"), inicial, HOJE, AGORA); }
    private void ids(List<EtapaDaMeta> etapas) { for (int indice = 0; indice < etapas.size(); indice++) id(etapas.get(indice), (long) indice + 1); }
    private void id(Object alvo, Long valor) {
        try {
            Field campo = alvo.getClass().getDeclaredField("id");
            campo.setAccessible(true);
            campo.set(alvo, valor);
        } catch (ReflectiveOperationException ex) {
            throw new AssertionError(ex);
        }
    }
}
