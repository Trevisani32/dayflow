package com.dayflow.avisos.interno;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class BuscaDeAvisosIT extends IntegracaoBase {

    @Test
    void buscaIgnoraAcentoEMaiusculas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, pessoal(usuario), "Reunião com Cliente", null);

        assertThat(textos(buscar(usuario, "reuniao"))).containsExactly("Reunião com Cliente");
        assertThat(textos(buscar(usuario, "CLIENTE"))).containsExactly("Reunião com Cliente");
    }

    @Test
    void buscaEscapaCuringasDoLike() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "100% pronto", null);
        criar(usuario, espaco, "1000 pronto", null);
        criar(usuario, espaco, "a_b", null);
        criar(usuario, espaco, "ab", null);
        criar(usuario, espaco, "oi!", null);
        criar(usuario, espaco, "oi%", null);

        assertThat(textos(buscar(usuario, "0%"))).containsExactly("100% pronto");
        assertThat(textos(buscar(usuario, "_"))).containsExactly("a_b");
        assertThat(textos(buscar(usuario, "i!"))).containsExactly("oi!");
    }

    @Test
    void vigentesVemAntesDeVencidosEIndicadorEDevolvido() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "mesmo termo vigente", null);
        criar(usuario, espaco, "mesmo termo vencido", hoje());
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        JsonNode resposta = api.json(buscar(usuario, "mesmo termo"));
        assertThat(resposta.get(0).get("texto").asString()).isEqualTo("mesmo termo vigente");
        assertThat(resposta.get(0).get("vencido").asBoolean()).isFalse();
        assertThat(resposta.get(1).get("texto").asString()).isEqualTo("mesmo termo vencido");
        assertThat(resposta.get(1).get("vencido").asBoolean()).isTrue();
    }

    @Test
    void quemVenceHojeFicaEntreOsVigentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "termo vence amanha", hoje().plusDays(1));
        criar(usuario, espaco, "termo vence hoje", hoje());
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        JsonNode resposta = api.json(buscar(usuario, "termo"));
        assertThat(resposta.get(0).get("texto").asString()).isEqualTo("termo vence amanha");
        assertThat(resposta.get(0).get("vencido").asBoolean()).isFalse();
        assertThat(resposta.get(1).get("vencido").asBoolean()).isTrue();
    }

    @Test
    void buscaNaoIncluiTrabalhoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        criar(usuario, trabalho, "segredo arquivado", null);
        assertThat(textos(buscar(usuario, "segredo"))).containsExactly("segredo arquivado");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(textos(buscar(usuario, "segredo"))).isEmpty();
    }

    @Test
    void buscaLimitaAOitoMaisRecentes() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        for (int indice = 0; indice < 10; indice++) {
            relogio.avancar(Duration.ofMinutes(1));
            criar(usuario, espaco, "aviso " + indice, null);
        }

        List<String> textos = textos(buscar(usuario, "aviso"));
        assertThat(textos).hasSize(8);
        assertThat(textos.getFirst()).isEqualTo("aviso 9");
        assertThat(textos).doesNotContain("aviso 0", "aviso 1");
    }

    @Test
    void buscaOrdenaPelaUltimaAlteracao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long velho = api.idCriado(criar(usuario, espaco, "termo velho", null));
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "termo novo", null);
        relogio.avancar(Duration.ofMinutes(1));

        assertThat(api.put(usuario, "/api/avisos/{id}", "{\"espacoId\":" + espaco
                + ",\"texto\":\"termo velho editado\",\"cor\":\"AZUL\",\"fixado\":false,\"validade\":null}", velho)).hasStatus(200);
        assertThat(textos(buscar(usuario, "termo")).getFirst()).isEqualTo("termo velho editado");
    }

    @Test
    void termoVazioOuLongoTemRespostaEsperada() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(api.json(buscar(usuario, "")).size()).isZero();
        ApiDeTeste.assertCampo(buscar(usuario, "x".repeat(101)), "termo", "Use no máximo 100 caracteres.");
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String texto, LocalDate validade) {
        return api.post(usuario, "/api/avisos", "{\"espacoId\":" + espaco + ",\"texto\":\"" + texto
                + "\",\"cor\":\"AZUL\",\"fixado\":false,\"validade\":"
                + (validade == null ? "null" : "\"" + validade + "\"") + "}");
    }
    private MvcTestResult buscar(UsuarioDeTeste usuario, String termo) { return api.get(usuario, "/api/avisos/busca?termo={termo}", termo); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private LocalDate hoje() { return LocalDate.now(relogio); }
    private List<String> textos(MvcTestResult resposta) {
        List<String> textos = new ArrayList<>();
        for (JsonNode aviso : api.json(resposta)) textos.add(aviso.get("texto").asString());
        return textos;
    }
}
