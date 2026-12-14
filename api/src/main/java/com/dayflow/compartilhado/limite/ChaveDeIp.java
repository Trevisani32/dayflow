package com.dayflow.compartilhado.limite;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;

/** Normaliza a origem usada pelos limites, agrupando IPv6 por rede /64. */
public final class ChaveDeIp {

    private ChaveDeIp() {
    }

    public static String de(String ip) {
        if (ip == null || ip.isBlank()) return "desconhecido";

        String texto = ip.trim();
        if (texto.startsWith("[") && texto.endsWith("]") && texto.length() > 2) {
            texto = texto.substring(1, texto.length() - 1);
        }

        try {
            InetAddress endereco = InetAddress.ofLiteral(texto);
            if (endereco instanceof Inet4Address) return endereco.getHostAddress();
            if (endereco instanceof Inet6Address) {
                byte[] bytes = endereco.getAddress();
                for (int indice = 8; indice < bytes.length; indice++) bytes[indice] = 0;
                return InetAddress.getByAddress(bytes).getHostAddress() + "/64";
            }
        } catch (IllegalArgumentException | UnknownHostException ex) {
            // Um valor não literal não deve provocar consulta DNS nem impedir a resposta pública.
        }
        return texto;
    }
}
