package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import com.dayflow.acesso.interno.dto.SessaoResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AutenticacaoService {

    private static final Logger LOGGER = LoggerFactory.getLogger(AutenticacaoService.class);
    private final UsuarioRepository usuarios;
    private final TokenRenovacaoRepository tokens;
    private final PasswordEncoder senhas;
    private final TokenAcessoService tokenAcesso;
    private final Clock clock;
    private final PropriedadesAcesso propriedades;
    private final LimitesDaConta limites;
    private final String hashFicticio;

    public AutenticacaoService(UsuarioRepository usuarios, TokenRenovacaoRepository tokens, PasswordEncoder senhas,
                               TokenAcessoService tokenAcesso, Clock clock, PropriedadesAcesso propriedades,
                               LimitesDaConta limites) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.senhas = senhas;
        this.tokenAcesso = tokenAcesso;
        this.clock = clock;
        this.propriedades = propriedades;
        this.limites = limites;
        this.hashFicticio = senhas.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public ResultadoAutenticacao entrar(String email, String senha, String ip) {
        String normalizado = UsuarioService.normalizarEmail(email);
        limites.entrar(ip, normalizado);
        Optional<Usuario> usuario = usuarios.findByEmail(normalizado);
        if (usuario.isEmpty() || !senhas.matches(senha, usuario.get().getSenhaHash())) {
            if (usuario.isEmpty()) {
                senhas.matches(senha, hashFicticio);
            }
            throw new CredenciaisInvalidasException();
        }
        limites.devolverEntrar(ip, normalizado);
        if (!usuario.get().emailConfirmado()) {
            throw new EmailNaoConfirmadoException();
        }
        return criarSessao(usuario.get());
    }

    @Transactional(noRollbackFor = SessaoInvalidaException.class)
    public ResultadoAutenticacao renovar(String valor) {
        if (valor == null || valor.isBlank()) {
            throw new SessaoInvalidaException();
        }
        TokenRenovacao token = tokens.buscarComTravaPorHash(hash(valor)).orElseThrow(SessaoInvalidaException::new);
        Instant agora = Instant.now(clock);
        if (token.getSubstituidoPor() != null) {
            tokens.revogarTodosDoUsuario(token.getUsuarioId(), agora);
            LOGGER.warn("Reuso de token de renovação detectado; sessões do usuário {} revogadas", token.getUsuarioId());
            throw new SessaoInvalidaException();
        }
        if (token.getRevogadoEm() != null || !token.getExpiraEm().isAfter(agora)) {
            throw new SessaoInvalidaException();
        }
        Usuario usuario = usuarios.findById(token.getUsuarioId()).orElseThrow(SessaoInvalidaException::new);
        String novoValor = Tokens.novoValor();
        Instant fim = agora.plus(propriedades.renovacao().validade());
        TokenRenovacao novo = tokens.save(new TokenRenovacao(usuario.getId(), hash(novoValor), fim, agora));
        token.rotacionar(agora, novo.getId());
        return resultado(usuario, novoValor, agora, fim);
    }

    @Transactional
    public void sair(String valor) {
        if (valor != null && !valor.isBlank()) {
            tokens.findByTokenHash(hash(valor)).filter(token -> token.getRevogadoEm() == null)
                    .ifPresent(token -> token.revogar(Instant.now(clock)));
        }
    }

    @Transactional
    public ResultadoAutenticacao criarSessao(Usuario usuario) {
        Instant agora = Instant.now(clock);
        String renovacao = Tokens.novoValor();
        Instant fim = agora.plus(propriedades.renovacao().validade());
        tokens.save(new TokenRenovacao(usuario.getId(), hash(renovacao), fim, agora));
        return resultado(usuario, renovacao, agora, fim);
    }

    private ResultadoAutenticacao resultado(Usuario usuario, String renovacao, Instant agora, Instant fim) {
        TokenAcessoEmitido acesso = tokenAcesso.emitir(usuario.getId());
        SessaoResponse sessao = new SessaoResponse(acesso.valor(), acesso.expiraEm(), UsuarioService.resposta(usuario));
        return new ResultadoAutenticacao(sessao, renovacao, Duration.between(agora, fim));
    }

    static String hash(String valor) { return Tokens.hash(valor); }
}
