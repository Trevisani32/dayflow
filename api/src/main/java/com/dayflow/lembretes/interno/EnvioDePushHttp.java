package com.dayflow.lembretes.interno;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import com.zerodeplibs.webpush.PushSubscription;
import com.zerodeplibs.webpush.httpclient.StandardHttpClientRequestPreparer;
import com.zerodeplibs.webpush.jwt.MalformedURLRuntimeException;
import com.zerodeplibs.webpush.key.InvalidECPublicKeyException;
import com.zerodeplibs.webpush.key.MalformedUncompressedBytesException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
class EnvioDePushHttp implements EnvioDePush {
    private static final Logger LOG = LoggerFactory.getLogger(EnvioDePushHttp.class);
    private final ChavesVapid chaves;
    private final PropriedadesDosLembretes propriedades;
    private final HttpClient cliente = HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(10)).build();

    EnvioDePushHttp(ChavesVapid chaves, PropriedadesDosLembretes propriedades) {
        this.chaves = chaves;
        this.propriedades = propriedades;
    }

    @Override
    public CompletableFuture<ResultadoDoEnvio> enviar(Aparelho destino, Notificacao notificacao, Instant agora) {
        String host = host(destino.endpoint());
        try {
            PushSubscription inscricao = new PushSubscription();
            inscricao.setEndpoint(destino.endpoint());
            PushSubscription.Keys chavesDaInscricao = new PushSubscription.Keys();
            chavesDaInscricao.setP256dh(destino.p256dh());
            chavesDaInscricao.setAuth(destino.auth());
            inscricao.setKeys(chavesDaInscricao);
            var preparador = StandardHttpClientRequestPreparer.getBuilder().pushSubscription(inscricao)
                    .vapidJWTExpirationTime(agora.plus(java.time.Duration.ofHours(12))).vapidJWTSubject(propriedades.contato())
                    .pushMessage(notificacao.json()).ttl(notificacao.ttlSegundos(), TimeUnit.SECONDS);
            if (notificacao.urgente()) preparador.urgencyHigh(); else preparador.urgencyNormal();
            var pedido = preparador.build(chaves.par().orElseThrow()).toRequestBuilder().timeout(propriedades.tempoDoPedido()).build();
            return cliente.sendAsync(pedido, java.net.http.HttpResponse.BodyHandlers.discarding())
                    .thenApply(resposta -> {
                        ResultadoDoEnvio resultado = ResultadoDoEnvio.doStatus(resposta.statusCode());
                        if (resultado == ResultadoDoEnvio.RECUSADO) LOG.error("Push recusado, status {} para {}", resposta.statusCode(), host);
                        else if (resultado == ResultadoDoEnvio.TEMPORARIO) LOG.warn("Push temporário, status {} para {}", resposta.statusCode(), host);
                        return resultado;
                    })
                    .exceptionally(erro -> {
                        LOG.warn("Falha temporária ao enviar push para {}: {}", host, erro.getClass().getSimpleName());
                        return ResultadoDoEnvio.TEMPORARIO;
                    });
        } catch (RuntimeException erro) {
            ResultadoDoEnvio resultado = classificar(erro);
            if (resultado == ResultadoDoEnvio.INVALIDO || resultado == ResultadoDoEnvio.ERRO) {
                LOG.error("Falha ao montar push para {}: {}", host, erro.getClass().getSimpleName());
            }
            return CompletableFuture.completedFuture(resultado);
        }
    }

    static ResultadoDoEnvio classificar(RuntimeException erro) {
        if (erro instanceof InvalidECPublicKeyException || erro instanceof MalformedUncompressedBytesException
                || erro instanceof MalformedURLRuntimeException) return ResultadoDoEnvio.INVALIDO;
        return ResultadoDoEnvio.ERRO;
    }

    private static String host(String endpoint) {
        try { return URI.create(endpoint).getHost(); } catch (IllegalArgumentException erro) { return "desconhecido"; }
    }
}
