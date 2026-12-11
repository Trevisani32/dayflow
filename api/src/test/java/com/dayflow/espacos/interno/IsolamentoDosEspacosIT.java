package com.dayflow.espacos.interno;

import java.util.List;

import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IsolamentoDosEspacosIT extends IntegracaoBase {

    @Autowired private EspacosDoUsuario espacosDoUsuario;
    @Autowired private AcessoAoEspaco acessoAoEspaco;

    @Test
    void protegeEspacosDeOutraPessoaEAsInterfacesPublicas() throws Exception {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        long espacoDeA = api.json(listar(a)).get(0).get("id").asLong();
        long espacoDeB = api.json(listar(b)).get(0).get("id").asLong();
        long trabalhoDeB = api.json(listar(b)).get(1).get("id").asLong();
        assertThat(criar(a, "Loja", "#2f80ed")).hasStatus(201);

        assertThat(listar(b)).hasStatus(200).bodyJson().extractingPath("length()").isEqualTo(2);
        assertThat(api.json(listar(b)).toString()).doesNotContain("\"id\":" + espacoDeA);
        MvcTestResult inexistente = editar(b, 999_999L);
        MvcTestResult alheio = editar(b, espacoDeA);
        assertThat(inexistente).hasStatus(404);
        assertThat(alheio).hasStatus(404);
        assertThat(alheio.getResponse().getContentAsString()).isEqualTo(inexistente.getResponse().getContentAsString());
        assertThat(mudarCor(b, espacoDeA)).hasStatus(404);
        assertThat(acao(b, "/api/espacos/{id}/arquivar", espacoDeA)).hasStatus(404);
        assertThat(acao(b, "/api/espacos/{id}/reativar", espacoDeA)).hasStatus(404);

        assertThatThrownBy(() -> espacosDoUsuario.filtro(b.id(), List.of(espacoDeA)))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThat(espacosDoUsuario.filtro(b.id(), List.of())).containsExactlyInAnyOrder(espacoDeB, trabalhoDeB);
        assertThatThrownBy(() -> acessoAoEspaco.exigirParaGravar(b.id(), espacoDeA, "espacoId"))
                .isInstanceOfSatisfying(RegraDeNegocioException.class,
                        ex -> {
                            assertThat(ex.getCodigo()).isEqualTo("ESPACO_INVALIDO");
                            assertThat(ex.getPropriedades()).containsEntry("campo", "espacoId");
                        });

        assertThat(criar(b, "Loja", "#2f80ed")).hasStatus(201);
        long arquivado = id(criar(b, "Arquivado", "#e8590c"));
        acao(b, "/api/espacos/{id}/arquivar", arquivado);
        assertThatThrownBy(() -> acessoAoEspaco.exigirParaGravar(b.id(), arquivado, "espacoId"))
                .isInstanceOfSatisfying(RegraDeNegocioException.class,
                        ex -> {
                            assertThat(ex.getCodigo()).isEqualTo("ESPACO_ARQUIVADO");
                            assertThat(ex.getPropriedades()).containsEntry("campo", "espacoId");
                        });
    }

    private MvcTestResult listar(UsuarioDeTeste usuario) {
        return mvc.get().uri("/api/espacos").header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, String nome, String cor) {
        return mvc.post().uri("/api/espacos").header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"" + nome + "\",\"cor\":\"" + cor + "\"}").exchange();
    }

    private MvcTestResult editar(UsuarioDeTeste usuario, long id) {
        return mvc.put().uri("/api/espacos/{id}", id).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Outro\",\"cor\":\"#2f80ed\"}").exchange();
    }

    private MvcTestResult mudarCor(UsuarioDeTeste usuario, long id) {
        return mvc.put().uri("/api/espacos/{id}/cor", id).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content("{\"cor\":\"#123abc\"}").exchange();
    }

    private MvcTestResult acao(UsuarioDeTeste usuario, String uri, long id) {
        return mvc.post().uri(uri, id).header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    private long id(MvcTestResult resposta) {
        assertThat(resposta).hasStatus(201);
        return api.json(resposta).get("id").asLong();
    }
}
