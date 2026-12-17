package com.dayflow.tempo.interno;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TempoDaAtividadeIT extends IntegracaoBase {

    @Test
    void trocarEspacoMoveOsRegistrosDaAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long origem = pessoal(usuario);
        long destino = trabalho(usuario);
        long atividade = atividade(usuario, origem, "Mover");
        long registro = registrar(usuario, atividade);

        trocarEspaco(usuario, atividade, destino);

        assertThat(espacoDoRegistro(registro)).isEqualTo(destino);
    }

    @Test
    void trocarEspacoMoveOCronometroDaAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long origem = pessoal(usuario);
        long destino = trabalho(usuario);
        long atividade = atividade(usuario, origem, "Cronometrar");
        iniciar(usuario, null, atividade);

        trocarEspaco(usuario, atividade, destino);

        assertThat(api.json(api.get(usuario, "/api/tempo/cronometro")).get("cronometro").get("espacoId").asLong())
                .isEqualTo(destino);
    }

    @Test
    void trocarEspacoNaoMoveRegistrosDeOutraAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long origem = pessoal(usuario);
        long destino = trabalho(usuario);
        long mover = atividade(usuario, origem, "Mover");
        long outra = atividade(usuario, origem, "Outra");
        long registroDaOutra = registrar(usuario, outra);

        trocarEspaco(usuario, mover, destino);

        assertThat(espacoDoRegistro(registroDaOutra)).isEqualTo(origem);
    }

    @Test
    void trocarParaOMesmoEspacoNaoAlteraRegistroExistente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Sem troca");
        long registro = registrar(usuario, atividade);
        Instant antes = jdbc.queryForObject("select atualizado_em from registros_de_tempo where id = ?", Instant.class, registro);

        trocarEspaco(usuario, atividade, espaco);

        assertThat(jdbc.queryForObject("select atualizado_em from registros_de_tempo where id = ?", Instant.class, registro))
                .isEqualTo(antes);
    }

    @Test
    void excluirAtividadeMantemRegistroSemAtividadeETituloNulo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Excluir");
        long registro = registrar(usuario, atividade);

        assertThat(api.delete(usuario, "/api/atividades/{id}", atividade)).hasStatus(204);

        assertThat(atividadeDoRegistro(registro)).isNull();
        LocalDate hoje = LocalDate.now(relogio);
        JsonNode resposta = api.json(api.get(usuario, "/api/tempo/registros?espacos={id}&de={de}&ate={ate}", espaco, hoje, hoje));
        assertThat(resposta.get(0).get("atividadeTitulo").isNull()).isTrue();
    }

    @Test
    void excluirAtividadeParaCronometroDeDuasHorasERegistraTempo() {
        UsuarioDeTeste usuario = fixar(Instant.parse("2026-12-16T12:00:00Z"), usuariosDeTeste.criar());
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Duas horas");
        iniciar(usuario, null, atividade);
        usuario = avancar(Duration.ofHours(2), usuario);

        assertThat(api.delete(usuario, "/api/atividades/{id}", atividade)).hasStatus(204);

        assertThat(jdbc.queryForObject("select minutos from registros_de_tempo where criado_por = ?", Integer.class, usuario.id()))
                .isEqualTo(120);
        assertThat(jdbc.queryForObject("select atividade_id from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                .isNull();
        assertThat(jdbc.queryForObject("select count(*) from cronometros where criado_por = ?", Long.class, usuario.id())).isZero();
    }

    @Test
    void excluirAtividadeNaoParaCronometroDeOutraAtividade() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long excluir = atividade(usuario, espaco, "Excluir");
        long outra = atividade(usuario, espaco, "Continuar");
        iniciar(usuario, null, outra);

        assertThat(api.delete(usuario, "/api/atividades/{id}", excluir)).hasStatus(204);

        assertThat(api.json(api.get(usuario, "/api/tempo/cronometro")).get("cronometro").get("atividadeId").asLong())
                .isEqualTo(outra);
        assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                .isZero();
    }

    @Test
    void excluirDepoisDeDozeHorasMantemCronometroSemAtividade() {
        UsuarioDeTeste usuario = fixar(Instant.parse("2026-12-16T12:00:00Z"), usuariosDeTeste.criar());
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Longo");
        iniciar(usuario, null, atividade);
        usuario = avancar(Duration.ofSeconds(43_201), usuario);

        assertThat(api.delete(usuario, "/api/atividades/{id}", atividade)).hasStatus(204);

        JsonNode cronometro = api.json(api.get(usuario, "/api/tempo/cronometro")).get("cronometro");
        assertThat(cronometro.get("atividadeId").isNull()).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                .isZero();
    }

    @Test
    void ligarETrocarEspacoEmParaleloTerminamNoEspacoNovo() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long origem = pessoal(usuario);
            long destino = trabalho(usuario);
            long atividade = atividade(usuario, origem, "Paralela");

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.post(usuario, "/api/tempo/cronometro", novo(null, atividade)),
                    () -> api.put(usuario, "/api/atividades/{id}/espaco", "{\"espacoId\":" + destino + "}", atividade));

            assertThat(respostas).allSatisfy(resposta -> assertThat(resposta).hasStatus(200));
            assertThat(api.json(api.get(usuario, "/api/tempo/cronometro")).get("cronometro").get("espacoId").asLong())
                    .isEqualTo(destino);
        }
    }

    @Test
    void excluirELigarEmParaleloNaoDeixaCronometroApontandoParaAtividadeExcluida() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long espaco = pessoal(usuario);
            long atividade = atividade(usuario, espaco, "Excluir e ligar");

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.delete(usuario, "/api/atividades/{id}", atividade),
                    () -> api.post(usuario, "/api/tempo/cronometro", novo(null, atividade)));

            assertThat(respostas.stream().map(resposta -> resposta.getResponse().getStatus())).allMatch(status -> status == 204 || status == 200 || status == 422);
            assertThat(respostas.stream().filter(resposta -> resposta.getResponse().getStatus() == 422)
                    .map(api::json).allMatch(erro -> "ATIVIDADE_INVALIDA".equals(erro.get("codigo").asString()))).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from cronometros where atividade_id = ?", Long.class, atividade)).isZero();
            assertThat(jdbc.queryForObject("select count(*) from cronometros c join atividades a on a.id = c.atividade_id", Long.class)).isEqualTo(
                    jdbc.queryForObject("select count(*) from cronometros where atividade_id is not null", Long.class));
        }
    }

    @Test
    void excluirERegistrarEmParaleloNaoDeixaRegistroComAtividadeExcluida() throws Exception {
        for (int rodada = 0; rodada < 5; rodada++) {
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            long espaco = pessoal(usuario);
            long atividade = atividade(usuario, espaco, "Excluir e registrar");

            List<MvcTestResult> respostas = aoMesmoTempo(
                    () -> api.delete(usuario, "/api/atividades/{id}", atividade),
                    () -> api.post(usuario, "/api/tempo/registros", registro(null, atividade)));

            assertThat(respostas.stream().map(resposta -> resposta.getResponse().getStatus())).allMatch(status -> status == 204 || status == 201 || status == 422);
            assertThat(respostas.stream().filter(resposta -> resposta.getResponse().getStatus() == 422)
                    .map(api::json).allMatch(erro -> "ATIVIDADE_INVALIDA".equals(erro.get("codigo").asString()))).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from registros_de_tempo where atividade_id = ?", Long.class, atividade)).isZero();
        }
    }

    @Test
    void tempoDaAtividadeSomaVinteECincoERetornaApenasVinteRecentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Muitos registros");
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < 25; i++) {
            ids.add(registrar(usuario, atividade));
        }

        JsonNode resposta = api.json(api.get(usuario, "/api/tempo/registros/da-atividade/{id}", atividade));

        assertThat(resposta.get("minutos").asLong()).isEqualTo(25);
        assertThat(resposta.get("registros")).hasSize(20);
        assertThat(resposta.get("registros").valueStream().toList()).extracting(item -> item.get("id").asLong())
                .containsExactlyElementsOf(ids.reversed().subList(0, 20));
    }

    @Test
    void antesDeExcluirEsperaATravaDoTempoERegistraOCronometroInserido() throws Exception {
        UsuarioDeTeste usuario = fixar(Instant.parse("2026-12-16T12:00:00Z"), usuariosDeTeste.criar());
        long espaco = pessoal(usuario);
        long atividade = atividade(usuario, espaco, "Trava");
        Instant inicio = Instant.parse("2026-12-16T10:00:00Z");

        try (Connection conexao = jdbc.getDataSource().getConnection()) {
            conexao.setAutoCommit(false);
            try (PreparedStatement trava = conexao.prepareStatement(
                    "select pg_advisory_xact_lock(hashtextextended('dayflow:tempo:' || CAST(? AS text), 0))")) {
                trava.setLong(1, usuario.id());
                trava.execute();
            }
            CompletableFuture<MvcTestResult> exclusao = CompletableFuture.supplyAsync(
                    () -> api.delete(usuario, "/api/atividades/{id}", atividade));
            assertThatThrownBy(() -> exclusao.get(500, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
            try (PreparedStatement inserir = conexao.prepareStatement(
                    "insert into cronometros (criado_por, espaco_id, atividade_id, iniciado_em, criado_em) values (?, ?, ?, ?, ?)")) {
                inserir.setLong(1, usuario.id());
                inserir.setLong(2, espaco);
                inserir.setLong(3, atividade);
                inserir.setTimestamp(4, Timestamp.from(inicio));
                inserir.setTimestamp(5, Timestamp.from(inicio));
                inserir.executeUpdate();
            }
            conexao.commit();
            assertThat(exclusao.get(10, TimeUnit.SECONDS)).hasStatus(204);
        }

        assertThat(jdbc.queryForObject("select minutos from registros_de_tempo where criado_por = ?", Integer.class, usuario.id()))
                .isEqualTo(120);
        assertThat(jdbc.queryForObject("select atividade_id from registros_de_tempo where criado_por = ?", Long.class, usuario.id()))
                .isNull();
        assertThat(jdbc.queryForObject("select count(*) from cronometros where criado_por = ?", Long.class, usuario.id())).isZero();
    }

    @Test
    void moverEsperaATravaDoTempo() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long origem = pessoal(usuario);
        long destino = trabalho(usuario);
        long atividade = atividade(usuario, origem, "Mover com trava");

        try (Connection conexao = jdbc.getDataSource().getConnection()) {
            conexao.setAutoCommit(false);
            try (PreparedStatement trava = conexao.prepareStatement(
                    "select pg_advisory_xact_lock(hashtextextended('dayflow:tempo:' || CAST(? AS text), 0))")) {
                trava.setLong(1, usuario.id());
                trava.execute();
            }
            CompletableFuture<MvcTestResult> mover = CompletableFuture.supplyAsync(
                    () -> api.put(usuario, "/api/atividades/{id}/espaco", "{\"espacoId\":" + destino + "}", atividade));
            assertThatThrownBy(() -> mover.get(500, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
            conexao.commit();
            assertThat(mover.get(10, TimeUnit.SECONDS)).hasStatus(200);
        }

        assertThat(jdbc.queryForObject("select espaco_id from atividades where id = ?", Long.class, atividade)).isEqualTo(destino);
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
                respostas.add(futuro.get(10, TimeUnit.SECONDS));
            }
            return respostas;
        }
    }

    private UsuarioDeTeste fixar(Instant instante, UsuarioDeTeste usuario) {
        return moverRelogio(() -> relogio.fixar(instante), usuario);
    }

    private UsuarioDeTeste avancar(Duration duracao, UsuarioDeTeste usuario) {
        return moverRelogio(() -> relogio.avancar(duracao), usuario);
    }

    private UsuarioDeTeste moverRelogio(Runnable mudanca, UsuarioDeTeste usuario) {
        mudanca.run();
        return usuariosDeTeste.renovarToken(usuario);
    }

    private long pessoal(UsuarioDeTeste usuario) {
        return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong();
    }

    private long trabalho(UsuarioDeTeste usuario) {
        return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong();
    }

    private long atividade(UsuarioDeTeste usuario, long espaco, String titulo) {
        return api.idCriado(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\"}"));
    }

    private long registrar(UsuarioDeTeste usuario, long atividade) {
        return api.idCriado(api.post(usuario, "/api/tempo/registros", registro(null, atividade)));
    }

    private void iniciar(UsuarioDeTeste usuario, Long espaco, Long atividade) {
        assertThat(api.post(usuario, "/api/tempo/cronometro", novo(espaco, atividade))).hasStatus(200);
    }

    private void trocarEspaco(UsuarioDeTeste usuario, long atividade, long espaco) {
        assertThat(api.put(usuario, "/api/atividades/{id}/espaco", "{\"espacoId\":" + espaco + "}", atividade)).hasStatus(200);
    }

    private Long espacoDoRegistro(long registro) {
        return jdbc.queryForObject("select espaco_id from registros_de_tempo where id = ?", Long.class, registro);
    }

    private Long atividadeDoRegistro(long registro) {
        return jdbc.queryForObject("select atividade_id from registros_de_tempo where id = ?", Long.class, registro);
    }

    private String registro(Long espaco, Long atividade) {
        return "{\"minutos\":1,\"dia\":\"" + LocalDate.now(relogio) + "\",\"espacoId\":" + valor(espaco)
                + ",\"atividadeId\":" + valor(atividade) + "}";
    }

    private String novo(Long espaco, Long atividade) {
        return "{\"espacoId\":" + valor(espaco) + ",\"atividadeId\":" + valor(atividade) + "}";
    }

    private String valor(Long valor) {
        return valor == null ? "null" : valor.toString();
    }
}
