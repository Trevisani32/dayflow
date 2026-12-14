package com.dayflow.calendario.interno;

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

class BuscaDeEventosIT extends IntegracaoBase {

    @Test
    void termoVazioRetornaListaVazia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(api.json(buscar(usuario, "")).size()).isZero();
    }

    @Test
    void termoComMaisDeCemCaracteresDaErroDeCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(buscar(usuario, "x".repeat(101)), "termo", "Use no máximo 100 caracteres.");
    }

    @Test
    void buscaIgnoraAcentosECaixa() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        criar(usuario, pessoal(usuario), "Reunião de pauta", LocalDate.of(2030, 1, 10), null, null, null);

        assertThat(titulos(buscar(usuario, "reuniao"))).containsExactly("Reunião de pauta");
    }

    @Test
    void buscaEscapaPercentualDoLike() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "Meta 100% batida", LocalDate.of(2030, 1, 10), null, null, null);
        criar(usuario, espaco, "Meta 1000", LocalDate.of(2030, 1, 10), null, null, null);

        assertThat(titulos(buscar(usuario, "100%"))).containsExactly("Meta 100% batida");
    }

    @Test
    void buscaTrataSublinhadoComoCaractereLiteral() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "Meta_1 exata", LocalDate.of(2030, 1, 10), null, null, null);
        criar(usuario, espaco, "MetaA1 diferente", LocalDate.of(2030, 1, 10), null, null, null);

        assertThat(titulos(buscar(usuario, "meta_1"))).containsExactly("Meta_1 exata");
    }

    @Test
    void buscaCalculaProximaOcorrenciaAPartirDeHoje() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        LocalDate hoje = LocalDate.now(relogio);
        criar(usuario, espaco, "semanal hoje", hoje.minusDays(14), null, "SEMANAL", null);
        criar(usuario, espaco, "semanal futura", hoje.minusDays(10), null, "SEMANAL", null);

        JsonNode resposta = api.json(buscar(usuario, "semanal"));
        assertThat(diaDoTitulo(resposta, "semanal hoje")).isEqualTo(hoje.toString());
        assertThat(diaDoTitulo(resposta, "semanal futura")).isEqualTo(hoje.plusDays(4).toString());
    }

    @Test
    void buscaUsaAncoraQuandoEventoPassadoNaoTemProximaOcorrencia() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        LocalDate hoje = LocalDate.now(relogio);
        LocalDate ancoraUnica = hoje.minusDays(3);
        LocalDate ancoraDiaria = hoje.minusDays(5);
        criar(usuario, espaco, "único passado", ancoraUnica, null, null, null);
        criar(usuario, espaco, "série encerrada", ancoraDiaria, null, "DIARIA", hoje.minusDays(1));

        JsonNode resposta = api.json(buscar(usuario, "passado"));
        assertThat(diaDoTitulo(resposta, "único passado")).isEqualTo(ancoraUnica.toString());
        assertThat(titulos(buscar(usuario, "encerrada"))).containsExactly("série encerrada");
        assertThat(diaDoTitulo(api.json(buscar(usuario, "encerrada")), "série encerrada")).isEqualTo(ancoraDiaria.toString());
    }

    @Test
    void buscaLimitaAOitoEOrdenaPorAtualizacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long eventoMaisAntigo = 0;
        for (int indice = 0; indice < 10; indice++) {
            long evento = criar(usuario, espaco, "evento " + indice, LocalDate.of(2030, 1, 10), null, null, null);
            if (indice == 0) {
                eventoMaisAntigo = evento;
            }
            relogio.avancar(Duration.ofMinutes(1));
        }
        assertThat(api.put(usuario, "/api/eventos/{id}",
                "{\"espacoId\":" + espaco + ",\"titulo\":\"evento 0\",\"data\":\"2030-01-10\"}", eventoMaisAntigo))
                .hasStatus(200);

        List<String> titulos = titulos(buscar(usuario, "evento"));
        assertThat(titulos).hasSize(8).containsExactly("evento 0", "evento 9", "evento 8", "evento 7", "evento 6", "evento 5", "evento 4", "evento 3");
    }

    @Test
    void buscaNaoIncluiEventoDeTrabalhoArquivado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long trabalho = trabalho(usuario);
        criar(usuario, trabalho, "segredo arquivado", LocalDate.of(2030, 1, 10), null, null, null);
        api.acao(usuario, "/api/espacos/{id}/arquivar", trabalho);

        assertThat(titulos(buscar(usuario, "segredo"))).isEmpty();
    }

    private long criar(UsuarioDeTeste usuario, long espaco, String titulo, LocalDate data, String inicio,
                       String repeticao, LocalDate repeteAte) {
        String corpo = "{\"espacoId\":" + espaco + ",\"titulo\":\"" + titulo + "\",\"data\":\"" + data + "\""
                + (inicio == null ? "" : ",\"inicio\":\"" + inicio + "\"")
                + (repeticao == null ? "" : ",\"repeticao\":\"" + repeticao + "\"")
                + (repeteAte == null ? "" : ",\"repeteAte\":\"" + repeteAte + "\"") + "}";
        return api.idCriado(api.post(usuario, "/api/eventos", corpo));
    }
    private MvcTestResult buscar(UsuarioDeTeste usuario, String termo) { return api.get(usuario, "/api/eventos/busca?termo={termo}", termo); }
    private List<String> titulos(MvcTestResult resposta) {
        List<String> titulos = new ArrayList<>();
        for (JsonNode evento : api.json(resposta)) titulos.add(evento.get("titulo").asString());
        return titulos;
    }
    private String diaDoTitulo(JsonNode resposta, String titulo) {
        for (JsonNode evento : resposta) if (titulo.equals(evento.get("titulo").asString())) return evento.get("dia").asString();
        throw new AssertionError("Evento não encontrado: " + titulo);
    }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
}
