package com.dayflow.listas.interno;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class BuscaDeListasIT extends IntegracaoBase {

    @Test
    void buscaIgnoraAcentosEMaiusculas() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, pessoal(usuario), "Compras da Reunião");

        assertThat(nomes(buscar(usuario, "reuniao"))).containsExactly("Compras da Reunião");
        assertThat(nomes(buscar(usuario, "COMPRAS"))).containsExactly("Compras da Reunião");
    }

    @Test
    void buscaEscapaCuringasDoLike() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "100% pronto");
        criar(usuario, espaco, "1000 pronto");
        criar(usuario, espaco, "a_b");
        criar(usuario, espaco, "ab");

        assertThat(nomes(buscar(usuario, "0%"))).containsExactly("100% pronto");
        assertThat(nomes(buscar(usuario, "_"))).containsExactly("a_b");
    }

    @Test
    void buscaNaoIncluiTrabalhoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        criar(usuario, trabalho, "lista arquivada");
        assertThat(nomes(buscar(usuario, "arquivada"))).containsExactly("lista arquivada");
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(nomes(buscar(usuario, "arquivada"))).isEmpty();
    }

    @Test
    void buscaLimitaAOitoEOrdenaPorAtualizacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long antiga = criar(usuario, espaco, "lista 0", "[\"usada\"]");
        for (int indice = 1; indice < 10; indice++) {
            relogio.avancar(Duration.ofMinutes(1));
            criar(usuario, espaco, "lista " + indice);
        }
        relogio.avancar(Duration.ofMinutes(1));
        long item = api.json(api.get(usuario, "/api/listas/{id}", antiga)).get("itens").get(0).get("id").asLong();
        assertThat(api.put(usuario, "/api/listas/{id}/itens/{item}", "{\"feito\":true}", antiga, item)).hasStatus(200);

        List<String> nomes = nomes(buscar(usuario, "lista"));
        assertThat(nomes).hasSize(8);
        assertThat(nomes.getFirst()).isEqualTo("lista 0");
    }

    @Test
    void termoVazioOuLongoTemRespostaEsperada() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(api.json(buscar(usuario, "")).size()).isZero();
        ApiDeTeste.assertCampo(buscar(usuario, "x".repeat(101)), "termo", "Use no máximo 100 caracteres.");
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String nome) {
        return criar(usuario, espaco, nome, "[]");
    }
    private long criar(UsuarioDeTeste usuario, long espaco, String nome, String itens) {
        return api.idCriado(api.post(usuario, "/api/listas", "{\"espacoId\":" + espaco + ",\"nome\":\"" + nome + "\",\"itens\":" + itens + "}"));
    }
    private MvcTestResult buscar(UsuarioDeTeste usuario, String termo) { return api.get(usuario, "/api/listas/busca?termo={termo}", termo); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private List<String> nomes(MvcTestResult resposta) {
        List<String> nomes = new ArrayList<>();
        for (JsonNode lista : api.json(resposta)) nomes.add(lista.get("nome").asString());
        return nomes;
    }
}
