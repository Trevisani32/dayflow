package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

import com.dayflow.acesso.UsuarioCriado;
import com.dayflow.acesso.interno.dto.EntrarRequest;
import com.dayflow.acesso.interno.dto.UsuarioResponse;
import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import jakarta.validation.Validator;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarios;
    private final TokenRenovacaoRepository tokens;
    private final TokenEmailRepository tokensDeEmail;
    private final LimitesDaConta limites;
    private final PasswordEncoder senhas;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;
    private final Validator validator;
    private final AutenticacaoService autenticacao;

    public UsuarioService(UsuarioRepository usuarios, TokenRenovacaoRepository tokens,
                          TokenEmailRepository tokensDeEmail, LimitesDaConta limites,
                          PasswordEncoder senhas, ApplicationEventPublisher eventos, Clock clock,
                          Validator validator, AutenticacaoService autenticacao) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.tokensDeEmail = tokensDeEmail;
        this.limites = limites;
        this.senhas = senhas;
        this.eventos = eventos;
        this.clock = clock;
        this.validator = validator;
        this.autenticacao = autenticacao;
    }

    public static String normalizarEmail(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public Usuario criar(String nome, String email, String senha) {
        String emailNormalizado = normalizarEmail(email);
        if (!validator.validateValue(EntrarRequest.class, "email", emailNormalizado).isEmpty()) {
            throw new CampoInvalidoException("email", "Informe um e-mail válido.");
        }
        String nomeNormalizado = nome == null ? "" : nome.strip();
        if (nomeNormalizado.isBlank()) {
            nomeNormalizado = "Usuário";
        }
        if (nomeNormalizado.length() > 120) {
            throw new CampoInvalidoException("nome", "O nome pode ter no máximo 120 caracteres.");
        }
        RegraDeSenha.validar("senha", senha);
        Instant agora = Instant.now(clock);
        Usuario usuario = new Usuario(nomeNormalizado, emailNormalizado, senhas.encode(senha), agora);
        usuario.confirmarEmail(agora);
        usuario = usuarios.save(usuario);
        eventos.publishEvent(new UsuarioCriado(usuario.getId()));
        return usuario;
    }

    @Transactional(readOnly = true)
    public UsuarioResponse conta(Long usuarioId) {
        return resposta(buscar(usuarioId));
    }

    @Transactional
    public ResultadoAutenticacao trocarSenha(Long usuarioId, String senhaAtual, String novaSenha) {
        Usuario usuario = conferirSenhaAtual(usuarioId, senhaAtual);
        RegraDeSenha.validar("novaSenha", novaSenha);
        Instant agora = Instant.now(clock);
        usuario.trocarSenha(senhas.encode(novaSenha), agora);
        tokens.revogarTodosDoUsuario(usuarioId, agora);
        tokensDeEmail.invalidarPendentes(usuarioId, FinalidadeToken.REDEFINICAO, agora);
        return autenticacao.criarSessao(usuario);
    }

    @Transactional(readOnly = true)
    public Usuario conferirSenhaAtual(Long usuarioId, String senhaAtual) {
        if (senhaAtual == null || senhaAtual.isBlank()) {
            throw new CampoInvalidoException("senhaAtual", "Informe a senha atual.");
        }
        limites.conferirSenhaAtual(usuarioId);
        Usuario usuario = buscar(usuarioId);
        if (!senhas.matches(senhaAtual, usuario.getSenhaHash())) {
            throw new RegraDeNegocioException("Senha atual incorreta.");
        }
        return usuario;
    }

    public static UsuarioResponse resposta(Usuario usuario) {
        return new UsuarioResponse(usuario.getId(), usuario.getNome(), usuario.getEmail());
    }

    private Usuario buscar(Long usuarioId) {
        return usuarios.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado."));
    }
}
