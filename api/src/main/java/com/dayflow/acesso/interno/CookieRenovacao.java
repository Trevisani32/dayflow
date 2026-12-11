package com.dayflow.acesso.interno;

import java.time.Duration;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
public class CookieRenovacao {

    private static final String NOME = "dayflow_renovacao";
    private final PropriedadesAcesso propriedades;

    public CookieRenovacao(PropriedadesAcesso propriedades) {
        this.propriedades = propriedades;
    }

    public ResponseCookie criar(String token, Duration validade) {
        return ResponseCookie.from(NOME, token).path("/api/auth").maxAge(validade)
                .secure(propriedades.renovacao().cookieSeguro()).httpOnly(true).sameSite("Strict").build();
    }

    public ResponseCookie limpar() {
        return ResponseCookie.from(NOME, "").path("/api/auth").maxAge(0)
                .secure(propriedades.renovacao().cookieSeguro()).httpOnly(true).sameSite("Strict").build();
    }
}
