package com.dayflow.avisos.interno;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class AvisosIT extends IntegracaoBase {

    @Test
    void criaSemValidadeNormalizaTextoEGravaChave() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        MvcTestResult resposta = criar(usuario, pessoal(usuario), "  Reunião\u00a0  de\n manhã  ", "AMARELO", false, null);
        long id = api.idCriado(resposta);

        assertThat(resposta.getResponse().getHeader("Location")).endsWith("/api/avisos/" + id);
        assertThat(resposta).bodyJson().extractingPath("texto").isEqualTo("Reunião de manhã");
        assertThat(resposta).bodyJson().extractingPath("validade").isNull();
        assertThat(jdbc.queryForMap("select texto_busca from avisos where id = ?", id))
                .containsEntry("texto_busca", "reuniao de manha");
    }

    @Test
    void quadroTrazVigentesComFixadosPrimeiroEPorCriacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        criar(usuario, espaco, "primeiro", "AZUL", false, null);
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "fixado", "VERDE", true, null);
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "ultimo", "ROSA", false, null);
        criar(usuario, espaco, "vencido", "AMARELO", false, hoje());
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(textos(quadro(usuario, espaco))).containsExactly("fixado", "ultimo", "primeiro");
    }

    @Test
    void quadroDesempataPorIdDecrescente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        Instant agora = relogio.instant();
        jdbc.update("insert into avisos (espaco_id, criado_por, texto, texto_busca, cor, fixado, criado_em, atualizado_em) values (?, ?, 'a', 'a', 'AZUL', false, ?, ?)",
                espaco, usuario.id(), Timestamp.from(agora), Timestamp.from(agora));
        jdbc.update("insert into avisos (espaco_id, criado_por, texto, texto_busca, cor, fixado, criado_em, atualizado_em) values (?, ?, 'b', 'b', 'AZUL', false, ?, ?)",
                espaco, usuario.id(), Timestamp.from(agora), Timestamp.from(agora));

        assertThat(textos(quadro(usuario, espaco))).containsExactly("b", "a");
    }

    @Test
    void quadroOrdenaPorCriacaoENaoPorId() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        Instant agora = relogio.instant();
        jdbc.update("insert into avisos (espaco_id, criado_por, texto, texto_busca, cor, fixado, criado_em, atualizado_em) values (?, ?, 'mais novo', 'mais novo', 'AZUL', false, ?, ?)",
                espaco, usuario.id(), Timestamp.from(agora), Timestamp.from(agora));
        jdbc.update("insert into avisos (espaco_id, criado_por, texto, texto_busca, cor, fixado, criado_em, atualizado_em) values (?, ?, 'mais velho', 'mais velho', 'AZUL', false, ?, ?)",
                espaco, usuario.id(), Timestamp.from(agora.minus(Duration.ofHours(1))), Timestamp.from(agora.minus(Duration.ofHours(1))));

        assertThat(textos(quadro(usuario, espaco))).containsExactly("mais novo", "mais velho");
    }

    @Test
    void validadeDeHojeApareceAteODiaSeguinteEConsultaIndividualPermanece() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "até hoje", "AMARELO", false, hoje()));

        assertThat(textos(quadro(usuario, espaco))).contains("até hoje");
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(textos(quadro(usuario, espaco))).doesNotContain("até hoje");
        assertThat(api.get(usuario, "/api/avisos/{id}", id)).hasStatus(200);
    }

    @Test
    void criarComValidadeDeOntemInformaCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        ApiDeTeste.assertCampo(criar(usuario, pessoal(usuario), "atrasado", "AMARELO", false, hoje().minusDays(1)),
                "validade", "Escolha hoje ou uma data futura.");
    }

    @Test
    void validadeForaDoIntervaloInformaCampo() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(criar(usuario, espaco, "antes", "AMARELO", false, LocalDate.of(1999, 12, 31)),
                "validade", "Escolha uma data entre 2000 e 2100.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "depois", "AMARELO", false, LocalDate.of(2101, 1, 1)),
                "validade", "Escolha uma data entre 2000 e 2100.");
    }

    @Test
    void validadeNoLimiteSuperiorEAceita() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();

        assertThat(criar(usuario, pessoal(usuario), "longe", "AZUL", false, LocalDate.of(2100, 12, 31))).hasStatus(201);
    }

    @Test
    void editarVencidoMantendoValidadeAceitaETrocaParaOutraPassadaRejeita() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        LocalDate validade = hoje();
        long id = id(criar(usuario, espaco, "antes", "AMARELO", false, validade));
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(editar(usuario, id, espaco, "depois", "AMARELO", false, validade)).hasStatus(200)
                .bodyJson().extractingPath("texto").isEqualTo("depois");
        ApiDeTeste.assertCampo(editar(usuario, id, espaco, "depois", "AMARELO", false, validade.minusDays(1)),
                "validade", "Escolha hoje ou uma data futura.");
    }

    @Test
    void editarVencidoSemValidadeODevolveAoQuadro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "renovar", "AMARELO", false, hoje()));
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);

        assertThat(editar(usuario, id, espaco, "renovar", "AMARELO", false, null)).hasStatus(200);
        assertThat(textos(quadro(usuario, espaco))).containsExactly("renovar");
    }

    @Test
    void validaTextoVazioELimites() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(criar(usuario, espaco, "", "AMARELO", false, null), "texto", "Escreva o recado.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "   ", "AMARELO", false, null), "texto", "Escreva o recado.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "\u00a0", "AMARELO", false, null), "texto", "Escreva o recado.");
        ApiDeTeste.assertCampo(criar(usuario, espaco, "x".repeat(161), "AMARELO", false, null), "texto", "Use no máximo 160 caracteres.");
        assertThat(criar(usuario, espaco, "x".repeat(160), "AMARELO", false, null)).hasStatus(201);
    }

    @Test
    void validaCorEFixadoObrigatorios() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);

        ApiDeTeste.assertCampo(api.post(usuario, "/api/avisos", "{\"espacoId\":" + espaco + ",\"texto\":\"x\",\"fixado\":false}"),
                "cor", "Escolha uma cor.");
        assertThat(api.post(usuario, "/api/avisos", "{\"espacoId\":" + espaco + ",\"texto\":\"x\",\"cor\":\"ROXO\",\"fixado\":false}"))
                .hasStatus(400).bodyJson().extractingPath("detail").isEqualTo("A requisição não pôde ser processada.");
        ApiDeTeste.assertCampo(api.post(usuario, "/api/avisos", "{\"espacoId\":" + espaco + ",\"texto\":\"x\",\"cor\":\"AZUL\"}"),
                "fixado", "Diga se o aviso fica fixado.");
        long id = id(criar(usuario, espaco, "fixar", "AZUL", false, null));
        ApiDeTeste.assertCampo(api.put(usuario, "/api/avisos/{id}/fixado", "{}", id), "fixado", "Diga se o aviso fica fixado.");
    }

    @Test
    void fixarEDesafixarAtualizamEReordenamQuadro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeiro = id(criar(usuario, espaco, "primeiro", "AZUL", false, null));
        relogio.avancar(Duration.ofMinutes(1));
        long segundo = id(criar(usuario, espaco, "segundo", "AZUL", false, null));
        Instant antes = Instant.parse(api.json(api.get(usuario, "/api/avisos/{id}", primeiro)).get("atualizadoEm").asString());
        relogio.avancar(Duration.ofMinutes(1));

        assertThat(api.put(usuario, "/api/avisos/{id}/fixado", "{\"fixado\":true}", primeiro)).hasStatus(200)
                .bodyJson().extractingPath("fixado").isEqualTo(true);
        assertThat(Instant.parse(api.json(api.get(usuario, "/api/avisos/{id}", primeiro)).get("atualizadoEm").asString())).isAfter(antes);
        assertThat(textos(quadro(usuario, espaco))).containsExactly("primeiro", "segundo");
        Instant depoisDeFixar = Instant.parse(api.json(api.get(usuario, "/api/avisos/{id}", primeiro)).get("atualizadoEm").asString());
        relogio.avancar(Duration.ofMinutes(1));
        MvcTestResult desafixado = api.put(usuario, "/api/avisos/{id}/fixado", "{\"fixado\":false}", primeiro);
        assertThat(desafixado).hasStatus(200).bodyJson().extractingPath("fixado").isEqualTo(false);
        assertThat(Instant.parse(api.json(desafixado).get("atualizadoEm").asString())).isAfter(depoisDeFixar);
        assertThat(textos(quadro(usuario, espaco))).containsExactly("segundo", "primeiro");
    }

    @Test
    void editarMantemCriacaoEPosicaoDoQuadro() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long primeiro = id(criar(usuario, espaco, "primeiro", "AZUL", false, null));
        String criadoEm = api.json(api.get(usuario, "/api/avisos/{id}", primeiro)).get("criadoEm").asString();
        relogio.avancar(Duration.ofMinutes(1));
        criar(usuario, espaco, "segundo", "AZUL", false, null);
        relogio.avancar(Duration.ofMinutes(1));

        MvcTestResult resposta = editar(usuario, primeiro, espaco, "editado", "VERDE", false, null);
        assertThat(resposta).hasStatus(200);
        assertThat(api.json(resposta).get("criadoEm").asString()).isEqualTo(criadoEm);
        assertThat(api.json(api.get(usuario, "/api/avisos/{id}", primeiro)).get("criadoEm").asString()).isEqualTo(criadoEm);
        assertThat(textos(quadro(usuario, espaco))).containsExactly("segundo", "editado");
    }

    @Test
    void excluirRemoveAviso() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long id = id(criar(usuario, pessoal(usuario), "apagar", "AMARELO", false, null));

        assertThat(api.delete(usuario, "/api/avisos/{id}", id)).hasStatus(204);
        assertThat(api.get(usuario, "/api/avisos/{id}", id)).hasStatus(404)
                .bodyJson().extractingPath("detail").isEqualTo("Aviso não encontrado.");
    }

    @Test
    void limiteContaSomenteVigentesAoCriar() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirAvisos(espaco, usuario.id(), 199, null);
        assertThat(criar(usuario, espaco, "duzentos", "AMARELO", false, null)).hasStatus(201);
        assertThat(criar(usuario, espaco, "duzentos e um", "AMARELO", false, null)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_AVISOS");

        UsuarioDeTeste outro = usuariosDeTeste.criar();
        long outroEspaco = pessoal(outro);
        inserirAvisos(outroEspaco, outro.id(), 200, hoje().minusDays(1));
        assertThat(criar(outro, outroEspaco, "vigente", "AMARELO", false, null)).hasStatus(201);
    }

    @Test
    void limiteContaAvisoQueVenceHoje() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        inserirAvisos(espaco, usuario.id(), 200, hoje());

        assertThat(criar(usuario, espaco, "extra", "AMARELO", false, null)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_AVISOS");
    }

    @Test
    void limiteAoEditarConsideraTrocaDoEspacoEReativacao() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        inserirAvisos(pessoal, usuario.id(), 200, null);
        long noTrabalho = id(criar(usuario, trabalho, "mover", "AZUL", false, null));
        assertThat(editar(usuario, noTrabalho, pessoal, "mover", "AZUL", false, null)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_AVISOS");

        UsuarioDeTeste outro = usuariosDeTeste.criar();
        long espaco = pessoal(outro);
        long proprio = id(criar(outro, espaco, "proprio", "AZUL", false, null));
        inserirAvisos(espaco, outro.id(), 199, null);
        assertThat(editar(outro, proprio, espaco, "proprio editado", "AZUL", false, null)).hasStatus(200);

        UsuarioDeTeste terceiro = usuariosDeTeste.criar();
        long espacoTerceiro = pessoal(terceiro);
        long vencido = id(criar(terceiro, espacoTerceiro, "vencido", "AZUL", false, hoje()));
        relogio.avancar(Duration.ofDays(1));
        terceiro = usuariosDeTeste.renovarToken(terceiro);
        inserirAvisos(espacoTerceiro, terceiro.id(), 200, null);
        assertThat(editar(terceiro, vencido, espacoTerceiro, "vencido", "AZUL", false, null)).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_AVISOS");
    }

    @Test
    void renovarVencidoParaHojeEmEspacoCheioDaLimite() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "vencido", "AMARELO", false, hoje()));
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);
        inserirAvisos(espaco, usuario.id(), 200, null);

        assertThat(editar(usuario, id, espaco, "vencido", "AMARELO", false, hoje())).hasStatus(422)
                .bodyJson().extractingPath("codigo").isEqualTo("LIMITE_DE_AVISOS");
    }

    @Test
    void corrigirTextoDeVencidoEmEspacoCheioEAceito() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        LocalDate validade = hoje();
        long id = id(criar(usuario, espaco, "vencido", "AMARELO", false, validade));
        relogio.avancar(Duration.ofDays(1));
        usuario = usuariosDeTeste.renovarToken(usuario);
        inserirAvisos(espaco, usuario.id(), 200, null);

        assertThat(editar(usuario, id, espaco, "vencido corrigido", "AMARELO", false, validade)).hasStatus(200);
    }

    @Test
    void listagemExigeEspacosEAceitaMaisDeUm() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        long trabalho = trabalho(usuario);
        criar(usuario, pessoal, "pessoal", "AMARELO", false, null);
        criar(usuario, trabalho, "trabalho", "AMARELO", false, null);

        ApiDeTeste.assertCampo(api.get(usuario, "/api/avisos"), "espacos", "Escolha ao menos um espaço.");
        ApiDeTeste.assertCampo(api.get(usuario, "/api/avisos?espacos="), "espacos", "Escolha ao menos um espaço.");
        assertThat(textos(api.get(usuario, "/api/avisos?espacos={a}&espacos={b}", pessoal, trabalho)))
                .containsExactlyInAnyOrder("pessoal", "trabalho");
    }

    @Test
    void listagemTrazSomenteEspacosSolicitados() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long pessoal = pessoal(usuario);
        criar(usuario, pessoal, "do pessoal", "AMARELO", false, null);
        criar(usuario, trabalho(usuario), "do trabalho", "AMARELO", false, null);

        assertThat(textos(quadro(usuario, pessoal))).containsExactly("do pessoal");
    }

    @Test
    void validadeSegueODiaDeSaoPauloAsVinteEDuasEMeia() {
        ZonedDateTime agora = ZonedDateTime.now(relogio);
        ZonedDateTime alvo = agora.toLocalDate().plusDays(1).atTime(22, 30).atZone(relogio.getZone());
        relogio.avancar(Duration.between(agora, alvo));
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "vale hoje", "AZUL", false, hoje()));

        assertThat(api.json(quadro(usuario, espaco)).findValue("id").asLong()).isEqualTo(id);
    }

    @Test
    void editarComValidadeNulaApagaValidadeExistente() {
        UsuarioDeTeste usuario = usuariosDeTeste.criar();
        long espaco = pessoal(usuario);
        long id = id(criar(usuario, espaco, "com validade", "AMARELO", false, hoje().plusDays(2)));

        assertThat(editar(usuario, id, espaco, "sem validade", "AMARELO", false, null)).hasStatus(200)
                .bodyJson().extractingPath("validade").isNull();
        assertThat(jdbc.queryForObject("select validade from avisos where id = ?", LocalDate.class, id)).isNull();
    }

    private MvcTestResult criar(UsuarioDeTeste usuario, long espaco, String texto, String cor, boolean fixado, LocalDate validade) {
        return api.post(usuario, "/api/avisos", corpo(espaco, texto, cor, fixado, validade));
    }
    private MvcTestResult editar(UsuarioDeTeste usuario, long id, long espaco, String texto, String cor, boolean fixado, LocalDate validade) {
        return api.put(usuario, "/api/avisos/{id}", corpo(espaco, texto, cor, fixado, validade), id);
    }
    private String corpo(long espaco, String texto, String cor, boolean fixado, LocalDate validade) {
        return "{\"espacoId\":" + espaco + ",\"texto\":\"" + json(texto) + "\",\"cor\":\"" + cor
                + "\",\"fixado\":" + fixado + ",\"validade\":" + (validade == null ? "null" : "\"" + validade + "\"") + "}";
    }
    private String json(String texto) { return texto.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n"); }
    private void inserirAvisos(long espaco, long usuario, int quantidade, LocalDate validade) {
        jdbc.batchUpdate("insert into avisos (espaco_id, criado_por, texto, texto_busca, cor, fixado, validade, criado_em, atualizado_em) values (?, ?, ?, ?, 'AMARELO', false, ?, now(), now())",
                java.util.stream.IntStream.range(0, quantidade).mapToObj(indice -> new Object[]{espaco, usuario, "aviso " + indice,
                        "aviso " + indice, validade == null ? null : Date.valueOf(validade)}).toList());
    }
    private MvcTestResult quadro(UsuarioDeTeste usuario, long espaco) { return api.get(usuario, "/api/avisos?espacos={espaco}", espaco); }
    private long pessoal(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste usuario) { return api.json(api.get(usuario, "/api/espacos")).get(1).get("id").asLong(); }
    private LocalDate hoje() { return LocalDate.now(relogio); }
    private long id(MvcTestResult resposta) { return api.idCriado(resposta); }
    private List<String> textos(MvcTestResult resposta) {
        List<String> textos = new ArrayList<>();
        for (JsonNode aviso : api.json(resposta)) textos.add(aviso.get("texto").asString());
        return textos;
    }
}
