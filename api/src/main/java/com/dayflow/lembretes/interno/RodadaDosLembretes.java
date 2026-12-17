package com.dayflow.lembretes.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import com.dayflow.atividades.PrazosDasAtividades;
import com.dayflow.calendario.OcorrenciasDoCalendario;
import com.dayflow.financas.VencimentosDasContas;
import com.dayflow.lembretes.interno.CalculoDosLembretes.Fontes;
import com.dayflow.metas.PrazosDasMetas;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class RodadaDosLembretes {
    private static final Logger LOG = LoggerFactory.getLogger(RodadaDosLembretes.class);
    private final ChavesVapid chaves;
    private final AparelhoRepository aparelhos;
    private final PreferenciasRepository preferencias;
    private final OcorrenciasDoCalendario eventos;
    private final PrazosDasAtividades atividades;
    private final VencimentosDasContas contas;
    private final PrazosDasMetas metas;
    private final ReservasDeLembrete reservas;
    private final ServicosDePush servicos;
    private final EnvioDePush envio;
    private final ServicoDeLembretes servico;
    private final Clock clock;

    RodadaDosLembretes(ChavesVapid chaves, AparelhoRepository aparelhos, PreferenciasRepository preferencias,
                       OcorrenciasDoCalendario eventos, PrazosDasAtividades atividades, VencimentosDasContas contas,
                       PrazosDasMetas metas, ReservasDeLembrete reservas, ServicosDePush servicos, EnvioDePush envio,
                       ServicoDeLembretes servico, Clock clock) {
        this.chaves = chaves; this.aparelhos = aparelhos; this.preferencias = preferencias; this.eventos = eventos;
        this.atividades = atividades; this.contas = contas; this.metas = metas; this.reservas = reservas;
        this.servicos = servicos; this.envio = envio; this.servico = servico; this.clock = clock;
    }

    @Scheduled(cron = "0 * * * * *", zone = "America/Sao_Paulo")
    public void executar() {
        if (!chaves.ligado()) return;
        for (Long usuarioId : aparelhos.pessoasComAparelho()) {
            try { processar(usuarioId); }
            catch (RuntimeException erro) { LOG.error("Rodada dos lembretes falhou para a pessoa {}", usuarioId, erro); }
        }
    }

    private void processar(Long usuarioId) {
        ZonedDateTime agora = ZonedDateTime.now(clock).withNano(0);
        LocalDate hoje = agora.toLocalDate();
        Instant instante = agora.toInstant();
        Preferencias p = preferencias.daPessoa(usuarioId).orElseGet(() -> Preferencias.padrao(usuarioId, instante));
        List<Aparelho> lista = aparelhos.daPessoa(usuarioId);
        if (lista.isEmpty() || !(p.eventos() || p.atividades() || p.contas() || p.metas() || p.resumo())) return;
        boolean resumoDevido = CalculoDosLembretes.resumoDevido(p, agora, lista.getFirst().criadoEm()).isPresent();
        LocalDate de = hoje.minusDays(1), ate = hoje.plusDays(1);
        Fontes fontes = new Fontes(p.eventos() || resumoDevido ? eventos.daPessoaEntre(usuarioId, de, ate) : List.of(),
                p.atividades() || resumoDevido ? atividades.abertasDaPessoaEntre(usuarioId, de, ate) : List.of(),
                p.contas() || resumoDevido ? contas.abertosDaPessoaEntre(usuarioId, de, ate) : List.of(),
                p.metas() || resumoDevido ? metas.ativasDaPessoaEntre(usuarioId, de, ate) : List.of());
        Instant inicio = lista.getFirst().criadoEm();
        List<CalculoDosLembretes.Devido> reservados = CalculoDosLembretes.devidos(p, agora, inicio, fontes).stream()
                .filter(devido -> reservas.reservar(usuarioId, devido.chave(), devido.momento(), instante)).toList();
        List<Notificacao> notificacoes = new ArrayList<>(TextosDosLembretes.agrupar(reservados, agora));
        CalculoDosLembretes.resumoDevido(p, agora, inicio).filter(devido -> reservas.reservar(usuarioId, devido.chave(), devido.momento(), instante))
                .flatMap(ignorado -> TextosDosLembretes.resumo(hoje, fontes, agora)).ifPresent(notificacoes::add);
        if (notificacoes.isEmpty()) return;
        List<EnviosDoAparelho> envios = new ArrayList<>();
        for (Aparelho aparelho : lista) {
            if (!servicos.permitido(aparelho.endpoint()) || !aparelho.chaveVapid().equals(chaves.publica().orElse(null))) {
                servico.apagarAparelho(aparelho.id(), aparelho.endpoint());
                continue;
            }
            envios.add(new EnviosDoAparelho(aparelho, notificacoes.stream()
                    .map(notificacao -> envio.enviar(aparelho, notificacao, instante)).toList()));
        }
        for (EnviosDoAparelho porAparelho : envios) {
            CompletableFuture.allOf(porAparelho.futuros().toArray(CompletableFuture[]::new)).join();
            List<ResultadoDoEnvio> resultados = porAparelho.futuros().stream().map(CompletableFuture::join).toList();
            servico.aplicarResultado(porAparelho.aparelho().id(), porAparelho.aparelho().endpoint(), ServicoDeLembretes.Agregado.de(resultados), instante);
        }
    }

    private record EnviosDoAparelho(Aparelho aparelho, List<CompletableFuture<ResultadoDoEnvio>> futuros) { }
}
