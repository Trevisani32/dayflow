package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LimpezaDiaria {

    private static final Logger LOGGER = LoggerFactory.getLogger(LimpezaDiaria.class);
    private final UsuarioRepository usuarios;
    private final TokenEmailRepository links;
    private final TokenRenovacaoRepository tokens;
    private final Clock clock;

    public LimpezaDiaria(UsuarioRepository usuarios, TokenEmailRepository links, TokenRenovacaoRepository tokens, Clock clock) {
        this.usuarios = usuarios;
        this.links = links;
        this.tokens = tokens;
        this.clock = clock;
    }

    @Scheduled(cron = "0 0 3 * * *", zone = "America/Sao_Paulo")
    @Transactional
    public void executar() {
        Instant agora = Instant.now(clock);
        int cadastros = usuarios.apagarNaoConfirmadosCriadosAntesDe(agora.minus(Duration.ofDays(7)), agora);
        int linksApagados = links.apagarVencidos(agora);
        int sessoes = tokens.apagarVencidos(agora);
        LOGGER.info("Limpeza diária: {} cadastros não confirmados, {} links por e-mail e {} sessões vencidas apagados", cadastros, linksApagados, sessoes);
    }
}
