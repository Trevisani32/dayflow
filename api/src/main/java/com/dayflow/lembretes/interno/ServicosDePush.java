package com.dayflow.lembretes.interno;

import java.net.URI;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Component;

@Component
class ServicosDePush {
    private final List<Padrao> permitidos;

    ServicosDePush(PropriedadesDosLembretes propriedades) {
        this.permitidos = propriedades.servicosPermitidos() == null ? List.of() : propriedades.servicosPermitidos().stream()
                .map(Padrao::novo).toList();
        if (permitidos.isEmpty()) throw new IllegalStateException("Serviços de push permitidos inválidos.");
    }

    boolean permitido(String endpoint) {
        try {
            URI uri = URI.create(endpoint);
            if (!uri.isAbsolute() || uri.getHost() == null || uri.getUserInfo() != null) return false;
            return permitidos.stream().anyMatch(padrao -> padrao.aceita(uri));
        } catch (IllegalArgumentException erro) {
            return false;
        }
    }

    private record Padrao(String esquema, String host, boolean subdominio, int porta) {
        static Padrao novo(String texto) {
            try {
                boolean subdominio = texto != null && texto.contains("://*.");
                URI uri = URI.create(subdominio ? texto.replace("://*.", "://curinga.") : texto);
                if (uri.getScheme() == null || uri.getHost() == null || uri.getUserInfo() != null || uri.getPath() != null && !uri.getPath().isEmpty()) throw new IllegalArgumentException();
                String host = uri.getHost().toLowerCase(Locale.ROOT);
                if (subdominio) host = host.substring("curinga.".length());
                if (host.isBlank() || uri.getPort() != -1 && uri.getPort() != portaPadrao(uri.getScheme())) throw new IllegalArgumentException();
                return new Padrao(uri.getScheme().toLowerCase(Locale.ROOT), host, subdominio, uri.getPort());
            } catch (IllegalArgumentException erro) {
                throw new IllegalStateException("Serviços de push permitidos inválidos.");
            }
        }
        boolean aceita(URI uri) {
            String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
            String candidato = uri.getHost().toLowerCase(Locale.ROOT);
            int portaDoEndpoint = uri.getPort();
            if (!esquema.equals(scheme)) return false;
            boolean hostAceito = subdominio ? candidato.endsWith("." + host) : candidato.equals(host);
            if (!hostAceito) return false;
            if ("http".equals(esquema)) return true;
            return portaDoEndpoint == -1 || portaDoEndpoint == portaPadrao(esquema);
        }
        private static int portaPadrao(String esquema) { return "https".equalsIgnoreCase(esquema) ? 443 : "http".equalsIgnoreCase(esquema) ? 80 : -2; }
    }
}
