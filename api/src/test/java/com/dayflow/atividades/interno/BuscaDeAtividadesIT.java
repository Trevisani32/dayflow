package com.dayflow.atividades.interno;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class BuscaDeAtividadesIT extends IntegracaoBase {

    @Test
    void buscaIgnoraAcentosECaixa() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, pessoal(usuario), "Reunião com Cliente");

        assertThat(titulos(buscar(usuario, "reuniao"))).containsExactly("Reunião com Cliente");
        assertThat(titulos(buscar(usuario, "CLIENTE"))).containsExactly("Reunião com Cliente");
    }

    @Test
    void buscaEscapaCuringasDoLike() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        criar(usuario, pessoal, "100% pronto");
        criar(usuario, pessoal, "1000 pronto");
        criar(usuario, pessoal, "a_b");
        criar(usuario, pessoal, "ab");

        assertThat(titulos(buscar(usuario, "0%"))).containsExactly("100% pronto");
        assertThat(titulos(buscar(usuario, "_"))).containsExactly("a_b");
    }

    @Test
    void limitaAOitoResultadosEOrdenaAbertasPorAtualizacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        List<Long> ids = new ArrayList<>();
        for (int indice = 0; indice < 10; indice++) ids.add(criar(usuario, espaco, "a" + indice));
        mover(usuario, ids.get(8), "FEITO");
        mover(usuario, ids.get(9), "FEITO");
        relogio.avancar(Duration.ofMinutes(1));
        api.put(usuario, "/api/atividades/{id}", "{\"titulo\":\"a editada\",\"descricao\":null,\"prazo\":null,\"prazoHora\":null,\"prioridade\":\"MEDIA\",\"etiquetas\":[]}", ids.get(0));

        MvcTestResult resposta = buscar(usuario, "a");
        assertThat(api.json(resposta).size()).isEqualTo(8);
        assertThat(api.json(resposta).get(0).get("titulo").asString()).isEqualTo("a editada");
        for (JsonNode atividade : api.json(resposta)) assertThat(atividade.get("coluna").asString()).isNotEqualTo("FEITO");
    }

    @Test
    void buscaNaoIncluiAtividadeDeTrabalhoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        criar(usuario, trabalho, "segredo arquivado");

        assertThat(titulos(buscar(usuario, "segredo"))).containsExactly("segredo arquivado");
        assertThat(api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho)).hasStatus(200);

        assertThat(titulos(buscar(usuario, "segredo"))).isEmpty();
    }

    @Test
    void buscaEncontraFeitoMaisVelhoQueJanelaDoQuadro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long atividade = criar(usuario, pessoal, "historia antiga");
        mover(usuario, atividade, "FEITO");
        relogio.avancar(Duration.ofDays(31));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(titulos(quadro(usuario, pessoal))).doesNotContain("historia antiga");
        MvcTestResult resposta = buscar(usuario, "historia");
        assertThat(titulos(resposta)).containsExactly("historia antiga");
        assertThat(api.json(resposta).get(0).get("coluna").asString()).isEqualTo("FEITO");
    }

    @Test
    void termoVazioOuSoComEspacosRetornaListaVazia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, pessoal(usuario), "existente");
        MvcTestResult termoVazio = buscar(usuario, "");
        MvcTestResult soEspacos = buscar(usuario, "   ");

        assertThat(termoVazio).hasStatus(200);
        assertThat(titulos(termoVazio)).isEmpty();
        assertThat(soEspacos).hasStatus(200);
        assertThat(titulos(soEspacos)).isEmpty();
    }

    @Test
    void termoComMaisDeCemCaracteresInformaCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        com.dayflow.suporte.ApiDeTeste.assertCampo(buscar(usuario, "x".repeat(101)), "termo", "Use no máximo 100 caracteres.");
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String titulo) {
        return api.idCriado(api.post(usuario, "/api/atividades", "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\"}"));
    }
    private MvcTestResult mover(UsuarioDeTeste usuario, long id, String coluna) {
        return api.post(usuario, "/api/atividades/{id}/mover", "{\"coluna\":\"" + coluna + "\",\"antesDe\":null}", id);
    }
    private MvcTestResult buscar(UsuarioDeTeste usuario, String termo) {
        return api.get(usuario, "/api/atividades/busca?termo={termo}", termo);
    }
    private MvcTestResult quadro(UsuarioDeTeste usuario, long espaco) { return api.get(usuario, "/api/atividades?espacos={espaco}", espaco); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private List<String> titulos(MvcTestResult resposta) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode atividade : api.json(resposta)) titulos.add(atividade.get("titulo").asString());
        return titulos;
    }
}
