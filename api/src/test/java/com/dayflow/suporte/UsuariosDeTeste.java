package com.dayflow.suporte;

import java.util.UUID;

import com.dayflow.acesso.interno.TokenAcessoEmitido;
import com.dayflow.acesso.interno.TokenAcessoService;
import com.dayflow.acesso.interno.Usuario;
import com.dayflow.acesso.interno.UsuarioService;

public class UsuariosDeTeste {

    private final UsuarioService usuarios;
    private final TokenAcessoService tokens;

    public UsuariosDeTeste(UsuarioService usuarios, TokenAcessoService tokens) {
        this.usuarios = usuarios;
        this.tokens = tokens;
    }

    public UsuarioDeTeste criar() {
        String email = "usuario-" + UUID.randomUUID() + "@teste.local";
        String senha = "senha-de-teste-123";
        Usuario usuario = usuarios.criar("Usuário de Teste", email, senha);
        TokenAcessoEmitido token = tokens.emitir(usuario.getId());
        return new UsuarioDeTeste(usuario.getId(), email, senha, token.valor());
    }

    public UsuarioDeTeste renovarToken(UsuarioDeTeste usuario) {
        return new UsuarioDeTeste(usuario.id(), usuario.email(), usuario.senha(), tokens.emitir(usuario.id()).valor());
    }

    public record UsuarioDeTeste(Long id, String email, String senha, String tokenAcesso) {
    }
}
