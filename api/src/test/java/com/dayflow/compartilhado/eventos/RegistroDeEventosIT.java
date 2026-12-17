package com.dayflow.compartilhado.eventos;

import com.dayflow.acesso.interno.Tokens;
import com.dayflow.compartilhado.email.EnvioDeEmail;
import com.dayflow.suporte.CaixaDeEntrada;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

class RegistroDeEventosIT extends IntegracaoBase {

    @MockitoSpyBean
    private EnvioDeEmail envioDeEmail;

    @Autowired
    private FailedEventPublications falhas;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    @Qualifier("applicationTaskExecutor")
    private ThreadPoolTaskExecutor executor;

    @Test
    void falhaNoEnvioDeixaAPublicacaoPendenteEOReenvioEntrega() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        doThrow(new MailSendException("SMTP fora do ar (simulado)")).doCallRealMethod()
                .when(envioDeEmail).enviar(any());

        assertThat(mvc.post().uri("/api/auth/esqueci-a-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + usuario.email() + "\"}")).hasStatus(202);
        caixaDeEntrada.aguardarEnvios();

        Long tokenId = jdbc.queryForObject("select id from tokens_email where usuario_id = ?", Long.class,
                usuario.id());
        String evento = "{\"tokenId\":" + tokenId + "}";
        assertThat(jdbc.queryForObject("select status from event_publication where serialized_event = ?",
                String.class, evento)).isEqualTo("FAILED");
        String hashDoEnvioQueFalhou = jdbc.queryForObject("select token_hash from tokens_email where id = ?",
                String.class, tokenId);
        assertThat(hashDoEnvioQueFalhou).isNotNull();
        assertThat(caixaDeEntrada.mensagensPara(usuario.email())).isEmpty();

        falhas.resubmit(ResubmissionOptions.defaults());

        var emails = caixaDeEntrada.mensagensPara(usuario.email(), "Redefinir sua senha do DayFlow");
        assertThat(emails).hasSize(1);
        assertThat(jdbc.queryForObject("select count(*) from event_publication where serialized_event = ?",
                Integer.class, evento)).isZero();
        String hashDoReenvio = jdbc.queryForObject("select token_hash from tokens_email where id = ?", String.class, tokenId);
        assertThat(hashDoReenvio).isNotEqualTo(hashDoEnvioQueFalhou)
                .isEqualTo(Tokens.hash(CaixaDeEntrada.token(emails.getFirst())));
    }

    @Test
    void linkJaEstaGravadoNoBancoNaHoraDoEnvio() {
        String email = "envio-" + java.util.UUID.randomUUID() + "@teste.local";
        java.util.concurrent.atomic.AtomicReference<String> hashVistoNoEnvio = new java.util.concurrent.atomic.AtomicReference<>();
        java.util.concurrent.atomic.AtomicReference<String> valorEnviado = new java.util.concurrent.atomic.AtomicReference<>();
        org.mockito.Mockito.doAnswer(chamada -> {
            com.dayflow.compartilhado.email.MensagemDeEmail mensagem = chamada.getArgument(0);
            if (mensagem.para().equals(email)) {
                var achado = java.util.regex.Pattern.compile("#token=([A-Za-z0-9_-]{43})").matcher(mensagem.texto());
                assertThat(achado.find()).isTrue();
                valorEnviado.set(achado.group(1));
                // Outra conexão, fora da transação do envio: é o que a pessoa que clica no link enxerga.
                hashVistoNoEnvio.set(jdbc.queryForObject("""
                        select t.token_hash from tokens_email t join usuarios u on u.id = t.usuario_id where u.email = ?""",
                        String.class, email));
            }
            return chamada.callRealMethod();
        }).when(envioDeEmail).enviar(any());

        assertThat(mvc.post().uri("/api/auth/cadastrar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Ana\",\"email\":\"" + email + "\",\"senha\":\"senha-de-teste-123\"}")).hasStatus(202);
        caixaDeEntrada.aguardarEnvios();

        assertThat(valorEnviado.get()).isNotNull();
        assertThat(hashVistoNoEnvio.get()).isEqualTo(Tokens.hash(valorEnviado.get()));
    }

    @Test
    void executorDosEnviosTemDuasThreads() {
        assertThat(executor.getCorePoolSize()).isEqualTo(2);
    }
}
