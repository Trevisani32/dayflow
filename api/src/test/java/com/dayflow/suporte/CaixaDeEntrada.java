package com.dayflow.suporte;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.io.IOException;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.awaitility.Awaitility;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

public class CaixaDeEntrada {
    private static final Pattern TOKEN = Pattern.compile("#token=([A-Za-z0-9_-]{43})");
    private final HttpClient http = HttpClient.newHttpClient();
    private final ContainerMailpit mailpit;
    private final JsonMapper json;
    private final ThreadPoolTaskExecutor executor;

    public CaixaDeEntrada(ContainerMailpit mailpit, JsonMapper json, ThreadPoolTaskExecutor executor) {
        this.mailpit = mailpit;
        this.json = json;
        this.executor = executor;
    }

    public void aguardarEnvios() {
        Awaitility.await().atMost(Duration.ofSeconds(15)).pollInterval(Duration.ofMillis(50))
                .until(() -> executor.getActiveCount() == 0 && executor.getThreadPoolExecutor().getQueue().isEmpty());
    }

    public List<EmailRecebido> mensagensPara(String email, String assunto) {
        return mensagensPara(email).stream().filter(m -> m.assunto().equals(assunto)).toList();
    }

    public List<EmailRecebido> mensagensPara(String email) {
        aguardarEnvios();
        JsonNode busca = get("/api/v1/search?query=" + URLEncoder.encode("to:\"" + email + "\"", UTF_8));
        List<EmailRecebido> emails = new ArrayList<>();
        for (JsonNode resumo : busca.get("messages")) {
            boolean paraEsteEndereco = false;
            for (JsonNode destinatario : resumo.get("To")) {
                paraEsteEndereco |= destinatario.get("Address").asString().equalsIgnoreCase(email);
            }
            if (paraEsteEndereco) {
                JsonNode mensagem = get("/api/v1/message/" + resumo.get("ID").asString());
                emails.add(new EmailRecebido(mensagem.get("Subject").asString(),
                        mensagem.get("From").get("Name").asString(), mensagem.get("From").get("Address").asString(),
                        mensagem.get("Text").asString(), mensagem.get("HTML").asString()));
            }
        }
        return emails;
    }

    public static String token(EmailRecebido email) {
        Matcher encontrado = TOKEN.matcher(email.texto());
        if (!encontrado.find()) throw new AssertionError("O e-mail \"" + email.assunto() + "\" não tem link com token");
        return encontrado.group(1);
    }

    private JsonNode get(String caminho) {
        try {
            HttpResponse<String> resposta = http.send(HttpRequest.newBuilder(URI.create(mailpit.urlDaApi() + caminho))
                    .GET().build(), HttpResponse.BodyHandlers.ofString(UTF_8));
            if (resposta.statusCode() != 200) {
                throw new IllegalStateException("Mailpit respondeu " + resposta.statusCode() + " em " + caminho);
            }
            return json.readTree(resposta.body());
        } catch (IOException ex) {
            throw new IllegalStateException("Não foi possível ler o Mailpit", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Leitura do Mailpit interrompida", ex);
        }
    }

    public record EmailRecebido(String assunto, String nomeDoRemetente, String remetente, String texto,
                                String html) { }
}
