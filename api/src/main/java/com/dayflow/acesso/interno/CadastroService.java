package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import com.dayflow.acesso.UsuarioCriado;
import com.dayflow.acesso.interno.dto.EmailDoLinkResponse;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CadastroService {
    private final UsuarioRepository usuarios;
    private final TokenEmailRepository tokens;
    private final TokenRenovacaoRepository renovacoes;
    private final TokensDeEmail links;
    private final LimitesDaConta limites;
    private final PasswordEncoder senhas;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;

    public CadastroService(UsuarioRepository usuarios, TokenEmailRepository tokens, TokenRenovacaoRepository renovacoes,
                           TokensDeEmail links, LimitesDaConta limites, PasswordEncoder senhas,
                           ApplicationEventPublisher eventos, Clock clock) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.renovacoes = renovacoes;
        this.links = links;
        this.limites = limites;
        this.senhas = senhas;
        this.eventos = eventos;
        this.clock = clock;
    }

    @Transactional
    public void cadastrar(String nome, String email, String senha, String ip) {
        String normalizado = UsuarioService.normalizarEmail(email);
        limites.cadastrar(ip, normalizado);
        RegraDeSenha.validar("senha", senha);
        String hash = senhas.encode(senha);
        usuarios.travarEmail(normalizado);
        Optional<Usuario> existente = usuarios.findByEmail(normalizado);
        if (existente.isPresent()) {
            if (existente.get().emailConfirmado()) {
                eventos.publishEvent(new TentativaDeCadastroComEmailExistente(UUID.randomUUID(), existente.get().getId()));
            } else {
                existente.get().atualizarCadastroPendente(nome, hash, Instant.now(clock));
                links.criar(existente.get().getId(), FinalidadeToken.CONFIRMACAO);
            }
            return;
        }
        Instant agora = Instant.now(clock);
        Usuario usuario = usuarios.save(new Usuario(nome, normalizado, hash, agora));
        eventos.publishEvent(new UsuarioCriado(usuario.getId()));
        links.criar(usuario.getId(), FinalidadeToken.CONFIRMACAO);
    }

    @Transactional
    public EmailDoLinkResponse confirmarEmail(String valor) {
        Instant agora = Instant.now(clock);
        String hash = Tokens.hash(valor);
        Usuario usuario = usuarios.buscarComTravaPorId(tokens.usuarioDoToken(hash).orElseThrow(LinkInvalidoException::new))
                .orElseThrow(LinkInvalidoException::new);
        TokenEmail token = tokens.buscarComTravaPorHash(hash)
                .filter(encontrado -> encontrado.getFinalidade() == FinalidadeToken.CONFIRMACAO)
                .filter(encontrado -> encontrado.pendente(agora)).orElseThrow(LinkInvalidoException::new);
        usuario.confirmarEmail(agora);
        tokens.invalidarOutrosPendentes(usuario.getId(), FinalidadeToken.CONFIRMACAO, token.getId(), agora);
        token.usar(agora);
        return new EmailDoLinkResponse(usuario.getEmail());
    }

    @Transactional
    public void reenviarConfirmacao(String email, String ip) {
        String normalizado = UsuarioService.normalizarEmail(email);
        limites.reenviarConfirmacao(ip, normalizado);
        usuarios.findByEmail(normalizado).filter(usuario -> !usuario.emailConfirmado())
                .ifPresent(usuario -> links.criar(usuario.getId(), FinalidadeToken.CONFIRMACAO));
    }

    @Transactional
    public void esqueciASenha(String email, String ip) {
        String normalizado = UsuarioService.normalizarEmail(email);
        limites.esqueciASenha(ip, normalizado);
        usuarios.findByEmail(normalizado).ifPresent(usuario -> links.criar(usuario.getId(), FinalidadeToken.REDEFINICAO));
    }

    @Transactional(readOnly = true)
    public EmailDoLinkResponse conferirRedefinicao(String valor, String ip) {
        limites.redefinirSenha(ip);
        TokenEmail token = tokens.findByTokenHash(Tokens.hash(valor))
                .filter(encontrado -> encontrado.getFinalidade() == FinalidadeToken.REDEFINICAO)
                .filter(encontrado -> encontrado.pendente(Instant.now(clock))).orElseThrow(LinkInvalidoException::new);
        return usuarios.findById(token.getUsuarioId()).map(usuario -> new EmailDoLinkResponse(usuario.getEmail()))
                .orElseThrow(LinkInvalidoException::new);
    }

    @Transactional
    public void redefinirSenha(String valor, String novaSenha, String ip) {
        limites.redefinirSenha(ip);
        Instant agora = Instant.now(clock);
        String hash = Tokens.hash(valor);
        Usuario usuario = usuarios.buscarComTravaPorId(tokens.usuarioDoToken(hash).orElseThrow(LinkInvalidoException::new))
                .orElseThrow(LinkInvalidoException::new);
        TokenEmail token = tokens.buscarComTravaPorHash(hash)
                .filter(encontrado -> encontrado.getFinalidade() == FinalidadeToken.REDEFINICAO)
                .filter(encontrado -> encontrado.pendente(agora)).orElseThrow(LinkInvalidoException::new);
        RegraDeSenha.validar("novaSenha", novaSenha);
        usuario.trocarSenha(senhas.encode(novaSenha), agora);
        usuario.confirmarEmail(agora);
        tokens.invalidarOutrosPendentes(usuario.getId(), FinalidadeToken.REDEFINICAO, token.getId(), agora);
        tokens.invalidarPendentes(usuario.getId(), FinalidadeToken.CONFIRMACAO, agora);
        token.usar(agora);
        renovacoes.revogarTodosDoUsuario(usuario.getId(), agora);
    }
}
