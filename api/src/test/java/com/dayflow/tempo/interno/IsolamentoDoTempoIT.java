package com.dayflow.tempo.interno;

import java.time.LocalDate;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;

class IsolamentoDoTempoIT extends IntegracaoBase {

    @Test
    void pessoaBNaoListaRegistrosComEspacoDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(listar(b, pessoal(a))).hasStatus(404);
    }

    @Test
    void pessoaBListaOProprioEspacoSemVerRegistrosDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        registrar(a, pessoal(a));
        assertThat(api.json(listar(b, pessoal(b)))).isEmpty();
    }

    @Test
    void pessoaBNaoConsultaOTempoDaAtividadeDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(api.get(b, "/api/tempo/registros/da-atividade/{id}", atividade(a, pessoal(a)))).hasStatus(404);
    }

    @Test
    void pessoaBNaoEditaRegistroDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long registro = registrar(a, pessoal(a));
        assertThat(api.put(b, "/api/tempo/registros/{id}", corpo(pessoal(a), null), registro)).hasStatus(404);
        assertThat(existe(registro)).isTrue();
    }

    @Test
    void pessoaBNaoExcluiRegistroDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long registro = registrar(a, pessoal(a));
        assertThat(api.delete(b, "/api/tempo/registros/{id}", registro)).hasStatus(404);
        assertThat(existe(registro)).isTrue();
    }

    @Test
    void espacoAlheioNoCorpoDaPessoaBRetornaRegraDeNegocio() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertCodigo(api.post(b, "/api/tempo/registros", corpo(pessoal(a), null)), "ESPACO_INVALIDO", "espacoId");
    }

    @Test
    void atividadeAlheiaNoCorpoDaPessoaBRetornaRegraDeNegocio() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertCodigo(api.post(b, "/api/tempo/registros", corpo(null, atividade(a, pessoal(a)))), "ATIVIDADE_INVALIDA", "atividadeId");
    }

    @Test
    void estadoDaPessoaBNaoMostraOCronometroDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        iniciar(a, pessoal(a), null);
        assertThat(api.json(api.get(b, "/api/tempo/cronometro")).get("cronometro").isNull()).isTrue();
    }

    @Test
    void pessoaBNaoParaOCronometroDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        MvcTestResult iniciado = api.post(a, "/api/tempo/cronometro", novo(pessoal(a), null));
        assertThat(iniciado).hasStatus(200);
        String iniciadoEm = api.json(iniciado).get("cronometro").get("iniciadoEm").asString();
        assertCodigo(api.post(b, "/api/tempo/cronometro/parar", "{\"iniciadoEm\":\"" + iniciadoEm + "\"}"), "SEM_CRONOMETRO", null);
        assertThat(api.json(api.get(a, "/api/tempo/cronometro")).get("cronometro").isNull()).isFalse();
    }

    @Test
    void pessoaBNaoIniciaCronometroEmAtividadeDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertCodigo(api.post(b, "/api/tempo/cronometro", novo(null, atividade(a, pessoal(a)))), "ATIVIDADE_INVALIDA", "atividadeId");
    }

    @Test
    void pessoaBNaoConsultaConcluidasComEspacoDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(concluidas(b, pessoal(a))).hasStatus(404);
    }

    @Test
    void concluidasDoProprioEspacoNaoIncluemAsDaPessoaA() {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long atividade = atividade(a, pessoal(a));
        assertThat(api.post(a, "/api/atividades/{id}/mover", "{\"coluna\":\"FEITO\",\"antesDe\":null}", atividade)).hasStatus(200);
        assertThat(api.json(concluidas(b, pessoal(b)))).isEmpty();
    }

    private long pessoal(UsuarioDeTeste usuario) {
        return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong();
    }

    private long atividade(UsuarioDeTeste usuario, long espaco) {
        return api.idCriado(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"Privada\"}"));
    }

    private long registrar(UsuarioDeTeste usuario, long espaco) {
        return api.idCriado(api.post(usuario, "/api/tempo/registros", corpo(espaco, null)));
    }

    private void iniciar(UsuarioDeTeste usuario, long espaco, Long atividade) {
        assertThat(api.post(usuario, "/api/tempo/cronometro", novo(espaco, atividade))).hasStatus(200);
    }

    private MvcTestResult listar(UsuarioDeTeste usuario, long espaco) {
        String hoje = LocalDate.now(relogio).toString();
        return api.get(usuario, "/api/tempo/registros?espacos={id}&de={de}&ate={ate}", espaco, hoje, hoje);
    }

    private MvcTestResult concluidas(UsuarioDeTeste usuario, long espaco) {
        String hoje = LocalDate.now(relogio).toString();
        return api.get(usuario, "/api/atividades/concluidas?espacos={id}&de={de}&ate={ate}", espaco, hoje, hoje);
    }

    private boolean existe(long registro) {
        return jdbc.queryForObject("select count(*) > 0 from registros_de_tempo where id = ?", Boolean.class, registro);
    }

    private String corpo(Long espaco, Long atividade) {
        return "{\"minutos\":1,\"dia\":\"" + LocalDate.now(relogio) + "\",\"espacoId\":" + valor(espaco)
                + ",\"atividadeId\":" + valor(atividade) + "}";
    }

    private String novo(Long espaco, Long atividade) {
        return "{\"espacoId\":" + valor(espaco) + ",\"atividadeId\":" + valor(atividade) + "}";
    }

    private String valor(Long valor) {
        return valor == null ? "null" : valor.toString();
    }

    private void assertCodigo(MvcTestResult resposta, String codigo, String campo) {
        assertThat(resposta).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo(codigo);
        if (campo != null) {
            assertThat(resposta).bodyJson().extractingPath("campo").isEqualTo(campo);
        }
    }
}
