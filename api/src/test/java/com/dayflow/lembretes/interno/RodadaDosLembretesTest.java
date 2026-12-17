package com.dayflow.lembretes.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;

import com.dayflow.atividades.PrazoDeAtividade;
import com.dayflow.atividades.PrazosDasAtividades;
import com.dayflow.calendario.OcorrenciasDoCalendario;
import com.dayflow.financas.VencimentosDasContas;
import com.dayflow.metas.PrazosDasMetas;
import org.junit.jupiter.api.Test;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RodadaDosLembretesTest {
    @Test void pushDesligadoNaoConsultaNenhumaFonte() {
        ChavesVapid chaves = mock(ChavesVapid.class);
        OcorrenciasDoCalendario eventos = mock(OcorrenciasDoCalendario.class);
        PrazosDasAtividades atividades = mock(PrazosDasAtividades.class);
        VencimentosDasContas contas = mock(VencimentosDasContas.class);
        PrazosDasMetas metas = mock(PrazosDasMetas.class);
        AparelhoRepository aparelhos = mock(AparelhoRepository.class);
        when(chaves.ligado()).thenReturn(false);

        rodada(chaves, aparelhos, mock(PreferenciasRepository.class), eventos, atividades, contas, metas,
                mock(ReservasDeLembrete.class), mock(ServicosDePush.class), mock(EnvioDePush.class), mock(ServicoDeLembretes.class)).executar();

        verify(eventos, never()).daPessoaEntre(any(), any(), any());
        verify(atividades, never()).abertasDaPessoaEntre(any(), any(), any());
        verify(contas, never()).abertosDaPessoaEntre(any(), any(), any());
        verify(metas, never()).ativasDaPessoaEntre(any(), any(), any());
        verify(aparelhos, never()).pessoasComAparelho();
    }

    @Test void erroDeUmaPessoaNaoImpedeOEnvioDaSeguinte() {
        ChavesVapid chaves = mock(ChavesVapid.class); AparelhoRepository aparelhos = mock(AparelhoRepository.class);
        PreferenciasRepository preferencias = mock(PreferenciasRepository.class); PrazosDasAtividades atividades = mock(PrazosDasAtividades.class);
        OcorrenciasDoCalendario eventos = mock(OcorrenciasDoCalendario.class); VencimentosDasContas contas = mock(VencimentosDasContas.class); PrazosDasMetas metas = mock(PrazosDasMetas.class);
        ReservasDeLembrete reservas = mock(ReservasDeLembrete.class); ServicosDePush servicos = mock(ServicosDePush.class); EnvioDePush envio = mock(EnvioDePush.class);
        ServicoDeLembretes servico = mock(ServicoDeLembretes.class); Aparelho aparelho = aparelho(2L);
        when(chaves.ligado()).thenReturn(true); when(chaves.publica()).thenReturn(Optional.of("chave"));
        when(aparelhos.pessoasComAparelho()).thenReturn(List.of(1L, 2L)); when(aparelhos.daPessoa(1L)).thenReturn(List.of(aparelho)); when(aparelhos.daPessoa(2L)).thenReturn(List.of(aparelho));
        when(preferencias.daPessoa(any())).thenReturn(Optional.empty());
        when(atividades.abertasDaPessoaEntre(eq(1L), any(), any())).thenThrow(new IllegalStateException("fonte"));
        when(atividades.abertasDaPessoaEntre(eq(2L), any(), any())).thenReturn(List.of(new PrazoDeAtividade(9L, 1L, "Prazo", LocalDate.of(2026, 12, 17), null)));
        when(eventos.daPessoaEntre(any(), any(), any())).thenReturn(List.of()); when(contas.abertosDaPessoaEntre(any(), any(), any())).thenReturn(List.of()); when(metas.ativasDaPessoaEntre(any(), any(), any())).thenReturn(List.of());
        when(reservas.reservar(any(), any(), any(), any())).thenReturn(true); when(servicos.permitido(any())).thenReturn(true);
        when(envio.enviar(any(), any(), any())).thenReturn(CompletableFuture.completedFuture(ResultadoDoEnvio.ENTREGUE));

        rodada(chaves, aparelhos, preferencias, eventos, atividades, contas, metas, reservas, servicos, envio, servico).executar();

        verify(envio, atLeastOnce()).enviar(eq(aparelho), any(), any());
    }

    private static Aparelho aparelho(Long id) {
        Aparelho aparelho = mock(Aparelho.class); when(aparelho.id()).thenReturn(id); when(aparelho.endpoint()).thenReturn("http://localhost/push/" + id);
        when(aparelho.chaveVapid()).thenReturn("chave"); when(aparelho.criadoEm()).thenReturn(Instant.parse("2026-12-16T12:00:00Z")); return aparelho;
    }
    private static RodadaDosLembretes rodada(ChavesVapid chaves, AparelhoRepository aparelhos, PreferenciasRepository preferencias,
                                             OcorrenciasDoCalendario eventos, PrazosDasAtividades atividades, VencimentosDasContas contas, PrazosDasMetas metas,
                                             ReservasDeLembrete reservas, ServicosDePush servicos, EnvioDePush envio, ServicoDeLembretes servico) {
        Clock clock = Clock.fixed(Instant.parse("2026-12-17T11:00:00Z"), ZoneId.of("America/Sao_Paulo"));
        return new RodadaDosLembretes(chaves, aparelhos, preferencias, eventos, atividades, contas, metas, reservas, servicos, envio, servico, clock);
    }
}
