package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Instant;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TokensDeEmail {
    private final TokenEmailRepository tokens;
    private final UsuarioRepository usuarios;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;

    public TokensDeEmail(TokenEmailRepository tokens, UsuarioRepository usuarios, ApplicationEventPublisher eventos, Clock clock) {
        this.tokens = tokens;
        this.usuarios = usuarios;
        this.eventos = eventos;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public TokenEmail criar(Long usuarioId, FinalidadeToken finalidade) {
        usuarios.buscarComTravaPorId(usuarioId);
        Instant agora = Instant.now(clock);
        tokens.invalidarPendentes(usuarioId, finalidade, agora);
        TokenEmail token = tokens.save(new TokenEmail(usuarioId, finalidade, agora));
        eventos.publishEvent(new LinkPorEmailSolicitado(token.getId()));
        return token;
    }
}
