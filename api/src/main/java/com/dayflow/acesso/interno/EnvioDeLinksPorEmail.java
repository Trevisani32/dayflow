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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class EnvioDeLinksPorEmail {
    private static final Logger LOGGER = LoggerFactory.getLogger(EnvioDeLinksPorEmail.class);
    private final TokenEmailRepository tokens; private final UsuarioRepository usuarios; private final ModelosDeEmail modelos; private final EnvioDeEmail envio; private final Clock clock;
    private final TransactionTemplate gravacaoDoLink;
    public EnvioDeLinksPorEmail(TokenEmailRepository tokens, UsuarioRepository usuarios, ModelosDeEmail modelos, EnvioDeEmail envio, Clock clock,
                                PlatformTransactionManager transacoes) {
        this.tokens = tokens; this.usuarios = usuarios; this.modelos = modelos; this.envio = envio; this.clock = clock;
        this.gravacaoDoLink = new TransactionTemplate(transacoes);
        this.gravacaoDoLink.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }
    /**
     * O hash do link é gravado e confirmado no banco antes do envio: quem abre o e-mail na hora
     * já encontra o link válido. Se o envio falhar, a publicação fica pendente e o reenvio gera outro valor.
     */
    @ApplicationModuleListener
    public void enviar(LinkPorEmailSolicitado evento) {
        Optional<MensagemDeEmail> mensagem = gravacaoDoLink.execute(status -> gravarLink(evento.tokenId()));
        if (mensagem == null || mensagem.isEmpty()) { LOGGER.info("Link por e-mail {} não enviado: o link não está mais pendente", evento.tokenId()); return; }
        envio.enviar(mensagem.get());
    }
    private Optional<MensagemDeEmail> gravarLink(Long tokenId) {
        Instant agora = Instant.now(clock);
        Optional<TokenEmail> token = tokens.buscarComTravaPorId(tokenId).filter(t -> t.pendente(agora));
        Optional<Usuario> usuario = token.flatMap(t -> usuarios.findById(t.getUsuarioId()));
        if (token.isEmpty() || usuario.isEmpty()) return Optional.empty();
        String valor = Tokens.novoValor(); token.get().definirHash(Tokens.hash(valor));
        return Optional.of(mensagem(token.get(), usuario.get(), valor));
    }
    private MensagemDeEmail mensagem(TokenEmail token, Usuario usuario, String valor) {
        return switch (token.getFinalidade()) { case CONFIRMACAO -> modelos.confirmacaoDeCadastro(usuario.getEmail(), usuario.getNome(), valor); case REDEFINICAO -> modelos.redefinicaoDeSenha(usuario.getEmail(), usuario.getNome(), valor); };
    }
}
