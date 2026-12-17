package com.dayflow.lembretes.interno;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Base64;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.ServicoDePushFalso;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class RodadaDosLembretesIT extends IntegracaoBase {
    @Autowired private RodadaDosLembretes rodada;
    @Autowired private ReservasDeLembrete limpeza;

    @Test void eventoComQuinzeMinutosEnviaNaBordaEUmaUnicaVez() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "evento");
            UsuarioDeTeste usuario = inscrito.usuario();
            evento(usuario, "Evento", LocalDate.of(2026, 12, 17), "10:00", "Sala");
            relogio.fixar(Instant.parse("2026-12-17T12:44:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> {
                assertThat(p.metodo()).isEqualTo("POST");
                assertThat(p.cabecalhos().get("Content-encoding")).containsExactly("aes128gcm");
                assertThat(p.cabecalhos().get("Ttl")).containsExactly("900");
                assertThat(p.cabecalhos().get("Urgency")).containsExactly("high");
                assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo()))
                        .contains("Evento").contains("Hoje às 10:00 · Sala").contains("/calendario");
                assertThat(NavegadorDeTeste.conferirVapid(p.cabecalhos().get("Authorization").getFirst(), origem(push.endpoint("evento"))).chavePublica())
                        .isEqualTo("BDSQMZxnIe2wG1dLwn7K71-amgvJj3n8RZyTwHhCzbMiroVtICwwd4ck2vg2KibzbJWmeCa_lQEZ0GF0caSgZOk");
            });
            relogio.avancar(Duration.ofMinutes(1)); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados", Integer.class)).isEqualTo(1);
        }
    }

    @Test void trintaEUmaRodadasVaziasNaoAlteramOAparelhoNemEnviamPush() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "vazio").usuario();
            relogio.fixar(Instant.parse("2026-12-17T12:00:00Z"));
            for (int rodadaAtual = 0; rodadaAtual < 31; rodadaAtual++) { rodada.executar(); relogio.avancar(Duration.ofMinutes(1)); }
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
        }
    }

    @Test void aparelhoForaDaListaPermitidaEhApagadoSemPedido() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "permitido").usuario();
            jdbc.update("update aparelhos_de_push set endpoint='https://evil.example.com/x' where usuario_id=?", usuario.id());
            evento(usuario, "Evento", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
        }
    }

    @Test void eventoComRepeticaoEDiaInteiroGeramOsDoisTextosCorretos() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "repetido-inteiro");
            UsuarioDeTeste usuario = inscrito.usuario();
            preferencias(usuario, true, false, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            eventoRepetido(usuario, "Repetido", LocalDate.of(2026, 12, 16), LocalTime.of(10, 0), "DIARIA", LocalDate.of(2026, 12, 18), null);
            eventoRepetido(usuario, "Dia inteiro", LocalDate.of(2026, 12, 17), null, null, null, null);
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z"));
            rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo())).contains("Hoje, o dia todo"));
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
            rodada.executar();
            assertThat(push.pedidos()).hasSize(2);
            assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), push.pedidos().get(1).corpo())).contains("Repetido");
        }
    }

    @Test void atividadeNoDiaSemHoraEComHoraSaoEnviadasNosMomentosDistintos() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "atividades").usuario();
            preferencias(usuario, false, true, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            atividade(usuario, "Sem hora", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            atividade(usuario, "Com hora", LocalDate.of(2026, 12, 17), LocalTime.of(18, 0), "FAZENDO");
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();
            relogio.fixar(Instant.parse("2026-12-17T20:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(2);
        }
    }

    @Test void contaNaVesperaDoPessoalEMetaAtivaGeramLembretes() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "conta-meta").usuario();
            conta(usuario, pessoal(usuario), "Conta pessoal", 18, LocalDate.of(2026, 12, 1), null);
            meta(usuario, "Meta", LocalDate.of(2026, 12, 18), "ATIVA");
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(2);
        }
    }

    @Test void resumoDoDiaAgrupaAsContagensETiposDesligadosAindaEntramNoResumo() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "resumo");
            UsuarioDeTeste usuario = inscrito.usuario();
            preferencias(usuario, false, true, true, true, true, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            evento(usuario, "Evento do resumo", LocalDate.of(2026, 12, 17), "10:00", null);
            atividade(usuario, "Atividade do resumo", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            relogio.fixar(Instant.parse("2026-12-17T10:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo()))
                    .contains("Resumo").contains("evento").contains("atividade"));
        }
    }

    @Test void resumoContaContasEMetasMesmoComEssesTiposDesligados() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "resumo-conta-meta");
            UsuarioDeTeste usuario = inscrito.usuario();
            preferencias(usuario, false, false, false, false, true, 8, 8, Instant.parse("2026-12-16T12:00:00Z"));
            conta(usuario, pessoal(usuario), "Conta desligada", 17, LocalDate.of(2026, 12, 1), null);
            meta(usuario, "Meta desligada", LocalDate.of(2026, 12, 17), "ATIVA");

            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();

            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo()))
                    .contains("1 conta a vencer e 1 prazo de meta").contains("Conta desligada").contains("Meta desligada"));
        }
    }

    @Test void resumoDoDiaVazioNaoEnviaMasReservaOMomento() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "resumo-vazio").usuario();
            relogio.fixar(Instant.parse("2026-12-17T10:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados where usuario_id=? and chave like 'RESUMO:%'", Integer.class, usuario.id())).isEqualTo(1);
        }
    }

    @Test void doisPrazosDeAtividadeNoMesmoMinutoSaoAgrupados() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "grupo-atividade");
            preferencias(inscrito.usuario(), false, true, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            atividade(inscrito.usuario(), "Primeira", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            atividade(inscrito.usuario(), "Segunda", LocalDate.of(2026, 12, 17), null, "FAZENDO");
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo())).contains("2 prazos de atividades"));
        }
    }

    @Test void trabalhoArquivadoNaoEnviaEOutraPessoaNaoRecebeLembreteAlheio() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste a = inscreverOntem(push, "arquivado-a").usuario();
            UsuarioDeTeste b = inscreverOntem(push, "arquivado-b").usuario();
            long trabalho = trabalho(a);
            eventoNoEspaco(a, trabalho, "Arquivado", LocalDate.of(2026, 12, 17), LocalTime.of(10, 0));
            evento(b, "So de B", LocalDate.of(2026, 12, 17), "10:00", null);
            api.acao(a, "/api/espacos/{id}/arquivar", trabalho);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(p.caminho()).isEqualTo("/push/arquivado-b"));
        }
    }

    @Test void apiParadaComAtividadeSemHoraEnviaAteDuasHorasMenosUmSegundo() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "api-parada-aceita").usuario();
            preferencias(usuario, false, true, false, false, false, 9, 7, Instant.parse("2026-12-17T11:00:00Z"));
            atividade(usuario, "Prazo", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            relogio.fixar(Instant.parse("2026-12-17T13:59:59Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
        }
    }

    @Test void apiParadaNaoEnviaNoMarcoDeDuasHorasNemEventoJaIniciado() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "api-parada-recusa").usuario();
            preferencias(usuario, true, true, false, false, false, 9, 7, Instant.parse("2026-12-17T11:00:00Z"));
            atividade(usuario, "Prazo", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            evento(usuario, "Ja iniciou", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T14:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
        }
    }

    @Test void alterarAntecedenciaDepoisDoMomentoUsaMarcoEAntesDoLimite() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "dc3").usuario();
            evento(usuario, "Marco", LocalDate.of(2026, 12, 17), "10:30", null);
            preferencias(usuario, true, false, false, false, false, 8, 7, Instant.parse("2026-12-17T12:50:00Z"));
            jdbc.update("update preferencias_de_lembrete set eventos_minutos=60 where usuario_id=?", usuario.id());
            relogio.fixar(Instant.parse("2026-12-17T12:51:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
            evento(usuario, "Tarde", LocalDate.of(2026, 12, 17), "10:30", null);
            relogio.fixar(Instant.parse("2026-12-17T13:31:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
        }
    }

    @Test void religarAtividadesEstendeAToleranciaPeloMarcoDaPreferencia() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "religar").usuario();
            preferencias(usuario, false, false, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            atividade(usuario, "Pendencia", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            preferencias(usuario, false, true, false, false, false, 8, 7, Instant.parse("2026-12-17T14:30:00Z"));
            relogio.fixar(Instant.parse("2026-12-17T14:31:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
        }
    }

    @Test void primeiraAtivacaoNaoDisparaPendenteMasDisparaOPosterior() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            relogio.fixar(Instant.parse("2026-12-16T15:00:00Z"));
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            evento(usuario, "Pendente", LocalDate.of(2026, 12, 17), "10:00", null);
            evento(usuario, "Posterior", LocalDate.of(2026, 12, 17), "10:30", null);
            relogio.fixar(Instant.parse("2026-12-17T12:50:00Z")); usuario = usuariosDeTeste.renovarToken(usuario);
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("ativacao")))).hasStatus(204);
            relogio.fixar(Instant.parse("2026-12-17T12:51:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            relogio.fixar(Instant.parse("2026-12-17T13:15:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
        }
    }

    @Test void reativacaoMoveInicioENaoDisparaMomentoEntreRemocaoENovaInscricao() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito antigo = inscreverOntem(push, "reativacao-antiga");
            UsuarioDeTeste usuario = antigo.usuario();
            evento(usuario, "Entre", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:00:00Z")); usuario = usuariosDeTeste.renovarToken(usuario);
            api.post(usuario, "/api/lembretes/aparelhos/remover", "{\"endpoint\":\"" + push.endpoint("reativacao-antiga") + "\"}");
            relogio.fixar(Instant.parse("2026-12-17T12:50:00Z")); usuario = usuariosDeTeste.renovarToken(usuario);
            api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("reativacao-nova")));
            relogio.fixar(Instant.parse("2026-12-17T12:51:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
        }
    }

    @Test void moverResumoDeSeteParaNoveEnviaLogoDepoisDoMarco() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito inscrito = inscreverOntem(push, "resumo-nove");
            preferencias(inscrito.usuario(), false, false, false, false, true, 8, 9, Instant.parse("2026-12-17T12:30:00Z"));
            evento(inscrito.usuario(), "Do resumo", LocalDate.of(2026, 12, 17), "11:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:31:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(NavegadorDeTeste.decifrar(inscrito.inscricao(), p.corpo())).contains("Resumo"));
        }
    }

    @Test void moverResumoDeSeteParaSeisNaoDisparaResumoPendente() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "resumo-seis").usuario();
            preferencias(usuario, false, false, false, false, true, 8, 6, Instant.parse("2026-12-17T12:30:00Z"));
            evento(usuario, "Do resumo", LocalDate.of(2026, 12, 17), "11:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:31:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
        }
    }

    @Test void repeticaoDiariaEnviaNoDiaSeguinteComOutraChave() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "diaria").usuario();
            eventoRepetido(usuario, "Todo dia", LocalDate.of(2026, 12, 17), LocalTime.of(10, 0), "DIARIA", LocalDate.of(2026, 12, 18), null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            relogio.fixar(Instant.parse("2026-12-18T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(2);
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados where usuario_id=? and chave like 'EVENTO:%'", Integer.class, usuario.id())).isEqualTo(2);
        }
    }

    @Test void atividadeConcluidaContaPagaEMetaPausadaNaoGeramPush() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "itens-inativos").usuario();
            atividade(usuario, "Concluida", LocalDate.of(2026, 12, 17), null, "FEITO");
            long conta = conta(usuario, pessoal(usuario), "Paga", 18, LocalDate.of(2026, 12, 1), null);
            pagamento(usuario, conta, LocalDate.of(2026, 12, 1));
            meta(usuario, "Pausada", LocalDate.of(2026, 12, 18), "PAUSADA");
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
        }
    }

    @Test void doisAparelhosDaPessoaRecebemEODeOutraPessoaNaoRecebe() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            Inscrito primeiro = inscreverOntem(push, "dois-um");
            UsuarioDeTeste usuario = primeiro.usuario();
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("dois-dois")))).hasStatus(204);
            UsuarioDeTeste outra = inscreverOntem(push, "dois-outra").usuario();
            evento(usuario, "Somente desta pessoa", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(2);
            assertThat(push.pedidos()).allSatisfy(p -> assertThat(p.caminho()).isNotEqualTo("/push/dois-outra"));
        }
    }

    @Test void respostas404E410ApagamOAparelho() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste quatroZeroQuatro = inscreverOntem(push, "expira-404").usuario();
            UsuarioDeTeste quatroDez = inscreverOntem(push, "expira-410").usuario();
            push.responder("expira-404", 404); push.responder("expira-410", 410);
            evento(quatroZeroQuatro, "Quatro zero quatro", LocalDate.of(2026, 12, 17), "10:00", null);
            evento(quatroDez, "Quatro dez", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id in (?,?)", Integer.class, quatroZeroQuatro.id(), quatroDez.id())).isZero();
        }
    }

    @Test void erroTemporarioSomaUmaFalhaESucessoPosteriorAZera() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "temporario").usuario();
            push.responder("temporario", 500);
            evento(usuario, "Primeiro", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(1);
            push.responder("temporario", 201);
            evento(usuario, "Segundo", LocalDate.of(2026, 12, 17), "10:15", null);
            relogio.fixar(Instant.parse("2026-12-17T13:00:00Z")); rodada.executar();
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
            assertThat(jdbc.queryForObject("select ultimo_envio_em is not null from aparelhos_de_push where usuario_id=?", Boolean.class, usuario.id())).isTrue();
        }
    }

    @Test void trigesimaFalhaTemporariaApagaOAparelho() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "trinta-falhas").usuario();
            push.responder("trinta-falhas", 500);
            jdbc.update("update aparelhos_de_push set falhas_seguidas=29 where usuario_id=?", usuario.id());
            evento(usuario, "Ultima", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
        }
    }

    @Test void vigesimaNonaFalhaTemporariaMantemOAparelho() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "vinte-nove-falhas").usuario();
            push.responder("vinte-nove-falhas", 500);
            jdbc.update("update aparelhos_de_push set falhas_seguidas=28 where usuario_id=?", usuario.id());
            evento(usuario, "Ainda fica", LocalDate.of(2026, 12, 17), "10:00", null);

            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();

            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(29);
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(1);
        }
    }

    @Test void resultadosMisturadosDaMesmaRodadaSaoAgregadosPorAparelho() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste entregueETemporario = inscreverOntem(push, "mistura-201-500").usuario();
            UsuarioDeTeste doisTemporarios = inscreverOntem(push, "mistura-500-500").usuario();
            UsuarioDeTeste entregueEExpirado = inscreverOntem(push, "mistura-201-410").usuario();
            push.responderEmSequencia("mistura-201-500", 201, 500);
            push.responderEmSequencia("mistura-500-500", 500, 500);
            push.responderEmSequencia("mistura-201-410", 201, 410);
            for (UsuarioDeTeste usuario : java.util.List.of(entregueETemporario, doisTemporarios, entregueEExpirado)) {
                evento(usuario, "Evento", LocalDate.of(2026, 12, 17), "09:15", null);
                atividade(usuario, "Prazo", LocalDate.of(2026, 12, 17), null, "A_FAZER");
            }
            relogio.fixar(Instant.parse("2026-12-17T12:00:00Z")); rodada.executar();
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, entregueETemporario.id())).isZero();
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where usuario_id=?", Integer.class, doisTemporarios.id())).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, entregueEExpirado.id())).isZero();
        }
    }

    @Test void inscricaoInvalidaSoApagaOAparelhoDaExcecaoEOValidoRecebe() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "valido-com-invalido").usuario();
            String chave = jdbc.queryForObject("select chave_vapid from aparelhos_de_push where usuario_id=?", String.class, usuario.id());
            byte[] pontoInvalido = new byte[65]; pontoInvalido[0] = 4;
            jdbc.update("insert into aparelhos_de_push (usuario_id,endpoint,p256dh,auth,chave_vapid,falhas_seguidas,criado_em,atualizado_em) values (?,?,?,?,?,0,?,?)",
                    usuario.id(), push.endpoint("invalido"), Base64.getUrlEncoder().withoutPadding().encodeToString(pontoInvalido), Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16]), chave,
                    java.sql.Timestamp.from(Instant.parse("2026-12-16T12:00:00Z")), java.sql.Timestamp.from(Instant.parse("2026-12-16T12:00:00Z")));
            evento(usuario, "Valido", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).singleElement().satisfies(p -> assertThat(p.caminho()).isEqualTo("/push/valido-com-invalido"));
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where endpoint=?", Integer.class, push.endpoint("invalido"))).isZero();
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados where usuario_id=?", Integer.class, usuario.id())).isEqualTo(1);
        }
    }

    @Test void chaveVapidAntigaEhApagadaAntesDoEnvio() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "vapid-antiga").usuario();
            jdbc.update("update aparelhos_de_push set chave_vapid='antiga' where usuario_id=?", usuario.id());
            evento(usuario, "Nao deve sair", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isZero();
        }
    }

    @Test void enviosParaTresAparelhosAtrasadosAcontecemEmParalelo() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            aquecer(push);
            UsuarioDeTeste usuario = inscreverOntem(push, "paralelo-1").usuario();
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("paralelo-2")))).hasStatus(204);
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("paralelo-3")))).hasStatus(204);
            for (String id : java.util.List.of("paralelo-1", "paralelo-2", "paralelo-3")) push.atrasar(id, Duration.ofMillis(1500));
            evento(usuario, "Paralelo", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
            long inicio = System.nanoTime(); rodada.executar();
            assertThat(Duration.ofNanos(System.nanoTime() - inicio)).isLessThan(Duration.ofMillis(3500));
            assertThat(push.pedidos().stream().filter(p -> p.caminho().startsWith("/push/paralelo-")).count()).isEqualTo(3);
        }
    }

    @Test void timeoutDoPushNaoImpedeOutroAparelhoENaoPassaDeQuatroSegundos() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            aquecer(push);
            UsuarioDeTeste usuario = inscreverOntem(push, "timeout-lento").usuario();
            assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("timeout-rapido")))).hasStatus(204);
            push.atrasar("timeout-lento", Duration.ofSeconds(5));
            evento(usuario, "Timeout", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
            long inicio = System.nanoTime(); rodada.executar();
            assertThat(Duration.ofNanos(System.nanoTime() - inicio)).isLessThan(Duration.ofSeconds(4));
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where endpoint=?", Integer.class, push.endpoint("timeout-lento"))).isEqualTo(1);
            assertThat(jdbc.queryForObject("select falhas_seguidas from aparelhos_de_push where endpoint=?", Integer.class, push.endpoint("timeout-rapido"))).isZero();
        }
    }

    @Test void limpezaConservaReservaDeDoisDiasEApagaADeTresDiasMaisUmSegundo() {
        long usuario = usuariosDeTeste.criar().id();
        Instant agora = Instant.parse("2026-12-17T12:00:00Z");
        jdbc.update("insert into lembretes_enviados (usuario_id,chave,momento,criado_em) values (?,?,?,?)", usuario, "antiga", java.sql.Timestamp.from(agora), java.sql.Timestamp.from(agora.minus(Duration.ofDays(3)).minusSeconds(1)));
        jdbc.update("insert into lembretes_enviados (usuario_id,chave,momento,criado_em) values (?,?,?,?)", usuario, "nova", java.sql.Timestamp.from(agora), java.sql.Timestamp.from(agora.minus(Duration.ofDays(2))));
        assertThat(limpeza.apagarAntesDe(agora.minus(Duration.ofDays(3)))).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados where usuario_id=?", Integer.class, usuario)).isEqualTo(1);
    }

    @Test void atividadeNaVesperaEnviaNoHorarioDasPreferencias() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "atividade-vespera").usuario();
            preferencias(usuario, false, true, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            jdbc.update("update preferencias_de_lembrete set atividades_quando='NA_VESPERA' where usuario_id=?", usuario.id());
            atividade(usuario, "Amanha", LocalDate.of(2026, 12, 18), null, "A_FAZER");
            relogio.fixar(Instant.parse("2026-12-17T11:00:00Z")); rodada.executar();
            assertThat(push.pedidos()).hasSize(1);
        }
    }

    @Test void semPreferenciasEventoDeDiaInteiroNaoSobraDepoisDaTolerancia() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "dia-inteiro-sem-preferencias").usuario();
            jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,criado_em,atualizado_em) values (?,?,?,?,?,null,now(),now())",
                    pessoal(usuario), usuario.id(), "Dia inteiro", "dia inteiro", LocalDate.of(2026, 12, 17));
            assertThat(jdbc.queryForObject("select count(*) from preferencias_de_lembrete where usuario_id=?", Integer.class, usuario.id())).isZero();

            relogio.fixar(Instant.parse("2026-12-17T13:01:00Z")); rodada.executar();

            assertThat(push.pedidos()).isEmpty();
        }
    }

    @Test void tipoDesligadoNaoEnviaMesmoComItemDevido() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            UsuarioDeTeste usuario = inscreverOntem(push, "tipo-desligado").usuario();
            preferencias(usuario, false, false, false, false, false, 8, 7, Instant.parse("2026-12-16T12:00:00Z"));
            evento(usuario, "Desligado", LocalDate.of(2026, 12, 17), "10:00", null);
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z")); rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados where usuario_id=?", Integer.class, usuario.id())).isZero();
        }
    }

    private Inscrito inscreverOntem(ServicoDePushFalso push, String caminho) {
        relogio.fixar(Instant.parse("2026-12-16T15:00:00Z"));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        NavegadorDeTeste.Inscricao inscricao = NavegadorDeTeste.novaInscricao(push.endpoint(caminho));
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", inscricao.json())).hasStatus(204);
        return new Inscrito(usuario, inscricao);
    }

    private void evento(UsuarioDeTeste usuario, String titulo, LocalDate data, String inicio, String local) {
        long espaco = pessoal(usuario);
        jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,local,criado_em,atualizado_em) values (?,?,?,?,?,?,?,now(),now())",
                espaco, usuario.id(), titulo, titulo.toLowerCase(), data, java.sql.Time.valueOf(inicio + ":00").toLocalTime(), local);
    }

    private void eventoRepetido(UsuarioDeTeste usuario, String titulo, LocalDate data, LocalTime inicio, String repeticao, LocalDate ate, String local) {
        long espaco = pessoal(usuario);
        jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,local,repeticao,repete_ate,criado_em,atualizado_em) values (?,?,?,?,?,?,?,?,?,now(),now())",
                espaco, usuario.id(), titulo, titulo.toLowerCase(), data, inicio, local, repeticao, ate);
    }

    private void eventoNoEspaco(UsuarioDeTeste usuario, long espaco, String titulo, LocalDate data, LocalTime inicio) {
        jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,criado_em,atualizado_em) values (?,?,?,?,?,?,now(),now())",
                espaco, usuario.id(), titulo, titulo.toLowerCase(), data, inicio);
    }

    private void atividade(UsuarioDeTeste usuario, String titulo, LocalDate prazo, LocalTime hora, String coluna) {
        jdbc.update("insert into atividades (espaco_id,criado_por,titulo,titulo_busca,prazo,prazo_hora,prioridade,coluna,posicao,concluida_em,criado_em,atualizado_em) values (?,?,?,?,?,?,'MEDIA',?,0,case when ?='FEITO' then now() else null end,now(),now())",
                pessoal(usuario), usuario.id(), titulo, titulo.toLowerCase(), prazo, hora, coluna, coluna);
    }

    private void meta(UsuarioDeTeste usuario, String titulo, LocalDate prazo, String situacao) {
        jdbc.update("insert into metas (espaco_id,criado_por,titulo,titulo_busca,prazo,medida,situacao,criado_em,atualizado_em) values (?,?,?,?,?,'ETAPAS',?,now(),now())",
                pessoal(usuario), usuario.id(), titulo, titulo.toLowerCase(), prazo, situacao);
    }

    private long conta(UsuarioDeTeste usuario, long espaco, String descricao, int dia, LocalDate primeiro, LocalDate ultimo) {
        long categoria = jdbc.queryForObject("insert into categorias_financeiras (espaco_id,criado_por,tipo,nome,nome_busca,criado_em,atualizado_em) values (?,?,'DESPESA',?,?,now(),now()) returning id",
                Long.class, espaco, usuario.id(), "Categoria " + descricao, ("categoria " + descricao).toLowerCase());
        return jdbc.queryForObject("insert into contas_fixas (espaco_id,criado_por,categoria_id,descricao,descricao_busca,valor,valor_varia,dia_vencimento,primeiro_mes,ultimo_mes,criado_em,atualizado_em) values (?,?,?,?,?,1,false,?,?,?,now(),now()) returning id",
                Long.class, espaco, usuario.id(), categoria, descricao, descricao.toLowerCase(), dia, primeiro, ultimo);
    }

    private void pagamento(UsuarioDeTeste usuario, long conta, LocalDate mes) {
        long espaco = jdbc.queryForObject("select espaco_id from contas_fixas where id=?", Long.class, conta);
        long categoria = jdbc.queryForObject("select categoria_id from contas_fixas where id=?", Long.class, conta);
        jdbc.update("insert into lancamentos (espaco_id,criado_por,tipo,valor,data,categoria_id,descricao,descricao_busca,conta_fixa_id,mes_da_conta,criado_em,atualizado_em) values (?,?,'DESPESA',1,?,?, 'Pago','pago',?,?,now(),now())",
                espaco, usuario.id(), mes, categoria, conta, mes.withDayOfMonth(1));
    }

    private void preferencias(UsuarioDeTeste usuario, boolean eventos, boolean atividades, boolean contas, boolean metas, boolean resumo,
                              int horaDosLembretes, int horaDoResumo, Instant atualizadoEm) {
        jdbc.update("insert into preferencias_de_lembrete (usuario_id,eventos,eventos_minutos,atividades,atividades_quando,contas,contas_quando,metas,metas_quando,hora_dos_lembretes,resumo,hora_do_resumo,atualizado_em) values (?,?,15,?,'NO_DIA',?,'NA_VESPERA',?,'NA_VESPERA',?,?,?,?) on conflict (usuario_id) do update set eventos=excluded.eventos, atividades=excluded.atividades, contas=excluded.contas, metas=excluded.metas, resumo=excluded.resumo, hora_dos_lembretes=excluded.hora_dos_lembretes, hora_do_resumo=excluded.hora_do_resumo, atualizado_em=excluded.atualizado_em",
                usuario.id(), eventos, atividades, contas, metas, horaDosLembretes, resumo, horaDoResumo, java.sql.Timestamp.from(atualizadoEm));
    }

    private long pessoal(UsuarioDeTeste usuario) { return jdbc.queryForObject("select e.id from espacos e join espaco_membros m on m.espaco_id=e.id where m.usuario_id=? and e.tipo='PESSOAL'", Long.class, usuario.id()); }
    private long trabalho(UsuarioDeTeste usuario) { return jdbc.queryForObject("select e.id from espacos e join espaco_membros m on m.espaco_id=e.id where m.usuario_id=? and e.tipo='TRABALHO'", Long.class, usuario.id()); }

    private void aquecer(ServicoDePushFalso push) {
        UsuarioDeTeste usuario = inscreverOntem(push, "aquecimento").usuario();
        evento(usuario, "Aquecimento", LocalDate.of(2026, 12, 17), "10:00", null);
        relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
        rodada.executar();
    }

    private static String origem(String endpoint) {
        java.net.URI uri = java.net.URI.create(endpoint);
        return uri.getScheme() + "://" + uri.getAuthority();
    }

    private record Inscrito(UsuarioDeTeste usuario, NavegadorDeTeste.Inscricao inscricao) { }
}
