package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;

import com.dayflow.compartilhado.email.EnvioDeEmail;
import com.dayflow.compartilhado.email.MensagemDeEmail;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
public class EnvioDeLinksPorEmail {
    private static final Logger LOGGER = LoggerFactory.getLogger(EnvioDeLinksPorEmail.class);
    private final TokenEmailRepository tokens; private final UsuarioRepository usuarios; private final ModelosDeEmail modelos; private final EnvioDeEmail envio; private final Clock clock;
    public EnvioDeLinksPorEmail(TokenEmailRepository tokens, UsuarioRepository usuarios, ModelosDeEmail modelos, EnvioDeEmail envio, Clock clock) { this.tokens = tokens; this.usuarios = usuarios; this.modelos = modelos; this.envio = envio; this.clock = clock; }
    @ApplicationModuleListener
    public void enviar(LinkPorEmailSolicitado evento) {
        Instant agora = Instant.now(clock);
        Optional<TokenEmail> token = tokens.buscarComTravaPorId(evento.tokenId()).filter(t -> t.pendente(agora));
        Optional<Usuario> usuario = token.flatMap(t -> usuarios.findById(t.getUsuarioId()));
        if (token.isEmpty() || usuario.isEmpty()) { LOGGER.info("Link por e-mail {} não enviado: o link não está mais pendente", evento.tokenId()); return; }
        String valor = Tokens.novoValor(); token.get().definirHash(Tokens.hash(valor)); envio.enviar(mensagem(token.get(), usuario.get(), valor));
    }
    private MensagemDeEmail mensagem(TokenEmail token, Usuario usuario, String valor) {
        return switch (token.getFinalidade()) { case CONFIRMACAO -> modelos.confirmacaoDeCadastro(usuario.getEmail(), usuario.getNome(), valor); case REDEFINICAO -> modelos.redefinicaoDeSenha(usuario.getEmail(), usuario.getNome(), valor); };
    }
}
