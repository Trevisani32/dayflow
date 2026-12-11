package com.dayflow.acesso.interno;

import com.dayflow.acesso.interno.dto.EntrarRequest;
import com.dayflow.acesso.interno.dto.SessaoResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String COOKIE_RENOVACAO = "dayflow_renovacao";
    private final AutenticacaoService autenticacao;
    private final CookieRenovacao cookie;

    public AuthController(AutenticacaoService autenticacao, CookieRenovacao cookie) {
        this.autenticacao = autenticacao;
        this.cookie = cookie;
    }

    @PostMapping("/entrar")
    public ResponseEntity<SessaoResponse> entrar(@Valid @RequestBody EntrarRequest request, HttpServletRequest http) {
        return comCookie(autenticacao.entrar(request.email(), request.senha(), http.getRemoteAddr()), HttpStatus.OK);
    }

    @PostMapping("/renovar")
    public ResponseEntity<SessaoResponse> renovar(@CookieValue(name = COOKIE_RENOVACAO, required = false) String token) {
        return comCookie(autenticacao.renovar(token), HttpStatus.OK);
    }

    @PostMapping("/sair")
    public ResponseEntity<Void> sair(@CookieValue(name = COOKIE_RENOVACAO, required = false) String token) {
        autenticacao.sair(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie.limpar().toString()).build();
    }

    @ExceptionHandler(CredenciaisInvalidasException.class)
    ResponseEntity<ProblemDetail> credenciaisInvalidas(CredenciaisInvalidasException ex) { return problema(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.", false); }

    @ExceptionHandler(SessaoInvalidaException.class)
    ResponseEntity<ProblemDetail> sessaoInvalida(SessaoInvalidaException ex) { return problema(HttpStatus.UNAUTHORIZED, "Sessão expirada. Entre novamente.", true); }

    @ExceptionHandler(EmailNaoConfirmadoException.class)
    ResponseEntity<ProblemDetail> emailNaoConfirmado(EmailNaoConfirmadoException ex) {
        ProblemDetail corpo = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, "Confirme seu e-mail para entrar.");
        corpo.setTitle("E-mail não confirmado");
        corpo.setProperty("codigo", "EMAIL_NAO_CONFIRMADO");
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(corpo);
    }

    private ResponseEntity<SessaoResponse> comCookie(ResultadoAutenticacao resultado, HttpStatus status) {
        return ResponseEntity.status(status).header(HttpHeaders.SET_COOKIE,
                cookie.criar(resultado.tokenRenovacao(), resultado.validadeDoCookie()).toString()).body(resultado.sessao());
    }

    private ResponseEntity<ProblemDetail> problema(HttpStatus status, String detail, boolean limparCookie) {
        ProblemDetail corpo = ProblemDetail.forStatusAndDetail(status, detail);
        corpo.setTitle("Não autenticado");
        ResponseEntity.BodyBuilder resposta = ResponseEntity.status(status);
        if (limparCookie) resposta.header(HttpHeaders.SET_COOKIE, cookie.limpar().toString());
        return resposta.body(corpo);
    }
}
