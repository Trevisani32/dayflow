package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.time.LocalDate;

import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.NavegadorDeTeste;
import com.dayflow.suporte.ServicoDePushFalso;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {"app.lembretes.chave-publica=", "app.lembretes.chave-privada="})
class PushDesligadoIT extends IntegracaoBase {
    @Autowired private RodadaDosLembretes rodada;
    @Test void l1NaoExibeChaveQuandoPushEstaDesligado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.get(usuario, "/api/lembretes")).hasStatus(200).bodyJson().extractingPath("chavePublica").isNull();
    }

    @Test void l3RetornaPushDesligado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos", NavegadorDeTeste.inscricao("http://localhost:19401/push/1")))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PUSH_DESLIGADO");
    }

    @Test void l6RetornaPushDesligado() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        assertThat(api.post(usuario, "/api/lembretes/aparelhos/teste", "{\"endpoint\":\"http://localhost:19402/push/1\"}"))
                .hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PUSH_DESLIGADO");
    }

    @Test void rodadaDesligadaNaoEnviaNemReservaMesmoComAparelhoEEventoDevidos() {
        try (ServicoDePushFalso push = new ServicoDePushFalso()) {
            relogio.fixar(Instant.parse("2026-12-17T12:45:00Z"));
            UsuarioDeTeste usuario = usuariosDeTeste.criar();
            NavegadorDeTeste.Inscricao inscricao = NavegadorDeTeste.novaInscricao(push.endpoint("desligado"));
            long espaco = api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong();
            jdbc.update("insert into aparelhos_de_push (usuario_id,endpoint,p256dh,auth,chave_vapid,falhas_seguidas,criado_em,atualizado_em) values (?,?,?,?,?,0,?,?)",
                    usuario.id(), push.endpoint("desligado"), java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(inscricao.chavePublica()),
                    java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(inscricao.auth()), "antiga", java.sql.Timestamp.from(Instant.parse("2026-12-16T12:00:00Z")), java.sql.Timestamp.from(Instant.parse("2026-12-16T12:00:00Z")));
            jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,inicio,criado_em,atualizado_em) values (?,?,?,?,?,?,?,?)",
                    espaco, usuario.id(), "Devido", "devido", LocalDate.of(2026,12,17), java.time.LocalTime.of(10,0), java.sql.Timestamp.from(Instant.now(relogio)), java.sql.Timestamp.from(Instant.now(relogio)));
            rodada.executar();
            assertThat(push.pedidos()).isEmpty();
            assertThat(jdbc.queryForObject("select count(*) from lembretes_enviados", Integer.class)).isZero();
        }
    }
}
