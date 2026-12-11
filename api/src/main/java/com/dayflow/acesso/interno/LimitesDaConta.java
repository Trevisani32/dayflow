package com.dayflow.acesso.interno;

import java.time.Duration;

import com.dayflow.compartilhado.limite.LimiteDeTentativas;
import com.dayflow.compartilhado.limite.LimiteExcedidoException;
import org.springframework.stereotype.Component;

@Component
public class LimitesDaConta {

    private static final Duration QUINZE_MINUTOS = Duration.ofMinutes(15);
    private static final Duration UMA_HORA = Duration.ofHours(1);
    private final LimiteDeTentativas limite;
    private final boolean porIp;

    public LimitesDaConta(LimiteDeTentativas limite, PropriedadesConta propriedades) {
        this.limite = limite;
        this.porIp = propriedades.limitePorIp();
    }

    public void entrar(String ip, String email) { consumirIpEEmail("entrar", ip, 50, email, 10, QUINZE_MINUTOS); }

    public void devolverEntrar(String ip, String email) {
        if (porIp) limite.devolver("entrar:ip:" + ip);
        limite.devolver("entrar:email:" + email);
    }

    public void conferirSenhaAtual(Long usuarioId) {
        limite.consumir("senha-atual:usuario:" + usuarioId, 10, QUINZE_MINUTOS);
    }

    public void cadastrar(String ip, String email) { consumirIpEEmail("cadastro", ip, 10, email, 3, UMA_HORA); }
    public void reenviarConfirmacao(String ip, String email) { consumirIpEEmail("reenvio", ip, 10, email, 3, UMA_HORA); }
    public void esqueciASenha(String ip, String email) { consumirIpEEmail("esqueci", ip, 10, email, 3, UMA_HORA); }
    public void redefinirSenha(String ip) { if (porIp) limite.consumir("redefinicao:ip:" + ip, 10, QUINZE_MINUTOS); }

    private void consumirIpEEmail(String acao, String ip, int maximoIp, String email, int maximoEmail, Duration janela) {
        if (porIp) limite.consumir(acao + ":ip:" + ip, maximoIp, janela);
        try {
            limite.consumir(acao + ":email:" + email, maximoEmail, janela);
        } catch (LimiteExcedidoException ex) {
            if (porIp) limite.devolver(acao + ":ip:" + ip);
            throw ex;
        }
    }
}
