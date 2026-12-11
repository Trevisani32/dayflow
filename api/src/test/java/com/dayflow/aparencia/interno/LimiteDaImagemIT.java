package com.dayflow.aparencia.interno;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import com.dayflow.compartilhado.limite.LimiteDeTentativasEmMemoria;
import com.dayflow.suporte.BancoDeTeste;
import com.dayflow.suporte.InfraestruturaDeTeste;
import com.dayflow.suporte.RelogioDeTeste;
import com.dayflow.suporte.UsuariosDeTeste;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/** Exercita o Tomcat real, pois o MockMvc não aplica o limite multipart. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(InfraestruturaDeTeste.class)
class LimiteDaImagemIT {

    private static final String FRONTEIRA = "----dayflow-teste";

    @LocalServerPort private int porta;
    @Autowired private UsuariosDeTeste usuariosDeTeste;
    @Autowired private BancoDeTeste bancoDeTeste;
    @Autowired private LimiteDeTentativasEmMemoria limites;
    @Autowired private RelogioDeTeste relogio;
    private final HttpClient cliente = HttpClient.newHttpClient();

    @BeforeEach
    void preparar() {
        bancoDeTeste.limparContas();
        limites.limpar();
        relogio.reiniciar();
    }

    @Test
    void arquivoAcimaDeDoisMbRecebe413ComAMensagem() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        HttpResponse<String> resposta = enviar(usuario, multipart(2 * 1024 * 1024 + 1));

        assertThat(resposta.statusCode()).isEqualTo(413);
        assertThat(resposta.body()).contains("\"detail\":\"A imagem pode ter no máximo 2 MB.\"");
    }

    @Test
    void arquivoNoLimiteChegaAValidacaoDeJpegENuncaVira500() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        HttpResponse<String> resposta = enviar(usuario, multipart(2 * 1024 * 1024));

        assertThat(resposta.statusCode()).isEqualTo(400);
        assertThat(resposta.body()).contains("\"campo\":\"arquivo\"", "A imagem precisa ser JPEG.");
        assertThat(resposta.statusCode()).isNotEqualTo(500);
    }

    @Test
    void pedidoQueNaoEMultipartRetornaCampoArquivoSemUsarODetail() throws Exception {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        HttpRequest pedido = HttpRequest.newBuilder(URI.create("http://localhost:" + porta + "/api/aparencia/fundo"))
                .header("Authorization", "Bearer " + usuario.tokenAcesso())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{}"))
                .build();

        HttpResponse<String> resposta = cliente.send(pedido, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

        assertThat(resposta.statusCode()).isEqualTo(400);
        assertThat(resposta.body()).contains("\"campo\":\"arquivo\"", "Envie a imagem.");
        assertThat(resposta.body()).doesNotContain("\"detail\":\"Envie a imagem.\"");
    }

    private HttpResponse<String> enviar(UsuarioDeTeste usuario, byte[] corpo) throws IOException, InterruptedException {
        HttpRequest pedido = HttpRequest.newBuilder(URI.create("http://localhost:" + porta + "/api/aparencia/fundo"))
                .header("Authorization", "Bearer " + usuario.tokenAcesso())
                .header("Content-Type", "multipart/form-data; boundary=" + FRONTEIRA)
                .POST(HttpRequest.BodyPublishers.ofByteArray(corpo))
                .build();
        return cliente.send(pedido, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private static byte[] multipart(int tamanho) throws IOException {
        ByteArrayOutputStream corpo = new ByteArrayOutputStream();
        corpo.writeBytes(("--" + FRONTEIRA + "\r\nContent-Disposition: form-data; name=\"arquivo\"; filename=\"grande.jpg\""
                + "\r\nContent-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        byte[] arquivo = new byte[tamanho];
        Arrays.fill(arquivo, (byte) 'x');
        corpo.writeBytes(arquivo);
        corpo.writeBytes(("\r\n--" + FRONTEIRA + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return corpo.toByteArray();
    }
}
