package com.dayflow.lembretes.interno;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.limite.LimiteDeTentativas;
import com.dayflow.lembretes.interno.Preferencias.PreferenciasValores;
import com.dayflow.lembretes.interno.dto.ConfiguracaoResponse;
import com.dayflow.lembretes.interno.dto.ConferenciaResponse;
import com.dayflow.lembretes.interno.dto.EndpointRequest;
import com.dayflow.lembretes.interno.dto.InscricaoRequest;
import com.dayflow.lembretes.interno.dto.PreferenciasRequest;
import com.dayflow.lembretes.interno.dto.PreferenciasResponse;
import com.dayflow.lembretes.interno.dto.TesteResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ServicoDeLembretes {
    private final PreferenciasRepository preferencias;
    private final AparelhoRepository aparelhos;
    private final ChavesVapid chaves;
    private final ServicosDePush servicos;
    private final LimiteDeTentativas limites;
    private final EnvioDePush envio;
    private final Clock clock;

    ServicoDeLembretes(PreferenciasRepository preferencias, AparelhoRepository aparelhos, ChavesVapid chaves,
                       ServicosDePush servicos, LimiteDeTentativas limites, EnvioDePush envio, Clock clock) {
        this.preferencias = preferencias; this.aparelhos = aparelhos; this.chaves = chaves; this.servicos = servicos;
        this.limites = limites; this.envio = envio; this.clock = clock;
    }

    @Transactional(readOnly = true)
    ConfiguracaoResponse configuracao(Long usuarioId) {
        Preferencias valores = preferencias.daPessoa(usuarioId).orElseGet(() -> Preferencias.padrao(usuarioId, Instant.now(clock)));
        return new ConfiguracaoResponse(chaves.publica().orElse(null), resposta(valores), aparelhos.contarDaPessoa(usuarioId));
    }

    @Transactional
    PreferenciasResponse alterarPreferencias(Long usuarioId, PreferenciasRequest pedido) {
        PreferenciasValores valores = validarPreferencias(pedido);
        aparelhos.travar(usuarioId);
        Instant agora = Instant.now(clock);
        Preferencias atual = preferencias.daPessoa(usuarioId).orElseGet(() -> Preferencias.nova(usuarioId, valores, agora));
        atual.alterar(valores, agora);
        return resposta(preferencias.save(atual));
    }

    @Transactional
    void inscrever(Long usuarioId, InscricaoRequest pedido) {
        limites.consumir("lembretes:aparelho:" + usuarioId, 20, Duration.ofHours(1));
        exigirLigado();
        validarInscricao(pedido, true);
        if (!servicos.permitido(pedido.endpoint())) throw new RegraDeNegocioException(
                "Este navegador usa um serviço de notificações que o DayFlow não aceita.", "SERVICO_DE_PUSH_RECUSADO").com("campo", "endpoint");
        aparelhos.travar(usuarioId);
        String antigo = pedido.substitui();
        if (antigo != null && !antigo.isBlank() && !antigo.equals(pedido.endpoint())) {
            if (antigo.compareTo(pedido.endpoint()) < 0) { aparelhos.travarEndpoint(antigo); aparelhos.travarEndpoint(pedido.endpoint()); }
            else { aparelhos.travarEndpoint(pedido.endpoint()); aparelhos.travarEndpoint(antigo); }
            var anterior = aparelhos.porEndpoint(antigo);
            if (anterior.isPresent() && anterior.get().usuarioId().equals(usuarioId)) {
                Aparelho velho = anterior.get();
                Aparelho novo = aparelhos.porEndpoint(pedido.endpoint()).filter(outro -> !outro.id().equals(velho.id())).orElse(null);
                Instant agora = Instant.now(clock);
                if (novo != null && novo.usuarioId().equals(usuarioId)) {
                    novo.atualizar(pedido.endpoint(), pedido.p256dh(), pedido.auth(), chaves.publica().orElseThrow(), agora);
                    aparelhos.save(novo);
                    aparelhos.delete(velho);
                    aparelhos.flush();
                    aparelhos.atualizarCriadoEm(novo.id(), velho.criadoEm().isBefore(novo.criadoEm()) ? velho.criadoEm() : novo.criadoEm());
                    limitarAparelhos(usuarioId);
                    return;
                }
                if (novo != null) { aparelhos.delete(novo); aparelhos.flush(); }
                velho.atualizar(pedido.endpoint(), pedido.p256dh(), pedido.auth(), chaves.publica().orElseThrow(), agora);
                aparelhos.save(velho);
                limitarAparelhos(usuarioId);
                return;
            }
        } else aparelhos.travarEndpoint(pedido.endpoint());
        Instant agora = Instant.now(clock);
        Aparelho destino = aparelhos.porEndpoint(pedido.endpoint()).orElse(null);
        if (destino == null) aparelhos.save(new Aparelho(usuarioId, pedido.endpoint(), pedido.p256dh(), pedido.auth(), chaves.publica().orElseThrow(), agora));
        else if (destino.usuarioId().equals(usuarioId)) { destino.atualizar(pedido.endpoint(), pedido.p256dh(), pedido.auth(), chaves.publica().orElseThrow(), agora); aparelhos.save(destino); }
        else { aparelhos.delete(destino); aparelhos.flush(); aparelhos.save(new Aparelho(usuarioId, pedido.endpoint(), pedido.p256dh(), pedido.auth(), chaves.publica().orElseThrow(), agora)); }
        limitarAparelhos(usuarioId);
    }

    @Transactional
    ConferenciaResponse conferir(Long usuarioId, InscricaoRequest pedido) {
        validarInscricao(pedido, false);
        aparelhos.travar(usuarioId); aparelhos.travarEndpoint(pedido.endpoint());
        Aparelho aparelho = aparelhos.porEndpoint(pedido.endpoint()).orElse(null);
        if (aparelho == null) return new ConferenciaResponse(false);
        if (!aparelho.usuarioId().equals(usuarioId) || !chaves.ligado() || !aparelho.chaveVapid().equals(chaves.publica().orElse(null))) {
            aparelhos.delete(aparelho);
            return new ConferenciaResponse(false);
        }
        aparelho.atualizarChaves(pedido.p256dh(), pedido.auth(), Instant.now(clock)); aparelhos.save(aparelho);
        return new ConferenciaResponse(true);
    }

    @Transactional
    void remover(Long usuarioId, EndpointRequest pedido) {
        String endpoint = exigirEndpointSimples(pedido == null ? null : pedido.endpoint());
        aparelhos.travar(usuarioId); aparelhos.travarEndpoint(endpoint);
        aparelhos.porEndpoint(endpoint).filter(aparelho -> aparelho.usuarioId().equals(usuarioId)).ifPresent(aparelhos::delete);
    }

    @Transactional
    TesteResponse testar(Long usuarioId, EndpointRequest pedido) {
        limites.consumir("lembretes:teste:" + usuarioId, 5, Duration.ofMinutes(10));
        exigirLigado();
        String endpoint = exigirEndpointSimples(pedido == null ? null : pedido.endpoint());
        Aparelho aparelho = aparelhos.porEndpoint(endpoint).filter(a -> a.usuarioId().equals(usuarioId))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Este aparelho não está inscrito. Ative de novo."));
        Instant agora = Instant.now(clock);
        ResultadoDoEnvio resultado = envio.enviar(aparelho, TextosDosLembretes.teste(agora), agora).join();
        aplicarResultado(aparelho.id(), endpoint, Agregado.de(List.of(resultado)), agora);
        return new TesteResponse(resultado == ResultadoDoEnvio.ENTREGUE);
    }

    @Transactional
    void aplicarResultado(Long aparelhoId, String endpoint, Agregado agregado, Instant agora) {
        if (agregado == Agregado.APAGAR) { aparelhos.apagar(aparelhoId, endpoint); return; }
        if (agregado == Agregado.ENTREGUE) { aparelhos.registrarEntrega(aparelhoId, endpoint, agora); return; }
        aparelhos.registrarFalha(aparelhoId, endpoint);
        aparelhos.apagarComFalhasExcessivas(aparelhoId, endpoint);
    }

    @Transactional
    void apagarAparelho(Long aparelhoId, String endpoint) { aparelhos.apagar(aparelhoId, endpoint); }

    private void limitarAparelhos(Long usuarioId) {
        List<Aparelho> lista = aparelhos.daPessoaPorAtualizacao(usuarioId);
        while (lista.size() > 10) { Aparelho antigo = lista.removeFirst(); aparelhos.delete(antigo); }
    }
    private void exigirLigado() { if (!chaves.ligado()) throw new RegraDeNegocioException("As notificações por push não estão configuradas neste servidor.", "PUSH_DESLIGADO"); }
    private static PreferenciasResponse resposta(Preferencias p) { return new PreferenciasResponse(p.eventos(), p.eventosMinutos(), p.atividades(), p.atividadesQuando().name(), p.contas(), p.contasQuando().name(), p.metas(), p.metasQuando().name(), p.horaDosLembretes(), p.resumo(), p.horaDoResumo()); }

    private static PreferenciasValores validarPreferencias(PreferenciasRequest pedido) {
        if (pedido == null || pedido.eventos() == null) invalido("eventos", "Informe se este lembrete fica ligado.");
        if (pedido.eventosMinutos() == null || !List.of(5, 15, 30, 60).contains(pedido.eventosMinutos())) invalido("eventosMinutos", "Escolha 5, 15, 30 ou 60 minutos.");
        if (pedido.atividades() == null) invalido("atividades", "Informe se este lembrete fica ligado.");
        Quando atividades = quando(pedido.atividadesQuando(), "atividadesQuando");
        if (pedido.contas() == null) invalido("contas", "Informe se este lembrete fica ligado.");
        Quando contas = quando(pedido.contasQuando(), "contasQuando");
        if (pedido.metas() == null) invalido("metas", "Informe se este lembrete fica ligado.");
        Quando metas = quando(pedido.metasQuando(), "metasQuando");
        if (pedido.horaDosLembretes() == null || pedido.horaDosLembretes() < 5 || pedido.horaDosLembretes() > 22) invalido("horaDosLembretes", "Escolha um horário entre 5h e 22h.");
        if (pedido.resumo() == null) invalido("resumo", "Informe se este lembrete fica ligado.");
        if (pedido.horaDoResumo() == null || pedido.horaDoResumo() < 5 || pedido.horaDoResumo() > 22) invalido("horaDoResumo", "Escolha um horário entre 5h e 22h.");
        return new PreferenciasValores(pedido.eventos(), pedido.eventosMinutos(), pedido.atividades(), atividades, pedido.contas(), contas,
                pedido.metas(), metas, pedido.horaDosLembretes(), pedido.resumo(), pedido.horaDoResumo());
    }
    private static Quando quando(String valor, String campo) {
        if (valor == null) invalido(campo, "Escolha no dia ou na véspera.");
        try { return Quando.valueOf(valor); }
        catch (IllegalArgumentException erro) { invalido(campo, "Escolha no dia ou na véspera."); return null; }
    }
    private static void validarInscricao(InscricaoRequest pedido, boolean validarSubstitui) {
        if (pedido == null) { invalido("endpoint", "A inscrição deste aparelho é inválida. Ative de novo."); return; }
        exigirEndpointCompleto(pedido.endpoint());
        if (validarSubstitui && pedido.substitui() != null && pedido.substitui().length() > 1000) invalido("substitui", "A inscrição deste aparelho é inválida. Ative de novo.");
        byte[] p256dh = decodificar(pedido.p256dh(), "p256dh");
        if (!PontoP256.naCurva(p256dh)) invalido("p256dh", "A inscrição deste aparelho é inválida. Ative de novo.");
        byte[] auth = decodificar(pedido.auth(), "auth");
        if (auth.length != 16) invalido("auth", "A inscrição deste aparelho é inválida. Ative de novo.");
    }
    private static void exigirEndpointCompleto(String endpoint) {
        if (endpoint == null || endpoint.isBlank() || endpoint.length() > 1000) invalido("endpoint", "A inscrição deste aparelho é inválida. Ative de novo.");
        try { if (!URI.create(endpoint).isAbsolute()) throw new IllegalArgumentException(); }
        catch (IllegalArgumentException erro) { invalido("endpoint", "A inscrição deste aparelho é inválida. Ative de novo."); }
    }
    private static String exigirEndpointSimples(String endpoint) { if (endpoint == null || endpoint.isBlank()) invalido("endpoint", "A inscrição deste aparelho é inválida. Ative de novo."); return endpoint; }
    private static byte[] decodificar(String valor, String campo) {
        try { return Base64.getUrlDecoder().decode(valor == null ? "" : valor.replace("=", "")); }
        catch (IllegalArgumentException erro) { invalido(campo, "A inscrição deste aparelho é inválida. Ative de novo."); return new byte[0]; }
    }
    private static void invalido(String campo, String mensagem) { throw new CampoInvalidoException(campo, mensagem); }

    enum Agregado {
        APAGAR, ENTREGUE, FALHOU;
        static Agregado de(java.util.Collection<ResultadoDoEnvio> resultados) {
            if (resultados.isEmpty()) throw new IllegalArgumentException("Resultados vazios.");
            if (resultados.stream().anyMatch(r -> r == ResultadoDoEnvio.EXPIRADO || r == ResultadoDoEnvio.INVALIDO)) return APAGAR;
            if (resultados.stream().anyMatch(r -> r == ResultadoDoEnvio.ENTREGUE)) return ENTREGUE;
            return FALHOU;
        }
    }
}
