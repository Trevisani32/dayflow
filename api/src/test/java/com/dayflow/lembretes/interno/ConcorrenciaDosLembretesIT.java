package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.ServicoDePushFalso;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class ConcorrenciaDosLembretesIT extends IntegracaoBase {
    @Autowired private ReservasDeLembrete reservas;
    @Autowired private RodadaDosLembretes rodada;

    @Test void reservaConcorrenteAceitaUmaUnicaVez() throws Exception {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            for (int tentativa = 0; tentativa < 5; tentativa++) {
                int rodadaAtual = tentativa;
                relogio.fixar(Instant.parse("2026-12-16T15:00:00Z"));
                UsuarioDeTeste usuario = usuariosDeTeste.criar();
                assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao(push.endpoint("rodada-" + rodadaAtual)))).hasStatus(204);
                evento(usuario, "Uma vez", LocalDate.of(2026, 12, 17), LocalTime.of(10, 0));
                relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
                CountDownLatch inicio = new CountDownLatch(1);
                try (var executor = Executors.newFixedThreadPool(2)) {
                    var futuros = List.of(executor.submit(() -> { inicio.await(); rodada.executar(); return true; }), executor.submit(() -> { inicio.await(); rodada.executar(); return true; }));
                    inicio.countDown();
                    for (var futuro : futuros) assertThat(futuro.get()).isTrue();
                }
                assertThat(push.pedidos().stream().filter(p -> p.caminho().equals("/push/rodada-" + rodadaAtual)).count()).isEqualTo(1);
            }
        }
    }

    @Test void duasPessoasInscrevendoMesmoEndpointDeixamUmaLinha() throws Exception {
        for (int tentativa = 0; tentativa < 5; tentativa++) {
            int rodadaAtual = tentativa;
            UsuarioDeTeste a = usuariosDeTeste.criar(), b = usuariosDeTeste.criar(); String endpoint = "http://localhost:" + (19420 + tentativa) + "/push/igual"; String corpo = NavegadorDeTeste.inscricao(endpoint);
            CountDownLatch inicio = new CountDownLatch(1);
            try (var executor = Executors.newFixedThreadPool(2)) {
                var resultados = List.of(executor.submit(() -> { inicio.await(); return api.post(a, "/api/lembretes/aparelhos", corpo).getResponse().getStatus(); }), executor.submit(() -> { inicio.await(); return api.post(b, "/api/lembretes/aparelhos", corpo).getResponse().getStatus(); }));
                inicio.countDown();
                assertThat(resultados.stream().map(futuro -> { try { return futuro.get(); } catch (Exception erro) { throw new IllegalStateException(erro); } }).toList()).containsOnly(204);
            }
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where endpoint=?", Integer.class, endpoint)).isEqualTo(1);
        }
    }

    @Test void dozeInscricoesConcorrentesDaPessoaParamEmDez() throws Exception {
        for (int tentativa = 0; tentativa < 5; tentativa++) {
            int rodadaAtual = tentativa;
            UsuarioDeTeste usuario = usuariosDeTeste.criar(); List<Callable<Integer>> tarefas = new ArrayList<>(); CountDownLatch inicio = new CountDownLatch(1);
            for (int indice = 0; indice < 12; indice++) { int atual = indice; tarefas.add(() -> { inicio.await(); return api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao("http://localhost:" + (19430 + rodadaAtual * 20 + atual) + "/push/" + atual)).getResponse().getStatus(); }); }
            try (var executor = Executors.newFixedThreadPool(12)) {
                var futuros = tarefas.stream().map(executor::submit).toList(); inicio.countDown();
                assertThat(futuros.stream().map(futuro -> { try { return futuro.get(); } catch (Exception erro) { throw new IllegalStateException(erro); } }).toList()).containsOnly(204);
            }
            assertThat(jdbc.queryForObject("select count(*) from aparelhos_de_push where usuario_id=?", Integer.class, usuario.id())).isEqualTo(10);
        }
    }

    private void evento(UsuarioDeTeste usuario, String titulo, LocalDate data, LocalTime inicio) {
        long espaco = jdbc.queryForObject("select e.id from espacos e join espaco_membros m on m.espaco_id=e.id where m.usuario_id=? and e.tipo='PESSOAL'", Long.class, usuario.id());
        jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,criado_em,atualizado_em) values (?,?,?,?,?,?,now(),now())", espaco, usuario.id(), titulo, titulo.toLowerCase(), data, inicio);
    }
}
