package com.dayflow.aparencia.interno;

import java.nio.charset.StandardCharsets;

import com.dayflow.suporte.ImagensDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;

class AparenciaIT extends IntegracaoBase {

    @Autowired private MockMvc mockMvc;

    @Test
    void semLinhaDevolvePadroesEPutValidoPersiste() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.get(usuario, "/api/aparencia")).hasStatus(200)
                .bodyJson().extractingPath("tema").isEqualTo("automatico");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("destaque").isEqualTo("#ff6b3d");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("fonte").isEqualTo("jakarta");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("cantos").isEqualTo("suaves");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("fundo").isEqualTo("aurora");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("veu").isEqualTo(35);

        String corpo = corpo("escuro", "#2F80ED", "outfit", "redondos", "aurora", 40);
        assertThat(api.put(usuario, "/api/aparencia", corpo)).hasStatus(200)
                .bodyJson().extractingPath("destaque").isEqualTo("#2f80ed");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("tema").isEqualTo("escuro");
        assertThat(api.get(usuario, "/api/aparencia")).bodyJson().extractingPath("veu").isEqualTo(40);
    }

    @Test
    void cadaCampoInvalidoRetorna400NoCampoCorrespondenteEFundoImagemSemArquivoRetorna422() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertCampoInvalido(usuario, corpo("invalido", "#ff6b3d", "jakarta", "suaves", "aurora", 35), "tema");
        assertCampoInvalido(usuario, corpo("automatico", "#zzzzzz", "jakarta", "suaves", "aurora", 35), "destaque");
        assertCampoInvalido(usuario, corpo("automatico", "#ff6b3d", "invalida", "suaves", "aurora", 35), "fonte");
        assertCampoInvalido(usuario, corpo("automatico", "#ff6b3d", "jakarta", "invalido", "aurora", 35), "cantos");
        assertCampoInvalido(usuario, corpo("automatico", "#ff6b3d", "jakarta", "suaves", "invalido", 35), "fundo");
        assertCampoInvalido(usuario, corpo("automatico", "#ff6b3d", "jakarta", "suaves", "aurora", 33), "veu");
        assertThat(api.put(usuario, "/api/aparencia", corpo("automatico", "#ff6b3d", "jakarta", "suaves", "imagem", 35)))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("SEM_IMAGEM");
    }

    @Test
    void enviaLeTrocaRemoveEIsolaImagens() throws Exception {
        UsuarioDeTeste a = usuariosDeTeste.criar();
        UsuarioDeTeste b = usuariosDeTeste.criar();
        assertThat(api.put(a, "/api/aparencia", corpo("escuro", "#2f80ed", "outfit", "redondos", "aurora", 40))).hasStatus(200);
        byte[] primeiraImagem = ImagensDeTeste.jpeg(1600, 900);
        MvcResult primeiroEnvio = api.multipart(a, "/api/aparencia/fundo", "arquivo", primeiraImagem, MediaType.IMAGE_JPEG_VALUE);
        assertThat(primeiroEnvio.getResponse().getStatus()).isEqualTo(200);
        String chaveA = chave(primeiroEnvio);
        assertThat(primeiroEnvio.getResponse().getContentAsString()).contains("\"fundo\":\"imagem\"");

        MvcTestResult imagem = api.get(a, "/api/aparencia/fundo/{chave}", chaveA);
        assertThat(imagem).hasStatus(200).hasContentTypeCompatibleWith(MediaType.IMAGE_JPEG);
        assertThat(imagem.getResponse().getContentAsByteArray()).isEqualTo(primeiraImagem);
        assertThat(imagem.getResponse().getHeader(HttpHeaders.CACHE_CONTROL))
                .contains("private", "max-age=31536000", "immutable");
        assertThat(api.get(b, "/api/aparencia/fundo/{chave}", chaveA)).hasStatus(404);

        String chaveB = chave(api.multipart(a, "/api/aparencia/fundo", "arquivo", ImagensDeTeste.jpeg(1200, 700), MediaType.IMAGE_JPEG_VALUE));
        assertThat(chaveB).isNotEqualTo(chaveA);
        assertThat(api.get(a, "/api/aparencia/fundo/{chave}", chaveA)).hasStatus(404);
        assertThat(api.delete(a, "/api/aparencia/fundo")).hasStatus(200)
                .bodyJson().extractingPath("fundo").isEqualTo("aurora");
        assertThat(api.get(a, "/api/aparencia/fundo/{chave}", chaveB)).hasStatus(404);
        String chaveC = chave(api.multipart(a, "/api/aparencia/fundo", "arquivo", ImagensDeTeste.jpeg(1000, 600), MediaType.IMAGE_JPEG_VALUE));
        assertThat(chaveC).isNotIn(chaveA, chaveB);
        assertThat(api.get(a, "/api/aparencia/fundo/{chave}", "nao-e-uuid")).hasStatus(404);
        assertThat(api.get(b, "/api/aparencia")).bodyJson().extractingPath("tema").isEqualTo("automatico");
    }

    @Test
    void validaArquivosEMultipartSemParte() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertCampoDoArquivo(api.multipart(usuario, "/api/aparencia/fundo", "arquivo", ImagensDeTeste.png(), MediaType.IMAGE_PNG_VALUE),
                "A imagem precisa ser JPEG.");
        assertCampoDoArquivo(api.multipart(usuario, "/api/aparencia/fundo", "arquivo", ImagensDeTeste.jpeg(2000, 100), MediaType.IMAGE_JPEG_VALUE),
                "A imagem pode ter no máximo 1920 px no maior lado.");
        byte[] acimaDoLimite = new byte[2 * 1024 * 1024 + 1];
        MvcResult grande = api.multipart(usuario, "/api/aparencia/fundo", "arquivo", acimaDoLimite, MediaType.IMAGE_JPEG_VALUE);
        assertThat(grande.getResponse().getStatus()).isEqualTo(413);
        assertThat(grande.getResponse().getContentAsString(StandardCharsets.UTF_8)).contains("A imagem pode ter no máximo 2 MB.");
        MvcResult semParte = mockMvc.perform(multipart("/api/aparencia/fundo").header(HttpHeaders.AUTHORIZATION, bearer(usuario))).andReturn();
        assertThat(semParte.getResponse().getStatus()).isEqualTo(400);
        assertThat(semParte.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .contains("\"campo\":\"arquivo\"", "Envie a imagem.");
    }

    private void assertCampoInvalido(UsuarioDeTeste usuario, String corpo, String campo) {
        assertThat(api.put(usuario, "/api/aparencia", corpo)).hasStatus(400)
                .bodyJson().extractingPath("campos[0].campo").isEqualTo(campo);
    }

    private void assertCampoDoArquivo(MvcResult resposta, String mensagem) throws Exception {
        assertThat(resposta.getResponse().getStatus()).isEqualTo(400);
        assertThat(resposta.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .contains("\"campo\":\"arquivo\"", mensagem);
    }

    private String chave(MvcResult resposta) throws Exception {
        return JsonPath.read(resposta.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.imagem.chave");
    }

    private String corpo(String tema, String destaque, String fonte, String cantos, String fundo, int veu) {
        return "{\"tema\":\"" + tema + "\",\"destaque\":\"" + destaque + "\",\"fonte\":\"" + fonte
                + "\",\"cantos\":\"" + cantos + "\",\"fundo\":\"" + fundo + "\",\"veu\":" + veu + "}";
    }
}
