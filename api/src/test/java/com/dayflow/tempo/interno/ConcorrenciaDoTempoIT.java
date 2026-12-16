package com.dayflow.tempo.interno;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class ConcorrenciaDoTempoIT extends IntegracaoBase {

    @Test
    void doisLigarJuntosDeixamUmUnicoCronometro() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long espaco = pessoal(usuario);

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.post(usuario, "/api/tempo/cronometro", novo(espaco)),
                    () -> api.post(usuario, "/api/tempo/cronometro", novo(espaco)));

            assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(200));
            assertThat(jdbc.queryForObject("select count(*) from cronometros where criado_por = ?", Long.class, usuario.id()))
                    .isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                    .isLessThanOrEqualTo(1);
        }
    }

    @Test
    void doisPararJuntosGravamUmaUnicaVez() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long espaco = pessoal(usuario);
            String inicio = api.json(api.post(usuario, "/api/tempo/cronometro", novo(espaco)))
                    .get("cronometro").get("iniciadoEm").asString();

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.post(usuario, "/api/tempo/cronometro/parar", parar(inicio)),
                    () -> api.post(usuario, "/api/tempo/cronometro/parar", parar(inicio)));

            assertThat(respostas.stream().map(resultado -> resultado.getResponse().getStatus()).sorted().toList())
                    .containsExactly(201, 422);
            assertThat(respostas.stream().filter(resultado -> resultado.getResponse().getStatus() == 422)
                    .map(api::json).allMatch(erro -> "SEM_CRONOMETRO".equals(erro.get("codigo").asString()))).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                    .isEqualTo(1);
        }
    }

    @Test
    void doisRegistrosNoQuinquagesimoLugarRespeitamOLimite() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long espaco = pessoal(usuario);
            String dia = LocalDate.now(relogio).toString();
            for (int i = 0; i < 49; i++) {
                assertThat(api.post(usuario, "/api/tempo/registros", registro(espaco, dia))).hasStatus(201);
            }

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.post(usuario, "/api/tempo/registros", registro(espaco, dia)),
                    () -> api.post(usuario, "/api/tempo/registros", registro(espaco, dia)));

            assertThat(respostas.stream().map(resultado -> resultado.getResponse().getStatus()).sorted().toList())
                    .containsExactly(201, 422);
            assertThat(respostas.stream().filter(resultado -> resultado.getResponse().getStatus() == 422)
                    .map(api::json).allMatch(erro -> "LIMITE_DE_REGISTROS".equals(erro.get("codigo").asString()))).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where criado_por = ? and dia = ?", Long.class,
                    usuario.id(), LocalDate.parse(dia))).isEqualTo(50);
        }
    }

    @SafeVarargs
    private final <T> List<T> aoMesmoTempo(Callable<T>... tarefas) throws Exception {
        try (ExecutorService executor = Executors.newFixedThreadPool(tarefas.length)) {
            CountDownLatch prontas = new CountDownLatch(tarefas.length);
            CountDownLatch partir = new CountDownLatch(1);
            List<Future<T>> futuros = new ArrayList<>();
            for (Callable<T> tarefa : tarefas) {
                futuros.add(executor.submit(() -> {
                    prontas.countDown();
                    partir.await();
                    return tarefa.call();
                }));
            }
            prontas.await();
            partir.countDown();
            List<T> respostas = new ArrayList<>();
            for (Future<T> futuro : futuros) {
                respostas.add(futuro.get());
            }
            return respostas;
        }
    }

    private long pessoal(UsuarioDeTeste usuario) {
        return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong();
    }

    private String novo(long espaco) {
        return "{\"espacoId\":" + espaco + ",\"atividadeId\":null}";
    }

    private String parar(String inicio) {
        return "{\"iniciadoEm\":\"" + inicio + "\"}";
    }

    private String registro(long espaco, String dia) {
        return "{\"minutos\":1,\"dia\":\"" + dia + "\",\"espacoId\":" + espaco + ",\"atividadeId\":null}";
    }
}
