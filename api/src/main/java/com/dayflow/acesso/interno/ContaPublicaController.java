package com.dayflow.acesso.interno;

import com.dayflow.acesso.interno.dto.CadastrarRequest;
import com.dayflow.acesso.interno.dto.EmailDoLinkResponse;
import com.dayflow.acesso.interno.dto.EmailRequest;
import com.dayflow.acesso.interno.dto.RedefinirSenhaRequest;
import com.dayflow.acesso.interno.dto.TokenDoLinkRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class ContaPublicaController {
    private final CadastroService cadastro;
    private final CookieRenovacao cookie;
    public ContaPublicaController(CadastroService cadastro, CookieRenovacao cookie) { this.cadastro = cadastro; this.cookie = cookie; }
    @PostMapping("/cadastrar")
    public ResponseEntity<Void> cadastrar(@Valid @RequestBody CadastrarRequest request, HttpServletRequest http) {
        cadastro.cadastrar(request.nome(), request.email(), request.senha(), http.getRemoteAddr()); return ResponseEntity.accepted().build(); }
    @PostMapping("/confirmar-email")
    public EmailDoLinkResponse confirmarEmail(@Valid @RequestBody TokenDoLinkRequest request) { return cadastro.confirmarEmail(request.token()); }
    @PostMapping("/reenviar-confirmacao")
    public ResponseEntity<Void> reenviarConfirmacao(@Valid @RequestBody EmailRequest request, HttpServletRequest http) {
        cadastro.reenviarConfirmacao(request.email(), http.getRemoteAddr()); return ResponseEntity.accepted().build(); }
    @PostMapping("/esqueci-a-senha")
    public ResponseEntity<Void> esqueciASenha(@Valid @RequestBody EmailRequest request, HttpServletRequest http) {
        cadastro.esqueciASenha(request.email(), http.getRemoteAddr()); return ResponseEntity.accepted().build(); }
    @PostMapping("/redefinir-senha/conferir")
    public EmailDoLinkResponse conferirRedefinicao(@Valid @RequestBody TokenDoLinkRequest request, HttpServletRequest http) {
        return cadastro.conferirRedefinicao(request.token(), http.getRemoteAddr()); }
    @PostMapping("/redefinir-senha")
    public ResponseEntity<Void> redefinirSenha(@Valid @RequestBody RedefinirSenhaRequest request, HttpServletRequest http) {
        cadastro.redefinirSenha(request.token(), request.novaSenha(), http.getRemoteAddr());
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie.limpar().toString()).build(); }
    @ExceptionHandler(LinkInvalidoException.class)
    public ResponseEntity<ProblemDetail> trataLinkInvalido(LinkInvalidoException ex) {
        ProblemDetail corpo = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, "Este link expirou ou já foi usado.");
        corpo.setTitle("Operação não permitida"); corpo.setProperty("codigo", "LINK_INVALIDO");
        return ResponseEntity.unprocessableEntity().body(corpo); }
}
