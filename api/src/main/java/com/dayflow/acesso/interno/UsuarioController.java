package com.dayflow.acesso.interno;

import com.dayflow.acesso.interno.dto.SessaoResponse;
import com.dayflow.acesso.interno.dto.TrocarSenhaRequest;
import com.dayflow.acesso.interno.dto.UsuarioResponse;
import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioAtual atual;
    private final UsuarioService usuarios;
    private final CookieRenovacao cookie;

    public UsuarioController(UsuarioAtual atual, UsuarioService usuarios, CookieRenovacao cookie) {
        this.atual = atual;
        this.usuarios = usuarios;
        this.cookie = cookie;
    }

    @GetMapping("/me")
    public UsuarioResponse me() { return usuarios.conta(atual.id()); }

    @PutMapping("/me/senha")
    public ResponseEntity<SessaoResponse> trocarSenha(@Valid @RequestBody TrocarSenhaRequest request) {
        return comCookie(usuarios.trocarSenha(atual.id(), request.senhaAtual(), request.novaSenha()));
    }

    private ResponseEntity<SessaoResponse> comCookie(ResultadoAutenticacao resultado) {
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,
                cookie.criar(resultado.tokenRenovacao(), resultado.validadeDoCookie()).toString()).body(resultado.sessao());
    }
}
