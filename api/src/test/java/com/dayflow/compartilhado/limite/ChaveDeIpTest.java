package com.dayflow.compartilhado.limite;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ChaveDeIpTest {

    @Test
    void mantemIpv4Literal() {
        assertThat(ChaveDeIp.de("203.0.113.5")).isEqualTo("203.0.113.5");
    }

    @Test
    void agrupaIpv6DoMesmoPrefixoSessentaEQuatro() {
        String primeira = ChaveDeIp.de("2001:db8:1:2::a");

        assertThat(primeira).isEqualTo(ChaveDeIp.de("2001:db8:1:2::b")).endsWith("/64");
    }

    @Test
    void diferenciaPrefixosIpv6Vizinhos() {
        assertThat(ChaveDeIp.de("2001:db8:1:2::1")).isNotEqualTo(ChaveDeIp.de("2001:db8:1:3::1"));
    }

    @Test
    void reconheceFormasComprimidaEExpandidaDoMesmoIpv6() {
        assertThat(ChaveDeIp.de("2001:db8:1:2::1"))
                .isEqualTo(ChaveDeIp.de("2001:0db8:0001:0002:0000:0000:0000:0001"));
    }

    @Test
    void converteIpv4Mapeado() {
        assertThat(ChaveDeIp.de("::ffff:203.0.113.5")).isEqualTo("203.0.113.5");
    }

    @Test
    void removeColchetesExternos() {
        assertThat(ChaveDeIp.de("[2001:db8:1:2::1]")).isEqualTo(ChaveDeIp.de("2001:db8:1:2::1"));
    }

    @Test
    void devolveTextoInvalidoSemConsultarNome() {
        assertThat(ChaveDeIp.de("abc")).isEqualTo("abc");
        assertThat(ChaveDeIp.de("999.1.1.1")).isEqualTo("999.1.1.1");
        assertThat(ChaveDeIp.de("localhost")).isEqualTo("localhost");
    }

    @Test
    void identificaOrigemAusente() {
        assertThat(ChaveDeIp.de(null)).isEqualTo("desconhecido");
        assertThat(ChaveDeIp.de("  ")).isEqualTo("desconhecido");
    }
}
