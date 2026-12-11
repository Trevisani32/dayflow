package com.dayflow.suporte;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;

import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

/** Pedidos autenticados à API e leitura do corpo nas integrações. */
public class ApiDeTeste {

    private final MockMvcTester mvc;
    private final MockMvc mockMvc;
    private final JsonMapper jsonMapper;

    public ApiDeTeste(MockMvcTester mvc, MockMvc mockMvc, JsonMapper jsonMapper) {
        this.mvc = mvc;
        this.mockMvc = mockMvc;
        this.jsonMapper = jsonMapper;
    }

    public MvcTestResult get(UsuarioDeTeste usuario, String uri, Object... variaveis) {
        return mvc.get().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    public MvcTestResult post(UsuarioDeTeste usuario, String uri, String corpo, Object... variaveis) {
        return mvc.post().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content(corpo).exchange();
    }

    public MvcTestResult acao(UsuarioDeTeste usuario, String uri, Object... variaveis) {
        return mvc.post().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    public MvcTestResult put(UsuarioDeTeste usuario, String uri, String corpo, Object... variaveis) {
        return mvc.put().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON).content(corpo).exchange();
    }

    public MvcTestResult delete(UsuarioDeTeste usuario, String uri, Object... variaveis) {
        return mvc.delete().uri(uri, variaveis).header(HttpHeaders.AUTHORIZATION, bearer(usuario)).exchange();
    }

    public MvcResult multipart(UsuarioDeTeste usuario, String uri, String nomeDaParte, byte[] bytes,
                               String contentType) throws Exception {
        MockMultipartFile arquivo = new MockMultipartFile(nomeDaParte, "fundo.jpg", contentType, bytes);
        return mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart(uri)
                .file(arquivo).header(HttpHeaders.AUTHORIZATION, bearer(usuario))).andReturn();
    }

    public static String texto(MvcTestResult resposta) {
        try {
            return resposta.getResponse().getContentAsString(StandardCharsets.UTF_8);
        } catch (UnsupportedEncodingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public JsonNode json(MvcTestResult resposta) {
        return jsonMapper.readTree(texto(resposta));
    }

    public long idCriado(MvcTestResult resposta) {
        assertThat(resposta).hasStatus(201);
        return json(resposta).get("id").asLong();
    }

    public static void assertCampo(MvcTestResult resposta, String campo, String mensagem) {
        assertThat(resposta).hasStatus(400).bodyJson().extractingPath("campos.length()").isEqualTo(1);
        assertThat(resposta).bodyJson().extractingPath("campos[0].campo").isEqualTo(campo);
        assertThat(resposta).bodyJson().extractingPath("campos[0].mensagem").isEqualTo(mensagem);
    }

    private static String bearer(UsuarioDeTeste usuario) {
        return "Bearer " + usuario.tokenAcesso();
    }
}
